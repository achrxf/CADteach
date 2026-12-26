// What each drop-down really offers on each window (Mastercam 2025), where a field's own list holds more:
// field -> [[capture name pattern, options], ...]. The first pattern that fits wins.
const LV = ['Levels', 'Regions'], LN = ['Lanes', 'Regions'], ZOS = ['Zigzag', 'One way', 'Spiral'], ZO = ['Zigzag', 'One way'];
const OUT3 = ['3 axis', '4 axis', '5 axis'], CC = ['Climb', 'Conventional'];
const HOW_LIFT = ['Along tool axis', 'Along WCS +Z', 'Along WCS XY plane', 'Along WCS XZ plane', 'Along WCS YZ plane', 'Along WCS -Z', 'Along WCS +X', 'Along WCS -X', 'Along WCS +Y', 'Along WCS -Y', 'Along surface normal', 'Away from origin', 'Along to cut center', 'Along optimized WCS XY plane', 'Along optimized WCS XZ plane', 'Along optimized WCS YZ plane', 'Along user defined direction'];
const HOW_LEAN = ['Use lead/lag angle', 'Use side tilt angle', 'Automatic'], HOW_TRIM = ['Trim collision only', 'Trim toolpath after first collision', 'Trim toolpath before last collision', 'Trim toolpath between first and last collision', 'Trim toolpath before first collision', 'Trim toolpath after last collision'];
const TIPAXIS = ['WCS X-axis', 'WCS Y-axis', 'WCS Z-axis', 'Tplane X-axis', 'Tplane Y-axis', 'Tplane Z-axis', 'Line'];
export const LISTS = {
  tac: [[/^unified/, ['Surface', 'Surface with tilt', 'Angle towards tilt axis', 'Fixed angle to axis', 'Rotated around axis', 'From point', 'From Chain', 'Lines', 'To Chain', 'To Point', 'Normal to impeller floor', 'Tilt relative to reference surface']], [/^convert/, ['Initial Orientation', 'Initial Orientation with additional tilt', 'Angle towards tilt axis', 'Fixed angle to axis', 'Rotated around axis', 'From point', 'From Chain', 'Lines', 'To Chain', 'To Point', 'Normal to impeller floor', 'Tilt relative to reference surface']]],
  'pk-type': [[/^mesh_cut_rotary|^mesh_cut_paral|^mesh_cut_proj(?!ection)/, ['User defined', 'Radial', 'Spiral', 'Offset', 'U-Shape', 'Parallel']], [/^mesh_cut_flat/, ['Offset', 'Morph']], [/^mesh_cut|^auto32|^port/, ['Offset', 'Parallel', 'Dynamic']], [/^rotadv/, ['Offset', 'Offset and spiral']], [/^pocketing/, ['Offset', 'Dynamic']]],
  method: [[/^(mesh|unified|flow|multisurf)/, ZOS], [/^swarfm/, ['One way']], [/./, ZO]],
  'oneway-dir': [[/./, CC], [/$^/, ['Counterclockwise', 'Clockwise']]],
  by: [[/^rotadv/, ['Depth', 'Region']], [/^unified|^swarfm/, LN], [/./, LV]],
  'first-entry': [[/^(auto32|mesh|pocketing|rotadv)/, ['Approach from clearance area', 'Approach from rapid distance', 'Approach from feed distance']]],
  'last-exit': [[/^(auto32|mesh|pocketing|rotadv)/, ['Retract to clearance area', 'Retract to rapid distance', 'Retract to feed distance']]],
  'ca-type': [[/^(auto32|mesh|pocketing|rotadv|deburr)/, ['Plane', 'Cylinder', 'Sphere', 'Surfaces']], [/./, ['Automatic', 'Plane', 'Cylinder', 'Sphere']]],
  'ca-dir': [[/_linking_plane|^convert/, ['Automatic', ...TIPAXIS]], [/./, TIPAXIS]],
  'ca-height': [[/./, ['Automatic', 'User defined']]], 'ca-radius': [[/^port/, ['Auto', 'User defined']], [/./, ['Automatic', 'User defined']]], 'ca-through': [[/^port/, ['Auto', 'User defined']], [/./, ['Automatic', 'User defined']]], 'ca-position': [[/./, ['Automatic', 'User defined']]],
  'ramp-type': [[/./, ['Automatic', 'Line', 'Helical', 'Zigzag', 'Profile']]],
  'pk-mach': [[/^rotadv/, ['Roughing', 'Finishing']], [/^blade/, ['Roughing', 'Blade finishing', 'Hub finishing', 'Fillet finishing']], [/./, ['Roughing', 'Floor finishing', 'Wall finishing']]],
  'pk-strategy': [[/_floor/, ['Offset from wall', 'Parallel']], [/_wall/, ['Morph between ceiling and floor', 'Parallel']], [/./, ['Offset from floor', 'Offset from ceiling', 'Morph between ceiling and floor']]],
  'bl-strategy': [[/blade_cut_blade/, ['Offset from hub', 'Offset from shroud', 'Morph between shroud and hub', 'Swarf']], [/./, ['Offset from hub', 'Offset from shroud', 'Morph between shroud and hub']]],
  'bl-order': [[/fillet/, ['Top down', 'Bottom up', 'Inside to outside', 'Outside to inside']], [/./, ['Left to right', 'Right to left', 'From center away, climb', 'From center away, conventional']]],
  'bk-use': [[/_linking/, ['Cylinder', 'Sphere']], [/./, ['Direct blend', 'Direct line', 'Blend spline', 'Feed distance', 'Clearance']]],
  output: [[/^(curve|flow|multisurf|port_tac$|swarf_|rotary|portc)/, OUT3], [/./, ['3 Axis', '4 Axis', '5 Axis']]],
  'cv-use': [[/./, ['New links', 'Links from input toolpath']], [/$^/, ['New feed rates', 'Feed rates from input toolpath']]],
  'tilt-axis': [[/./, TIPAXIS]], 'tiltc-axis': [[/./, TIPAXIS]], 'impeller-axis': [[/./, TIPAXIS]], 'ax4-dir': [[/./, TIPAXIS]],
  'sort-by': [[/_util/, ['Complete toolpath', 'Passes', 'Slices', 'Partial toolpath']], [/./, ['Slices', 'Passes']]],
  'c-tac': [[/^flow|^multisurf/, ['Lines', 'Pattern surface', 'Plane', 'From point', 'To point', 'Chain', 'Boundary']], [/./, ['Lines', 'Surface', 'Plane', 'From point', 'To point', 'Chain']]],
  'closed-dir': [[/^mesh/, CC], [/./, ['Direction one', 'Direction two', 'Follow curve chaining', 'Follow curve chaining reverse']]],
  'u-stepdir': [[/^mesh/, ['Left', 'Right', 'Both']], [/./, ['Side one', 'Side two']]],
  'u-area': [[/_curve|_all|_surface|unified_cut$/, ['Entire machining area', 'Determined by number of cuts']], [/./, ['Full, avoid cuts at exact edges', 'Full, start and end at exact surface edges', 'Limit cuts by one or two points']]],
  'uc-proj': [[/containment/, ['Same as guide curve', 'No projection', 'Other direction', 'Machining direction']], [/./, ['No projection', 'Other direction', 'Machining direction', 'Surface normal']]],
  'sg-against': [[/./, ['Guide curves only', 'Swarf geometries', 'Additional geometries', 'Swarf & Additional geometries']]],
  'lead-use': [[/./, ["Don't use Lead-In/Out", 'Use Lead-In', 'Use Lead-Out', 'Use Lead-In/Out']]],
};
/** The options of a drop-down on one window: `all` = every option the field knows, `v` = what it shows. */
export function optionsFor(fid, cap, all, v, above) {
  const k = fid.replace(/^mx-/, '');
  const sets = LISTS[k] ?? [], has = (l) => l.some((o) => o.toLowerCase() === String(v ?? '').toLowerCase());
  let L = sets.find(([re]) => re.test(cap))?.[1];
  if (L && v && !has(L)) L = sets.find(([, l]) => has(l))?.[1];
  if (k === 'col-how') L = /^Tilt/.test(above) ? HOW_LEAN : /^Trim/.test(above) ? HOW_TRIM : HOW_LIFT;
  if (k === 'lead-use' && /Lead-In$/.test(v)) L = ["Don't use Lead-In", 'Use Lead-In'];
  if (k === 'lead-use' && /Lead-Out$/.test(v)) L = ["Don't use Lead-Out", 'Use Lead-Out'];
  if (k === 'sg-against' && v !== 'Guide curves only') L = ['-', 'Swarf geometries', 'Additional geometries', 'Swarf & Additional geometries'];
  if (!L || (v && !has(L))) L = all;
  return L;
}
