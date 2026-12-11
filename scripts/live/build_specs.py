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
    'facing_cut_dynamic': [(817, 384, {'k': 'cb', 'x': 817, 'y': 384, 'w': 13, 'h': 13, 'on': True, 'dis': True}),
                           (853, 386, {'k': 't', 'x': 833, 'y': 386, 'w': 141, 'h': 11, 'text': 'Reverse direction of last pass', 'dis': True})],
    # the » « ⇄ buttons between Entry and Exit (light borders detection misses)
    'pocket_lead': [(761, 436, None), (761, 443, None), (768, 406, None), (767, 373, None),
                    (None, None, {'k': 'ib', 'x': 761, 'y': 368, 'w': 24, 'h': 21}), (None, None, {'k': 'ib', 'x': 761, 'y': 400, 'w': 24, 'h': 21}),
                    (None, None, {'k': 'ib', 'x': 761, 'y': 433, 'w': 24, 'h': 21})],
    # Passes / Spring passes: white boxes with a faint border
    'pocket_finishing': [(484, 157, {'k': 'ed', 'x': 477, 'y': 151, 'w': 58, 'h': 21, 'val': '1', 'dis': False}),
                         (645, 157, {'k': 'ed', 'x': 639, 'y': 151, 'w': 58, 'h': 21, 'val': '0', 'dis': False})],
    # the compensation-direction icon: its little circle is left out of the picture
    'slot_cut': [(742, 151, {'k': 'im', 'x': 731, 'y': 149, 'w': 22, 'h': 32})],
    'model-chamfer_cut': [(742, 151, {'k': 'im', 'x': 731, 'y': 149, 'w': 22, 'h': 32})],
    # the Finish pass frame: its right side runs under the picture, so detection does not close it
    'dyncontour_finishing': [(None, None, {'k': 'gb', 'x': 469, 'y': 168, 'w': 259, 'h': 211})],
    'hst_finish-passes': [(None, None, {'k': 'gb', 'x': 469, 'y': 168, 'w': 259, 'h': 318})],
    'area_trochoidal': [(None, None, {'k': 't', 'x': 772, 'y': 252, 'w': 7, 'h': 9, 'text': '=', 'dis': False}),
                        (None, None, {'k': 't', 'x': 772, 'y': 312, 'w': 7, 'h': 9, 'text': '=', 'dis': False})],
    # the Island facing frame runs under its picture on the right
    'dynamic_depth': [(None, None, {'k': 'gb', 'x': 486, 'y': 407, 'w': 495, 'h': 128})],
    'drill_stock': [(639, 169, {'k': 'box', 'x': 639, 'y': 169, 'w': 120, 'h': 21, 'arrow': True, 'val': '', 'dis': True, 'grey': True})],
    'drill_hole-segments': [(None, None, {'k': 'box', 'x': 578, 'y': 96, 'w': 262, 'h': 19, 'arrow': True, 'val': '', 'dis': True, 'grey': True})],
    # Segment manual entry: Comment / Code are plain white boxes with a faint border
    'advanced-drill_cut': [(None, None, {'k': 'ed', 'x': 892, 'y': 368, 'w': 191, 'h': 22, 'val': '', 'dis': False}),
                           (None, None, {'k': 'ed', 'x': 892, 'y': 395, 'w': 191, 'h': 22, 'val': '', 'dis': False})],
    'circle_roughing': [(706, 212, {'k': 'box', 'x': 706, 'y': 212, 'w': 58, 'h': 21, 'grey': True, 'arrow': False, 'val': '9.0', 'dis': True})],
    'dynamic_cut': [(700, 157, {'k': 'box', 'x': 700, 'y': 157, 'w': 58, 'h': 21, 'val': '2870.14', 'dis': True, 'grey': True, 'arrow': False})],
    'drill_linking': [(908, 649, None), (895, 649, {'k': 't', 'x': 895, 'y': 649, 'w': 42, 'h': 9, 'text': 'Absolute', 'dis': True})],
}


# Areas that are one picture, not controls (lists drawn as a tree): every detected item inside goes, the area is cut.
PICTURE = {
    'pocket_cut_remachining': [(824, 160, 222, 118)],
    # » « ⇄ between Entry and Exit, and again for Adjust start / end (light borders, OCR read their icons as letters)
    'advanced-drill_cut': [(1033, 555, 23, 22, 'ib'), (1061, 555, 23, 22, 'ib')],
    'hst_finish-lead': [(763, 334, 24, 21, 'ib'), (763, 364, 24, 21, 'ib'), (763, 394, 24, 21, 'ib'),
                        (763, 498, 24, 21, 'ib'), (763, 524, 24, 21, 'ib'), (763, 552, 24, 21, 'ib')],
}


# Pages captured smaller than the others: their controls are read off a page laid out the same way, the pictures are
# cut from the capture scaled up to 1136 × 934 (raw/pocket_type.jpg; the original is kept as pocket_type_orig.jpg).
CLONE = {'pocket/type': ('facing_type', {'(1)': '(2)'})}


def linking_buttons(items):
    """Linking pages: every height row has a pick-point button at x 530 and select / clear buttons at 763 / 799;
    greyed ones are read as letters ('7', 'Is', 'ts', '7)'). Put the three buttons on every row that has the first."""
    rows = sorted({d['y'] for d in items if abs(d['x'] - 530) <= 2 and d['k'] in ('ib', 'box', 'ed') and 25 <= d['h'] <= 29})
    for y in rows:
        for x in (530, 763, 799):
            r = (x, y, 28, 27)
            items = [d for d in items if not (d['k'] != 'gb' and r[0] - 3 <= d['x'] and d['x'] + d['w'] / 2 <= r[0] + 40 and r[1] - 2 <= d['y'] + d['h'] / 2 <= r[1] + r[3] + 2 and d['k'] in ('ib', 'box', 'ed', 't', 'im'))]
            items.append({'k': 'ib', 'x': x, 'y': y, 'w': 28, 'h': 27})
    return items


def patched(key, items):
    if key in ('hst_linking', 'drill_linking') or key.startswith('holes_linking'):
        items = linking_buttons(items)
    for pre, areas in PICTURE.items():
        if key.startswith(pre):
            for x, y, w, h, *kind in areas:
                inside = lambda d: (x <= d['x'] + d['w'] / 2 <= x + w or x - 2 <= d['x'] <= x + w) and y <= d['y'] + d['h'] / 2 <= y + h and d['k'] != 'gb'
                items = [d for d in items if not inside(d)] + [{'k': kind[0] if kind else 'im', 'x': x, 'y': y, 'w': w, 'h': h}]
    for pre, fixes in PATCH.items():
        if key.startswith(pre):
            for x, y, new in fixes:
                if x is None:  # an item detection missed
                    items.append(dict(new))
                    continue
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
        # same letters in another case ('Stepover' / 'stepover'): keep the capture's case
        q, r, c = max(best, key=lambda b: (b[0], b[1], b[2] == core, b[2][:1] == core[:1], b[2]))
        if q >= quality(core) and q >= 0.99:
            return c + tail
    return core + tail if quality(core) >= 0.99 else t


# OCR misreads seen in the captures: exact text → right text (None = not text: a piece of an icon or picture)
TEXTFIX = {'0)': '(0)', '(0': '(0)', 'Roughing Too!': 'Roughing Tool', 'Ext': 'Exit', 'ext': 'Exit', 'Cyde': 'Cycle', 'Cyde:': 'Cycle:', 'On fafailure only': 'On failure only', 'Revers': 'Reverse direction of last pass',
           'Eature 1 Zone 1-TOP': None, 'Ie}': None, 'Ie': None, 'Mf': None, 'Cdl': None, 'Fo': '%', 'fo': '%', 'Yo': '%', 'yo': '%', 'Lo': None, 'Clir': None,
           'cw': 'CW', 'Cw': 'CW', 'ccw': 'CCW', 'Ccw': 'CCW', 'cCW': 'CCW',
           'Igram': None, 'Ney': None, 'Stal': None, 'nb': None, 'rer': None}


def join_text(a, b, gap):
    """Two OCR pieces of one line that overlap ('Even number of passi' + 'lasses'): the join that is a known label."""
    labels = {l.rstrip(':').lower() for l in known_labels()}
    found = []
    for i in range(0, min(4, len(a))):
        for k in range(0, len(b)):
            for sep in ('', ' '):
                c = (a[:len(a) - i] + sep + b[k:]).strip()
                f = fix_label(c)
                if f.rstrip(':').lower() in labels and quality(f) >= 0.6 and len(f) >= 0.8 * len(c):
                    found.append((len(f), -(i + k), f))
    return max(found)[2] if found else (a + ('' if gap < 0 else ' ') + b).strip()


# drop-down values OCR misread (grey or anti-aliased): reading → the value Mastercam shows
VALFIX = {'nb': 'Climb', 'rer': 'Never', 'Ney': 'Never', '9395': '5395', '2870.24': '2870.14'}


GREY_COMBOS = {'None (ignore stock)', '5 axis', '4 axis', '3 axis'}


# label snapping that went to the wrong known label on one toolpath: (toolpath, snapped) → right
AFTER = {('model-chamfer', 'Bottom of list'): 'Bottom offset'}


def clean_texts(det):
    """OCR reads some lines twice or in pieces: drop a piece lying inside a longer line, join pieces that touch,
    strip stray quote marks in front ("'General start location")."""
    ts = [d for d in det if d['k'] == 't']
    for t in ts:
        if t['text'].strip() not in ('=', '+', '-', 'x', 'X'):
            t['text'] = re.sub(r"^[^A-Za-z0-9(<#%.+=-]+", '', t['text']).strip()
    cy = lambda d: d['y'] + d['h'] / 2
    drop = set()
    for a in ts:
        for b in ts:
            if a is b or id(a) in drop or id(b) in drop or abs(cy(a) - cy(b)) > 3.5:
                continue
            ov = min(a['x'] + a['w'], b['x'] + b['w']) - max(a['x'], b['x'])
            if ov >= 0.7 * b['w'] and len(a['text']) >= len(b['text']):
                drop.add(id(b))  # b sits inside a
    ts = [t for t in ts if id(t) not in drop]
    ts.sort(key=lambda d: (round(cy(d) / 4), d['x']))
    for a in ts:
        if id(a) in drop:
            continue
        for b in ts:
            if b is a or id(b) in drop or abs(cy(a) - cy(b)) > 3.5 or b['x'] < a['x']:
                continue
            gap = b['x'] - (a['x'] + a['w'])
            if -24 <= gap <= 2:
                x1 = max(a['x'] + a['w'], b['x'] + b['w'])
                a['text'] = join_text(a['text'], b['text'], gap)
                a['dis'] = a.get('dis') or b.get('dis')
                a['w'] = x1 - a['x']; a['h'] = max(a['h'], b['h'])
                drop.add(id(b))
    ts = [t for t in ts if id(t) not in drop]
    for t in ts:
        fx = TEXTFIX.get(t['text'], TEXTFIX.get(t['text'][:1].lower() + t['text'][1:], '-'))
        if fx != '-':
            if fx is None:
                drop.add(id(t))
            else:
                t['text'] = fx
    # letters read off an icon button or a small picture ('AD' on the clear-selection button)
    icons = [d for d in det if d['k'] in ('ib', 'bt', 'im') and d['w'] <= 40]
    for t in ts:
        if len(t['text']) <= 4 and re.fullmatch(r'[A-Za-z}{|]+', t['text']) and t['text'].lower() not in vocab():
            if any(i['x'] - 6 <= t['x'] + t['w'] and t['x'] <= i['x'] + i['w'] + 6 and i['y'] - 6 <= t['y'] + t['h'] and t['y'] <= i['y'] + i['h'] + 6 for i in icons):
                drop.add(id(t))
    # the ten custom drill parameters: "N-Drill parameter #1…#10" down one column (OCR mixes up 8 / 3, 5 / S)
    col = [t for t in ts if id(t) not in drop and re.match(r'^.{0,2}Drill parameter', t['text'])]
    if len(col) >= 6:
        col.sort(key=lambda t: t['y'])
        digits = [m.group(1) for t in col for m in [re.match(r'^(\d)-', t['text'])] if m]
        n = max(set(digits), key=digits.count) if digits else '1'
        for i, t in enumerate(col):
            t['text'] = f'{n}-Drill parameter #{i + 1}'
    ts = [t for t in ts if id(t) not in drop]
    # Mastercam labels start with a capital; OCR often reads C / R / S lower case. Not on 2nd lines ("around corners").
    for t in ts:
        if re.match(r'[a-z]{2}', t['text']):
            above = any(u is not t and abs(u['x'] - t['x']) <= 4 and 8 <= t['y'] - u['y'] <= 18 for u in ts)
            if not above:
                t['text'] = t['text'][0].upper() + t['text'][1:]
    return [d for d in det if not (d['k'] == 't' and (id(d) in drop or not d['text']))]


def grey_ticks(det, path):
    """Greyed tick boxes detection misses: a 13 px square, ticked (grey fill) or not (grey border), just left of a
    line of text — or under its first letters, where OCR read it as '©'."""
    import numpy as np
    if not os.path.exists(path):
        return det
    g = np.asarray(Image.open(path).convert('L')).astype(float)
    ctl = [d for d in det if d['k'] in ('cb', 'rb')]
    out = list(det)
    for t in [d for d in det if d['k'] == 't' and re.match(r'[A-Za-z]', d['text'])]:
        cy = t['y'] + t['h'] / 2
        if any(abs(c['y'] + c['h'] / 2 - cy) <= 7 and t['x'] - 24 <= c['x'] <= t['x'] + 4 for c in ctl):
            continue
        best = None
        for y0 in range(int(cy) - 9, int(cy) - 3):
            for x0 in range(t['x'] - 20, t['x'] + 3):
                if y0 < 1 or x0 < 1:
                    continue
                r = g[y0:y0 + 13, x0:x0 + 13]
                ring = np.concatenate([r[0], r[-1], r[1:-1, 0], r[1:-1, -1]])
                inner = r[2:-2, 2:-2]
                out1 = np.concatenate([g[y0 - 1, x0 - 1:x0 + 14], g[y0 + 13, x0 - 1:x0 + 14], g[y0:y0 + 13, x0 - 1], g[y0:y0 + 13, x0 + 13]])
                if out1.mean() < 228 or ring.std() > 14 or not 175 <= ring.mean() <= 215:
                    continue
                if 175 <= inner.mean() <= 222 and inner.std() < 22:
                    sc = (abs(ring.mean() - 197) + ring.std(), True)
                elif inner.mean() >= 236 and inner.std() < 8:
                    sc = (abs(ring.mean() - 197) + ring.std(), False)
                else:
                    continue
                if best is None or sc[0] < best[0]:
                    best = (sc[0], x0, y0, sc[1])
        if best:
            _, x0, y0, on = best
            out.append({'k': 'cb', 'x': x0, 'y': y0, 'w': 13, 'h': 13, 'on': on, 'dis': True})
            ctl.append(out[-1])
            if x0 + 13 > t['x']:  # the box sat on the text's first letters
                t['x'], t['w'] = x0 + 16, t['x'] + t['w'] - x0 - 16
    return out


def plane_ticks(det, path):
    """Plane Display Settings: one tick box per height line at x 864; the greyed ones (Clearance, Break Through
    when those are off) have no text beside them, so grey_ticks cannot find them."""
    import numpy as np
    g = np.asarray(Image.open(path).convert('L')).astype(float)
    have = [d for d in det if d['k'] in ('cb', 'rb') and 855 <= d['x'] <= 875]
    out = list(det)
    for y in range(100, 560):
        if any(abs(c['y'] - y) < 16 for c in have):
            continue
        r = g[y:y + 13, 864:877]
        ring = np.concatenate([r[0], r[-1], r[1:-1, 0], r[1:-1, -1]])
        inner = r[2:-2, 2:-2]
        out1 = np.concatenate([g[y - 1, 863:878], g[y + 13, 863:878]])
        if ring.std() < 14 and 175 <= ring.mean() <= 215 and out1.mean() >= 228 and 175 <= inner.mean() <= 222:
            c = {'k': 'cb', 'x': 864, 'y': y, 'w': 13, 'h': 13, 'on': True, 'dis': True}
            out.append(c); have.append(c)
    return out


def to_items(det, raw, rawkey, pslug):
    """Detected boxes → live item tuples (as JSON-able lists), with ids and rules."""
    det = [dict(d) for d in det]
    det = clean_texts(det)
    det = grey_ticks(det, os.path.join(raw, rawkey + '.jpg'))
    if rawkey in ('hst_linking', 'drill_linking') or rawkey.startswith('holes_linking'):
        det = plane_ticks(det, os.path.join(raw, rawkey + '.jpg'))
    for d in det:
        if d['k'] == 't' and not re.match(r'\d-Drill parameter #\d+$', d['text']):
            d['text'] = fix_label(d['text'])
            d['text'] = AFTER.get((rawkey.split('_')[0], d['text']), d['text'])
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
    # picture buttons come in columns (select / clear beside each region): where a row lacks the button of the next
    # column and OCR found letters or a scrap of picture in its place, the button is there
    ibs = [d for d in det if d['k'] == 'ib' and 20 <= d['w'] <= 60]
    cols = sorted({b['x'] for b in ibs})
    for xa in cols:
        for xb in cols:
            if not 30 <= xb - xa <= 50:
                continue
            wb = next(b for b in ibs if b['x'] == xb)
            for a_ in [b for b in ibs if b['x'] == xa]:
                if any(abs(b['y'] - a_['y']) <= 4 for b in ibs if b['x'] == xb):
                    continue
                rect = (xb, a_['y'], wb['w'], a_['h'])
                hit = [d for d in det if d['k'] in ('t', 'im') and rect[0] - 2 <= d['x'] + d['w'] / 2 <= rect[0] + rect[2] + 2 and rect[1] - 2 <= d['y'] + d['h'] / 2 <= rect[1] + rect[3] + 2]
                if hit:
                    det = [d for d in det if d not in hit]
                    nb = {'k': 'ib', 'x': rect[0], 'y': rect[1], 'w': rect[2], 'h': rect[3]}
                    det.append(nb); ibs.append(nb)
    # region rows ("(0)" count, then select / clear buttons): every row gets the buttons the other rows have,
    # greyed ones included (OCR reads their icons as letters)
    counts = [d for d in det if d['k'] == 't' and re.fullmatch(r'\(\d\)', d['text'])]
    cyf = lambda d: d['y'] + d['h'] / 2
    colx = {}
    for c in counts:
        for b in det:
            if b['k'] in ('ib', 'bt') and abs(cyf(b) - cyf(c)) <= 9 and 0 < b['x'] - c['x'] < 110 and b['w'] <= 40:
                colx.setdefault(b['x'], (b['w'], b['h']))
    xs = sorted(colx)
    xs = [x for i, x in enumerate(xs) if i == 0 or x - xs[i - 1] > 6]
    if len(counts) >= 2 and xs:
        for c in counts:
            for x in xs:
                w, h = 27, 27
                y = round(cyf(c) - h / 2)
                if any(b['k'] == 'ib' and abs(b['x'] - x) <= 4 and abs(cyf(b) - cyf(c)) <= 9 for b in det):
                    continue
                det = [d for d in det if not (d['k'] in ('t', 'im', 'bt', 'ib') and x - 3 <= d['x'] + d['w'] / 2 <= x + w + 3 and y - 3 <= cyf(d) <= y + h + 3)]
                det.append({'k': 'ib', 'x': x, 'y': y, 'w': w, 'h': h})
            if c['text'] == '(9)':
                c['text'] = '(0)'  # no region list here holds nine
    seen_ib = set()
    keep = []
    for d in det:
        if d['k'] == 'ib':
            if any(abs(d['x'] - x) <= 3 and abs(d['y'] - y) <= 3 for x, y in seen_ib):
                continue
            seen_ib.add((d['x'], d['y']))
        keep.append(d)
    det = keep
    # the "%" between a percentage box and a distance box: OCR reads it as 'Lo', 'Fo', 'Yo'…
    bxs = [d for d in det if d['k'] in ('ed', 'box')]
    for t in [d for d in det if d['k'] == 't' and len(d['text']) <= 2]:
        cy = t['y'] + t['h'] / 2
        l = [b for b in bxs if abs(b['y'] + b['h'] / 2 - cy) <= 6 and 0 <= t['x'] - (b['x'] + b['w']) <= 14]
        r = [b for b in bxs if abs(b['y'] + b['h'] / 2 - cy) <= 6 and 0 <= b['x'] - (t['x'] + t['w']) <= 16]
        if l and r:
            t['text'] = '%'
    # compensation-direction icons: detection keeps the arrow and loses the little circle beside or around it
    for d in det:
        if d['k'] == 'im' and d['w'] <= 9 and 26 <= d['h'] <= 31:
            d['x'] -= 11; d['w'] = 30
    # a scrap of picture lying on a line of text is part of the letters
    txt = [d for d in det if d['k'] == 't']
    det = [d for d in det if not (d['k'] == 'im' and d['w'] * d['h'] < 400 and any(t['x'] - 2 <= d['x'] and d['x'] + d['w'] <= t['x'] + t['w'] + 2 and t['y'] - 4 <= d['y'] and d['y'] + d['h'] <= t['y'] + t['h'] + 5 for t in txt))]
    # a figure standing alone under / over a box of the same column is a white box whose faint border was missed
    for t in [d for d in det if d['k'] == 't' and re.fullmatch(r'-?[\d.]+', d['text'])]:
        cy = t['y'] + t['h'] / 2
        if any(b['k'] in ('ed', 'box') and b['x'] <= t['x'] <= b['x'] + b['w'] and b['y'] <= cy <= b['y'] + b['h'] for b in det):
            continue
        mate = next((b for b in det if b['k'] in ('ed', 'box') and not b.get('arrow') and 2 <= t['x'] - b['x'] <= 12 and abs(b['y'] - cy) < 120), None)
        if mate:
            t.update({'k': 'ed', 'x': mate['x'], 'y': round(cy - mate['h'] / 2), 'w': mate['w'], 'h': mate['h'], 'val': t['text'], 'dis': False})
            t.pop('text')
    # the same box found twice: keep the reading with more in it
    bx = [d for d in det if d['k'] in ('ed', 'box')]
    gone = set()
    for a_ in bx:
        for b_ in bx:
            if a_ is b_ or id(a_) in gone or id(b_) in gone:
                continue
            ov = min(a_['x'] + a_['w'], b_['x'] + b_['w']) - max(a_['x'], b_['x'])
            if abs(a_['y'] - b_['y']) <= 3 and ov >= 0.4 * min(a_['w'], b_['w']) and len(str(a_.get('val', ''))) >= len(str(b_.get('val', ''))):
                gone.add(id(b_))
    det = [d for d in det if id(d) not in gone]
    # a grey box walked too far right: stop it at the next thing on its row, or inside its frame
    rowc = lambda d: d['y'] + d['h'] / 2
    for d in det:
        if d['k'] not in ('ed', 'box'):
            continue
        nxt = [o['x'] for o in det if o is not d and o['k'] in ('ed', 'box', 'im', 'ib', 't', 'cb', 'rb') and abs(rowc(o) - rowc(d)) <= 6 and d['x'] + 10 < o['x'] < d['x'] + d['w']]
        if nxt:
            d['w'] = min(nxt) - 2 - d['x']
        fr = [g for g in det if g['k'] == 'gb' and g['x'] < d['x'] < g['x'] + g['w'] and g['y'] < rowc(d) < g['y'] + g['h']]
        if fr:
            g = min(fr, key=lambda g: g['w'] * g['h'])
            if d['x'] + d['w'] > g['x'] + g['w'] - 2:
                d['w'] = g['x'] + g['w'] - 7 - d['x']
    # boxes in one column share a width: a grey one much wider than its mates is cut back to theirs
    boxes = [d for d in det if d['k'] in ('ed', 'box') and not d.get('arrow')]
    for d in boxes:
        mates = sorted(o['w'] for o in boxes if o is not d and abs(o['x'] - d['x']) <= 3)
        if mates and d['w'] > 1.4 * mates[len(mates) // 2]:
            d['w'] = mates[len(mates) // 2]
        if d.get('val'):
            d['val'] = re.sub(r'(\d)[,.] ?(\d)', r'\1.\2', d['val'])
    for d in det:
        if d['k'] in ('ed', 'box') and d.get('val'):
            d['val'] = VALFIX.get(d['val'], d['val'])

    # a grey box with black figures is a read-only result (Max calculated finish step), not a greyed field
    _L = Image.open(os.path.join(raw, rawkey + '.jpg')).convert('L')
    for d in det:
        if d['k'] in ('ed', 'box') and d.get('grey') and not d.get('arrow') and d['w'] > 8 and d['h'] > 10:
            if sum(_L.crop((d['x'] + 3, d['y'] + 4, d['x'] + d['w'] - 3, d['y'] + d['h'] - 4)).histogram()[:60]) >= 8:
                d['ro'] = True; d['dis'] = False; d['grey'] = False
    # grey words sitting on a lighter rectangle with no box found around them: a greyed drop-down (chevron at the
    # right end) or a greyed box — detection misses their faint borders
    import numpy as _np
    G = _np.asarray(_L).astype(int)
    for t in [d for d in det if d['k'] == 't' and d.get('dis')]:
        cy = int(t['y'] + t['h'] / 2)
        if any(b['k'] in ('ed', 'box', 'bt', 'ib') and b['x'] - 2 <= t['x'] <= b['x'] + b['w'] and b['y'] <= cy <= b['y'] + b['h'] for b in det):
            continue
        x0 = t['x'] - 1
        while x0 > t['x'] - 12 and G[cy, x0] >= 244:
            x0 -= 1
        x1 = t['x'] + t['w'] + 4
        while x1 < min(G.shape[1] - 1, t['x'] + t['w'] + 260) and G[cy - 4:cy + 5, x1].min() >= 236:
            x1 += 1
        lit = lambda y: G[y, t['x'] + t['w'] + 2:t['x'] + t['w'] + 10].mean() >= 243
        y0 = cy - 6
        while y0 > cy - 16 and lit(y0):
            y0 -= 1
        y1 = cy + 6
        while y1 < cy + 16 and lit(y1):
            y1 += 1
        h = y1 - y0 - 1
        bright = G[cy - 6:cy + 7, t['x'] + t['w'] + 2:t['x'] + t['w'] + 10].mean() >= 245 and quality(t['text']) >= 0.99 and re.search(r'[A-Za-z]{3}', t['text'])
        if not (17 <= h <= 25 and bright and x0 < t['x'] - 1):
            # the other greyed look: grey body, a white line along the top and the bottom edge
            if quality(t['text']) < 0.99 or not re.search(r'[A-Za-z]{3}', t['text']):
                continue
            white = lambda y: G[y, t['x'] - 2:t['x'] + t['w'] + 30].mean() >= 246
            tops = [y for y in range(cy - 13, cy - 4) if white(y)]
            bots = [y for y in range(cy + 4, cy + 13) if white(y)]
            if not tops or not bots:
                continue
            yt, yb = min(tops), max(bots)
            xl = t['x'] - 2
            while xl > t['x'] - 12 and G[yt + 1, xl - 1] >= 244:
                xl -= 1
            xr = t['x'] + t['w'] + 30
            while xr < min(G.shape[1] - 2, t['x'] + 320) and G[yt + 1, xr + 1] >= 243:
                xr += 1
            mark = G[yt + 4:yb - 3, max(xr - 22, t['x'] + t['w'] + 2):xr]
            if (mark < 225).sum() < 4:
                continue  # grey words on a light strip with no chevron: plain text ("No Shape Defined")
            t.update({'k': 'box', 'arrow': True, 'x': xl, 'y': yt, 'w': xr - xl + 1, 'h': yb - yt + 1, 'val': t['text'], 'dis': True, 'grey': True})
            continue
        # the right end: a chevron (grey marks) inside the light area means a drop-down
        mark = G[y0 + 3:y1 - 2, x1:x1 + 14]  # a chevron is a few grey marks just where the light area ends
        if (mark < 225).sum() >= 4 and (mark < 225).any(axis=0).sum() <= 12:
            xr = x1 + 14
            while xr < x1 + 34 and G[y0 + 3:y1 - 2, xr].mean() >= 238:
                xr += 1
            t.update({'k': 'box', 'arrow': True, 'x': x0 + 1, 'y': y0 + 1, 'w': xr - x0 - 1, 'h': h, 'val': t['text'], 'dis': True, 'grey': True})

    # a "box" holding words is a button (Show…, Check Collisions); two letters on a small square, a picture button.
    # Read-only results with words (Climb, CW on Thread Mill) stay boxes.
    for d in det:
        if d['k'] in ('ed', 'box') and not d.get('arrow') and re.search(r'[A-Za-z]{2}', d.get('val') or '') and not d.get('ro'):
            if d['w'] <= 40 and len(d['val']) <= 3:
                d['k'] = 'ib'
            else:
                d['k'] = 'bt'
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
            if d is not cb and d is not gb and (inside(d, gb, 1) or (d['k'] in ('ed', 'box') and inside({**d, 'h': min(d['h'], 21)}, gb, 1))):
                # words stay black in Mastercam unless the capture shows them grey with the box off
                if d['k'] == 't' and not cb.get('on') and not d.get('dis'):
                    continue
                # a box that stays white with the frame switched off does not follow it (read-only results)
                if d['k'] in ('ed', 'box') and not cb.get('on') and d.get('ro'):
                    continue
                d['dep'].append(cb['id'])
    for cb in [c for c in det if c['k'] == 'cb' and not c.get('legend')]:
        row = [d for d in det if d['k'] in ('ed', 'box') and abs(center(d)[1] - (cb['y'] + 6.5)) <= 6 and 0 < d['x'] - cb['x'] < 330]
        for d in row:
            d['dep'].append(cb['id'])
    # greyed things just under an unticked box or an unpicked option button follow it ("Follow boundary" →
    # "On failure only", "Skip" → "Save skipped boundary", "Roughing tool diameter" → its box)
    def isgrey(d):
        return d.get('dis') or d.get('grey') or (d['k'] in ('cb', 'rb') and d.get('ldis'))
    opens = [c for c in det if c['k'] == 'cb' and not c.get('legend') and not c.get('on') and not c.get('dis')]
    picks = [c for c in det if c['k'] == 'rb' and not c.get('on') and not c.get('dis')]
    for d in [x for x in det if x['k'] in ('cb', 'rb', 'ed', 'box', 't') and not x.get('dep') and isgrey(x) and not x.get('legend')]:
        dy = lambda c: d['y'] - c['y']
        cands = [c for c in opens if 4 < dy(c) <= 50 and c['x'] - 4 <= d['x'] <= c['x'] + 40]
        if cands:
            d['dep'].append(min(cands, key=dy)['id'])
            continue
        above = [c for c in picks if 4 < dy(c) <= 32 and abs(c['x'] - d['x']) <= 200]
        if above:
            ry = max(c['y'] for c in above)
            row = [c for c in above if abs(c['y'] - ry) <= 3]
            grp = [c for c in det if c['k'] == 'rb' and c.get('g') == row[0].get('g')]
            if len(row) == 1 and len(grp) >= 2:
                d['dep'].append(row[0]['id'])
    # a grey box on the row of a label that now follows something follows it too
    for t in [x for x in det if x['k'] == 't' and x.get('dep')]:
        for b in det:
            if b['k'] in ('ed', 'box') and not b.get('dep') and isgrey(b) and abs(center(b)[1] - center(t)[1]) <= 6 and 0 < b['x'] - t['x'] < 330:
                b['dep'] = list(t['dep'])

    # pictures and lists: cut from the capture
    os.makedirs(IMG, exist_ok=True)
    cap = Image.open(os.path.join(raw, rawkey + '.jpg')).convert('RGB')
    pics = 0
    out = []

    def emit(tup, o):
        o = {k: v for k, v in o.items() if v not in (None, False, [], '') or k == 'cb'}
        out.append([tup, o])

    def rule(d, dis, ink=False):
        """Grey for good when it is grey and follows nothing that is off. ink: its words stay black while it is
        off (Mastercam leaves tick-box texts and frame titles black inside a switched-off frame)."""
        dep = d.get('dep', [])
        o = {}
        if dep:
            o['d'] = dep
        off = any(not next((c for c in det if c.get('id') == x), {}).get('on') for x in dep)
        if dis and not off:
            o['dis'] = True
        if ink and off:
            o['ink'] = True
        return o
    for gb in gbs:
        o = rule(gb, False, gb.get('title') and not gb.get('tdis'))
        if gb.get('cbx'):
            c = gb['cbx']
            o = rule(gb, bool(c.get('dis')), c.get('label') and not c.get('ldis'))  # title tick box greyed in this capture?
            o.update({'cb': bool(c.get('on')), 'cbid': c['id']})
            title = c['label'] or gb.get('title')
        else:
            title = gb.get('title')
        emit(['gb', gb['x'], gb['y'], gb['w'], gb['h'], title], o)
    for d in det:
        k = d['k']
        if k == 't' and id(d) not in used:
            if any(b['k'] in ('ed', 'box') and b['x'] - 2 <= d['x'] and d['x'] + d['w'] <= b['x'] + b['w'] + 2 and b['y'] <= d['y'] + d['h'] / 2 <= b['y'] + b['h'] for b in det):
                continue  # the box's own value, read twice
            emit(['t', d['x'], d['y'] + 1, d['text']], rule(d, d['dis']))
        elif k in ('cb', 'rb') and not d.get('legend'):
            o = rule(d, d.get('dis') and d.get('ldis', True))
            o['id'] = d['id']
            if k == 'rb':
                o['g'] = d['g']
            emit([k, d['x'], d['y'], d['label'], bool(d.get('on'))], o)
        elif k in ('ed', 'box'):
            # a grey value read as its own line inside the box means the box is greyed
            grey_in = any(t.get('dis') and t['x'] >= d['x'] - 2 and t['x'] + t['w'] <= d['x'] + d['w'] + 2 and d['y'] <= t['y'] + t['h'] / 2 <= d['y'] + d['h'] for t in texts)
            o = rule(d, (d.get('dis') or grey_in) and not d.get('ro'))
            if d.get('ro'):
                o['ro'] = True
            if d.get('yel'):
                o['yel'] = True
            if d.get('arrow'):
                o['id'] = d['id']; o['opts'] = [[d.get('val', ''), slug(d.get('val', '')) or 'v']]
                emit(['co', d['x'], d['y'], d['w'], d['h'], ''], o)
            else:
                emit(['ed', d['x'], d['y'], d['w'], d['h'], d.get('val', '')], o)
        elif k == 'bt' and d.get('val') in GREY_COMBOS:
            # a greyed drop-down: no arrow drawn, so detection took it for a button
            o = rule(d, True); n['o'] += 1
            o['id'] = f"{pslug}-o{n['o']}x"; o['opts'] = [[d['val'], slug(d['val'])]]
            d['id'], d['arrow'] = o['id'], True
            emit(['co', d['x'], d['y'], d['w'], d['h'], ''], o)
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
    # the same control greyed / yellow / holding another value in another variant is shown per variant
    oa, ob = a[1], b[1]
    if bool(oa.get('dis')) != bool(ob.get('dis')) or bool(oa.get('yel')) != bool(ob.get('yel')):
        return False
    if ta[0] == 'ed' and ta[5] != tb[5]:
        return False
    if ta[0] in ('im', 'ib') and not same_pic(ta[5], tb[5]):
        return False
    return True


def same_pic(pa, pb):
    try:
        A = Image.open(os.path.join(ROOT, pa)).convert('L'); B = Image.open(os.path.join(ROOT, pb)).convert('L').resize(A.size)
    except OSError:
        return True
    from PIL import ImageChops, ImageStat
    D = ImageChops.difference(A, B)
    # same picture = almost no pixel really different (a few dashed lines make another picture)
    return sum(D.histogram()[40:]) < 0.004 * A.size[0] * A.size[1]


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
                    # a greyed drop-down has no border detection finds: in the variants where only its grey text
                    # shows inside the place of a drop-down from another variant, it is that drop-down, greyed
                    for co in [i for i in items if i[0][0] == 'co' and i[1].get('sh')]:
                        x, y, w, h = co[0][1:5]
                        for t in [i for i in items if i[0][0] == 't' and i[1].get('dis') and i[1].get('sh')]:
                            if x <= t[0][1] <= x + w and y - 2 <= t[0][2] <= y + h and not set(t[1]['sh'][1:]) & set(co[1]['sh'][1:]):
                                o = {'id': co[1]['id'] + 'g', 'opts': [[t[0][3], slug(t[0][3]) or 'v']], 'dis': True, 'sh': t[1]['sh']}
                                items[items.index(t)] = [['co', x, y, w, h, ''], o]
                    # the drop-down that switches the page: its options are the captured pages
                    if switch:
                        it = switch['it']
                        xs = [x[0] for x in switch['in'].values()]
                        x0, x1 = min(t[1] for t in xs), max(t[1] + t[3] for t in xs)
                        it[0][1], it[0][3] = x0, x1 - x0
                        it[1]['id'] = key
                        it[1]['opts'] = [[t, v] for t, v in variants['options'] if v in vals]
                        x, y, w, h = it[0][1:5]  # its value read as a line of text in some captures
                        items = [i for i in items if not (i[0][0] == 't' and x - 2 <= i[0][1] <= x + w and y - 3 <= i[0][2] <= y + h)]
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
                elif key in CLONE:
                    src, swap = CLONE[key]
                    det = [dict(d, text=swap.get(d.get('text'), d.get('text'))) if d['k'] == 't' else d for d in cached(raw, src)]
                    its, st, mainc = to_items(det, raw, key.replace('/', '_'), slug(key))
                    pages[key] = {'key': key, 'items': its, 'state': st, 'main': mainc}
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
