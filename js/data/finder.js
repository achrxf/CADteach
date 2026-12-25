// "Help me choose": what you want to cut → the toolpaths we'd reach for, best first, with the reason.
export const wants = [
  { id: 'top', name: 'A flat top', p: '2d', picks: [
    ['facing', 'Takes the skin off the block in wide passes and gives you a clean Z0.'],
    ['horizontal-area', 'Only the flat faces of a 3D part, found from the model.']] },
  { id: 'rough', name: 'Lots of stock to remove', p: '2d', picks: [
    ['dynamic-mill', 'Light stepover, full flute, steady load. The first choice for roughing.'],
    ['optirough', 'The same idea for 3D shapes: deep cuts first, then small steps up the slopes.'],
    ['area-mill', 'Softer corners than a plain pocket when you still want offset passes.']] },
  { id: 'wall', name: 'An outside wall', p: '2d', picks: [
    ['contour', 'One tool following the edge. Depth cuts, lead in and out, cutter comp at the machine.'],
    ['dynamic-contour', 'When there is a thick band of stock on the wall: loops instead of a buried tool.']] },
  { id: 'pocket', name: 'A pocket', p: '2d', picks: [
    ['pocket', 'Clears it, steps round islands, finishes floor and walls in one toolpath.'],
    ['dynamic-mill', 'Rough a deep one this way, then finish it with Contour.'],
    ['area-mill', 'Smooth high-speed passes for shallow pockets in aluminium.']] },
  { id: 'slot', name: 'A slot', p: '2d', picks: [
    ['slot-mill', 'Closed slots with two round ends: ramps down, then finishes both sides.'],
    ['peel-mill', 'Open slots in hard material: peels the slot out in loops, never full width.'],
    ['contour', 'A slot the same width as the tool: follow the centre line, ramp down.']] },
  { id: 'hole', name: 'Holes', p: '2d', picks: [
    ['drill', 'Spot, drill, peck, ream, bore, tap: one toolpath, the cycle decides.'],
    ['circle-mill', 'Bigger than your drills, or a flat-bottom counterbore.'],
    ['helix-bore', 'A round, straight bore from solid with an end mill, spiralling down.'],
    ['advanced-drill', 'Stacked materials and long holes: change speed and feed on the way down.']] },
  { id: 'thread', name: 'A thread', p: '2d', picks: [
    ['drill', 'Tap it: the Tap cycle with the pitch as the feed.'],
    ['thread-mill', 'Big threads, titanium and Inconel, or when a broken tap would scrap the part.']] },
  { id: 'edge', name: 'A chamfer or a broken edge', p: '2d', picks: [
    ['model-chamfer', 'Picks the edges from the solid and keeps clear of the walls next to them.'],
    ['contour', 'Contour with the 2D chamfer type: quick, from a chain.'],
    ['chamfer-drill', 'Chamfers on hole edges in one plunge.']] },
  { id: 'text', name: 'Text or a logo', p: '2d', picks: [
    ['engrave', 'V-tool lettering: the depth follows the width of the stroke.'],
    ['contour', 'Single-line fonts: follow the line at a fixed depth.']] },
  { id: 'steep', name: '3D: steep walls', p: '3d', picks: [
    ['waterline', 'Cuts in Z levels, like contour lines on a map. Made for walls.'],
    ['hybrid', 'Waterline on the steep part, scallop on the shallow part, in one toolpath.']] },
  { id: 'shallow', name: '3D: gentle faces', p: '3d', picks: [
    ['scallop', 'Same distance between passes everywhere, so the same cusp everywhere.'],
    ['raster', 'Straight parallel passes. Fast on open, gentle faces.'],
    ['equal-scallop', 'Offsets the passes over the surface for an even finish on mixed shapes.']] },
  { id: 'round', name: '3D: round shapes', p: '3d', picks: [
    ['spiral', 'One unbroken pass from the centre out. No seam, no lift.'],
    ['radial', 'Spokes from a centre: good on shallow round faces.']] },
  { id: 'corner', name: '3D: material left in corners', p: '3d', picks: [
    ['pencil', 'Runs a small ball along the inside corners the big tool could not reach.']] },
];
