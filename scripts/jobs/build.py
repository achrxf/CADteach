"""Builds the practice jobs modelled in scripts/jobs/models*.py:
parts/user/partN.step (work zero: part centre, Z0 on top), viewer/models/partN.json (+ _feat.json for Edit model)
and scripts/jobs/out/models.json (lettered features for js/data/practice3d-gen.js).
Run: python3 scripts/jobs/build.py [N ...]   (then scripts/jobs/pipeline.sh does the rest)"""
import sys, os, json, base64, tempfile, re, pathlib
import cadquery as cq
sys.path.insert(0, os.path.dirname(__file__))
from models import PARTS

ROOT = pathlib.Path(__file__).resolve().parents[2]
OUT = ROOT / 'scripts/jobs/out'; OUT.mkdir(exist_ok=True)
only = {int(a) for a in sys.argv[1:]}
TOL = dict(tolerance=0.05, angularTolerance=0.25)


def stl_b64(shape):
    with tempfile.NamedTemporaryFile(suffix='.stl', delete=False) as f: p = f.name
    cq.exporters.export(cq.Workplane().add(shape), p, **TOL)
    b = base64.b64encode(open(p, 'rb').read()).decode(); os.unlink(p); return b


def fmt(v): return f'{round(v, 1):g}'


db_path = OUT / 'models.json'
db = json.loads(db_path.read_text()) if db_path.exists() else {}
for P in PARTS:
    if only and P.n not in only: continue
    try:
        for f in P.feats:
            assert all(t.isValid() for t in f['tools']), f['name']
        s = P.solid()
        assert s.isValid(), 'final solid not valid'
    except Exception as ex:
        print('FAILED', P.n, P.name, ex); continue
    bb = cq.occ_impl.geom.BoundBox._fromTopoDS(s.wrapped, optimal=True)
    # work zero = centre of the part's box, Z0 on the top: move everything there
    cx, cy = (bb.xmin + bb.xmax) / 2, (bb.ymin + bb.ymax) / 2
    if abs(cx) > 0.01 or abs(cy) > 0.01 or abs(bb.zmax) > 0.01:
        v = cq.Vector(-cx, -cy, -bb.zmax)
        s = s.translate(v); P.base = P.base.translate(v)
        for f in P.feats:
            f['tools'] = [t.translate(v) for t in f['tools']]
            if f['at']: f['at'] = (f['at'][0] - cx, f['at'][1] - cy, f['at'][2] - bb.zmax)
        bb = cq.occ_impl.geom.BoundBox._fromTopoDS(s.wrapped, optimal=True)
    X, Y, H = bb.xlen, bb.ylen, bb.zlen
    cq.exporters.export(cq.Workplane().add(s), str(ROOT / f'parts/user/part{P.n}.step'))
    (ROOT / f'viewer/models/part{P.n}.json').write_text(json.dumps({'b64': stl_b64(s)}))
    feats = [{'op': f['op'], 'name': f'{chr(65 + i)} — {f["name"]}', 'parts': [stl_b64(t) for t in f['tools']]} for i, f in enumerate(P.feats)]
    (ROOT / f'viewer/models/part{P.n}_feat.json').write_text(json.dumps({'base': stl_b64(P.base), 'feats': feats}))
    rows = []
    for i, f in enumerate(P.feats):
        tb = f['tools'][0].BoundingBox()
        if f['at']: x, y, z = f['at']
        else:
            x, y = (tb.xmin + tb.xmax) / 2, (tb.ymin + tb.ymax) / 2
            z = tb.zmax if f['op'] == 'union' else (0 if f['kind'] == 'hole' else max(tb.zmin, -H))
        rows.append([chr(65 + i), round(x, 1), round(y, 1), round(z, 1), f['name'], f['how']])
    hl = []
    for f in P.feats:
        if f['kind'] != 'hole': continue
        for t in f['tools']:
            tb = t.BoundingBox()
            if abs(tb.xlen - tb.ylen) < 0.05: hl.append([round((tb.xmin + tb.xmax) / 2, 3), round((tb.ymin + tb.ymax) / 2, 3), round(tb.xlen / 2, 3)])
    nops = 1 + sum(len(re.split(r'\s\+\s', f['how'])) for f in P.feats)
    round_ = abs(X - Y) < 0.6 and getattr(P, 'round', False)
    size = f'Ø{fmt(X)} × {fmt(H)}' if round_ else f'{fmt(X)} × {fmt(Y)} × {fmt(H)}'
    db[str(P.n)] = dict(id=P.n, file=f'models/part{P.n}.json', name=f'Part {P.n} — {P.name}', mat=P.mat, size=size,
                        stock=[round(X + 5), round(Y + 5), round(H + P.stock_top), P.stock_top], ops=nops if not P.test else 'you decide',
                        test=P.test, holes=hl, feats=rows if not P.test else [r[:5] + ['Test: pick the toolpaths'] for r in rows],
                        meta=dict(name=P.name, level=P.level, mat=P.mat, blurb=P.blurb, test=P.test, tier=P.tier, op=P.op, **({'product': P.product} if getattr(P, 'product', None) else {})))
    print(P.n, P.name, size, len(P.feats), 'features')
    db_path.write_text(json.dumps(db, indent=1))
db_path.write_text(json.dumps(db, indent=1))
