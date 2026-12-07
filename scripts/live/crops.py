#!/usr/bin/env python3
"""Cut the pictures a live window needs (icons, illustrations) out of the captures.
    python3 scripts/live/crops.py RAW_DIR      → img/mc2025/live/*.webp
Each entry: name: (capture key, x, y, w, h) in capture pixels; the live spec uses the same box."""
import sys, os
from PIL import Image
CROPS = {
    # the window frame (same on every tree window)
    'frame-icon': ('contour_cut_2d', 3, 3, 22, 22),
    'frame-toolbar': ('contour_cut_2d', 0, 27, 212, 43),
    'frame-ok': ('contour_cut_2d', 912, 900, 25, 25),
    'frame-cancel': ('contour_cut_2d', 972, 900, 25, 25),
    'frame-add': ('contour_cut_2d', 1033, 900, 25, 25),
    'frame-help': ('contour_cut_2d', 1091, 900, 25, 25),
    # Contour › Cut Parameters
    'contour-comp': ('contour_cut_2d', 726, 145, 40, 72),
    'contour-stock': ('contour_cut_2d', 696, 452, 96, 72),
    'contour-2d': ('contour_cut_2d', 893, 178, 178, 130),
    'contour-3d': ('contour_cut_2d', 893, 355, 178, 130),
    'contour-ramp': ('contour_cut_ramp', 830, 165, 222, 120),
    'contour-chamfer': ('contour_cut_2d-chamfer', 830, 215, 150, 190),
    'contour-remach-tree': ('contour_cut_remachining', 832, 170, 218, 108),
    'contour-osc': ('contour_cut_oscillate', 818, 245, 245, 205),
    # Depth Cuts, Multi Passes, Tabs, Lead In/Out
    'contour-depth': ('contour_depth', 766, 187, 200, 91),
    'contour-multi': ('contour_multi', 799, 136, 200, 200),
    'contour-tabs': ('contour_tabs', 771, 191, 284, 204),
    'contour-lead': ('contour_lead', 723, 145, 105, 160),
    # Linking Parameters
    'link-target': ('common_linking', 530, 208, 27, 25),
    'link-arrow': ('common_linking', 765, 209, 24, 23),
    'link-cancel': ('common_linking', 800, 209, 25, 23),
    'link-planes': ('common_linking', 878, 118, 205, 440),
}
raw = sys.argv[1]
out = os.path.join(os.path.dirname(__file__), '..', '..', 'img', 'mc2025', 'live')
os.makedirs(out, exist_ok=True)
for name, (key, x, y, w, h) in CROPS.items():
    im = Image.open(os.path.join(raw, key + '.jpg')).convert('RGB').crop((x, y, x + w, y + h))
    im.save(os.path.join(out, name + '.webp'), quality=92, method=6)
print(len(CROPS), 'crops')
