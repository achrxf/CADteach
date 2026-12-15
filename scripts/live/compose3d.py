#!/usr/bin/env python3
"""Make full 1136 × 934 windows for the 3D High Speed pages, whose captures are the right-hand panel only.

    python3 scripts/live/compose3d.py RAW_DIR OUT_DIR

The 3D captures (908 × 872) are the parameter panel zoomed ×1.3275. Each one is scaled back to the
684 px panel and put at the panel origin (450, 80) of a 2D High Speed window (dynamic_cut.jpg: same
dialog frame, toolbar, Quick View — the 3D pages were captured with the same Ø20 flat end mill), whose
tree and panel are cleared first. The live window draws its own tree, so only the panel matters.
Every 1136 × 934 capture is copied over unchanged, so OUT_DIR can be given to build_specs.py."""
import os, shutil, sys
from PIL import Image, ImageDraw, ImageFilter

raw, out = sys.argv[1], sys.argv[2]
SHARP_R, SHARP_P = float(os.environ.get('SHARP_R', 0.6)), int(os.environ.get('SHARP_P', 300))
os.makedirs(out, exist_ok=True)
base = Image.open(os.path.join(raw, 'dynamic_cut.jpg')).convert('RGB')
panel_bg = base.getpixel((1100, 860))  # the panel's grey, below everything
n = 0
for f in sorted(os.listdir(raw)):
    if not f.endswith('.jpg'):
        continue
    src = os.path.join(raw, f)
    im = Image.open(src)
    if im.size == (1136, 934):
        shutil.copy(src, os.path.join(out, f))
        continue
    if im.size != (908, 872):
        continue
    win = base.copy()
    d = ImageDraw.Draw(win)
    d.rectangle((5, 84, 440, 626), fill=(255, 255, 255))  # tree pane: the live window draws its own
    d.rectangle((451, 81, 1134, 885), fill=panel_bg)       # panel: cleared
    # scaled down the borders and letters go soft (a 1 px line becomes a light grey smear): sharpen back to
    # what Windows draws at 1:1, so the detector finds frames and does not take round letters for option buttons
    p = im.convert('RGB').resize((684, round(872 * 684 / 908)), Image.LANCZOS).filter(ImageFilter.UnsharpMask(radius=SHARP_R, percent=SHARP_P, threshold=1))
    win.paste(p, (450, 80))
    win.save(os.path.join(out, f), quality=95)
    n += 1
print(n, '3D windows composed')
