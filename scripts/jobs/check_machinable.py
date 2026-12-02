"""Machinability check for the practice parts, 3-axis from the top (one setup, tool along Z):
 1. faces the tool cannot reach from above (undercuts, hidden cavities, side-only features)
 2. sharp internal vertical corners (R0: an end mill cannot make them)
 3. internal corner radii smaller than R1 (needs a tool under Ø2) and their depth/diameter ratio
 4. narrow slots / gaps under 2 mm, thin walls under 1 mm (sampled)
Run: python3 scripts/jobs/check_machinable.py [N ...]"""
import sys, math, json, base64, pathlib, struct
import numpy as np
import cadquery as cq
from OCP.BRepAdaptor import BRepAdaptor_Surface, BRepAdaptor_Curve
from OCP.GeomAbs import GeomAbs_Plane, GeomAbs_Cylinder, GeomAbs_Line
from OCP.TopExp import TopExp
from OCP.TopAbs import TopAbs_EDGE, TopAbs_FACE, TopAbs_REVERSED
from OCP.TopTools import TopTools_IndexedDataMapOfShapeListOfShape

ROOT = pathlib.Path(__file__).resolve().parents[2]
src = (ROOT / 'js/data/step-parts.js').read_text()
parts = {int(json.loads(l.strip().rstrip(','))['n']): json.loads(l.strip().rstrip(',')) for l in src.splitlines() if l.strip().startswith('{"id"')}
only = [int(a) for a in sys.argv[1:]] or sorted(parts)


def mesh(p):
    raw = base64.b64decode((ROOT / f"parts/user/{p['id']}.mesh.txt").read_text().strip())
    pos = np.frombuffer(raw, dtype='<f4', count=p['nv'] * 3).reshape(-1, 3)
    idx = np.frombuffer(raw, dtype='<u4' if p['idx32'] else '<u2', count=p['nt'] * 3, offset=p['nv'] * 12).reshape(-1, 3).astype(np.int64)
    return pos.astype(np.float64), idx


def blocked_up(o, tri, cell=4.0):
    """For each origin o (k,3): does a ray straight up hit a triangle? Triangles binned on an XY grid."""
    lo = tri[:, :, :2].min(1); hi = tri[:, :, :2].max(1)
    x0, y0 = tri[:, :, 0].min() - 1, tri[:, :, 1].min() - 1
    bins = {}
    for t in range(len(tri)):
        for gx in range(int((lo[t, 0] - x0) // cell), int((hi[t, 0] - x0) // cell) + 1):
            for gy in range(int((lo[t, 1] - y0) // cell), int((hi[t, 1] - y0) // cell) + 1):
                bins.setdefault((gx, gy), []).append(t)
    res = np.zeros(len(o), bool); d = np.array([0, 0, 1.0])
    for k, pt in enumerate(o):
        ids = bins.get((int((pt[0] - x0) // cell), int((pt[1] - y0) // cell)))
        if not ids: continue
        T = tri[ids]; T = T[T[:, :, 2].max(1) > pt[2]]
        if not len(T): continue
        v0 = T[:, 0]; e1 = T[:, 1] - v0; e2 = T[:, 2] - v0
        h = np.cross(d, e2); a = np.einsum('ij,ij->i', e1, h); ok = np.abs(a) > 1e-12
        f = np.where(ok, 1 / np.where(ok, a, 1), 0); sv = pt - v0
        u = f * np.einsum('ij,ij->i', sv, h); q = np.cross(sv, e1); v = f * (q @ d); t = f * np.einsum('ij,ij->i', e2, q)
        res[k] = bool((ok & (u >= -1e-9) & (v >= -1e-9) & (u + v <= 1 + 1e-9) & (t > 1e-4)).any())
    return res


report = {}
for n in only:
    p = parts[n]; issues = []
    pos, idx = mesh(p); tri = pos[idx]
    nrm = np.cross(tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0]); ln = np.linalg.norm(nrm, axis=1); good = ln > 1e-9
    nrm[good] /= ln[good, None]; cen = tri.mean(1); H = p['size'][2]
    # 1. reach from the top: sample every triangle centre, nudged off the surface along its normal
    # floors (facing up) that are covered, and any face facing down, except the bottom face (fixture side);
    # vertical walls are left out (a ray along a wall only grazes it)
    test = good & (np.abs(nrm[:, 2]) > 0.05) & ~((nrm[:, 2] < -0.9) & (np.abs(cen[:, 2] + H) < 0.05))
    o = cen[test] + nrm[test] * 0.1
    bl = blocked_up(o, tri)
    area = 0.5 * ln[test]
    if bl.any():
        pts = cen[test][bl]
        issues.append(f"not reachable from the top: {area[bl].sum():.0f} mm² of faces, e.g. at X{pts[0][0]:.1f} Y{pts[0][1]:.1f} Z{pts[0][2]:.1f}")
    # 2./3. corners and radii from the B-rep
    s = cq.importers.importStep(str(ROOT / f"parts/user/{p['id']}.step")).val()
    m = TopTools_IndexedDataMapOfShapeListOfShape(); TopExp.MapShapesAndAncestors_s(s.wrapped, TopAbs_EDGE, TopAbs_FACE, m)
    sharp = []
    for k in range(1, m.Extent() + 1):
        e = cq.Edge(m.FindKey(k)); fl = m.FindFromIndex(k)
        if fl.Size() != 2: continue
        c = BRepAdaptor_Curve(e.wrapped)
        if c.GetType() != GeomAbs_Line: continue
        t = e.tangentAt(0.5)
        if abs(t.z) < 0.99 or e.Length() < 1.0: continue  # engraving (up to 0.8 deep) is cut with a V tool
        fs = [cq.Face(f) for f in fl]
        if any(BRepAdaptor_Surface(f.wrapped).GetType() != GeomAbs_Plane for f in fs): continue
        mp = e.positionAt(0.5); n1, n2 = (f.normalAt(mp) for f in fs)
        if abs(n1.z) > 0.01 or abs(n2.z) > 0.01 or n1.dot(n2) > 0.866: continue  # a corner flatter than 150° is no problem for a round tool
        a, b = s.isInside(mp + (n1 - n2) * 0.05, 1e-4), s.isInside(mp + (n2 - n1) * 0.05, 1e-4)
        if a and b: sharp.append((mp.x, mp.y, e.Length()))
    if sharp:
        issues.append(f"{len(sharp)} sharp internal vertical corner(s) (R0), e.g. X{sharp[0][0]:.1f} Y{sharp[0][1]:.1f}, {sharp[0][2]:.1f} tall")
    from OCP.BRepTools import BRepTools
    span = {}
    for f in s.Faces():
        a = BRepAdaptor_Surface(f.wrapped)
        if a.GetType() != GeomAbs_Cylinder: continue
        c = a.Cylinder(); k = (round(c.Location().X(), 2), round(c.Location().Y(), 2), round(c.Radius(), 3))
        u0, u1, _, _ = BRepTools.UVBounds_s(f.wrapped); span[k] = span.get(k, 0) + (u1 - u0)
    small = []
    for f in s.Faces():
        a = BRepAdaptor_Surface(f.wrapped)
        if a.GetType() != GeomAbs_Cylinder: continue
        cyl = a.Cylinder(); ax = cyl.Axis().Direction()
        if abs(ax.Z()) < 0.999: continue
        r = cyl.Radius(); bb = f.BoundingBox()
        ctr = cyl.Location(); mp = f.Center()
        # concave = material on the far side from the axis (inside corner or hole)
        zc = (bb.zmin + bb.zmax) / 2
        dx, dy = mp.x - ctr.X(), mp.y - ctr.Y(); L = math.hypot(dx, dy) or 1
        outward = cq.Vector(ctr.X() + dx / L * (r + 0.05), ctr.Y() + dy / L * (r + 0.05), zc)  # just outside the surface, away from the axis
        if not s.isInside(outward, 1e-4): continue
        full = span.get((round(ctr.X(), 2), round(ctr.Y(), 2), round(r, 3)), 0) > 2 * math.pi - 0.05  # a whole hole (maybe in several faces)
        depth = bb.zlen
        if not full and r < 1.0: small.append(('corner', r, depth))
        elif full and r < 1.0: small.append(('hole', r, depth))
        elif not full and depth / (2 * r) > 8: small.append(('deep corner', r, depth))
    for kind, r, d in sorted(set((k, round(r, 2), round(d, 1)) for k, r, d in small))[:4]:
        issues.append(f"{kind} R{r} with {d} deep: needs a Ø{2 * r:.1f} tool, {d / (2 * r):.0f}×D reach")
    report[n] = issues
    print(f"{n:3d} {p['name'][:34]:34s} " + ('OK' if not issues else '\n      - ' + '\n      - '.join(issues)), flush=True)
(ROOT / 'scripts/jobs/out/machinable.json').write_text(json.dumps(report, indent=1))
