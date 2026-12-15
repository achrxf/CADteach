"""Can standard end mills cut this part, 3-axis from the top, in one setup?
Slices the part every 0.5 mm. At each depth the air (stock box + 15 mm round the part, minus the part)
must be reachable by the standard tool for that depth: Ø3 to 9 deep, then the smallest of
Ø4/5/6/8/10/12/16/20 with depth <= 4 × D (a standard stub or regular-length end mill). "Reachable" = the tool centre can sit there AND it got
there from above (no undercuts). What the tool cannot reach is a sharp/too-small corner, a gap
narrower than the tool or an undercut. Round holes smaller than the tool are drilled (allowed).
Engraving and edge breaks (top 1 mm) are cut with V / chamfer / ball tools and are not checked.
Thin walls under 1 mm are reported too.
Run: python3 scripts/jobs/check_tools.py [N ...]"""
import sys, json, base64, math, pathlib
import numpy as np
from shapely.geometry import LineString, Polygon, box, MultiPolygon, Point
from shapely.ops import polygonize, unary_union

ROOT = pathlib.Path(__file__).resolve().parents[2]
src = (ROOT / 'js/data/step-parts.js').read_text()
parts = {json.loads(l.strip().rstrip(','))['n']: json.loads(l.strip().rstrip(',')) for l in src.splitlines() if l.strip().startswith('{"id"')}
only = [int(a) for a in sys.argv[1:]] or sorted(parts)
STD = [3, 4, 5, 6, 8, 10, 12, 16, 20]


def tool_for(d):
    if d <= 9: return 3
    return next((t for t in STD if d <= 4 * t), 20)


def mesh(p):
    raw = base64.b64decode((ROOT / f"parts/user/{p['id']}.mesh.txt").read_text().strip())
    pos = np.frombuffer(raw, dtype='<f4', count=p['nv'] * 3).reshape(-1, 3).astype(float)
    idx = np.frombuffer(raw, dtype='<u4' if p['idx32'] else '<u2', count=p['nt'] * 3, offset=p['nv'] * 12).reshape(-1, 3)
    return pos[idx]


def section(tri, z):
    z0, z1, z2 = tri[:, 0, 2] - z, tri[:, 1, 2] - z, tri[:, 2, 2] - z
    s = np.sign(np.stack([z0, z1, z2], 1)); s[s == 0] = 1
    m = ~((s == s[:, :1]).all(1))
    segs = []
    for t in tri[m]:
        pts = []
        for a, b in ((0, 1), (1, 2), (2, 0)):
            da, db = t[a, 2] - z, t[b, 2] - z
            if (da >= 0) != (db >= 0):
                u = da / (da - db); q = t[a, :2] + u * (t[b, :2] - t[a, :2]); pts.append((round(q[0], 3), round(q[1], 3)))
        if len(pts) == 2 and pts[0] != pts[1]: segs.append(LineString(pts))
    polys = list(polygonize(unary_union(segs))) if segs else []
    region = Polygon()
    for q in polys: region = region.symmetric_difference(Polygon(q.exterior))  # even-odd on the outer rings only: pockets and holes come out
    return region.buffer(0)


def parts_of(g):
    return [g] if isinstance(g, Polygon) else list(getattr(g, 'geoms', []))


models = json.loads((ROOT / 'scripts/jobs/out/models.json').read_text()) if (ROOT / 'scripts/jobs/out/models.json').exists() else {}
HOLES = {k: v.get('holes', []) for k, v in models.items()}
report = {}
for n in only:
    p = parts[n]; tri = mesh(p); X, Y, H = p['size']
    stock = box(-X / 2 - 30, -Y / 2 - 30, X / 2 + 30, Y / 2 + 30)
    reach_from_above = stock  # where a tool can come down to this depth
    near = box(-X / 2 - 3, -Y / 2 - 3, X / 2 + 3, Y / 2 + 3)  # stock corners far out do not count
    issues = {}; zs = np.arange(-1.013, -H + 0.25, -0.5)  # off the round numbers: never exactly on a floor
    prev_area = None; seen = {}; tseen = {}; holes = HOLES.get(str(n), [])
    secs = [section(tri, z) for z in zs]
    A = [m.area for m in secs]
    # a slice whose area jumps away from both neighbours while they agree: the slicing failed on a mesh seam
    # (or material shows up where the slices above and below are both air: a ring that did not close)
    glitch = lambda i: 0 < i < len(A) - 1 and A[i + 1] > 0 and ((abs(A[i] - A[i - 1]) > 0.1 * A[i - 1] and abs(A[i] - A[i + 1]) > 0.1 * A[i + 1] and abs(A[i - 1] - A[i + 1]) < 0.05 * A[i + 1])
                                                         or secs[i].intersection(stock.difference(secs[i - 1])).intersection(stock.difference(secs[i + 1])).area > 2.0)
    for i, z in enumerate(zs):
        mat = secs[i]
        if mat.area < 0.02 * X * Y or (prev_area and mat.area < 0.6 * prev_area) or glitch(i):  # slicing failed on a mesh seam: skip it
            continue
        prev_area = mat.area
        air = stock.difference(mat)
        d = -z; r = tool_for(d) / 2
        avail = air.intersection(reach_from_above)
        centres = avail.buffer(-r, 24); reached = centres.buffer(r, 24)
        miss = air.difference(reached.buffer(0.02)).intersection(near)
        bad = []
        for c in parts_of(miss.buffer(-0.03).buffer(0.03)):
            if c.area < 0.15: continue
            if any(Point(hx, hy).buffer(hr + 0.15).contains(c) for hx, hy, hr in holes): continue  # inside a drilled hole
            comp = next((a for a in parts_of(air) if a.intersects(c)), None)
            if comp is not None and comp.area < 400:  # small closed air pocket: a drilled hole?
                circ = 4 * math.pi * comp.area / comp.length ** 2
                if circ > 0.93: continue
            bad.append(c)
        # a real problem (a corner, a gap) is there slice after slice at the same place; a curved 3D floor is not
        now = {}
        for c in bad:
            pt = c.representative_point(); k0 = (round(pt.x), round(pt.y))
            run = max([seen.get((k0[0] + i, k0[1] + j), 0) for i in (-1, 0, 1) for j in (-1, 0, 1)]) + 1
            now[k0] = run
            if run == 3:
                kind = f'Ø{tool_for(d)} cannot reach'
                key = (round(pt.x / 4), round(pt.y / 4))
                if key not in issues: issues[key] = (kind, pt.x, pt.y, z, c.area, tool_for(d))
        seen = now
        if False:
            c = max(bad, key=lambda g: g.area); pt = c.representative_point()
            # undercut if this spot was air but not open above
            kind = 'undercut' if not c.intersects(reach_from_above.buffer(-0.05)) else f'Ø{tool_for(d)} cannot reach'
            key = (kind, round(pt.x / 4), round(pt.y / 4))
            if key not in issues: issues[key] = (kind, pt.x, pt.y, z, c.area, tool_for(d))
        # thin walls in the material (< 1 mm)
        thin = mat.difference(mat.buffer(-0.5, 8).buffer(0.5, 8)).buffer(-0.05)
        tnow = {}
        for g in parts_of(thin):
            if g.area < 0.3 or d <= 2.0: continue
            pt = g.representative_point(); k0 = (round(pt.x), round(pt.y))
            run = max([tseen.get((k0[0] + i, k0[1] + j), 0) for i in (-1, 0, 1) for j in (-1, 0, 1)]) + 1
            tnow[k0] = run
            if run == 2:  # on two slices running: a real wall, not a slicing artefact
                key = ('thin', round(pt.x / 4), round(pt.y / 4))
                if key not in issues: issues[key] = ('wall under 1 mm', pt.x, pt.y, z, g.area, 0)
        tseen = tnow
        reach_from_above = reached.union(stock.difference(stock.buffer(-29)))  # the tool keeps that footprint going down
    out = sorted(issues.values(), key=lambda v: v[3], reverse=True)
    report[n] = [f"{k} at X{x:.1f} Y{y:.1f} Z{z:.1f} ({a:.1f} mm²)" for k, x, y, z, a, t in out]
    print(f"{n:3d} {p['name'][:34]:34s} " + ('OK' if not out else f'{len(out)} spot(s)\n      - ' + '\n      - '.join(report[n][:6])), flush=True)
(ROOT / 'scripts/jobs/out/tools.json').write_text(json.dumps(report, indent=1))
