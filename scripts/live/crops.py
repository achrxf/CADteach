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
    # Toolpath Type
    'type-list': ('contour_type', 462, 99, 417, 224),
    'type-preview': ('contour_type', 462, 332, 417, 250),
    'type-chain': ('contour_type', 970, 149, 51, 26), 'type-chain-x': ('contour_type', 1040, 149, 50, 26),
    'type-avoid': ('contour_type', 970, 335, 51, 26), 'type-avoid-x': ('contour_type', 1040, 335, 50, 26),
    'type-work': ('contour_type', 970, 449, 51, 26), 'type-work-x': ('contour_type', 1040, 449, 50, 26),
    # Tool / Holder (captured smaller: the _s copies are scaled to 1136 × 934)
    'tool-list': ('common_tool_s', 454, 86, 671, 243),
    'tool-lib': ('common_tool_s', 456, 335, 29, 26), 'tool-filter': ('common_tool_s', 494, 335, 29, 26),
    'holder-list': ('common_holder_s', 461, 104, 160, 265),
    'holder-draw': ('common_holder_s', 825, 122, 275, 238),
    # Home / Ref. Points
    'home-pick': ('common_home', 763, 205, 28, 25), 'home-arr-r': ('common_home', 765, 390, 22, 15), 'home-arr-l': ('common_home', 765, 421, 22, 15),
    'home-move-a': ('common_home', 661, 427, 24, 20), 'home-move-r': ('common_home', 868, 427, 24, 20),
    # Arc Filter / Tolerance
    'arc-slider1': ('common_arc-filter', 670, 202, 55, 43), 'arc-slider2': ('common_arc-filter', 865, 202, 50, 43), 'arc-slider3': ('common_arc-filter', 640, 513, 90, 24),
    # Planes
    'pl-top': ('common_planes', 473, 196, 157, 22), 'pl-r': ('common_planes', 651, 251, 26, 26), 'pl-l': ('common_planes', 651, 298, 26, 26),
    'pl-view': ('common_planes', 519, 371, 26, 26), 'pl-move': ('common_planes', 557, 371, 27, 26),
    # Canned Text, Axis Combination, Rotary Axis Control
    'can-list': ('common_canned-text', 462, 115, 251, 444), 'can-sel': ('common_canned-text', 838, 115, 252, 138),
    'axis-list': ('common_axis-combination', 577, 92, 397, 340),
    'rot-cw': ('common_rotary-axis', 630, 360, 118, 53), 'rot-ccw': ('common_rotary-axis', 797, 360, 115, 53),
}
raw = sys.argv[1]
out = os.path.join(os.path.dirname(__file__), '..', '..', 'img', 'mc2025', 'live')
os.makedirs(out, exist_ok=True)
for name, (key, x, y, w, h) in CROPS.items():
    im = Image.open(os.path.join(raw, key + '.jpg')).convert('RGB').crop((x, y, x + w, y + h))
    im.save(os.path.join(out, name + '.webp'), quality=92, method=6)
print(len(CROPS), 'crops')
