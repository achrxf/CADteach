// Choices of the drop-downs and option groups of the generated windows (gen-pages.js), by dialog field id
// (dialog-fields.js) — 'field' for the field's only choice control, 'field:label' when one field holds several
// (label = the control's words, lower case, letters and digits only).
// opts: [text as in Mastercam, value, one line, more]. viz: [drawing, its control key, value map] as in choices.js.
// A drop-down captured with one value gets this list; a group of option buttons is matched by its texts.
// Our own words; anything not confirmed in Mastercam is marked "(to check)".
import { CHOICES } from './choices.js';

// reuse the Contour texts where it is the same control
const from = (key, list) => list.map(([t, v]) => [t, v, ...(CHOICES[key].o[v] || ['', ''])]);
const COMP_TYPE = { viz: CHOICES['comp-type'].viz, opts: from('comp-type', [['Computer', 'computer'], ['Control', 'control'], ['Wear', 'wear'], ['Reverse wear', 'reverse-wear'], ['Off', 'off']]) };
const COMP_DIR = { viz: CHOICES['comp-dir'].viz, opts: from('comp-dir', [['Left', 'left'], ['Right', 'right']]) };
const TIP = { viz: CHOICES['tip-comp'].viz, opts: from('tip-comp', [['Tip', 'tip'], ['Center', 'center']]) };
const ROLL = { viz: CHOICES.roll.viz, opts: from('roll', [['None', 'none'], ['Sharp', 'sharp'], ['All', 'all']]) };
const ABS_INC = {
  opts: [
    ['Absolute', 'abs', 'Measured from Z0 of the work plane.', 'A fixed Z whatever the hole or chain does. The safe habit for Clearance and Retract.'],
    ['Incremental', 'inc', 'Measured from the geometry (the chain, or the top of the hole).', 'Follows the part: holes at different heights each get the right Z. Handy for Top of stock and Depth; risky for Clearance.'],
    ['Associative', 'assoc', 'Locked to a point or entity you pick (to check).', 'The height follows the geometry if the model changes.'],
  ],
};
const CLIMB = {
  opts: [
    ['Climb', 'climb', 'Climb: the tooth enters thick and leaves thin.', 'Better finish and tool life. The default on a CNC.'],
    ['Conventional', 'conventional', 'Conventional: the tooth enters thin and rubs before it bites.', 'Old machines with backlash, hard skins, some plastics.'],
  ],
};
const SUB = {
  viz: CHOICES['dc-subm'].viz && [CHOICES['dc-subm'].viz[0], CHOICES['dc-subm'].viz[1], { abs: 'abs', inc: 'inc' }],
  opts: [
    ['Absolute', 'abs', 'The subprogram is written in absolute Z.', 'Each call needs the main program to shift Z itself (to check with your post). Rare.'],
    ['Incremental', 'inc', 'The subprogram is written in G91.', 'The same block steps down each time it is called. The usual one; check the post and verify in Vericut.'],
  ],
};
const ORDER = {
  viz: ['depth-order', 'o', { contour: 'contour', depth: 'depth' }],
  opts: [
    ['By contour', 'contour', 'One chain to full depth, then the next.', 'Least travel. Risky on thin webs between features.'],
    ['By pocket', 'contour', 'One pocket to full depth, then the next.', 'Least travel. Thin walls between pockets flex when the second one goes deep.'],
    ['By region', 'contour', 'One region to full depth, then the next.', 'Least travel between regions.'],
    ['By corner', 'contour', 'One corner to full depth, then the next.', 'For corner pretreatment.'],
    ['By depth', 'depth', 'Level 1 everywhere, then level 2…', 'Keeps thin walls supported and spreads the heat. More moves.'],
  ],
};
const DIR = { viz: CHOICES['dc-dir'].viz && [CHOICES['dc-dir'].viz[0], CHOICES['dc-dir'].viz[1], { down: 'down', up: 'up' }], opts: [['Stepdown', 'down', ...CHOICES['dc-dir'].o['dc-down']], ['Stepup', 'up', ...CHOICES['dc-dir'].o['dc-up']]] };
const STRATEGY = {
  opts: [
    ['Stay inside', 'inside', 'The tool never leaves the chained region.', 'Closed pockets: it has to helix or ramp in.'],
    ['From outside', 'outside', 'The tool may start outside and come in from the open sides.', 'Open pockets, steps, outside material: it walks in from air, no helix needed.'],
  ],
};
const ENTRY_FAIL = {
  opts: [
    ['Plunge', 'plunge', 'Go straight down anyway.', 'Only with a centre-cutting tool, ideally into a pre-drilled hole.'],
    ['Skip', 'skip', 'Leave that area uncut.', 'Safer. Tick Save skipped boundary and deal with it with a drill or a smaller tool.'],
  ],
};

export const FIELD_CHOICES = {
  'comp-type': COMP_TYPE,
  'cutter-comp': COMP_TYPE,
  'finish-pass-hst': COMP_TYPE,
  'comp-dir': COMP_DIR,
  'comp-dir:compdirection': {
    opts: [
      ['Off', 'off', 'No side: the tool centre runs on the chains.', 'Blend Mill: the passes morph between the chains, the tool centre on them (to check).'],
      ...COMP_DIR.opts,
    ],
  },
  'tip-comp': TIP,
  'roll-corners': ROLL,
  'height-buttons': ABS_INC,
  'subprog-mode': SUB,
  'machining-direction': CLIMB,
  'dyn-cutting-method': {
    opts: [
      ...CLIMB.opts,
      ['Zigzag', 'zigzag', 'Passes go back and forth.', 'Blend Mill: least air time; every other pass is conventional.'],
      ['One way', 'one-way', 'Every pass in the same direction.', 'Blend Mill: all climb, comes back in the air. Best finish.'],
    ],
  },
  'area-direction:closedcontourdirection': CLIMB,
  'cut-method-wire': {
    opts: [
      ['One way', 'one-way', 'Open regions cut in one direction only.', 'Every pass climbs; the tool lifts to come back.'],
      ['Zigzag', 'zigzag', 'Open regions cut back and forth.', 'Less air; every other pass is conventional.'],
    ],
  },
  'depth-cut-order': ORDER,
  'dyn-depth': ORDER,
  'depth-direction': DIR,
  'dyn-strategy': STRATEGY,
  'entry-fail': ENTRY_FAIL,
  'save-skipped': ENTRY_FAIL,
  'drill-cycle': {
    opts: [
      ['Drill/Counterbore', 'g81', 'G81 / G82: feed to depth, rapid out (G82 dwells at the bottom).', 'Spot drills, short holes, counterbores. Add a dwell for a clean flat bottom.'],
      ['Peck Drill', 'g83', 'G83: peck, come all the way out, go back in.', 'Deep holes (over 3×D): clears the chips every peck.'],
      ['Chip Break', 'g73', 'G73: peck and back off a little to snap the chip.', 'Stringy materials, moderate depth: faster than full pecks.'],
      ['Tap', 'g84', 'G84: tapping cycle, spindle reverses at the bottom.', 'Floating holder. Feed = pitch × RPM.'],
      ['Bore #1 (feed-out)', 'g85', 'G85: feed in, feed out.', 'Reamers and boring bars where a rapid out would mark the bore.'],
      ['Bore #2 (stop spindle, rapid out)', 'g86', 'G86: feed in, stop the spindle, rapid out.', 'Leaves a scratch line on the way out; roughing bores.'],
      ['Fine Bore (shift)', 'g76', 'G76: orient the spindle, shift off the wall, rapid out.', 'Finish bores with no exit mark. Set the shift direction on the machine.'],
      ['Rigid Tapping Cycle', 'rigid', 'Rigid tapping: spindle and feed locked together.', 'No floating holder needed. Check your post for the code (G84 with M29 on Fanuc).'],
    ],
  },
  'pocket-type': {
    opts: [
      ['Standard', 'standard', 'A closed pocket: rough and finish inside the chain.', 'The everyday pocket.'],
      ['Facing', 'facing', 'Face the area inside the chain, running over the edge.', 'Facing inside a boundary with a pocket pattern.'],
      ['Island facing', 'island-facing', 'Pocket, and also face the tops of the islands.', 'Islands lower than the pocket top get faced on the way.'],
      ['Remachining', 'remachining', 'Only cuts what a bigger tool left behind.', 'Corners and narrow places after a big roughing tool.'],
      ['Open', 'open', 'A pocket with open sides: the tool runs past the open edges.', 'Chain the open side; the path overlaps it so no wall is left there.'],
    ],
  },
  'facing-method': {
    opts: [
      ['Zigzag', 'zigzag', 'Back and forth across the face.', 'Fastest. Every other pass is conventional.'],
      ['One way', 'one-way', 'Always in the same direction, back in the air.', 'Best finish: every pass climbs.'],
      ['One pass', 'one-pass', 'A single pass down the middle.', 'When the cutter is wider than the face.'],
      ['Dynamic', 'dynamic', 'A morphing spiral that keeps the cutter in the cut.', 'Big faces: no air time, steady load.'],
    ],
  },
  'move-between': {
    opts: [
      ['High speed loops', 'loops', 'A smooth loop from one pass to the next.', 'The cutter never stops: best for a face mill.'],
      ['Linear', 'linear', 'A straight move across to the next pass.', 'Sharp turns at each end.'],
      ['Rapid', 'rapid', 'Rapid to the next pass.', 'Fast, but the cutter leaves and re-enters the cut every time.'],
    ],
  },
  'general-start': {
    opts: ['Bottom left', 'Bottom right', 'Top left', 'Top right'].map((t) => [t, t.toLowerCase().replace(' ', '-'), `Start from the ${t.toLowerCase()} corner of the stock (to check).`, 'Put it where the tool can come in from outside the part.']),
  },
  'cut-order': {
    opts: [
      ['Material', 'material', 'Ordered so the material is cut away steadily, no thin bits left to break off.', 'The safe default.'],
      ['Distance', 'distance', 'Ordered by the shortest moves between areas (to check).', 'Less air time; check that no thin wall is left standing.'],
    ],
  },
  'micro-retract': {
    opts: [
      ['Never', 'never', 'The back moves stay at the micro lift height.', 'Keeps everything small and fast.'],
      ['Always', 'always', 'Every back move goes up to the retract height (to check).', 'Only if chips pack in.'],
      ['Minimize', 'minimize', 'Goes up only where it has to (to check).', ''],
    ],
  },
  'open-extension': {
    opts: [
      ['None (ignore stock)', 'none', 'Open chains are not extended.', 'The tool stops at the end of the chain.'],
      ['Extend to stock', 'extend', 'Open chains are run out to the stock (to check).', 'The tool clears all the way to the stock edge.'],
    ],
  },
  'peel-style': {
    opts: [
      ['Dynamic peel', 'dynamic', 'Trochoidal peel: small loops along the slot.', 'Steady engagement, full flute length.'],
      ['Zigzag', 'zigzag', 'Plain back and forth along the slot (to check).', ''],
    ],
  },
  'entry-method-hst': {
    opts: [
      ['Helix only', 'helix', 'Helix down, then cut.', 'Where the helix fits.'],
      ['Helix followed by full medial burial', 'helix-full', 'Helix, then a full-width cut along the middle of the region.', 'Opens a long region fast; hard on the tool.'],
      ['Helix followed by trochoidal medial', 'helix-troch', 'Helix, then trochoidal loops along the middle.', 'Same idea, gentler.'],
      ['Profile', 'profile', 'Ramps along the outline of the region.', 'Narrow regions where a helix does not fit.'],
      ['Medial', 'medial', 'Ramps along the middle line of the region.', ''],
      ['Custom, use entry chain', 'chain', 'Comes in along a chain you pick.', 'Into a pre-drilled hole or along a slot you drew.'],
      ['Plunge only', 'plunge', 'Straight down.', 'Only into a pre-drilled hole or with a centre-cutting tool.'],
    ],
  },
  'entry-pitch': {
    opts: [
      ['Plunge angle', 'angle', 'Set the helix by its angle.', '2–3° in steel, up to 5° in aluminium.'],
      ['Entry pitch', 'pitch', 'Set the helix by its Z drop per turn.', 'Same thing written another way.'],
    ],
  },
  'entry-type': {
    opts: [
      ['Off', 'off', 'No ramp: the tool plunges straight down.', 'Only into a pre-drilled hole.'],
      ['Ramp', 'ramp', 'The tool zig-zags down along a line.', 'Narrow pockets where a helix does not fit.'],
      ['Helix', 'helix', 'The tool spirals down.', 'Gentlest on the tool: use it wherever it fits.'],
    ],
  },
  'entry-direction': {
    opts: [
      ['CW', 'cw', 'Clockwise helix (G2).', 'Inside a pocket with a normal M3 spindle that is a conventional cut on the helix wall.'],
      ['CCW', 'ccw', 'Counter-clockwise helix (G3).', 'Inside a pocket with a normal M3 spindle that is climb on the helix wall: the usual choice.'],
      ['Plunge rate', 'plunge', 'The helix runs at the plunge rate.', 'Slower: safer in steel.'],
      ['Feed rate', 'feed', 'The helix runs at the cutting feed.', 'Fine in aluminium with a gentle angle.'],
    ],
  },
  'skip-pockets': {
    opts: [
      ['All', 'all', 'Skip every pocket the entry cannot get into.', ''],
      ['Smaller than', 'smaller', 'Skip only pockets smaller than the size.', ''],
    ],
  },
  'keep-down-within': {
    opts: [
      ['Percentage of tool diameter', 'pct', 'The gap given as a % of the tool diameter.', 'Scales with the tool.'],
      ['Percentage of diameter', 'pct', 'The gap given as a % of the tool diameter.', 'Scales with the tool.'],
      ['Distance', 'dist', 'The gap given as a distance.', ''],
    ],
  },
  'dyn-stepover': {
    opts: [
      ['Percentage of tool diameter', 'pct', 'Stepover as a % of the tool diameter.', '10–25 % for dynamic roughing.'],
      ['Distance', 'dist', 'Stepover as a distance.', ''],
    ],
  },
  'adjust-start-end': {
    opts: [
      ['Extend', 'ext', 'Make the open chain longer by the length.', 'So the tool starts (or finishes) off the part, not on its edge.'],
      ['Shorten', 'sho', 'Make the open chain shorter by the length.', 'To stop before a wall or a feature at the end of the chain.'],
    ],
  },
  'lead-line': {
    viz: ['lead', 'line', { perpendicular: 'perp', tangent: 'tan' }],
    opts: [
      ['Tangent', 'tangent', 'The line runs on in line with the first move.', 'Smooth entry with no mark. The choice for finishing walls.'],
      ['Perpendicular', 'perpendicular', 'The line meets the wall square.', 'Short approach, leaves a small mark. Roughing, or no room.'],
    ],
  },
  'lead-sub': {
    viz: ['lead', 'line', { perpendicular: 'perp', tangent: 'tan' }],
    opts: [
      ['Tangent', 'tangent', 'The line runs on in line with the first move.', 'Smooth entry with no mark. The choice for finishing walls.'],
      ['Perpendicular', 'perpendicular', 'The line meets the wall square.', 'Short approach, leaves a small mark. Roughing, or no room.'],
    ],
  },
  'corner-pre': {
    opts: [
      ['Include corners', 'include', 'Clear the corners, then the main cut.', 'All in one op.'],
      ['Corners only', 'only', 'Only the corners.', 'Run it as its own op.'],
      ['By corner', 'contour', ORDER.opts[3][2], ORDER.opts[3][3]],
      ['By depth', 'depth', ORDER.opts[4][2], ORDER.opts[4][3]],
    ],
  },
  'blend-cut': {
    opts: [
      ['Across', 'across', 'Passes run from one chain to the other.', 'Most channels.'],
      ['Along', 'along', 'Passes run alongside the chains, morphing from one to the other.', 'Long channels: fewer, longer passes.'],
    ],
  },
  'chamfer-by': {
    opts: [
      ['Width', 'width', 'Chamfer size given as its width.', 'The size on the drawing.'],
      ['Depth', 'depth', 'Chamfer size given as how deep the tool goes.', 'When you know the tool depth you want.'],
    ],
  },
  'chamfer-offsets': {
    opts: [
      ['Top offset', 'top', 'The tool is placed from the top of the chamfer.', 'Rarely used.'],
      ['Bottom offset', 'bottom', 'The tool tip goes this far below the chamfer.', '0.5–1 mm keeps the sharp tip out of the cut.'],
    ],
  },
  'drill-stock': {
    opts: [
      ['Stock model', 'model', 'Use a stock model operation.', 'Uneven castings: the stock model knows the real shape.'],
      ['Stock Setup', 'setup', 'Use the stock box from Stock Setup.', 'A plain block.'],
      ['Feed position', 'feed', 'The stock sets where feeding starts.', 'No air drilling over a low spot.'],
      ['Depth', 'depth', 'The stock sets the depth (to check).', ''],
      ['Both', 'both', 'The stock sets both.', ''],
    ],
  },
  limits: {
    opts: [
      ['DELETE motion that exceeds limits', 'delete', 'Moves outside the limits are removed.', 'Holes outside are simply not drilled.'],
      ['MODIFY motion that exceeds limits', 'modify', 'Moves outside the limits are clipped to the limit.', ''],
    ],
  },
  'thread-direction': {
    opts: [
      ['Top to bottom', 'down', 'The helix starts at the top and goes down.', 'Right-hand ID thread: conventional.'],
      ['Bottom to top', 'up', 'The helix starts at the bottom and climbs.', 'Right-hand ID thread: climb. The usual choice.'],
    ],
  },
  'thread-type': {
    opts: [
      ['ID thread', 'id', 'Internal thread: in a hole.', ''],
      ['OD thread', 'od', 'External thread: on a boss or a shaft.', ''],
      ['Right-hand thread', 'rh', 'Right-hand thread: the normal one.', ''],
      ['Left-hand thread', 'lh', 'Left-hand thread.', 'Only when the drawing says LH.'],
    ],
  },
  'thread-multi': {
    opts: [
      ['Plunge rate', 'plunge', 'Moves between passes at the plunge rate.', ''],
      ['Rapid', 'rapid', 'Moves between passes in rapid.', ''],
      ['Feed rate', 'feed', 'Moves between passes at the feed.', ''],
    ],
  },
  'thread-lead': {
    opts: [
      ['Standard', 'standard', 'An arc onto the thread.', 'The usual one.'],
      ['Gradual', 'gradual', 'The cutter comes in gradually by an engagement percentage.', 'Hard materials and big threads: no full engagement at once (to check).'],
    ],
  },
  'troch-area': {
    opts: [
      ['Off', 'off', 'No loops.', ''],
      ['Minimize burial', 'min', 'Where the tool would be buried, it loops instead.', 'On in steel and titanium.'],
    ],
  },
  trochoidal: {
    opts: [
      ['Off', 'off', 'No loops.', ''],
      ['Full material only', 'full', 'Loops only where the tool would cut full width.', 'With a High Speed pattern.'],
      ['Entire pocket', 'all', 'Loops everywhere.', 'Slow; for very hard material.'],
    ],
  },
  'remach-from': {
    opts: [
      ['All previous operations', 'all', ...CHOICES.remach.o['rm-all']],
      ['The previous operation', 'prev', ...CHOICES.remach.o['rm-prev']],
      ['Roughing tool diameter', 'tool', ...CHOICES.remach.o['rm-tool']],
    ],
  },
  'rest-material': {
    opts: [
      ['Previous operations', 'prev', 'Leftover from the ops above this one.', 'The usual pick when the roughing is in the same file.'],
      ['Roughing tool', 'tool', 'Leftover from a tool you describe.', 'Give its diameter and corner radius. Works even if that op is in another file.'],
    ],
  },
  'rest-material:restmaterial': {
    opts: [['All groups', 'all', 'Leftover worked out from the ops of every toolpath group in the file (to check).', 'Pick a group in the list on the right to look at that one only (to check).']],
  },
  'rest-material:adjustmentstoremainingstock': {
    opts: [
      ['Use as computed', 'computed', 'Use the leftover exactly as Mastercam works it out.', 'The default.'],
      ['Adjust remaining stock', 'adjust', 'Grow or shrink the leftover by the Distance below (to check).', 'A bit extra to be safe when the roughing was uneven.'],
    ],
  },
  'tool-axis:outputformat': {
    opts: [
      ['3 axis', '3', 'Plain 3-axis holes, along the tool plane.', 'A 3-axis mill.'],
      ['4 axis', '4', 'Holes round a 4th axis.', ''],
      ['5 axis', '5', 'Holes on any axis, by lines or points.', ''],
    ],
  },
  'tool-axis:toolaxiscontrol': {
    opts: [
      ['Plane', 'plane', 'Every hole is drilled along the tool plane of the op.', 'The normal case on a 3-axis job.'],
      ['Line', 'line', 'Each hole follows a line you pick (to check).', 'Holes at different angles in one op, on a 5-axis.'],
    ],
  },
  'tool-axis:backplotrotaryaxis': {
    opts: [
      ['X axis', 'x', 'The backplot turns the part around X (to check).', 'Match it to the 4th axis of your machine.'],
      ['Y axis', 'y', 'The backplot turns the part around Y (to check).', ''],
    ],
  },
  'safety-zone:axisofrotation': {
    opts: [['5 axis', '5', 'Moves through the safety zone may turn on any axis (to check).', 'Only matters with a safety zone shape set.']],
  },
  'comp-values:type': {
    opts: [
      ['None', 'none', 'No segment peck: the cycle pecks the same all the way.', ''],
      ['Depth', 'depth', 'Segments set by depth (to check).', ''],
    ],
  },
  'adv-adjust:type': {
    opts: [
      ['None', 'none', 'No pecking in this segment: the drill goes straight through it.', ''],
      ['Peck', 'peck', 'Peck through this segment with the First / Nominal / Minimum peck values (to check).', 'Deep or stringy segments.'],
    ],
  },
  'helix-finish:finishmethod': {
    opts: [
      ['Helix upwardly', 'up', 'The finish pass spirals up from the bottom.', 'It ends at the top, clear of the floor. Check which way gives climb with your spindle direction.'],
      ['Helix downwardly', 'down', 'The finish pass spirals down from the top (to check).', ''],
      ['Circle', 'circle', 'A flat full circle at the bottom (to check).', ''],
    ],
  },
  'hole-segments:holetype': {
    opts: [['', 'none', 'Greyed until a solid hole is picked: then it shows the hole type Mastercam read from the model (to check).', '']],
  },
  'single-chain': {
    opts: [
      ['Left', 'left', 'The chain is the left edge of the slot.', ''],
      ['Center', 'center', 'The chain is the middle of the slot.', ''],
      ['Right', 'right', 'The chain is the right edge of the slot.', ''],
    ],
  },
  'finish-at': {
    viz: CHOICES['mp-when'].viz && [CHOICES['mp-when'].viz[0], CHOICES['mp-when'].viz[1], { all: 'all', final: 'final' }],
    opts: [
      ['All depths', 'all', ...CHOICES['mp-when'].o.all],
      ['Final depth', 'final', ...CHOICES['mp-when'].o.final],
      ['Defined by rough depth cuts', 'rough', 'Finish passes follow the depth cut levels.', ''],
      ['Add between', 'between', ...CHOICES['mp-add'].o['mp-between']],
      ['Per number of', 'per', ...CHOICES['mp-add'].o['mp-per']],
    ],
  },
};

// ---- 3D High Speed windows (2025). Our words; what a capture did not show is marked "(to check)". ----
const M3_CLIMB = [
  ['Climb', 'climb', 'Climb: the tooth enters thick and leaves thin.', 'Best finish and tool life on a rigid CNC. The default on closed loops.'],
  ['Conventional', 'conventional', 'Conventional: the tooth enters thin and rubs before it bites.', 'Old machines with backlash, or a hard skin on a casting.'],
];
const M3_OPEN = [
  ['One Way', 'one-way', 'Every pass in the same direction; the tool comes back in the air.', 'Same cutting conditions on every pass: the most even finish.'],
  ['Zigzag', 'zigzag', 'Passes go back and forth.', 'Least air time. Every other pass is conventional, so the finish can show it.'],
];
const M3 = {
  type: {
    opts: [
      ['Roughing', 'roughing', 'The gallery shows the roughing toolpaths.', 'Area Roughing and Dynamic OptiRough: clear the bulk, leave an even skin.'],
      ['Finishing', 'finishing', 'The gallery shows the finishing toolpaths.', 'Waterline, Scallop, Raster, Pencil… Click one and this op becomes it.'],
    ],
  },
  cutting: {
    opts: [...M3_CLIMB, ...M3_OPEN,
      ['Down mill', 'down-mill', 'Every pass cuts downhill; the Down / up mill box below sets the overlap (to check).', 'A ball nose cutting downhill does not rub at its centre.'],
      ['Up mill', 'up-mill', 'Every pass cuts uphill (to check).', 'Steep faces in hard material: the tool climbs into the cut.'],
    ],
  },
  optimize: {
    opts: [
      ['By depth', 'by-depth', 'A whole level everywhere before the next one.', 'Even load and heat; more moves between areas.'],
      ['Material', 'material', 'Finish one area top to bottom before moving to the next.', 'Separate cavities: much less travel.'],
    ],
  },
  boundary: {
    opts: [
      ['None', 'none', 'No automatic boundary: only the chains you pick limit the toolpath.', 'The usual setting: draw the boundary you want.'],
      ['Silhouette', 'silhouette', 'The outline of the machining geometry seen from the top (to check).', 'Quick when the whole model is to be cut.'],
    ],
  },
  strategy: {
    opts: [
      ['From outside', 'outside', 'The tool starts outside the boundary and works in, entering in air.', 'Cores and open shapes: no helix needed.'],
      ['Stay inside', 'inside', 'The tool never leaves the boundary and has to enter the material.', 'Cavities: set the helix on Entry Motion.'],
    ],
  },
  contain: {
    opts: [
      ['Tool tip', 'tip', 'The boundary limits the centre of the tool end.', 'What you see is what you get on flat areas.'],
      ['Tool contact point', 'contact', 'The boundary limits the point that touches the surface.', 'On a slope the contact point is off to the side: the tool reaches further, so a slope ends cleanly at the boundary.'],
    ],
  },
  compensate: {
    opts: [
      ['Inside', 'inside', 'The whole tool stays inside the boundary.', 'Keeps off a wall or a finished face beside the boundary.'],
      ['Center', 'center', 'The tool centre runs on the boundary.', 'The usual setting.'],
      ['Outside', 'outside', 'The tool may run a full radius past the boundary.', 'Finish an edge right to the end with no step left.'],
    ],
  },
  skip: {
    opts: [
      ['Skip all', 'all', 'Leave out every closed area the tool would have to plunge into.', 'Drill or rough them with another op.'],
      ['Smaller than', 'smaller', 'Leave out only the closed areas smaller than the size given.', 'Small pockets a big tool cannot helix into.'],
    ],
  },
  trimmed: {
    opts: [
      ['Closed offsets', 'closed', 'Every pass is a closed loop round the area.', 'No lifts: best on cavities and cores.'],
      ['Trimmed offsets', 'trimmed', 'The loops are trimmed where they leave the area: open passes.', 'Areas open on one side.'],
    ],
  },
  project: {
    opts: [
      ['2D', '2d', 'The chains are dropped straight down onto the model along the tool axis.', 'Chains drawn flat on the top view: the usual case.'],
      ['3D', '3d', 'The chains are used as drawn in space (to check).', 'Chains drawn on the surface itself.'],
    ],
  },
  critical: {
    opts: [
      ['Include flats', 'flats', 'A level is added exactly on every flat found.', 'No step left on flat shoulders.'],
      ['Manual', 'manual', 'Levels only at the depths you pick with the arrow below (to check).', 'One shoulder that matters.'],
    ],
  },
  depthorder: {
    opts: [
      ['By depth', 'by-depth', 'A whole level all round before the next one down.', 'Thin walls stay supported.'],
      ['Optimize', 'optimize', 'One area top to bottom before the next.', 'Less travel between separate areas.'],
    ],
  },
  regions: { opts: [['Regions', 'regions', 'Finish one area before moving to the next (other orders in the list — to check).', 'Less travel between islands.']] },
  offsets: { opts: [['Closed offsets', 'closed', 'The shallow areas are cut with loops round each area (other methods in the list — to check).', 'Even finish with no lifts.']] },
  flats: {
    opts: [
      ['Include flats', 'include', 'The flats are cut, with the Flat stepover.', 'Everything in one op.'],
      ['Exclude flats', 'exclude', 'The flats are left out (to check).', 'Do them with Horizontal Area and a bull nose.'],
    ],
  },
  contact: { opts: [['Flute contact', 'flute', 'The slope limit is judged where the flute touches the surface (other rules in the list — to check).', 'The usual setting.']] },
  rest: {
    opts: [
      ['Previous operations', 'prev', 'The stock left by the ops ticked in the tree.', 'Roughing in the same file: the usual pick.'],
      ['Roughing Tool', 'tool', 'The stock a tool you describe would leave (diameter, corner radius).', 'Works even if the roughing is in another file.'],
      ['CAD file', 'cad', 'A stock model from a file (STL / solid).', 'A scanned casting or a stock saved from Verify.'],
    ],
  },
  groups: { opts: [['All groups', 'all', 'The ops of every toolpath group in the file count (to check).', 'Pick a group in the tree to use that one only.']] },
  leads: {
    opts: [
      ['Horizontal', 'horizontal', 'The lead arc lies in the plane of the pass.', 'Waterline and other passes that run round at one Z.'],
      ['Vertical', 'vertical', 'The lead arc comes down from above onto the pass.', 'Raster and passes that run up and down the surface.'],
    ],
  },
  firstlast: {
    opts: [
      ['None', 'none', 'No special lead on the first / last pass.', 'The usual setting.'],
      ['Horizontal', 'horizontal', 'An arc in the plane of the pass (to check).', ''],
      ['Vertical', 'vertical', 'An arc coming down from above (to check).', ''],
    ],
  },
  entry: { opts: [['Helix', 'helix', 'Spiral down into the area with the Helix radius.', 'The gentlest entry. Other methods in the list use the loop and slot boxes (to check).']] },
  linearc: {
    opts: [
      ['Use maximal tolerance value for both', 'max', 'Lines and arcs both get the full Line/Arc tolerance.', 'The default.'],
      ['Tighten Line filtering tolerance', 'line', 'Lines get a smaller share of the tolerance.', 'Straight sections follow the model closer.'],
      ['Tighten Arc filtering tolerance', 'arc', 'Arcs get a smaller share of the tolerance.', 'Round sections follow the model closer.'],
    ],
  },
  fillet: {
    opts: [
      ['Simple Fillet', 'simple', 'Each sharp corner gets one radius.', 'Quick and enough on most paths.'],
      ['Tool Shape Fillet', 'tool', 'Corners are rounded the way a tool of the given shape would leave them.', 'When the path must match a real cutter shape.'],
    ],
  },
  leadson: {
    opts: [
      ['Open passes', 'open', 'Leads only on open passes.', 'Closed loops join on themselves.'],
      ['Open and closed passes', 'all', 'Leads on every pass.', 'No mark where a closed loop starts.'],
    ],
  },
  projection: {
    opts: [
      ['NCI', 'nci', 'Project an existing toolpath, picked in the tree.', 'Re-use a 2D path on the surface.'],
      ['Curves', 'curves', 'Project the curves picked on Toolpath Control.', 'Engraving or a groove on a surface.'],
      ['Points', 'points', 'Project the points picked on Toolpath Control.', 'Spot moves at points on the surface.'],
    ],
  },
  rasterangle: {
    opts: [
      ['Custom', 'custom', 'You type the angle of the passes.', 'Run the passes along the length of the shape.'],
      ['Automatic', 'auto', 'Mastercam picks the angle from the area.', ''],
    ],
  },
  directions: { closed: { opts: M3_CLIMB }, open: { opts: M3_OPEN } },
};
Object.assign(FIELD_CHOICES, {
  'm3-type': M3.type,
  'm3-cutting': M3.cutting,
  'm3-directions:closedcontourdirection': M3.directions.closed,
  'm3-directions:opencontourdirection': M3.directions.open,
  'm3-optimize-ud': M3.optimize,
  'm3-boundary': M3.boundary,
  'm3-strategy': M3.strategy,
  'm3-contain': M3.contain,
  'm3-compensate': M3.compensate,
  'm3-skip': M3.skip,
  'm3-trimmed': M3.trimmed,
  'm3-curves': M3.project,
  'm3-blend:project': M3.project,
  'm3-critical': M3.critical,
  'm3-cutorder': M3.depthorder,
  'm3-cutorder:cutorder': M3.regions,
  'm3-hybrid-3d': M3.offsets,
  'm3-hybrid-smooth': M3.flats,
  'm3-contact': M3.contact,
  'm3-rest': M3.rest,
  'm3-rough-tool': M3.rest,
  'm3-cadfile': M3.rest,
  'm3-rest:restmaterial': M3.groups,
  'm3-leads': M3.leads,
  'm3-firstlast': M3.firstlast,
  'm3-entry': M3.entry,
  'm3-linearc': M3.linearc,
  'm3-fillet': M3.fillet,
  'm3-transition': M3.leadson,
  'm3-project': M3.projection,
  'm3-angle': M3.rasterangle,
});
