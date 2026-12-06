// What each operation backplot shows: the tool in the spindle, its speeds and feeds, and one line
// on the job. The 3D scene (js/viz/preview3d.js) and the DRO (js/views/machine.js) both read this,
// so the tool drawn, the tool named and the cycle time always agree.
// Block: 100 × 70 × 25 aluminium 6061, G54 = X0 Y0 on the centre of the block, Z0 on its top.
// S in RPM, F in mm/min (cutting feed), dia in mm.

export const STOCK_NOTE = 'Block 100 × 70 × 25, 6061 · G54 X0 Y0 centre, Z0 top';

export const backplots = {
  facing: { t: 1, tool: 'Ø50 face mill, 5 inserts', dia: 50, s: 3800, f: 2400, note: 'One way at Z-1, 70 % stepover, the tool clears both ends by 4 mm' },
  contour: { t: 2, tool: 'Ø10 flat end mill, 3 fl', dia: 10, s: 12000, f: 2200, note: 'Finish a boss left 4 mm over: 3 depth cuts, climb, arc in and out' },
  'dynamic-contour': { t: 4, tool: 'Ø10 HEM end mill, 5 fl', dia: 10, s: 15000, f: 4500, note: 'Takes 8 mm off the walls in 2 mm slices at full depth' },
  pocket: { t: 2, tool: 'Ø10 flat end mill, 3 fl', dia: 10, s: 12000, f: 2200, note: 'Closed pocket 64 × 40 × 12: helix entry, offset cuts, 2 depth cuts' },
  area: { t: 4, tool: 'Ø10 HEM end mill, 5 fl', dia: 10, s: 15000, f: 4500, note: 'Same pocket in one depth: helix down, morph spiral out to the wall' },
  slot: { t: 3, tool: 'Ø8 flat end mill, 3 fl', dia: 8, s: 14000, f: 1100, note: 'Slot 60 × 12 × 8: ramp down the length, then finish the walls' },
  peel: { t: 5, tool: 'Ø8 HEM end mill, 5 fl', dia: 8, s: 15000, f: 3600, note: 'Open slot 16 wide × 10 deep, trochoidal loops at full depth' },
  dynamic: { t: 4, tool: 'Ø10 HEM end mill, 5 fl', dia: 10, s: 15000, f: 4500, note: 'Open channel 50 wide × 18 deep, entered from outside the part' },
  drill: { t: 6, tool: 'Ø8 carbide drill, 140°', dia: 8, s: 6000, f: 1200, note: 'Peck drill (G83), 6 holes Ø8 × 20 deep, 7 mm pecks' },
  'adv-drill': { t: 6, tool: 'Ø8 carbide drill, 140°', dia: 8, s: 6000, f: 900, note: '2 holes Ø8 through in segments: straight entry, pecks back to the segment top, slow break-out' },
  'fbm-drill': { t: 14, tool: 'Ø6.8 carbide drill, 140°', dia: 6.8, s: 7000, f: 1100, note: 'Holes FBM found on the solid: bolt circle of 6 + 2 dowels, G81, shortest order' },
  'process-hole': { t: 14, tool: 'Ø6.8 carbide drill, 140°', dia: 6.8, s: 7000, f: 1100, note: 'Step 1 of an M8 recipe on 4 holes: tap drill Ø6.8 × 16, chip break (G73)' },
  'fbm-mill': { t: 3, tool: 'Ø8 flat end mill, 3 fl', dia: 8, s: 14000, f: 1500, note: 'Two pockets FBM found on the solid, each roughed: helix, offsets, deep one in 2 cuts' },
  'drill-g81': { t: 6, tool: 'Ø8 carbide drill, 140°', dia: 8, s: 6000, f: 1200, note: 'Drill/Counterbore (G81): 6 holes Ø8 × 20 straight down, rapid out' },
  'drill-g73': { t: 6, tool: 'Ø8 carbide drill, 140°', dia: 8, s: 6000, f: 1200, note: 'Chip Break (G73): back 0.5 every 3 mm, never out of the hole' },
  'facing-zigzag': { t: 1, tool: 'Ø50 face mill, 5 inserts', dia: 50, s: 3800, f: 2400, note: 'Zigzag at Z-1: cuts both ways, loops round outside the part between passes' },
  'pocket-zigzag': { t: 2, tool: 'Ø10 flat end mill, 3 fl', dia: 10, s: 12000, f: 2200, note: 'Same pocket, Zigzag roughing at 0°, one finish lap round the wall per depth' },
  'pocket-island': { t: 2, tool: 'Ø10 flat end mill, 3 fl', dia: 10, s: 12000, f: 2200, note: 'Pocket 64 × 40 × 12 round a Ø16 island: offsets in from the wall, a lap round the island' },
  'contour-ramp': { t: 2, tool: 'Ø10 flat end mill, 3 fl', dia: 10, s: 12000, f: 2200, note: 'Contour type Ramp: spirals down the boss 3 mm a lap, then one lap flat at the floor' },
  'thread-down': { t: 8, tool: 'Ø14 thread mill, 2.5 pitch', dia: 14, s: 6000, f: 450, note: 'Same M20 × 2.5 cut Top to bottom: CW down the hole, conventional with M03' },
  'helix-up': { t: 7, tool: 'Ø16 flat end mill, 3 fl', dia: 16, s: 9000, f: 1600, note: 'Same Ø24 bore: rough helix down leaving 0.5, finish helix up at size' },
  circle: { t: 2, tool: 'Ø10 flat end mill, 3 fl', dia: 10, s: 12000, f: 1600, note: 'Bore Ø30 × 14: helix down, rough circle, arc in to the finish pass' },
  helix: { t: 7, tool: 'Ø16 flat end mill, 3 fl', dia: 16, s: 9000, f: 1600, note: 'Bore Ø24 through: helix down, one full circle at the bottom' },
  thread: { t: 8, tool: 'Ø14 thread mill, 2.5 pitch', dia: 14, s: 6000, f: 450, note: 'M20 × 2.5 in a Ø17.5 drilled hole, 18 deep, climbing from the bottom' },
  'chamfer-drill': { t: 9, tool: 'Ø16 spot drill, 90°', dia: 16, s: 6000, f: 400, note: '1 mm chamfer on 6 drilled holes (Ø8 and Ø12)' },
  engrave: { t: 10, tool: 'Ø6 engraver, 90°', dia: 6, s: 18000, f: 600, note: 'MC engraved 0.8 deep, one stroke at a time' },
  blend: { t: 3, tool: 'Ø8 flat end mill, 3 fl', dia: 8, s: 14000, f: 1500, note: 'Wavy channel 4 deep: passes morph from one wall to the other' },
  'model-chamfer': { t: 11, tool: 'Ø8 chamfer mill, 90°', dia: 8, s: 10000, f: 1200, note: '2 mm chamfer round a boss, tip 0.4 below the chamfer' },
  'swept-2d': { t: 12, tool: 'Ø8 ball mill', dia: 8, s: 14000, f: 2000, note: 'Finish an R8 round swept round the boss, 0.7 left by roughing' },
  'swept-3d': { t: 12, tool: 'Ø8 ball mill', dia: 8, s: 14000, f: 2000, note: 'Finish an R9 groove that wanders and climbs, 0.7 left' },
  revolved: { t: 13, tool: 'Ø10 ball mill', dia: 10, s: 12000, f: 2200, note: 'Finish a revolved barrel, arcs over the top, 0.7 left' },
  lofted: { t: 13, tool: 'Ø10 ball mill', dia: 10, s: 12000, f: 2200, note: 'Finish a lofted surface, zigzag along X, 0.7 left' },
  ruled: { t: 13, tool: 'Ø10 ball mill', dia: 10, s: 12000, f: 1800, note: 'Finish a ruled surface, zigzag along Y, 0.7 left' },
  coons: { t: 13, tool: 'Ø10 ball mill', dia: 10, s: 12000, f: 2200, note: 'Finish a Coons patch, zigzag along X, 0.7 left' },
};

export const backplot = (kind) => backplots[kind] || backplots.contour;

// Backplots you can switch between on a toolpath page, one per Mastercam option worth seeing.
export const backplotVariants = {
  facing: [['One way', 'facing'], ['Zigzag', 'facing-zigzag']],
  pocket: [['Standard, offset', 'pocket'], ['Zigzag roughing', 'pocket-zigzag'], ['With an island', 'pocket-island']],
  contour: [['2D', 'contour'], ['2D chamfer', 'model-chamfer'], ['Ramp', 'contour-ramp']],
  'helix-bore': [['Rough only', 'helix'], ['Rough + finish up', 'helix-up']],
  'thread-mill': [['Bottom to top (climb)', 'thread'], ['Top to bottom', 'thread-down']],
  drill: [['Peck (G83)', 'drill'], ['Chip break (G73)', 'drill-g73'], ['Drill (G81)', 'drill-g81']],
};
