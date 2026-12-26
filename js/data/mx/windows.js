// The Multiaxis Toolpath windows of Mastercam 2025, page by page, from our own captures.
//   WINDOWS[id] = { short, title, tree: [[label, page key, depth, views]] }
//   views: [[view name, capture], …] — the first is how the page opens, the others the same page with another choice.
// scripts/live/build_shots.py reads this file: it cuts the captures and finds every control (js/data/live/shots.js).
const S = (l, k, d, ...v) => [l, k, d, v];
const C = (l, k, d) => S(l, `common/${k}`, d); // the pages every window has: the live ones of js/data/live/contour.js
const extra = [C('Planes', 'planes', 1), C('Coolant', 'coolant', 1), C('Canned Text', 'canned-text', 1), C('Misc. Values', 'misc-values', 1), C('Axis Combination', 'axis-combination', 1)];
const tail = [['Additional Settings', null, 0, []], ...extra];
const tool = [C('Tool', 'tool', 0), C('Holder', 'holder', 0)];
const type = (op) => S('Toolpath Type', `mx/${op}/type`, 0, ['', `${op}_type`]);
const gap = ['', null, 0, []];
const stock = S('Stock', 'mx/stock', 0, ['As it opens', 'unified_stock'], ['Everything on', 'unified_stock_all']);
const cstock = S('Stock', 'mx/classic/stock', 0, ['', 'curve_stock']);
const leads = S('Default Lead-in/out', 'mx/leads', 1, ['', 'swarfm_leads']);
const link = (l, k, cap) => S(l, `mx/${k}`, 1, ['', cap]);
const linking = S('Linking', 'mx/linking', 0, ['Automatic', 'swarfm_linking'], ['Plane', 'swarfm_linking_plane'], ['Cylinder', 'swarfm_linking_cylinder'], ['Sphere', 'swarfm_linking_sphere']);
const classicLink = [S('Linking', 'mx/classic/linking', 0, ['', 'curve_linking'])];
const homeSafe = [C('Home/Ref. Points', 'home', 1), S('Safety Zone', 'mx/safety-zone', 1, ['', 'curve_safety'])];
const limits = S('Limits', 'mx/classic/limits', 1, ['', 'curve_limits']);
const filter = S('Filter', 'mx/classic/filter', 0, ['', 'curve_filter']);
const pages = (short, title, tree) => ({ short, title: `Multiaxis Toolpath - ${title}`, tree });
const uCol = [
  S('1 - Advanced Options', 'mx/unified/adv-retract', 1, ['', 'unified_adv-retract']), S('2 - Advanced Options', 'mx/unified/adv-tilt', 1, ['', 'unified_adv-tilt']),
  S('Additional Collision Control Strategies', 'mx/unified/collision-more', 1, ['', 'unified_collision2']), S('Remaining Collisions', 'mx/unified/remaining', 1, ['', 'unified_remaining'])];

export const WINDOWS = {
  'mx-curve': pages('curve', 'Curve', [type('curve'), ...tool, gap, cstock,
    S('Cut Pattern', 'mx/curve/cut', 0, ['', 'curve_cut']),
    S('Tool Axis Control', 'mx/curve/tac', 0, ['Lines', 'curve_tac'], ['Surface', 'curve_tac_surface'], ['Plane', 'curve_tac_plane'], ['From point', 'curve_tac_from-point'], ['To point', 'curve_tac_to-point'], ['Chain', 'curve_tac_chain']), limits,
    S('Collision Control', 'mx/curve/collision', 0, ['', 'curve_collision']), ...classicLink, S('Entry/Exit', 'mx/classic/entry', 1, ['', 'curve_entry']), ...homeSafe,
    S('Roughing', 'mx/curve/roughing', 0, ['', 'curve_roughing']), filter, gap, ...tail]),
  'mx-swarf-milling': pages('swarfm', 'Swarf Milling', [type('swarfm'), ...tool, gap,
    S('Cut Pattern', 'mx/swarfm/cut', 0, ['As it opens', 'swarfm_cut'], ['Everything on', 'swarfm_cut_all']),
    S('Tool Axis Control', 'mx/swarfm/tac', 0, ['5 axis', 'swarfm_tac'], ['4 axis', 'swarfm_tac_4axis']),
    S('Gouge Check', 'mx/swarfm/gouge', 0, ['As it opens', 'swarfm_gouge'], ['Everything on', 'swarfm_gouge_all']), linking, leads,
    link('Gaps Along Cut', 'gaps', 'swarfm_gaps'), link('Links Between Layer', 'layers', 'swarfm_layers'), link('Links Between Regions', 'regions', 'swarfm_regions'), link('Links Between Slices', 'slices', 'swarfm_slices'),
    S('Feed Rate Control', 'mx/swarfm/feed', 0, ['', 'swarfm_feed']), S('Multi Cuts', 'mx/swarfm/multi', 0, ['As it opens', 'swarfm_multi'], ['Damping on', 'swarfm_multi_all']),
    S('Corners', 'mx/swarfm/corners', 0, ['As it opens', 'swarfm_corners'], ['Relief groove and loop', 'swarfm_corners_all']), S('Utility', 'mx/swarfm/utility', 0, ['', 'swarfm_utility']), S('Misc', 'mx/swarfm/misc', 0, ['', 'swarfm_misc']), gap, ...tail]),
  'mx-unified': pages('unified', 'Unified', [type('unified'), ...tool, gap, stock,
    S('Cut Pattern', 'mx/unified/cut', 0, ['Empty', 'unified_cut'], ['Automatic row', 'unified_cut_auto'], ['Curve row', 'unified_cut_curve'], ['Surface row', 'unified_cut_surface'], ['Plane row', 'unified_cut_plane'], ['Everything on', 'unified_cut_all']),
    S('Advanced Options For Surface Quality', 'mx/unified/quality', 1, ['', 'unified_quality']), S('Angle Range', 'mx/unified/angle', 1, ['', 'unified_angle']), S('Containment', 'mx/unified/containment', 1, ['', 'unified_containment']),
    S('Extend / Trim', 'mx/unified/extend', 1, ['', 'unified_extend']), S('Guide Curve - Advanced Parameters', 'mx/unified/guide', 1, ['', 'unified_guide']), S('Machining Geometries - Advanced Parameters', 'mx/unified/geometry', 1, ['', 'unified_geo-adv']),
    S('Margins', 'mx/unified/margins', 1, ['', 'unified_margins']), S('Parameters For Surface Edge Handling', 'mx/unified/edges', 1, ['', 'unified_edges']), S('Round Corners', 'mx/unified/round', 1, ['', 'unified_round']), S('Start Point Parameters', 'mx/unified/start', 1, ['', 'unified_start']),
    S('Tool Axis Control', 'mx/unified/tac', 0, ['Surface with tilt', 'unified_tac_surface-tilt'], ['Surface', 'unified_tac_surface'], ['Angle towards tilt axis', 'unified_tac_towards'], ['Fixed angle to axis', 'unified_tac_fixed'], ['Rotated around axis', 'unified_tac_rotated'], ['From point', 'unified_tac_from-point'], ['From Chain', 'unified_tac_from-chain'],
      ['Lines', 'unified_tac_lines'], ['To Chain', 'unified_tac_to-chain'], ['To Point', 'unified_tac_to-point'], ['Normal to impeller floor', 'unified_tac_impeller'], ['Tilt relative to reference surface', 'unified_tac_ref-surface'], ['3 Axis', 'unified_tac_3axis'], ['4 Axis', 'unified_tac_4axis']),
    S('4th Axis', 'mx/unified/fourth', 1, ['', 'mw_4thaxis']), S('Additional Lead Angle', 'mx/unified/impeller', 1, ['', 'unified_impeller-lead']), S('Advanced Options For Tilting Relative To Cutting Direction', 'mx/unified/tilt', 1, ['', 'unified_tilt']),
    S('Limits', 'mx/unified/limits', 1, ['', 'unified_limits']), S('Tool Axis Smoothing', 'mx/unified/smoothing', 1, ['', 'unified_smoothing']),
    S('Collision Control', 'mx/collision', 0, ['As it opens', 'unified_collision'], ['Both rows on', 'unified_collision_all'], ['Conical clearance', 'unified_collision_conical']), ...uCol,
    linking, S('Default Lead-in/out', 'mx/unified/leads', 1, ['', 'unified_leads']), link('Gaps Along Cut', 'gaps', 'unified_gaps'), link('Links Between Passes', 'passes', 'unified_passes'), link('Links Between Slices', 'slices', 'unified_slices'),
    S('Feed Rate Control', 'mx/feed', 0, ['As it opens', 'unified_feed'], ['Everything on', 'unified_feed_all']),
    S('Roughing', 'mx/roughing', 0, ['Depth cuts', 'unified_roughing_all'], ['Multi passes', 'unified_roughing_multi'], ['Morph pocket', 'unified_roughing_morph'], ['All off', 'unified_roughing']),
    S('Utility', 'mx/utility', 0, ['As it opens', 'unified_utility'], ['Everything on', 'unified_utility_all']), S('Misc', 'mx/misc', 0, ['As it opens', 'unified_misc'], ['Everything on', 'unified_misc_all']), gap, ...tail]),
  'mx-deburr': pages('deburr', 'Deburr', [type('deburr'), ...tool, gap,
    S('Cut Pattern', 'mx/deburr/cut', 0, ['Auto detect', 'deburr_cut'], ['User defined', 'deburr_cut_user']), S('Advanced Edge Options', 'mx/deburr/edges', 1, ['', 'deburr_edges']),
    S('Tool Axis Control', 'mx/deburr/tac', 0, ['3 axis', 'deburr_tac'], ['4+1 axis (autotilt)', 'deburr_tac_4p1'], ['4 axis (rotary)', 'deburr_tac_4'], ['5 axis (simultaneous)', 'deburr_tac_5'], ['3+2 axis', 'deburr_tac_32']),
    S('Linking', 'mx/deburr/linking', 0, ['', 'deburr_linking']), S('Feed Rate Control', 'mx/deburr/feed', 0, ['', 'deburr_feed']), S('Misc', 'mx/deburr/misc', 0, ['', 'deburr_misc']), gap, ...tail]),
  'mx-pocketing': pages('pocketing', 'Pocketing', [type('pocketing'), ...tool, gap, S('Stock', 'mx/stock', 0, ['', 'pocketing_stock']),
    S('Cut Pattern', 'mx/pocketing/cut', 0, ['Roughing, Dynamic', 'pocketing_cut'], ['Roughing, Offset', 'pocketing_cut_offset'], ['Floor finishing', 'pocketing_cut_floor'], ['Wall finishing', 'pocketing_cut_wall']),
    S('Depth Step', 'mx/depth-step', 1, ['As it opens', 'pocketing_depth'], ['Everything on', 'pocketing_depth_all']),
    S('Tool Axis Control', 'mx/pocketing/tac', 0, ['Roughing, 5 axis', 'pocketing_tac'], ['Roughing, 4 axis', 'pocketing_tac_4'], ['Finishing, Automatic', 'pocketing_tac_fin'], ['Finishing, User defined', 'pocketing_tac_fin_user']), S('Limits', 'mx/unified/limits', 1, ['', 'pocketing_limits']),
    S('Collision Control', 'mx/holder-check', 0, ['', 'pocketing_collision']), S('Linking', 'mx/pocketing/linking', 0, ['Roughing', 'pocketing_linking'], ['Finishing', 'pocketing_linking_fin']),
    link('Area Links', 'area-links', 'pocketing_area'), link('Links Between Regions', 'region-links', 'pocketing_regions'), link('Links Between Slices', 'slice-links', 'pocketing_slices'),
    S('Feed Rate Control', 'mx/rough-feed', 0, ['', 'pocketing_feed']),
    S('Roughing', 'mx/ramps', 0, ['Dynamic', 'pocketing_roughing'], ['Offset', 'pocketing_roughing_offset'], ['Finishing', 'pocketing_roughing_fin']), S('Advanced', 'mx/rough-adv', 1, ['Dynamic', 'pocketing_adv'], ['Offset', 'pocketing_adv_offset']),
    S('Misc', 'mx/pocketing/misc', 0, ['', 'pocketing_misc']), gap, ...tail]),
  'mx-rotary-advanced': pages('rotadv', 'Rotary Advanced', [type('rotadv'), ...tool, gap, S('Stock', 'mx/stock', 0, ['', 'rotadv_stock']),
    S('Cut Pattern', 'mx/rotadv/cut', 0, ['Roughing', 'rotadv_cut'], ['Roughing, everything on', 'rotadv_cut_all'], ['User defined radial slices', 'rotadv_cut_user'], ['Finishing', 'rotadv_cut_fin']), S('Depth Step', 'mx/depth-step', 1, ['', 'rotadv_depth']),
    S('Part Definition', 'mx/rotadv/part', 0, ['', 'rotadv_part']), S('Linking', 'mx/rotadv/linking', 0, ['Roughing', 'rotadv_linking'], ['Finishing', 'rotadv_linking_fin']),
    S('Feed Rate Control', 'mx/rotadv/feed', 0, ['', 'rotadv_feed']), S('Clearance', 'mx/rotadv/clearance', 0, ['', 'rotadv_clearance']), S('Misc', 'mx/rotadv/misc', 0, ['', 'rotadv_misc']), gap, ...tail]),
  'mx-flow': pages('flow', 'Flow', [type('flow'), ...tool, gap, cstock,
    S('Cut Pattern', 'mx/flow/cut', 0, ['As it opens', 'flow_cut'], ['Rib cut on', 'flow_cut_rib']),
    S('Tool Axis Control', 'mx/flow/tac', 0, ['Pattern surface', 'flow_tac_pattern'], ['Lines', 'flow_tac'], ['Plane', 'flow_tac_plane'], ['From point', 'flow_tac_from'], ['To point', 'flow_tac_to'], ['Chain', 'flow_tac_chain'], ['Boundary', 'flow_tac_boundary']), limits,
    S('Collision Control', 'mx/flow/collision', 0, ['', 'flow_collision']), ...classicLink, S('Entry/Exit', 'mx/classic/entry', 1, ['As it opens', 'flow_entry'], ['Everything on', 'flow_entry_all']), ...homeSafe,
    S('Roughing', 'mx/classic/roughing', 0, ['', 'flow_roughing']), filter, gap, ...tail]),
  'mx-mesh': pages('mesh', 'Triangular Mesh', [type('mesh'), ...tool, gap, stock,
    S('Cut Pattern', 'mx/mesh/cut', 0, ['Rough', 'mesh_cut'], ['Rough, Dynamic', 'mesh_cut_roughdyn'], ['Rough, Parallel', 'mesh_cut_roughpar'], ['Parallel cuts', 'mesh_cut_parallel'], ['Project curves', 'mesh_cut_project'], ['Constant Z', 'mesh_cut_constz'], ['Constant cusp', 'mesh_cut_cusp'], ['Flatlands', 'mesh_cut_flat'], ['Pencil', 'mesh_cut_pencil'], ['Geodesic', 'mesh_cut_geodesic'], ['Projection', 'mesh_cut_projection'], ['Rotary', 'mesh_cut_rotary'], ['Trochoidal', 'mesh_cut_trochoidal']),
    S('Advanced Options For Surface Quality', 'mx/mesh/quality', 1, ['', 'mesh_quality']), S('Depth Step', 'mx/mesh/depth', 1, ['', 'mesh_depth']), S('Dynamic Holder Collision Avoidance', 'mx/mesh/holder-check', 1, ['', 'mesh_holderav']), S('Heights', 'mx/mesh/heights', 1, ['', 'mesh_heights']), S('Machining Direction', 'mx/mesh/direction', 1, ['', 'mesh_direction']),
    S('Tool Axis Control', 'mx/mesh/tac', 0, ['', 'mesh_tac']), S('Collision Control', 'mx/mesh/collision', 0, ['', 'mesh_collision']), S('Linking', 'mx/mesh/linking', 0, ['', 'mesh_linking']),
    link('Area Links', 'area-links', 'mesh_area'), link('Links Between Regions', 'region-links', 'pocketing_regions'), link('Links Between Slices', 'slice-links', 'pocketing_slices'),
    S('Feed Rate Control', 'mx/rough-feed', 0, ['', 'mesh_feed']), S('Roughing', 'mx/ramps', 0, ['', 'mesh_roughing']), S('Advanced', 'mx/rough-adv', 1, ['', 'mesh_adv']), S('Utility', 'mx/mesh/utility', 0, ['', 'mesh_utility']), S('Misc', 'mx/mesh/misc', 0, ['', 'mesh_misc']), gap, ...tail]),
  'mx-auto32': pages('auto32', '3+2 Automatic Roughing', [type('auto32'), S('Model Geometry', 'mx/auto32/geometry', 0, ['', 'auto32_geometry']), ...tool, gap, S('Stock', 'mx/stock', 0, ['', 'auto32_stock']),
    S('Cut Pattern', 'mx/auto32/cut', 0, ['', 'auto32_cut']), S('Advanced Options For Surface Quality', 'mx/mesh/quality', 1, ['', 'mesh_quality']), S('Depth Step', 'mx/mesh/depth', 1, ['', 'mesh_depth']), S('Heights', 'mx/mesh/heights', 1, ['', 'mesh_heights']),
    S('Tool Axis Control', 'mx/auto32/tac', 0, ['Automatic', 'auto32_tac'], ['Semi-Automatic', 'auto32_tac_semi'], ['Manual', 'auto32_tac_manual']), S('Collision Control', 'mx/holder-check', 0, ['', 'auto32_collision']), S('Linking', 'mx/auto32/linking', 0, ['', 'auto32_linking']),
    link('Area Links', 'area-links', 'pocketing_area'), link('Links Between Regions', 'region-links', 'pocketing_regions'), link('Links Between Slices', 'slice-links', 'pocketing_slices'), S('Links Between Tool Axis Orientation Changes', 'mx/auto32/axis-links', 1, ['', 'auto32_axislinks']),
    S('Feed Rate Control', 'mx/rough-feed', 0, ['', 'auto32_feed']), S('Roughing', 'mx/ramps', 0, ['', 'auto32_roughing']), S('Advanced', 'mx/rough-adv', 1, ['', 'auto32_adv']), S('Utility', 'mx/utility', 0, ['', 'auto32_utility']), S('Misc', 'mx/auto32/misc', 0, ['', 'auto32_misc']), gap, ...tail]),
  'mx-swarf': pages('swarf', 'Swarf', [type('swarf'), ...tool, gap, cstock,
    S('Cut Pattern', 'mx/swarf/cut', 0, ['Surface', 'swarf_cut'], ['Chain', 'swarf_cut_chain']), S('Tool Axis Control', 'mx/swarf/tac', 0, ['As it opens', 'swarf_tac'], ['Fanning on', 'swarf_tac_fan']), limits,
    S('Collision Control', 'mx/swarf/collision', 0, ['Lower Rail', 'swarf_collision'], ['Everything on', 'swarf_collision_all']), ...classicLink, S('Entry/Exit', 'mx/classic/entry', 1, ['', 'swarf_entry']), ...homeSafe,
    S('Roughing', 'mx/curve/roughing', 0, ['As it opens', 'swarf_roughing'], ['Everything on', 'swarf_roughing_all']), filter, gap, ...tail]),
  'mx-rotary': pages('rotary', 'Rotary', [type('rotary'), ...tool, gap,
    S('Cut Pattern', 'mx/rotary/cut', 0, ['Rotary cut', 'rotary_cut'], ['Axial cut', 'rotary_cut_axial']), S('Tool Axis Control', 'mx/rotary/tac', 0, ['Rotary cut', 'rotary_tac'], ['Axial cut', 'rotary_tac_axial']),
    S('Collision Control', 'mx/rotary/collision', 0, ['', 'rotary_collision']), ...classicLink, ...homeSafe, S('Roughing', 'mx/rotary/roughing', 0, ['', 'rotary_roughing']), filter, gap, ...tail]),
  'mx-multisurface': pages('multisurf', 'Multisurface', [type('multisurf'), ...tool, gap, cstock,
    S('Cut Pattern', 'mx/multisurf/cut', 0, ['Surfaces', 'multisurf_cut'], ['Cylinder', 'multisurf_cut_cyl']), S('Tool Axis Control', 'mx/multisurf/tac', 0, ['', 'multisurf_tac']), limits,
    S('Collision Control', 'mx/multisurf/collision', 0, ['', 'multisurf_collision']), ...classicLink, S('Entry/Exit', 'mx/classic/entry', 1, ['', 'flow_entry']), ...homeSafe, S('Roughing', 'mx/classic/roughing', 0, ['', 'multisurf_roughing']), filter, gap, ...tail]),
  'mx-blade': pages('blade', 'Blade Expert', [type('blade'), ...tool, gap, stock,
    S('Cut Pattern', 'mx/blade/cut', 0, ['Roughing', 'blade_cut'], ['Blade finishing', 'blade_cut_blade'], ['Hub finishing', 'blade_cut_hub'], ['Fillet finishing', 'blade_cut_fillet']), S('Part Definition', 'mx/blade/part', 0, ['', 'blade_part']),
    S('Tool Axis Control', 'mx/blade/tac', 0, ['', 'blade_tac']), S('Linking', 'mx/blade/linking', 0, ['As it opens', 'blade_linking'], ['Everything on', 'blade_linking_all']), S('Feed Rate Control', 'mx/blade/feed', 0, ['', 'blade_feed']), S('Edges', 'mx/blade/edges', 0, ['', 'blade_edges']), S('Misc', 'mx/blade/misc', 0, ['', 'blade_misc']), gap, ...tail]),
  'mx-port-expert': pages('port', 'Port Expert', [type('port'), ...tool, gap, stock,
    S('Cut Pattern', 'mx/port/cut', 0, ['Finishing around', 'port_cut'], ['Finishing along', 'port_cut_around'], ['Roughing', 'port_cut_rough']), S('Advanced Options For Port Machining Area', 'mx/port/advanced', 1, ['', 'port_adv']), S('Tool Axis Control', 'mx/port/tac', 0, ['', 'port_tac']),
    S('Collision Control', 'mx/port/collision', 0, ['', 'port_collision']), S('Linking', 'mx/port/linking', 0, ['', 'port_linking']), S('Utility', 'mx/port/utility', 0, ['', 'port_utility']), gap, ...tail]),
  'mx-port': pages('portc', 'Port', [type('portc'), ...tool, gap, cstock,
    S('Cut Pattern', 'mx/portc/cut', 0, ['', 'portc_cut']), S('Tool Axis Control', 'mx/portc/tac', 0, ['', 'portc_tac']), limits, S('Collision Control', 'mx/portc/collision', 0, ['', 'portc_collision']), ...classicLink, S('Entry/Exit', 'mx/classic/entry', 1, ['', 'flow_entry']), ...homeSafe,
    S('Roughing', 'mx/classic/roughing', 0, ['', 'portc_roughing']), filter, gap, ...tail]),
  'mx-convert': pages('convert', 'Convert to 5 axis', [type('convert'), ...tool, gap,
    S('Toolpath To 5-axis', 'mx/convert/input', 0, ['', 'convert_input']), S('Tool Axis Control', 'mx/convert/tac', 0, ['', 'convert_tac']), S('Collision Control', 'mx/convert/collision', 0, ['', 'convert_collision']),
    S('Linking', 'mx/convert/linking', 0, ['', 'convert_linking']), S('Feed Rate Control', 'mx/feed', 0, ['', 'convert_feed']), S('Roughing', 'mx/roughing', 0, ['', 'convert_roughing']), S('Utility', 'mx/utility', 0, ['', 'unified_utility']), S('Misc', 'mx/misc', 0, ['', 'unified_misc']), gap, ...tail]),
};
