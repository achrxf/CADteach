#!/usr/bin/env python3
"""Interactive Mastercam dialogs: crop each capture to its panel, save it as webp, find every label (OCR in
ocr.json) and match it to an explanation in js/data/dialog-fields.js. Writes js/data/dialog-spots.js.
Usage: python3 scripts/dialogs/build.py RAW_DIR      (RAW_DIR holds the captures named like pocket_cut_island-facing.jpg)
Prints the labels it could not match, so they can be added to dialog-fields.js."""
import json, re, subprocess, sys, os, difflib, fnmatch
from PIL import Image
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
RAW = sys.argv[1] if len(sys.argv) > 1 else None   # without raw captures: keep the webp files, redo only the hotspots
OUT_IMG = os.path.join(ROOT, 'img/mc2025/dlg'); os.makedirs(OUT_IMG, exist_ok=True)
spec = json.loads(subprocess.run(['node', '-e', """
Promise.all([import('./js/data/dialog-fields.js'), import('./js/data/dialogs.js')]).then(([f, d]) =>
  console.log(JSON.stringify({ fields: f.FIELDS, dialogs: d.DIALOGS, variants: d.VARIANTS })))"""], cwd=ROOT, capture_output=True, text=True, check=True).stdout)
OCR = json.load(open(os.path.join(os.path.dirname(__file__), 'ocr.json')))
FIELDS = spec['fields']

def norm(s):
    s = s.lower().replace('dearance', 'clearance').replace('cyde', 'cycle').replace('dosed', 'closed').replace('too!', 'tool') \
        .replace('flumber', 'number').replace('gouae', 'gouge').replace('lenath', 'length').replace('alona', 'along').replace('zigzaq', 'zigzag') \
        .replace('indude', 'include').replace('rousghing', 'roughing').replace('dril ', 'drill ').replace('drif', 'drill')
    s = re.sub(r'[^a-z0-9#%/&+\- ]', ' ', s)
    s = re.sub(r'\s+', ' ', s).strip()
    s = re.sub(r'^(o|oo|c|j|cj|v|i|l|ii|ei|e|a|fe)\s+', '', s)  # radio / checkbox glyphs read as letters
    return s
def variants_of(t):
    n = norm(t); out = {n}
    if re.match(r'^o[a-z]{3,}', n): out.add(n[1:])
    return out

LAB = [(fid, norm(l), i) for fid, f in FIELDS.items() for i, l in enumerate(f['l'])] + \
      [(fid, norm(a), f['l'].index(c)) for fid, f in FIELDS.items() for a, c in f.get('a', [])]
def in_scope(f, key):
    on = f.get('on')
    if not on: return True
    return any(fnmatch.fnmatch(key, o) if '*' in o else (key == o or key.startswith(o)) for o in on)

def phrases(ws):
    ws = sorted(ws, key=lambda w: (w['y'] + w['h'] / 2, w['x']))
    lines = []
    for w in ws:
        cy = w['y'] + w['h'] / 2
        for L in lines:
            if abs(L['cy'] - cy) < max(5, w['h'] * 0.55): L['ws'].append(w); break
        else: lines.append({'cy': cy, 'ws': [w]})
    out = []
    for L in lines:
        ws2 = sorted(L['ws'], key=lambda w: w['x']); cur = [ws2[0]]
        for w in ws2[1:]:
            p = cur[-1]
            if w['x'] - (p['x'] + p['w']) < max(9, p['h'] * 0.9): cur.append(w)
            else: out.append(cur); cur = [w]
        out.append(cur)
    res = []
    for g in out:
        x0 = min(w['x'] for w in g); y0 = min(w['y'] for w in g); x1 = max(w['x'] + w['w'] for w in g); y1 = max(w['y'] + w['h'] for w in g)
        res.append({'t': ' '.join(w['t'] for w in g), 'x': x0, 'y': y0, 'w': x1 - x0, 'h': y1 - y0})
    return res

def crop_for(key, W, H, fam):
    s = W / 1136
    if fam == 'tree' and W in (1136, 1022, 795, 682, 568): return (int(450 * s), int(80 * s), int(1134 * s), int(888 * s))
    if fam == 'fbm' and W in (1136, 1022, 795, 682, 568): return (int(185 * s), int(80 * s), int(863 * s), int(735 * s))
    return (0, 0, W, H)

def score(c, l):
    if c == l: return 1.0
    r = difflib.SequenceMatcher(None, c, l).ratio()
    if r >= 0.84: return r
    if len(c) >= 9 and l.startswith(c): return 0.8
    if len(l) >= 9 and c.startswith(l) and len(c) - len(l) <= 8: return 0.82
    return 0

def headers_of(p, ps, s):
    # group titles above this label (nearest first): any of them can satisfy an entry's "under"
    hs = []
    for q in ps:
        if q is p: continue
        dy = p['y'] - q['y']
        if 2 < dy < 170 * s and p['x'] - 70 * s <= q['x'] <= p['x'] + 8 * s: hs.append((dy, q['t']))
    return [norm(t) for _, t in sorted(hs)[:7]]

def match(p, key, ps, s, text=None):
    best = (0, None)
    hdrs = headers_of(p, ps, s)
    for v in variants_of(text or p['t']):
        if len(v) < 2: continue
        for fid, l, li in LAB:
            sc = score(v, l)
            if not sc: continue
            f = FIELDS[fid]
            if not in_scope(f, key): continue
            if f.get('under'):
                if not any(score(h, norm(u)) or (h and norm(u) in h) for h in hdrs for u in f['under']): continue
                sc += 0.4
            if f.get('on'): sc += 0.3
            if sc > best[0]: best = (sc, (fid, li))
    return best[1]

fam_of = {}
for d in spec['dialogs']:
    for _, k, _ in d['tree']:
        if k: fam_of.setdefault(k, d['kind'])
keys = set()
for d in spec['dialogs']:
    for _, k, _ in d['tree']:
        if not k: continue
        if k in spec['variants']:
            for _, v in spec['variants'][k]['options']: keys.add(k + ('@' + v if v else ''))
        else: keys.add(k)
SPOTS, missing, unmatched = {}, [], {}
# pages where OCR joined two columns into one phrase: boxes that start left of x0 end at x1 at most
CLAMP = {'fbm-mill/helix-bore': (300, 440)}
# boxes OCR cannot find (empty lists, three-letter radio buttons): [field, x, y, w, h] in cropped-image pixels
MANUAL = {
    'fbm-mill/features': [['fbm-features', 0, 0, 654, 430]],
    'pocket/entry@off': [['entry-type', 12, 4, 160, 18]],
    'tabbed/misc-values': [['misc-values', 22, 60, 470, 468], ['misc-values', 508, 60, 470, 468]],
    'common/tool': [['spindle-speed', 445, 296, 160, 20], ['cs', 445, 320, 160, 18], ['rctf', 301, 272, 120, 20]],
}
for key in sorted(keys):
    raw = key.replace('/', '_').replace('@', '_')
    src = os.path.join(RAW, raw + '.jpg') if RAW else ''
    fn = raw + '.webp'
    have_raw = RAW and os.path.exists(src)
    if not have_raw and not (raw in OCR and os.path.exists(os.path.join(OUT_IMG, fn)) and not RAW): missing.append(key); continue
    if have_raw: im = Image.open(src).convert('RGB'); W, H = im.size
    else: W, H = OCR[raw]['W'], OCR[raw]['H']
    fam = fam_of.get(key.split('@')[0], 'tree')
    if key.startswith(('holes/hole-def', 'hst/chain-options')): fam = 'full'
    x0, y0, x1, y1 = crop_for(key, W, H, fam)
    if have_raw: im.crop((x0, y0, x1, y1)).save(os.path.join(OUT_IMG, fn), 'WEBP', quality=86, method=6)
    s = W / 1136 if W in (1136, 1022, 795, 682, 568) else 1.0
    ps = [p for p in phrases(OCR[raw]['words']) if p['x'] >= x0 and p['y'] >= y0 and p['x'] + p['w'] <= x1 + 2 and p['y'] + p['h'] <= y1 + 2]
    for p in ps: p['x'] -= x0; p['y'] -= y0
    spots, used = [], set()
    # two-line labels: try the phrase merged with the one right below it first
    for i, p in enumerate(ps):
        if i in used or not re.search(r'[A-Za-z]{2,}', p['t']): continue
        fid = None
        for j, q in enumerate(ps):
            if j != i and j not in used and abs(q['x'] - p['x']) < 6 * s + 4 and 0 < q['y'] - (p['y'] + p['h']) < p['h'] * 0.9:
                f2 = match(p, key, ps, s, p['t'] + ' ' + q['t'])
                if f2:
                    fid = f2; used.add(j)
                    p = {'t': p['t'] + ' ' + q['t'], 'x': min(p['x'], q['x']), 'y': p['y'], 'w': max(p['x'] + p['w'], q['x'] + q['w']) - min(p['x'], q['x']), 'h': q['y'] + q['h'] - p['y']}
                    break
        fid = fid or match(p, key, ps, s)
        if not fid:
            if len(norm(p['t'])) >= 4 and re.search(r'[a-z]{3,}', norm(p['t'])): unmatched.setdefault(key, []).append(p['t'])
            continue
        used.add(i)
        fid, li = fid
        spots.append([fid, p['x'], p['y'], p['w'], p['h'], p['y'] + p['h'] / 2, li])
    # widen each label to the right over its value boxes (numbers, short words) on the same row
    matched_ids = {id(p) for p in ps if any(abs(p['x'] - r[1]) < 1 and abs(p['y'] - r[2]) < 1 for r in spots)}
    vals = [p for p in ps if id(p) not in matched_ids]
    res = []
    for fid, x, y, w, h, cy, li in spots:
        right = x + w
        nxt = min([o[1] for o in spots if (abs(o[5] - cy) < h * 0.8 or (o[2] < y + h + 6 * s and o[2] + o[4] > y - 6 * s)) and o[1] > x + w] or [x + w + 300 * s])
        # chain along the row: each value box must start close to the right edge so far (never jump a column)
        row = sorted((v for v in vals if abs(v['y'] + v['h'] / 2 - cy) < max(h, v['h']) * 0.8 and x + w < v['x'] < min(nxt, x + w + 260 * s)), key=lambda v: v['x'])
        for v in row:
            if v['x'] - right > 95 * s: break
            if len(v['t'].split()) > 3 and not re.search(r'\d', v['t']): break   # another label, not a value
            right = max(right, v['x'] + v['w'])
        pad = 4 * s
        res.append([fid, round(max(0, x - 18 * s)), round(max(0, y - pad)), round(right - x + 18 * s + pad), round(h + 2 * pad), li])
    # a dropdown value matched on its own (comp-values, type-of-page) belongs to the label just left of it
    VALUE_IDS = {'comp-values', 'type-of-page'}
    keep = []
    for r in sorted(res, key=lambda r: r[1]):
        if r[0] in VALUE_IDS:
            host = max((q for q in keep if q[0] not in VALUE_IDS and abs((q[2] + q[4] / 2) - (r[2] + r[4] / 2)) < max(q[4], r[4]) * 0.7 and 0 <= r[1] - (q[1] + q[3]) < 140 * s), key=lambda q: q[1], default=None)
            if host:
                x1_ = max(host[1] + host[3], r[1] + r[3]); host[3] = x1_ - host[1]; continue
        keep.append(r)
    res = keep
    # same field twice on one row (label + its own dropdown value): one box
    res.sort(key=lambda r: (r[2], r[1])); merged = []
    for r in res:
        m = next((q for q in merged if q[0] == r[0] and abs((q[2] + q[4] / 2) - (r[2] + r[4] / 2)) < r[4] and r[1] - (q[1] + q[3]) < 220 * s), None)
        if m:
            x1_ = max(m[1] + m[3], r[1] + r[3]); y1_ = max(m[2] + m[4], r[2] + r[4]); m[1] = min(m[1], r[1]); m[2] = min(m[2], r[2]); m[3] = x1_ - m[1]; m[4] = y1_ - m[2]
        else: merged.append(r)
    if key in CLAMP:
        c0, c1 = CLAMP[key]
        for q in merged:
            if q[1] < c0 and q[1] + q[3] > c1: q[3] = c1 - q[1]
    # manual boxes go first, so the smaller OCR boxes stay on top of them
    merged = [list(m) + [0] for m in MANUAL.get(key, [])] + merged
    SPOTS[key] = {'img': 'img/mc2025/dlg/' + fn, 'w': x1 - x0, 'h': y1 - y0, 's': merged}

with open(os.path.join(ROOT, 'js/data/dialog-spots.js'), 'w') as f:
    f.write('// Generated by scripts/dialogs/build.py from the Mastercam 2025 captures: hotspot boxes [field, x, y, w, h] in image pixels.\n')
    f.write('export const SPOTS = ' + json.dumps(SPOTS, separators=(',', ':')) + ';\n')
n = sum(len(v['s']) for v in SPOTS.values())
print(f'{len(SPOTS)} pages, {n} hotspots, missing captures: {missing}')
json.dump(unmatched, open('/tmp/dlg-unmatched.json', 'w'), indent=0)
print('unmatched labels:', sum(len(v) for v in unmatched.values()))
