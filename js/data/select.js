// How you select the geometry for each toolpath. Every guide has a drawing (scene) you click on in
// the right order, the dialog it happens in, the real clicks in Mastercam 2025, and the traps.
// Dialog and button names come from shop use and the 2025 captures.

// ---------------------------------------------------------------- geometry helpers (screen units, y down)
export const rr = (x0, y0, x1, y1, r, n = 6) => {
  // rounded rectangle, clockwise on screen, starting at the middle of the top edge
  const p = [], arc = (cx, cy, a0) => { for (let i = 0; i <= n; i++) { const a = a0 + (i / n) * (Math.PI / 2); p.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); } };
  for (let x = (x0 + x1) / 2; x < x1 - r; x += 12) p.push([x, y0]);
  arc(x1 - r, y0 + r, -Math.PI / 2);
  for (let y = y0 + r + 12; y < y1 - r; y += 12) p.push([x1, y]);
  arc(x1 - r, y1 - r, 0);
  for (let x = x1 - r - 12; x > x0 + r; x -= 12) p.push([x, y1]);
  arc(x0 + r, y1 - r, Math.PI / 2);
  for (let y = y1 - r - 12; y > y0 + r; y -= 12) p.push([x0, y]);
  arc(x0 + r, y0 + r, Math.PI);
  for (let x = x0 + r + 12; x < (x0 + x1) / 2; x += 12) p.push([x, y0]);
  return p;
};
export const circ = (cx, cy, r, n = 32, ccw = false) => { const p = []; for (let i = 0; i < n; i++) { const a = (ccw ? -1 : 1) * (i / n) * Math.PI * 2 - Math.PI / 2; p.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); } return p; };
const ccwr = (pts) => [pts[0], ...pts.slice(1).reverse()];
const line = (a, b, n = 8) => Array.from({ length: n + 1 }, (_, i) => [a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n]);
export const curve = (f, n = 30) => Array.from({ length: n + 1 }, (_, i) => f(i / n));
export const obround = (x0, x1, y, r) => {
  const p = [];
  for (let x = x0; x <= x1; x += 10) p.push([x, y - r]);
  for (let i = 0; i <= 8; i++) { const a = -Math.PI / 2 + (i / 8) * Math.PI; p.push([x1 + r * Math.cos(a), y + r * Math.sin(a)]); }
  for (let x = x1; x >= x0; x -= 10) p.push([x, y + r]);
  for (let i = 0; i <= 8; i++) { const a = Math.PI / 2 + (i / 8) * Math.PI; p.push([x0 + r * Math.cos(a), y + r * Math.sin(a)]); }
  return p;
};

// ---------------------------------------------------------------- scenes
const plateDecor = `<rect x="14" y="14" width="392" height="232" rx="16" class="ss-part"/>`;
const plate = {
  decor: plateDecor,
  ents: {
    outer: { pts: ccwr(rr(20, 20, 400, 240, 14)), closed: true, label: [26, 254, 'outside outline'], why: 'That is the outside outline.' },
    pocket: { pts: rr(50, 50, 210, 200, 10), closed: true, label: [56, 44, 'pocket wall'], why: 'That is the pocket wall.' },
    island: { pts: circ(130, 125, 26), closed: true, label: [110, 165, 'island'], why: 'That is the island inside the pocket.' },
    slot: { pts: obround(256, 364, 62, 12), closed: true, label: [262, 40, 'slot'], why: 'That is the slot.' },
    bore: { pts: circ(310, 165, 22), closed: true, center: [310, 165], label: [286, 198, 'Ø44 bore'], why: 'That is the big bore.' },
    h1: { pts: circ(250, 110, 6, 16), closed: true, center: [250, 110], noArrow: true, why: 'A small hole.' },
    h2: { pts: circ(370, 110, 6, 16), closed: true, center: [370, 110], noArrow: true, why: 'A small hole.' },
    h3: { pts: circ(250, 220, 6, 16), closed: true, center: [250, 220], noArrow: true, why: 'A small hole.' },
    h4: { pts: circ(370, 220, 6, 16), closed: true, center: [370, 220], noArrow: true, why: 'A small hole.' },
  },
};
const holes = ['h1', 'h2', 'h3', 'h4'];

const peel = {
  decor: `<rect x="20" y="40" width="380" height="180" class="ss-part"/><path d="M30,96 C120,76 220,130 390,104 L390,156 C220,182 120,128 30,148Z" class="ss-cut"/>`,
  ents: {
    wallA: { pts: curve((t) => [30 + t * 360, 96 - 20 * Math.sin(t * Math.PI) + 8 * t]), label: [34, 88, 'wall 1'] },
    wallB: { pts: curve((t) => [30 + t * 360, 148 - 20 * Math.sin(t * Math.PI) + 8 * t]), label: [34, 168, 'wall 2'] },
    edge: { pts: line([20, 220], [400, 220]), why: 'That is the stock edge, not a wall of the channel.' },
  },
};

const sweep2d = {
  decor: `<text x="20" y="22" class="ss-lab">Front view (section)</text><text x="160" y="22" class="ss-lab">Top view</text><path d="M20,40V200M20,200H130" class="ss-faint-line"/>`,
  ents: {
    across: { pts: curve((t) => { const a = t * Math.PI / 2; return [40 + 50 * (1 - Math.cos(a)), 60 + 50 * Math.sin(a)]; }), label: [26, 128, 'profile (across)'] },
    along: { pts: rr(170, 50, 400, 230, 28), closed: true, label: [176, 246, 'outline (along)'] },
  },
};
const sweep3d = {
  decor: '',
  ents: {
    along: { pts: curve((t) => [60 + t * 330, 170 - 60 * Math.sin(t * Math.PI * 1.2)]), label: [300, 200, 'path (along)'] },
    across: { pts: curve((t) => [60 + 22 * Math.cos(Math.PI * t), 170 + 22 * Math.sin(Math.PI * t) * 0.6]), label: [20, 214, 'profile (across)'] },
  },
};
const revolve = {
  decor: '',
  ents: {
    profile: { pts: curve((t) => [60 + t * 300, 140 - 70 * Math.sqrt(Math.max(0, 1 - (2 * t - 1) ** 2)) * 0.8 - 20]), label: [150, 40, 'profile'] },
    axis: { pts: line([40, 140], [380, 140]), label: [384, 144, 'axis'], noArrow: true },
  },
};
// Lofted sections are drawn in an oblique view: section i lies in a vertical plane at X = (i-1)*120.
export const loftProj = (X, Y, Z) => [60 + X + Y * 0.77, 200 - Y * 0.714 - Z];
export const loftH = [58, 76, 94];
export const loftSec = (i, t) => [(i - 1) * 120, 70 * t, loftH[i - 1] * Math.sin(t * Math.PI)];
const loft = {
  decor: '',
  ents: Object.fromEntries([1, 2, 3].map((i) => [`s${i}`, {
    pts: curve((t) => loftProj(...loftSec(i, t))),
    label: [56 + (i - 1) * 120, 222, `section ${i}`],
  }])),
};
const ruled = {
  decor: '',
  ents: {
    c1: { pts: curve((t) => [40 + t * 340, 200 + 10 * Math.sin(t * Math.PI * 2)]), label: [40, 224, 'chain 1'] },
    c2: { pts: curve((t) => [80 + t * 260, 70 + 30 * Math.sin(t * Math.PI)]), label: [80, 50, 'chain 2'] },
  },
};
const coons = {
  decor: '',
  ents: {
    a1: { pts: curve((t) => [60 + t * 300, 60 + 20 * Math.sin(t * Math.PI)]), label: [180, 50, 'along 1'] },
    a2: { pts: curve((t) => [50 + t * 320, 210 - 15 * Math.sin(t * Math.PI)]), label: [180, 230, 'along 2'] },
    c1: { pts: curve((t) => [60 - 10 * t + 8 * Math.sin(t * Math.PI), 60 + t * 150]), label: [14, 140, 'across 1'] },
    c2: { pts: curve((t) => [360 + 10 * t - 10 * Math.sin(t * Math.PI), 60 + t * 150]), label: [372, 140, 'across 2'] },
  },
};
const chamfer = {
  decor: `<rect x="20" y="20" width="380" height="220" rx="4" class="ss-part"/><rect x="60" y="60" width="160" height="140" rx="10" class="ss-cut"/><rect x="250" y="60" width="120" height="100" rx="6" class="ss-boss"/>`,
  ents: {
    outerEdge: { pts: rr(20, 20, 400, 240, 4), closed: true, label: [24, 254, 'outside top edge'], why: 'That is the outside top edge.' },
    pocketEdge: { pts: rr(60, 60, 220, 200, 10), closed: true, label: [64, 54, 'pocket top edge'], why: 'That is the top edge of the pocket.' },
    pocketFloor: { pts: rr(70, 70, 210, 190, 4), closed: true, faint: true, label: [92, 140, 'pocket floor edge'], why: 'That edge is at the bottom of the pocket: a chamfer mill there would cut into the floor.' },
    bossEdge: { pts: rr(250, 60, 370, 160, 6), closed: true, label: [254, 176, 'boss top edge'], why: 'That is the top edge of the boss.' },
  },
};

// Letters made with Create Letters: each closed letter is one chain.
const L = (pts) => pts;
const engraveScene = {
  decor: `<rect x="14" y="14" width="392" height="232" rx="6" class="ss-part"/>`,
  ents: {
    lM: { pts: L([[60, 190], [60, 70], [82, 70], [110, 130], [138, 70], [160, 70], [160, 190], [142, 190], [142, 108], [118, 160], [102, 160], [78, 108], [78, 190]]), closed: true, label: [62, 210, 'letter M'], why: 'Letter M.' },
    lC: { pts: [...curve((t) => { const a = Math.PI * (0.25 + 1.5 * t); return [250 + 60 * Math.cos(a), 130 - 60 * Math.sin(a)]; }, 24), ...curve((t) => { const a = Math.PI * (1.75 - 1.5 * t); return [250 + 42 * Math.cos(a), 130 - 42 * Math.sin(a)]; }, 18)], closed: true, label: [220, 210, 'letter C'], why: 'Letter C.' },
    lDot: { pts: circ(345, 175, 14, 20), closed: true, center: [345, 175], label: [328, 210, 'dot'], why: 'The dot.' },
    edge: { pts: ccwr(rr(20, 20, 400, 240, 6)), closed: true, why: 'That is the part outline, not a letter.' },
  },
};

// ---------------------------------------------------------------- 3D parts (top views; faces are picked, not lines)
// A drafted core on a floor, with a small pad already finished, seen from the top. Heights in mm (Z0 = floor):
// core top Z40 (150..270 × 85..175), its foot 120..300 × 60..200 (draft walls), pad 330..380 × 180..225 at Z10.
export const CORE = { top: [150, 85, 270, 175], foot: [120, 60, 300, 200], pad: [330, 180, 380, 225], h: 40, padH: 10, stock: [20, 20, 400, 240] };
export const coreH = (x, y) => {
  const ax = (Math.abs(x - 210) - 60) / 30, ay = (Math.abs(y - 130) - 45) / 25;
  const t = Math.max(ax, ay);
  if (t < 1) return CORE.h * (1 - Math.max(0, t));
  if (x >= 330 && x <= 380 && y >= 180 && y <= 225) return CORE.padH;
  return 0;
};
const box = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const core = {
  faces: true,
  decor: '',
  ents: {
    floor: { face: true, shade: 'floor', pts: box(20, 20, 400, 240), holes: [box(120, 60, 300, 200), box(330, 180, 380, 225)], at: [60, 228], label: [26, 254, 'floor (Z0)'], why: 'That is the floor round the core.' },
    top: { face: true, shade: 'top', pts: box(150, 85, 270, 175), at: [176, 102], label: [176, 134, 'core top (Z40)'], why: 'That is the flat top of the core.' },
    wN: { face: true, shade: 'wN', pts: [[120, 60], [300, 60], [270, 85], [150, 85]], at: [210, 72], why: 'A draft wall of the core.' },
    wE: { face: true, shade: 'wE', pts: [[300, 60], [300, 200], [270, 175], [270, 85]], at: [285, 130], why: 'A draft wall of the core.' },
    wS: { face: true, shade: 'wS', pts: [[150, 175], [270, 175], [300, 200], [120, 200]], at: [210, 188], label: [168, 216, 'draft walls'], why: 'A draft wall of the core.' },
    wW: { face: true, shade: 'wW', pts: [[120, 60], [150, 85], [150, 175], [120, 200]], at: [135, 130], why: 'A draft wall of the core.' },
    pad: { face: true, shade: 'top', pts: box(330, 180, 380, 225), at: [355, 202], label: [300, 252, 'finished pad (Z10)'], why: 'That is the pad, already finished by an earlier op.' },
    bound: { pts: rr(96, 36, 324, 224, 12), closed: true, dash: true, label: [100, 30, 'boundary chain (Z0)'], why: 'That is the boundary chain drawn round the core.' },
    stockEdge: { pts: ccwr(box(20, 20, 400, 240)), closed: true, why: 'That is the outline of the stock.' },
    curve: { pts: curve((t) => [162 + t * 96, 130 + 24 * Math.sin(t * Math.PI * 2)]), label: [176, 112, 'curve to engrave'], why: 'That is the curve drawn over the core top.' },
    rail1: { pts: line([60, 36], [360, 36], 20), label: [300, 30, 'chain 1'], why: 'Chain 1.' },
    rail2: { pts: line([60, 224], [360, 224], 20), label: [300, 236, 'chain 2'], why: 'Chain 2.' },
  },
};
export const CORE_FACES = ['floor', 'top', 'wN', 'wE', 'wS', 'wW', 'pad'];
const coreAll = ['floor', 'top', 'wN', 'wE', 'wS', 'wW'];
const walls = ['wN', 'wE', 'wS', 'wW'];
// A round boss with a domed top (spherical cap, radius 90 at its foot, 36 high), on a floor.
export const DOME = { c: [210, 130], R: 90, h: 36 };
export const domeH = (x, y) => {
  const r = Math.hypot(x - DOME.c[0], y - DOME.c[1]); if (r >= DOME.R) return 0;
  const Rs = (DOME.R ** 2 + DOME.h ** 2) / (2 * DOME.h);
  return Math.sqrt(Rs * Rs - r * r) - (Rs - DOME.h);
};
const dome = {
  faces: true,
  decor: '',
  ents: {
    floor: { face: true, shade: 'floor', pts: box(20, 20, 400, 240), holes: [circ(210, 130, 90, 48)], at: [60, 228], label: [26, 254, 'floor (Z0)'], why: 'That is the floor round the dome.' },
    dome: { face: true, shade: 'dome', pts: circ(210, 130, 90, 48), at: [180, 120], label: [176, 104, 'domed top'], why: 'That is the domed top.' },
    centre: { pts: circ(210, 130, 3.5, 12), closed: true, center: [210, 130], noArrow: true, point: true, label: [218, 144, 'centre point'], why: 'That is the point at the centre of the dome.' },
    bound: { pts: circ(210, 130, 100, 48), closed: true, dash: true, label: [262, 30, 'boundary chain'], why: 'That is the boundary chain round the dome.' },
  },
};

export const scenes = { plate, peel, sweep2d, sweep3d, revolve, loft, ruled, coons, chamfer, engrave: engraveScene, core, dome };

// ---------------------------------------------------------------- guides
const CH = 'Chaining (Wireframe)';
const chainWhere = 'Opens by itself when you pick the toolpath from the gallery';
const real = (...s) => s;

export const selectGuides = {
  facing: {
    scene: 'plate', dialog: CH, where: chainWhere,
    roles: { a: 'Facing boundary' },
    steps: [
      { say: 'Click the outside outline of the part. Facing covers everything inside it, plus the overlap you set.', short: 'Pick the outside outline', pick: ['outer'], wrong: { pocket: 'Facing a pocket outline faces only inside the pocket. Pick the outside outline.' } },
      { say: 'Press OK. The Facing parameters open.', short: 'OK', btn: 'OK' },
    ],
    finish: 'Done: one closed chain. Facing runs past it by the Across / Along overlap.',
    real: real('Toolpaths tab → 2D gallery → Facing.', 'The Chaining dialog opens with Wireframe and Chain mode on.', 'Click the outside outline once: the whole loop highlights.', 'Click OK (green tick).'),
    tips: ['No outline drawn? Chain the stock outline, or draw a rectangle round the part on its own level.', 'Several faces at the same height can be one Facing: chain each outline before OK.'],
  },
  contour: {
    scene: 'plate', dialog: CH, where: chainWhere,
    roles: { a: 'Contour chain' },
    steps: [
      { say: 'Click the outside outline. The chain starts at the point nearest your click: click where you want the tool to come in.', short: 'Pick the outline where you want the start', pick: ['outer'] },
      { say: 'Look at the arrow: it runs counter-clockwise. For an outside wall with Compensation Left (climb milling) it must run clockwise. Press Reverse.', short: 'Reverse to make it clockwise', btn: 'Reverse' },
      { say: 'Arrow clockwise: tool on the outside, climb milling. Press OK.', short: 'OK', btn: 'OK' },
    ],
    finish: 'Done: outside wall, clockwise, Compensation Left = climb. An inside wall would go counter-clockwise.',
    real: real('Toolpaths → 2D → Contour.', 'In Chaining, click the outline near where you want the tool to enter.', 'Check the arrow. Reverse flips it; Start/End lets you drag the start point.', 'OK.'),
    tips: ['Outside wall: clockwise. Inside wall: counter-clockwise. Both with Compensation Left give climb milling.', 'Open chain (a wall that does not close)? Click near the end you want to start from: the arrow points away from it.', 'Partial mode picks only part of a closed loop: click the first entity, then the last.'],
  },
  pocket: {
    scene: 'plate', dialog: CH, where: chainWhere,
    roles: { a: 'Pocket boundary', b: 'Island' },
    steps: [
      { say: 'Click the pocket wall.', short: 'Pick the pocket wall', pick: ['pocket'], wrong: { outer: 'That is the outside of the part. A Pocket chain is the wall of the hollow.' } },
      { say: 'Now click the island inside it, in the same chaining. Mastercam works out that a chain inside another is an island.', short: 'Pick the island in the same go', pick: ['island'], role: 'b' },
      { say: 'Press OK.', short: 'OK', btn: 'OK' },
    ],
    finish: 'Done: pocket and island in one toolpath. The tool stays out of the island; island facing can top it if you want.',
    real: real('Toolpaths → 2D → Pocket.', 'Click the pocket wall, then each island inside it, without pressing OK in between.', 'OK.'),
    tips: ['Chain direction does not matter for Pocket: Mastercam sets climb or conventional from the Machining direction field.', 'An open pocket (one side open to air) needs Pocket type Open, or use Dynamic Mill.', 'Several separate pockets can go in one toolpath: chain them all.'],
  },
  'slot-mill': {
    scene: 'plate', dialog: CH, where: chainWhere,
    roles: { a: 'Slot' },
    steps: [
      { say: 'Click the slot outline (two lines and two arcs).', short: 'Pick the slot outline', pick: ['slot'] },
      { say: 'Press OK.', short: 'OK', btn: 'OK' },
    ],
    finish: 'Done. Slot Mill finds the centre line and the ends from the outline.',
    real: real('Toolpaths → 2D → Slot Mill.', 'Click each slot outline.', 'OK.'),
    tips: ['Slot Mill only takes closed slots made of two parallel lines and two arcs. A curved slot: Contour or Dynamic Mill.'],
  },
  'dynamic-mill': {
    scene: 'plate', dialog: 'Chain Options', where: 'Opens when you pick Dynamic Mill; each region type has its own select arrow',
    roles: { a: 'Machining region', b: 'Avoidance region' },
    steps: [
      { say: 'Under Machining regions, press the select arrow, then click the pocket wall: where the tool may cut.', short: 'Machining region: the pocket wall', pick: ['pocket'] },
      { say: 'Under Avoidance regions, press its select arrow and click the island: where the tool must not go.', short: 'Avoidance region: the island', pick: ['island'], role: 'b' },
      { say: 'Region strategy for a closed pocket: Stay inside. Press OK.', short: 'Stay inside, OK', btn: 'OK' },
    ],
    finish: 'Done: blue = where to cut, amber = where to stay out. For an open step use From outside.',
    real: real('Toolpaths → 2D → Dynamic Mill.', 'The Chain Options dialog opens.', 'Machining regions: click the select arrow, chain the pocket wall, OK back to Chain Options.', 'Avoidance regions: select arrow, chain the island, OK.', 'Choose Stay inside (closed pocket) or From outside (open step), then OK.'),
    tips: ['Air regions are areas already cut: the tool can rapid through them.', 'Containment region limits how far outside the machining region the tool may go (useful near clamps).', 'Since 2022 the regions can also come from the solid automatically.'],
  },
  'dynamic-contour': {
    scene: 'plate', dialog: 'Chain Options', where: 'Opens when you pick Dynamic Contour',
    roles: { a: 'Wall to cut' },
    steps: [
      { say: 'Under Machining regions, click the outside outline: the wall to finish.', short: 'Machining region: the wall', pick: ['outer'] },
      { say: 'Check the arrow: clockwise round the outside, same rule as Contour. It already is. Press OK.', short: 'OK', btn: 'OK' },
    ],
    finish: 'Done: Dynamic Contour steps in on that wall with small engagement.',
    real: real('Toolpaths → 2D → Dynamic Contour.', 'Chain Options: select the wall under Machining regions.', 'Add Avoidance regions for clamps if needed. OK.'),
    tips: ['An open chain works: the wall from one end to the other.'],
  },
  'area-mill': {
    scene: 'plate', dialog: 'Chain Options', where: 'Opens when you pick Area Mill',
    roles: { a: 'Machining region', b: 'Avoidance region' },
    steps: [
      { say: 'Machining regions: click the pocket wall.', short: 'Machining region: the pocket', pick: ['pocket'] },
      { say: 'Avoidance regions: click the island.', short: 'Avoidance region: the island', pick: ['island'], role: 'b' },
      { say: 'Press OK.', short: 'OK', btn: 'OK' },
    ],
    finish: 'Done. Same selection as Dynamic Mill.',
    real: real('Toolpaths → 2D → Area Mill.', 'Chain Options: machining region, then avoidance regions. OK.'),
    tips: ['Area Mill takes the same regions as Dynamic Mill, so you can switch between them without re-chaining much.'],
  },
  'peel-mill': {
    scene: 'peel', dialog: CH, where: chainWhere,
    roles: { a: 'Wall 1', b: 'Wall 2' },
    steps: [
      { say: 'Click the first wall of the channel.', short: 'Pick wall 1', pick: ['wallA'] },
      { say: 'Click the second wall. Both arrows must run the same way, or the tool zig-zags across.', short: 'Pick wall 2, same direction', sameDir: true, pick: ['wallB'], role: 'b' },
      { say: 'Press OK.', short: 'OK', btn: 'OK' },
    ],
    finish: 'Done: Peel Mill cuts the channel between the two walls with trochoidal moves.',
    real: real('Toolpaths → 2D → Peel Mill.', 'Chain the first wall, then the second, same direction.', 'OK.'),
    tips: ['One chain only? Peel Mill then cuts a slot of the width you set, centred on that chain (check the field on the Cut page).'],
  },
  drill: {
    scene: 'plate', dialog: 'Toolpath Hole Definition', where: 'A panel on the left when you pick Drill',
    roles: { a: 'Hole' }, numbers: true,
    steps: [
      { say: 'Click the four small holes (their arcs). The number shows the order they will be drilled in.', short: 'Click the 4 holes', pick: holes, all: true, btn: 'Window', wrong: { bore: 'That Ø44 bore is too big to drill: Helix Bore or Circle Mill.' } },
      { say: 'Press OK (green tick) on the panel.', short: 'OK', btn: 'OK' },
    ],
    finish: 'Done: 4 holes. Sort them in the panel if the order zig-zags.',
    real: real('Toolpaths → 2D → Drill.', 'Toolpath Hole Definition panel: click arcs, points or solid holes. A window grabs many at once.', 'Sort the list if you need a different order.', 'OK.'),
    tips: ['Arcs give the hole position; their size is not used (the tool is).', 'A solid model: click the hole face: Mastercam reads position and depth.', 'Before 2019 the same job was Drill Point Selection.'],
  },
  'circle-mill': {
    scene: 'plate', dialog: 'Toolpath Hole Definition', where: 'Same hole panel as Drill',
    roles: { a: 'Circle' },
    steps: [
      { say: 'Click the Ø44 bore.', short: 'Pick the bore', pick: ['bore'], wrong: Object.fromEntries(holes.map((h) => [h, 'Those small holes are for Drill.'])) },
      { say: 'Press OK.', short: 'OK', btn: 'OK' },
    ],
    finish: 'Done. The arc gives position and diameter (unless you override the diameter).',
    real: real('Toolpaths → 2D → Circle Mill.', 'Pick the arcs (or points, then type the diameter).', 'OK.'),
    tips: ['Picked a point? Type the circle diameter on the Cut Parameters page.'],
  },
  'helix-bore': {
    scene: 'plate', dialog: 'Toolpath Hole Definition', where: 'Same hole panel as Drill',
    roles: { a: 'Bore' },
    steps: [
      { say: 'Click the Ø44 bore.', short: 'Pick the bore', pick: ['bore'] },
      { say: 'Press OK.', short: 'OK', btn: 'OK' },
    ],
    finish: 'Done.',
    real: real('Toolpaths → 2D → Helix Bore.', 'Pick the arcs or points.', 'OK.'),
    tips: ['Same picking as Circle Mill.'],
  },
  'thread-mill': {
    scene: 'plate', dialog: 'Toolpath Hole Definition', where: 'Same hole panel as Drill',
    roles: { a: 'Thread' },
    steps: [
      { say: 'Click the bore that gets the thread.', short: 'Pick the bore', pick: ['bore'] },
      { say: 'Press OK.', short: 'OK', btn: 'OK' },
    ],
    finish: 'Done. Internal or external is set on the Cut Parameters page, not by the pick.',
    real: real('Toolpaths → 2D → Thread Mill.', 'Pick the arcs or points.', 'OK.'),
    tips: ['Draw the arc at the major (internal) or minor (external) diameter, or use Override geometry diameter.'],
  },
  'chamfer-drill': {
    scene: 'plate', dialog: 'Toolpath Hole Definition', where: 'Same hole panel as Drill',
    roles: { a: 'Hole to chamfer' }, numbers: true,
    steps: [
      { say: 'Window the four small holes: one spot drill will chamfer them all.', short: 'Window the 4 holes', pick: holes, all: true, btn: 'Window' },
      { say: 'Now click the Ø44 bore too: it gets a bigger chamfer, same tool, deeper.', short: 'Add the Ø44 bore', pick: ['bore'] },
      { say: 'Press OK.', short: 'OK', btn: 'OK' },
    ],
    finish: 'Done: five holes of two sizes in one operation. Each depth comes from its own diameter and the chamfer width.',
    real: real('Toolpaths → 2D → Chamfer Drill.', 'Toolpath Hole Definition: pick arcs or solid holes (not bare points).', 'OK, then set the chamfer width on the Cut Parameters page.'),
    tips: ['Pick the arc at the size of the hole edge: for a tapped hole that is the thread size.', 'Check the tool point angle before anything else.'],
  },
  'advanced-drill': {
    scene: 'plate', dialog: 'Toolpath Hole Definition', where: 'Same hole panel as Drill',
    roles: { a: 'Hole' }, numbers: true,
    steps: [
      { say: 'Click the four small holes in the order you want them drilled.', short: 'Click the 4 holes', pick: holes, all: true, btn: 'Window', wrong: { bore: 'That Ø44 bore is milled, not drilled.' } },
      { say: 'Press OK. The segments are set in the dialog, not here.', short: 'OK', btn: 'OK' },
    ],
    finish: 'Done: same picking as Drill. The segment table decides how each depth band is drilled.',
    real: real('Toolpaths → 2D → Advanced Drill.', 'Toolpath Hole Definition: pick the holes.', 'OK, then build the segment table.'),
    tips: ['Picking a solid hole gives the depth for the segments.'],
  },
  'process-hole': {
    scene: 'plate', dialog: 'Process Hole — solid hole selection', where: 'Inside the Process Hole panel',
    roles: { a: 'Solid hole' }, numbers: true,
    steps: [
      { say: 'Click the four small holes on the solid: they all get the same process.', short: 'Pick the 4 holes', pick: holes, all: true, btn: 'Window' },
      { say: 'Press OK. Then choose the process (for example "M8 tapped") from your Operations Library.', short: 'OK', btn: 'OK' },
    ],
    finish: 'Done: the process brings its spot drill, drill and chamfer, in its own order.',
    real: real('Toolpaths → 2D → Process Hole.', 'Pick solid hole features.', 'Choose the process from the Operations Library.', 'OK.'),
    tips: ['Solid holes only: arcs and points do not work here.', 'Right-click the operation → explode to edit one tool on its own.'],
  },
  'fbm-drill': {
    scene: 'plate', dialog: 'FBM Drill — Setup page', where: 'FBM Drill dialog, Setup page',
    roles: { a: 'Detected hole' }, numbers: true,
    steps: [
      { say: 'No chaining: press Detect. FBM looks at the solid and lists the holes it finds.', short: 'Press Detect', btn: 'Detect', auto: holes },
      { say: 'The Ø44 bore is above the diameter range: it stays out (mill it). Press OK.', short: 'OK', btn: 'OK' },
    ],
    finish: 'Done: FBM found the four holes and will write spot and drill operations with tools from your library.',
    real: real('Toolpaths → 2D → FBM Drill.', 'Setup page: pick the solid if asked, set the diameter range, press Detect.', 'Untick holes you do not want, check the strategy pages, OK.'),
    tips: ['Always look at the operations it made before posting.', 'Press Detect again after any model change.'],
  },
  'fbm-mill': {
    scene: 'plate', dialog: 'FBM Mill — Setup page', where: 'FBM Mill dialog, Setup page',
    roles: { a: 'Detected feature' },
    steps: [
      { say: 'Press Detect: FBM finds the pocket (with its island) and the slot on the solid.', short: 'Press Detect', btn: 'Detect', auto: ['pocket', 'island', 'slot'] },
      { say: 'Press OK.', short: 'OK', btn: 'OK' },
    ],
    finish: 'Done: roughing and finishing for each feature, written by FBM.',
    real: real('Toolpaths → 2D → FBM Mill.', 'Setup page: tick the feature types, press Detect.', 'Untick features you do not want, set roughing and finishing, OK.'),
    tips: ['Fillets on the floor make FBM read the pocket smaller: check the floor finish.'],
  },
  engrave: {
    scene: 'engrave', dialog: CH, where: chainWhere,
    roles: { a: 'Letter' },
    steps: [
      { say: 'Window round all the letters: each closed letter becomes a chain.', short: 'Window the letters', pick: ['lM', 'lC', 'lDot'], all: true, btn: 'Window', wrong: { edge: 'That is the part outline. Window only the letters.' } },
      { say: 'Press OK.', short: 'OK', btn: 'OK' },
    ],
    finish: 'Done: three letters, engraved 0.3 deep with a 60° tool.',
    real: real('Toolpaths → 2D → Engrave.', 'Chaining dialog → Window: drag a box round the letters.', 'OK.'),
    tips: ['Make the letters with Create Letters; a TrueType font gives closed outlines.', 'Window picks everything inside the box: keep other geometry on another level.'],
  },
  'blend-mill': {
    scene: 'peel', dialog: CH, where: chainWhere,
    roles: { a: 'Chain 1', b: 'Chain 2' },
    steps: [
      { say: 'Click wall 1 near its left end.', short: 'Wall 1', pick: ['wallA'], wrong: { edge: 'That is the stock edge. Pick wall 1.' } },
      { say: 'Click wall 2 near its left end too, so both chains point the same way.', short: 'Wall 2, same direction', sameDir: true, pick: ['wallB'], role: 'b' },
      { say: 'Press OK.', short: 'OK', btn: 'OK' },
    ],
    finish: 'Done: passes that blend from wall 1 to wall 2.',
    real: real('Toolpaths → 2D → Blend Mill.', 'Chain the first open chain, then the second, same direction.', 'OK.'),
    tips: ['Chains pointing opposite ways twist the passes: Reverse one.'],
  },
  'model-chamfer': {
    scene: 'chamfer', dialog: 'Solid selection', where: 'Pick edges on the solid when you start Model Chamfer',
    roles: { a: 'Edge to chamfer' },
    steps: [
      { say: 'Click the top edge of the pocket.', short: 'Pick the pocket top edge', pick: ['pocketEdge'] },
      { say: 'Click the top edge of the boss too.', short: 'Pick the boss top edge', pick: ['bossEdge'] },
      { say: 'And the outside top edge.', short: 'Pick the outside top edge', pick: ['outerEdge'] },
      { say: 'Press OK.', short: 'OK', btn: 'OK' },
    ],
    finish: 'Done: three loops of edges, all at the top. Never the floor edge of the pocket.',
    real: real('Toolpaths → 2D → Model Chamfer.', 'Click edges on the solid (or a face to take all its edges).', 'OK.'),
    tips: ['Picking a face takes all of its edges: quick for the outside top.'],
  },
  'swept-2d': {
    scene: 'sweep2d', dialog: CH, where: chainWhere,
    roles: { a: 'Across (profile)', b: 'Along (outline)' },
    steps: [
      { say: 'First the across contour: click the profile arc in the front view.', short: 'Across: the profile', pick: ['across'], wrong: { along: 'Across first: the profile, then the outline.' } },
      { say: 'Then the along contour: click the outline in the top view.', short: 'Along: the outline', pick: ['along'], role: 'b' },
      { say: 'Press OK.', short: 'OK', btn: 'OK' },
    ],
    finish: 'Done: the profile is swept round the outline.',
    real: real('Toolpaths → 2D gallery → Milling → Swept 2D.', 'Chain the across contour (profile), then the along contour (outline).', 'OK.'),
    tips: ['The order matters: across, then along.', 'No splines in either chain.'],
  },
  'swept-3d': {
    scene: 'sweep3d', dialog: CH, where: chainWhere,
    roles: { a: 'Along', b: 'Across' },
    steps: [
      { say: 'Click the along path first.', short: 'Along: the path', pick: ['along'] },
      { say: 'Then the across profile.', short: 'Across: the profile', pick: ['across'], role: 'b' },
      { say: 'Press OK.', short: 'OK', btn: 'OK' },
    ],
    finish: 'Done.',
    real: real('Toolpaths → 2D gallery → Milling → Swept 3D.', 'Chain the along contour(s), then the across contour.', 'OK.'),
    tips: ['Two along chains: pick both, same direction, before the across one.'],
  },
  revolved: {
    scene: 'revolve', dialog: CH, where: chainWhere,
    roles: { a: 'Profile', b: 'Axis' },
    steps: [
      { say: 'Click the profile.', short: 'The profile', pick: ['profile'] },
      { say: 'Then click the axis line.', short: 'The axis line', pick: ['axis'], role: 'b' },
      { say: 'Press OK.', short: 'OK', btn: 'OK' },
    ],
    finish: 'Done: the profile spun round the axis, cut from above.',
    real: real('Toolpaths → 2D gallery → Milling → Revolved.', 'Chain the profile, then pick the axis.', 'OK.'),
    tips: ['Draw the axis at the real Z of the centre.'],
  },
  lofted: {
    scene: 'loft', dialog: CH, where: chainWhere,
    roles: { a: 'Section' }, numbers: true,
    steps: [
      { say: 'Click section 1, near its left end.', short: 'Section 1', pick: ['s1'], wrong: { s2: 'Sections in order: 1 first.', s3: 'Sections in order: 1 first.' } },
      { say: 'Click section 2, near its left end.', short: 'Section 2', sameDir: true, pick: ['s2'], wrong: { s3: 'Section 2 next.' } },
      { say: 'Click section 3, near its left end.', short: 'Section 3', sameDir: true, pick: ['s3'] },
      { say: 'All arrows the same way? Press OK.', short: 'OK', btn: 'OK' },
    ],
    finish: 'Done: three sections in order, same direction.',
    real: real('Toolpaths → 2D gallery → Milling → Lofted.', 'Chain each section in order, all from the same side.', 'OK.'),
    tips: ['Click each section at the same end, so the arrows agree.'],
  },
  ruled: {
    scene: 'ruled', dialog: CH, where: chainWhere,
    roles: { a: 'Chain 1', b: 'Chain 2' },
    steps: [
      { say: 'Click chain 1 near its left end.', short: 'Chain 1', pick: ['c1'] },
      { say: 'Click chain 2 near its left end, so both run the same way.', short: 'Chain 2, same direction', sameDir: true, pick: ['c2'], role: 'b' },
      { say: 'Press OK.', short: 'OK', btn: 'OK' },
    ],
    finish: 'Done: straight lines join matching points of both chains.',
    real: real('Toolpaths → 2D gallery → Milling → Ruled.', 'Chain the first, then the second, same direction and matching start points.', 'OK.'),
    tips: ['Closed chains: break them at the same corner first.'],
  },
  coons: {
    scene: 'coons', dialog: CH, where: chainWhere,
    roles: { a: 'Along', b: 'Across' },
    steps: [
      { say: 'Mastercam asks for the number of patches along and across first: 1 and 1 here. Then click along curve 1.', short: 'Along 1', pick: ['a1'] },
      { say: 'Along curve 2.', short: 'Along 2', pick: ['a2'] },
      { say: 'Now the across curves: across 1.', short: 'Across 1', pick: ['c1'], role: 'b' },
      { say: 'Across 2.', short: 'Across 2', pick: ['c2'], role: 'b' },
      { say: 'Press OK.', short: 'OK', btn: 'OK' },
    ],
    finish: 'Done: one patch inside four curves.',
    real: real('Coons is not in the 2D gallery of Mastercam 2022 or 2025: you meet it in older files. For a new job, build a Net surface from the same curves (Surfaces tab → Net) and cut it with a 3D toolpath.', 'Enter patches along / across.', 'Chain the along curves, then the across curves, in order.', 'OK.'),
    tips: ['Every corner must be a shared endpoint.'],
  },
};

// ---------------------------------------------------------------- 3D Mill
// 3D High Speed: the window opens on Toolpath Type; Machining Geometry is on Model Geometry (select arrow →
// pick faces → End Selection), the boundary on Toolpath Control. Classic Surface toolpaths ask for the drive
// surfaces first, then show the Toolpath/surface selection window.
const HST = '3D High Speed Toolpath — Model Geometry';
const hstWhere = 'Opens when you pick the toolpath in the 3D gallery; Model Geometry and Toolpath Control are pages of its tree';
const SURF = 'Toolpath/surface selection';
const surfWhere = 'Shows after you pick the drive surfaces';
const endSel = { say: 'Press End Selection (the green tick at the top of the graphics window, or Enter) to go back to the dialog.', short: 'End Selection', btn: 'OK' };
const hstReal = (...more) => real('Toolpaths tab → 3D gallery → the toolpath.', 'Model Geometry page: in Machining Geometry, click the select arrow.', ...more);
const hstTips = ['Picking the whole solid instead of faces is fine: Steep / Shallow angles and the containment then decide where it cuts.', 'Wall Stock / Floor Stock are per group in the Model Geometry table: a second group lets one face keep more stock.'];
const facesOk = { say: 'All picked faces show in the Machining Geometry group. Press OK on the dialog to calculate.', short: 'OK', btn: 'OK' };
const boundStep = (say) => ({ say: say || 'Toolpath Control page: under Containment boundary press the select arrow of Boundary chains, then click the boundary chain round the core.', short: 'Boundary: the chain round the core', pick: ['bound'], role: 'c', wrong: { stockEdge: 'That is the stock outline. Pick the chain drawn round the core.' } });
const wrongFlat = { floor: 'Flat floor: a Waterline does not cut flats. Leave it to Horizontal Area.', top: 'Flat top: leave it to Horizontal Area or Raster. Waterline wants the steep walls.', pad: 'The pad is finished: never pick it as machining geometry.' };

Object.assign(selectGuides, {
  optirough: {
    scene: 'core', dialog: HST, where: hstWhere,
    roles: { a: 'Machining geometry', c: 'Containment boundary' },
    steps: [
      { say: 'Model Geometry › Machining Geometry: press the select arrow, then drag a window round the whole part. Every face is machining geometry: OptiRough clears all the stock above them.', short: 'Window the whole part', pick: CORE_FACES, all: true, btn: 'Window' },
      endSel,
      { say: 'Toolpath Control: Boundary chains — click the outline of the stock. With Strategy From outside the tool comes in from the air round it.', short: 'Boundary: the stock outline', pick: ['stockEdge'], role: 'c', wrong: { bound: 'That chain only covers the core. For roughing the whole block, chain the stock outline.' } },
      facesOk,
    ],
    finish: 'Done: all the faces, contained by the stock outline, From outside. OptiRough steps down in big depths and climbs back to clean the steps.',
    real: hstReal('Drag a window over the part (or click the solid body), then End Selection.', 'Toolpath Control: Boundary chains select arrow → chain the stock outline → OK; Strategy: From outside.', 'OK on the dialog.'),
    tips: [...hstTips, 'No stock outline drawn? Tick Include stock under Automatic boundary or draw a rectangle on its own level.'],
  },
  'area-roughing': {
    scene: 'core', dialog: HST, where: hstWhere,
    roles: { a: 'Machining geometry', c: 'Containment boundary' },
    steps: [
      { say: 'Machining Geometry: select arrow, then a window round the whole part.', short: 'Window the whole part', pick: CORE_FACES, all: true, btn: 'Window' },
      endSel,
      { say: 'Toolpath Control: Boundary chains — click the stock outline.', short: 'Boundary: the stock outline', pick: ['stockEdge'], role: 'c', wrong: { bound: 'That only covers the core. Chain the stock outline to rough the whole block.' } },
      facesOk,
    ],
    finish: 'Done: Area Roughing clears each Z level with offsets from the stock outline in to the core.',
    real: hstReal('Window the part, End Selection.', 'Toolpath Control: chain the stock outline; Strategy From outside.', 'OK.'),
    tips: hstTips,
  },
  waterline: {
    scene: 'core', dialog: HST, where: hstWhere,
    roles: { a: 'Machining geometry', c: 'Containment boundary' },
    steps: [
      { say: 'Machining Geometry: select arrow, then click the four draft walls of the core. Waterline is for steep faces.', short: 'Pick the four draft walls', pick: walls, all: true, wrong: wrongFlat },
      endSel,
      boundStep(),
      facesOk,
    ],
    finish: 'Done: four walls, one boundary. Waterline runs a loop round the core at each Z.',
    real: hstReal('Click the four walls (Ctrl not needed: each click adds a face), End Selection.', 'Toolpath Control: chain the boundary.', 'OK.'),
    tips: ['Or pick everything and set Steep / Shallow 45–90°: same result, and it follows if the model changes.', ...hstTips],
  },
  scallop: {
    scene: 'core', dialog: HST, where: hstWhere,
    roles: { a: 'Machining geometry', c: 'Containment boundary' },
    steps: [
      { say: 'Machining Geometry: select arrow, then the core top, its four walls and the floor. Not the pad: it is finished.', short: 'Core, walls and floor (not the pad)', pick: coreAll, all: true, wrong: { pad: 'The pad is finished: leave it out (or put it in Avoidance Geometry).' } },
      endSel,
      boundStep('Toolpath Control: Boundary chains — click the chain round the core. The scallop passes start from it and step in.'),
      facesOk,
    ],
    finish: 'Done: Scallop offsets in from the boundary, the same 3D distance on the slopes as on the flats.',
    real: hstReal('Click the faces, End Selection.', 'Toolpath Control: chain the boundary.', 'OK.'),
    tips: hstTips,
  },
  'horizontal-area': {
    scene: 'core', dialog: HST, where: hstWhere,
    roles: { a: 'Machining geometry', c: 'Containment boundary' },
    steps: [
      { say: 'Machining Geometry: select arrow, then the core top, its walls and the floor. Horizontal Area finds the flats by itself.', short: 'Core, walls and floor', pick: coreAll, all: true, wrong: { pad: 'The pad is finished: leave it out.' } },
      endSel,
      boundStep(),
      facesOk,
    ],
    finish: 'Done: only the flats get passes: the core top at Z40 and the floor round the core at Z0.',
    real: hstReal('Click the faces, End Selection.', 'Toolpath Control: chain the boundary.', 'OK.'),
    tips: ['Use a flat or bull nose tool: a ball leaves scallops on a flat.', ...hstTips],
  },
  raster: {
    scene: 'core', dialog: HST, where: hstWhere,
    roles: { a: 'Machining geometry', b: 'Avoidance geometry', c: 'Containment boundary' },
    steps: [
      { say: 'Machining Geometry: select arrow, then the core top, its walls and the floor.', short: 'Core, walls and floor', pick: coreAll, all: true, wrong: { pad: 'The pad goes in Avoidance Geometry, next step.' } },
      endSel,
      { say: 'Avoidance Geometry: press its select arrow and click the finished pad. The passes keep off it by the avoidance stock.', short: 'Avoidance: the pad', pick: ['pad'], role: 'b' },
      endSel,
      facesOk,
    ],
    finish: 'Done: parallel passes over the whole area, lifting over the pad. No boundary needed: the stock is the limit.',
    real: hstReal('Click the faces, End Selection.', 'Avoidance Geometry: select arrow → the pad → End Selection.', 'OK.'),
    tips: ['Avoidance faces are gouge-checked but never cut: the old "check surfaces".', ...hstTips],
  },
  pencil: {
    scene: 'core', dialog: HST, where: hstWhere,
    roles: { a: 'Machining geometry', c: 'Containment boundary' },
    steps: [
      { say: 'Machining Geometry: select arrow, then the faces that make the corners: the four walls and the floor.', short: 'Walls and floor', pick: ['floor', ...walls], all: true, wrong: { top: 'The top makes only convex edges: Pencil cleans inside corners. You can leave it out.', pad: 'The pad is finished: leave it out.' } },
      endSel,
      facesOk,
    ],
    finish: 'Done: one pass in the corner where the walls meet the floor, what the bigger tool could not reach.',
    real: hstReal('Click the faces, End Selection.', 'Cut Parameters: Reference tool diameter = the tool used before.', 'OK.'),
    tips: hstTips,
  },
  spiral: {
    scene: 'dome', dialog: HST, where: hstWhere,
    roles: { a: 'Machining geometry', d: 'Center point' },
    steps: [
      { say: 'Machining Geometry: select arrow, then click the domed top.', short: 'Pick the dome', pick: ['dome'], wrong: { floor: 'The floor is flat: Horizontal Area does it. Pick the dome.' } },
      endSel,
      { say: 'Cut Parameters › Center point: press its select arrow and click the point at the centre of the dome.', short: 'Center point: the dome centre', pick: ['centre'], role: 'd' },
      facesOk,
    ],
    finish: 'Done: one spiral from the centre out, dropped onto the dome. No lift, no scallop line.',
    real: hstReal('Click the dome, End Selection.', 'Cut Parameters: Center point select arrow → the point (or type X / Y).', 'OK.'),
    tips: ['No point drawn? Type the X / Y of the centre on Cut Parameters.', ...hstTips],
  },
  radial: {
    scene: 'dome', dialog: HST, where: hstWhere,
    roles: { a: 'Machining geometry', d: 'Center point' },
    steps: [
      { say: 'Machining Geometry: select arrow, then the domed top.', short: 'Pick the dome', pick: ['dome'], wrong: { floor: 'The floor is flat. Pick the dome.' } },
      endSel,
      { say: 'Cut Parameters › Center point: select arrow, then the centre point.', short: 'Center point: the dome centre', pick: ['centre'], role: 'd' },
      facesOk,
    ],
    finish: 'Done: spokes from the centre out over the dome.',
    real: hstReal('Click the dome, End Selection.', 'Cut Parameters: Center point → the point.', 'OK.'),
    tips: ['The spokes spread apart going out: set the stepover for the outer edge, or add an Inner radius.', ...hstTips],
  },
  hybrid: {
    scene: 'core', dialog: HST, where: hstWhere,
    roles: { a: 'Machining geometry', c: 'Containment boundary' },
    steps: [
      { say: 'Machining Geometry: select arrow, then the core top, its walls and the floor: Hybrid does steep and shallow in one go.', short: 'Core, walls and floor', pick: coreAll, all: true, wrong: { pad: 'The pad is finished: leave it out.' } },
      endSel,
      boundStep(),
      facesOk,
    ],
    finish: 'Done: Z levels on the steep walls, 3D passes on the top and floor.',
    real: hstReal('Click the faces, End Selection.', 'Toolpath Control: chain the boundary.', 'OK.'),
    tips: hstTips,
  },
  'project-3d': {
    scene: 'core', dialog: HST, where: hstWhere,
    roles: { a: 'Machining geometry', c: 'Curves' },
    steps: [
      { say: 'Machining Geometry: select arrow, then the core top: the face the curve is engraved into.', short: 'Pick the core top', pick: ['top'] },
      endSel,
      { say: 'Toolpath Control › Curves: press its select arrow and chain the curve drawn over the top. Projection type on Cut Parameters: Curves.', short: 'Curves: the engraving curve', pick: ['curve'], role: 'c' },
      facesOk,
    ],
    finish: 'Done: the curve dropped onto the core top, the tool riding the surface.',
    real: hstReal('Click the face, End Selection.', 'Toolpath Control: Curves select arrow → chain the curve → OK.', 'Cut Parameters: Projection type Curves.', 'OK.'),
    tips: ['Projection type NCI projects an existing 2D toolpath instead: pick it in the tree on Cut Parameters.', ...hstTips],
  },
  'equal-scallop': {
    scene: 'core', dialog: HST, where: hstWhere,
    roles: { a: 'Machining geometry', c: 'Containment boundary' },
    steps: [
      { say: 'Machining Geometry: select arrow, then the core top, walls and floor.', short: 'Core, walls and floor', pick: coreAll, all: true, wrong: { pad: 'The pad is finished: leave it out.' } },
      endSel,
      boundStep('Toolpath Control: Boundary chains — the chain round the core. The passes are offsets of it, kept at an equal 3D distance.'),
      facesOk,
    ],
    finish: 'Done: passes offset from the boundary at an equal scallop over the whole shape.',
    real: hstReal('Click the faces, End Selection.', 'Toolpath Control: chain the boundary (or Curves to offset from).', 'OK.'),
    tips: hstTips,
  },
  'blend-3d': {
    scene: 'core', dialog: HST, where: hstWhere,
    roles: { a: 'Machining geometry', b: 'Chain 1', c: 'Chain 2' },
    steps: [
      { say: 'Machining Geometry: select arrow, then the core top, walls and floor.', short: 'Core, walls and floor', pick: coreAll, all: true, wrong: { pad: 'The pad is finished: leave it out.' } },
      endSel,
      { say: 'Toolpath Control › Curves: select arrow, then click chain 1 near its left end.', short: 'Curves: chain 1', pick: ['rail1'], role: 'b' },
      { say: 'Then chain 2, near its left end too, so both run the same way.', short: 'Chain 2, same direction', pick: ['rail2'], role: 'c', sameDir: true },
      facesOk,
    ],
    finish: 'Done: passes that blend from chain 1 to chain 2, dropped over the core.',
    real: hstReal('Click the faces, End Selection.', 'Toolpath Control: Curves select arrow → chain 1, chain 2 (same direction) → OK.', 'OK.'),
    tips: ['Chains pointing opposite ways twist the passes: Reverse one.', ...hstTips],
  },
  'surf-rough-pocket': {
    scene: 'core', dialog: SURF, where: surfWhere,
    roles: { a: 'Drive surfaces', b: 'Check surfaces', c: 'Containment' },
    steps: [
      { say: 'Mastercam asks you to select the drive surfaces: drag a window round the whole part.', short: 'Drive: window the part', pick: CORE_FACES, all: true, btn: 'Window' },
      { say: 'Press End Selection. The Toolpath/surface selection window opens.', short: 'End Selection', btn: 'OK' },
      { say: 'Containment: press its select arrow and chain the stock outline.', short: 'Containment: the stock outline', pick: ['stockEdge'], role: 'c', wrong: { bound: 'That covers only the core: chain the stock outline to rough the whole block.' } },
      { say: 'Press OK on the Toolpath/surface selection window. The parameters open.', short: 'OK', btn: 'OK' },
    ],
    finish: 'Done: pocket-style roughing at each Z inside the stock outline.',
    real: real('Toolpaths → 3D → Roughing → Pocket (the classic one).', 'Select drive surfaces → End Selection.', 'Toolpath/surface selection: Containment select arrow → chain → OK.', 'OK.'),
    tips: ['Check surfaces: faces it must not gouge, e.g. a finished pad.'],
  },
  'surf-rough-parallel': {
    scene: 'core', dialog: SURF, where: surfWhere,
    roles: { a: 'Drive surfaces', b: 'Check surfaces', c: 'Containment' },
    steps: [
      { say: 'Boss or cavity? This part is a boss (the core sticks up): answer Boss. Then window the faces as drive surfaces.', short: 'Boss, then window the part', pick: CORE_FACES, all: true, btn: 'Window' },
      { say: 'End Selection.', short: 'End Selection', btn: 'OK' },
      { say: 'Containment: chain the stock outline.', short: 'Containment: the stock outline', pick: ['stockEdge'], role: 'c' },
      { say: 'OK.', short: 'OK', btn: 'OK' },
    ],
    finish: 'Done: parallel roughing passes plunging level by level.',
    real: real('Toolpaths → 3D → Roughing → Parallel (classic).', 'Answer Boss / Cavity.', 'Select drive surfaces → End Selection → Containment → OK.'),
    tips: ['Cavity answers the opposite way: it plunges into a hollow.'],
  },
  'surf-rough-project': {
    scene: 'core', dialog: SURF, where: surfWhere,
    roles: { a: 'Drive surfaces', c: 'Curves' },
    steps: [
      { say: 'Boss / Cavity: Boss. Then click the core top as drive surface.', short: 'Drive: the core top', pick: ['top'] },
      { say: 'End Selection.', short: 'End Selection', btn: 'OK' },
      { say: 'Curves: press its select arrow and chain the curve.', short: 'Curves: the curve', pick: ['curve'], role: 'c' },
      { say: 'OK.', short: 'OK', btn: 'OK' },
    ],
    finish: 'Done: the curve projected down onto the top, in roughing steps.',
    real: real('Toolpaths → 3D → Roughing → Project (classic).', 'Drive surfaces → End Selection → Curves (or the source NCI on the parameters) → OK.'),
    tips: ['Projecting an NCI instead: pick the source op on the Rough project parameters tab.'],
  },
  'surf-rough-plunge': {
    scene: 'core', dialog: SURF, where: surfWhere,
    roles: { a: 'Drive surfaces', c: 'Containment' },
    steps: [
      { say: 'Boss / Cavity: Boss. Then window the part as drive surfaces.', short: 'Window the part', pick: CORE_FACES, all: true, btn: 'Window' },
      { say: 'End Selection.', short: 'End Selection', btn: 'OK' },
      { say: 'Containment: chain the stock outline.', short: 'Containment: the stock outline', pick: ['stockEdge'], role: 'c' },
      { say: 'OK. Mastercam then asks for the grid corners of the plunge area.', short: 'OK', btn: 'OK' },
    ],
    finish: 'Done: straight plunges on a grid, down to the surface.',
    real: real('Toolpaths → 3D → Roughing → Plunge (classic).', 'Drive surfaces → End Selection → Containment / grid corners → OK.'),
    tips: ['Use a plunge mill or a centre-cutting drill-type cutter.'],
  },
  'multisurface-pocket': {
    scene: 'core', dialog: SURF, where: surfWhere,
    roles: { a: 'Drive surfaces', c: 'Containment' },
    steps: [
      { say: 'Window the part as drive surfaces.', short: 'Window the part', pick: CORE_FACES, all: true, btn: 'Window' },
      { say: 'End Selection.', short: 'End Selection', btn: 'OK' },
      { say: 'Containment: chain the stock outline.', short: 'Containment: the stock outline', pick: ['stockEdge'], role: 'c' },
      { say: 'OK.', short: 'OK', btn: 'OK' },
    ],
    finish: 'Done: pocket roughing over several surfaces at once.',
    real: real('Toolpaths → 3D → Roughing → Multisurface pocket (the classic one).', 'Drive surfaces → End Selection → Containment → OK.'),
    tips: [],
  },
  'surf-finish-contour': {
    scene: 'core', dialog: SURF, where: surfWhere,
    roles: { a: 'Drive surfaces', b: 'Check surfaces', c: 'Containment' },
    steps: [
      { say: 'Click the four draft walls as drive surfaces.', short: 'Drive: the four walls', pick: walls, all: true, wrong: { top: 'Flat top: contour finishing does walls.', floor: 'Flat floor: contour finishing does walls.' } },
      { say: 'End Selection.', short: 'End Selection', btn: 'OK' },
      { say: 'Check surfaces: click the finished pad so the tool keeps off it.', short: 'Check: the pad', pick: ['pad'], role: 'b' },
      { say: 'OK.', short: 'OK', btn: 'OK' },
    ],
    finish: 'Done: constant-Z loops round the walls.',
    real: real('Toolpaths → 3D → Finishing → Contour (classic).', 'Drive surfaces → End Selection → Check surfaces select arrow → End Selection → OK.'),
    tips: ['The 3D High Speed Waterline does the same job better.'],
  },
  'surf-flowline': {
    scene: 'core', dialog: SURF, where: surfWhere,
    roles: { a: 'Drive surface' },
    steps: [
      { say: 'Click one face to follow: the north draft wall.', short: 'Drive: one wall', pick: ['wN'], wrong: { wE: 'Any wall works, but this guide does the north one.', wS: 'Any wall works, but this guide does the north one.', wW: 'Any wall works, but this guide does the north one.' } },
      { say: 'End Selection. In the Flowline data panel set the cut direction and the start corner, then OK.', short: 'End Selection, Flowline data', btn: 'OK' },
      { say: 'OK on Toolpath/surface selection.', short: 'OK', btn: 'OK' },
    ],
    finish: 'Done: passes that follow the flow lines of the wall, across its width.',
    real: real('Toolpaths → 3D → Finishing → Flowline (classic).', 'Pick the surface → End Selection.', 'Flowline data: Cut direction, Step direction, Start → OK.', 'OK.'),
    tips: ['Flowline works best on one smooth face or a set of joined faces with the same flow.'],
  },
});

// the Multiaxis toolpaths: picked in 3D on their own parts (js/viz/mxselect.js)
import { mxSelect } from './mx/select.js';
Object.assign(selectGuides, mxSelect);
