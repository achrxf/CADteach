// What each choice of a drop-down or option-button group does, in the live windows.
// Key = the drop-down's state id or the radio group (g). o: value → [one line, more].
// viz: [drawing, its control key, value map] — picking a choice turns the drawing to it.
// Our own words; anything not confirmed in Mastercam is marked "(to check)".

const HT = {
  abs: ['Measured from Z0 of the WCS.', 'The height is a fixed Z: 50 means Z50 above your work zero, whatever the chain is doing. The safe choice for Clearance and Retract, and for Top of stock / Depth when you know the real Z.'],
  inc: ['Measured from the chain, so it follows the geometry.', 'The height is added to the Z of the chained geometry (Depth: to the top of stock). Chain a floor at Z-20 with Retract 25 Incremental and the tool comes up only to Z5. Handy for Depth and Feed plane; dangerous for Clearance.'],
  assoc: ['Locked to a point or entity you pick.', 'Click the button next to the box and pick geometry: the height follows it if the model changes. Shows the picked entity\'s Z in the box (to check against your version).'],
};

export const CHOICES = {
  // ── Cut Parameters
  'comp-type': {
    viz: ['comp-type', 'type', { 'reverse-wear': 'rwear' }],
    o: {
      computer: ['Mastercam offsets the path. No G41/G42 in the code.', 'The posted path is the tool centre, already one radius off the wall. Any control runs it, corners come out exactly as drawn — but the operator cannot tweak the size at the machine: a wall 0.02 too big means editing stock to leave and reposting.'],
      control: ['The path stays on the wall; the control offsets with G41/G42.', 'Mastercam posts the part line plus G41 / G42 and a D number. The operator puts the full tool radius in D. Every inside corner must be bigger than the radius, and the lead-in needs a straight line longer than the radius so comp can switch on.'],
      wear: ['Both: Mastercam offsets the path and posts G41/G42 for the wear.', 'The usual choice for finishing walls in production. The path is already offset, D starts at 0, and the operator dials in small values (−0.02, +0.01) to hit size after measuring. Needs a lead-in line longer than the radius, like Control.'],
      'reverse-wear': ['Like Wear, but G41 and G42 are swapped.', 'For shops whose wear values are entered with the opposite sign: a positive D moves the tool into the part instead of away. Only use it if that is how your machines are set up — mixing it with Wear jobs is how parts get scrapped.'],
      off: ['No offset at all: the tool centre runs on the chain.', 'Right when the chain already is the tool-centre path — engraving, a slot as wide as the tool, a line you drew offset yourself. On a normal wall the part comes out one radius too small (or a pocket one radius too big).'],
    },
  },
  'comp-dir': {
    viz: ['comp-side', 'side', { left: 'L', right: 'R' }],
    o: {
      left: ['Tool on the left of the chain direction: climb milling with M03.', 'The default and the one you want on a CNC: the tooth enters thick and leaves thin, best finish and tool life. If the tool lands inside the part, reverse the chain — don\'t switch to Right.'],
      right: ['Tool on the right: conventional milling with M03.', 'The tooth rubs before it bites. Use it only on purpose: worn machines with backlash, hard scale or cast skin, or some plastics.'],
    },
  },
  'tip-comp': {
    viz: ['tip-center', 'm'],
    o: {
      tip: ['Depth is measured to the end of the tool.', 'What you want for flat and bull-nose end mills: Depth -5 puts the tool end at Z-5.'],
      center: ['Depth is measured to the centre of the ball / corner radius.', 'For a ball tool when you programmed where the ball centre goes. Depth -5 puts the ball centre at Z-5, so the tip goes one radius deeper.'],
    },
  },
  roll: {
    viz: ['roll-corners', 'mode'],
    o: {
      none: ['No arcs: the tool runs out to a sharp point on outside corners.', 'The path extends both lines until they meet, so the tool goes past the corner and comes back. Sometimes needed with Control comp; otherwise it only adds air cutting.'],
      sharp: ['Arcs only on sharp outside corners (135° or less).', 'The default and right almost always: the tool rolls round tight corners instead of shooting out to a point, and gentle corners stay as they are.'],
      all: ['An arc on every outside corner.', 'Smooth motion everywhere, at the cost of slightly rounded outside edges in the path. Useful for high feeds on soft machines.'],
    },
  },
  ctype: {
    viz: ['contour-type', 't', { '2d-chamfer': 'chamfer', remachining: 'remach', oscillate: 'osc' }],
    o: {
      '2d': ['A plain wall: the tool follows the chain at each depth.', 'The everyday contour. Depths come from Linking and Depth Cuts; the right side shows the 2D / 3D choice.'],
      '2d-chamfer': ['Chamfer the edge with a chamfer mill.', 'Chain the top edge. You give the chamfer Width and a Bottom offset that pushes the tip below the chamfer, so the weak point of the tool does not cut. The tool angle must be right on the Tool page.'],
      ramp: ['The tool corkscrews down round the chain instead of stepping.', 'No step marks and no plunge: by angle, depth per lap or plunge (to check). Tick "Make pass at final depth" so the last lap is flat.'],
      remachining: ['Only cuts what a bigger tool left behind.', 'Mastercam works out the leftover stock — from all previous ops, the previous op, or a roughing tool you type in — and cuts just there, usually inside corners.'],
      oscillate: ['The tool goes up and down while it travels.', 'Spreads the wear over the flute instead of one band. Linear goes in straight zig-zags, High speed in a smooth wave.'],
    },
  },
  zmode: {
    o: {
      z2d: ['Flat: cut at the Depth set on Linking.', 'The chain is flattened. For almost every wall.'],
      z3d: ['Follow the chain\'s own Z, up and down.', 'To trace an edge that is not flat, usually with a ball or chamfer tool. Greyed here because the chained geometry is flat.'],
    },
  },
  'ch-off': {
    o: {
      'ch-top': ['Offset given from the top of the chamfer (to check).', 'You set how far the tool sits relative to the top edge instead of the bottom. Rarely used.', 'Top offset'],
      'ch-bottom': ['Bottom offset: how far the tip goes below the chamfer.', 'The usual way: 0.5–1 mm keeps the sharp tip out of the cut so it lasts and the finish stays clean.', 'Bottom offset'],
    },
  },
  'ramp-by': {
    viz: null,
    o: {
      'ramp-angle': ['Ramp at a set angle.', 'The tool goes down a set angle (default 3°) all the way round. The easy choice: steady load whatever the chain length.'],
      'ramp-depth': ['Go down a set depth per lap.', 'Each lap of the chain drops the same Z. On short chains that makes a steep ramp — check it against the tool.'],
      'ramp-plunge': ['Plunge straight to each step, then cut (to check).', 'Only for tools that can plunge. Leaves a mark where it goes down.'],
    },
  },
  remach: {
    o: {
      'rm-all': ['Leftover stock from every operation before this one.', 'The most accurate, the slowest to compute.'],
      'rm-prev': ['Leftover stock from the operation just before.', 'The usual pick when a bigger contour or pocket ran just before.'],
      'rm-tool': ['Leftover from a roughing tool you type in.', 'Give its diameter and corner radius. Works even if that op is in another file.'],
    },
  },
  osc: {
    viz: ['oscillate', 'm', { 'osc-lin': 'lin', 'osc-hs': 'hs' }],
    o: {
      'osc-lin': ['Straight zig-zags down and up.', 'Sharp direction changes at each turn: fine on a stiff machine at modest feed.'],
      'osc-hs': ['A smooth wave.', 'No sharp turns, so the machine keeps its feed. The better choice on most jobs.'],
    },
  },
  // ── Depth Cuts
  'dc-order': {
    viz: ['depth-order', 'o', { 'dc-by-contour': 'contour', 'dc-by-depth': 'depth' }],
    o: {
      'dc-by-contour': ['One chain to full depth, then the next.', 'Least travel. Risky on thin webs between features: the first one goes deep and the web flexes on the second.'],
      'dc-by-depth': ['Level 1 on every chain, then level 2…', 'Keeps thin webs supported and heat spread. More rapid moves.'],
    },
  },
  'dc-subm': {
    viz: ['subprogram', 'm', { 'dc-abs': 'abs', 'dc-inc': 'inc' }],
    o: {
      'dc-abs': ['The subprogram uses absolute Z.', 'Each call needs the main program to shift Z itself (to check with your post). Rare.'],
      'dc-inc': ['The subprogram is written in G91.', 'The same block steps down each time it is called. The usual one — check the post and verify in Vericut.'],
    },
  },
  'dc-dir': {
    viz: ['depth-direction', 'd', { 'dc-down': 'down', 'dc-up': 'up' }],
    o: {
      'dc-down': ['From the top down.', 'Normal milling. Leave it.'],
      'dc-up': ['From the bottom up.', 'Only for undercut tools — lollipops, T-slot cutters — that cut on their top face.'],
    },
  },
  // ── Multi Passes
  'mp-when': {
    viz: ['finish-at', 'm'],
    o: {
      all: ['Finish passes at every depth cut.', 'Each Z level gets its finish lap. Leaves a faint line at every level.'],
      final: ['Finish passes once, at the final depth.', 'One clean wall, no step lines — if the flute is long enough for the whole wall.'],
    },
  },
  'mp-add': {
    o: {
      'mp-between': ['Add finish passes between a number of rough depth cuts (to check).', 'Finish as you go down long walls instead of only at the bottom.'],
      'mp-per': ['A finish pass after every n depth cuts (to check).', 'Same idea, counted the other way.'],
    },
  },
  'mp-order': {
    viz: ['multi-order', 'o', { 'mp-by-contour': 'contour', 'mp-by-pass': 'pass' }],
    o: {
      'mp-by-contour': ['All passes on one chain, then the next.', 'Less travel.'],
      'mp-by-pass': ['Pass 1 on every chain, then pass 2…', 'Spreads the load and heat over the part.'],
    },
  },
  'mp-dir': {
    o: {
      'mp-oneway': ['Every rough pass goes the same way.', 'Every pass climbs. The right default.'],
      'mp-zigzag': ['Passes go back and forth.', 'Less air, but every other pass is conventional.'],
    },
  },
  // ── Tabs
  'tab-pos': {
    o: {
      'tab-auto': ['Mastercam spaces the tabs.', 'By a number of tabs or a maximum distance between them.'],
      'tab-manual': ['You click where each tab goes.', 'Put them on straight walls that are easy to file, away from corners and holes.'],
    },
  },
  'tab-count': {
    o: {
      'tab-num': ['A fixed number of tabs per chain.', 'Same count on big and small parts.'],
      'tab-max': ['One tab every so many mm.', 'Big parts get more tabs automatically — safer on mixed sizes.'],
    },
  },
  'tab-shape': {
    o: {
      'tab-less': ['Tabs only on shapes smaller than a size.', 'Big parts stay clamped by the fixture; only the small ones need tabs.'],
      'tab-all': ['Tabs on every chain.', 'The simple, safe choice.'],
    },
  },
  'tab-sqp': {
    o: {
      'tab-start': ['The square point marks the start of the tab.', ''],
      'tab-midp': ['The square point marks the middle of the tab.', 'The usual one.'],
      'tab-end': ['The square point marks the end of the tab.', ''],
    },
  },
  'tab-mo': {
    viz: ['tab-motion', 'h', { 'tab-full': 'full', 'tab-partial': 'partial' }],
    o: {
      'tab-full': ['The tab is the full height of the part.', 'Strongest hold; most material to file off.'],
      'tab-partial': ['Only the last depths leave a tab.', 'A thin tab at the bottom: enough to hold sheet, quick to break off.'],
    },
  },
  'tab-mv': {
    viz: ['tab-motion', 'm', { 'tab-vert': 'vert', 'tab-ramp': 'ramp' }],
    o: {
      'tab-vert': ['Straight up and down over the tab.', 'A sudden load change at each tab edge.'],
      'tab-ramp': ['Ramp over the tab at the ramp angle.', 'Gentler on the tool. The usual choice.'],
    },
  },
  tc: {
    viz: ['tab-cutoff', 'c', { 'tc-all': 'all', 'tc-each': 'each', 'tc-sep': 'sep' }],
    o: {
      'tc-all': ['Cut the tabs after every chain is done.', 'Only if the parts are held some other way.'],
      'tc-each': ['Cut each chain\'s tabs right after it.', 'Same warning: the part is free as soon as its tabs go.'],
      'tc-sep': ['A separate operation you run when ready.', 'Stop, add screws or tape, then run it. The safe choice.'],
    },
  },
  // ── Home / Ref points
  'ref-appr-m': { o: { 'ref-appr-abs': ['X Y Z are coordinates in the WCS.', 'The point is a fixed place: the tool goes there before the op.'], 'ref-appr-inc': ['X Y Z are added to where the tool is.', 'Moves relative to the start of the op (to check).'] } },
  'ref-retr-m': { o: { 'ref-retr-abs': ['X Y Z are coordinates in the WCS.', 'The point is a fixed place: the tool goes there after the op.'], 'ref-retr-inc': ['X Y Z are added to where the tool is.', 'Moves relative to the end of the op (to check).'] } },
  // ── Arc filter
  'laf-t': {
    o: {
      'laf-max': ['Use the full filter tolerance for lines and arcs.', 'The default. Change only if you see facets.'],
      'laf-line': ['Tighter tolerance for line filtering.', 'When straight walls show facets.'],
      'laf-arc': ['Tighter tolerance for arc fitting.', 'When arcs come out faceted or out of round.'],
    },
  },
  // ── Planes, Tool, Rotary
  wo: {
    o: {
      'wo-man': ['You type the work offset number.', '0 = G54, 1 = G55… For several parts or setups on one table.'],
      'wo-auto': ['-1: the post decides (normally G54).', 'Leave it for one part in one vice.'],
    },
  },
  'spin-dir': {
    viz: ['spindle-dir', 'd'],
    o: { cw: ['M03 — normal right-hand tools.', 'Almost always.'], ccw: ['M04 — left-hand tools and taps.', 'Only with a tool made to cut that way; a right-hand tool in M04 rubs and burns.'] },
  },
  rot: {
    o: {
      'rot-none': ['3-axis: no rotary output.', 'Nothing to do on a 3-axis machine.'],
      'rot-pos': ['Index the rotary axis to the tool plane, then cut 3-axis.', 'For machining faces of a part on a 4th axis.'],
      'rot-3': ['3 axis (to check).', 'Keeps the op 3-axis while the rotary stays where it is.'],
      'rot-sub': ['Wrap the flat path round a cylinder.', 'One linear axis is replaced by the rotary: engraving or slots on a round part.'],
    },
  },
  rax: { o: { rx: ['The rotary turns around X (A axis).', ''], ry: ['The rotary turns around Y (B axis).', ''], rz: ['The rotary turns around Z (C axis).', ''] } },
  rsub: { o: { rsx: ['X is replaced by the rotary.', 'For a rotary along Y.'], rsy: ['Y is replaced by the rotary.', 'For the usual 4th axis along X.'] } },
  rdir: { o: { rcw: ['The flat path wraps clockwise.', 'Flip it if the engraving comes out mirrored.'], rccw: ['The flat path wraps counter-clockwise.', 'Flip it if the engraving comes out mirrored.'] } },
};

// drop-downs repeated on a page get their text by pattern
const LINE = {
  viz: ['lead', 'line', { perpendicular: 'perp', tangent: 'tan' }],
  o: {
    perpendicular: ['The line meets the wall square.', 'Short approach, but it leaves a small mark where it touches. For roughing or where there is no room.'],
    tangent: ['The line runs on in line with the first move.', 'Smooth entry with no mark. The choice for finishing walls.'],
  },
};
const ADJ = (p) => ({
  o: {
    [`${p}-ext`]: ['Make the open chain longer by the length.', 'So the tool starts (or finishes) off the part, not on its edge.'],
    [`${p}-sho`]: ['Make the open chain shorter by the length.', 'To stop before a wall or a feature at the end of the chain.'],
  },
});
const COOL = (k) => ({
  viz: null,
  o: {
    [`${k}-off`]: ['No code for this coolant.', 'The default. Titanium and stainless will burn the edge without coolant.'],
    [`${k}-on`]: ['Coolant on for this operation.', 'Turns it on (M08 for flood, the post decides the others) and off at the end.'],
    [`${k}-ign`]: ['Leave it as the previous operation left it.', 'No on/off code posted. Saves a pause between ops with the same coolant.'],
  },
});
const COOLW = {
  o: {
    before: ['Coolant code on its own line before the first move (to check).', 'Gives the pump time before the cut.'],
    with: ['Coolant code on the same line as the first move (to check).', 'The default.'],
    after: ['Coolant code after the first move (to check).', ''],
  },
};

// generated windows: their drop-downs and option groups get their choices from field-choices.js at run time
const RUNTIME = {};
export const registerChoices = (key, c) => { RUNTIME[key] = c; };

export function choicesFor(key) {
  if (RUNTIME[key]) return RUNTIME[key];
  if (CHOICES[key]) return CHOICES[key];
  if (/-mode$/.test(key)) return { o: HT };
  if (/-line$/.test(key)) return LINE;
  if (/-adjm$/.test(key)) return ADJ(key.replace(/-adjm$/, ''));
  if (/^cool-\d+w$/.test(key)) return COOLW;
  if (/^cool-\d+$/.test(key)) return COOL(key);
  return null;
}
