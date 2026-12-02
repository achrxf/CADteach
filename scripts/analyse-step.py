# Usage: python3 scripts/analyse-step.py <folder with Part*.step> <out dir>; then python3 scripts/gen-step-parts.py meta <out dir>/parts.json
# Then base64 each <out dir>/partN.bin into parts/user/partN.mesh.txt (base64 -w0) and copy the STEP files there as partN.step.
# Reads the user's STEP parts, recognises machinable features and writes a mesh (.bin) per part
# plus one JSON with the faces grouped into features. Run: python3 analyze.py <stepdir> <outdir>
import sys, glob, math, json, struct, os, collections
import cadquery as cq
from OCP.BRepAdaptor import BRepAdaptor_Surface
from OCP.GeomAbs import GeomAbs_Plane, GeomAbs_Cylinder, GeomAbs_Cone, GeomAbs_Torus, GeomAbs_Sphere, GeomAbs_SurfaceOfExtrusion, GeomAbs_BSplineSurface
from OCP.BRepMesh import BRepMesh_IncrementalMesh
from OCP.BRep import BRep_Tool
from OCP.TopLoc import TopLoc_Location
from OCP.TopAbs import TopAbs_REVERSED, TopAbs_EDGE, TopAbs_FACE
from OCP.TopExp import TopExp
from OCP.TopTools import TopTools_IndexedDataMapOfShapeListOfShape
from OCP.GProp import GProp_GProps
from OCP.BRepGProp import BRepGProp
from OCP.BRepTools import BRepTools
from OCP.BRepLProp import BRepLProp_SLProps

def pn(f):
    u0, u1, v0, v1 = BRepTools.UVBounds_s(f.wrapped)
    pr = BRepLProp_SLProps(BRepAdaptor_Surface(f.wrapped), (u0 + u1) / 2, (v0 + v1) / 2, 1, 1e-6)
    p = pr.Value(); n = pr.Normal()
    if f.wrapped.Orientation() == TopAbs_REVERSED: n.Reverse()
    return (p.X(), p.Y(), p.Z()), (n.X(), n.Y(), n.Z())

src, out = sys.argv[1], sys.argv[2]
os.makedirs(out, exist_ok=True)
TAP = {2.5: 'M3', 3.3: 'M4', 4.2: 'M5', 5.0: 'M6', 6.8: 'M8', 8.5: 'M10', 10.2: 'M12'}

def area(f):
    p = GProp_GProps(); BRepGProp.SurfaceProperties_s(f.wrapped, p); return p.Mass()

def analyse(path, pid):
    sol = cq.importers.importStep(path).val()
    bb = sol.BoundingBox()
    zt, zb = bb.zmax, bb.zmin
    faces = sol.Faces()
    # adjacency
    m = TopTools_IndexedDataMapOfShapeListOfShape()
    TopExp.MapShapesAndAncestors_s(sol.wrapped, TopAbs_EDGE, TopAbs_FACE, m)
    idx = {f.wrapped.TShape().__hash__() if False else None: None}
    fidx = {}
    for i, f in enumerate(faces): fidx[f.wrapped] = i
    def find(shape):
        for i, f in enumerate(faces):
            if f.wrapped.IsSame(shape): return i
        return -1
    adj = collections.defaultdict(set)
    for k in range(1, m.Extent() + 1):
        lst = m.FindFromIndex(k)
        ids = [find(s) for s in lst]
        for a in ids:
            for b in ids:
                if a != b and a >= 0 and b >= 0: adj[a].add(b)
    info = []
    for i, f in enumerate(faces):
        a = BRepAdaptor_Surface(f.wrapped); t = a.GetType(); c = f.Center(); fb = f.BoundingBox()
        d = {'i': i, 'z0': round(fb.zmin, 3), 'z1': round(fb.zmax, 3), 'area': area(f), 'c': (c.x, c.y, c.z), 'bb': (fb.xmin, fb.ymin, fb.xmax, fb.ymax)}
        if t == GeomAbs_Plane:
            p, n = pn(f)
            d['k'] = 'planeZ' if abs(n[2]) > 0.999 else 'wall' if abs(n[2]) < 0.001 else 'slant'
            d['up'] = n[2] > 0
        elif t == GeomAbs_Cylinder:
            cy = a.Cylinder(); ax = cy.Axis(); dr = ax.Direction(); loc = ax.Location()
            if abs(dr.Z()) > 0.999:
                p, n = pn(f)
                v = (p[0] - loc.X(), p[1] - loc.Y())
                concave = n[0] * v[0] + n[1] * v[1] < 0
                full = d['area'] > 0.97 * math.pi * 2 * cy.Radius() * (fb.zmax - fb.zmin)
                d.update(k='cylZ', r=cy.Radius(), ax=(round(loc.X(), 2), round(loc.Y(), 2)), concave=concave, full=full)
            else: d['k'] = 'round'
        elif t == GeomAbs_Cone:
            co = a.Cone(); ax = co.Axis(); d.update(k='cone', ax=(round(ax.Location().X(), 2), round(ax.Location().Y(), 2)), vert=abs(ax.Direction().Z()) > 0.999)
        elif t == GeomAbs_Sphere:
            sp = a.Sphere(); ce = sp.Location(); p, n = pn(f)
            v = (p[0] - ce.X(), p[1] - ce.Y(), p[2] - ce.Z())
            d.update(k='sphere', r=sp.Radius(), concave=n[0] * v[0] + n[1] * v[1] + n[2] * v[2] < 0)
        elif t in (GeomAbs_Torus, GeomAbs_BSplineSurface): d['k'] = 'freeform' if t != GeomAbs_Torus else 'round'
        elif t == GeomAbs_SurfaceOfExtrusion:
            p, n = pn(f); d['k'] = 'wall' if abs(n[2]) < 0.01 else 'freeform'
        else: d['k'] = 'other'
        info.append(d)

    feats = []; used = set()
    def feat(kind, name, ops, ids, **kw):
        ids = sorted(set(ids) - used if kind != 'outside' else set(ids))
        if not ids: return
        used.update(ids)
        rs = [info[i]['r'] for i in ids if info[i]['k'] == 'cylZ' and info[i]['concave'] and not info[i]['full']]
        if rs and kind in ('pocket', 'slot', 'step'): kw['rmin'] = round(min(rs), 2)
        feats.append(dict(kind=kind, name=name, ops=ops, faces=ids, **kw))
    eps = 0.05
    # top face(s)
    feat('top', 'Top face', ['facing'], [d['i'] for d in info if d['k'] == 'planeZ' and abs(d['z1'] - zt) < eps and d['up']], depth=0)
    # holes: full concave Z cylinders grouped by axis, with cones on the same axis
    byax = collections.defaultdict(list)
    for d in info:
        if d['k'] == 'cylZ' and d['concave'] and d['full']: byax[d['ax']].append(d)
    holes = []
    for ax, segs in byax.items():
        segs.sort(key=lambda s: -s['z1'])
        ids = [s['i'] for s in segs] + [d['i'] for d in info if d['k'] == 'cone' and d.get('vert') and abs(d['ax'][0] - ax[0]) < 0.05 and abs(d['ax'][1] - ax[1]) < 0.05]
        # flat bottoms of the segments sit inside the hole
        for d in info:
            if d['k'] == 'planeZ' and d['up'] and abs(d['c'][0] - ax[0]) < 0.05 and abs(d['c'][1] - ax[1]) < 0.05 and d['bb'][2] - d['bb'][0] <= 2 * segs[0]['r'] + 0.1: ids.append(d['i'])
        stack = [{'d': round(2 * s['r'], 3), 'top': round(zt - s['z1'], 2), 'depth': round(s['z1'] - s['z0'], 2)} for s in segs]
        through = abs(min(s['z0'] for s in segs) - zb) < eps
        holes.append(dict(ax=ax, stack=stack, through=through, ids=ids, z1=max(s['z1'] for s in segs)))
    # group identical holes (same stack) into one feature
    groups = collections.defaultdict(list)
    for h in holes: groups[(json.dumps(h['stack']), h['through'])].append(h)
    for (st, thr), hs in sorted(groups.items(), key=lambda kv: -max(s['d'] for s in json.loads(kv[0][0]))):
        stack = json.loads(st); dmin = min(s['d'] for s in stack); dmax = max(s['d'] for s in stack)
        main = stack[-1]
        tap = TAP.get(round(main['d'], 1))
        n = len(hs)
        if len(stack) > 1 and stack[0]['d'] > stack[-1]['d']: nm = f"Counterbored hole Ø{stack[-1]['d']:g} / Ø{stack[0]['d']:g} × {stack[0]['depth']:g}"
        else: nm = f"Hole Ø{main['d']:g}"
        nm += f" {'through' if thr else 'depth ' + format(sum(s['depth'] for s in stack), 'g')}"
        if n > 1: nm = f"{n} × " + nm
        if dmax >= 16: ops = ['helix-bore', 'circle-mill'] if dmax < 40 else ['circle-mill', 'dynamic-mill']
        else: ops = ['drill']
        if len(stack) > 1: ops = ['drill', 'circle-mill']
        note = f"Ø{main['d']:g} is the tap drill for {tap}: drill, then tap" if tap and not len(stack) > 1 else ''
        z1 = max(h['z1'] for h in hs)
        feat('hole', nm, ops, [i for h in hs for i in h['ids']], note=note, count=n, dia=dmax, drill=main['d'], depth=round(zt - min(min(s0['z0'] for s0 in hh['ids'] and [info[i] for i in hh['ids'] if info[i]['k']=='cylZ']) for hh in hs), 2), pos=[h['ax'] for h in hs])
    # floors below the top
    for d in sorted([d for d in info if d['k'] == 'planeZ' and d['up'] and d['i'] not in used and d['z1'] < zt - eps], key=lambda d: -d['area']):
        depth = round(zt - d['z1'], 2)
        walls = [j for j in adj[d['i']] if info[j]['k'] in ('wall', 'cylZ', 'round', 'slant') and j not in used and info[j]['z0'] >= d['z1'] - eps]
        x0, y0, x1, y1 = d['bb']
        open_ = x0 <= bb.xmin + eps or y0 <= bb.ymin + eps or x1 >= bb.xmax - eps or y1 >= bb.ymax - eps
        if abs(d['z1'] - zb) < eps: continue
        w, h = x1 - x0, y1 - y0
        near = [e for e in info if e['k'] == 'planeZ' and e['up'] and e['i'] != d['i'] and 0.01 < abs(e['z1'] - d['z1']) <= 0.5 and e['area'] > 4 * d['area']]
        if depth <= 0.5 or (d['area'] < 60 and near):
            base = depth if depth <= 0.5 else round(zt - near[0]['z1'], 2)
            feat('engrave', f'Engraved text / marking ({round(abs(depth - base) or depth, 2):g} deep)', ['contour'], [d['i']] + walls, depth=depth, note='Shallow marking: Engrave or a Contour with a small engraving tool (Engrave is not in CADteach yet)')
        elif False:
            feat('engrave', f'Engraving / marking {depth:g} deep', ['contour'], [d['i']] + walls, depth=depth, note='Shallow marking: Engrave or a Contour with a small engraving tool (Engrave is not in CADteach yet)')
        elif open_:
            feat('step', f'Open step {depth:g} deep ({w:.0f} × {h:.0f})', ['dynamic-mill', 'contour', 'area-mill'], [d['i']] + walls, depth=depth, note='Open to the outside: the tool can come in from the side')
        else:
            slot = min(w, h) < 0.35 * max(w, h) and min(w, h) <= 22
            feat('slot' if slot else 'pocket', f"{'Slot' if slot else 'Pocket'} {depth:g} deep ({w:.0f} × {h:.0f})", ['slot-mill', 'contour'] if slot else ['dynamic-mill', 'pocket', 'area-mill'], [d['i']] + walls, depth=depth, width=round(min(w, h), 2))
    # outside profile: walls touching the outer box
    outer = [d['i'] for d in info if d['k'] in ('wall', 'cylZ', 'round') and d['i'] not in used and (d['bb'][0] <= bb.xmin + eps or d['bb'][1] <= bb.ymin + eps or d['bb'][2] >= bb.xmax - eps or d['bb'][3] >= bb.ymax - eps)]
    feat('outside', 'Outside profile', ['contour', 'dynamic-contour', 'peel-mill'], outer, depth=round(bb.zlen, 2))
    # chamfers
    ch = [d['i'] for d in info if d['k'] in ('slant', 'cone') and d['i'] not in used]
    feat('chamfer', f'Chamfers ({len(ch)} faces)', ['model-chamfer', 'contour'], ch)
    for d in [d for d in info if d['k'] == 'sphere' and d['i'] not in used]:
        dep = round(zt - d['z0'], 2); w = d['bb'][2] - d['bb'][0]
        if d['concave']:
            feat('dish', f"Spherical dish SR{d['r']:g}, Ø{w:.0f} at the top, {round(d['z1'] - d['z0'], 2):g} deep", ['revolved'], [d['i']] + [j for j in adj[d['i']] if info[j]['k'] in ('round', 'cone') and j not in used], depth=dep,
                 note='A sphere is the same about any axis through its centre, so Revolved (axis along X through the centre) cuts it from the 2D tab. In production: a 3D finishing toolpath with a ball mill')
        else:
            feat('dome', f"Spherical dome SR{d['r']:g}, Ø{w:.0f}", ['revolved'], [d['i']] + [j for j in adj[d['i']] if info[j]['k'] in ('round',) and j not in used], depth=round(zt - d['z1'], 2),
                 note='Revolved around an axis through the dome centre, or a 3D toolpath. Rough it with Dynamic Mill in steps first')
    rd = [d['i'] for d in info if d['k'] == 'round' and d['i'] not in used]
    feat('round', f'Rounded edges ({len(rd)} faces)', ['swept-2d', 'model-chamfer'], rd, note='Edge rounds: Swept 2D with a ball, or a corner-rounding tool along a Contour')
    ff = [d['i'] for d in info if d['k'] == 'freeform' and d['i'] not in used]
    feat('freeform', f'3D shapes ({len(ff)} faces)', ['lofted', 'coons'], ff, note='Freeform faces: in practice a 3D toolpath on the solid (3D Mill); from the 2D tab only with wireframe toolpaths')
    rest = [d['i'] for d in info if d['i'] not in used and d['k'] in ('wall', 'cylZ')]
    feat('walls', 'Other walls', ['contour'], rest)

    merged = collections.OrderedDict()
    for ft in feats:
        key = (ft['kind'], ft['name'])
        if key in merged:
            m0 = merged[key]; m0['faces'] += ft['faces']; m0['count'] = m0.get('count', 1) + ft.get('count', 1)
            if 'rmin' in ft: m0['rmin'] = min(m0.get('rmin', 99), ft['rmin'])
            if 'pos' in ft: m0.setdefault('pos', []).extend(ft['pos'])
        else: merged[key] = dict(ft)
    feats = []
    for (k, nm), ft in merged.items():
        n = ft.get('count', 1)
        if k in ('pocket', 'slot', 'step', 'engrave', 'dish', 'dome') and n > 1: ft['name'] = f'{n} × ' + nm if k != 'engrave' else nm + f' — {n} faces'
        feats.append(ft)
    # mesh, triangles ordered by face; work zero = centre of the part, Z0 on top
    cx, cy = (bb.xmin + bb.xmax) / 2, (bb.ymin + bb.ymax) / 2
    BRepMesh_IncrementalMesh(sol.wrapped, 0.04, False, 0.35, True)
    pos = []; ind = []; ranges = []
    for i, f in enumerate(faces):
        loc = TopLoc_Location(); tri = BRep_Tool.Triangulation_s(f.wrapped, loc)
        start = len(ind) // 3
        if tri is None: ranges.append((start, 0)); continue
        tr = loc.Transformation(); base = len(pos) // 3
        for k in range(1, tri.NbNodes() + 1):
            p = tri.Node(k).Transformed(tr); pos += [p.X() - cx, p.Y() - cy, p.Z() - zt]
        rev = f.wrapped.Orientation() == TopAbs_REVERSED
        for k in range(1, tri.NbTriangles() + 1):
            a, b, c = tri.Triangle(k).Get()
            if rev: b, c = c, b
            ind += [base + a - 1, base + b - 1, base + c - 1]
        ranges.append((start, len(ind) // 3 - start))
    nv = len(pos) // 3
    with open(f'{out}/{pid}.bin', 'wb') as fh:
        fh.write(struct.pack(f'<{len(pos)}f', *pos))
        fh.write(struct.pack(f'<{len(ind)}{"H" if nv < 65536 else "I"}', *ind))
    for ft in feats:
        if 'pos' in ft: ft['pos'] = [[round(p[0] - cx, 2), round(p[1] - cy, 2)] for p in ft['pos']]
    return dict(id=pid, size=[round(bb.xlen, 2), round(bb.ylen, 2), round(bb.zlen, 2)], nv=nv, nt=len(ind) // 3, idx32=nv >= 65536, ranges=ranges, faces=len(faces), features=feats)

res = []
for f in sorted(glob.glob(src + '/*.step'), key=lambda s: int(os.path.basename(s).split('Part')[1].split('_')[0])):
    n = int(os.path.basename(f).split('Part')[1].split('_')[0]); pid = f'part{n}'
    r = analyse(f, pid); r['file'] = os.path.basename(f); res.append(r)
    print(pid, r['size'], r['nt'], 'tris', os.path.getsize(f'{out}/{pid}.bin') // 1024, 'kB')
    for ft in r['features']: print('   ', ft['kind'], '|', ft['name'], '|', ft['ops'], len(ft['faces']))
json.dump(res, open(f'{out}/parts.json', 'w'))
