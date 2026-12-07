#!/usr/bin/env python3
"""Draft a live Mastercam page from its capture: finds the yellow fields, white drop-down /
edit boxes, check boxes, radio buttons and the text, and writes a first spec that is then
corrected by hand in js/data/live/<op>.js.

    python3 scripts/live/detect.py RAW_DIR key [key…]      → prints JSON drafts

Coordinates are capture pixels (1136 × 934 for the 2D tree window)."""
import json, sys, os
import numpy as np
from PIL import Image
from scipy import ndimage as nd

HERE = os.path.dirname(__file__)
OCR = json.load(open(os.path.join(HERE, '..', 'dialogs', 'ocr.json')))
PANEL = (452, 84, 1133, 884)


def comps(mask, minw=1, minh=1):
    lab, n = nd.label(mask)
    out = []
    for sl in nd.find_objects(lab):
        y, x = sl
        w, h = x.stop - x.start, y.stop - y.start
        if w >= minw and h >= minh:
            out.append([x.start, y.start, w, h])
    return out


def inside(b, r, pad=0):
    return b[0] >= r[0] - pad and b[1] >= r[1] - pad and b[0] + b[2] <= r[0] + r[2] + pad and b[1] + b[3] <= r[1] + r[3] + pad


def detect(path, key):
    im = np.asarray(Image.open(path).convert('RGB')).astype(int)
    R, G, B = im[..., 0], im[..., 1], im[..., 2]
    x0, y0, x1, y1 = PANEL
    win = np.zeros(R.shape, bool); win[y0:y1, x0:x1] = True
    yellow = (R > 225) & (G > 225) & (B < 185) & win
    ys = [b for b in comps(nd.binary_closing(yellow, iterations=2), 20, 12) if b[3] < 32]
    white = (R > 249) & (G > 249) & (B > 249) & win
    whites = [b for b in comps(nd.binary_closing(white, iterations=3), 40, 15) if 15 <= b[3] <= 30]
    # checked boxes: Windows 11 accent blue squares
    blue = (B > 150) & (R < 60) & (G > 60) & (G < 140) & win
    checks = [b for b in comps(blue, 9, 9) if b[2] <= 17 and b[3] <= 17]
    # unchecked boxes / radios: dark square or round ring 12–15 px
    g = im.mean(axis=2)
    dark = (g < 150) & win
    rings = []
    for b in comps(dark, 10, 10):
        if b[2] <= 16 and b[3] <= 16 and abs(b[2] - b[3]) <= 2:
            sub = dark[b[1]:b[1] + b[3], b[0]:b[0] + b[2]]
            fill = sub.mean()
            centre = sub[b[3] // 3: 2 * b[3] // 3, b[2] // 3: 2 * b[2] // 3].mean()
            corner = sub[:2, :2].mean()
            rings.append(b + [round(float(fill), 2), round(float(centre), 2), round(float(corner), 2)])
    # light (disabled) rings
    lite = (g > 150) & (g < 205) & win
    lrings = []
    for b in comps(lite, 10, 10):
        if b[2] <= 16 and b[3] <= 16 and abs(b[2] - b[3]) <= 2:
            lrings.append(b)
    words = [w for w in OCR[key]['words'] if x0 <= w['x'] < x1 and y0 <= w['y'] < y1]
    return {'yellow': ys, 'white': whites, 'checked': checks, 'rings': rings, 'lrings': lrings,
            'words': [[w['t'], round(w['x']), round(w['y']), round(w['w']), round(w['h'])] for w in words]}


if __name__ == '__main__':
    raw = sys.argv[1]
    out = {k: detect(os.path.join(raw, k + '.jpg'), k) for k in sys.argv[2:]}
    print(json.dumps(out))
