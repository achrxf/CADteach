// All things tools: every Mastercam mill tool type with the fields you fill to build it,
// standard sizes, shop notes, and the reference tables you reach for when you make a tool
// (threads, screw holes, fits, standards, holders, inserts, tool materials and coatings).
//
// Field names follow the Mastercam 2025 Define Tool wizard (Select Tool Type → Define Tool Geometry
// → Finalize Properties), read off the 2025 screens. A type whose window uses another word has it in `NAMES`.
// Standard sizes are typical catalogue values: the tool maker's catalogue has the last word.

// ---------------------------------------------------------------------------
// Geometry fields. `mc` is the field in Mastercam, `what` what it is and what Mastercam does with it.
export const FIELDS = {
  D: { mc: 'Cutting diameter', sym: 'D', what: 'The diameter the flutes cut. Mastercam offsets the path by half of it and works out stepover % from it. Type the real size, not the nominal, if you measured it; wear goes in the machine offset, not here.' },
  Lc: { mc: 'Cutting length', sym: 'Lc', what: 'Flute length: how deep the edges reach. Depth past it means the shank or neck rubs the wall. Mastercam uses it in collision and reach checks, so do not round it up.' },
  Ls: { mc: 'Shoulder length', sym: 'Ls', what: 'From the tip to where the tool gets thicker (end of the neck). On a necked tool this is the real reach.' },
  Dsh: { mc: 'Shoulder diameter', sym: 'Ds', what: 'The neck or relief diameter between the flutes and the shank. On a plain tool it equals the cutting diameter; on a necked tool it is a bit smaller.' },
  Dk: { mc: 'Shank diameter', sym: 'Dk', what: 'The part that goes into the holder (h6 on carbide). Mastercam draws it and checks it against the part; the holder grips it.' },
  L: { mc: 'Overall length', sym: 'L', what: 'Total length tip to end. With the holder it sets the stick-out the simulation and Vericut use: measure it on the presetter if you can.' },
  rc: { mc: 'Corner radius', sym: 'r', what: 'Radius on the cutting corner. 3D toolpaths and the stock model use it; 2D toolpaths still put the tip at the depth you program, so the radius is left as a fillet at the bottom of the wall.' },
  pt: { mc: 'Tip angle', sym: 'α', what: 'Included point angle. Mastercam uses it for the tip length, so Depth and Tip comp on the drill cycle break through properly.' },
  ca: { mc: 'Angle', sym: 'α', what: 'Included angle of the cone: 90° for a standard chamfer, 60° or 82° for countersinks to match screw heads.' },
  ta: { mc: 'Taper angle', sym: 'α', what: 'Angle per side of the cone, measured from the tool axis.' },
  d0: { mc: 'Tip diameter', sym: 'd', what: 'Diameter of the flat at the very tip. Mastercam needs it to know where on the cone the chamfer lands.' },
  P: { mc: 'Pitch', sym: 'P', what: 'Distance between threads (mm). For a tap it sets the feed: feed = rpm × pitch. For a thread mill it is the pitch of the teeth.' },
  pd: { mc: 'Pilot diameter', sym: 'dp', what: 'Diameter of the pilot that runs in the hole. Pick it to suit the drilled clearance hole.' },
  pl: { mc: 'Pilot length', sym: 'lp', what: 'How long the pilot is. The hole under the counterbore must be at least this deep.' },
  pr: { mc: 'Profile radius', sym: 'Rp', what: 'The big radius of the side (or of the end, on a lens). The stepover comes from this one: R80 leaves the same ridge as a ball of Ø160.' },
  rr: { mc: 'Radius', sym: 'R', what: 'The form radius the tool leaves on the edge (corner-rounding tools).' },
  w: { mc: 'Cutting length', sym: 'w', what: 'On a disc tool this is the width (thickness) of the disc, the width of the slot it cuts in one pass.' },
  bar: { mc: 'Shoulder diameter', sym: 'Db', what: 'The bar diameter. It must fit inside the bore with room for chips.' },
  ins: { mc: 'Number of flutes', sym: 'z', what: 'Number of inserts that actually cut. Feed per tooth × this × rpm is the feed.' },
};

// Where one tool type calls a field something else in its window: [name, note]
export const NAMES = {
  bull: { rc: ['Radius', 'Tip / corner treatment: press the third button first, then type it.'] },
  chamfer: { D: ['Outer diameter'], ca: ['Chamfer angle', 'Mastercam wants it per side: type 45 for a 90° cutter.', 2] },
  spot: { D: ['Drill diameter'] }, drill: { D: ['Drill diameter'] },
  center: { D: ['Shank diameter'], pd: ['Drill diameter'], pl: ['Drill length'], pt: ['Shoulder angle', 'The 60° cone. The tip of the pilot has its own box, Drill angle.'] },
  tap: { D: ['Nominal diameter'] },
  cbore: { pd: ['Pilot diameter', 'The Counterbore window has no pilot. Keep the size on your tool sheet.'], pl: ['Pilot length', 'Not in the Counterbore window either.'] },
  csink: { D: ['Outer diameter'], ca: ['Tip angle (included)', 'The full angle here, not per side.'], d0: ['Tip flat', 'Not in the Countersink window: it draws a sharp point.'] },
  face: { Dk: ['Upper diameter'] },
  disc: { w: ['Thickness'] },
  taper: { ta: ['Angle'], rc: ['Radius', 'Greyed until Corner type is something else than None.'] },
  engrave: { D: ['Outer diameter'], ca: ['Angle', 'Per side: type 15 for a 30° bit.', 2] },
  thread: { D: ['Outside diameter'] },
  radius: { D: ['Outer diameter', 'Not asked: it is the tip diameter plus twice the radius.'], rr: ['Radius'] },
  oval: { rc: ['Corner radius'], Lc: ['Cutting length', 'Follows from the diameter and the two radii.'] },
};
/** The name of a field in the window of one tool type. */
export const mcField = (t, k) => NAMES[t?.id]?.[k]?.[0] || FIELDS[k].mc;
export const mcNote = (t, k) => NAMES[t?.id]?.[k]?.[1] || '';
/** The number to type in Mastercam (some windows want the angle per side). */
export const mcValue = (t, k, v) => (NAMES[t?.id]?.[k]?.[2] ? v / NAMES[t.id][k][2] : v);

// Finish properties: the same for every tool (Mastercam 2025 wizard, last page).
export const FINISH = [
  ['Tool number', 'The pocket number in the magazine: T on the tool change.'],
  ['Length offset', 'H number for G43. Keep it equal to the tool number unless your shop says otherwise.'],
  ['Diameter offset', 'D number for G41/G42 when you use Control or Wear compensation.'],
  ['Name', 'What shows on the setup sheet and in the operation list. Put the maker reference here, the operator will thank you.'],
  ['Number of flutes', 'Used for feed per tooth ↔ feed. Wrong flutes = wrong feed on every operation.'],
  ['Material', 'Carbide, HSS… Mastercam uses it when it calculates speeds and feeds from the material library.'],
  ['Spindle direction', 'CW (M03) for almost everything; CCW (M04) for left-hand taps and left-hand tools.'],
  ['Feed rate / Plunge rate / Retract rate', 'Defaults every new operation takes from this tool. Set real ones here and you change less in each toolpath.'],
  ['Spindle speed', 'Default rpm for new operations.'],
  ['Coolant', 'Under the arrow at the bottom of the Operation box. Default coolant for the tool: flood, through-tool, air.'],
];

// ---------------------------------------------------------------------------
// Tool types. kind/st: what cutting.js uses for the numbers.
// draw: shape used by js/viz/tool-draw.js. fields: geometry fields in the order Mastercam asks.
// def: default values (mm, deg). presets: [label, values].
const L6527 = [[3, 8, 57, 6], [4, 11, 57, 6], [5, 13, 57, 6], [6, 13, 57, 6], [8, 19, 63, 8], [10, 22, 72, 10], [12, 26, 83, 12], [16, 32, 92, 16], [20, 38, 104, 20]];
const K6527 = [[6, 10, 54, 6], [8, 12, 58, 8], [10, 14, 66, 10], [12, 16, 73, 12], [16, 22, 82, 16], [20, 26, 92, 20]];
const em = (rows, tag, extra = {}) => rows.map(([D, Lc, L, Dk]) => [`Ø${D} ${tag}`, { D, Lc, Ls: Lc, Dsh: D, Dk, L, ...extra }]);

export const toolTypes = [
  {
    id: 'flat', name: 'Flat end mill', mc: 'Flat endmill', fr: 'Fraise 2 tailles', group: 'mills', kind: 'endmill', st: 'pocket', draw: 'flat',
    jobs: [['dynamic', 'Dynamic roughing'], ['pocket', 'Pocket roughing'], ['slot', 'Slotting'], ['finish', 'Wall finish'], ['helix', 'Helical interpolation']],
    what: 'The workhorse. Square corner, cuts on the side and the end. Roughs, finishes walls and floors, slots, helixes into holes.',
    ops: ['facing', 'contour', 'pocket', 'slot-mill', 'dynamic-mill', 'dynamic-contour', 'area-mill', 'peel-mill', 'circle-mill', 'helix-bore', 'mx-swarf-milling', 'mx-curve'],
    fields: ['D', 'Lc', 'Ls', 'Dsh', 'Dk', 'L'], z: 3,
    def: { D: 10, Lc: 22, Ls: 22, Dsh: 10, Dk: 10, L: 72 },
    presets: [...em(L6527, 'DIN 6527 L (long)'), ...em(K6527, 'DIN 6527 K (short)')],
    std: ['DIN 6527 K / L: solid carbide end mills, short / long series', 'DIN 6535 HA (plain), HB (Weldon flat), HE (Whistle Notch) shanks, tolerance h6', 'DIN 844 / DIN 327: HSS end mills and slot drills'],
    tips: [
      'Flutes: 2–3 for aluminium and plastics (room for the chip), 4–5 for steel and stainless, 5–7 for titanium and Inconel finishing.',
      'Helix 30° is general purpose; 40–45° for aluminium and finishing; variable helix/pitch kills chatter on long tools.',
      'Center-cutting (edges to the middle on the end) is what lets it ramp and plunge. Check it before you program a plunge.',
      'Stick-out: shortest that clears the part and the holder. Twice the stick-out = about 8× the deflection.',
      'Corner protection: a tiny R0.2–R0.5 chamfer or radius makes a "flat" last twice as long. Model it as a Bull endmill with that radius.',
    ],
    mistakes: ['Cutting length typed longer than the real flutes: the simulation is happy, the shank rubs the wall on the machine.', 'Defining a necked tool without the neck: Mastercam thinks the full shank diameter is right behind the flutes and reports false collisions (or misses real ones the other way round).'],
  },
  {
    id: 'bull', name: 'Bull nose end mill', mc: 'Bull endmill', fr: 'Fraise torique', group: 'mills', kind: 'endmill', st: 'dynamic', draw: 'bull',
    jobs: [['dynamic', 'Dynamic roughing'], ['finish', 'Wall finish'], ['pocket', 'Pocket roughing']],
    what: 'An end mill with a radius on the corner. Stronger edge than a flat, leaves a fillet at the bottom of walls. The go-to roughing tool for steel, titanium and 3D work.',
    ops: ['dynamic-mill', 'area-mill', 'dynamic-contour', 'pocket', 'contour', 'facing', 'mx-pocketing', 'mx-auto32'],
    fields: ['D', 'rc', 'Lc', 'Ls', 'Dsh', 'Dk', 'L'], z: 4,
    def: { D: 12, rc: 1, Lc: 26, Ls: 26, Dsh: 12, Dk: 12, L: 83 },
    presets: [...em(L6527.slice(3), 'R0.5 DIN 6527 L', { rc: 0.5 }), ...em(L6527.slice(4), 'R1 DIN 6527 L', { rc: 1 }), ...em([[16, 32, 92, 16], [20, 38, 104, 20]], 'R3 long', { rc: 3 })],
    std: ['Same body standards as flat end mills (DIN 6527, DIN 6535 shanks)', 'Common radii: R0.2, R0.5, R1, R1.5, R2, R3, R4'],
    tips: [
      'Pick the radius from the drawing: if the walls want a R1 at the floor, a R1 bull does walls and floor in one tool.',
      'For 2D floors the flat part is D − 2r wide: stepover is worked out on that, not on D, or you leave ridges.',
      'In titanium and Inconel a bull nose with R1+ is the difference between an edge that lasts and one that chips on the first corner.',
    ],
    mistakes: ['Programming a bull as a flat end mill: the floor-to-wall fillet comes out right on the machine but the stock model and Vericut show a sharp corner, and finishing tools then air-cut or crash into leftover material.'],
  },
  {
    id: 'ball', name: 'Ball end mill', mc: 'Ball endmill', fr: 'Fraise hémisphérique (boule)', group: 'mills', kind: 'ball', st: 'ball', draw: 'ball',
    jobs: [['ball', '3D finishing']],
    what: 'Full radius at the end (r = D/2). Finishes 3D surfaces, fillets and rounded grooves. The swept and surface toolpaths live on it.',
    ops: ['swept-2d', 'swept-3d', 'revolved', 'lofted', 'ruled', 'coons', 'contour', 'mx-unified', 'mx-flow', 'mx-multisurface', 'mx-rotary-advanced'],
    fields: ['D', 'Lc', 'Ls', 'Dsh', 'Dk', 'L'], z: 2,
    def: { D: 6, Lc: 13, Ls: 13, Dsh: 6, Dk: 6, L: 57 },
    presets: em([[2, 4, 50, 4], [3, 8, 57, 6], [4, 11, 57, 6], [6, 13, 57, 6], [8, 19, 63, 8], [10, 22, 72, 10], [12, 26, 83, 12]], 'ball, long'),
    std: ['DIN 6527 bodies with a full radius', 'Corner radius is always half the diameter: Mastercam fills it in for you'],
    tips: [
      'The centre of a ball runs at zero surface speed: tilt (3+2) or keep the contact off the tip if you can; on 3-axis, bump the rpm on flat areas.',
      'Scallop height h from stepover ae: h ≈ ae² / (8 × R). For a 0.005 mm scallop with a Ø6 ball, ae ≈ 0.24 mm.',
      'Effective diameter at shallow depth is much smaller than D, so the real surface speed is lower than the rpm suggests.',
    ],
    mistakes: ['Calling a ball a flat tool in Mastercam: every 3D toolpath gouges or leaves material by up to the full radius.'],
  },
  {
    id: 'chamfer', name: 'Chamfer mill', mc: 'Chamfer mill', fr: 'Fraise à chanfreiner', group: 'edge', kind: 'chamfer', st: 'chamfer', draw: 'chamfer',
    jobs: [['chamfer', 'Chamfering']],
    what: 'A cone with a small flat tip. Breaks edges, chamfers holes, spot-faces a centre, and (upside down in your head) deburrs.',
    ops: ['contour', 'model-chamfer', 'chamfer-drill', 'drill'],
    fields: ['D', 'ca', 'd0', 'Lc', 'Dk', 'L'], z: 3,
    def: { D: 10, ca: 90, d0: 0.5, Lc: 5, Dk: 10, L: 60 },
    presets: [['Ø6 90°', { D: 6, ca: 90, d0: 0.4, Lc: 3, Dk: 6, L: 50 }], ['Ø10 90°', { D: 10, ca: 90, d0: 0.5, Lc: 5, Dk: 10, L: 60 }], ['Ø12 90°', { D: 12, ca: 90, d0: 1, Lc: 6, Dk: 12, L: 70 }], ['Ø16 90°', { D: 16, ca: 90, d0: 1.5, Lc: 8, Dk: 16, L: 75 }], ['Ø10 60°', { D: 10, ca: 60, d0: 0.5, Lc: 8, Dk: 10, L: 60 }], ['Ø12 120°', { D: 12, ca: 120, d0: 1, Lc: 3.5, Dk: 12, L: 70 }]],
    std: ['Angles: 90° (45° per side) most common; 60° and 120° for special chamfers; 82° for inch countersinks'],
    tips: [
      'Mastercam puts the chamfer on the cone using the tip diameter and angle: get both right and the Chamfer width in Contour comes out exact.',
      'Run with the contact point a bit up the cone (Tip offset 0.5–1 mm): the very tip has no surface speed and wears first.',
      'Effective cutting diameter is where the chamfer touches, not D: work rpm out on that or the edge rubs.',
    ],
    mistakes: ['Tip diameter left at 0: Mastercam thinks the tool is sharp, the real 0.5 mm flat lands lower, and every chamfer comes out 0.25 mm small.'],
  },
  {
    id: 'spot', name: 'Spot drill', mc: 'Spot drill', fr: 'Foret à pointer', group: 'holes', kind: 'spot', st: 'spot', draw: 'spot',
    jobs: [['spot', 'Spot / centre']],
    what: 'Short, stiff, pointed. Starts the hole exactly where it should be so the drill does not walk, and can leave the hole chamfer in the same move.',
    ops: ['drill', 'chamfer-drill', 'advanced-drill', 'process-hole'],
    fields: ['D', 'pt', 'Lc', 'Dk', 'L'], z: 2,
    def: { D: 10, pt: 90, Lc: 12, Dk: 10, L: 60 },
    presets: [['Ø6 90°', { D: 6, pt: 90, Lc: 8, Dk: 6, L: 50 }], ['Ø8 90°', { D: 8, pt: 90, Lc: 10, Dk: 8, L: 55 }], ['Ø10 90°', { D: 10, pt: 90, Lc: 12, Dk: 10, L: 60 }], ['Ø12 90°', { D: 12, pt: 90, Lc: 14, Dk: 12, L: 70 }], ['Ø10 120°', { D: 10, pt: 120, Lc: 12, Dk: 10, L: 60 }], ['Ø10 142° (for 140° drills)', { D: 10, pt: 142, Lc: 12, Dk: 10, L: 60 }]],
    std: ['Point angles 90°, 120°, 142°', 'Spot angle ≥ drill point angle, so the drill starts on its point and not on its corners'],
    tips: [
      '90° spot = chamfer for free: spot to depth = hole radius + chamfer and the countersink is done.',
      'Depth for a 90° spot to give a chamfer C on a hole of diameter d: Z = d/2 + C (tip at the centre).',
      'Carbide drills with 140° points start best in a 142° spot, or with no spot at all on a flat face.',
    ],
    mistakes: ['90° spot under a 140° drill without chamfer depth: the drill lands on its outer corners, chips them, the hole goes oversize.'],
  },
  {
    id: 'center', name: 'Centre drill', mc: 'Center drill', fr: 'Foret à centrer', group: 'holes', kind: 'center', st: 'center', draw: 'center',
    jobs: [['center', 'Centre drilling']],
    what: 'Pilot + 60° cone (DIN 333 form A). Made to make lathe centre holes, often used as a spot drill on old mills. A spot drill is better for that.',
    ops: ['drill'],
    fields: ['D', 'pd', 'pl', 'pt', 'Dk', 'L'], z: 2,
    def: { D: 6.3, pd: 2.5, pl: 3.1, pt: 60, Dk: 6.3, L: 45 },
    presets: [['A1.6 × 4', { D: 4, pd: 1.6, pl: 2.2, pt: 60, Dk: 4, L: 35.5 }], ['A2 × 5', { D: 5, pd: 2, pl: 2.5, pt: 60, Dk: 5, L: 40 }], ['A2.5 × 6.3', { D: 6.3, pd: 2.5, pl: 3.1, pt: 60, Dk: 6.3, L: 45 }], ['A3.15 × 8', { D: 8, pd: 3.15, pl: 3.9, pt: 60, Dk: 8, L: 50 }], ['A4 × 10', { D: 10, pd: 4, pl: 5, pt: 60, Dk: 10, L: 56 }]],
    std: ['DIN 333: form A (60°), form B (60° + 120° protective chamfer), form R (radius)', 'Named pilot × body, e.g. A2.5 × 6.3'],
    tips: ['Only the cone should cut: the thin pilot snaps if you feed it like a drill.', 'The wizard draws form A: Drill diameter, Drill length, Drill angle and Shoulder angle.'],
    mistakes: ['Using a centre drill to spot under a 118° or 140° drill: the 60° cone gives the drill nothing to sit in, it skates.'],
  },
  {
    id: 'drill', name: 'Drill', mc: 'Drill', fr: 'Foret', group: 'holes', kind: 'drill', st: 'drill', draw: 'drill',
    jobs: [['drill', 'Drilling']],
    what: 'Makes the hole. HSS twist drills at 118°, carbide drills at 135–140° with through-coolant for speed. Holes are rarely better than ±0.05 off a drill alone.',
    ops: ['drill', 'advanced-drill', 'process-hole', 'fbm-drill'],
    fields: ['D', 'pt', 'Lc', 'Dk', 'L'], z: 2,
    def: { D: 8.5, pt: 140, Lc: 53, Dk: 10, L: 103 },
    presets: [
      ...[[3, 20, 62, 6], [4, 24, 66, 6], [5, 28, 66, 6], [6, 28, 66, 6], [6.8, 34, 79, 8], [8, 41, 79, 8], [8.5, 47, 89, 10], [10, 47, 89, 10], [10.2, 55, 102, 12], [12, 55, 102, 12]].map(([D, Lc, L, Dk]) => [`Ø${D} carbide 3×D (DIN 6537 K)`, { D, pt: 140, Lc, Dk, L }]),
      ...[[6, 44, 82, 6], [6.8, 53, 91, 8], [8, 53, 91, 8], [8.5, 61, 103, 10], [10, 61, 103, 10], [12, 71, 118, 12]].map(([D, Lc, L, Dk]) => [`Ø${D} carbide 5×D (DIN 6537 L)`, { D, pt: 140, Lc, Dk, L }]),
      ...[[3, 33, 61], [4, 43, 75], [5, 52, 86], [6, 57, 93], [8, 75, 117], [10, 87, 133], [12, 101, 151]].map(([D, Lc, L]) => [`Ø${D} HSS jobber (DIN 338)`, { D, pt: 118, Lc, Dk: D, L }]),
    ],
    std: ['DIN 1897 stub (short), DIN 338 jobber, DIN 340 long: HSS twist drills', 'DIN 6537 K (3×D) and L (5×D): carbide drills with DIN 6535 shanks', 'Tolerance on carbide drills usually m7 (a hair over nominal)'],
    tips: [
      'Point length = D / 2 / tan(α/2): about 0.3 × D at 118°, 0.18 × D at 140°. Through holes need that plus 0.5–1 mm: tick Tip comp and Breakthrough.',
      'Carbide with through-coolant: G81 straight in up to 5×D, no peck. Peck (G83 or G73 chip break) for HSS or without through-coolant past 3×D.',
      'Deep holes (>8×D): pilot drill 2–3×D first, enter the long drill slow and at low rpm, then go to speed.',
    ],
    mistakes: ['Tip angle wrong (118 vs 140): Tip comp adds the wrong length and through holes do not break through, or you drill into the fixture.'],
  },
  {
    id: 'tap', name: 'Tap', mc: 'Tap', fr: 'Taraud', group: 'holes', kind: 'tap', st: 'tap', draw: 'tap',
    jobs: [['tap', 'Rigid tapping']],
    what: 'Cuts (or forms) the internal thread. The tap type in Mastercam picks the cycle and the spindle direction: Tap RH posts G84 with M03, Tap LH posts G74 with M04.',
    ops: ['drill', 'advanced-drill', 'process-hole'],
    fields: ['D', 'P', 'Lc', 'Dk', 'L'], z: 1,
    def: { D: 8, P: 1.25, Lc: 20, Dk: 8, L: 90 },
    presets: [['M3 × 0.5 (DIN 371)', { D: 3, P: 0.5, Lc: 9, Dk: 3.5, L: 56 }], ['M4 × 0.7 (DIN 371)', { D: 4, P: 0.7, Lc: 13, Dk: 4.5, L: 63 }], ['M5 × 0.8 (DIN 371)', { D: 5, P: 0.8, Lc: 15, Dk: 6, L: 70 }], ['M6 × 1 (DIN 371)', { D: 6, P: 1, Lc: 17, Dk: 6, L: 80 }], ['M8 × 1.25 (DIN 371)', { D: 8, P: 1.25, Lc: 20, Dk: 8, L: 90 }], ['M10 × 1.5 (DIN 371)', { D: 10, P: 1.5, Lc: 22, Dk: 10, L: 100 }], ['M12 × 1.75 (DIN 376)', { D: 12, P: 1.75, Lc: 24, Dk: 9, L: 110 }], ['M16 × 2 (DIN 376)', { D: 16, P: 2, Lc: 30, Dk: 12, L: 110 }]],
    std: ['DIN 371: M3–M10, reinforced shank (shank ≥ thread)', 'DIN 376: M3 and up, shank smaller than the core so it goes through deep holes', 'DIN 374: fine-pitch taps', 'Thread tolerance 6H for general work (ISO 2/6H marked on the tap)'],
    tips: [
      'Feed is not a choice: F = rpm × pitch. Mastercam does it when the pitch is set on the tool and the cycle is G84.',
      'Spiral flute (35–45°) pulls chips up: blind holes. Spiral point (gun nose) pushes chips forward: through holes. Form taps make no chips at all but need a bigger drill.',
      'Blind holes: drill at least 3–4 pitches deeper than the full thread you need, the tap chamfer does not make full thread.',
    ],
    mistakes: ['Pitch typed wrong on the tool: rigid tapping with a feed that does not match the thread strips it or snaps the tap on the first hole.', 'Tap defined as a drill: Mastercam posts G81/G83 and the tap goes in without synchronised feed.'],
  },
  {
    id: 'reamer', name: 'Reamer', mc: 'Reamer', fr: 'Alésoir', group: 'holes', kind: 'reamer', st: 'reamer', draw: 'reamer',
    jobs: [['reamer', 'Reaming']],
    what: 'Takes a drilled hole to size and finish: H7 in one pass. Removes very little (0.1–0.3 mm on the diameter) and copies the position of the hole it follows.',
    ops: ['drill', 'advanced-drill', 'process-hole'],
    fields: ['D', 'Lc', 'Dk', 'L'], z: 6,
    def: { D: 8, Lc: 24, Dk: 8, L: 100 },
    presets: [['Ø3 H7', { D: 3, Lc: 15, Dk: 3, L: 61 }], ['Ø4 H7', { D: 4, Lc: 19, Dk: 4, L: 75 }], ['Ø5 H7', { D: 5, Lc: 23, Dk: 5, L: 86 }], ['Ø6 H7', { D: 6, Lc: 26, Dk: 6, L: 93 }], ['Ø8 H7', { D: 8, Lc: 33, Dk: 8, L: 117 }], ['Ø10 H7', { D: 10, Lc: 38, Dk: 10, L: 133 }], ['Ø12 H7', { D: 12, Lc: 44, Dk: 12, L: 151 }]],
    std: ['DIN 212 (short machine reamers), DIN 8093 (carbide)', 'Reamer itself made to give H7: marked e.g. "Ø8 H7"'],
    tips: [
      'Stock to leave on the diameter: 0.1–0.2 up to Ø5, 0.2–0.3 for Ø5–20, 0.3–0.5 above. Ø8 H7 → drill 7.8.',
      'A reamer follows the drilled hole: if position matters, spot, drill, then a boring/end mill pass, then ream.',
      'Feed in and out at feed (G85), not rapid out: a rapid retract can scratch the finish.',
    ],
    mistakes: ['Leaving 0.05 or less: the reamer burnishes instead of cutting and the hole comes out under size and shiny.', 'Leaving 0.6 on a Ø6: the reamer chatters, the hole goes bell-mouthed.'],
  },
  {
    id: 'bore', name: 'Boring bar', mc: 'Bore', fr: 'Barre / tête d’alésage', group: 'holes', kind: 'bore', st: 'bore', draw: 'bore',
    jobs: [['bore', 'Boring']],
    what: 'One insert on a bar (or in an adjustable head). Makes holes round, straight and to tolerance in exactly the right place, any size the head can dial.',
    ops: ['drill', 'circle-mill', 'helix-bore'],
    fields: ['D', 'bar', 'Lc', 'Dk', 'L'], z: 1,
    def: { D: 20, bar: 16, Lc: 50, Dk: 20, L: 120 },
    presets: [['Ø10 bore, Ø8 bar', { D: 10, bar: 8, Lc: 30, Dk: 16, L: 100 }], ['Ø16 bore, Ø12 bar', { D: 16, bar: 12, Lc: 45, Dk: 16, L: 110 }], ['Ø20 bore, Ø16 bar', { D: 20, bar: 16, Lc: 50, Dk: 20, L: 120 }], ['Ø32 bore, head', { D: 32, bar: 25, Lc: 60, Dk: 32, L: 140 }]],
    std: ['Bar L/D: steel bars to 4×, carbide to 6–7×, damped bars to 10×'],
    tips: [
      'Bore cycles: G85 (feed in, feed out), G86 (spindle stop, rapid out: leaves a line), G76 fine bore (orient, shift off the wall, rapid out: the clean one).',
      'Fine-bore shift direction is machine-specific (Q value and which way the spindle orients): check it on the machine before the first part.',
      'Last pass: 0.1–0.2 mm on the radius, same rpm and feed as the pass before, so you measure what the next one will do.',
    ],
    mistakes: ['G76 with the shift towards the wall: the insert scrapes a spiral on the way out.'],
  },
  {
    id: 'cbore', name: 'Counterbore', mc: 'Counterbore', fr: 'Fraise à lamer', group: 'holes', kind: 'counterbore', st: 'counterbore', draw: 'cbore',
    jobs: [['counterbore', 'Counterboring']],
    what: 'A flat-bottomed cutter with a pilot that runs in the clearance hole: sinks the head of a cap screw. On CNC an end mill with Circle Mill usually does it better.',
    ops: ['drill', 'circle-mill'],
    fields: ['D', 'pd', 'pl', 'Lc', 'Dk', 'L'], z: 3,
    def: { D: 11, pd: 6.6, pl: 6, Lc: 8, Dk: 10, L: 100 },
    presets: [['M4 (Ø8, pilot 4.5)', { D: 8, pd: 4.5, pl: 5, Lc: 6, Dk: 8, L: 80 }], ['M5 (Ø10, pilot 5.5)', { D: 10, pd: 5.5, pl: 5, Lc: 7, Dk: 10, L: 90 }], ['M6 (Ø11, pilot 6.6)', { D: 11, pd: 6.6, pl: 6, Lc: 8, Dk: 10, L: 100 }], ['M8 (Ø15, pilot 9)', { D: 15, pd: 9, pl: 7, Lc: 10, Dk: 12.5, L: 110 }], ['M10 (Ø18, pilot 11)', { D: 18, pd: 11, pl: 8, Lc: 12, Dk: 12.5, L: 120 }], ['M12 (Ø20, pilot 13.5)', { D: 20, pd: 13.5, pl: 9, Lc: 14, Dk: 16, L: 130 }]],
    std: ['DIN 373: counterbores with fixed pilot for ISO 4762 / DIN 912 cap screws', 'Counterbore sizes: DIN 974-1 (see Screw holes)'],
    tips: ['Dwell (G82) a few revs at the bottom for a flat, clean seat.', 'No pilot? A flat end mill and Circle Mill does every size with one tool and leaves a better floor.'],
    mistakes: ['Pilot bigger than the drilled hole: it jams on the way in. Drill the clearance hole first.'],
  },
  {
    id: 'csink', name: 'Countersink', mc: 'Countersink', fr: 'Fraise à fraiser (conique)', group: 'holes', kind: 'chamfer', st: 'chamfer', draw: 'csink',
    jobs: [['chamfer', 'Chamfering']],
    what: 'A cone for flat-head screws (90° metric, 82° inch) and hole chamfers. Plunges straight down, unlike a chamfer mill that also cuts sideways.',
    ops: ['drill', 'chamfer-drill'],
    fields: ['D', 'ca', 'd0', 'Lc', 'Dk', 'L'], z: 3,
    def: { D: 16.5, ca: 90, d0: 3, Lc: 7, Dk: 10, L: 60 },
    presets: [['Ø10.4 90° (M5)', { D: 10.4, ca: 90, d0: 2.5, Lc: 5, Dk: 6, L: 50 }], ['Ø12.4 90° (M6)', { D: 12.4, ca: 90, d0: 2.8, Lc: 5.5, Dk: 8, L: 56 }], ['Ø16.5 90° (M8)', { D: 16.5, ca: 90, d0: 3.2, Lc: 7, Dk: 10, L: 60 }], ['Ø20.5 90° (M10)', { D: 20.5, ca: 90, d0: 3.5, Lc: 9, Dk: 10, L: 63 }], ['Ø12.4 82° (inch)', { D: 12.4, ca: 82, d0: 2.8, Lc: 6, Dk: 8, L: 56 }]],
    std: ['DIN 335 countersinks, 90° form C', 'Screw head sizes: ISO 10642 (see Screw holes)'],
    tips: ['Depth from Z0 for a countersink diameter Dc with a 90° tool: Z = Dc / 2 (from the theoretical tip). Mastercam Chamfer Drill does this sum for you.', 'Low rpm, it chatters easily: a 3-flute with unequal spacing is quieter.'],
    mistakes: ['Using the tool diameter for the countersink diameter: the head sits proud. The head diameter of the screw sets the countersink, not the tool.'],
  },
  {
    id: 'face', name: 'Face mill', mc: 'Face mill', fr: 'Fraise à surfacer', group: 'big', kind: 'face', st: 'face', draw: 'face',
    jobs: [['face', 'Facing']],
    what: 'A body with inserts that cleans up the top fast. 45° lead for general work, 90° to also cut a shoulder, round inserts for strong edges and high feed.',
    ops: ['facing'],
    fields: ['D', 'ins', 'Lc', 'Dk', 'L'], z: 5,
    def: { D: 50, ins: 5, Lc: 6, Dk: 22, L: 40 },
    presets: [['Ø40, 4 inserts, 45°', { D: 40, ins: 4, Lc: 6, Dk: 16, L: 40 }], ['Ø50, 5 inserts, 45°', { D: 50, ins: 5, Lc: 6, Dk: 22, L: 40 }], ['Ø63, 6 inserts, 45°', { D: 63, ins: 6, Lc: 6, Dk: 22, L: 40 }], ['Ø80, 7 inserts, 45°', { D: 80, ins: 7, Lc: 6, Dk: 27, L: 50 }], ['Ø50, 5 × APMT 1604, 90°', { D: 50, ins: 5, Lc: 15, Dk: 22, L: 40 }]],
    std: ['Shell mill bores (arbor): Ø16, 22, 27, 32, 40 with drive keys (DIN 6357 style arbors)', 'Inserts ISO 1832 coded: SEKN 1203 (45°), APMT 1135 / 1604 (90°), RPMT 10T3 (round)'],
    tips: [
      'Cutter about 1.3–1.5 × the width of cut: the inserts enter and leave at a good angle, and it does not rub at 50% engagement.',
      'Run it off-centre (two-thirds on, one-third off) so the chip is thick on entry, not thin.',
      'Mastercam takes the cutting diameter as the outer edge of the inserts. On a 45° cutter that is the diameter at the tip of the insert, not the body.',
      'On a 45° lead cutter the chip is thinner than fz (factor 0.71): program fz ÷ 0.71 to get the chip you want.',
    ],
    mistakes: ['Number of flutes left at 1 for a 6-insert cutter: the feed comes out six times too slow, the inserts rub and glaze.'],
  },
  {
    id: 'disc', name: 'Slot mill (disc / T-slot / key cutter)', mc: 'Slot mill', fr: 'Fraise disque / 3 tailles', group: 'edge', kind: 'disc', st: 'disc', draw: 'disc',
    jobs: [['disc', 'Side slotting']],
    what: 'A thin disc on a neck: cuts slots and grooves in the side of a wall, O-ring grooves and T-slots below an overhang.',
    ops: ['contour', 'slot-mill'],
    fields: ['D', 'w', 'Dsh', 'Ls', 'Dk', 'L'], z: 6,
    def: { D: 25, w: 3, Dsh: 10, Ls: 12, Dk: 12, L: 70 },
    presets: [['Ø16 × 2, key cutter', { D: 16, w: 2, Dsh: 7, Ls: 10, Dk: 10, L: 60 }], ['Ø25 × 3', { D: 25, w: 3, Dsh: 10, Ls: 12, Dk: 12, L: 70 }], ['Ø32 × 4', { D: 32, w: 4, Dsh: 14, Ls: 16, Dk: 16, L: 80 }], ['T-slot 12 (Ø21 × 9)', { D: 21, w: 9, Dsh: 11, Ls: 18, Dk: 12, L: 74 }]],
    std: ['DIN 850 T-slot cutters (by T-slot size), DIN 6888 Woodruff key cutters'],
    tips: [
      'Tool point is the bottom of the disc: to cut a groove at Z−10 that is 3 wide, the tool goes to Z−13 (or set the tool to the top edge, but say which on the setup sheet).',
      'Mastercam 2027 lets the shank be bigger than the cutting diameter (key cutters); earlier versions need a workaround.',
      'Use Depth cut direction Step up (Contour depth cuts) when you cut under an overhang.',
    ],
    mistakes: ['Wrong reference point (top vs bottom of the disc) between CAM and the presetter: the groove is out by the disc width.'],
  },
  {
    id: 'dovetail', name: 'Dovetail mill', mc: 'Dove mill', fr: 'Fraise queue d’aronde', group: 'edge', kind: 'dovetail', st: 'dovetail', draw: 'dovetail',
    jobs: [['dovetail', 'Dovetail / undercut']],
    what: 'An upside-down cone: cuts dovetail slides and back-chamfers (deburrs the bottom edge of a part without flipping it).',
    ops: ['contour'],
    fields: ['D', 'ta', 'Lc', 'Dsh', 'Dk', 'L'], z: 4,
    def: { D: 16, ta: 30, Lc: 5, Dsh: 6, Dk: 10, L: 60 },
    presets: [['Ø16 60° (30° per side)', { D: 16, ta: 30, Lc: 5, Dsh: 6, Dk: 10, L: 60 }], ['Ø20 45°', { D: 20, ta: 22.5, Lc: 6, Dsh: 8, Dk: 12, L: 63 }], ['Ø25 60°', { D: 25, ta: 30, Lc: 8, Dsh: 10, Dk: 12, L: 70 }]],
    std: ['DIN 1833: dovetail cutters 45° and 60°'],
    tips: ['Rough the slot with an end mill, the dovetail only cleans the angled sides.', 'Approach from outside the part in X/Y at depth, never plunge it.'],
    mistakes: ['Retracting straight up out of an undercut: it rips the top edge. Exit sideways to the open side first.'],
  },
  {
    id: 'lollipop', name: 'Lollipop (undercut ball)', mc: 'Lollipop mill', fr: 'Fraise sphérique à dégagement', group: 'edge', kind: 'lollipop', st: 'lollipop', draw: 'lollipop',
    jobs: [['lollipop', 'Undercut finishing']],
    what: 'A ball (more than a half sphere) on a thin neck. Reaches under overhangs and deburrs the back of holes and edges.',
    ops: ['contour', 'swept-2d', 'mx-port-expert', 'mx-deburr'],
    fields: ['D', 'Dsh', 'Ls', 'Dk', 'L'], z: 2,
    def: { D: 6, Dsh: 3, Ls: 20, Dk: 6, L: 60 },
    presets: [['Ø3 (neck 1.6)', { D: 3, Dsh: 1.6, Ls: 12, Dk: 6, L: 57 }], ['Ø6 (neck 3)', { D: 6, Dsh: 3, Ls: 20, Dk: 6, L: 60 }], ['Ø10 (neck 5.5)', { D: 10, Dsh: 5.5, Ls: 30, Dk: 10, L: 75 }]],
    std: ['270° spheres are typical: check how far it reaches up (undercut angle) in the catalogue'],
    tips: ['Light, fast and many passes: the neck is a fraction of the ball and it deflects.', 'Mastercam 2D toolpaths see it as a ball at the tip: plan the undercut with Swept 2D or a 3D toolpath and check in Vericut.'],
    mistakes: ['Neck diameter left at the ball diameter: collision checks pass where the real neck has room, or the other way round.'],
  },
  {
    id: 'oval', name: 'Barrel cutter (oval form)', mc: 'Oval form', fr: 'Fraise tonneau (ovale)', group: 'edge', kind: 'ball', st: 'ball', draw: 'oval',
    jobs: [['ball', '5 axis finishing']],
    what: 'A small ball at the tip and a side with a very big radius. You lean it on a wall and take a stepover of 3 to 6 mm where a ball takes 0.3.',
    ops: ['mx-unified', 'mx-swarf-milling', 'mx-flow'],
    fields: ['D', 'pr', 'rc', 'Lc', 'Dk', 'L'], z: 4,
    def: { D: 12, pr: 80, rc: 2, Lc: 26.66, Dk: 12, L: 83 },
    presets: [['Ø12 R80 r2', { D: 12, pr: 80, rc: 2, Lc: 26.66, Dk: 12, L: 83 }], ['Ø10 R85 r2', { D: 10, pr: 85, rc: 2, Lc: 24.11, Dk: 10, L: 75 }], ['Ø16 R100 r4', { D: 16, pr: 100, rc: 4, Lc: 31.42, Dk: 16, L: 100 }]],
    std: ['No common standard. The maker gives the profile radius, the tip radius and the angle to lean it to'],
    tips: [
      'It only works on the side it was made for. Get the lean from the catalogue and type it as the side tilt angle.',
      'On the wall the ridge is R − √(R² − (stepover ÷ 2)²) with the profile radius: 4 mm with R80 leaves 0.025 mm.',
      'In Mastercam it sits under Accelerated Finishing, with Barrel form, Taper form, Lens form and Lens barrel form.',
      'Your CAM has to know the exact shape. A few hundredths wrong on the diameter shows as steps.',
    ],
    mistakes: ['Used like a ball mill with the tip: the tip is only R2, so a 1 mm stepover leaves deep lines.', 'A hollow wall with a radius smaller than the profile radius: both ends of the edge dig in.'],
  },
  {
    id: 'lens', name: 'Lens cutter', mc: 'Lens form', fr: 'Fraise lentille', group: 'edge', kind: 'ball', st: 'ball', draw: 'lens',
    jobs: [['ball', '5 axis finishing']],
    what: 'An end mill whose bottom is a slice of a big ball. It finishes nearly flat floors with big steps, standing up straight.',
    ops: ['mx-unified', 'mx-pocketing', 'mx-flow'],
    fields: ['D', 'pr', 'rc', 'Lc', 'Dk', 'L'], z: 4,
    def: { D: 12, pr: 25, rc: 1.25, Lc: 12, Dk: 12, L: 93 },
    presets: [['Ø12 R25 r1.25', { D: 12, pr: 25, rc: 1.25, Lc: 12, Dk: 12, L: 93 }], ['Ø10 R20 r1', { D: 10, pr: 20, rc: 1, Lc: 10, Dk: 10, L: 80 }], ['Ø16 R40 r1.5', { D: 16, pr: 40, rc: 1.5, Lc: 16, Dk: 16, L: 110 }]],
    std: ['No common standard. The maker gives the bottom radius and the corner radius'],
    tips: ['Lean it 3 to 5° along the feed so the middle does not rub.', 'Good for pocket floors in curved skins: the tool stays square to the floor and still steps 2 to 3 mm.'],
    mistakes: ['Near a wall the small corner radius does the cutting. Finish the fillet with a ball.'],
  },
  {
    id: 'taper', name: 'Tapered end mill', mc: 'Taper mill', fr: 'Fraise conique', group: 'edge', kind: 'taper', st: 'taper', draw: 'taper',
    jobs: [['taper', 'Taper wall finish']],
    what: 'A cone with a flat or ball tip. Cuts draft walls (moulds, castings) in one pass, and its thick body reaches deep without bending.',
    ops: ['contour', 'swept-2d', 'ruled', 'mx-blade', 'mx-swarf'],
    fields: ['d0', 'ta', 'rc', 'Lc', 'Dk', 'L'], z: 4,
    def: { d0: 4, ta: 3, rc: 0, Lc: 25, Dk: 10, L: 75, D: 4 },
    presets: [['Ø2 tip, 1° per side, ball', { d0: 2, ta: 1, rc: 1, Lc: 20, Dk: 6, L: 60, D: 2 }], ['Ø4 tip, 3°', { d0: 4, ta: 3, rc: 0, Lc: 25, Dk: 10, L: 75, D: 4 }], ['Ø6 tip, 5°', { d0: 6, ta: 5, rc: 0, Lc: 30, Dk: 12, L: 80, D: 6 }]],
    std: ['Angle is given per side (1°, 1.5°, 3°, 5°…)'],
    tips: ['Cutting diameter in Mastercam is the tip diameter: the diameter grows by 2 × L × tan(angle) up the flutes.', 'Match the tool angle to the draft on the drawing and the wall finishes in one depth.'],
    mistakes: ['Taper angle typed as included (6°) where Mastercam wants per side (3°): the wall comes out at double the draft.'],
  },
  {
    id: 'engrave', name: 'Engraving tool (V-bit)', mc: 'Engrave mill', fr: 'Outil à graver', group: 'edge', kind: 'engrave', st: 'engrave', draw: 'engrave',
    jobs: [['engrave', 'Engraving']],
    what: 'A small V with a tiny flat or point. Cuts text, serial numbers and lines. The width of the line comes from the angle and the depth.',
    ops: ['engrave', 'contour'],
    fields: ['D', 'ca', 'd0', 'Lc', 'Dk', 'L'], z: 2,
    def: { D: 3, ca: 30, d0: 0.2, Lc: 4, Dk: 3, L: 40 },
    presets: [['Ø3, 30°, 0.2 tip', { D: 3, ca: 30, d0: 0.2, Lc: 4, Dk: 3, L: 40 }], ['Ø3, 60°, 0.1 tip', { D: 3, ca: 60, d0: 0.1, Lc: 3, Dk: 3, L: 40 }], ['Ø6, 90°, 0.2 tip', { D: 6, ca: 90, d0: 0.2, Lc: 3, Dk: 6, L: 50 }]],
    std: ['Single-flute (D-cut) or 2-flute; angles 20°, 30°, 45°, 60°, 90°'],
    tips: ['Line width = tip + 2 × depth × tan(angle/2). 30° V, 0.2 tip, 0.3 deep → 0.36 wide.', 'The face is never flat: probe or face it first, engraving depth is only tenths.'],
    mistakes: ['Tip diameter 0 in Mastercam with a real 0.2 flat: the letters come out deeper and wider than the drawing.'],
  },
  {
    id: 'thread', name: 'Thread mill', mc: 'Thread mill', fr: 'Fraise à fileter', group: 'holes', kind: 'thread', st: 'thread', draw: 'thread',
    jobs: [['thread', 'Thread milling']],
    what: 'Teeth with the thread form. Interpolates around the hole (G02/G03 with Z moving one pitch per turn). One tool does any diameter of the same pitch, inside or outside, left or right hand.',
    ops: ['thread-mill'],
    fields: ['D', 'P', 'Lc', 'Dsh', 'Dk', 'L'], z: 3,
    def: { D: 6, P: 1.25, Lc: 14, Dsh: 4.6, Dk: 6, L: 57 },
    presets: [['M6 × 1 (Ø4.5)', { D: 4.5, P: 1, Lc: 12, Dsh: 3.4, Dk: 6, L: 57 }], ['M8 × 1.25 (Ø6)', { D: 6, P: 1.25, Lc: 14, Dsh: 4.6, Dk: 6, L: 57 }], ['M10 × 1.5 (Ø8)', { D: 8, P: 1.5, Lc: 18, Dsh: 6, Dk: 8, L: 63 }], ['M12 × 1.75 (Ø10)', { D: 10, P: 1.75, Lc: 21, Dsh: 7.6, Dk: 10, L: 72 }], ['Single-profile Ø10, 60°', { D: 10, P: 1.5, Lc: 1.5, Dsh: 6, Dk: 10, L: 72 }]],
    std: ['Tool diameter for internal threads: about 0.6–0.75 × the thread size so there is room to interpolate'],
    tips: [
      'Climb mill from the bottom up for a right-hand internal thread (G03 going up).',
      'Mastercam 2025 Tool Edge Feed Rate does the inside-arc feed correction for you; earlier versions program the centre feed by hand.',
      'Tough materials: two or three radial passes instead of one, the tool is long and thin.',
    ],
    mistakes: ['Feed programmed at the edge and posted at the centre on an internal thread: the teeth are overloaded by D/(D − d) and break.'],
  },
  {
    id: 'radius', name: 'Corner-rounding mill', mc: 'Radius mill', fr: 'Fraise à rayonner (quart de rond)', group: 'edge', kind: 'chamfer', st: 'round', draw: 'radius',
    jobs: [['round', 'Edge rounding']],
    what: 'A concave quarter radius on a pilot tip: rolls an R onto an outside edge in one pass along the contour.',
    ops: ['contour', 'swept-2d'],
    fields: ['D', 'rr', 'd0', 'Lc', 'Dk', 'L'], z: 3,
    def: { D: 12, rr: 2, d0: 6, Lc: 4, Dk: 10, L: 60 },
    presets: [['R1 (Ø8)', { D: 8, rr: 1, d0: 5, Lc: 3, Dk: 8, L: 55 }], ['R2 (Ø12)', { D: 12, rr: 2, d0: 6, Lc: 4, Dk: 10, L: 60 }], ['R3 (Ø16)', { D: 16, rr: 3, d0: 8, Lc: 5, Dk: 12, L: 63 }], ['R5 (Ø20)', { D: 20, rr: 5, d0: 8, Lc: 7, Dk: 16, L: 75 }]],
    std: ['Named by the radius: R0.5 … R10'],
    tips: ['Leave a 0.1–0.2 step (tool a hair low) so the radius blends without a ridge on the top face.', 'Mastercam 2027 adds proper shank profiles for radius mills; before that, check the drawn shape against the catalogue.'],
    mistakes: ['Tool too high: the radius starts below the top and leaves a sharp lip you then have to deburr by hand.'],
  },
];
export const toolById = Object.fromEntries(toolTypes.map((t) => [t.id, t]));
export const toolGroups = [
  { id: 'mills', name: 'End mills', blurb: 'Side and end cutting: roughing, walls, floors, 3D.' },
  { id: 'holes', name: 'Hole making', blurb: 'Spot, drill, tap, ream, bore, counterbore and thread.' },
  { id: 'edge', name: 'Edges, forms and undercuts', blurb: 'Chamfers, radii, grooves, dovetails, engraving.' },
  { id: 'big', name: 'Insert cutters', blurb: 'Face mills and shell mills.' },
];

// ---------------------------------------------------------------------------
// Threads.
export const metricCoarse = [
  // size, pitch, cut-tap drill, form-tap drill (null where form taps are uncommon)
  ['M2', 0.4, 1.6, 1.8], ['M2.5', 0.45, 2.05, 2.3], ['M3', 0.5, 2.5, 2.8], ['M4', 0.7, 3.3, 3.7],
  ['M5', 0.8, 4.2, 4.65], ['M6', 1, 5, 5.55], ['M8', 1.25, 6.8, 7.4], ['M10', 1.5, 8.5, 9.3],
  ['M12', 1.75, 10.2, 11.2], ['M14', 2, 12, null], ['M16', 2, 14, null], ['M20', 2.5, 17.5, null], ['M24', 3, 21, null],
];
export const metricFine = [['M8 × 1', 1, 7], ['M10 × 1', 1, 9], ['M10 × 1.25', 1.25, 8.8], ['M12 × 1.25', 1.25, 10.8], ['M12 × 1.5', 1.5, 10.5], ['M14 × 1.5', 1.5, 12.5], ['M16 × 1.5', 1.5, 14.5], ['M20 × 1.5', 1.5, 18.5], ['M24 × 2', 2, 22]];
export const unified = [
  // size, TPI, major (in), tap drill, drill mm
  ['#4-40 UNC', 40, 0.112, '#43', 2.26], ['#6-32 UNC', 32, 0.138, '#36', 2.71], ['#8-32 UNC', 32, 0.164, '#29', 3.45], ['#10-24 UNC', 24, 0.19, '#25', 3.8],
  ['#10-32 UNF', 32, 0.19, '#21', 4.04], ['1/4-20 UNC', 20, 0.25, '#7', 5.11], ['1/4-28 UNF', 28, 0.25, '#3', 5.41], ['5/16-18 UNC', 18, 0.3125, 'F', 6.53],
  ['5/16-24 UNF', 24, 0.3125, 'I', 6.91], ['3/8-16 UNC', 16, 0.375, '5/16', 7.94], ['3/8-24 UNF', 24, 0.375, 'Q', 8.43], ['1/2-13 UNC', 13, 0.5, '27/64', 10.72], ['1/2-20 UNF', 20, 0.5, '29/64', 11.51],
];

// ---------------------------------------------------------------------------
// Screw holes for ISO 4762 (DIN 912) cap screws and ISO 10642 countersunk screws.
// clear: ISO 273 fine / medium / coarse. cb: DIN 974-1 counterbore Ø for ISO 4762. k: head height. dk: head Ø.
export const screwHoles = [
  { s: 'M3', d: 3, fine: 3.2, med: 3.4, coarse: 3.6, dk: 5.5, k: 3, cb: 6.5, csk: 6.72 },
  { s: 'M4', d: 4, fine: 4.3, med: 4.5, coarse: 4.8, dk: 7, k: 4, cb: 8, csk: 8.96 },
  { s: 'M5', d: 5, fine: 5.3, med: 5.5, coarse: 5.8, dk: 8.5, k: 5, cb: 10, csk: 11.2 },
  { s: 'M6', d: 6, fine: 6.4, med: 6.6, coarse: 7, dk: 10, k: 6, cb: 11, csk: 13.44 },
  { s: 'M8', d: 8, fine: 8.4, med: 9, coarse: 10, dk: 13, k: 8, cb: 15, csk: 17.92 },
  { s: 'M10', d: 10, fine: 10.5, med: 11, coarse: 12, dk: 16, k: 10, cb: 18, csk: 22.4 },
  { s: 'M12', d: 12, fine: 13, med: 13.5, coarse: 14.5, dk: 18, k: 12, cb: 20, csk: 26.88 },
  { s: 'M16', d: 16, fine: 17, med: 17.5, coarse: 18.5, dk: 24, k: 16, cb: 26, csk: 33.6 },
  { s: 'M20', d: 20, fine: 21, med: 22, coarse: 24, dk: 30, k: 20, cb: 33, csk: 40.32 },
];

// ---------------------------------------------------------------------------
// ISO 286 limits in µm for the fits used every day. Rows: [over, up to].
export const fitRanges = [[1, 3], [3, 6], [6, 10], [10, 18], [18, 30], [30, 50], [50, 80], [80, 120]];
export const fits = {
  H7: { kind: 'hole', name: 'H7 hole', use: 'Reamed and bored holes, bearing seats, dowel holes', v: [[0, 10], [0, 12], [0, 15], [0, 18], [0, 21], [0, 25], [0, 30], [0, 35]] },
  H8: { kind: 'hole', name: 'H8 hole', use: 'Looser bores, keyway widths, general sliding holes', v: [[0, 14], [0, 18], [0, 22], [0, 27], [0, 33], [0, 39], [0, 46], [0, 54]] },
  g6: { kind: 'shaft', name: 'g6 shaft', use: 'Sliding fit in H7: locating pins that must come out by hand', v: [[-8, -2], [-12, -4], [-14, -5], [-17, -6], [-20, -7], [-25, -9], [-29, -10], [-34, -12]] },
  h6: { kind: 'shaft', name: 'h6 shaft', use: 'Tool shanks, ground pins: snug in H7, still goes in by hand', v: [[-6, 0], [-8, 0], [-9, 0], [-11, 0], [-13, 0], [-16, 0], [-19, 0], [-22, 0]] },
  m6: { kind: 'shaft', name: 'm6 shaft', use: 'Dowel pins (ISO 8734): light press in H7', v: [[2, 8], [4, 12], [6, 15], [7, 18], [8, 21], [9, 25], [11, 30], [13, 35]] },
  p6: { kind: 'shaft', name: 'p6 shaft', use: 'Press fit: bushes, pins that must never move', v: [[6, 12], [12, 20], [15, 24], [18, 29], [22, 35], [26, 42], [32, 51], [37, 59]] },
};
export const reamStock = [['up to Ø5', '0.1–0.2', 'Ø3 H7 → Ø2.85, Ø5 H7 → Ø4.8'], ['Ø5–Ø20', '0.2–0.3', 'Ø6 → 5.8, Ø8 → 7.8, Ø10 → 9.8, Ø12 → 11.8, Ø16 → 15.75'], ['Ø20–Ø50', '0.3–0.5', 'Ø20 → 19.7, Ø25 → 24.7, Ø30 → 29.6']];

// ---------------------------------------------------------------------------
// Spindle tapers and holders.
export const tapers = [
  { name: 'BT30', std: 'JIS B 6339 / MAS 403', taper: '7:24 steep taper', gauge: 31.75, note: 'Small fast machines (drill-tap centres). Light cuts, up to 15–24k rpm with a balanced holder.' },
  { name: 'BT40', std: 'JIS B 6339 / MAS 403', taper: '7:24 steep taper', gauge: 44.45, note: 'The common VMC taper in Europe and Asia. Pull stud must match the drawbar (MAS 403 type I 45° or II 30°).' },
  { name: 'CAT40', std: 'ASME B5.50', taper: '7:24 steep taper', gauge: 44.45, note: 'Same taper as BT40, different flange and pull-stud thread (5/8-11). Not interchangeable with BT40.' },
  { name: 'SK40 / DIN 69871', std: 'DIN 69871 / ISO 7388-1', taper: '7:24 steep taper', gauge: 44.45, note: 'European steep taper, M16 pull stud. Same taper as BT40, different flange.' },
  { name: 'BT50 / CAT50', std: 'MAS 403 / ASME B5.50', taper: '7:24 steep taper', gauge: 69.85, note: 'Big horizontal and heavy vertical machines. Huge stiffness, slower spindles.' },
  { name: 'HSK-A63', std: 'DIN 69893 / ISO 12164', taper: '1:10 hollow taper + face contact', gauge: 63, note: 'Face and taper contact: stiff and repeatable at high rpm. Common on 5-axis and high-speed aluminium machines.' },
  { name: 'BIG-PLUS (BT/CAT)', std: 'BIG KAISER system', taper: '7:24 + face contact', gauge: 44.45, note: 'Steep taper with face contact: more stiffness and Z repeatability. Needs a BIG-PLUS spindle to use the face.' },
];
export const holderTypes = [
  { name: 'ER collet chuck', runout: '0.005–0.02 mm', grip: 'Medium', best: 'Drills, taps, small end mills, odd shank sizes', avoid: 'Heavy roughing with big tools: it can pull out', fr: 'Mandrin à pinces ER' },
  { name: 'Shrink-fit', runout: '≤ 0.003 mm', grip: 'Very high', best: 'Finishing and HSM roughing, long reach, 5-axis (slim nose)', avoid: 'Shanks that are not h6; needs the heater', fr: 'Frettage' },
  { name: 'Hydraulic chuck', runout: '≤ 0.003 mm', grip: 'High', best: 'Reamers, finishing, drills; damps vibration', avoid: 'Very heavy side load roughing (check the maker)', fr: 'Mandrin hydraulique' },
  { name: 'Milling (power) chuck', runout: '0.005–0.01 mm', grip: 'Very high', best: 'Heavy roughing with straight shanks', avoid: 'Tight spaces: the nose is big', fr: 'Mandrin de fraisage' },
  { name: 'Weldon side-lock', runout: '0.01–0.02 mm', grip: 'Positive (cannot pull out)', best: 'Roughing, indexable end mills, U-drills (DIN 6535 HB shank)', avoid: 'Finishing: the screw pushes the tool off-centre', fr: 'Porte-outil Weldon' },
  { name: 'Shell mill arbor', runout: 'Face contact', grip: 'Drive keys', best: 'Face mills and shell mills (Ø16/22/27/32/40 bore)', avoid: '—', fr: 'Mandrin porte-fraise' },
  { name: 'Tapping chuck', runout: '—', grip: 'Square drive', best: 'Taps; synchro/float types take up tiny pitch errors', avoid: 'End mills', fr: 'Porte-taraud' },
  { name: 'Drill chuck', runout: '0.03–0.1 mm', grip: 'Low', best: 'Manual and odd drills', avoid: 'Anything that needs accuracy or side load', fr: 'Mandrin de perçage' },
];
export const collets = [
  ['ER8', '0.5–5', 0.5], ['ER11', '0.5–7', 0.5], ['ER16', '0.5–10', 1], ['ER20', '1–13', 1], ['ER25', '1–16', 1], ['ER32', '2–20', 1], ['ER40', '3–26', 1], ['ER50', '6–34', 1],
];

// ---------------------------------------------------------------------------
// ISO 1832 indexable insert code. One entry per position.
export const insertCode = [
  { pos: 1, name: 'Shape', vals: { A: 'Parallelogram 85°', B: 'Parallelogram 82°', C: 'Rhombic 80°', D: 'Rhombic 55°', E: 'Rhombic 75°', H: 'Hexagon 120°', K: 'Parallelogram 55°', L: 'Rectangle 90°', M: 'Rhombic 86°', O: 'Octagon 135°', P: 'Pentagon 108°', R: 'Round', S: 'Square 90°', T: 'Triangle 60°', V: 'Rhombic 35°', W: 'Trigon 80°' } },
  { pos: 2, name: 'Clearance angle', vals: { A: '3°', B: '5°', C: '7°', D: '15°', E: '20°', F: '25°', G: '30°', N: '0° (negative insert, both sides usable)', P: '11°', O: 'Other (see maker)' } },
  { pos: 3, name: 'Tolerance class', vals: { A: 'Ground, very tight', F: 'Ground, very tight', C: 'Ground', H: 'Ground', E: 'Ground (precise, sharp)', G: 'Ground', J: 'Pressed, tight corner', K: 'Pressed, tight corner', L: 'Pressed, tight corner', M: 'Pressed (most common)', N: 'Pressed', U: 'Pressed, loose' } },
  { pos: 4, name: 'Fixing and chip breaker', vals: { N: 'No hole, no chip breaker', R: 'No hole, chip breaker one side', F: 'No hole, chip breaker both sides', A: 'Cylindrical hole, no chip breaker', M: 'Cylindrical hole, chip breaker one side', G: 'Cylindrical hole, chip breakers both sides', W: 'Hole with 40–60° countersink one side, no chip breaker', T: 'Hole with 40–60° countersink one side, chip breaker', Q: 'Hole 40–60° countersink both sides', U: 'Hole 40–60° countersink both sides, chip breakers', B: 'Hole 70–90° countersink one side', H: 'Hole 70–90° countersink one side, chip breaker', C: 'Hole 70–90° countersink both sides', J: 'Hole 70–90° both sides, chip breakers', X: 'Special (see maker)' } },
  { pos: 5, name: 'Size', note: 'Cutting edge length in mm (diameter for round inserts), two digits: 11 = 11 mm, 12 = 12.7 mm (½"), 16 = 16 mm.' },
  { pos: 6, name: 'Thickness', note: 'Two characters: 02 = 2.38, 03 = 3.18, T3 = 3.97, 04 = 4.76, 05 = 5.56, 06 = 6.35 mm. Milling makers often write it in tenths: APMT 1135 = 3.5 mm thick.' },
  { pos: 7, name: 'Corner', note: 'Corner radius × 10: 04 = R0.4, 08 = R0.8, 12 = R1.2; M0 = round insert (metric). Milling inserts often have two letters instead: the lead angle (A 45°, D 60°, E 75°, P 90°) and the wiper clearance (same letters as position 2), e.g. PD = 90° with a 15° wiper.' },
  { pos: 8, name: 'Edge', vals: { F: 'Sharp', E: 'Rounded (honed)', T: 'Chamfered (T-land)', S: 'Chamfered and rounded', K: 'Double chamfer', P: 'Double chamfer and rounded' } },
  { pos: 9, name: 'Hand', vals: { R: 'Right hand', L: 'Left hand', N: 'Neutral (both)' } },
];
export const commonInserts = [
  ['APMT 1135 PDER', '90° shoulder / small face mills, 11 mm edge, 3.5 thick'],
  ['APMT 1604 PDER', '90° shoulder mills, 16 mm edge, bigger depth of cut'],
  ['SEKN 1203 AFTN', '45° face mills, square, 8 edges on the negative-style ones'],
  ['SEMT 13T3 AGSN', '45° face mills, positive: lower cutting forces'],
  ['RPMT 10T3 M0', 'Round 10 mm: copy milling, high feed, tough materials'],
  ['ONMU 050505', 'Octagon, 16 edges: cheap per edge facing in steel and cast iron'],
  ['LNMU 0303', 'High-feed cutters: small ap, huge fz'],
];

// ---------------------------------------------------------------------------
// Tool materials and coatings. col: rough colour of the coating, for the swatch.
export const substrates = [
  { name: 'HSS', fr: 'ARS', use: 'Cheap drills, taps, form tools, old manual work. Tough, forgiving, slow (about 30% of carbide speeds).' },
  { name: 'HSS-Co (M35 / M42, HSS-E)', fr: 'ARS cobalt', use: '5–8% cobalt: stays hard hotter. Taps and drills for stainless, small-shop end mills.' },
  { name: 'PM-HSS', fr: 'ARS fritté', use: 'Powder-metal HSS: tougher and harder. High-end taps and form cutters.' },
  { name: 'Solid carbide (micro-grain)', fr: 'Carbure monobloc', use: 'Tungsten carbide in cobalt, 6–12% Co. Most end mills, drills and reamers on CNC. Stiff (3× steel), hot-hard, brittle.' },
  { name: 'Cermet', fr: 'Cermet', use: 'Titanium carbonitride inserts: finishing steel with a great surface at high speed. Not for interrupted heavy cuts.' },
  { name: 'Ceramic (SiAlON, whisker)', fr: 'Céramique', use: 'Inserts for Inconel and hard cast iron at very high speed, no coolant (it cracks with thermal shock).' },
  { name: 'CBN', fr: 'CBN', use: 'Cubic boron nitride: hardened steel 45–65 HRC and cast iron. Second hardest after diamond.' },
  { name: 'PCD', fr: 'PCD (diamant polycristallin)', use: 'Aluminium with silicon, copper, CFRP, graphite: lasts hundreds of times longer. Never on steel (carbon dissolves into iron).' },
];
export const coatings = [
  { name: 'TiN', col: '#d6b24a', temp: 600, use: 'Gold. General-purpose HSS and carbide; you can see the wear. Old but honest.' },
  { name: 'TiCN', col: '#7d7b95', temp: 400, use: 'Blue-grey / violet. Harder than TiN, for abrasive work and taps at moderate speed.' },
  { name: 'TiAlN', col: '#4d3f5c', temp: 800, use: 'Violet-black. Steel, cast iron, stainless: forms an alumina layer when hot. Likes dry or air.' },
  { name: 'AlTiN', col: '#2b2730', temp: 900, use: 'Black. More aluminium than TiAlN: hotter work, titanium, hardened steel, HSM.' },
  { name: 'AlCrN', col: '#6c7685', temp: 1100, use: 'Grey-blue. Very hot-hard and oxidation-proof: stainless, Inconel, wet cutting, gear hobs.' },
  { name: 'ZrN', col: '#e0cc8f', temp: 550, use: 'Pale gold. Non-stick for aluminium and non-ferrous.' },
  { name: 'TiB₂', col: '#c8cbd0', temp: 850, use: 'Silver. Very smooth and inert to aluminium: no built-up edge.' },
  { name: 'DLC', col: '#1b1d20', temp: 350, use: 'Black and slippery. Aluminium, copper, plastics. Not for steel.' },
  { name: 'Diamond (CVD)', col: '#7d8486', temp: 600, use: 'Grey and matt. Graphite, CFRP, high-silicon aluminium. Never steel.' },
  { name: 'Uncoated, polished', col: '#b7bcc3', temp: 0, use: 'Mirror flutes: the sharpest edge, for aluminium and plastics.' },
];

// ---------------------------------------------------------------------------
// Representative materials for the cutting-data matrix (ids from reference.js).
export const matrixMats = [['P', 'steel', 'Steel C45'], ['P', 'steel-alloy', '42CrMo4'], ['M', 'stainless', 'Stainless 304/316'], ['K', 'ci-grey', 'Grey cast iron'], ['N', 'al', 'Aluminium 6082'], ['N', 'al-7075', 'Aluminium 7075'], ['S', 'ti', 'Ti-6Al-4V'], ['S', 'inconel', 'Inconel 718'], ['H', 'hard-55', 'Hardened 50–55 HRC'], ['O', 'plastic', 'POM / acetal']];
export const matrixJobs = [
  ['flat', 'dynamic', 'End mill, dynamic roughing'], ['flat', 'slot', 'End mill, full slot'], ['flat', 'finish', 'End mill, wall finish'], ['ball', 'ball', 'Ball, 3D finish'],
  ['face', 'face', 'Face mill (Ø50, 5 inserts)'], ['drill', 'drill', 'Carbide drill'], ['tap', 'tap', 'Tap'], ['reamer', 'reamer', 'Reamer'], ['thread', 'thread', 'Thread mill'],
];

// ---------------------------------------------------------------------------
// Rules of thumb (shop numbers to start from).
export const rules = [
  { t: 'Stick-out', v: 'As short as the part and holder allow', d: 'Deflection grows with the cube of the stick-out and falls with the fourth power of the diameter: 2× longer = 8× more bend, Ø10 instead of Ø8 = 2.4× stiffer. Over 4×D, drop the feed 20–30% or use a necked tool.' },
  { t: 'Ramp angle', v: 'Al 3–5°, steel 2–3°, stainless/Ti 1–2°', d: 'Ramp or helix in, never plunge an end mill that is not centre-cutting. Helix diameter 1.2–1.5 × D on a flat floor so the centre does not leave a post.' },
  { t: 'Plunge feed', v: '30–50% of the cutting feed', d: 'Drop more for long or small tools. Peel Mill and Dynamic entries work out their own.' },
  { t: 'Peck drilling', v: 'Q ≈ 1×D (HSS), none for carbide with through-coolant to 5×D', d: 'G73 (chip-break, small retract) for long chips in aluminium and stainless; G83 (full retract) for deep holes without through-coolant.' },
  { t: 'Through holes', v: 'Depth + point length + 0.5–1 mm', d: 'Point length ≈ 0.3×D at 118°, 0.18×D at 140°. Tick Tip comp in the drill toolpath and set the breakthrough.' },
  { t: 'Blind tapped holes', v: 'Drill 3–4 pitches past the thread', d: 'The tap chamfer (2–3 pitches on spiral flute, form C) does not make full thread.' },
  { t: 'Chip load floor', v: 'Never under about 0.01 mm', d: 'Thinner chips rub, heat and work-harden stainless and titanium. If the maths gives less, lower the rpm, not the feed per tooth.' },
  { t: 'Finishing stock', v: '0.1–0.3 mm walls, 0.1–0.2 floors', d: 'Enough that the finisher cuts, little enough that it does not deflect. Bigger on tall walls and long tools.' },
  { t: 'Coolant', v: 'Flood or through-tool, air for aluminium HSM', d: 'Titanium and stainless: always coolant. Cast iron and graphite: dry with extraction. Ceramic inserts: dry.' },
  { t: 'Tool life sign', v: 'Listen, look at the chip, check the flank', d: 'Blue chips in steel = OK at speed; straw = fine; a squeal or a sudden finish change = stop and look at the edge.' },
];
