import json, sys
d = json.load(open(sys.argv[2] if len(sys.argv) > 2 else 'out/parts.json'))
meta = json.load(open(__import__('os').path.join(__import__('os').path.dirname(__file__), 'step-parts-meta.json'))) if len(sys.argv) > 1 else {}
out = ["// The user's own practice parts (STEP files from his 2D PRACTICE folder), analysed by",
       "// scripts/analyse-step.py: features found on the solid, the toolpath each one needs, and the",
       "// triangle range of every face so the viewer can light a feature up. Generated: do not edit by hand.",
       "export const stepParts = ["]
for p in d:
    m = meta.get(p['id'], {})
    feats = []
    for f in p['features']:
        g = {k: v for k, v in f.items() if k not in ('faces',)}
        g['faces'] = f['faces']
        feats.append(g)
    rec = dict(id=p['id'], n=int(p['id'][4:]), level=m.get('level', 'beginner'), test=m.get('test', False), tier=m.get('tier'), op=m.get('op'), **({'product': m['product']} if m.get('product') else {}), mat=m.get('mat', ''), file=p['file'], name=m.get('name', 'Part ' + p['id'][4:]), blurb=m.get('blurb', ''), size=p['size'], nv=p['nv'], nt=p['nt'], idx32=p['idx32'], ranges=p['ranges'], features=feats)
    out.append('  ' + json.dumps(rec, separators=(',', ':')) + ',')
out.append('];')
open('/home/claude/cadteach/js/data/step-parts.js', 'w').write('\n'.join(out) + '\n')
print('ok', sum(len(l) for l in out) // 1024, 'kB')
