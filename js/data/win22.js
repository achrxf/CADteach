// The same windows in Mastercam 2022, page tree by page tree, from our own captures (img/mc2022).
//   WIN22[op id] = { title, px, bar, tree: [[label, page key, depth, views]] }   views as in js/data/mx/windows.js
// A page with no views was not captured in 2022: js/views/shotwin.js shows the 2025 picture there and says so.
// px = where the page starts (the page tree is wider on 2D and 3D windows), bar = which toolbar picture.
import { WINDOWS } from './mx/windows.js';
const S = (l, k, d, ...v) => [l, k, d, v.map((x) => (Array.isArray(x) ? x : ['', x]))];
const gap = ['', null, 0, []];
const C = (l, k, d = 0) => S(l, `common/${k}`, d, `common_${k}`);
const end = ({ canned = true, fillet } = {}) => [gap, C('Arc Filter / Tolerance', 'arc-filter'), ...(fillet ? [S('Toolpath Fillet', 'hst3d/fillet', 1)] : []), C('Planes', 'planes'),
  ...(canned ? [C('Coolant', 'coolant'), C('Canned Text', 'canned-text')] : []), C('Misc Values', 'misc-values'), C('Axis Control', 'rotary-axis'), C('Axis Combination', 'axis-combination', 1), C('Rotary Axis Control', 'rotary-axis', 1)];
const home = C('Home / Ref. Points', 'home', 1);
const link = C('Linking Parameters', 'linking');
const thru = S('Break Through', 'common/break', 1, 'contour_break');
const top = (type, cap) => [S('Toolpath Type', type, 0, ...(cap ? [cap] : [])), C('Tool', 'tool'), C('Holder', 'holder'), gap];
const W = (title, bar, tree) => ({ title, bar, px: 450, tree });
const two = (n, tree) => W(`2D Toolpaths - ${n}`, '2d', tree);
const hst = (n, tree) => W(`2D High Speed Toolpath - ${n}`, 'hst', tree);
const stock = S('Stock', 'hst/stock', 0, 'hst_stock');

// holes: the tree every hole toolpath shares, with Tip Comp on a page of its own for Drill
const holes = (n, type, cap, cut, { tip, canned } = {}) => two(n, [...top(type, cap), S('Stock', 'drill/stock', 0), ...cut,
  S('Tool Axis Control', 'drill/tool-axis', 0, 'drill_tool-axis'), S('Limits', 'drill/limits', 1), S('Hole Segments', 'drill/hole-segments', 0),
  S('Linking Parameters', 'drill/linking', 0, 'drill_linking'), ...(tip ? [S('Tip Comp', 'drill/tip-comp', 1, 'drill_tip-comp')] : []), home, S('Safety Zone', 'drill/safety-zone', 1, 'drill_safety-zone'), ...end({ canned })]);

// 3D High Speed: roughers and finishers have different linking pages
const h3 = (n, short, type, { finish = true, trochoidal = false, control = 'raster/control' } = {}) => W(`3D High Speed Toolpaths - ${n}`, '3d', [
  S('Toolpath Type', `${short}/type`, 0, ...(type ? [`${short}_type`] : [])), S('Model Geometry', 'hst3d/model', 0, 'hst3d_model'),
  S('Toolpath Control', control, 0, 'optirough_control'), C('Tool', 'tool'), C('Holder', 'holder'), gap, S('Stock', 'hst3d/stock', 0, 'hst3d_stock'),
  S('Cut Parameters', `${short}/cut`, 0, `${short}_cut`), ...(trochoidal ? [S('Trochoidal motion', 'arearough/trochoidal', 1)] : []),
  finish ? S('Steep / Shallow', 'hst3d/steep', 1, 'hst3d_steep') : S('Steep / Shallow', 'hst3d/zdepth', 1, 'hst3d_zdepth'),
  finish ? S('Linking Parameters', 'hst3d/finish-linking', 0, 'hst3d_finish-linking') : S('Linking Parameters', 'hst3d/linking', 0, 'hst3d_linking'),
  ...(finish ? [] : [S('Transitions', 'hst3d/entry', 1, 'hst3d_entry')]), home, ...end({ fillet: true })]);

// Multiaxis: the tree opens with its branches closed. Pages we did not capture come from the 2025 window.
const pat = (p) => S('Toolpath Type', p, 0, ['Pattern', 'curve_type'], ['Application', 'mx_type_app']);
const mxRows = (id, caps, only) => {
  const src = WINDOWS[id].tree, row = (l) => src.find((r) => r[0].toLowerCase() === l.toLowerCase());
  const t = [pat(src[0][1]), C('Tool', 'tool'), C('Holder', 'holder'), gap];
  for (const l of only) { const r = row(l); t.push(r?.[1] ? S(l, r[1], 0, ...(caps[l] || [])) : [l, null, 0, []]); }
  return { title: WINDOWS[id].title, bar: 'mx', px: 239, tree: [...t, gap, ['Additional Settings', null, 0, []], C('Planes', 'planes', 1), C('Coolant', 'coolant', 1), C('Canned Text', 'canned-text', 1), C('Misc. Values', 'misc-values', 1), C('Axis Combination', 'axis-combination', 1)] };
};
const classic = ['Stock', 'Cut Pattern', 'Tool Axis Control', 'Collision Control', 'Linking', 'Roughing', 'Filter'];
const mw = ['Stock', 'Cut Pattern', 'Tool Axis Control', 'Collision Control', 'Linking', 'Roughing', 'Utility', 'Misc'];
const mwCaps = { 'Tool Axis Control': ['mx_tac'], 'Collision Control': ['mx_collision'], Linking: ['mx_linking'] };

export const WIN22 = {
  contour: two('Contour', [...top('contour/type', 'contour_type'), S('Cut Parameters', 'contour/cut', 0, ['2D', 'contour_cut_2d'], ['2D chamfer', 'contour_cut_2d-chamfer']),
    S('Depth Cuts', 'contour/depth', 1, 'contour_depth'), S('Lead In/Out', 'contour/lead', 1, 'contour_lead'), thru, S('Multi Passes', 'contour/multi', 1, 'contour_multi'), S('Tabs', 'contour/tabs', 1, 'contour_tabs'), link, home, ...end()]),
  facing: two('Facing', [...top('facing/type', 'facing_type'), S('Cut Parameters', 'facing/cut', 0, ['One way', 'facing_cut_one-way']), S('Depth Cuts', 'facing/depth', 1), link, home, ...end()]),
  pocket: two('Pocket', [...top('pocket/type'), S('Cut Parameters', 'pocket/cut', 0, ['Standard', 'pocket_cut_standard']), S('Roughing', 'pocket/roughing', 1, 'pocket_roughing'), S('Entry Motion', 'pocket/entry', 2, ['Helix', 'pocket_entry_helix']),
    S('Finishing', 'pocket/finishing', 1, 'pocket_finishing'), S('Lead In/Out', 'pocket/lead', 2), S('Depth Cuts', 'pocket/depth', 1), thru, link, home, ...end()]),
  'slot-mill': two('Slot mill', [...top('slot/type'), S('Cut Parameters', 'slot/cut', 0, 'slot_cut'), S('Rough/Finish', 'slot/rough-finish', 1, 'slot_rough-finish'), S('Depth Cuts', 'slot/depth', 1), thru, link, home, ...end()]),
  'model-chamfer': two('Model Chamfer', [...top('model-chamfer/type'), S('Cut Parameters', 'model-chamfer/cut', 0, 'model-chamfer_cut'), S('Depth Cuts', 'contour/depth', 1, 'contour_depth'), S('Lead In/Out', 'contour/lead', 1, 'contour_lead'), S('Multi Passes', 'contour/multi', 1, 'contour_multi'), link, home, ...end()]),
  'dynamic-mill': hst('Dynamic Mill', [...top('dynamic/type', 'dynamic_type'), stock, S('Cut Parameters', 'dynamic/cut', 0, 'dynamic_cut'), S('Corner Pretreatment', 'dynamic/corner', 1, 'dynamic_corner'), S('Depth Cuts', 'dynamic/depth', 1),
    S('Entry Motion', 'hst/entry', 1, 'hst_entry'), thru, link, home, ...end()]),
  'area-mill': hst('Area Mill', [...top('area/type', 'area_type'), stock, S('Cut Parameters', 'area/cut', 0, 'area_cut'), S('Depth Cuts', 'dynamic/depth', 1), S('Trochoidal Motion', 'area/trochoidal', 1), S('Transitions', 'area/transitions', 1, 'area_transitions'), thru,
    link, S('HST Leads', 'hst/hst-leads', 1), home, ...end()]),
  'dynamic-contour': hst('Dynamic Contour', [...top('dyncontour/type', 'dyncontour_type'), S('Cut Parameters', 'dyncontour/cut', 0, 'dyncontour_cut'), S('Contour Wall', 'dyncontour/wall', 1, 'dyncontour_wall'), S('Depth Cuts', 'dyncontour/depth', 1), S('Finishing', 'dyncontour/finishing', 1), S('Lead In/Out', 'hst/finish-lead', 2), thru, link, home, ...end()]),
  'peel-mill': hst('Peel Mill', [...top('peel/type', 'peel_type'), S('Cut Parameters', 'peel/cut', 0, 'peel_cut'), S('Depth Cuts', 'peel/depth', 1), S('Finish Passes', 'hst/finish-passes', 1), thru, link, home, ...end()]),
  'blend-mill': hst('Blend Mill', [...top('blend/type'), S('Cut Parameters', 'blend/cut', 0, 'blend_cut'), S('Depth Cuts', 'peel/depth', 1), S('Finish Passes', 'hst/finish-passes', 1), thru, link, home, ...end()]),
  drill: holes('Drill/Circles Simple drill - no peck', 'drill/type', 'drill_type', [S('Cut Parameters', 'drill/cut', 0, ['Drill/Counterbore', 'drill_cut_drill-counterbore'])], { tip: true }),
  'chamfer-drill': holes('Chamfer Drill', 'chamfer-drill/type', 'chamfer-drill_type', [S('Cut Parameters', 'chamfer-drill/cut', 0, 'chamfer-drill_cut')]),
  'advanced-drill': holes('Advanced Drill', 'advanced-drill/type', '', [S('Cut Parameters', 'advanced-drill/cut', 0, 'advanced-drill_cut')], { canned: false }),
  'circle-mill': holes('Circle Mill', 'circle/type', '', [S('Cut Parameters', 'circle/cut', 0, 'circle_cut'), S('Roughing', 'circle/roughing', 1, 'circle_roughing'), S('Finishing', 'circle/finishing', 1, 'circle_finishing'), S('Transitions', 'circle/transitions', 2), S('Depth Cuts', 'circle/depth', 1), thru]),
  'helix-bore': holes('Helix Bore', 'helix/type', '', [S('Cut Parameters', 'helix/cut', 0, 'helix_cut'), S('Rough/Finish', 'helix/rough-finish', 1, 'helix_rough-finish')]),
  'thread-mill': holes('Thread Mill', 'thread/type', '', [S('Cut Parameters', 'thread/cut', 0, 'thread_cut'), S('Lead In/Out', 'thread/lead', 1, 'thread_lead'), S('Multi Passes', 'thread/multi', 1, 'thread_multi')]),
  // 3D High Speed
  optirough: h3('Dynamic OptiRough', 'optirough', true, { finish: false, control: 'optirough/control' }),
  'area-roughing': h3('Area Roughing', 'arearough', true, { finish: false, trochoidal: true, control: 'arearough/control' }),
  'horizontal-area': h3('Horizontal Area', 'horizontal', false, { finish: false, trochoidal: true, control: 'horizontal/control' }),
  waterline: h3('Waterline', 'waterline', true, { control: 'hst3d/finish-control' }),
  scallop: h3('Scallop', 'scallop', false, { control: 'scallop/control' }), raster: h3('Raster', 'raster'), pencil: h3('Pencil', 'pencil'), spiral: h3('Spiral', 'spiral'), radial: h3('Radial', 'radial'),
  hybrid: h3('Hybrid', 'hybrid'), 'project-3d': h3('Project', 'project'), 'equal-scallop': h3('Equal Scallop', 'eqscallop'), 'blend-3d': h3('Blend', 'blend3d', false, { control: 'blend3d/control' }),
  // Multiaxis
  'mx-curve': mxRows('mx-curve', { 'Cut Pattern': ['curve_cut'], 'Tool Axis Control': ['curve_tac'] }, classic),
  'mx-swarf-milling': mxRows('mx-swarf-milling', { 'Cut Pattern': ['swarfm_cut'], 'Tool Axis Control': ['swarfm_tac'], Linking: ['mx_linking'] }, ['Cut Pattern', 'Tool Axis Control', 'Gouge Check', 'Linking', 'Multi Cuts', 'Corners', 'Utility', 'Misc']),
  'mx-unified': mxRows('mx-unified', { ...mwCaps, 'Cut Pattern': [['Unified', 'unified_cut'], ['Parallel', 'parallel_cut'], ['Morph', 'morph_cut'], ['Along Curve', 'along-curve_cut'], ['Project Curve', 'project-curve_cut']] }, mw),
  'mx-deburr': mxRows('mx-deburr', { 'Cut Pattern': ['deburr_cut'], 'Tool Axis Control': ['deburr_tac'] }, ['Cut Pattern', 'Tool Axis Control', 'Linking']),
  'mx-pocketing': mxRows('mx-pocketing', { 'Cut Pattern': ['pocketing_cut'] }, mw),
  'mx-rotary-advanced': mxRows('mx-rotary-advanced', { 'Cut Pattern': ['rotadv_cut'] }, ['Stock', 'Cut Pattern', 'Part Definition', 'Linking', 'Clearance', 'Misc']),
  'mx-flow': mxRows('mx-flow', { 'Cut Pattern': ['flow_cut'] }, classic),
  'mx-mesh': mxRows('mx-mesh', { 'Cut Pattern': ['mesh_cut'] }, mw),
  'mx-auto32': mxRows('mx-auto32', { Stock: ['auto32_stock'], 'Cut Pattern': ['auto32_cut'], 'Tool Axis Control': ['auto32_tac'] }, ['Model Geometry', ...mw]),
  'mx-swarf': mxRows('mx-swarf', { 'Cut Pattern': ['swarf_cut'] }, classic),
  'mx-rotary': mxRows('mx-rotary', { 'Cut Pattern': ['rotary_cut'], 'Tool Axis Control': ['rotary_tac'] }, classic.slice(1)),
  'mx-convert': mxRows('mx-convert', { 'Toolpath To 5-axis': ['convert_cut'], 'Tool Axis Control': ['convert_tac'] }, ['Toolpath To 5-axis', ...mw.slice(2)]),
  'mx-blade': mxRows('mx-blade', { 'Cut Pattern': ['blade_cut'] }, ['Stock', 'Cut Pattern', 'Part Definition', 'Tool Axis Control', 'Linking', 'Edges', 'Misc']),
  'mx-port-expert': mxRows('mx-port-expert', { 'Cut Pattern': ['port-expert_cut'] }, ['Stock', 'Cut Pattern', 'Tool Axis Control', 'Collision Control', 'Linking', 'Utility', 'Misc']),
  'mx-port': mxRows('mx-port', { 'Cut Pattern': ['port_cut'] }, classic),
  'mx-multisurface': mxRows('mx-multisurface', { 'Cut Pattern': ['multisurf_cut'] }, classic),
};
