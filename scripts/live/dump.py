#!/usr/bin/env python3
"""Print what a capture holds, to write its live spec: OCR lines (x, cap-top y) and the boxes
detect.py finds.   python3 scripts/live/dump.py RAW_DIR key [x0 y0 x1 y1]"""
import sys, os, json
sys.path.insert(0, os.path.dirname(__file__))
from detect import detect, OCR
src = open(os.path.join(os.path.dirname(__file__), '..', 'dialogs', 'build.py')).read()
ns = {}
exec(src[src.index('def phrases'):src.index('def crop_for')], ns)
raw, key = sys.argv[1], sys.argv[2]
box = list(map(int, sys.argv[3:7])) if len(sys.argv) > 6 else [452, 84, 1133, 884]
d = detect(os.path.join(raw, key + '.jpg'), key)
inb = lambda x, y: box[0] <= x < box[2] and box[1] <= y < box[3]
for p in ns['phrases'](OCR[key]['words']):
    if inb(p['x'], p['y']): print(f"T {round(p['x'])},{round(p['y'])} h{round(p['h'])} w{round(p['w'])}  {p['t']}")
for k in ('yellow', 'white', 'checked', 'rings', 'lrings'):
    print(k.upper(), [b[:4] for b in d[k] if inb(b[0], b[1])])
