#!/usr/bin/env python3
"""Zoomed crop of a capture with a 10 px grid and labels every 50, to read positions for a live spec.
    python3 scripts/live/grid.py capture.jpg x0 y0 x1 y1 scale out.png"""
import sys
from PIL import Image, ImageDraw
src, x0, y0, x1, y1, sc, out = sys.argv[1], *map(int, sys.argv[2:7]), sys.argv[7]
im = Image.open(src).convert('RGB').crop((x0, y0, x1, y1))
im = im.resize(((x1 - x0) * sc, (y1 - y0) * sc), Image.NEAREST)
d = ImageDraw.Draw(im)
for x in range((x0 // 10 + 1) * 10, x1, 10):
    c = (255, 0, 0) if x % 50 == 0 else (255, 180, 180)
    d.line([((x - x0) * sc, 0), ((x - x0) * sc, im.height)], fill=c, width=1)
    if x % 50 == 0: d.text(((x - x0) * sc + 2, 2), str(x), fill=(200, 0, 0))
for y in range((y0 // 10 + 1) * 10, y1, 10):
    c = (0, 0, 255) if y % 50 == 0 else (180, 180, 255)
    d.line([(0, (y - y0) * sc), (im.width, (y - y0) * sc)], fill=c, width=1)
    if y % 50 == 0: d.text((2, (y - y0) * sc + 2), str(y), fill=(0, 0, 200))
im.save(out)
