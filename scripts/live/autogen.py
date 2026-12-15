#!/usr/bin/env python3
"""Rebuild a Mastercam 2025 page as live items from its capture (the tree window, 1136 × 934).

    python3 scripts/live/autogen.py RAW_DIR key [key…]   → JSON items per key on stdout

Finds edit boxes and drop-downs (yellow, white or greyed, with their value), tick boxes, option
buttons, group frames, buttons, text lines (OCR line by line; grey = disabled) and pictures.
Coordinates are those the live window uses: a text's x / cap top, a box's outer rectangle, a tick
box's top-left. scripts/live/build_specs.py turns them into page specs and adds behaviour."""
import json, os, subprocess, sys, tempfile
import numpy as np
from PIL import Image, ImageOps
from scipy import ndimage as nd

PANEL = (452, 84, 1133, 884)


def comps(mask):
    lab, n = nd.label(mask)
    return [(sl[1].start, sl[0].start, sl[1].stop - sl[1].start, sl[0].stop - sl[0].start, i + 1) for i, sl in enumerate(nd.find_objects(lab))], lab


def ocr(img, box, scale=4, psm=7):
    x, y, w, h = [int(round(v)) for v in box]
    if w < 3 or h < 3:
        return ''
    crop = ImageOps.autocontrast(img.crop((x, y, x + w, y + h)).convert('L').resize((w * scale, h * scale), Image.LANCZOS))
    pad = Image.new('L', (crop.width + 40, crop.height + 40), 255)
    pad.paste(crop, (20, 20))
    with tempfile.NamedTemporaryFile(suffix='.png', delete=False) as f:
        pad.save(f.name)
        out = subprocess.run(['tesseract', f.name, '-', '--psm', str(psm), '-l', 'eng'], capture_output=True, text=True).stdout
    os.unlink(f.name)
    t = ' '.join(out.split())
    for a, b in {'|': 'l', '’': "'", '‘': "'", '“': '"', '”': '"', '—': '-', '–': '-'}.items():
        t = t.replace(a, b)
    return t.strip()


def inside(p, q, pad=0):
    return q['x'] - pad <= p['x'] and p['x'] + p['w'] <= q['x'] + q['w'] + pad and q['y'] - pad <= p['y'] and p['y'] + p['h'] <= q['y'] + q['h'] + pad


def segments(mask, hmin=24, vmin=12):
    hl = nd.binary_opening(mask, structure=np.ones((1, hmin)))
    vl = nd.binary_opening(mask, structure=np.ones((vmin, 1)))
    return [c[:4] for c in comps(hl)[0] if c[3] <= 3], [c[:4] for c in comps(vl)[0] if c[2] <= 3]


def rects_from(hs, vs, tol=3, need_top=True):
    out = []
    for (tx, ty, tw, th) in hs:
        for (bx, by, bw, bh) in hs:
            if by <= ty + 8 or abs(bx - tx) > tol or abs(bx + bw - tx - tw) > tol:
                continue
            l = any(abs(vx - tx) <= tol and vy <= ty + tol + 1 and vy + vh >= by - tol for vx, vy, vw, vh in vs)
            r = any(abs(vx + vw - tx - tw) <= tol and vy <= ty + tol + 1 and vy + vh >= by - tol for vx, vy, vw, vh in vs)
            if l and r:
                out.append((tx, ty, tw, by + bh - ty))
                break
    return out


def detect(path, panel=PANEL, soft=False):
    """soft: a 3D window made by compose3d.py — its panel was scaled down from a zoomed capture, so box
    borders are a little lighter than in a real 1:1 capture."""
    im = Image.open(path).convert('RGB')
    a = np.asarray(im).astype(int)
    R, G, B = a[..., 0], a[..., 1], a[..., 2]
    g = a.mean(axis=2)
    sat = a.max(axis=2) - a.min(axis=2)
    x0, y0, x1, y1 = panel
    win = np.zeros(g.shape, bool)
    win[y0:y1, x0:x1] = True
    used = np.zeros(g.shape, bool)
    items = []

    def take(it, pad=1):
        items.append(it)
        used[max(0, it['y'] - pad):it['y'] + it['h'] + pad, max(0, it['x'] - pad):it['x'] + it['w'] + pad] = True

    # ── pictures first: colourful areas (the backplot drawings, tool icons)
    colour = (sat > 40) & win
    yellow = (R > 220) & (G > 220) & (B < 190) & win
    blue = (B > 140) & (R < 70) & (G > 50) & (G < 150) & win
    # ── yellow edit boxes
    for x, y, w, h, _ in comps(nd.binary_closing(yellow, iterations=2))[0]:
        if w >= 20 and 12 <= h <= 30:
            take({'k': 'ed', 'x': x - 1, 'y': y - 1, 'w': w + 2, 'h': h + 2, 'yel': True})
    # ── accent blue: ticked boxes / picked option buttons
    for x, y, w, h, i in comps(blue)[0]:
        if 9 <= w <= 16 and 9 <= h <= 16:
            sub = comps(blue)[1][y:y + h, x:x + w] == i
            take({'k': 'cb' if sub[:2, :2].sum() + sub[:2, -2:].sum() + sub[-2:, :2].sum() + sub[-2:, -2:].sum() >= 3 else 'rb', 'x': x, 'y': y, 'w': w, 'h': h, 'on': True})
    pm = colour & ~used & ~yellow
    strong = (sat > 70) & win
    pmc, plab = comps(nd.binary_closing(pm, iterations=2))
    for x, y, w, h, _ in pmc:
        st = strong[y:y + h, x:x + w].sum()
        if w >= 12 and h >= 16 and st >= 25 and (h >= 22 or st >= 0.2 * w * h):  # thin and pale = ClearType text
            take({'k': 'im', 'x': x, 'y': y, 'w': w, 'h': h}, pad=2)

    # ── white boxes: edits, drop-downs, buttons, lists (inside is lighter than the window)
    white = (g > 244) & (sat < 14) & win & ~used
    def ring_strict(x, y, w, h):
        ring = np.concatenate([g[y - 1, x:x + w], g[y + h, x:x + w], g[y:y + h, x - 1], g[y:y + h, x + w]])
        return (ring < 236).mean() >= 0.55
    def bordered(x, y, w, h):
        # a real box has a frame: most pixels just outside the white area are darker than the window
        ring = np.concatenate([g[y - 1, x:x + w], g[y + h, x:x + w], g[y:y + h, x - 1], g[y:y + h, x + w]])
        return (ring < (240 if soft else 236)).mean() >= (0.5 if soft else 0.55)
    for x, y, w, h, _ in comps(nd.binary_opening(nd.binary_fill_holes(white), iterations=1))[0]:  # the text inside is a hole
        # composites: a border only the looser test accepts must be a real box's width (words are narrower)
        if w >= 24 and 12 <= h <= 30 and bordered(x, y, w, h) and (not soft or w >= 70 or (ring_strict(x, y, w, h))):
            # text that starts at the very edge cuts the white area short: walk out to the frame
            def frame_col(cx):
                col = g[y:y + h, cx]
                return ((col >= 185) & (col <= 233)).mean() >= 0.7
            bx0 = x - 1
            while bx0 > x - 14 and not frame_col(bx0):
                bx0 -= 1
            bx1 = x + w
            while bx1 < x + w + 14 and not frame_col(bx1):
                bx1 += 1
            if not frame_col(bx0):
                bx0 = x - 1
            if not frame_col(bx1):
                bx1 = x + w
            take({'k': 'box', 'x': bx0, 'y': y - 1, 'w': bx1 - bx0 + 1, 'h': h + 2})
        elif w >= 50 and h > 30 and bordered(x, y, w, h):
            take({'k': 'list', 'x': x - 1, 'y': y - 1, 'w': w + 2, 'h': h + 2})
    # ── greyed boxes: only a faint white outline
    lite = nd.binary_closing((g >= 245) & win & ~used, structure=np.ones((1, 3))) | nd.binary_closing((g >= 245) & win & ~used, structure=np.ones((3, 1)))
    hs, vs = segments(lite & ~used, 20, 10)
    for x, y, w, h in rects_from(hs, vs):
        if 14 <= h <= 30 and w <= 460:
            take({'k': 'box', 'x': x, 'y': y, 'w': w, 'h': h, 'grey': True})
    # ── group frames: light grey lines
    hs, vs = segments((g >= 200) & (g <= 233) & win & ~used, 30, 18)
    frames = []
    for (bx, by, bw, bh) in hs:  # from the bottom line and both sides: the top line is cut by the title
        lv = [v for v in vs if abs(v[0] - bx) <= 3 and v[1] + v[3] >= by - 4 and v[3] >= 20]
        rv = [v for v in vs if abs(v[0] + v[2] - bx - bw) <= 3 and v[1] + v[3] >= by - 4 and v[3] >= 20]
        if lv and rv and bw >= 40:
            top = min(min(v[1] for v in lv), min(v[1] for v in rv))
            if by - top >= 24:
                frames.append((bx, top, bw, by + bh - top))
    frames.sort(key=lambda r: r[2] * r[3])
    for r in frames:
        if not any(abs(r[0] - f['x']) <= 4 and abs(r[1] - f['y']) <= 4 and abs(r[2] - f['w']) <= 5 for f in items if f['k'] == 'gb'):
            items.append({'k': 'gb', 'x': r[0], 'y': r[1], 'w': r[2], 'h': r[3]})
    for x, y, w, h in hs + vs:
        used[y:y + h, x:x + w] = True

    # ── rings: tick boxes and option buttons, found by shape on the grey levels (JPEG-proof):
    # a 13 px outline clearly darker than its inside, with a plain inside.
    gi = np.where(used, 240.0, g)
    def kernels(n, circle):
        yy, xx = np.mgrid[0:n, 0:n] + 0.5
        if circle:
            r = np.hypot(xx - n / 2, yy - n / 2)
            edge = (r > n / 2 - 1.6) & (r <= n / 2)
            ins = (r < n / 2 - 2.6) & (r > 2.2)  # leave out the dot of a picked one
        else:
            edge = np.zeros((n, n), bool); edge[0, 2:-2] = edge[-1, 2:-2] = edge[2:-2, 0] = edge[2:-2, -1] = True
            ins = np.zeros((n, n), bool); ins[3:-3, 3:-3] = True
        return edge, ins
    # thresholds follow the local background (frames can be shaded a little darker than the window)
    small = nd.median_filter(gi[::3, ::3], size=7)
    bgl = np.repeat(np.repeat(small, 3, axis=0), 3, axis=1)[:g.shape[0], :g.shape[1]]
    bgl = np.minimum(bgl, 244)
    D = (gi < bgl - 12).astype(float)
    D2 = (gi < bgl - 7).astype(float)
    def corr(m, k):
        return nd.correlate(m, k / k.sum(), mode='constant')
    yy, xx = np.mgrid[0:19, 0:19] + 0.5
    r = np.hypot(xx - 9.5, yy - 9.5)
    # tick box: square outline, plain inside, plain around
    e, ins = kernels(13, False)
    sqo = np.zeros((19, 19), bool); sqo[1:-1, 1:-1] = True; sqo[4:-4, 4:-4] = False
    fe, fi, fo = corr(D, e), corr(D, ins), corr(D, sqo)
    # a title tick box sits on its frame line: allow more ink around when the outline is crisp
    s_sq = np.where((fe >= 0.8) & (fi <= 0.12) & ((fo <= 0.3) | ((fe >= 0.9) & (fi <= 0.05) & (fo <= 0.5))), 2.0, 0)
    # option button: thin ring (anti-aliased, so fewer edge pixels count), plain inside
    ring, rin, rout = (r > 4.6) & (r <= 6.6), r < 3.4, (r > 7.3) & (r <= 8.5)
    s_rb = np.where((corr(D2, ring) >= 0.6) & (corr(D, rin) <= 0.12) & (corr(D, rout) <= 0.3), 1.5, 0)
    # picked option button: a disk with a light dot in the middle
    disk, dot = (r > 2.4) & (r <= 6.2), r < 1.6
    s_pk = np.where((corr(D2, disk) >= 0.7) & (corr(gi, dot) > 215) & (corr(D2, rout) <= 0.25), 1.8, 0)
    # a square has ink in its corners (13 px box: the 3 × 3 corner blocks), a circle has none
    ck = np.zeros((13, 13)); ck[:2, :2] = ck[:2, -2:] = ck[-2:, :2] = ck[-2:, -2:] = 1
    fc = corr(D, ck)
    s_sq = np.where(fc >= 0.3, s_sq, 0)
    s_rb = np.where(fc < 0.3, s_rb, 0)
    s_pk = np.where(fc < 0.3, s_pk, 0)
    score = np.maximum(np.maximum(s_sq, s_rb), s_pk)
    kind = np.where(score == s_sq, 0, np.where(score == s_pk, 2, 1))
    best = (score, kind)
    score, kind = best
    edgewin = np.zeros(g.shape, bool); edgewin[y0 + 6:y1 - 6, x0 + 6:x1 - 6] = True
    score[~edgewin] = 0
    peaks = (score > 0) & (score == nd.maximum_filter(score, size=9))
    for cy, cx in zip(*np.nonzero(peaks)):
        x, y = cx - 6, cy - 6  # correlate centres the 13 px kernel on (cx, cy)
        if used[cy, cx] or any(it['k'] in ('cb', 'rb') and abs(it['x'] - x) < 17 and abs(it['y'] - y) < 8 for it in items):
            continue
        kd = int(kind[cy, cx])
        q = g[y:y + 13, x:x + 13]
        ed, _ = kernels(13, kd > 0)
        dark = np.percentile(q[ed], 30)
        take({'k': 'rb' if kd else 'cb', 'x': int(x), 'y': int(y), 'w': 13, 'h': 13, 'on': kd == 2, 'dis': bool(dark > 165)})

    # ── dark ink left: rings (tick boxes, option buttons), text glyphs, small icons
    ink = (g < 205) & win & ~used
    cs, lab = comps(ink)
    glyphs = []
    for x, y, w, h, i in cs:
        sub = lab[y:y + h, x:x + w] == i
        if h <= 15 and w <= 320:
            glyphs.append((x, y, w, h))
        elif w * h >= 100:
            take({'k': 'im', 'x': x, 'y': y, 'w': w, 'h': h})
    glyphs = [gl for gl in glyphs if not used[gl[1] + gl[3] // 2, gl[0] + gl[2] // 2]]
    lines = []
    for gl in sorted(glyphs, key=lambda b: b[0]):
        cy = gl[1] + gl[3] / 2
        best = None
        for ln in lines:
            if abs(ln['cy'] - cy) <= 4.5 and -2 <= gl[0] - ln['x1'] <= 6:
                best = ln
                break
        if best:
            best['x1'] = max(best['x1'], gl[0] + gl[2]); best['y0'] = min(best['y0'], gl[1]); best['y1'] = max(best['y1'], gl[1] + gl[3]); best['n'] += 1
            best['cy'] = (best['y0'] + best['y1']) / 2
        else:
            lines.append({'x0': gl[0], 'x1': gl[0] + gl[2], 'y0': gl[1], 'y1': gl[1] + gl[3], 'cy': cy, 'n': 1})
    for ln in lines:
        w, h = ln['x1'] - ln['x0'], ln['y1'] - ln['y0']
        if h < 6 or w < 3:
            continue
        s = ocr(im, (ln['x0'] - 2, ln['y0'] - 3, w + 4, h + 6))
        if not s:
            continue
        px = g[ln['y0']:ln['y1'], ln['x0']:ln['x1']]
        px = px[px < 200]
        if w < 16 and not __import__('re').search(r'[A-Za-z]{2}|\d', s):
            items.append({'k': 'im', 'x': ln['x0'] - 2, 'y': ln['y0'] - 2, 'w': w + 4, 'h': h + 4})
            continue
        items.append({'k': 't', 'x': ln['x0'], 'y': ln['y0'], 'w': w, 'h': h, 'text': s, 'dis': bool(px.size and np.percentile(px, 10) > 100)})

    # ── values in boxes, drop-down arrows
    for it in items:
        if it['k'] not in ('ed', 'box'):
            continue
        x, y, w, h = it['x'], it['y'], it['w'], it['h']
        if h < 6 or w < 8:
            continue
        inner = g[y + 2:y + h - 2, x + 2:x + w - 2]
        bgv = np.median(inner)
        ink = inner < bgv - 45
        cols = np.nonzero(ink.any(axis=0))[0]
        # drop-down: a small mark alone at the right end, a gap before it
        it['arrow'] = bool(w > 40 and ink[:, -16:].sum() >= 4 and not ink[:, -24:-16].any())
        body = ink[:, :-18] if it['arrow'] else ink
        bc = np.nonzero(body.any(axis=0))[0]
        bw = w - (22 if it['arrow'] else 4)
        it['val'] = ocr(im, (x + 2, y + 1, bw, h - 2)) if body.sum() > 5 else ''
        words = __import__('re').search(r'[A-Za-z0-9]{2}|\d', it['val'])
        colour = nd.binary_erosion(sat[y + 2:y + h - 2, x + 2:x + w - 2] > 80, structure=np.ones((3, 3)))
        if not it.get('yel') and (not words or (colour.sum() >= 4 and len(it['val']) <= 3)) and (colour.sum() >= 4 or (body.sum() > 5 and not it['arrow'])):
            it['k'] = 'ib'  # a picture on a button, not words
            continue
        if bc.size and not it.get('yel') and not it['arrow']:
            left, right = bc[0], body.shape[1] - 1 - bc[-1]
            # a button: the words sit in the middle and the box is taller than an edit
            if abs(left - right) <= 5 and left >= 6 and h >= 21:
                it['k'] = 'bt'
        if it['val'].endswith(' v') or it['val'] in ('v', 'V'):
            it['arrow'] = True; it['val'] = it['val'][:-2].strip() if len(it['val']) > 1 else ''
        it['dis'] = bool(it.get('grey') or (body.sum() > 5 and inner[:, :body.shape[1]][body].min() > 105 and not it.get('yel')))
    # a greyed box the box finder missed: its value shows as grey text; size it like the boxes in its column
    boxes = [it for it in items if it['k'] in ('ed', 'box')]
    for t in [it for it in items if it['k'] == 't' and it['dis'] and __import__('re').fullmatch(r'-?[\d.,]+', it['text'])]:
        if any(inside(t, b, 2) for b in boxes):
            continue
        like = [b for b in boxes if abs(b['y'] - (t['y'] - 5)) <= 40 and abs(b['h'] - 21) <= 2] or boxes
        bw = like[0]['w'] if like else 58
        items.remove(t)
        items.append({'k': 'box', 'x': t['x'] - 5, 'y': t['y'] - 5, 'w': bw, 'h': 21, 'val': t['text'], 'dis': True, 'grey': True, 'arrow': False})
    # whatever is left and is not the window colour: pictures (drawings, icons, white parts of sketches)
    for it in items:
        used[max(0, it['y'] - 1):it['y'] + it['h'] + 1, max(0, it['x'] - 1):it['x'] + it['w'] + 1] = True
    rest = (np.abs(g - 240) > 12) & win & ~used
    rest = nd.binary_opening(rest, iterations=1)
    for x, y, w, h, _ in comps(nd.binary_closing(rest, iterations=3))[0]:
        if w >= 10 and h >= 10 and w * h >= 160:
            items.append({'k': 'im', 'x': x, 'y': y, 'w': w, 'h': h})
    # pictures that touch are one picture
    ims = [it for it in items if it['k'] == 'im']
    changed = True
    while changed:
        changed = False
        for i, p in enumerate(ims):
            for q in ims[i + 1:]:
                if p['x'] - 6 <= q['x'] + q['w'] and q['x'] - 6 <= p['x'] + p['w'] and p['y'] - 6 <= q['y'] + q['h'] and q['y'] - 6 <= p['y'] + p['h']:
                    x, y = min(p['x'], q['x']), min(p['y'], q['y'])
                    p['w'], p['h'] = max(p['x'] + p['w'], q['x'] + q['w']) - x, max(p['y'] + p['h'], q['y'] + q['h']) - y
                    p['x'], p['y'] = x, y
                    ims.remove(q); changed = True
                    break
            if changed:
                break
    items = [it for it in items if it['k'] != 'im'] + ims
    # text that sits on a picture belongs to the picture
    items = [it for it in items if not (it['k'] == 't' and any(inside(it, p, 1) for p in ims))]
    return items


if __name__ == '__main__':
    raw = sys.argv[1]
    print(json.dumps({k: detect(os.path.join(raw, k + '.jpg')) for k in sys.argv[2:]}))
