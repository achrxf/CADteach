#!/usr/bin/env python3
"""Generate the live Mastercam windows of the 2D Mill toolpaths from their captures.

    python3 scripts/live/build_specs.py RAW_DIR [op …]

For each toolpath (js/data/dialogs.js tree windows): every page not hand-built yet (contour.js holds
Contour and the shared pages) is detected with autogen.py, turned into live items, and its pictures
cut to img/mc2025/live/g/. Writes js/data/live/gen-pages.js (pages by key) and js/data/live/gen-ops.js
(one window spec per toolpath: title, tree, Quick View, pages). Detection results are cached in
scripts/live/cache/ (delete a file to redo that page).

Behaviour added on the way:
  · a group frame with a tick box in its title: everything inside follows that box
  · a tick box with boxes on its row: those boxes follow it
  · option buttons in one frame (or one row) are one group
  · what is grey in the capture and follows nothing stays grey
  · a page whose main tick box is off gets the red mark in the tree
  · pages that change with a drop-down (VARIANTS): controls only in some captures show only then"""
import json, os, re, subprocess, sys
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(HERE, '..', '..')
sys.path.insert(0, HERE)
from autogen import detect  # noqa: E402

CACHE = os.path.join(HERE, 'cache')
IMG = os.path.join(ROOT, 'img', 'mc2025', 'live', 'g')
HAND = {'contour/type', 'contour/cut', 'contour/depth', 'contour/lead', 'contour/multi', 'contour/tabs', 'contour/tab-cutoff',
        'common/tool', 'common/holder', 'common/linking', 'common/home', 'common/arc-filter', 'common/planes', 'common/coolant',
        'common/canned-text', 'common/misc-values', 'common/axis-combination', 'common/rotary-axis'}


def node_json(expr):
    """Read js/data with node (DIALOGS, VARIANTS, ops in the 2D Mill product)."""
    code = f"Promise.all([import('./js/data/dialogs.js'), import('./js/data/index.js')]).then(([d, m]) => console.log(JSON.stringify({expr})))"
    return json.loads(subprocess.run(['node', '-e', code], cwd=ROOT, capture_output=True, text=True, check=True).stdout)


def slug(s):
    return re.sub(r'[^a-z0-9]+', '-', s.lower()).strip('-')


# Hand fixes where detection reads a capture wrong: capture key prefix → [(x, y, None | replacement dict)].
# An entry drops the detected item whose corner is at (x, y), or replaces it.
PATCH = {
    'facing_cut': [(846, 524, None), (860, 529, None), (835, 527, {'k': 't', 'x': 835, 'y': 527, 'w': 27, 'h': 9, 'text': 'Roll in', 'dis': False})],
    'facing_cut_one-way': [(496, 153, {'k': 'im', 'x': 496, 'y': 136, 'w': 222, 'h': 116}), (861, 386, None),
                           (833, 387, {'k': 't', 'x': 833, 'y': 386, 'w': 141, 'h': 11, 'text': 'Reverse direction of last pass', 'dis': False})],
    'drill_linking': [(908, 649, None), (895, 649, {'k': 't', 'x': 895, 'y': 649, 'w': 42, 'h': 9, 'text': 'Absolute', 'dis': True})],
}


def patched(key, items):
    for pre, fixes in PATCH.items():
        if key.startswith(pre):
            for x, y, new in fixes:
                for i, d in enumerate(items):
                    if d['x'] == x and d['y'] == y:
                        if new is None:
                            items.pop(i)
                        else:
                            items[i] = dict(new)
                        break
    return items


def cached(raw, key):
    os.makedirs(CACHE, exist_ok=True)
    f = os.path.join(CACHE, key + '.json')
    if os.path.exists(f):
        return patched(key, json.load(open(f)))
    path = os.path.join(raw, key + '.jpg')
    if not os.path.exists(path):
        return None
    from PIL import Image as _I
    if _I.open(path).size != (1136, 934):
        return None
    items = detect(path)
    json.dump(items, open(f, 'w'))
    return patched(key, items)


def center(it):
    return it['x'] + it['w'] / 2, it['y'] + it['h'] / 2


def inside(p, q, pad=0):
    return q['x'] - pad <= p['x'] and p['x'] + p['w'] <= q['x'] + q['w'] + pad and q['y'] - pad <= p['y'] and p['y'] + p['h'] <= q['y'] + q['h'] + pad


_LABELS = None


def known_labels():
    """Every label the dialog field texts know (dialog-fields.js), to correct the OCR with."""
    global _LABELS
    if _LABELS is None:
        src = open(os.path.join(ROOT, 'js', 'data', 'dialog-fields.js')).read()
        _LABELS = set()
        for m in re.finditer(r"def\('[^']+', \[(.*?)\]", src):
            for lab in re.findall(r"'((?:[^'\\]|\\.)*)'", m.group(1)):
                if len(lab) >= 4:
                    _LABELS.add(lab.replace("\\'", "'"))
    return _LABELS


_VOCAB = None


def vocab():
    """Words spelled right: everything we wrote in the field texts and one-liners."""
    global _VOCAB
    if _VOCAB is None:
        txt = open(os.path.join(ROOT, 'js', 'data', 'dialog-fields.js')).read() + open(os.path.join(ROOT, 'js', 'data', 'dialog-each.js')).read()
        txt = re.sub(r"def\('[^']+', \[.*?\]", '', txt)  # not the labels themselves (they hold OCR spellings)
        _VOCAB = {w.lower() for w in re.findall(r"[A-Za-z]{2,}", txt)}
    return _VOCAB


def quality(t):
    ws = re.findall(r"[A-Za-z]{2,}", t)
    return sum(w.lower() in vocab() for w in ws) / len(ws) if ws else 0


def fix_label(t):
    """Snap an OCR'd label to the closest well-spelled Mastercam label ('flumber of cuts:' → 'Number of cuts:')."""
    import difflib
    if len(t) < 4 or re.fullmatch(r'[-\d.,% ]+', t):
        return t
    tail = ':' if t[-1] in ':;' else ''
    core = re.sub(r'[;:.]+$', '', t).strip()
    cands = [l.rstrip(':') for l in known_labels()]
    best = [(quality(c), difflib.SequenceMatcher(None, core.lower(), c.lower()).ratio(), c) for c in difflib.get_close_matches(core, cands, n=6, cutoff=0.8)]
    best = [b for b in best if abs(len(b[2]) - len(core)) <= 4]
    if best:
        q, r, c = max(best)
        if q >= quality(core) and q >= 0.99:
            return c + tail
    return core + tail if quality(core) >= 0.99 else t


def to_items(det, raw, rawkey, pslug):
    """Detected boxes → live item tuples (as JSON-able lists), with ids and rules."""
    det = [dict(d) for d in det]
    for d in det:
        if d['k'] == 't':
            d['text'] = fix_label(d['text'])
        elif d['k'] == 'bt' and d.get('val'):
            d['val'] = fix_label(d['val'])
            if d['w'] <= 60 and not re.search(r'[A-Za-z]{3}', d['val']):
                d['k'] = 'ib'  # OCR read noise off a small picture button (select / clear arrows)
    # rings and squares found inside a picture are part of the drawing (a tool, a highlighted icon), not controls
    pics = [d for d in det if d['k'] == 'im' and d['w'] * d['h'] >= 900]
    in_pic = lambda d: any(p['x'] + 2 <= center(d)[0] <= p['x'] + p['w'] - 2 and p['y'] + 2 <= center(d)[1] <= p['y'] + p['h'] - 2 for p in pics)
    det = [d for d in det if not (d['k'] in ('cb', 'rb') and (in_pic(d) or abs(d['w'] - d['h']) >= 4 or d['w'] < 11))]
    # yellow lines in a drawing are not edit boxes: a real one is 19–25 px high and holds a value
    det = [d for d in det if not (d['k'] == 'ed' and (not 18 <= d['h'] <= 25 or not re.search(r'[0-9A-Za-z]', d.get('val', '') or 'x')))]
    for d in det:
        if d['k'] in ('cb', 'rb'):  # tick boxes drawn 13 × 13 around their centre
            cx, cy = center(d)
            d['x'], d['y'], d['w'], d['h'] = round(cx - 6.5), round(cy - 6.5), 13, 13
    texts = [d for d in det if d['k'] == 't']
    gbs = sorted([d for d in det if d['k'] == 'gb'], key=lambda g: g['w'] * g['h'])
    used = set()

    # frame titles and title tick boxes
    for gb in gbs:
        gb['title'] = None
        for t in texts:
            if id(t) in used:
                continue
            if abs(t['y'] + t['h'] / 2 - gb['y']) <= 6 and gb['x'] - 2 <= t['x'] <= gb['x'] + 40:
                gb['title'] = t['text']; gb['tdis'] = t['dis']; used.add(id(t)); gb['tx'] = t['x']
                break
        for c in det:
            if c['k'] == 'cb' and abs(c['y'] + 6.5 - gb['y']) <= 7 and gb['x'] - 2 <= c['x'] <= gb['x'] + 24 and not c.get('legend'):
                c['legend'] = gb; gb['cbx'] = c
                break
    # tick box / option button labels: the text just right of the box
    for c in det:
        if c['k'] not in ('cb', 'rb'):
            continue
        c['label'] = ''
        for t in sorted(texts, key=lambda t: t['x']):
            if id(t) in used:
                continue
            if 0 <= t['x'] - (c['x'] + 13) <= 9 and abs((t['y'] + t['h'] / 2) - (c['y'] + 6.5)) <= 5:
                c['label'] = t['text']; c['ldis'] = t['dis']; used.add(id(t))
                break
        if c.get('legend') and not c['label'] and c['legend'].get('title'):
            c['label'] = c['legend']['title']; c['legend']['title'] = None
    n = {'c': 0, 'o': 0, 'g': 0, 'r': 0, 'e': 0}

    def nid(k):
        n[k] += 1
        return f'{pslug}-{k}{n[k]}'
    for c in det:
        if c['k'] in ('cb', 'rb'):
            c['id'] = nid('c' if c['k'] == 'cb' else 'r')
        if c['k'] in ('ed', 'box') and c.get('arrow'):
            c['id'] = nid('o')
        if c['k'] == 'ed' and not c.get('arrow') and c.get('yel'):
            c['id'] = nid('e')
    # option button groups: same innermost frame, else same row / column cluster
    rbs = [c for c in det if c['k'] == 'rb']
    groups = []
    for r in rbs:
        fr = next((g for g in gbs if inside(r, g)), None)
        for gr in groups:
            if gr['fr'] is fr and (fr is not None or any(abs(q['y'] - r['y']) <= 3 or (abs(q['x'] - r['x']) <= 3 and abs(q['y'] - r['y']) <= 30) for q in gr['m'])):
                gr['m'].append(r)
                break
        else:
            groups.append({'fr': fr, 'm': [r]})
    # a lone option button: join another lone one in its column (labels above them: Top offset / Bottom offset);
    # still alone after that, it is a ticked square the corner test misread
    for gr in [g for g in groups if len(g['m']) == 1]:
        if len(gr['m']) != 1:
            continue
        r = gr['m'][0]
        mate = next((g for g in groups if g is not gr and len(g['m']) == 1 and abs(g['m'][0]['x'] - r['x']) <= 3 and abs(g['m'][0]['y'] - r['y']) <= 90), None)
        if mate:
            mate['m'].append(r); gr['m'] = []
    for gr in groups:
        if len(gr['m']) == 1:
            gr['m'][0]['k'] = 'cb'
    groups = [g for g in groups if len(g['m']) >= 2]
    for gr in groups:
        g = nid('g')
        for r in gr['m']:
            r['g'] = g

    # who follows which tick box
    ctrls = [d for d in det if d['k'] in ('ed', 'box', 'cb', 'rb', 'im', 'list', 't', 'gb', 'bt', 'ib')]
    for d in ctrls:
        d['dep'] = []
    for gb in gbs:
        cb = gb.get('cbx')
        if not cb:
            continue
        for d in ctrls:
            if d is not cb and d is not gb and inside(d, gb, 1):
                # words stay black in Mastercam unless the capture shows them grey with the box off
                if d['k'] == 't' and not cb.get('on') and not d.get('dis'):
                    continue
                d['dep'].append(cb['id'])
    for cb in [c for c in det if c['k'] == 'cb' and not c.get('legend')]:
        row = [d for d in det if d['k'] in ('ed', 'box') and abs(center(d)[1] - (cb['y'] + 6.5)) <= 6 and 0 < d['x'] - cb['x'] < 330]
        for d in row:
            d['dep'].append(cb['id'])

    # pictures and lists: cut from the capture
    os.makedirs(IMG, exist_ok=True)
    cap = Image.open(os.path.join(raw, rawkey + '.jpg')).convert('RGB')
    pics = 0
    out = []

    def emit(tup, o):
        o = {k: v for k, v in o.items() if v not in (None, False, [], '')}
        out.append([tup, o])

    def rule(d, dis):
        """Grey for good when it is grey and follows nothing that is off."""
        dep = d.get('dep', [])
        o = {}
        if dep:
            o['d'] = dep
        if dis:
            off = any(not next((c for c in det if c.get('id') == x), {}).get('on') for x in dep)
            if not off:
                o['dis'] = True
        return o
    for gb in gbs:
        o = rule(gb, False)
        if gb.get('cbx'):
            c = gb['cbx']
            o.update({'cb': bool(c.get('on')), 'cbid': c['id']})
            title = c['label'] or gb.get('title')
        else:
            title = gb.get('title')
        emit(['gb', gb['x'], gb['y'], gb['w'], gb['h'], title], o)
    for d in det:
        k = d['k']
        if k == 't' and id(d) not in used:
            emit(['t', d['x'], d['y'] + 1, d['text']], rule(d, d['dis']))
        elif k in ('cb', 'rb') and not d.get('legend'):
            o = rule(d, d.get('dis') and d.get('ldis', True))
            o['id'] = d['id']
            if k == 'rb':
                o['g'] = d['g']
            emit([k, d['x'], d['y'], d['label'], bool(d.get('on'))], o)
        elif k in ('ed', 'box'):
            o = rule(d, d.get('dis'))
            if d.get('yel'):
                o['yel'] = True
            if d.get('arrow'):
                o['id'] = d['id']; o['opts'] = [[d.get('val', ''), slug(d.get('val', '')) or 'v']]
                emit(['co', d['x'], d['y'], d['w'], d['h'], ''], o)
            else:
                emit(['ed', d['x'], d['y'], d['w'], d['h'], d.get('val', '')], o)
        elif k == 'bt':
            emit(['bt', d['x'], d['y'], d['w'], d['h'], d.get('val', '')], rule(d, d.get('dis')))
        elif k == 'ib':
            pics += 1
            name = f'{pslug}-{pics}'
            cap.crop((d['x'], d['y'], d['x'] + d['w'], d['y'] + d['h'])).save(os.path.join(IMG, name + '.webp'), quality=90, method=6)
            emit(['ib', d['x'], d['y'], d['w'], d['h'], f'img/mc2025/live/g/{name}.webp'], rule(d, False))
        elif k in ('im', 'list'):
            pics += 1
            name = f'{pslug}-{pics}'
            cap.crop((d['x'], d['y'], d['x'] + d['w'], d['y'] + d['h'])).save(os.path.join(IMG, name + '.webp'), quality=90, method=6)
            emit(['im', d['x'], d['y'], d['w'], d['h'], f'img/mc2025/live/g/{name}.webp'], rule(d, False))
    state = {}
    for c in det:
        if c['k'] == 'cb':
            state[c['id']] = bool(c.get('on'))
        if c['k'] == 'rb' and c.get('on'):
            state[c['g']] = c['id']
        if c.get('arrow') and c.get('id'):
            state[c['id']] = slug(c.get('val', '')) or 'v'
    main = next((g['cbx']['id'] for g in sorted(gbs, key=lambda g: -g['w'] * g['h']) if g.get('cbx') and g['w'] * g['h'] > 120000), None)
    return out, state, main


def same(a, b):
    ta, tb = a[0], b[0]
    if ta[0] == 'co' == tb[0]:  # a drop-down is known by its right end (a selected text can hide its left edge)
        return abs(ta[2] - tb[2]) <= 3 and abs(ta[1] + ta[3] - tb[1] - tb[3]) <= 3
    if ta[0] != tb[0] or abs(ta[1] - tb[1]) > 3 or abs(ta[2] - tb[2]) > 3:
        return False
    if ta[0] in ('t', 'cb', 'rb') and ta[3] != tb[3]:
        return False
    if ta[0] in ('gb', 'ed', 'co', 'im') and (abs(ta[3] - tb[3]) > 4 or abs(ta[4] - tb[4]) > 4):
        return False
    return True


TITLES = {'pocket': '2D Toolpaths - Pocket', 'chamfer-drill': '2D Toolpaths - Chamfer Drill'}  # where the title OCR stumbles


def frame(raw, rawkey):
    """Title bar and Quick View of a toolpath, read from one of its captures."""
    from autogen import ocr
    path = os.path.join(raw, rawkey + '.jpg')
    if not rawkey or not os.path.exists(path):
        return None
    im = Image.open(path).convert('RGB')
    from PIL import ImageOps
    green = ImageOps.invert(im.crop((24, 2, 700, 24)).split()[1]).convert('RGB')  # white on red: the green channel holds the text
    title = ocr(green, (0, 0, 676, 22))
    title = re.sub(r'^[^0-9A-Za-z]+', '', title).replace(' - ', ' - ')
    qv = []
    for i in range(12):
        y = 662 + i * 17
        k = ocr(im, (8, y, 190, 16))
        v = ocr(im, (204, y, 230, 16))
        if not re.search(r'[A-Za-z]{3}', k):
            break
        qv.append([k, v])
    return {'title': title, 'qv': qv}


def main():
    raw = sys.argv[1]
    want = set(sys.argv[2:])
    data = node_json("{ dialogs: d.DIALOGS.filter((x) => x.kind === 'tree' && x.op && m.productOf(m.opById[x.op]) === 'mill-2d'), variants: d.VARIANTS, names: Object.fromEntries(m.operations.map((o) => [o.id, o.name])) }")
    pages, ops = {}, {}
    for dl in data['dialogs']:
        op = dl['op']
        if op == 'contour' or (want and op not in want):
            continue
        tree, first = [], None
        for label, key, depth in dl['tree']:
            if not key or '(window)' in label or '(panel)' in label or '›' in label:
                continue
            if key not in HAND and key not in pages:
                variants = data['variants'].get(key)
                if variants:
                    caps = [(v, cached(raw, f"{key.replace('/', '_')}_{v}")) for _, v in variants['options']]
                    caps = [(v, c) for v, c in caps if c]
                    if not caps:
                        continue
                    built = [(v, to_items(c, raw, f"{key.replace('/', '_')}_{v}", slug(key + '-' + v))) for v, c in caps]
                    # one item per control: shown always if every capture has it, else only with the options that do
                    vals = [v for v, _ in built]
                    clusters = []
                    for v, (its, st, _) in built:
                        for it in its:
                            cl = next((c for c in clusters if v not in c['in'] and same(c['it'], it)), None)
                            if cl:
                                cl['in'][v] = it
                            else:
                                clusters.append({'it': it, 'in': {v: it}})
                    items, state = [], {}
                    for _, (_, st, _) in built:
                        state.update(st)
                    switch = None
                    for c in clusters:
                        it = c['it']
                        if len(c['in']) < len(vals):
                            it[1]['sh'] = [key, *[v for v in vals if v in c['in']]]
                        elif it[0][0] == 'co' and switch is None and len({x[1]['opts'][0][0] for x in c['in'].values()}) > 1:
                            switch = c
                        items.append(it)
                    # the drop-down that switches the page: its options are the captured pages
                    if switch:
                        it = switch['it']
                        xs = [x[0] for x in switch['in'].values()]
                        x0, x1 = min(t[1] for t in xs), max(t[1] + t[3] for t in xs)
                        it[0][1], it[0][3] = x0, x1 - x0
                        it[1]['id'] = key
                        it[1]['opts'] = [[t, v] for t, v in variants['options'] if v in vals]
                        state[key] = vals[0]
                    else:  # option buttons switch the page (Pocket Entry: Off / Ramp / Helix)
                        names = {slug(t): v for t, v in variants['options']}
                        rbs = [c['it'] for c in clusters if c['it'][0][0] == 'rb' and slug(c['it'][0][3]) in names]
                        if len(rbs) >= 2:
                            for it in rbs:
                                it[1]['id'] = names[slug(it[0][3])]; it[1]['g'] = key
                                it[1].pop('sh', None)
                            state[key] = vals[0]
                    pages[key] = {'key': key, 'variant': key, 'items': items, 'state': state}
                else:
                    det = cached(raw, key.replace('/', '_'))
                    if det is None:
                        pages[key] = {'key': key, 'shot': True}
                    else:
                        its, st, mainc = to_items(det, raw, key.replace('/', '_'), slug(key))
                        pages[key] = {'key': key, 'items': its, 'state': st, 'main': mainc}
            if first is None and key in pages and not pages[key].get('shot') or (first is None and key in HAND):
                first = first or key
            tree.append({'l': label, 'k': key, 'd': depth})
        # tree rows: parents and red marks
        for i, r in enumerate(tree):
            for j in range(i - 1, -1, -1):
                if tree[j]['d'] < r['d']:
                    r['parent'] = tree[j]['k']; tree[j]['kids'] = True
                    break
            pg = pages.get(r['k'])
            if pg and pg.get('main'):
                r['dis'] = pg['main']
        start = next((r['k'] for r in tree if '/cut' in r['k'] or '/cycle' in r['k']), tree[0]['k'])
        typ = next((r['k'] for r in dl['tree'] if r[1] and r[1].endswith('/type')), None) if False else next((r[1] for r in dl['tree'] if r[1] and r[1].endswith('/type')), None)
        fr = frame(raw, typ.replace('/', '_')) if typ else None
        if fr and op in TITLES:
            fr['title'] = TITLES[op]
        ops[op] = {'name': data['names'].get(op, op), 'raw': first, 'tree': tree, 'start': start, **(fr or {}),
                   'open': [r['k'] for r in tree if r.get('kids')]}
    js = ['// Generated by scripts/live/build_specs.py from the Mastercam 2025 captures — do not edit by hand;',
          '// fix the generator, or move a page into a hand-built spec. Items: [tuple, options].',
          'export const GEN_PAGES = ' + json.dumps(pages, separators=(',', ':')) + ';']
    open(os.path.join(ROOT, 'js', 'data', 'live', 'gen-pages.js'), 'w').write('\n'.join(js) + '\n')
    open(os.path.join(ROOT, 'js', 'data', 'live', 'gen-ops.js'), 'w').write(
        '// Generated by scripts/live/build_specs.py — the 2D Mill windows (tree, start page); frames come from frame.py.\n'
        'export const GEN_OPS = ' + json.dumps(ops, indent=1) + ';\n')
    print(len(pages), 'pages,', len(ops), 'windows')


if __name__ == '__main__':
    main()
