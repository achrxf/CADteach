"""Hand corrections for build_shots.py, by capture (coordinates are capture pixels)."""
import os, re
TEXTFIX = {}
_lim = lambda: [{'k': 'ed', 'x': x, 'y': y, 'w': 55, 'h': 18, 'val': v, 'dis': True} for y in (177, 237) for x, v in ((576, '0.0'), (768, '360.0'))]
PATCH = {'25/unified_geo-adv': [{'k': 't', 'x': 245, 'y': 229, 'w': 84, 'h': 11, 'text': 'Rolling avoidance'}], '25/unified_limits': _lim(), '25/pocketing_limits': _lim(), '25/unified_tilt': [{'k': 'cb', 'x': 248, 'y': 257, 'w': 13, 'h': 13, 'on': False}, {'k': 't', 'x': 264, 'y': 259, 'w': 128, 'h': 11, 'text': 'Allow flipping side direction'}],
         '25/unified_tac_fixed': [{'k': 'cb', 'x': 246, 'y': 257, 'w': 13, 'h': 13, 'on': False}, {'k': 't', 'x': 263, 'y': 259, 'w': 12, 'h': 10, 'text': 'To'}]}
# (capture pattern, x, y): the label of the control there, where the words could not be read
_L = [
    ('unified_cut.*', 527, 551, 'Cutting method'),
    ('blade_part', 981, 577, 'Splitter flowline smoothing'), ('blade_part', 982, 619, 'Tool axis smoothing'), ('unified_misc', 593, 420, 'by % of cut length'), ('unified_cut.*', 1049, 583, 'Scallop height'),
    ('mesh_cut', 816, 560, 'Maximum step-over'), ('pocketing_cut.*', 728, 545, 'Maximum step-over'), ('unified_cut.*', 827, 559, 'Maximum step-over'),
    ('pocketing_feed', 648, 237, 'Geometry'), ('mesh_cut_projection', 244, 93, 'Pattern'), ('mesh_cut_.*', 246, 93, 'Pattern'), ('mesh_cut_.*', 250, 93, 'Pattern'),
    ('(unified|pocketing)_limits', 527, 149, 'Limit in YZ'), ('unified_passes', 339, 150, 'Large moves'), ('unified_passes', 600, 150, 'Lead-In/Out'), ('mesh_cut_flat', 611, 119, 'Type'), ('port_cut_rough', 485, 132, 'Type'), ('port_cut_rough', 484, 133, 'Type'),
    ('auto32_adv|pocketing_adv', 589, 235, 'Smooth link gap size/stepover %'), ('auto32_adv|pocketing_adv|mesh_adv', 589, 263, 'Smooth final contour'), ('pocketing_adv_offset', 255, 265, 'Smooth final contour'), ('mesh_adv', 589, 476, 'Threshold value in % of tool diameter'),
    ('(auto32|mesh|pocketing)_feed', 627, 99, 'Feed rate (conventional)'), ('(auto32|mesh)_feed', 628, 186, 'Minimum feed rate %'), ('pocketing_feed', 628, 183, 'Maximum feed rate %'), ('(auto32|mesh)_feed', 628, 217, 'Up feed rate %'), ('(auto32|mesh)_feed', 627, 248, 'Down feed rate %'),
    ('(auto32|mesh)_feed', 628, 310, 'Minimum feed rate %'), ('(auto32|mesh)_feed', 627, 341, 'Maximum feed rate %'), ('auto32_feed', 543, 471, 'Outside feed rate'), ('mesh_feed', 627, 445, 'Inside feed rate'), ('(auto32|mesh)_feed', 628, 554, 'Minimum feed rate %'), ('(auto32|mesh)_feed', 627, 584, 'Maximum feed rate %'),
    ('pocketing_feed', 540, 287, 'Inside feed rate'), ('pocketing_feed', 541, 313, 'Outside feed rate'), ('pocketing_feed', 627, 427, 'Maximum feed rate %'),
    ('(unified|convert)_feed', 542, 298, 'Inside feed rate'), ('(unified|convert)_feed', 544, 324, 'Outside feed rate'), ('convert_feed', 252, 387, 'Surface radius based feed optimization'), ('convert_feed', 447, 517, 'Radius'),
    *[('(unified|convert)_feed', 627, y, 'Feed rate %') for y in (409, 461, 517, 573)],
    ('.*', 594, 185, 'Maximum angle step for rotations axis'), ('blade_cut', 453, 322, 'Ordering'), ('blade_cut', 258, 416, 'Maximum number'), ('.*collision.*', 976, 253, 'Stock to leave'), ('.*collision.*', 976, 149, 'Stock to leave'),
    ('.*_roughing.*', 548, 599, 'Gradual machining angle XY change'), ('convert_tac', 245, 497, 'Tool axis crosses tilt axis'), ('.*_tac.*', 260, 603, 'On single contour'), ('swarfm_linking_.*', 594, 466, 'Arc radius'), ('swarfm_linking_sphere', 511, 360, 'Radius'),
    ('.*_depth', 248, 333, 'Intermediate slices'), ('.*_depth', 450, 362, 'Constant depth step'), ('mesh_depth', 448, 510, 'Minimum width'), ('mesh_utility', 429, 245, 'Rotation angle'), ('mesh_utility', 429, 296, 'Start distance'), ('multisurf_cut', 247, 474, 'Flow parameters'),
    ('(pocketing|unified)_limits', 576, 303, 'w1='), ('.*roughing.*', 542, 224, 'Spacing'), ('.*roughing.*', 641, 609, 'Connect slices by shortest distance'), ('rotadv_stock', 267, 656, 'Ensure finish cut'), ('rotary_tac_axial', 479, 253, 'Lead/lag angle'),
    ('swarf_tac', 480, 214, 'Fanning feedrate'), ('swarfm_feed', 272, 296, 'User defined'), ('swarfm_(layers|regions)', 412, 177, 'Small move as value'), ('unified_passes', 411, 177, 'Small move as value'), ('swarfm_leads', 407, 352, 'Arc diameter / tool diameter %'), ('swarfm_leads', 980, 352, 'Arc diameter / tool diameter %'),
    ('unified_guide', 495, 206, 'Offset from curves'), ('unified_misc', 429, 269, 'Maximum step over'), ('unified_misc.*', 593, 524, 'Number'), ('unified_misc.*', 593, 549, 'Spacing'), ('unified_roughing_morph', 841, 413, 'Move'), ('unified_smoothing', 592, 285, 'Strength (% of contour length)'),
    ('unified_roughing_multi', 793, 413, 'Move'), ('unified_cut_surface', 425, 268, 'Pattern'),
    ('swarfm_gaps', 666, 181, 'as value'),
    ('.*_depth', 255, 102, 'First depth step'), ('.*_depth', 255, 136, 'Final depth step'), ('.*_linking.*', 354, 359, 'Height'), ('deburr_linking|pocketing_linking_fin', 378, 163, 'Height'), ('.*_adv.*', 589, 580, 'Lead-out radius in % of stepover'),
    ('.*roughing.*', 544, 196, 'Number'), ('.*roughing.*', 793, 469, 'Pocket area'), ('(curve|swarf)_roughing', 384, 422, 'Number'), ('(curve|swarf)_roughing', 386, 450, 'Spacing'), ('mesh_cut_cusp', 248, 647, 'Flip step over'), ('mesh_feed', 627, 279, 'Intermediate slices feed rate %'), ('unified_cut.*', 248, 531, 'Flip step over'),
    ('rotary_cut.*', 257, 420, 'Climb'), ('rotary_cut.*', 428, 450, 'Zigzag'), ('swarfm_linking.*', 612, 660, 'Feed distance'), ('unified_collision.*', 657, 343, 'Conical'), ('swarf_collision', 260, 114, 'Plane'), ('auto32_feed', 628, 279, 'Intermediate slices feed rate %'),
    ('swarfm_leads', 252, 242, 'Line'), ('swarfm_leads', 826, 241, 'Line'), ('swarfm_leads', 253, 326, 'Arc'), ('swarfm_leads', 826, 326, 'Arc'),
]
def label(cap, i):
    c = cap.split('/')[-1]
    for pat, x, y, l in _L:
        if abs(i['x'] - x) <= 3 and abs(i['y'] - y) <= 3 and re.fullmatch(pat, c): return l
# a value that could not be read: capture -> field -> value
VALUE = {'25/rotadv_cut_fin': {'mx-pk-mach': 'Finishing'}, '25/unified_roughing_morph': {}}
# controls "found" inside the pictures
DROP = {'25/unified_geo-adv': [(274, 257), (243, 228), (243, 230)], '25/unified_limits': [(576, 177), (576, 237), (768, 177), (768, 237)], '25/pocketing_limits': [(576, 177), (576, 237), (768, 177), (768, 237)], '25/unified_tilt': [(363, 260)], '25/mesh_feed': [(348, 280)], '25/curve_collision': [(424, 170)], '25/swarf_collision_all': [(943, 317), (878, 338), (973, 394), (1002, 339)], '25/unified_tac_rotated': [(975, 339)], '25/unified_tac_to-chain': [(1006, 286)], '25/unified_tac_fixed': [(527, 228)], '25/convert_roughing': [(911, 111), (907, 224)], '25/port_cut': [(818, 228)], '25/unified_stock': [(625, 141)], '25/mesh_cut': [(527, 481)]}
DD = {}
# a tooltip of the tree that hung over the page: (its right edge, top, bottom)
TIPS = {'auto32_axislinks': (300, 332, 358), 'mesh_holderav': (252, 204, 230), 'mesh_quality': (268, 172, 198), 'port_adv': [(276, 172, 199), (287, 172, 195)], 'unified_collision2': (262, 268, 294), 'unified_edges': (269, 204, 230), 'unified_geo-adv': (305, 220, 246), 'unified_guide': (259, 204, 230), 'unified_quality': (268, 172, 198), 'unified_tilt': [(246, 236, 262), (362, 236, 258)]}
WORDS = {'port_adv': [('port_adv', (276, 195, 293, 211), (276, 166))], 'unified_tilt': [('unified_tilt', (246, 287, 263, 303), (246, 255))],
         'unified_guide': [('unified_containment', (249, 523, 283, 536), (249, 205))],
         'unified_geo-adv': [('unified_cut', (263, 431, 270, 444), (245, 228)), ('port_adv', (313, 119, 338, 133), (252, 228)), ('unified_cut', (852, 519, 859, 531), (280, 228)), ('deburr_cut', (277, 197, 320, 210), (286, 228))]}
# letters and signs the detector took for option buttons: (capture pattern, x, y)
FALSE = [('unified_cut.*', 258, 555), ('.*_tac.*', 602, 107), ('unified_utility.*', 274, 117), ('.*collision.*', 294, 289), ('.*collision.*', 294, 184)]
def false_hit(cap, i):
    if cap.startswith('22/'): return any(r[2] is None and abs(i['x'] - r[0]) <= 5 and abs(i['y'] - r[1]) <= 5 for r in FID22.get(cap[3:], []))
    c = cap.split('/')[-1]
    return i['k'] in ('rb', 'cb') and any(abs(i['x'] - x) <= 3 and abs(i['y'] - y) <= 3 and re.fullmatch(p, c) for p, x, y in FALSE)
def retouch(src, cap):
    """The picture without the tooltip: the background goes back, and the frame lines that ran under it."""
    if cap not in TIPS: return src
    from PIL import Image
    im = Image.open(src).convert('RGB'); px = im.load(); T = TIPS[cap]
    for x1, t, b in T if isinstance(T, list) else [T]:
      for x in range(237, x1 + 1):
        up, dn = px[x, t - 3], px[x, b + 3]
        line = all(196 < v < 234 for v in (*up, *dn, *px[x, t - 9], *px[x, t - 16]))
        for y in range(t, b + 1): px[x, y] = up if line else (240, 240, 240)
    # words that were under it, put back from the same words on other pages: (page, box there, place here)
    for cap2, box, at in WORDS.get(cap, []): im.paste(Image.open(os.path.join(os.path.dirname(src), cap2 + '.jpg')).convert('RGB').crop(box), at)
    out = f'/tmp/retouch_{cap}.png'; im.save(out); return out

# 2022 captures cut at a height of their own (a picture that reaches lower than the last control)
BOTTOM22 = {}
# 2022: controls whose words were read wrong, or that need a field of their own (js/data/fields22.js): capture -> [(x, y, field, label)]
_assoc = lambda *p: [(x, y, 'v22-assoc', 'Associative') for x, y in p]
_type = [(264, 91, 'v22-type-tab', 'Pattern'), (264, 110, 'v22-type-tab', 'Application')]
_rest = lambda p: [(474, 181, p, 'One other operation'), (655, 260, p, 'Corner radius'), (474, 436, p, 'Ignore small cusps'), (474, 461, p, 'Mill small cusps'), (655, 480, p, 'Distance')]
FID22 = {
  'common_tool': [(875, 127, 'corner-radius', 'Corner radius'), (463, 411, 'select-library-tool', 'Select library tool...'), (701, 411, 'select-library-tool', 'Filter...')],
  'common_linking': [(706, 168, 'output-feed-move', 'Output feed move')] + _assoc((870, 239), (870, 324)),
  'common_arc-filter': [(568, 335, 'line-arc-filter', 'XZ (G18)'), (655, 335, 'line-arc-filter', 'YZ (G19)')],
  'common_home': [(x, y, 'ref-points', l) for x, y, l in ((618, 462, 'Absolute'), (825, 462, 'Absolute'), (826, 485, 'Incremental'), (619, 486, 'Incremental'))],
  'common_misc-values': [(478, 423, 'misc-values', 'Automatically set to post values when posting')],
  'common_planes': [(697, 198, 'planes', 'Tool plane'), (758, 297, 'origin', 'Origin'), (758, 335, 'origin', 'Origin'), (743, 374, 'origin', 'Origin'), (703, 435, 'work-offset', 'Manual')],
  'common_rotary-axis': [(606, 147, 'rotation-type', 'Rotary axis positioning'), (667, 422, 'rotary-axis', 'CCW')],
  'contour_type': [(970, 225, 'solid-model', 'Show...')], 'facing_type': [(970, 225, 'solid-model', 'Show...')],
  'dynamic_type': [(968, 182, 'chain-geometry', 'Machining')], 'area_type': [(968, 182, 'chain-geometry', 'Machining')],
  'contour_lead': [(849, 463, 'override-feed-speed', 'Override feed rate')], 'contour_multi': [(513, 340, 'override-feed-speed', 'Feed rate')], 'pocket_finishing': [(855, 132, 'override-feed-speed', 'Feed rate'), (895, 410, 'thin-wall', 'Max rough stepdown from Depth Cuts'), (810, 505, 'thin-wall', 'Climb')],
  'contour_tabs': [(510, 333, 'tabs', 'Use square point for tab position')],
  'drill_linking': _assoc((870, 239), (870, 324), (870, 461), (869, 530)), 'drill_safety-zone': [(550, 454, 'v22-shape', 'Define Shape')], 'drill_tip-comp': [(768, 215, 'v22-tipcomp', 'Breakthrough amount')],
  'dynamic_corner': [(494, 256, 'depth-cut-order', 'By corner'), (492, 437, 'ovr-feed', 'Feed rate')],
  'facing_cut_one-way': [(925, 139, 'along-overlap', 'Along overlap'), (1003, 293, 'facing-stepover', 'Angle')],
  'circle_cut': [(1015, 137, 'circle-diameter', 'Circle diameter')], 'helix_cut': [(1015, 137, 'circle-diameter', 'Circle diameter')],
  'area_cut': [(626, 251, 'corner-rounding', 'Maximum radius')],
  'area_transitions': [(481, 130, 'v22-entry-area', 'Profile ramp'), (481, 155, 'v22-entry-area', 'Entry helix'), (481, 285, 'v22-entry-feed', 'Plunge rate'), (481, 308, 'v22-entry-feed', 'Feed rate'), (677, 448, 'v22-entry-angle', 'Preferred profile length'), (595, 483, 'v22-skip', 'Skip pockets smaller than')],
  'arearough_cut': [(796, 287, 'keep-down-within', 'Distance')], 'horizontal_cut': [(796, 287, 'keep-down-within', 'Distance')], 'optirough_cut': [(835, 350, 'm3-keepdown', 'Distance')],
  'peel_cut': [(470, 417, 'v22-peel-entry', 'Entry')], 'pocket_roughing': [(1048, 241, 'remach-overlap-tol', 'Tolerance for remachining and constant overlap spiral')],
  'thread_lead': [(637, 111, 'thread-lead', 'Entry / exit arc clearance'), (637, 170, 'thread-lead', 'Entry / exit arc angle')],
  'hst_stock': _rest('rest-material'), 'hst3d_stock': _rest('m3-rest'), 'hst_entry': [(704, 280, 'entry-pitch', 'Entry pitch')],
  'hst3d_entry': [(474, 116, 'm3-entry', 'Entry method')], 'hst3d_finish-linking': [(885, 137, 'v22-separate', 'Separate lead in and out'), (885, 346, 'v22-separate', 'Separate lead in and out')],
  'hst3d_linking': [(602, 163, 'v22-arcfit', 'Arc fit radius')] + [(602, y, 'v22-linking3d', l) for y, l in ((345, 'Linear entry/exit (incremental)'), (375, 'Extension'), (405, 'Horizontal arc entry'), (436, 'Horizontal arc exit'), (465, 'Ramp angle'), (494, 'Vertical arc entry'), (524, 'Vertical arc exit'))],
  'optirough_control': [(477, 159, 'v22-silhouette', 'Include silhouette boundary')], 'scallop_cut': [(475, 192, 'v22-expand', 'Expand inside to outside')], 'eqscallop_cut': [(475, 233, 'v22-expand', 'Expand inside to outside')],
  'curve_type': _type, 'mx_type_app': _type,
  'parallel_cut': [(255, y, 'v22-parallel', l) for y, l in ((99, 'Curves'), (122, 'Surfaces'), (146, 'Angle'))] + [(436, 178, 'v22-mach-angle', 'Machining angle in XY'), (436, 203, 'v22-mach-angle', 'Machining angle in Z')],
  'morph_cut': [(255, 99, 'v22-morph', 'Curves'), (254, 122, 'v22-morph', 'Surfaces'), (680, 191, 'v22-morph', 'Pattern to Geometry')],
  'project-curve_cut': [(448, 149, 'v22-project', 'Projection'), (474, 185, 'v22-project', 'Max. projection distance')],
  'mx_collision': [(1062, 195, 'v22-col-tol', 'Tolerance'), (1062, 282, 'v22-col-tol', 'Tolerance'), (251, 547, 'v22-infinity', 'Extends tool to infinity')],
  'multisurf_cut': [(249, 481, 'v22-flow-btn', 'Flow parameters')], 'rotary_tac': [(480, 465, 'v22-vector', 'Tool vector length')],
}
DROP.update({'22/common_coolant': [(850, 277), (760, 355), (850, 381)], '22/pocket_finishing': [(898, 420)], '22/hst3d_stock': [(555, 545)]})
_more = {   # a 5th value moves the label: its box, or 0 for none. No field = nothing there.
  'contour_cut_2d': [(489, 259, None, ''), (573, 254, 'roll-corners', 'Roll cutter around corners', [493, 252, 70, 22]), (816, 358, 'type-of-page', '3D', 0), (757, 512, None, '')],
  'contour_cut_2d-chamfer': [(489, 259, None, ''), (988, 261, 'chamfer-offsets', 'Top offset', [1001, 242, 52, 11]), (990, 324, 'chamfer-offsets', 'Bottom offset', [1006, 305, 61, 9]), (757, 512, None, '')],
  'model-chamfer_cut': [(754, 513, None, ''), (573, 254, 'roll-corners', 'Roll cutter around corners', [493, 252, 70, 22])],
  'contour_multi': [(688, 210, 'finish-passes-count', 'Number'), (513, 368, 'ovr-feed', 'Spindle speed')], 'pocket_finishing': [(855, 160, 'ovr-feed', 'Spindle speed'), (868, 505, 'thin-wall', 'Conventional')],
  'dynamic_corner': [(492, 496, 'ovr-feed', 'Spindle speed')],
  'contour_lead': [(854, 146, None, ''), (859, 165, 'lead-line', 'Line', [860, 151, 19, 9]), (562, 524, 'adjust-start-end', 'Length'), (944, 524, 'adjust-start-end', 'Length')],
  'common_arc-filter': [(820, 384, 'smoothing-settings', 'Shift points randomly along toolpath', [836, 386, 140, 11]), (643, 516, None, ''), (556, 231, 'cut-tolerance', 'Cut tolerance')],
  'common_linking': [(706, 168, None, ''), (660, 168, 'output-feed-move', 'Output feed move', [677, 169, 90, 11])],
  'common_planes': [(692, 164, None, '')] + [(x, y, 'origin', 'Origin') for x in (533, 758, 983) for y in (298, 335)] + [(x, 374, 'origin', 'Origin: pick it, or take it from the list') for x in (518, 743, 968)],
  'arearough_cut': [(796, 287, 'm3-keepdown', 'Distance'), (796, 317, 'm3-keepdown', '% of tool diameter')], 'horizontal_cut': [(796, 287, 'm3-keepdown', 'Distance'), (796, 317, 'm3-keepdown', '% of tool diameter')],
  'blade_cut': [(405, 445, 'mx-bl-maxd', 'Distance')],
  'dyncontour_type': [(1031, y, 'mach-region', l) for y, l in ((363, 'Clear the avoidance regions'), (515, 'Clear the containment regions'))] + [(1031, 567, 'dyn-regions', 'Clear the entry chain')],
  'hst3d_linking': [(917, 399, 'm3-fitting', 'Max trimming distance')],
  'hst3d_finish-linking': [(895, 176, 'm3-leads', 'Type', [811, 180, 28, 11]), (895, 205, 'm3-leads', 'Distance'), (895, 233, 'm3-leads', 'Angle'), (895, 386, 'm3-secondary', 'Type'), (805, 445, None, ''), (895, 471, 'm3-secondary', 'Radius'), (885, 326, 'm3-secondary', 'Same lead in and out', [902, 328, 100, 11]), (884, 117, 'm3-leads', 'Same lead in and out', [902, 120, 100, 11]), (639, 446, 'm3-transition', 'Type')],
  'hst3d_stock': [(655, 260, 'm3-rough-tool', 'Corner radius')],
  'rotary_tac': [(480, 219, 'mx-ro-damp', 'Axis dampening length', [320, 225, 107, 10]), (364, 225, None, '')],
  'parallel_cut': [(436, 178, None, ''), (593, 201, 'v22-mach-angle', 'Machining angle in Z'), (364, 308, None, ''), (467, 380, 'mx-u-area', 'Type')], 'morph_cut': [(364, 308, None, ''), (467, 380, 'mx-u-area', 'Type')], 'along-curve_cut': [(467, 380, 'mx-u-area', 'Type')],
  'project-curve_cut': [(620, 119, 'v22-project', 'Type')], 'mx_collision': [(530, y, 'mx-col-strategy', 'Strategy') for y in (139, 226)],
  'facing_cut_one-way': [(537, 206, None, '')], 'swarf_cut': [(1066, 274, None, '')], 'common_coolant': [(850, 355, None, '')], 'advanced-drill_cut': [(534, 98, None, '')],
}
for _c, _y in (('parallel_cut', 490), ('morph_cut', 490), ('along-curve_cut', 490), ('project-curve_cut', 490), ('auto32_cut', 490), ('mesh_cut', 490)): _more.setdefault(_c, []).append((819, _y, 'mx-damp', 'Damp', [835, 492, 30, 11]))
_more['peel_type'] = _more['dyncontour_type']
for _k, _v in _more.items(): FID22[_k] = _v + FID22.get(_k, [])
# by words, on every 2022 page: (capture, label, field)
RULE22 = [(r'area_cut|dynamic_cut|dyncontour_cut', r'tool diameter|% of', 'keep-down-within', '% of tool diameter'), (r'optirough_cut', r'tool diameter$', 'm3-keepdown', '% of tool diameter'),
  (r'project-curve_cut', r'projection dir', 'v22-project', 'Projection dir.'), (r'project-curve_cut', r'cutting side|tip comp', 'v22-cutside', 'Cutting side'), (r'drill_tip-comp', r'tool diameter', 'v22-tipcomp', 'Tool diameter')]
def rule22(cap, lab):
    return next(((f, l) for c, r, f, l in RULE22 if cap.startswith('22/') and re.fullmatch(c, cap[3:]) and re.search(r, lab, re.I)), None)
# rows the detector missed: drawn by hand
_t = lambda x, y, w, s: {'k': 't', 'x': x, 'y': y, 'w': w, 'h': 11, 'text': s}
PATCH['22/common_linking'] = [{'k': 'cb', 'x': 660, 'y': 168, 'w': 13, 'h': 13}, _t(677, 169, 90, 'Output feed move')]
PATCH['22/along-curve_cut'] = [{'k': 'ib', 'x': 446, 'y': 111, 'w': 18, 'h': 18}]
FID22['along-curve_cut'].append((446, 111, 'v22-along', 'Lead', [252, 124, 22, 10]))
PATCH['22/common_axis-combination'] = [{'k': 'ib', 'x': 587, 'y': 104, 'w': 80, 'h': 20}]
FID22['common_axis-combination'] = [(587, 104, 'axis-combination', 'Axis combination', 0)]
BOTTOM22.update({'common_linking': 800, 'common_canned-text': 800, 'common_rotary-axis': 640, 'drill_tool-axis': 640, 'pocket_finishing': 600, 'thread_cut': 610, 'hst3d_steep': 620})
FID25 = {'convert_tac': [(245, 561, 'mx-common-dir', 'Common direction', [261, 563, 84, 9]), (245, 257, 'mx-tilt-to', 'To', [263, 259, 12, 10])]}
for _c in ('convert_roughing', 'unified_roughing_multi', 'unified_roughing_morph', 'pocketing_roughing_fin', 'unified_roughing', 'unified_roughing_all'): FID25[_c] = [(542, 443, None, ''), (795, 442, 'mx-morph-step', 'Stepover value', [674, 446, 76, 11])]
for _c in ('swarfm_linking_cylinder', 'swarfm_linking_sphere'): FID25[_c] = [(354, 359, 'mx-ca-radius', 'Radius', [248, 364, 32, 9])]
FID25['unified_misc'] = [(678, 415, 'mx-misc-angstep', 'Maximum angle step for rotations axis', [694, 417, 170, 11]), (593, 420, 'mx-bar-trim-p', 'by % of cut length', 0)]
def fid22(cap, i):
    return next((r for r in (FID22 if cap.startswith('22/') else FID25).get(cap[3:], []) if abs(i['x'] - r[0]) <= 5 and abs(i['y'] - r[1]) <= 5), None)
