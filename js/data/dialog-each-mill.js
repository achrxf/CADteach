// One line per label for grouped fields met in the 2D Mill live windows (merged into EACH by dialog-each.js).
// Same rule as dialog-each.js: what THIS box does; the field text stays as the context under it.
// OCR spellings that are real labels of a field ('Cyde', 'climb'…) reuse the clean line through SAME at the end.
export const EACH_MILL = {
  'adjust-start-end': {
    'Adjust start of contour': 'Change the start of an open chain: run it on past the end of the geometry, or cut it short.',
    'Adjust end of contour': 'Same thing at the end of the chain.',
    'Extend': 'Make the chain longer by the length: the tool starts / finishes off the part instead of on the corner.',
    'Shorten': 'Make the chain shorter by the length: stop before a clamp or a wall you do not want to touch.',
  },
  'avoidance-model': {
    'Avoidance model': 'Solids or meshes the tool must stay clear of: vice jaws, clamps, a boss you already finished.',
    'Avoidance geometry': 'Same idea for drilling and circle ops: pick what the tool must not touch on its way between holes.',
  },
  'blend-cut': {
    'First pass feed': 'Feed of the very first pass, as a % of the feed: it often takes more stock than the rest.',
    'Max. stepover': 'Biggest gap allowed between two passes. Blend passes fan out where the chains spread apart.',
    'Across': 'Passes run from one chain to the other, crossing the channel.',
    'Along': 'Passes run alongside the chains, morphing from the first to the second.',
    '% of stepover': 'With Along: the same gap as a % of the max stepover above (greyed with Across).',
  },
  'chain-preview': {
    'Preview chains': 'Draw the picked regions on screen, coloured by type, before you calculate.',
    'Show': 'Toggle the preview on the graphics window.',
  },
  'comp-values': { 'None': 'Nothing picked: the box is off.' },
  'contour-wall': {
    'Radius of tool that shaped the stock': 'Radius of the roughing tool that left the wall: it tells Dynamic Contour how big the corners of the leftover are.',
    'Min toolpath radius that shaped the stock': 'Smallest corner radius of the roughing path. Copy it from the roughing op.',
    'Stock thickness': 'How much is really left on the wall. Dynamic Contour only takes that much, nothing more.',
  },
  'corner-pre': {
    'Corner pretreatment': 'Tick to clear the inside corners first, so the main dynamic cut never walks into a full corner.',
    'Corners': 'Which corners get the pretreatment.',
    'Include corners': 'Clear the corners, then run the main cut as well.',
    'Corners only': 'Only the corners are cut: use it as a separate op before or after the main one.',
    'Number of stepdowns': 'How many Z steps the corner clearing takes.',
    'Minimum corner radius': 'Corners rounder than this are left alone: the main cut copes with them.',
    'Override feeds / speeds': 'Run the corner clearing with its own feed and RPM.',
  },
  'corner-rounding': {
    'Corner rounding': 'Round the sharp corners of the path so the machine keeps its feed instead of braking.',
    'Maximum radius': 'Largest radius it may put in a corner.',
    'Offset tolerance': 'How far the rounded path may move off the true offset.',
  },
  'custom-drill': { 'Apply custom drill parameters': 'Tick to send the ten extra values to the post. Leave off unless your post uses them.' },
  'cut-method-wire': { 'One way': 'Always cut in the same direction and come back in the air: best finish, more time.' },
  'cutting-method-pocket': { 'Rough': 'Tick to rough the pocket. Off = finish passes only.' },
  'depth-cut-order': {
    'Depth cut order': 'Which goes first when there are several features: one finished to full depth, or every one level by level.',
    'By contour': 'Each chain goes all the way down before the tool moves to the next.',
    'By depth': 'Every chain at this level, then the next level down: thin features stay supported.',
    'By pocket': 'Each pocket to full depth, then the next pocket.',
    'By corner': 'Each corner done to full depth before the next (corner pretreatment).',
  },
  'depth-cuts': { 'Depth cuts': 'Tick to split the depth into several Z levels. Everything in this box sets those levels.' },
  'depth-direction': {
    'Depth cut direction': 'Which end of the depth the steps start from.',
    'Stepdown': 'Start at the top and go down: the normal way.',
    'Stepup': 'Start at the bottom and climb: for undercut and T-slot cutters.',
  },
  'dyn-cutting-method': {
    'Cutting method': 'Direction the tool runs on the dynamic moves.',
    'Climb': 'Climb: chip thick to thin, the normal choice on a CNC.',
  },
  'dyn-stepover': {
    'Distance': 'Radial engagement as a distance or a % of the tool diameter.',
    'Angle': 'The tool engagement angle that stepover gives. Change one, the other follows.',
  },
  'dyn-strategy': {
    'Machining region strategy': 'Where the dynamic tool is allowed to be.',
    'Stay inside': 'The tool never leaves the chained region: closed pockets.',
    'From outside': 'The tool can start outside and come in from the open sides: open pockets, steps, outside material.',
  },
  'entry-clear': {
    'Z clearance': 'Height above the stock where the entry move starts.',
    'XY clearance': 'Gap the entry keeps from the walls.',
  },
  'entry-direction': {
    'Direction': 'Which way the helix turns.',
    'CCW': 'Counter-clockwise helix (G3): climb on the helix wall with an M3 spindle.',
    'Entry feed rate': 'Which feed the entry runs at.',
    'Plunge rate': 'Use the plunge rate for the helix or ramp.',
    'Feed rate': 'Use the cutting feed for the helix or ramp.',
  },
  'entry-fail': {
    'If all entry attempts fail': 'What to do where neither the helix nor the ramp fits.',
    'If ramp fails': 'What to do where the ramp does not fit.',
    'If helix fails': 'What to do where the helix does not fit.',
    'Plunge': 'Go straight down anyway. Only with a centre-cutting tool, ideally into a pre-drilled hole.',
    'Skip': 'Leave that area uncut. Safer: pre-drill it or rough it another way.',
  },
  'entry-feeds': {
    'Entry feeds / speeds': 'Tick to give the entry its own feed and RPM.',
    'Ramp feed rate': 'Feed on the entry ramp or helix.',
    'Ramp spindle speed': 'RPM on the entry. Lower it on long helixes in steel.',
    'Dwell before cut spindle speed': 'Wait this long after the RPM change so the spindle is up to speed before it cuts.',
  },
  'entry-method-hst': { 'Entry method': 'How the dynamic tool gets down to depth. The drop-down lists the ways.' },
  'entry-pitch': {
    'Z clearance': 'Height above the stock where the helix or ramp begins.',
    'Plunge angle': 'How steep the entry goes down.',
    'Entry pitch': 'Z drop per turn of the helix. Pitch and angle are two ways to say the same thing.',
  },
  'entry-type': {
    'Off': 'No ramp: the tool plunges straight down.',
    'Ramp': 'The tool zig-zags down along a line.',
    'Helix': 'The tool spirals down. Gentlest on the tool.',
  },
  'extend-entry-exit': {
    'Extend Entry': 'Start the cut before the slot begins.',
    'Extend Exit': 'Carry the cut on past the end of the slot.',
    'Additional entry distance': 'How far before the start.',
    'Additional exit distance': 'How far past the end.',
  },
  'external-corner': { 'External corner break radius': 'Small radius put on the outside corners of the path so the tool flows round them.' },
  'facing-method-head': { 'Auto angle': 'Let Mastercam line the passes up with the longest side of the face.' },
  'facing-method': { 'Cutting method': 'The pattern used to face: zigzag, one way, one pass or dynamic.' },
  'facing-stepover': {
    'Stepover': 'Gap between passes.',
    'Distance': 'Stepover as a distance or a % of the cutter diameter.',
    'Angle': 'Angle of the passes across the face (or between passes in Dynamic).',
  },
  'finish-at': {
    'Finish passes': 'When the finish passes run.',
    'Final depth': 'Only once, at the bottom.',
    'All depths': 'At every depth cut: thin walls, walls that spring.',
    'Add between': 'Add finish passes between the rough depth cuts.',
    'Per number of': 'One finish pass every n rough depth cuts.',
    'Defined by rough depth cuts': 'Finish passes follow the depth cut levels.',
  },
  'finish-pass-hst': {
    'Finish pass': 'Tick to add high-speed finish passes along the walls.',
    'Spacing': 'Gap between finish passes. One pass = the stock left on the wall.',
    'Compensation type': 'How the finish pass is compensated: Computer, Control, Wear…',
  },
  'finish-passes-count': {
    'Finish': 'Tick to add finish passes after the roughing.',
    'passes': 'How many finish passes.',
  },
  'first-pass': {
    'First pass': 'Tick to treat the first pass differently.',
    'Offset': 'Extra distance on the first pass: it starts further out to clean up rough stock.',
    'Feed': 'Feed of the first pass, as a % of the feed.',
  },
  'follow-boundary': {
    'Follow boundary': 'Ramp down along the outline instead of in open space.',
    'On failure only': 'Only where the helix does not fit.',
    'if length exceeds': 'Only on outlines longer than this (to check).',
  },
  'helix-radius-hst': {
    'Helix radius': 'Radius of the entry helix. About the tool radius.',
    'Trochoidal loop radius': 'Size of the loops for a trochoidal entry.',
    'Additional slot width': 'Widen the entry slot by this much.',
    'Center on point': 'Put the helix on a point you pick: a pre-drilled hole for example.',
  },
  'hst-leads': {
    'Horizontal arc entry': 'Arc in plan that brings the tool onto the cut.',
    'Horizontal arc exit': 'Arc in plan that takes it off.',
    'Ramp angle': 'Angle the lead drops at.',
    'Sweep angle': 'How much of a circle the arc covers.',
    'Vertical arc entry': 'Arc in Z that rolls the tool down onto the cut.',
    'Vertical arc exit': 'Arc in Z that rolls it back up.',
  },
  'internal-corner': { 'Internal corner rounding radius': 'Radius put in the inside corners of the path so the tool does not bury itself.' },
  'keep-down-within': {
    'Keep tool down within': 'Tick to keep the tool down between cuts that are close together.',
    'Distance': 'Under this gap the tool stays down.',
    'Percentage of tool diameter': 'The same gap as a % of the tool diameter.',
    'Percentage of diameter': 'The same gap as a % of the tool diameter.',
  },
  'lead-arc': { 'Arc': 'The arc that brings the tool onto the wall.' },
  'lead-entry-exit': { 'Exit': 'The move that takes the tool off the wall: its own line and arc.' },
  'lead-inout': { 'Lead In/Out': 'Tick to add an entry and exit move so the tool never plunges on the wall.' },
  'lead-line': {
    'Line': 'Straight move before the arc.',
    'Perpendicular': 'The line comes in square to the wall. Only when there is no room for tangent.',
  },
  'lead-midpoint': { 'Enter/exit at midpoint in closed contours': 'Start a closed chain in the middle of its longest side so the lead lands on a flat.' },
  'machining-direction': {
    'Machining direction': 'Which way the tool goes round.',
    'Climb': 'Climb: chip thick to thin, better finish, the CNC default.',
    'Conventional': 'Conventional: chip thin to thick. Old machines with backlash, some hard skins.',
  },
  'max-rough-step': { 'Maximum rough step': 'Largest Z step. The depth is split into equal steps no bigger than this.' },
  'micro-lift': {
    'Motion < Gap size, Micro lift': 'Under the gap size the tool lifts slightly on the way back instead of rubbing.',
    'Micro lift': 'Lift the tool slightly on the back of each loop.',
    'Micro lift distance': 'How high it lifts.',
    'Back feed rate': 'Feed on the way back: it is in the air, so fast.',
  },
  'move-between': {
    'Move between cuts': 'How the tool goes from one pass to the next.',
    'Feed rate between cuts': 'Feed used on those link moves.',
  },
  'only-start-end': { 'Only at start and end of operation': 'Go up to Clearance only at the start and the end; in between use Retract.' },
  'override-feed-speed': {
    'Override Feed Speed': 'Tick to give these passes their own feed and RPM.',
    'Feed rate override': 'Feed for these passes.',
    'Spindle speed override': 'RPM for these passes.',
  },
  'ovr-feed': {
    'rate': 'Feed for these passes.',
    'Conventional feed rate': 'Feed used on the conventional moves.',
  },
  'plunge-angle': {
    'Plunge angle': 'How steep the helix or ramp goes down.',
    'Plunge zig angle': 'Angle on the down leg of the ramp.',
    'Plunge zag angle': 'Angle on the way back along the ramp. Same as the zig angle = it drops evenly both ways.',
  },
  'pocket-linearize': { 'Linearization tolerance': 'How close the lines stay to the arcs when arcs have to be broken up.' },
  'ramp-angles': {
    'Auto angle': 'Let Mastercam pick the ramp direction.',
    'XY angle': 'Ramp direction in XY that you choose.',
  },
  'ramp-entry-slot': {
    'Output helixes as arcs': 'Send the ramp out as arcs (G2/G3 with Z) instead of short lines.',
    'Tolerance': 'How close the lines stay to the helix when it goes out as lines.',
  },
  'remach-from': {
    'Compute remaining stock from': 'Where the leftover is worked out from.',
    'All previous operations': 'Every op above this one.',
    'The previous operation': 'Only the op just before.',
  },
  'rest-material': {
    'Rest material': 'Where the leftover comes from.',
    'Previous operations': 'Leftover from the ops above this one.',
    'Roughing tool': 'Leftover from a tool you describe: Mastercam assumes that tool ran everywhere.',
    'Diameter': 'Diameter of that roughing tool.',
    'Corner radius': 'Corner radius of that roughing tool.',
    'Distance': 'Grow or shrink the computed leftover by this much.',
  },
  'roll-corners': { 'Roll cutter around corners': 'What the tool does on outside corners: roll on an arc or go to a sharp point.' },
  'roll-in': {
    'Roll in': 'Tick to roll onto the part on an arc instead of hitting the edge square.',
    'Radius': 'Radius of that roll-in arc.',
    'Clearance': 'How far outside the part it starts.',
  },
  'single-chain': {
    'Single chain only': 'With one chain the slot needs a width and where the chain sits on it.',
    'Left': 'The chain is the left edge of the slot.',
    'Center': 'The chain is the middle of the slot.',
    'Right': 'The chain is the right edge of the slot.',
    'Slot width': 'Width of the slot.',
  },
  'skip-pockets': {
    'Skip pockets': 'Tick to leave out pockets the entry cannot get into.',
    'All': 'Skip all of them.',
    'Smaller than': 'Skip only those smaller than this.',
  },
  'slot-finish': {
    'Finishing passes': 'Tick to finish the slot walls.',
    'Number': 'How many finish passes.',
    'Spacing': 'Gap between them.',
  },
  'stock-floors': { 'Stock to leave on floors': 'Material left on the floor for the finishing op.' },
  'stock-walls': { 'Stock to leave on walls': 'Material left on the walls for the finishing op.' },
  'tapered-walls': { 'Island taper angle': 'Draft on the islands: each step moves out by this angle.' },
  'thin-wall': {
    'Thin wall': 'Tick to finish thin walls in small steps between the roughing, so they never stand tall unsupported.',
    'Max rough stepdown from Depth Cuts': 'The rough step it splits: read from Depth Cuts.',
    'Finish direction': 'Climb or conventional for those finish steps.',
  },
  'tip-comp-drill': {
    'Tip Comp': 'Tick to add the drill point length so the full diameter reaches depth.',
    'Tip Angle': 'Point angle, from the tool (118°, 135°, 140°).',
    'Tip Length': 'Length of the point it adds, worked out from the angle.',
    'Amount': 'Extra break-through below the bottom on through holes.',
  },
  'tip-comp': {
    'Tip compensation': 'Which point of the tool goes to depth.',
    'Tip comp': 'Which point of the tool goes to depth.',
  },
  'tp-type-icons': {
    'Pocket': 'Turn this op into a Pocket.',
    'Drill': 'Turn this op into a Drill.',
    'Dynamic Mill': 'Turn this op into a Dynamic Mill.',
    'Blend Mill': 'Turn this op into a Blend Mill.',
  },
  'troch-area': {
    'Off': 'No loops: the tool cuts straight through, buried or not.',
    'Minimize burial': 'Tick to swap full-width cuts for trochoidal loops.',
    'Feedrate adjustment (% of feedrate)': 'Feed on those loops, as a % of the feed.',
    'Stepover adjustment (% of max stepover)': 'Stepover on those loops, as a % of the max stepover.',
    'Initial loop radius (% of tool dia)': 'First loop size it tries.',
    'Retry loop radius (% of initial loop)': 'Smaller loop it tries next if the first does not fit.',
    'Minimum loop radius (% of tool dia)': 'Smallest loop it will use.',
  },
  'trochoidal': {
    'Trochoidal cuts': 'Where looping (trochoidal) motion is used: nowhere, only where the tool is buried, or everywhere.',
    'Off': 'No loops: the tool cuts straight through, full width where the pattern makes it.',
    'Full material only': 'Loops only where the tool is buried.',
    'Entire pocket': 'Loops everywhere.',
    'Loop radius': 'Size of the loops.',
    'Loop spacing': 'Advance from one loop to the next.',
  },
  'circle-transitions': {
    'High speed entry': 'Tick to come into each pass on an angle instead of straight across.',
    'Angle': 'Angle of that high-speed entry.',
  },
  'thread-lead': {
    'Entry': 'How the cutter gets onto the thread.',
    'Exit': 'How it comes off.',
  },
  'xy-stepover': {
    'XY stepover': 'Gap between passes.',
    'Percentage of diameter': 'Stepover as a % of the tool diameter.',
    'Minimum': 'Smallest gap it may use.',
    'Maximum': 'Largest gap it may use.',
  },
};

// the ten custom drill parameters, per cycle: "2-Drill parameter #4"
const CYCLES = ['Drill/Counterbore', 'Peck Drill', 'Chip Break', 'Tap', 'Bore #1', 'Bore #2', 'Fine Bore', 'Rigid Tapping'];
for (let c = 1; c <= 8; c++) for (let n = 1; n <= 10; n++) {
  EACH_MILL['custom-drill'][`${c}-Drill parameter #${n}`] = `Custom value #${n} for the ${CYCLES[c - 1]} cycle (the number in front is the cycle). Only does something if your post reads it.`;
}
EACH_MILL['corner-rounding']['Profile tolerance'] = 'How far the rounded path may stray from the profile itself.';
EACH_MILL['finish-pass-hst']['Machine finish passes only at final depth'] = 'Run the finish passes once, at the bottom, instead of at every depth cut.';
EACH_MILL['ramp-entry-slot']['Ramp entry'] = 'Tick to ramp down along the slot instead of plunging.';
EACH_MILL['slot-finish']['Spring passes'] = 'Extra passes at the same size to take off what the tool pushed away. 0 usually.';

EACH_MILL['custom-drill']['Drill parameter #10'] = 'Custom value #10 for this cycle. Only does something if your post reads it.';
EACH_MILL['m3-stepover-dyn'] = { ...EACH_MILL['m3-stepover-dyn'], 'Maximize engagement': 'Keep the cutter as loaded as the stepover allows, so it spends less time in thin, rubbing cuts (to check on your part).' };
EACH_MILL['finish-passes-count'] = { ...EACH_MILL['finish-passes-count'], 'Number of passes': 'How many finish passes along the wall.' };
EACH_MILL['blend-cut'].Distance = 'With Along: the gap between passes as a distance (greyed with Across).';
EACH_MILL['drill-stock'] = { ...EACH_MILL['drill-stock'], Depth: 'The stock sets the depth of the holes (to check).' };

EACH_MILL['adv-adjust'] = { ...EACH_MILL['adv-adjust'], Type: 'How this segment is pecked: not at all, or by the peck values below (to check).' };
EACH_MILL['thread-multi'] = { ...EACH_MILL['thread-multi'], Rough: 'The roughing passes: how many, and the stepover between them.', Finish: 'The finish and spring passes after the roughing.' };

// OCR spellings that are real labels of the field: same line as the clean one.
const SAME = {
  'drill-cycle': { Cyde: 'Cycle' },
  'machining-direction': { climb: 'Climb', Oclimb: 'Climb', OConventional: 'Conventional' },
  'stock-walls': { 'Stock t CO': 'Stock to leave on walls' },
};
for (const [f, m] of Object.entries(SAME)) for (const [a, b] of Object.entries(m)) (EACH_MILL[f] ||= {})[a] ??= EACH_MILL[f][b];
EACH_MILL['drill-cycle'].Cycle ??= 'The canned cycle the post outputs: the drop-down lists them.';
EACH_MILL['drill-cycle'].Cyde = EACH_MILL['drill-cycle'].Cycle;
