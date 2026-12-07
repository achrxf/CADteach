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
  ['t', 487, 123, 'Compensation type'], o(['co', 631, 119, 108, 20, ''], { id: 'comp-type', opts: COMP_TYPE }),
  ['t', 487, 162, 'Compensation direction'], o(['co', 631, 157, 70, 20, ''], { id: 'comp-dir', opts: [['Left', 'left'], ['Right', 'right']] }),
  ['t', 487, 201, 'Tip compensation'], o(['co', 631, 196, 70, 20, ''], { id: 'tip-comp', opts: [['Tip', 'tip'], ['Center', 'center']] }),
  ['im', 726, 145, 40, 72, I('contour-comp')],
  o(['cb', 487, 226, 'Optimize cutter comp in control', true], { id: 'opt-comp', d: ['!comp-off'], dis: true }),
  ['t', 487, 249, 'Roll cutter'], ['t', 487, 262, 'around corners'],
  o(['co', 631, 252, 70, 20, ''], { id: 'roll', opts: [['None', 'none'], ['Sharp', 'sharp'], ['All', 'all']] }),
  o(['cb', 487, 282, 'Infinite look ahead', true], { id: 'look-ahead' }),
  ['t', 487, 305, 'Internal corner'], ['t', 487, 318, 'rounding radius'], o(['ed', 631, 303, 58, 21, '0.0'], { yel: true, id: 'int-rad' }),
  ['t', 487, 344, 'External corner'], ['t', 487, 357, 'break radius'], o(['ed', 631, 342, 58, 21, '0.0'], { yel: true, id: 'ext-rad' }),
  ['t', 487, 385, 'Maximum depth variance'], o(['ed', 631, 379, 58, 21, '0.05'], { dis: true }),
  ['t', 487, 447, 'Stock to leave on walls'], o(['ed', 631, 446, 58, 21, '0.0'], { yel: true, id: 'stock-walls' }),
  ['im', 696, 452, 96, 72, I('contour-stock')],
  o(['cb', 487, 485, 'Maintain sharp corners', false], { dis: true }),
  ['t', 487, 515, 'Stock to leave on floors'], o(['ed', 631, 516, 58, 21, '0.0'], { yel: true, id: 'stock-floors' }),
  // right column: Contour type picks what is under it
  ['t', 798, 136, 'Contour type'], o(['co', 879, 130, 166, 21, ''], { id: 'ctype', opts: CONTOUR_TYPE, f: 'contour-type' }),
  // 2D
  o(['rb', 815, 174, '2D', true], { g: 'zmode', id: 'z2d', dis: true, sh: ['ctype', '2d'] }),
  o(['im', 893, 178, 178, 130, I('contour-2d')], { sh: ['ctype', '2d'] }),
  o(['rb', 815, 356, '3D', false], { g: 'zmode', id: 'z3d', dis: true, sh: ['ctype', '2d'] }),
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
  o(['ed', 990, 270, 60, 21, '10.0'], { yel: true, sh: ['ctype', 'oscillate'] }),
  o(['ed', 912, 427, 61, 21, '50.0'], { yel: true, sh: ['ctype', 'oscillate'] }),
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
    o(['t', E(481), 253, 'Ramp angle'], { d: d() }), o(['ed', side === 'entry' ? 632 : 1013, 248, 58, 21, '3.0'], { dis: true }),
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
  ['t', 507, 213, 'Number'], o(['ed', 688, 207, 58, 21, '0'], { yel: true, d: md() }),
  ['t', 507, 241, 'Spacing'], o(['ed', 688, 236, 58, 21, '0.5'], { yel: true, d: md() }),
  ['t', 507, 271, 'Spring passes'], o(['ed', 688, 265, 58, 21, '0'], { yel: true, d: md() }),
  o(['cb', 523, 295, 'Apply to all finish passes', true], { dis: true }),
  o(['gb', 505, 322, 242, 64, 'Override Feed Speed'], { d: md() }),
  o(['cb', 513, 336, 'Feed rate', false], { id: 'mp-feed', d: md() }), o(['ed', 673, 330, 58, 21, '3060.044'], { yel: true, d: md('mp-feed') }),
  o(['cb', 513, 364, 'Spindle speed', false], { id: 'mp-spin', d: md() }), o(['ed', 673, 359, 58, 21, '10790'], { yel: true, d: md('mp-spin') }),
  o(['gb', 501, 413, 256, 81, 'Finish passes'], { d: md() }),
  o(['co', 507, 425, 240, 20, ''], { id: 'mp-when', opts: [['All depths', 'all'], ['Final depth', 'final']], d: md() }),
  o(['rb', 513, 451, 'Add between', true], { g: 'mp-add', id: 'mp-between', d: md() }), o(['ed', 688, 447, 58, 21, '0'], { yel: true, d: md('mp-between') }),
  o(['rb', 513, 477, 'Per number of', false], { g: 'mp-add', id: 'mp-per', d: md() }), o(['ed', 688, 475, 58, 21, '0'], { yel: true, d: md('mp-per') }),
  o(['cb', 505, 506, 'Keep tool down', false], { d: md() }),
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
  o(['cb', 660, 127, 'Cut tabs with first finish pass', false], { d: td() }),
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

export const contour = {
  title: '2D Toolpaths - Contour',
  img: { icon: I('frame-icon'), toolbar: I('frame-toolbar'), ok: I('frame-ok'), cancel: I('frame-cancel'), add: I('frame-add'), help: I('frame-help') },
  start: 'contour/cut',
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
    'retract-on': true, 'clear-mode': 'abs', 'retract-mode': 'inc', 'feed-mode': 'inc', 'top-mode': 'abs', 'depth-mode': 'inc' },
  optionText: Object.fromEntries(CONTOUR_TYPE.map(([t, v]) => [v, t])),
  pages: {
    'contour/cut': { key: 'contour/cut', variant: 'ctype', items: cut },
    'contour/type': { key: 'contour/type', shot: true },
    'common/tool': { key: 'common/tool', shot: true },
    'common/holder': { key: 'common/holder', shot: true },
    'contour/depth': { key: 'contour/depth', items: depth },
    'contour/lead': { key: 'contour/lead', items: lead },
    'contour/multi': { key: 'contour/multi', items: multi },
    'contour/tabs': { key: 'contour/tabs', items: tabs },
    'contour/tab-cutoff': { key: 'contour/tab-cutoff', items: tabCut },
    'common/linking': { key: 'common/linking', items: linking },
    'common/home': { key: 'common/home', shot: true },
    'common/arc-filter': { key: 'common/arc-filter', shot: true },
    'common/planes': { key: 'common/planes', shot: true },
    'common/coolant': { key: 'common/coolant', shot: true },
    'common/canned-text': { key: 'common/canned-text', shot: true },
    'common/misc-values': { key: 'common/misc-values', shot: true },
    'common/axis-combination': { key: 'common/axis-combination', shot: true },
    'common/rotary-axis': { key: 'common/rotary-axis', shot: true },
  },
};
