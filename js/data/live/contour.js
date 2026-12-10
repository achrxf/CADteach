// Live Contour window (Mastercam 2025, Mill Default MM): positions in capture pixels (1136 × 934),
// read off the captures in scratchpad dlg/raw (contour_*.jpg) and checked with an overlay diff.
// Items: ['t', x, capTop, text] · ['cb', x, y, label, checked] · ['rb', x, y, label, on] ·
// ['ed', x, y, w, h, value] · ['co', x, y, w, h, value] · ['gb', x, y, w, h, title] · ['im', x, y, w, h, src]
// o: id (state key), g (radio group), d (enabled only when these state keys are on, '!' = off),
// sh ([state key, values…] shown only then), yel (yellow edit), opts (drop-down choices [text, value]), f (field id).
const I = (n) => `img/mc2025/live/${n}.webp`;
const o = (it, opts) => Object.assign(it, { o: opts });

const COMP_TYPE = [['Computer', 'computer'], ['Control', 'control'], ['Wear', 'wear'], ['Reverse wear', 'reverse-wear'], ['Off', 'off']];
const CONTOUR_TYPE = [['2D', '2d'], ['2D chamfer', '2d-chamfer'], ['Ramp', 'ramp'], ['Remachining', 'remachining'], ['Oscillate', 'oscillate']];

const cut = [
  // left column: the same for every contour type
  ['t', 487, 123, 'Compensation type'], o(['co', 631, 119, 108, 20, ''], { id: 'comp-type', opts: COMP_TYPE, f: 'comp-type' }),
  ['t', 487, 162, 'Compensation direction'], o(['co', 631, 157, 70, 20, ''], { id: 'comp-dir', opts: [['Left', 'left'], ['Right', 'right']], f: 'comp-dir' }),
  ['t', 487, 201, 'Tip compensation'], o(['co', 631, 196, 70, 20, ''], { id: 'tip-comp', opts: [['Tip', 'tip'], ['Center', 'center']], f: 'tip-comp' }),
  ['im', 726, 145, 40, 72, I('contour-comp')],
  o(['cb', 487, 226, 'Optimize cutter comp in control', true], { id: 'opt-comp', d: ['!comp-off'], dis: true, f: 'optimize-comp' }),
  ['t', 487, 249, 'Roll cutter'], ['t', 487, 262, 'around corners'],
  o(['co', 631, 252, 70, 20, ''], { id: 'roll', opts: [['None', 'none'], ['Sharp', 'sharp'], ['All', 'all']], f: 'roll-corners' }),
  o(['cb', 487, 282, 'Infinite look ahead', true], { id: 'look-ahead', f: 'infinite-look' }),
  ['t', 487, 305, 'Internal corner'], ['t', 487, 318, 'rounding radius'], o(['ed', 631, 303, 58, 21, '0.0'], { yel: true, id: 'int-rad', f: 'internal-corner' }),
  ['t', 487, 344, 'External corner'], ['t', 487, 357, 'break radius'], o(['ed', 631, 342, 58, 21, '0.0'], { yel: true, id: 'ext-rad', f: 'external-corner' }),
  ['t', 487, 385, 'Maximum depth variance'], o(['ed', 631, 379, 58, 21, '0.05'], { dis: true, f: 'max-depth-variance' }),
  ['t', 487, 447, 'Stock to leave on walls'], o(['ed', 631, 446, 58, 21, '0.0'], { yel: true, id: 'stock-walls', f: 'stock-walls' }),
  ['im', 696, 452, 96, 72, I('contour-stock')],
  o(['cb', 487, 485, 'Maintain sharp corners', false], { dis: true, f: 'maintain-sharp' }),
  ['t', 487, 515, 'Stock to leave on floors'], o(['ed', 631, 516, 58, 21, '0.0'], { yel: true, id: 'stock-floors', f: 'stock-floors' }),
  // right column: Contour type picks what is under it
  ['t', 798, 136, 'Contour type'], o(['co', 879, 130, 166, 21, ''], { id: 'ctype', opts: CONTOUR_TYPE, f: 'contour-type' }),
  // 2D
  o(['rb', 815, 174, '2D', true], { g: 'zmode', id: 'z2d', dis: true, sh: ['ctype', '2d'], p: 'contour-2d-3d' }),
  o(['im', 893, 178, 178, 130, I('contour-2d')], { sh: ['ctype', '2d'] }),
  o(['rb', 815, 356, '3D', false], { g: 'zmode', id: 'z3d', dis: true, sh: ['ctype', '2d'], p: 'contour-2d-3d' }),
  o(['im', 893, 355, 178, 130, I('contour-3d')], { sh: ['ctype', '2d'] }),
  // 2D chamfer
  o(['im', 830, 215, 150, 190, I('contour-chamfer')], { sh: ['ctype', '2d-chamfer'] }),
  o(['t', 1005, 195, 'Chamfer width'], { sh: ['ctype', '2d-chamfer'] }),
  o(['ed', 1006, 212, 58, 21, '1.0'], { yel: true, id: 'ch-width', sh: ['ctype', '2d-chamfer'] }),
  o(['t', 1005, 239, 'Top offset'], { sh: ['ctype', '2d-chamfer'] }),
  o(['rb', 989, 257, '', false], { g: 'ch-off', id: 'ch-top', sh: ['ctype', '2d-chamfer'] }),
  o(['ed', 1006, 251, 58, 21, '0.0'], { yel: true, d: ['ch-top'], sh: ['ctype', '2d-chamfer'] }),
  o(['t', 1005, 302, 'Bottom offset'], { sh: ['ctype', '2d-chamfer'] }),
  o(['rb', 989, 320, '', true], { g: 'ch-off', id: 'ch-bottom', sh: ['ctype', '2d-chamfer'] }),
  o(['ed', 1006, 319, 58, 21, '1.0'], { yel: true, d: ['ch-bottom'], sh: ['ctype', '2d-chamfer'] }),
  // Ramp
  o(['im', 830, 165, 222, 120, I('contour-ramp')], { sh: ['ctype', 'ramp'] }),
  o(['gb', 836, 305, 212, 137, 'Ramp motion:'], { sh: ['ctype', 'ramp'] }),
  o(['rb', 843, 317, 'Angle', true], { g: 'ramp-by', id: 'ramp-angle', sh: ['ctype', 'ramp'] }),
  o(['rb', 905, 317, 'Depth', false], { g: 'ramp-by', id: 'ramp-depth', sh: ['ctype', 'ramp'] }),
  o(['rb', 968, 317, 'Plunge', false], { g: 'ramp-by', id: 'ramp-plunge', sh: ['ctype', 'ramp'] }),
  o(['t', 843, 344, 'Ramp angle'], { sh: ['ctype', 'ramp'], d: ['ramp-angle'] }),
  o(['ed', 983, 338, 58, 21, '3.0'], { yel: true, sh: ['ctype', 'ramp'], d: ['ramp-angle'] }),
  o(['t', 843, 374, 'Ramp depth'], { sh: ['ctype', 'ramp'], d: ['ramp-depth'] }),
  o(['ed', 983, 368, 58, 21, '5.0'], { yel: true, sh: ['ctype', 'ramp'], d: ['ramp-depth'] }),
  o(['cb', 843, 398, 'One way ramping for open contours', false], { id: 'ramp-oneway', sh: ['ctype', 'ramp'] }),
  o(['cb', 843, 423, 'Make pass at final depth', false], { sh: ['ctype', 'ramp'], dis: true }),
  o(['cb', 843, 459, 'Linearize helixes', true], { id: 'linearize', sh: ['ctype', 'ramp'] }),
  o(['t', 843, 486, 'Linearization tolerance:'], { sh: ['ctype', 'ramp'], d: ['linearize'] }),
  o(['ed', 983, 479, 58, 21, '0.025'], { yel: true, sh: ['ctype', 'ramp'], d: ['linearize'] }),
  // Remachining
  o(['im', 832, 170, 218, 108, I('contour-remach-tree')], { sh: ['ctype', 'remachining'], f: 'remach-tree' }),
  o(['gb', 818, 312, 240, 113, 'Compute remaining stock from:'], { sh: ['ctype', 'remachining'] }),
  o(['rb', 825, 332, 'All previous operations', false], { g: 'remach', id: 'rm-all', sh: ['ctype', 'remachining'] }),
  o(['rb', 825, 355, 'The previous operation', true], { g: 'remach', id: 'rm-prev', sh: ['ctype', 'remachining'] }),
  o(['rb', 825, 377, 'Roughing tool', false], { g: 'remach', id: 'rm-tool', sh: ['ctype', 'remachining'] }),
  o(['t', 827, 404, 'Diameter'], { sh: ['ctype', 'remachining'], d: ['rm-tool'], f: 'remach-from', li: 4 }),
  o(['ed', 1006, 399, 58, 21, '25.0'], { yel: true, sh: ['ctype', 'remachining'], d: ['rm-tool'], f: 'remach-from', li: 4 }),
  o(['t', 818, 443, 'Clearance'], { sh: ['ctype', 'remachining'] }),
  o(['ed', 941, 437, 58, 21, '50.0'], { yel: true, sh: ['ctype', 'remachining'] }), o(['t', 1003, 443, '%'], { sh: ['ctype', 'remachining'] }),
  o(['ed', 1014, 437, 58, 21, '10.0'], { yel: true, sh: ['ctype', 'remachining'] }),
  o(['t', 818, 473, 'Remachining tolerance'], { sh: ['ctype', 'remachining'] }),
  o(['ed', 941, 467, 58, 21, '5.0'], { yel: true, sh: ['ctype', 'remachining'] }), o(['t', 1003, 473, '%'], { sh: ['ctype', 'remachining'] }),
  o(['ed', 1014, 467, 58, 21, '1.0'], { yel: true, sh: ['ctype', 'remachining'] }),
  o(['cb', 820, 497, 'Display stock', false], { sh: ['ctype', 'remachining'] }),
  // Oscillate
  o(['rb', 818, 189, 'Linear', true], { g: 'osc', id: 'osc-lin', sh: ['ctype', 'oscillate'] }),
  o(['rb', 962, 189, 'High speed', false], { g: 'osc', id: 'osc-hs', sh: ['ctype', 'oscillate'] }),
  o(['im', 818, 245, 245, 205, I('contour-osc')], { sh: ['ctype', 'oscillate'] }),
  o(['ed', 990, 270, 60, 21, '10.0'], { yel: true, sh: ['ctype', 'oscillate'], f: 'oscillate', li: 2, label: 'Maximum depth' }),
  o(['ed', 912, 427, 61, 21, '50.0'], { yel: true, sh: ['ctype', 'oscillate'], f: 'oscillate', li: 3, label: 'Distance along contour' }),
];


// ───────── Depth Cuts (all grey until "Depth cuts" is ticked; the tree mark goes with it)
const dd = (...k) => ['depth-on', ...k];
const depth = [
  o(['gb', 519, 154, 494, 373, 'Depth cuts'], { cb: false, cbid: 'depth-on', f: 'depth-cuts' }),
  o(['t', 540, 173, 'Maximum rough step:'], { d: dd() }), o(['ed', 667, 165, 55, 21, '2.0'], { yel: true, d: dd() }),
  o(['gb', 534, 202, 208, 158, 'Finish'], { d: dd() }),
  o(['t', 540, 225, 'Number of cuts:'], { d: dd() }), o(['ed', 667, 215, 55, 21, '0'], { yel: true, d: dd() }),
  o(['t', 540, 255, 'Step:'], { d: dd() }), o(['ed', 667, 246, 55, 21, '1.0'], { yel: true, d: dd() }),
  o(['gb', 545, 286, 190, 63, 'Override Feed Speed'], { d: dd() }),
  o(['cb', 556, 302, 'Feed rate', false], { id: 'dc-feed', d: dd() }), o(['ed', 659, 297, 62, 21, '3060.044'], { yel: true, d: dd('dc-feed') }),
  o(['cb', 556, 330, 'Spindle speed', false], { id: 'dc-spin', d: dd() }), o(['ed', 659, 325, 62, 21, '10790'], { yel: true, d: dd('dc-spin') }),
  ['im', 766, 187, 200, 91, I('contour-depth')],
  o(['gb', 756, 322, 196, 36, 'Depth cut order'], { d: dd() }),
  o(['rb', 768, 335, 'By contour', true], { g: 'dc-order', id: 'dc-by-contour', d: dd() }),
  o(['rb', 859, 335, 'By depth', false], { g: 'dc-order', id: 'dc-by-depth', d: dd() }),
  o(['cb', 541, 374, 'Keep tool down', false], { d: dd() }),
  o(['cb', 761, 374, 'Tapered walls', false], { id: 'dc-taper', d: dd() }),
  o(['t', 760, 401, 'Taper angle'], { d: dd('dc-taper') }), o(['ed', 875, 397, 58, 21, '0.0'], { yel: true, d: dd('dc-taper') }),
  o(['cb', 541, 398, 'Subprogram', false], { id: 'dc-sub', d: dd() }),
  o(['rb', 544, 420, 'Absolute', false], { g: 'dc-subm', id: 'dc-abs', d: dd('dc-sub') }),
  o(['rb', 634, 420, 'Incremental', true], { g: 'dc-subm', id: 'dc-inc', d: dd('dc-sub') }),
  o(['gb', 532, 452, 197, 35, 'Depth cut direction'], { d: dd() }),
  o(['rb', 543, 465, 'Stepdown', true], { g: 'dc-dir', id: 'dc-down', d: dd() }),
  o(['rb', 634, 465, 'Stepup', false], { g: 'dc-dir', id: 'dc-up', d: dd() }),
  o(['cb', 541, 502, 'Undercut (undercut tool only)', false], { dis: true }),
];

// ───────── Lead In/Out: two mirrored halves, Entry and Exit
const ent = (...k) => ['lead-on', 'entry-on', ...k], ext = (...k) => ['lead-on', 'exit-on', ...k];
const LINE = [['Perpendicular', 'perpendicular'], ['Tangent', 'tangent']];
const half = (dx, side) => {
  const d = side === 'entry' ? ent : ext, p = side === 'entry' ? 'en' : 'ex';
  const E = (x) => x + dx;
  return [
    o(['gb', side === 'entry' ? 459 : 841, 137, side === 'entry' ? 251 : 241, 353, side === 'entry' ? 'Entry' : 'Exit'], { cb: true, cbid: `${side}-on`, d: ['lead-on'] }),
    o(['gb', E(466), 153, side === 'entry' ? 235 : 231, 121, 'Line'], { d: d() }),
    o(['co', E(481), 162, side === 'entry' ? 209 : 212, 20, ''], { id: `${p}-line`, opts: LINE, d: d() }),
    o(['t', E(481), 191, 'Length'], { d: d() }),
    o(['ed', side === 'entry' ? 551 : 935, 188, 58, 21, '100.0'], { yel: true, d: d() }), o(['t', side === 'entry' ? 613 : 997, 191, '%'], { d: d() }),
    o(['ed', side === 'entry' ? 632 : 1013, 188, 58, 21, '20.0'], { yel: true, d: d() }),
    o(['t', E(481), 224, 'Ramp height'], { d: d() }), o(['ed', side === 'entry' ? 632 : 1013, 219, 58, 21, '0.0'], { yel: true, d: d() }),
    o(['t', E(481), 253, 'Ramp angle'], { d: d(), p: 'ramp-angle' }), o(['ed', side === 'entry' ? 632 : 1013, 248, 58, 21, '3.0'], { dis: true, p: 'ramp-angle' }),
    o(['gb', E(466), 286, side === 'entry' ? 235 : 231, 101, 'Arc'], { d: d() }),
    o(['t', E(481), 302, 'Radius'], { d: d() }),
    o(['ed', side === 'entry' ? 551 : 935, 297, 58, 21, '100.0'], { yel: true, d: d() }), o(['t', side === 'entry' ? 613 : 997, 303, '%'], { d: d() }),
    o(['ed', side === 'entry' ? 632 : 1013, 297, 58, 21, '20.0'], { yel: true, d: d() }),
    o(['t', E(481), 334, 'Sweep'], { d: d() }), o(['ed', side === 'entry' ? 632 : 1013, 328, 58, 21, '90.0'], { yel: true, d: d() }),
    o(['t', E(481), 362, 'Helix height'], { d: d() }), o(['ed', side === 'entry' ? 632 : 1013, 359, 58, 21, '0.0'], { yel: true, d: d() }),
    o(['cb', E(471), 397, side === 'entry' ? 'Use entry point' : 'Use exit point', false], { id: `${p}-pt`, d: d(), f: 'lead-points' }),
    o(['cb', side === 'entry' ? 595 : 965, 397, 'Use point depth', false], { d: d(`${p}-pt`) }),
    o(['cb', E(471), 418, side === 'entry' ? 'Enter on first depth cut only' : 'Exit on last depth cut only', false], { d: d(), f: 'lead-first-last' }),
    o(['cb', E(471), 439, side === 'entry' ? 'Plunge after first move' : 'Retract before last move', false], { d: d() }),
    o(['cb', E(471), 460, 'Override feed rate', false], { id: `${p}-feed`, d: d() }),
    o(['ed', side === 'entry' ? 586 : 962, 459, 57, 21, '3060.044'], { yel: true, d: d(`${p}-feed`) }),
    o(['gb', side === 'entry' ? 459 : 841, 504, side === 'entry' ? 251 : 241, 71, side === 'entry' ? 'Adjust start of contour' : 'Adjust end of contour'], { cb: false, cbid: `${p}-adj`, d: ['lead-on'] }),
    ['t', side === 'entry' ? 492 : 868, 525, 'Length'],
    o(['ed', side === 'entry' ? 562 : 943, 520, 56, 21, '75.0'], { yel: true, d: ['lead-on', `${p}-adj`] }), o(['t', side === 'entry' ? 625 : 1006, 526, '%'], { d: ['lead-on', `${p}-adj`] }),
    o(['ed', side === 'entry' ? 644 : 1022, 520, 56, 21, '15.0'], { yel: true, d: ['lead-on', `${p}-adj`] }),
    o(['rb', side === 'entry' ? 489 : 864, 553, 'Extend', true], { g: `${p}-adjm`, id: `${p}-ext`, d: ['lead-on', `${p}-adj`] }),
    o(['rb', side === 'entry' ? 585 : 960, 553, 'Shorten', false], { g: `${p}-adjm`, id: `${p}-sho`, d: ['lead-on', `${p}-adj`] }),
  ];
};
const lead = [
  o(['gb', 457, 97, 644, 486, 'Lead In/Out'], { cb: true, cbid: 'lead-on' }),
  o(['cb', 471, 109, 'Enter/exit at midpoint in closed contours', true], { id: 'lead-mid', d: ['lead-on'] }),
  o(['cb', 714, 109, 'Gouge check', true], { id: 'lead-gouge', d: ['lead-on'] }),
  o(['t', 942, 114, 'Overlap'], { d: ['lead-on'] }), o(['ed', 1013, 109, 58, 21, '0.0'], { yel: true, d: ['lead-on'] }),
  ...half(0, 'entry'), ...half(378, 'exit'),
  ['im', 723, 145, 105, 160, I('contour-lead')],
  ...[[336, '»', 'Copy entry to exit'], [365, '«', 'Copy exit to entry'], [394, '⇄', 'Swap entry and exit'], [499, '»', 'Copy start adjust to end'], [525, '«', 'Copy end adjust to start'], [555, '⇄', 'Swap start and end adjust']]
    .map(([y, t, l]) => o(['bt', 764, y, 23, 19, t], { label: l, d: ['lead-on'], f: 'lead-entry-exit' })),
];

// ───────── Multi Passes
const md = (...k) => ['multi-on', ...k];
const multi = [
  o(['gb', 481, 100, 562, 478, 'Multi Passes'], { cb: false, cbid: 'multi-on' }),
  o(['gb', 501, 118, 256, 68, 'Rough'], { d: md() }),
  ['t', 507, 133, 'Number'], o(['ed', 688, 127, 58, 21, '1'], { yel: true, d: md() }),
  ['t', 507, 162, 'Spacing'], o(['ed', 688, 157, 58, 21, '5.0'], { yel: true, d: md() }),
  o(['gb', 501, 198, 256, 196, 'Finish'], { d: md() }),
  o(['t', 507, 213, 'Number'], { p: 'finish-passes' }), o(['ed', 688, 207, 58, 21, '0'], { yel: true, d: md(), p: 'finish-passes' }),
  o(['t', 507, 241, 'Spacing'], { p: 'finish-passes' }), o(['ed', 688, 236, 58, 21, '0.5'], { yel: true, d: md(), p: 'finish-passes' }),
  ['t', 507, 271, 'Spring passes'], o(['ed', 688, 265, 58, 21, '0'], { yel: true, d: md() }),
  o(['cb', 523, 295, 'Apply to all finish passes', true], { dis: true }),
  o(['gb', 505, 322, 242, 64, 'Override Feed Speed'], { d: md() }),
  o(['cb', 513, 336, 'Feed rate', false], { id: 'mp-feed', d: md() }), o(['ed', 673, 330, 58, 21, '3060.044'], { yel: true, d: md('mp-feed') }),
  o(['cb', 513, 364, 'Spindle speed', false], { id: 'mp-spin', d: md() }), o(['ed', 673, 359, 58, 21, '10790'], { yel: true, d: md('mp-spin') }),
  o(['gb', 501, 413, 256, 81, 'Finish passes'], { d: md() }),
  o(['co', 507, 425, 240, 20, ''], { id: 'mp-when', opts: [['All depths', 'all'], ['Final depth', 'final']], d: md() }),
  o(['rb', 513, 451, 'Add between', true], { g: 'mp-add', id: 'mp-between', d: md() }), o(['ed', 688, 447, 58, 21, '0'], { yel: true, d: md('mp-between') }),
  o(['rb', 513, 477, 'Per number of', false], { g: 'mp-add', id: 'mp-per', d: md() }), o(['ed', 688, 475, 58, 21, '0'], { yel: true, d: md('mp-per') }),
  o(['cb', 505, 506, 'Keep tool down', false], { d: md(), f: 'keep-tool-down', p: 'mp-keep-down' }),
  o(['cb', 505, 524, 'Machine finish passes after roughing all contours', false], { d: md() }),
  o(['cb', 505, 542, 'Machine spring passes after finishing all contours', false], { id: 'mp-spring', d: md() }),
  o(['cb', 520, 560, 'Reverse spring pass order', false], { d: md('mp-spring') }),
  ['im', 799, 136, 200, 200, I('contour-multi')],
  o(['gb', 781, 386, 219, 56, 'Multi pass order'], { d: md() }),
  o(['rb', 789, 399, 'By contour', true], { g: 'mp-order', id: 'mp-by-contour', d: md() }),
  o(['rb', 789, 420, 'By pass', false], { g: 'mp-order', id: 'mp-by-pass', d: md() }),
  o(['gb', 781, 464, 219, 56, 'Rough pass cut direction'], { d: md() }),
  o(['rb', 789, 477, 'One way', true], { g: 'mp-dir', id: 'mp-oneway', d: md() }),
  o(['rb', 789, 498, 'Zigzag', false], { g: 'mp-dir', id: 'mp-zigzag', d: md() }),
];

// ───────── Tabs and Tab Cutoff
const td = (...k) => ['tabs-on', ...k];
const tabs = [
  ['gb', 462, 101, 584, 437, null],
  o(['cb', 471, 95, 'Tabs', false], { id: 'tabs-on', bg: true, f: 'tabs' }),
  o(['gb', 474, 119, 285, 261, 'Tab Position'], { d: td() }),
  o(['rb', 486, 131, 'Automatic', true], { g: 'tab-pos', id: 'tab-auto', d: td() }),
  o(['rb', 507, 154, 'Number of tabs', false], { g: 'tab-count', id: 'tab-num', d: td('tab-auto') }), o(['ed', 699, 150, 50, 21, '4'], { yel: true, d: td('tab-auto', 'tab-num') }),
  o(['rb', 507, 187, 'Max. distance between tabs', true], { g: 'tab-count', id: 'tab-max', d: td('tab-auto') }), o(['ed', 699, 182, 50, 21, '250.0'], { yel: true, d: td('tab-auto', 'tab-max') }),
  ['ln', 492, 215, 264, 4],
  o(['rb', 507, 227, 'Create tabs on shapes less than:', false], { g: 'tab-shape', id: 'tab-less', d: td('tab-auto') }),
  o(['ed', 542, 248, 51, 21, '100.0'], { yel: true, d: td('tab-auto', 'tab-less') }), o(['t', 609, 252, 'x'], { d: td('tab-auto', 'tab-less') }),
  o(['ed', 621, 248, 52, 21, '100.0'], { yel: true, d: td('tab-auto', 'tab-less') }),
  o(['rb', 507, 274, 'Tab all', true], { g: 'tab-shape', id: 'tab-all', d: td('tab-auto') }),
  o(['rb', 486, 306, 'Manual', false], { g: 'tab-pos', id: 'tab-manual', d: td() }),
  o(['bt', 584, 302, 70, 19, 'Position...'], { d: td('tab-manual') }),
  o(['cb', 510, 330, 'Use square point for tab position', false], { id: 'tab-sq', d: td() }),
  o(['rb', 540, 356, 'Start', false], { g: 'tab-sqp', id: 'tab-start', d: td('tab-sq') }),
  o(['rb', 601, 356, 'Midpoint', true], { g: 'tab-sqp', id: 'tab-midp', d: td('tab-sq') }),
  o(['rb', 678, 356, 'End', false], { g: 'tab-sqp', id: 'tab-end', d: td('tab-sq') }),
  o(['gb', 474, 394, 285, 150, 'Tab Motion'], { d: td() }),
  o(['rb', 486, 405, 'Full', false], { g: 'tab-mo', id: 'tab-full', d: td() }),
  o(['rb', 630, 405, 'Partial', true], { g: 'tab-mo', id: 'tab-partial', d: td() }),
  o(['rb', 484, 441, 'Vertical moves', false], { g: 'tab-mv', id: 'tab-vert', d: td() }),
  o(['rb', 484, 464, 'Ramp moves', true], { g: 'tab-mv', id: 'tab-ramp', d: td() }),
  o(['t', 597, 466, 'Ramp angle:'], { d: td('tab-ramp') }), o(['ed', 691, 460, 58, 21, '45.0'], { yel: true, d: td('tab-ramp') }),
  o(['t', 492, 497, 'Width'], { d: td() }), o(['ed', 596, 492, 56, 21, '20.0'], { yel: true, d: td() }),
  o(['t', 492, 525, 'Tab thickness'], { d: td() }), o(['ed', 596, 520, 56, 21, '1.0'], { yel: true, d: td() }),
  ['im', 771, 191, 284, 204, I('contour-tabs')],
  o(['cb', 789, 499, 'Use feed plane for full height tabs', false], { d: td() }),
  o(['cb', 789, 522, 'Overwrite edited tabs', false], { d: td() }),
];
const tabCut = [
  o(['gb', 482, 114, 340, 72, 'Cutoff Operation'], { d: td() }),
  o(['rb', 489, 127, 'After all contour chains', true], { g: 'tc', id: 'tc-all', d: td() }),
  o(['rb', 489, 145, 'After each contour chain', false], { g: 'tc', id: 'tc-each', d: td() }),
  o(['rb', 489, 167, 'Separate operation', false], { g: 'tc', id: 'tc-sep', d: td() }),
  o(['cb', 660, 127, 'Cut tabs with first finish pass', false], { d: td(), f: 'tab-cutoff', li: 4, p: 'cut-tabs-first-finish' }),
];

// ───────── Linking Parameters (shared by the 2D toolpaths)
const HT = [['Absolute', 'abs'], ['Incremental', 'inc'], ['Associative', 'assoc']];
const heightRow = (y, id, val, mode, d, f) => [
  o(['ed', 468, y, 56, 21, val], { yel: true, d, f }),
  o(['ib', 530, y - 3, 27, 25, I('link-target')], { label: 'Pick a point', d, f }),
  o(['co', 597, y, 134, 20, ''], { id: `${id}-mode`, opts: HT, d }),
  o(['ib', 765, y - 2, 24, 23, I('link-arrow')], { label: 'Select' }),
  o(['ib', 800, y - 2, 25, 23, I('link-cancel')], { label: 'Clear' }),
];
const linking = [
  ...[[101, 73], [191, 57], [264, 57], [337, 57], [410, 73], [500, 98]].map(([y, h]) => ['gb', 459, y, 374, h, null]),
  ['gb', 849, 101, 269, 496, null], ['gb', 459, 613, 659, 112, null],
  o(['cb', 467, 95, 'Clearance', false], { id: 'clear-on', bg: true }),
  ...heightRow(122, 'clear', '50.0', 'abs', ['clear-on'], 'clearance'), o(['t', 739, 126, '(0)'], { dis: true }),
  o(['cb', 474, 153, 'Only at start and end of operation', false], { d: ['clear-on'] }),
  o(['cb', 467, 185, 'Retract', true], { id: 'retract-on', bg: true }),
  ...heightRow(211, 'retract', '25.0', 'inc', ['retract-on'], 'retract'), o(['t', 739, 216, '(0)'], { dis: true }),
  o(['t', 468, 260, 'Feed Plane'], { bg: true }), ...heightRow(284, 'feed', '10.0', 'inc', [], 'feed-plane'), o(['t', 739, 288, '(0)'], { dis: true }),
  o(['t', 468, 333, 'Top of Stock'], { bg: true }), ...heightRow(357, 'top', '0.0', 'abs', [], 'top-of-stock'), o(['t', 739, 361, '(0)'], { dis: true }),
  o(['t', 468, 406, 'Depth'], { bg: true }), ...heightRow(431, 'depth', '0.0', 'inc', [], 'depth'), o(['t', 739, 435, '(0)'], { dis: true }),
  o(['cb', 467, 495, 'Break Through', false], { id: 'bt-on', bg: true, dis: true }),
  o(['t', 466, 516, 'Amount:'], { d: ['bt-on'] }), o(['ed', 770, 510, 57, 21, '0.0'], { yel: true, d: ['bt-on'] }),
  o(['t', 858, 97, 'Plane Display Settings'], { bg: true }), ['im', 878, 118, 205, 440, I('link-planes')],
  ...[[124, 'clear-on'], [213, 'retract-on'], [287], [360], [433], [514, 'bt-on']].map(([y, k]) => o(['cb', 864, y, '', true], { d: k ? [k] : [], f: 'plane-display' })),
  o(['t', 468, 610, 'Settings'], { bg: true }),
  o(['cb', 465, 628, 'Arc fit maximum radius', false], { id: 'arcfit' }), o(['ed', 770, 624, 57, 21, '12.0'], { yel: true, d: ['arcfit'] }),
  o(['cb', 465, 652, 'Output feed move', false], { id: 'feedmove' }), o(['ed', 770, 648, 57, 21, '13000.0'], { yel: true, d: ['feedmove'] }),
];

// ── Toolpath Type
const type = [
  o(['im', 462, 99, 417, 224, I('type-list')], { f: 'tp-type-icons', li: 1 }),
  o(['im', 462, 332, 417, 250, I('type-preview')], { f: 'chain-preview', li: 0 }),
  ['gb', 894, 137, 202, 44, 'Chain geometry'], ['t', 937, 158, '(1)'],
  o(['ib', 970, 149, 51, 26, I('type-chain')], { f: 'chain-geometry', label: 'Select chains' }),
  o(['ib', 1040, 149, 50, 26, I('type-chain-x')], { f: 'chain-geometry', label: 'Clear chains' }),
  ['gb', 894, 210, 202, 74, 'Solid model'], o(['bt', 972, 224, 48, 22, 'Show...'], { dis: true, f: 'solid-model' }),
  ['t', 903, 260, 'Side clearance'], o(['ed', 1032, 257, 58, 19, '0.0'], { dis: true, f: 'side-clearance' }),
  ['gb', 894, 322, 202, 78, 'Avoidance model'],
  o(['ib', 970, 335, 51, 26, I('type-avoid')], { f: 'avoidance-model', label: 'Select avoidance model' }),
  o(['ib', 1040, 335, 50, 26, I('type-avoid-x')], { f: 'avoidance-model', dis: true, label: 'Clear avoidance model' }),
  ['t', 903, 372, 'Clearance'], o(['ed', 1032, 369, 58, 19, '0.0'], { dis: true, f: 'avoidance-clearance' }),
  ['gb', 894, 435, 202, 77, 'Workholding geometry'],
  o(['ib', 970, 449, 51, 26, I('type-work')], { f: 'workholding', label: 'Select workholding' }),
  o(['ib', 1040, 449, 50, 26, I('type-work-x')], { f: 'workholding', dis: true, label: 'Clear workholding' }),
  ['t', 903, 486, 'Clearance'], o(['ed', 1032, 483, 58, 19, '0.0'], { dis: true, f: 'avoidance-clearance' }),
];

// ── Tool (the capture is from a smaller window, scaled to 1136 × 934). Values match the Quick View.
const tool = [
  o(['im', 454, 86, 671, 243, I('tool-list')], { f: 'tool-list', li: 1 }),
  o(['ib', 456, 335, 29, 26, I('tool-lib')], { f: 'select-library-tool', li: 1, label: 'Select library tool' }),
  o(['ib', 494, 335, 29, 26, I('tool-filter')], { f: 'tool-list', li: 4, label: 'Filter' }),
  o(['cb', 533, 342, 'Filter active', false], { f: 'tool-list', li: 4 }),
  ['gb', 455, 372, 330, 143, 'Tool'],
  ['t', 463, 388, 'Tool name:'], o(['ed', 560, 380, 219, 21, 'FLAT END MILL - 20'], { f: 'tool-name' }),
  ['t', 463, 414, 'Tool diameter:'], o(['ed', 560, 406, 58, 21, '20.0'], { yel: true, f: 'tool-diameter' }),
  ['t', 624, 414, 'Corner radius:'], o(['ed', 721, 406, 58, 21, '0.0'], { yel: true, f: 'corner-radius' }),
  ['t', 463, 440, 'Tool #:'], o(['ed', 560, 432, 58, 21, '223'], { yel: true, f: 'tool-number' }),
  ['t', 626, 440, 'Head #:'], o(['ed', 721, 432, 58, 21, '-1'], { yel: true, f: 'head-number' }),
  ['t', 463, 466, 'Length offset:'], o(['ed', 560, 458, 58, 21, '223'], { yel: true, f: 'length-offset' }),
  ['t', 463, 492, 'Diameter offset:'], o(['ed', 560, 484, 58, 21, '223'], { yel: true, f: 'diameter-offset' }),
  o(['cb', 628, 490, 'Force tool change', false], { f: 'force-tool-change' }),
  ['gb', 794, 372, 331, 143, 'Cutting Parameters'],
  o(['cb', 803, 388, 'RCTF', false], { dis: true, f: 'rctf' }),
  ['t', 964, 388, 'Spindle direction:'], o(['co', 1059, 381, 58, 20, ''], { id: 'spin-dir', opts: [['CW', 'cw'], ['CCW', 'ccw']], f: 'spindle-direction' }),
  ['t', 802, 415, 'Feed rate:'], o(['ed', 900, 406, 56, 21, '3060.04'], { yel: true, f: 'feed-rate', id: 'feed', calc: 'feed' }),
  ['t', 964, 415, 'Spindle speed:'], o(['ed', 1060, 405, 58, 21, '10790'], { yel: true, f: 'spindle-speed', id: 'rpm', calc: 'rpm' }),
  ['t', 802, 441, 'FPT:'], o(['ed', 900, 432, 56, 21, '0.0709'], { yel: true, f: 'fpt', id: 'fpt', calc: 'fpt' }),
  ['t', 964, 441, 'CS'], o(['ed', 1060, 431, 58, 21, '677.9469'], { yel: true, f: 'cs', id: 'cs', calc: 'cs' }),
  ['t', 802, 467, 'Plunge rate:'], o(['ed', 900, 458, 56, 21, '1000.0'], { yel: true, f: 'plunge-rate' }),
  ['t', 802, 493, 'Retract rate:'], o(['ed', 900, 484, 56, 21, '2000.0'], { yel: true, f: 'retract-rate', d: ['!rapid-retract'] }),
  o(['cb', 964, 490, 'Rapid retract', true], { id: 'rapid-retract', f: 'retract-rate', li: 1 }),
  ['gb', 455, 527, 330, 123, 'Settings'],
  ['t', 463, 542, 'Comment:'], o(['ed', 463, 552, 316, 67, ''], { f: 'tool-comment', label: 'Comment' }),
  o(['cb', 465, 629, 'To batch', false], { f: 'to-batch' }),
];

// ── Holder
const holder = [
  o(['im', 461, 104, 160, 265, I('holder-list')], { f: 'holder-list', li: 0 }),
  o(['bt', 463, 377, 72, 25, 'Open library'], { f: 'holder-list', li: 2 }), o(['bt', 544, 377, 72, 25, 'New library'], { f: 'holder-list', li: 2 }),
  o(['bt', 463, 413, 72, 25, 'Save library'], { f: 'holder-list', li: 4 }), o(['bt', 544, 413, 72, 25, 'New holder'], { f: 'holder-list', li: 4 }),
  ['t', 462, 450, 'Library:'], ['t', 462, 466, 'Mill_mm.tooldb'],
  o(['im', 825, 122, 275, 238, I('holder-draw')], { f: 'holder-list', li: 6 }),
  ['gb', 635, 480, 188, 115, 'Assembly properties'],
  ['t', 642, 499, 'Tool Projection'], o(['ed', 748, 490, 58, 21, '40.0'], { yel: true, f: 'holder-list', li: 8 }),
  ['t', 642, 524, 'Assembly Name'], o(['ed', 642, 542, 158, 21, ''], { f: 'holder-list', li: 7, label: 'Assembly name' }),
  o(['t', 462, 558, '* = Indicates holder is not saved'], { f: 'holder-note' }), o(['t', 462, 572, 'in current library'], { f: 'holder-note' }),
];

// ── Home / Ref. Points
const refSide = (x, k, title, f) => [
  o(['gb', x, 323, x < 700 ? 140 : 126, 183, title], { cb: false, cbid: k }),
  ...[['X', 343], ['Y', 372], ['Z', 401]].flatMap(([a, y], i) => [
    o(['t', x + 17, y, a], { d: [k] }), o(['ed', x + 37, y - 5, 64, 21, '0.0'], { d: [k], f }),
    o(['cb', x + 110, y - 3, '', true], { d: [k], f })]),
  o(['ib', x + 59, 427, 24, 20, I(x < 700 ? 'home-move-a' : 'home-move-r')], { d: [k], f, label: 'Select point' }),
  o(['rb', x + 17, 461, 'Absolute', true], { g: k + '-m', id: k + '-abs', d: [k], f }),
  o(['rb', x + 17, 484, 'Incremental', false], { g: k + '-m', id: k + '-inc', d: [k], f }),
];
const home = [
  ['gb', 709, 102, 134, 170, 'Home position'],
  ...[['X', 123], ['Y', 152], ['Z', 181]].flatMap(([a, y]) => [['t', 738, y, a], o(['ed', 757, y - 7, 58, 21, '250.0'], { yel: true, f: 'home-position' })]),
  o(['ib', 763, 205, 28, 25, I('home-pick')], { f: 'home-position', label: 'Select home point' }),
  o(['bt', 726, 240, 101, 21, 'From machine'], { f: 'home-position', li: 1 }),
  o(['t', 595, 302, 'Reference points'], { f: 'ref-points' }),
  ...refSide(600, 'ref-appr', 'Approach', 'ref-points'), ...refSide(808, 'ref-retr', 'Retract', 'ref-retract'),
  o(['ib', 765, 390, 22, 15, I('home-arr-r')], { dis: true, f: 'ref-points', label: 'Copy approach to retract' }),
  o(['ib', 765, 421, 22, 15, I('home-arr-l')], { dis: true, f: 'ref-points', label: 'Copy retract to approach' }),
  o(['bt', 726, 520, 101, 21, 'From machine'], { f: 'home-position', li: 1 }),
];

// ── Arc Filter / Tolerance
const arcF = [
  ['gb', 460, 97, 645, 180, 'Tolerance Distribution'],
  ['t', 667, 120, 'Total tolerance:'], o(['ed', 790, 114, 58, 21, '0.025'], { yel: true, f: 'total-tolerance' }),
  ['gb', 531, 155, 112, 106, null], ['t', 577, 174, 'Cut'], ['t', 562, 187, 'tolerance'],
  o(['ed', 557, 200, 58, 21, '0.025'], { yel: true, f: 'cut-tolerance' }), o(['ed', 557, 227, 58, 21, '100.0'], { yel: true, f: 'cut-tolerance' }), ['t', 619, 233, '%'],
  o(['im', 670, 202, 55, 43, I('arc-slider1')], { f: 'total-tolerance', li: 1 }),
  ['gb', 744, 144, 265, 127, null], ['t', 780, 174, 'Line/Arc'], ['t', 779, 187, 'tolerance'],
  o(['ed', 770, 200, 58, 21, '0.0'], { dis: true, f: 'line-arc-tol' }), o(['ed', 770, 227, 58, 21, '0.0'], { dis: true, f: 'line-arc-tol' }), ['t', 834, 233, '%'],
  o(['im', 865, 202, 50, 43, I('arc-slider2')], { f: 'total-tolerance', li: 1 }),
  ['t', 939, 174, 'Smoothing'], ['t', 948, 187, 'tolerance'],
  o(['ed', 935, 200, 58, 21, '0.0'], { dis: true, f: 'smoothing-tol' }), o(['ed', 935, 227, 58, 21, '0.0'], { dis: true, f: 'smoothing-tol' }), ['t', 998, 233, '%'],
  o(['gb', 464, 294, 324, 252, 'Line/Arc Filtering Settings'], { cb: false, cbid: 'laf-on' }),
  o(['t', 481, 313, 'Create arcs in:'], { d: ['laf-on'] }),
  o(['cb', 481, 331, 'XY (G17)', true], { dis: true, f: 'line-arc-filter', li: 1 }),
  o(['cb', 578, 331, 'XZ (G18)', false], { d: ['laf-on'], f: 'line-arc-filter', li: 1 }),
  o(['cb', 677, 331, 'YZ (G19)', false], { d: ['laf-on'], f: 'line-arc-filter', li: 1 }),
  o(['cb', 481, 359, 'One way filtering', false], { d: ['laf-on'], f: 'one-way-filter' }),
  o(['t', 489, 389, 'Minimum arc radius'], { d: ['laf-on'], f: 'arc-filter-radius' }), o(['ed', 631, 381, 58, 19, '1.0'], { d: ['laf-on'], f: 'arc-filter-radius' }),
  o(['t', 489, 422, 'Maximum arc radius'], { d: ['laf-on'], f: 'arc-filter-radius' }), o(['ed', 631, 413, 58, 19, '1000.0'], { d: ['laf-on'], f: 'arc-filter-radius' }),
  o(['rb', 481, 444, 'Use maximal tolerance value for both', true], { g: 'laf-t', id: 'laf-max', d: ['laf-on'], f: 'tighten-filter' }),
  o(['rb', 481, 468, 'Tighten Line filtering tolerance', false], { g: 'laf-t', id: 'laf-line', d: ['laf-on'], f: 'tighten-filter', li: 1 }),
  o(['rb', 481, 492, 'Tighten Arc filtering tolerance', false], { g: 'laf-t', id: 'laf-arc', d: ['laf-on'], f: 'tighten-filter', li: 2 }),
  o(['ed', 481, 515, 59, 20, '0.0'], { d: ['laf-on', '!laf-max'], f: 'tighten-filter', li: 1, label: 'Tightened tolerance' }),
  o(['im', 640, 513, 90, 24, I('arc-slider3')], { f: 'tighten-filter', li: 1 }),
  o(['t', 481, 571, 'Linking arc tolerance'], { dis: true }), o(['ed', 631, 566, 58, 19, '0.025'], { dis: true, f: 'total-tolerance' }),
  o(['gb', 805, 294, 292, 172, 'Smoothing Settings'], { cb: false, cbid: 'sm-on' }),
  o(['cb', 820, 314, 'Use Fixed Segment Length', false], { id: 'sm-fixed', d: ['sm-on'], f: 'smoothing-settings', li: 1 }),
  o(['t', 826, 350, 'Segment Length'], { d: ['sm-on', 'sm-fixed'] }), o(['ed', 959, 343, 57, 20, '0.075'], { d: ['sm-on', 'sm-fixed'], f: 'smoothing-settings', li: 2 }),
  o(['cb', 820, 382, 'Shift points randomly along toolpath', false], { d: ['sm-on'], f: 'smoothing-settings', li: 3 }),
  o(['cb', 820, 414, 'Minimize number of points', false], { d: ['sm-on'], f: 'smoothing-settings', li: 4 }),
  o(['cb', 820, 447, 'Present arcs as line segments', false], { d: ['sm-on'], f: 'smoothing-settings', li: 5 }),
  o(['gb', 805, 475, 292, 65, 'Override Arc Feed Rate'], { cb: false, cbid: 'afr-on' }),
  o(['t', 821, 495, 'Max ID decrease'], { f: 'arc-feed-override', li: 1 }), o(['ed', 950, 490, 55, 19, '0.0'], { d: ['afr-on'], f: 'arc-feed-override', li: 1 }),
  ['t', 1013, 495, '%'], o(['ed', 1030, 490, 59, 19, '3060.04'], { dis: true, f: 'arc-feed-override', li: 1 }),
  o(['t', 821, 523, 'Max OD increase'], { f: 'arc-feed-override', li: 2 }), o(['ed', 950, 517, 55, 19, '0.0'], { d: ['afr-on'], f: 'arc-feed-override', li: 2 }),
  ['t', 1013, 523, '%'], o(['ed', 1030, 517, 59, 19, '3060.04'], { dis: true, f: 'arc-feed-override', li: 2 }),
  o(['cb', 811, 561, 'Output 3D arc entry motion', true], { f: 'arc-entry-3d' }),
];

// ── Planes
const planeCol = (x, title, lx, ex, bx) => [
  ['gb', x, 171, 175, 313, title], o(['im', x + 7, 196, 157, 22, I('pl-top')], { f: 'planes' }),
  o(['t', x + 70, 238, 'Origin'], { f: 'origin' }),
  ...[['X', 267, 261], ['Y', 302, 296], ['Z', 337, 331]].flatMap(([a, ty, ey]) => [['t', lx, ty, a], o(['ed', ex, ey, 58, 21, '0.0'], { yel: true, f: 'origin' })]),
  o(['ib', bx, 371, 26, 26, I('pl-view')], { f: 'planes', label: 'Select plane' }),
  o(['ib', bx + 38, 371, 27, 26, I('pl-move')], { f: 'origin', label: 'Select origin' }),
];
const planes = [
  ...planeCol(466, 'Working coordinate system', 511, 534, 519),
  ...planeCol(690, 'Tool plane', 736, 759, 744),
  ...planeCol(914, 'Comp / construction plane', 961, 984, 969),
  ...[651, 876].flatMap((x) => [o(['ib', x, 251, 26, 26, I('pl-r')], { f: 'planes', label: 'Copy to the right' }), o(['ib', x, 298, 26, 26, I('pl-l')], { f: 'planes', label: 'Copy to the left' })]),
  ['gb', 695, 420, 160, 58, 'Work Offset'],
  o(['rb', 704, 433, 'Manual', false], { g: 'wo', id: 'wo-man', f: 'work-offset' }), o(['t', 808, 436, '-1'], { d: ['wo-man'], f: 'work-offset' }),
  o(['rb', 704, 455, 'Automatic', true], { g: 'wo', id: 'wo-auto', f: 'work-offset', li: 1 }),
];

// ── Coolant (the second drop-down: before / with / after the move — names to check)
const COOL = [['Off', 'off'], ['On', 'on'], ['Ignore', 'ign']];
const coolant = [
  ...['Flood', 'Mist', 'Thru-tool', ...[1, 2, 3, 4, 5, 6, 7].map((n) => `Custom option ${n}`)].flatMap((l, i) => {
    const y = 196 + i * 26, k = `cool-${i}`, std = i < 3;
    return [o(['t', 631, y + 6, l], { dis: !std, f: 'coolant', li: Math.min(i, 3) }),
      o(['co', 760, y, 71, 20, std ? 'Off' : ''], std ? { id: k, opts: COOL.map(([t, v]) => [t, `${k}-${v}`]), f: 'coolant', li: i } : { dis: true, f: 'coolant', li: 3 }),
      o(['co', 850, y, 70, 20, std ? 'With' : ''], std ? { id: k + 'w', opts: [['Before', 'before'], ['With', 'with'], ['After', 'after']], d: [k + '-on'], f: 'coolant', li: i, label: `${l}: when the code goes out` } : { dis: true, f: 'coolant', li: 3, label: `${l}: when the code goes out` })];
  }),
];

// ── Canned Text
const canned = [
  o(['t', 463, 101, 'Canned text options:'], { f: 'canned-text' }),
  o(['im', 462, 115, 251, 444, I('can-list')], { f: 'canned-lists', li: 7 }),
  o(['bt', 732, 247, 87, 26, 'Add before'], { f: 'canned-text', li: 4 }), o(['bt', 732, 289, 87, 26, 'Add with'], { f: 'canned-text', li: 4 }),
  o(['bt', 732, 331, 87, 26, 'Add after'], { f: 'canned-text', li: 4 }), o(['bt', 732, 374, 87, 26, 'Remove'], { dis: true, f: 'canned-text', li: 4 }),
  ...[['before', 101, 115], ['with', 263, 276], ['after', 425, 439]].flatMap(([w, ty, by]) => [
    o(['t', 838, ty, `Selected ${w} text:`], { f: 'canned-text', li: 1 }), ['t', 1003, ty, '0'],
    o(['im', 838, by, 252, 136, I('can-sel')], { f: 'canned-text', li: 8 })]),
  o(['t', 838, 588, '0 of 20 entries'], { f: 'canned-text', li: 3 }),
];

// ── Misc Values (all grey while "Automatically set to post values" is ticked)
const INTS = ['Work Coordinates [0-1=G92, 2=G54\'s]', 'Absolute/Incremental, top level [0=ABS, 1=INC]', 'Reference Return [0=G28, 1=G30]', ...[4, 5, 6, 7, 8, 9, 10].map((n) => `Misc. Integer [${n}]`)];
const misc = [
  ['gb', 464, 101, 316, 295, 'Integers'], ['gb', 788, 101, 308, 295, 'Reals'],
  ...INTS.flatMap((l, i) => { const y = [122, 150, 180, 207, 235, 266, 293, 323, 350, 383][i];
    return [o(['t', 475, y, l], { d: ['!misc-auto'], f: 'misc-values', li: i < 3 ? 3 : 2 }), o(['ed', 685, y - 4, 59, 19, i === 0 ? '2' : '0'], { d: ['!misc-auto'], f: 'misc-values', li: i < 3 ? 3 : 2 })]; }),
  ...[120, 149, 174, 206, 233, 266, 295, 324, 354, 380].flatMap((y, i) => [
    o(['t', 799, y, `Misc. Real [${i + 1}]`], { d: ['!misc-auto'], f: 'misc-values', li: 2 }), o(['ed', 1010, y - 2, 58, 19, '0.0'], { d: ['!misc-auto'], f: 'misc-values', li: 2 })]),
  o(['cb', 479, 420, 'Automatically set to', true], { id: 'misc-auto', f: 'misc-values', li: 11 }), o(['t', 495, 435, 'post values when'], { f: 'misc-values', li: 11 }), o(['t', 495, 448, 'posting'], { f: 'misc-values', li: 11 }),
  o(['bt', 615, 426, 115, 22, 'Set to post values'], { d: ['!misc-auto'], f: 'misc-values', li: 11 }),
  o(['bt', 741, 426, 115, 22, 'Set to Op Defaults'], { d: ['!misc-auto'], f: 'misc-values', li: 11 }),
];

// ── Axis Combination, Rotary Axis Control
const axisComb = [o(['im', 577, 92, 397, 340, I('axis-list')], { f: 'axis-combination' })];
const rotary = [
  ['gb', 583, 105, 387, 105, 'Rotation type'],
  ...[['No rotation', 'rot-none', 121], ['Rotary axis positioning', 'rot-pos', 145], ['3 axis', 'rot-3', 168], ['Axis substitution', 'rot-sub', 190]]
    .map(([l, id, y], i) => o(['rb', 606, y, l, i === 0], { g: 'rot', id, f: 'rotation-type', li: i })),
  ['gb', 583, 229, 387, 54, 'Rotary axis'],
  ...[['Rotate about X axis', 'rx', 606], ['Rotate about Y axis', 'ry', 727], ['Rotate about Z axis', 'rz', 847]]
    .map(([l, id, x]) => o(['rb', x, 254, l, id === 'rz'], { g: 'rax', id, d: ['!rot-none'], f: 'rotary-axis', li: 1 })),
  ['gb', 583, 302, 387, 238, 'Axis substitution'],
  o(['rb', 606, 323, 'Substitute X axis', false], { g: 'rsub', id: 'rsx', d: ['rot-sub'], f: 'rotary-axis', li: 4 }),
  o(['rb', 741, 323, 'Substitute Y axis', true], { g: 'rsub', id: 'rsy', d: ['rot-sub'], f: 'rotary-axis', li: 4 }),
  ['gb', 610, 351, 333, 94, 'Rotation direction'],
  o(['im', 630, 360, 118, 53, I('rot-cw')], { f: 'rotary-axis', li: 6 }), o(['im', 797, 360, 115, 53, I('rot-ccw')], { f: 'rotary-axis', li: 6 }),
  o(['rb', 668, 421, 'CW', false], { g: 'rdir', id: 'rcw', d: ['rot-sub'], f: 'rotary-axis', li: 6 }),
  o(['rb', 833, 421, 'CCW', true], { g: 'rdir', id: 'rccw', d: ['rot-sub'], f: 'rotary-axis', li: 6 }),
  o(['t', 696, 468, 'Rotary diameter'], { d: ['rot-sub'], f: 'rotary-axis', li: 8 }), o(['ed', 796, 461, 59, 19, '0.0'], { d: ['rot-sub'], f: 'rotary-axis', li: 8 }),
  o(['cb', 697, 496, 'Unroll', true], { id: 'unroll', d: ['rot-sub'], f: 'rotary-axis', li: 10 }),
  o(['t', 696, 520, 'Unroll tolerance'], { d: ['rot-sub', 'unroll'], f: 'rotary-axis', li: 11 }), o(['ed', 796, 515, 59, 19, '0.01'], { d: ['rot-sub', 'unroll'], f: 'rotary-axis', li: 11 }),
];

export const contour = {
  title: '2D Toolpaths - Contour',
  img: { icon: I('frame-icon'), toolbar: I('frame-toolbar'), ok: I('frame-ok'), cancel: I('frame-cancel'), add: I('frame-add'), help: I('frame-help') },
  start: 'contour/cut',
  // field → guide parameter it belongs to (field id, or field:label index); anything not listed is matched by name
  guide: {
    'tool-number': 'tool-number', 'length-offset': 'tool-number', 'diameter-offset': 'tool-number',
    'feed-rate': 'speeds-feeds', fpt: 'speeds-feeds', 'spindle-speed': 'speeds-feeds', cs: 'speeds-feeds', rctf: 'speeds-feeds',
    'plunge-rate': 'plunge-retract', 'retract-rate': 'plunge-retract', 'tool-name': 'tool-name-dia', 'tool-diameter': 'tool-name-dia', 'corner-radius': 'tool-name-dia',
    'tool-comment': 'tool-comment', 'to-batch': 'tool-comment', 'tool-list': 'tool-filter', 'select-library-tool': 'tool-filter',
    'holder-list': 'holder-pick', 'holder-list:6': 'holder-stickout', 'holder-list:7': 'holder-stickout', 'holder-list:8': 'holder-stickout',
    'comp-dir': 'comp-direction', 'roll-corners': 'roll-corners', 'internal-corner': 'corner-radii', 'external-corner': 'corner-radii', 'optimize-comp': 'optimize-comp',
    'stock-walls': 'stock-walls', 'stock-floors': 'stock-walls', 'maintain-sharp': 'stock-walls', 'infinite-look': 'look-ahead',
    'chamfer-width': 'chamfer', 'chamfer-offsets': 'chamfer', 'ramp-motion': 'ramp', 'one-way-ramp': 'ramp', 'final-depth-pass': 'ramp', 'linearize-helix': 'linearize-helix',
    'remach-from': 'remachining', 'remach-clearance': 'remach-contour-fields', 'remach-tol': 'remach-contour-fields', 'display-stock': 'remach-contour-fields',
    'oscillate:0': 'oscillate', 'oscillate:1': 'oscillate', 'oscillate:2': 'oscillate-fields', 'oscillate:3': 'oscillate-fields',
    'ref-retract': 'ref-points', 'cut-tolerance': 'total-tolerance', 'line-arc-tol': 'total-tolerance', 'smoothing-tol': 'total-tolerance',
    'line-arc-filter': 'arc-filtering', 'arc-filter-radius': 'one-way-filter', 'smoothing-settings': 'smoothing', 'arc-feed-override': 'arc-feed', 'arc-entry-3d': 'linking-arc-tol',
    'depth-cuts|ovr-feed': 'finish-cuts', 'depth-cuts|override-feed-speed': 'finish-cuts',
    'multi-passes|ovr-feed': 'apply-all-finish', 'multi-passes|override-feed-speed': 'apply-all-finish', 'multi-passes|keep-tool-down': 'mp-keep-down', 'mp-rough': 'rough-passes',
    'finish-at:3': 'finish-add-between', 'finish-at:4': 'finish-add-between', 'mp-after-all:1': 'spring-after', 'mp-after-all:2': 'spring-after',
    'adjust-start-end': 'adjust-start', 'lead-entry-exit': 'copy-lead', 'lead-ramp:1': 'ramp-angle',
    'tabs:2': 'tab-count', 'tabs:3': 'tab-count', 'tabs:4': 'small-shapes', 'tabs:5': 'small-shapes',
    ...Object.fromEntries([6, 7, 8, 9, 10, 11, 12].map((i) => [`tabs:${i}`, 'tab-manual'])),
    'tab-motion:6': 'tab-feed-plane', 'tab-motion:7': 'tab-feed-plane', 'tab-motion:8': 'tab-feed-plane', 'tab-cutoff:4': 'cut-tabs-first-finish',
    'chain-geometry': 'chaining', origin: 'wcs-tool-comp', planes: 'wcs-tool-comp', 'canned-text': 'canned', 'canned-lists': 'canned', 'misc-values': 'misc', 'rotation-type': 'rotary', 'rotary-axis': 'rotary',
  },
  tool: { d: 20, z: 4 }, // flutes: the Mill Default flat end mill (to check) — used to keep feed / FPT / CS linked
  open: ['contour/cut', 'common/linking', 'axis'],
  // d: depth in the tree, kids: has children, parent: key of the row it hangs under, dis: state key that turns the red mark off
  tree: [
    { l: 'Toolpath Type', k: 'contour/type', d: 0 },
    { l: 'Tool', k: 'common/tool', d: 0 },
    { l: 'Holder', k: 'common/holder', d: 0 },
    { l: '', d: 0 },
    { l: 'Cut Parameters', k: 'contour/cut', d: 0, kids: true },
    { l: 'Depth Cuts', k: 'contour/depth', d: 1, parent: 'contour/cut', dis: 'depth-on' },
    { l: 'Lead In/Out', k: 'contour/lead', d: 1, parent: 'contour/cut', dis: 'lead-on' },
    { l: 'Multi Passes', k: 'contour/multi', d: 1, parent: 'contour/cut', dis: 'multi-on' },
    { l: 'Tabs', k: 'contour/tabs', d: 1, parent: 'contour/cut', kids: true, dis: 'tabs-on' },
    { l: 'Tab Cutoff', k: 'contour/tab-cutoff', d: 2, parent: 'contour/tabs' },
    { l: 'Linking Parameters', k: 'common/linking', d: 0, kids: true },
    { l: 'Home / Ref. Points', k: 'common/home', d: 1, parent: 'common/linking' },
    { l: '', d: 0 },
    { l: 'Arc Filter / Tolerance', k: 'common/arc-filter', d: 0 },
    { l: 'Planes', k: 'common/planes', d: 0 },
    { l: 'Coolant', k: 'common/coolant', d: 0 },
    { l: 'Canned Text', k: 'common/canned-text', d: 0 },
    { l: 'Misc Values', k: 'common/misc-values', d: 0 },
    { l: 'Axis Control', k: 'axis', d: 0, kids: true },
    { l: 'Axis Combination', k: 'common/axis-combination', d: 1, parent: 'axis' },
    { l: 'Rotary Axis Control', k: 'common/rotary-axis', d: 1, parent: 'axis' },
  ],
  qv: [['Tool', 'FLAT END MILL - 20'], ['Tool Diameter', '20'], ['Corner Radius', '0'], ['Feed Rate', '3060.04'], ['Spindle Speed', '10790'], ['Coolant', 'Off'],
    ['Tool Length', '40'], ['Length Offset', '223'], ['Diameter Offset', '223'], ['Cplane / Tplane', 'Top'], ['Axis Combination', 'Default (1)']],
  state: { 'opt-comp': true, 'comp-type': 'computer', 'comp-dir': 'left', 'tip-comp': 'tip', roll: 'sharp', 'look-ahead': true, ctype: '2d', zmode: 'z2d', 'ch-off': 'ch-bottom',
    'ramp-by': 'ramp-angle', linearize: true, remach: 'rm-prev', osc: 'osc-lin',
    'lead-on': true, 'entry-on': true, 'exit-on': true, 'lead-mid': true, 'lead-gouge': true, 'en-line': 'tangent', 'ex-line': 'tangent', 'en-adjm': 'en-ext', 'ex-adjm': 'ex-ext',
    'dc-order': 'dc-by-contour', 'dc-subm': 'dc-inc', 'dc-dir': 'dc-down',
    'mp-when': 'all', 'mp-add': 'mp-between', 'mp-order': 'mp-by-contour', 'mp-dir': 'mp-oneway',
    'tab-pos': 'tab-auto', 'tab-count': 'tab-max', 'tab-shape': 'tab-all', 'tab-sqp': 'tab-midp', 'tab-mo': 'tab-partial', 'tab-mv': 'tab-ramp', tc: 'tc-all',
    'retract-on': true, 'spin-dir': 'cw', 'rapid-retract': true, wo: 'wo-auto', rot: 'rot-none', rax: 'rz', rsub: 'rsy', rdir: 'rccw', unroll: true, 'misc-auto': true,
    'ref-appr-m': 'ref-appr-abs', 'ref-retr-m': 'ref-retr-abs', 'laf-t': 'laf-max', 'cool-0': 'cool-0-off', 'cool-1': 'cool-1-off', 'cool-2': 'cool-2-off', 'cool-0w': 'with', 'cool-1w': 'with', 'cool-2w': 'with', 'clear-mode': 'abs', 'retract-mode': 'inc', 'feed-mode': 'inc', 'top-mode': 'abs', 'depth-mode': 'inc' },
  optionText: Object.fromEntries(CONTOUR_TYPE.map(([t, v]) => [v, t])),
  pages: {
    'contour/cut': { key: 'contour/cut', variant: 'ctype', items: cut },
    'contour/type': { key: 'contour/type', items: type },
    'common/tool': { key: 'common/tool', items: tool },
    'common/holder': { key: 'common/holder', items: holder },
    'contour/depth': { key: 'contour/depth', items: depth },
    'contour/lead': { key: 'contour/lead', items: lead },
    'contour/multi': { key: 'contour/multi', items: multi },
    'contour/tabs': { key: 'contour/tabs', items: tabs },
    'contour/tab-cutoff': { key: 'contour/tab-cutoff', items: tabCut },
    'common/linking': { key: 'common/linking', items: linking },
    'common/home': { key: 'common/home', items: home },
    'common/arc-filter': { key: 'common/arc-filter', items: arcF },
    'common/planes': { key: 'common/planes', items: planes },
    'common/coolant': { key: 'common/coolant', items: coolant },
    'common/canned-text': { key: 'common/canned-text', items: canned },
    'common/misc-values': { key: 'common/misc-values', items: misc },
    'common/axis-combination': { key: 'common/axis-combination', items: axisComb },
    'common/rotary-axis': { key: 'common/rotary-axis', items: rotary },
  },
};
