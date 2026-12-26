#!/usr/bin/env python3
"""Real-capture windows (js/views/shotwin.js): the Multiaxis windows of 2025 and the 2022 windows.

  python3 scripts/live/build_shots.py CAP_DIR DET_DIR [--img] [--report] [set ...]

CAP_DIR  the captures (25/*.jpg, 22/*.jpg), kept outside the repo
DET_DIR  the controls and words found in each of them (scripts/live/detect_shots.py)
--img    also write the pictures (img/mc2025/mx, img/mc2022), sharpened to 2x
Every control gets its label (words beside it), its frame and its field: js/data/mx/fields-*.js for the
multiaxis pages, js/data/dialog-fields.js for the rest. What finds no field is listed: fix the label there, or
here in PATCH / TEXTFIX.
"""
import json, os, re, subprocess, sys, difflib
from collections import Counter, defaultdict
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
args = [a for a in sys.argv[1:] if not a.startswith('--')]
CAP, DET = args[:2]; SETS = args[2:] or ['mx', '22']
IMG = '--img' in sys.argv; REPORT = '--report' in sys.argv

node = lambda code: json.loads(subprocess.run(['node', '--input-type=module', '-e', code], cwd=ROOT, capture_output=True, text=True, check=True).stdout)
MXF = node("const m=await import('./js/data/mx/fields-c.js');console.log(JSON.stringify(m.MX_FIELDS))")
F22 = node("const m=await import('./js/data/fields22.js');console.log(JSON.stringify(m.FIELDS22))")
OLD = node("const m=await import('./js/data/dialog-fields.js');console.log(JSON.stringify(Object.fromEntries(Object.entries(m.FIELDS).filter(([k])=>!k.startsWith('mx-')).map(([k,f])=>[k,{l:f.l,on:f.on,under:f.under}]))))")
from shots_fix import TEXTFIX, PATCH, DROP, VALUE, BOTTOM22, label, false_hit, fid22, rule22   # hand corrections, by capture

norm = lambda s: re.sub(r'[^a-z0-9%#]', '', str(s).lower())
def fixtext(cap, s):
    s = s.replace('|', 'l').strip()
    s = TEXTFIX.get((cap, s), TEXTFIX.get(s, s))
    return re.sub(r'\bdosed\b', 'closed', re.sub(r'\bdearance\b', 'clearance', s)) if s else s

def in_scope(on, key):
    if not on: return 2
    best = 0
    for o in on:
        if o == 'mx' and key.startswith('mx/'): v = 2
        elif key == o or key.startswith(o + '/') or key.startswith(o) and o.endswith('/'): v = 3 + .5 * (o.count('/') > 1 or key == o)
        elif o.startswith('mx/') and o.count('/') == 1 and key.endswith(o[2:]): v = 3
        elif not o.startswith('mx') and (key.startswith(o) or (o.startswith('*/') and key.split('/')[1:2] == [o[2:]])): v = 3
        else: v = 0
        best = max(best, v)
    return best

def match(label, key, unders, F, frame=False, val=None):
    L = norm(label)
    if not L: return None
    best = (0, None, 0)
    U = [norm(u) for u in unders]
    for fid, f in F.items():
        sc = in_scope(f.get('on'), key)
        if not sc: continue
        for li, l in enumerate(f['l']):
            N = norm(l)
            if not N: continue
            r = 1.0 if N == L else difflib.SequenceMatcher(None, N, L).ratio() if min(len(N), len(L)) >= 5 and abs(len(N) - len(L)) <= 4 else 0
            if r < .84: continue
            u = f.get('under')
            if u:
                hit = [i for i, x in enumerate(U) if x in [norm(q) for q in u]] or ([9] if '' in u else [])
                if not hit: continue
                sc2 = sc if hit[0] == 9 else sc + 2 - hit[0] * .1
            else: sc2 = sc
            if bool(f.get('frame')) != frame: sc2 -= 1.5
            s = r * 100 + sc2 * 5
            if val and f.get('o'):                     # a list: its value has to be one of the choices
                s += 12 if difflib.get_close_matches(norm(val), [norm(o) for o in f['o']], 1, .8) else -12
            if s > best[0]: best = (s, fid, li)
    return best[1] and (best[1], best[2])

def centre(i): return i['y'] + i['h'] / 2
row_ = lambda a, b, tol=7: abs(centre(a) - centre(b)) <= tol
def merge_texts(cap, its):
    t = sorted([i for i in its if i['k'] == 't' or (i['k'] == 'bt' and False)], key=lambda i: (round(centre(i) / 5), i['x']))
    out = []
    for i in sorted(t, key=lambda i: i['x']):
        for o in out:
            if abs(centre(o) - centre(i)) <= 6 and -6 <= i['x'] - (o['x'] + o['w']) <= 9:
                x2 = max(o['x'] + o['w'], i['x'] + i['w']); y = min(o['y'], i['y']); y2 = max(o['y'] + o['h'], i['y'] + i['h'])
                o.update(text=o['text'] + ' ' + i['text'], w=x2 - o['x'], y=y, h=y2 - y); break
        else: out.append(dict(i))
    out = [t for t in out if not any(o is not t and o['w'] > t['w'] + 4 and abs(centre(o) - centre(t)) < 6 and o['x'] - 3 <= t['x'] and t['x'] + t['w'] <= o['x'] + o['w'] + 3 for o in out)]   # read twice
    for o in out: o['text'] = fixtext(cap, o['text'])
    return [o for o in out if o['text'] and re.search(r'[A-Za-z%#]', o['text'])]

OCRC = f'{DET}/reocr.json'; CACHE = json.load(open(OCRC)) if os.path.exists(OCRC) else {}
_im = {}
def image(cap):
    if cap not in _im:
        from PIL import Image
        _im.clear(); _im[cap] = Image.open(f'{CAP}/{cap}.jpg').convert('L')
    return _im[cap]
def reocr(cap, box, pad=4):
    """Read one label again, on its own, with the grey text pulled up to black."""
    k = f'{cap}:{",".join(map(str, map(round, box)))}' + (f':{pad}' if pad != 4 else '')
    if k not in CACHE:
        from PIL import Image
        x, y, w, h = box
        im = image(cap).crop((max(0, x - 3), max(0, y - pad), x + w + 4, y + h + pad))
        px = sorted(im.tobytes()); hi = px[int(len(px) * .7)]; lo = px[0]; lo = min(lo, hi - 30)
        im = im.point(lambda v: 255 if v > hi - 8 else int(max(0, (v - lo) / (hi - lo) * 255 * .9)))
        im = im.resize((im.width * 4, im.height * 4), Image.LANCZOS); sheet = Image.new('L', (im.width + 60, im.height + 60), 255); sheet.paste(im, (30, 30))
        f = f'/tmp/r{os.getpid()}.png'; sheet.save(f)
        CACHE[k] = subprocess.run(['tesseract', f, '-', '--psm', '7', '-l', 'eng'], capture_output=True, text=True, env={**os.environ, 'OMP_THREAD_LIMIT': '1'}).stdout.strip()
    return CACHE[k]
novalue = []
PX = 239   # where the page starts: 239 on the multiaxis windows, 450 on the 2D and 3D ones of 2022
OPTS = {re.sub(r'[^a-z0-9]', '', o.lower()): o for f in MXF.values() for o in (f.get('o') or {})}

def focused(cap):
    """Drop-downs with the focus: light blue with a blue border, which the detector skips."""
    from PIL import Image
    im = Image.open(f'{CAP}/{cap}.jpg').convert('RGB'); px = im.load(); out = []
    fill = lambda p: abs(p[0] - 229) < 7 and abs(p[1] - 241) < 6 and p[2] > 246
    y = 82
    while y < im.height - 60:
        x = PX + 5
        while x < im.width - 40:
            if fill(px[x, y]) and fill(px[x + 6, y]):
                a = x
                while a > PX + 5 and fill(px[a - 1, y]): a -= 1
                b = x; miss = 0
                while b < im.width - 12 and miss < 14: b += 1; miss = 0 if fill(px[b, y]) else miss + 1
                b -= miss
                if b - a > 60:
                    line = lambda q: q[0] < 150 and q[2] > q[0] + 30
                    m = (a + b) // 2
                    t = next((q for q in range(y, max(80, y - 22), -1) if sum(line(px[r, q]) for r in range(m, m + 20, 4)) >= 4), None)
                    u = next((q for q in range(y, y + 22) if sum(line(px[r, q]) for r in range(m, m + 20, 4)) >= 4), None)
                    if t is None or u is None: x = b + 4; continue
                    a = b = m
                    while a > PX + 4 and px[a - 1, t][0] < 165: a -= 1
                    while b < im.width - 12 and px[b + 1, t][0] < 165: b += 1
                    if 12 < u - t < 26 and not any(abs(o['y'] - t) < 6 and abs(o['x'] - a) < 8 for o in out): out.append({'k': 'box', 'x': a - 1, 'y': t - 1, 'w': b - a + 3, 'h': u - t + 3, 'arrow': True, 'val': reocr(cap, (a + 6, t + 4, b - a - 28, u - t - 8), 1), 'dis': False})
                x = b + 4
            else: x += 5
        y += 5
    return out

def widen(cap, c):
    """A drop-down found from the middle of its words on: walk left to its real edge, on a row above the words."""
    im = image(cap); y0 = round(c['y']); x = round(c['x'] + 2)
    y = max(range(y0 + 1, y0 + 4), key=lambda y: im.getpixel((x + 2, y))); bg = im.getpixel((x + 2, y))
    if bg < 246: return False
    a = x
    while a > PX + 3 and im.getpixel((a - 1, y)) > 246: a -= 1
    if 4 < c['x'] - a < 170: c.update(w=c['w'] + c['x'] - a + 1, x=a - 1); return True

def forced(cap, k, c):
    """The label by position: hand-set ones, and the two lists of each check on the collision pages."""
    if '_collision' in cap and k == 'co' and c['y'] < 310 and c['x'] < 700 and not re.search('flow|port|curve|swarf_|multisurf|rotary', cap): return 'Strategy and parameters' if (c['y'] - 101) % 104 < 14 or (c['y'] - 101) % 104 > 90 else 'Direction of the fix'
    return label(cap, c)

def inpicture(cap, c):
    """A tick box 'found' in a picture: the page round it is not the grey of the window."""
    im = image(cap); x, y, w, h = (round(c[k]) for k in 'xywh')
    ring = [im.getpixel((min(im.width - 1, max(0, q)), r)) for q in (x - 5, x + w // 2, x + w + 5) for r in (y - 5, y + h + 5)]
    return sorted(ring)[2] < 200

def units(cap, key, F):
    d = json.load(open(f'{DET}/{cap.replace("22/", "22b/") if PX == 450 else cap}.json')); W, H = d['W'], d['H']
    its = [i for i in (d['items'] or []) if not any(abs(i['x'] - x) < 4 and abs(i['y'] - y) < 4 for x, y in DROP.get(cap, []))]
    foc = [f for f in focused(cap) if not any(i['k'] == 'box' and abs(i['y'] - f['y']) < 8 and abs(i['x'] - f['x']) < 20 for i in its)]
    its = [i for i in its if not any(i['k'] in ('t', 'ed', 'ib', 'bt') and f['x'] - 3 <= i['x'] + i['w'] / 2 <= f['x'] + f['w'] + 3 and f['y'] - 2 <= centre(i) <= f['y'] + f['h'] + 2 for f in foc)] + foc
    its = [i for i in its if i['k'] not in ('cb', 'rb') or not inpicture(cap, i) and not false_hit(cap, i)]
    for i in its:
        if i['k'] == 'box' and i.get('arrow') and widen(cap, i): i['val'] = reocr(cap, (i['x'] + 7, i['y'] + 5, i['w'] - 30, i['h'] - 10), 1)
    its += [dict(p) for p in PATCH.get(cap, [])]
    ts = merge_texts(cap, its); used = set()
    for c in its:            # a drop-down found from the middle of its words on: start it where the words start
        if c['k'] == 'box' and c.get('arrow'):
            for t in ts:
                if row_(t, c, 6) and t['x'] < c['x'] < t['x'] + t['w'] + 12 and c['x'] - t['x'] < 130 and norm(t['text']) in [norm(o) for o in OPTS.values()]: c.update(w=c['x'] + c['w'] - t['x'] + 6, x=t['x'] - 6, val=t['text'])
    ctl = [i for i in its if i['k'] in ('ed', 'box', 'ib', 'bt')]
    inside = lambda t, c: c['x'] - 2 <= t['x'] + t['w'] / 2 <= c['x'] + c['w'] + 2 and c['y'] - 2 <= centre(t) <= c['y'] + c['h'] + 2
    ts = [t for t in ts if not any(inside(t, c) for c in ctl) and not any(i['w'] > 60 and i['h'] > 60 and inside(t, i) for i in its if i['k'] == 'im')]
    known = {norm(l) for f in F.values() for l in f['l']}
    for t in ts:
        if norm(t['text']) in known: continue
        r = fixtext(cap, re.sub(r'^[^A-Za-z0-9%#(]+|[^A-Za-z0-9%)\].:]+$', '', reocr(cap, (t['x'], t['y'], t['w'], t['h']))))
        if r and (norm(r) in known or norm(r) in OPTS or len(re.sub('[^A-Za-z]', '', r)) >= len(re.sub('[^A-Za-z]', '', t['text']))): t['text'] = r
    # words of one label that were found apart: join them when the whole is a label we know
    scoped = {}
    for f in F.values():
        if in_scope(f.get('on'), key):
            for l in f['l']: scoped[norm(l)] = l
    def like(x):
        n = norm(x)
        if n in scoped: return scoped[n]
        c = difflib.get_close_matches(n, scoped, 1, .87) if len(n) >= 6 else []
        return scoped[c[0]] if c else None
    ts.sort(key=lambda t: t['x'])
    for n in (5, 4, 3, 2):
        for t in list(ts):
            if t not in ts: continue
            g = [t]
            while len(g) < n:
                q = [o for o in ts if row_(o, g[-1], 7) and 0 <= o['x'] - g[-1]['x'] - g[-1]['w'] <= 45 or o is not g[-1] and row_(o, g[-1], 7) and -3 <= o['x'] - g[-1]['x'] - g[-1]['w'] < 0]
                if not q: break
                g.append(min(q, key=lambda o: o['x']))
            if len(g) < n or all(like(o['text']) for o in g): continue
            box = (t['x'], min(o['y'] for o in g), g[-1]['x'] + g[-1]['w'] - t['x'], 0); box = (*box[:3], max(o['y'] + o['h'] for o in g) - box[1])
            if any(inside({'x': box[0], 'w': box[2], 'y': box[1], 'h': box[3]}, c) for c in ctl): continue
            hit = like(' '.join(o['text'] for o in g)) or like(reocr(cap, box))
            if hit:
                for o in g[1:]: ts.remove(o)
                t.update(text=hit, x=box[0], y=box[1], w=box[2], h=box[3])
    ts = [t for t in ts if like(t['text']) or not any(row_(t, c) and 0 <= t['x'] - c['x'] - c['w'] <= 14 for c in ctl)]
    ts = [t for t in ts if len(re.sub('[^A-Za-z0-9]', '', t['text'])) >= 3 or norm(t['text']) in known]
    # a greyed drop-down the detector took for words: one of its options, with room for the arrow
    for t in list(ts):
        o = OPTS.get(re.sub(r'[^a-z0-9]', '', t['text'].lower()))
        if o and norm(o) not in known or o and any(abs(centre(q) - centre(t)) < 8 and q['x'] + q['w'] < t['x'] - 12 for q in ts if q is not t) and not any(row_(t, c) and 0 <= t['x'] - c['x'] - c['w'] <= 14 for c in its if c['k'] in ('cb', 'rb')):
            im = image(cap); y = round(centre(t)); x = round(t['x'] + t['w'] + 6); bg = im.getpixel((min(im.width - 1, x), y)); end = None
            if '-' in o and '-' not in t['text'] or any(row_(q, t, 6) and -2 <= t['x'] - q['x'] - q['w'] <= 9 for q in ts if q is not t) or any(abs(w[2] + w[4] / 2 - centre(t)) < 6 and 0 <= t['x'] - w[1] - w[3] <= 6 for w in d['words']): continue   # plain words that happen to be an option
            while x < min(im.width - 20, t['x'] + 420):
                if abs(im.getpixel((x, y)) - bg) > 14 or abs(im.getpixel((x, y + 2)) - bg) > 14: end = x; break
                x += 1
            if end:
                ts.remove(t); its.append({'k': 'box', 'x': t['x'] - 5, 'y': round(centre(t)) - 10, 'w': end + 14 - t['x'] + 5, 'h': 21, 'arrow': True, 'val': o, 'dis': True})
    for i in list(its):
        if i['k'] == 'box' and i.get('arrow'):
            if widen(cap, i): i['val'] = reocr(cap, (i['x'] + 7, i['y'] + 5, i['w'] - 30, i['h'] - 10), 1)
            if i['w'] < 60 and image(cap).getpixel((round(i['x'] + 3), round(i['y'] + 3))) < 246: its.remove(i)   # a frame title, not a list
    gbs = [i for i in its if i['k'] == 'gb']
    for g in gbs:
        c = [t for t in ts if abs(centre(t) - g['y']) <= 9 and g['x'] - 2 <= t['x'] <= g['x'] + g['w'] * .6]
        g['title'] = min(c, key=lambda t: t['x']) if c else None
    def unders(i):
        c = [g for g in gbs if g['title'] and g['x'] - 2 <= i['x'] + i['w'] / 2 <= g['x'] + g['w'] and g['y'] - 9 <= centre(i) <= g['y'] + g['h'] + 2]
        return [g['title']['text'] for g in sorted(c, key=lambda g: g['w'] * g['h'])]
    U = []
    row = lambda a, b, tol=9: abs(centre(a) - centre(b)) <= tol
    ticks = [i for i in its if i['k'] in ('cb', 'rb') and not any(row_(t, i) and t['x'] < i['x'] - 6 and t['x'] + t['w'] > i['x'] + i['w'] + 3 and t['w'] < 330 for t in ts)]
    for c in ticks:
        l = [t for t in ts if row(c, t, 7) and 0 <= t['x'] - (c['x'] + c['w']) <= 14 and id(t) not in used]
        l = l[0] if l else None
        if not l:   # the label can sit on the left ("Limit area by height [ ]")
            q = [t for t in ts if row(c, t, 7) and t['x'] < c['x'] and id(t) not in used and not any(row(o, t) and t['x'] - o['x'] < 25 and o['x'] < t['x'] for o in ticks if o is not c)]
            l = max(q, key=lambda t: t['x']) if q else None
        if l: used.add(id(l))
        U.append({'k': c['k'], 'c': c, 'l': l, 'on': c.get('on'), 'd': c.get('dis')})
    ctr = [i for i in its if i['k'] in ('ed', 'box', 'ib', 'bt')]
    for c in sorted(ctr, key=lambda i: i['x']):
        k = 'co' if c['k'] == 'box' and c.get('arrow') else 'ed' if c['k'] in ('ed', 'box') else 'ib'
        val = fixtext(cap, c.get('val') or '')
        if c['k'] == 'bt' and len(re.sub(r'[^A-Za-z]', '', val)) >= 3: # a button with words is its own label
            U.append({'k': 'bt', 'c': c, 'l': None, 'text': val, 'd': c.get('dis')}); continue
        if k == 'co' and any(u['k'] == 'co' and abs(u['c']['y'] - c['y']) < 8 and u['c']['x'] < c['x'] + c['w'] and c['x'] < u['c']['x'] + u['c']['w'] for u in U): continue   # found twice
        if k == 'co' and forced(cap, k, c): U.append({'k': k, 'c': c, 'l': None, 'v': val, 'd': c.get('dis')}); continue
        q = [t for t in ts if row(c, t) and t['x'] + t['w'] <= c['x'] + 6 and c['x'] - t['x'] - t['w'] < 430]
        # not across a frame border
        gb = min([g for g in gbs if g['x'] <= c['x'] + c['w'] / 2 <= g['x'] + g['w'] and g['y'] <= centre(c) <= g['y'] + g['h']], key=lambda g: g['w'] * g['h'], default=None)
        if gb: q = [t for t in q if t['x'] >= gb['x'] - 3]
        l = max(q, key=lambda t: t['x']) if q else None
        own = next((u for u in U if l is not None and u['l'] is l), None)
        if k == 'co' and (own or l is None or id(l) in used):       # a second list on the row that has a field of its own
            b = [(in_scope(x.get('on'), key), fid) for fid, x in F.items() if x.get('byval') and in_scope(x.get('on'), key) and any(norm(o) == norm(val) or difflib.SequenceMatcher(None, norm(o), norm(val)).ratio() > .85 for o in x.get('o') or {})]
            if b and max(b)[1] != 'mx-link-move': U.append({'k': k, 'c': c, 'l': None, 'v': val, 'd': c.get('dis'), 'fid': max(b)[1]}); continue
        if own: own.setdefault('more', []).append((k, c, val)); continue
        if l is None or id(l) in used and not own:
            near = [u for u in U if u['c'] and row(c, u['c'], 10) and u['c']['x'] < c['x'] and (not gb or u['c']['x'] >= gb['x'] - 3)]
            if near: max(near, key=lambda u: u['c']['x']).setdefault('more', []).append((k, c, val)); continue
        if l is None: # a heading line just above, or the frame
            q = [t for t in ts if 4 < c['y'] - t['y'] < 34 and abs(t['x'] - c['x']) < 60]
            l = max(q, key=lambda t: t['y']) if q else None
        if l is not None: used.add(id(l))
        U.append({'k': k, 'c': c, 'l': l, 'v': val, 'd': c.get('dis')})
    titles = {id(g['title']) for g in gbs if g['title']}
    for t in ts:
        if id(t) not in used: U.append({'k': 'fr' if id(t) in titles else 't', 'c': None, 'l': t})
    out, miss = [], []
    R = lambda i: [round(i['x']), round(i['y']), round(i['w']), round(i['h'])]
    for u in U:
        lab = (u['c'] and forced(cap, u['k'], u['c'])) or u.get('text') or (u['l'] and u['l']['text']) or ''
        i = u['c'] or u['l']; un = unders(i)
        fx = u['c'] and fid22(cap, u['c'])
        if fx and not fx[2]: continue
        if fx and len(fx) > 4: u['l'] = fx[4] and dict(zip('xywh', fx[4]))
        fx = fx[2:4] if fx else rule22(cap, lab)
        if fx: lab = fx[1]; f = (fx[0], next((q for q, l in enumerate((F.get(fx[0]) or F22[fx[0]])['l']) if norm(l) == norm(lab)), 0))
        else: f = (u['fid'], 0) if u.get('fid') else match(lab, key, un, F, u['k'] == 'fr', u.get('v') if u['k'] == 'co' else None) if lab else None
        if not f and u['k'] == 'co' and u.get('v'):          # a list with no label: its value names it
            f = match(u['v'], key, un, F)
            if not f:
                c = [(in_scope(x.get('on'), key) + (1 if x.get('byval') else 0), fid) for fid, x in F.items() if any(norm(o) == norm(u['v']) for o in (x.get('o') or {})) and in_scope(x.get('on'), key)]
                if c: f = (max(c)[1], 0)
        if not f and not lab and un: f = match(un[0], key, un[1:], F, True) or match(un[0], key, un[1:], F)
        if not f:
            if lab or u['k'] in ('co', 'ed'): miss.append((lab or u.get('v') or '?', u['k'], un[:1], R(i)))
            if not lab or u['k'] in ('t', 'fr'): continue
        e = {'k': u['k'], 'n': lab.rstrip(':').strip()}
        if u['c']: e['c'] = R(u['c'])
        if u['l']: e['l'] = R(u['l'])
        if f: e['f'] = f[0]; e['i'] = f[1]; e['n'] = lab if fx else F[f[0]]['l'][f[1]].rstrip(':') if u['k'] != 'co' or lab else F[f[0]]['l'][0]
        if u['k'] == 'co' and f:                                   # the value, spelled as in the list
            O = {norm(o): o for o in ((F.get(f[0]) or F22[f[0]]).get('o') or {})}
            def opt(v):
                n = norm(v or '')
                if n in O: return O[n]
                c = difflib.get_close_matches(n, O, 1, .72) if n else []
                return O[c[0]] if c else None
            if O:
                c = u['c']; v = opt(u.get('v'))
                v = opt(reocr(cap, (c['x'] + 7, c['y'] + 5, c['w'] - 30, c['h'] - 10), 1)) or v
                v = VALUE.get(cap, {}).get(f[0], v)
                if v: u['v'] = v
                else: novalue.append((cap, F[f[0]]['l'][0], u.get('v'), list(O.values())[:4]))
        if u.get('v'): e['v'] = u['v']
        if u.get('on'): e['on'] = 1
        if u.get('d'): e['d'] = 1
        if un and u['k'] != 'fr': e['u'] = un[0]
        if u.get('more'): e['m'] = [[k, *R(c), v] for k, c, v in u['more']]
        out.append(e)
    for e in [e for e in out if e['k'] == 't' and e.get('f')]:
        m = [o for o in out if o.get('f') == e['f'] and o.get('c') and abs(o['c'][1] + o['c'][3] / 2 - e['l'][1] - e['l'][3] / 2) <= 9 and o['c'][0] > e['l'][0]]
        if m: m[0]['l'] = e['l']; out.remove(e)
    out.sort(key=lambda e: ((e.get('c') or e['l'])[1] // 8, (e.get('c') or e['l'])[0]))
    return W, H, out, miss

def picture(src, dst, box):
    from PIL import Image, ImageFilter
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    im = Image.open(src).convert('RGB').crop(box)
    im = im.resize((im.width * 2, im.height * 2), Image.LANCZOS).filter(ImageFilter.UnsharpMask(1.6, 90, 2))
    im.save(dst, 'WEBP', quality=72, method=6)

if __name__ == '__main__':
    allmiss = Counter(); where = defaultdict(set); total = 0
    if 'mx' in SETS:
        WIN = node("const m=await import('./js/data/mx/windows.js');console.log(JSON.stringify(m.WINDOWS))")
        PAGES = {}
        for op, w in WIN.items():
            for l, k, dep, views in w['tree']:
                if not k or k.startswith('common/'): continue
                PAGES.setdefault(op, {}).setdefault(k, [])
                for name, cap in views:
                    W, H, us, miss = units('25/' + cap, k, MXF)
                    total += len(us)
                    for m in miss: allmiss[m[0]] += 1; where[m[0]].add((cap, m[1], tuple(m[2]), tuple(m[3])))
                    bottom = min(H - 34, max([(e.get('c') or e['l'])[1] + (e.get('c') or e['l'])[3] for e in us] + [470]) + 24)
                    if k.endswith('/type'): bottom = 560
                    PAGES[op][k].append({'n': name, 'img': f'img/mc2025/mx/{cap}.webp', 'h': bottom - 79, 's': us})
                    if IMG:
                        dst = f'{ROOT}/img/mc2025/mx/{cap}.webp'
                        from shots_fix import retouch
                        src = retouch(f'{CAP}/25/{cap}.jpg', cap)
                        picture(src, dst, (239, 79, W - 9, bottom))
        os.makedirs(f'{ROOT}/js/data/shots', exist_ok=True)
        for op, p in PAGES.items():
            open(f'{ROOT}/js/data/shots/{op}.js', 'w').write('// generated by scripts/live/build_shots.py\nexport default ' + json.dumps(p, ensure_ascii=False, separators=(',', ':')) + ';\n')
        # which fields each page shows, for the guide (js/data/ops/multiaxis.js)
        PF = {k: list(dict.fromkeys(f"{e['f'][3:]}" for v in vs for e in v['s'] if e.get('f') and not MXF[e['f']].get('frame'))) for p in PAGES.values() for k, vs in p.items()}
        open(f'{ROOT}/js/data/mx/page-fields.js', 'w').write('// generated by scripts/live/build_shots.py: the fields found on each multiaxis page\nexport const PAGE_FIELDS = ' + json.dumps(PF, separators=(',', ':')).replace('],', '],\n') + ';\n')
    if '22' in SETS:
        W22 = node("const m=await import('./js/data/win22.js');console.log(JSON.stringify(m.WIN22))")
        AS = {'common/break': 'common/linking', 'common/linking': 'common/linking', 'drill/tip-comp': 'drill/linking', 'area/transitions': 'hst/entry'}   # pages that sit elsewhere in 2025
        done, PAGES = {}, {}
        for op, w in W22.items():
            for l, k, dep, views in w['tree']:
                for name, cap in views:
                    PX = 239 if w['bar'] == 'mx' and not cap.startswith('common_') else 450
                    if (k, cap) not in done:
                        W, H, us, miss = units('22/' + cap, AS.get(k, k), MXF if PX == 239 else OLD)
                        total += len(us)
                        for m in miss: allmiss[m[0]] += 1; where[m[0]].add(('22/' + cap, m[1], tuple(m[2]), tuple(m[3])))
                        bottom = min(H - 34, max([(e.get('c') or e['l'])[1] + (e.get('c') or e['l'])[3] for e in us] + [470]) + 24)
                        if k.endswith('/type'): bottom = 640
                        if cap in BOTTOM22: bottom = BOTTOM22[cap]
                        done[k, cap] = {'img': f'img/mc2022/{cap}.webp', 'h': bottom - 79, 'x': PX, 's': us}
                        if IMG: picture(f'{CAP}/22/{cap}.jpg', f'{ROOT}/img/mc2022/{cap}.webp', (PX, 79, W - 9, bottom))
                    PAGES.setdefault('common' if k.startswith('common/') else op, {}).setdefault(k, [])
                    v = {'n': name, **done[k, cap]}
                    if v not in PAGES['common' if k.startswith('common/') else op][k]: PAGES['common' if k.startswith('common/') else op][k].append(v)
        os.makedirs(f'{ROOT}/js/data/shots22', exist_ok=True)
        for op, p in PAGES.items():
            open(f'{ROOT}/js/data/shots22/{op}.js', 'w').write('// generated by scripts/live/build_shots.py (Mastercam 2022)\nexport default ' + json.dumps(p, ensure_ascii=False, separators=(',', ':')) + ';\n')
    json.dump(CACHE, open(OCRC, 'w'))
    print('units', total, 'unmatched', sum(allmiss.values()), 'distinct', len(allmiss))
    if REPORT:
        for q in novalue: print('NOVAL', *q)
        ctls = sorted((a, r[1], r[0], b, l, '/'.join(u)) for l, w in where.items() for a, b, u, r in w if b not in ('t', 'fr'))
        print(len(ctls), 'controls'); print('\n'.join(f"{a} {x},{y} {b} {l!r} {u}" for a, y, x, b, l, u in ctls)); print('--')
        for l, n in sorted(allmiss.items(), key=lambda q: -q[1]):
            c = sorted(where[l]); print(f'{n:3} {l!r}  ', '; '.join(f'{a}:{b}:{"/".join(u)}@{r[0]},{r[1]}' for a, b, u, r in c[:3]))
