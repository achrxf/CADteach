// How to select, for the Multiaxis toolpaths. The part is the one of the backplot (js/viz/mx3d.js) and you pick on it in 3D.
//   ents: what can be picked: { mesh: ['f0' (machined face) | 's0' (solid n)] | chain: name | region: ['f0', name], label, why }
//   steps: { say, short, pick: [ids], role, wrong: { id: message } } or { say, btn }
const W = (page, box) => `Multiaxis Toolpath › ${page}${box ? ` › ${box}` : ''}`;
const ribbon = (n) => `Toolpaths tab → Multiaxis gallery → ${n}.`;
export const mxSelect = {
  'mx-curve': {
    dialog: W('Cut Pattern', 'Curve type'), roles: { a: '3D Curves', b: 'Surface for the tool axis' },
    ents: { line: { chain: 'line', label: 'Groove centre line' }, face: { mesh: ['f0'], label: 'Domed face' }, side: { mesh: ['s0'], label: 'Outside wall', why: 'That is the outside wall.' } },
    steps: [
      { say: 'Cut Pattern, Curve type 3D Curves: press the arrow and click the groove centre line.', short: 'Pick the curve to follow', pick: ['line'], wrong: { face: 'The face comes later. First the curve that the tool follows.' } },
      { say: 'Tool Axis Control, Surface: press the arrow and click the domed face. The tool will stand square to it.', short: 'Pick the face the tool leans on', pick: ['face'], role: 'b', wrong: { side: 'The tool would lie down: it has to stand square to the face that the curve sits on.' } },
      { say: 'Two picks, one of each. Press OK.', short: 'OK', btn: 'OK' }],
    finish: 'The tool follows the line and stays square to the dome all the way round.',
    real: [ribbon('Curve'), 'Cut Pattern: Curve type 3D Curves, arrow, chain the line, OK.', 'Tool Axis Control: Surface, arrow, click the face, End Selection.', 'Collision Control: On projected curve puts the tip on the face, then Vector depth takes it below.'],
    tips: ['The start of the chain is where the tool goes in. Put it where a small mark does not matter.', 'A curve drawn a hair off the face still works: tick On projected curve.', 'Lines instead of a surface: draw short lines across the curve, and the tool blends from one to the next.'],
  },
  'mx-deburr': {
    dialog: W('Cut Pattern', 'Geometry input'), roles: { a: 'Machining geometry', b: 'Exclude edges' },
    ents: { part: { mesh: ['s0', 'f0', 'f1', 'f2'], label: 'The solid' }, hole: { chain: 'hole', label: 'Edge of the round hole' }, slot: { chain: 'slot', label: 'Edge of the slot', why: 'The slot edge has to be broken.' } },
    steps: [
      { say: 'Machining geometry: press the arrow and click the solid. One click takes all of it.', short: 'Pick the solid', pick: ['part'], wrong: { hole: 'You do not pick the edges one by one. Pick the solid, Auto detect finds them.', slot: 'You do not pick the edges one by one. Pick the solid, Auto detect finds them.' } },
      { say: 'The round hole takes a bearing and its edge is finished already. Tick Exclude edges and click that edge.', short: 'Exclude the edge of the round hole', pick: ['hole'], role: 'b' },
      { say: 'Press OK.', short: 'OK', btn: 'OK' }],
    finish: 'Every other sharp edge gets the same break, in one toolpath. (The film shows them all.)',
    real: [ribbon('Deburr'), 'Cut Pattern: Machining geometry, arrow, click the body, End Selection.', 'Edge definition Auto detect. For the edges to leave alone: tick Exclude edges, arrow, pick them.', 'Type the edge size in Path parameter, 0.2 for example.'],
    tips: ['Too many small edges found? Raise the minimal sharp edge angle on Advanced Edge Options.', 'Use a ball or a lollipop. A lollipop reaches the edge below too.', 'Add the clamps as Avoidance geometries.'],
  },
  'mx-swarf-milling': {
    dialog: W('Cut Pattern', 'Geometry selection'), roles: { a: 'Swarf geometries', b: 'Floor geometries' },
    ents: { wall: { mesh: ['f0'], label: 'Leaning walls' }, floor: { mesh: ['s0'], label: 'Floor' }, top: { mesh: ['s1'], label: 'Top of the boss', why: 'The top is not cut with the side of the tool.' } },
    steps: [
      { say: 'Swarf geometries: press the arrow and click the leaning walls.', short: 'Pick the walls', pick: ['wall'], wrong: { floor: 'The floor goes in the next box. First the walls.' } },
      { say: 'Tick Floor geometries, press its arrow and click the floor. The tip will stop on it.', short: 'Pick the floor', pick: ['floor'], role: 'b' },
      { say: 'Press OK.', short: 'OK', btn: 'OK' }],
    finish: 'One lap round the boss, the side of the tool on the wall and the tip on the floor.',
    real: [ribbon('Swarf Milling'), 'Cut Pattern: Swarf geometries, arrow, click the walls (shift-click takes the ones that touch smoothly), End Selection.', 'Tick Floor geometries, arrow, click the floor.', 'Side: Autodetect first. If the tool stands in the metal, choose Left or Right yourself.'],
    tips: ['Do not pick the fillet at the bottom: a tool with that corner radius cuts it by itself.', 'A lead that looks strange at a corner: tick Tilt lines and draw one line where the lean should be exact.', 'Tick Swap if the upper and the lower rail are the wrong way round.'],
  },
  'mx-swarf': {
    dialog: W('Cut Pattern', 'Walls'), roles: { a: 'Lower rail', b: 'Upper rail' },
    ents: { lower: { chain: 'lower', label: 'Lower rail' }, upper: { chain: 'upper', label: 'Upper rail' }, wall: { mesh: ['f0'], label: 'The wall', why: 'Walls is set to Chains here: it wants the two edges and not the face.' }, floor: { mesh: ['s0'], label: 'Floor', why: 'The floor is for Tip control.' }, block: { mesh: ['s1', 's2', 's3', 's4'], label: 'Rest of the block', why: 'That face is not part of the wall.' } },
    steps: [
      { say: 'Walls: Chains. Press the arrow and click the LOWER edge of the wall, near its left end.', short: 'Pick the lower rail', pick: ['lower'], wrong: { upper: 'That is the top edge. Mastercam asks for the lower rail first.' } },
      { say: 'Now the UPPER edge. Click it at the same end, so both arrows run the same way.', short: 'Pick the upper rail, same end', pick: ['upper'], role: 'b' },
      { say: 'Press OK.', short: 'OK', btn: 'OK' }],
    finish: 'The tool lies on both rails at once. Where they turn away from each other, it fans.',
    real: [ribbon('Swarf'), 'Cut Pattern: Walls, Chains, arrow. Chain the lower rail, then the upper rail, then OK.', 'With Surfaces instead: click the walls, then answer the prompts: first surface, first lower rail.', 'Collision Control: Tip control, Lower rail or Plane.'],
    tips: ['Two rails with different numbers of pieces: use Sync mode in the chaining window, By node or By entity.', 'Arrows that point opposite ways twist the tool. Press Reverse on one of them.', 'Check the wall at half height in Verify: that is where a twisted wall gets cut too deep.'],
  },
  'mx-unified': {
    dialog: W('Cut Pattern', 'Pattern'), roles: { a: 'Curve row: Morph', b: 'Machining geometries' },
    ents: { tip: { chain: 'tip', label: 'Top edge of the blade' }, root: { chain: 'root', label: 'Bottom edge of the blade' }, blade: { mesh: ['f0'], label: 'Blade face' }, base: { mesh: ['s0'], label: 'Platform', why: 'The platform is not machined here. It can go in Collision Control.' }, back: { mesh: ['s1', 's2'], label: 'Other side of the blade', why: 'That is the other side. It gets its own operation.' } },
    steps: [
      { say: 'Press the Curve button under the table: a row appears. Style Morph. Its arrow, then click the top edge of the blade.', short: 'Curve row: pick the top edge', pick: ['tip'], wrong: { blade: 'The face goes in Machining geometries. The row wants curves.', root: 'Pick the top one first: the passes start from the first curve.' } },
      { say: 'Same row, second curve: click the bottom edge.', short: 'Pick the bottom edge', pick: ['root'], wrong: { blade: 'One curve is missing: Morph goes from one edge to another.' } },
      { say: 'Machining geometries: press the arrow and click the blade face.', short: 'Pick the face to cut', pick: ['blade'], role: 'b' },
      { say: 'Press OK.', short: 'OK', btn: 'OK' }],
    finish: 'The passes start as the top edge and slowly turn into the bottom one.',
    real: [ribbon('Unified'), 'Cut Pattern: press Add Curve row, set Style to Morph, arrow, chain both edges.', 'Machining geometries: arrow, click the faces, End Selection.', 'Tool Axis Control: Surface with tilt, then the lead and side angles.'],
    tips: ['No row in the table? Unified follows the faces in its own way. Fine for a test, not for a finish.', 'Both chains have to run the same way, or the passes cross like an X.', 'Pick the fillet too if the ball is smaller than it.'],
  },
  'mx-flow': {
    dialog: W('Cut Pattern', 'Surfaces'), roles: { a: 'Surfaces' },
    ents: { face: { mesh: ['f0'], label: 'Ramp surface' }, side: { mesh: ['s0'], label: 'Side walls', why: 'Those are the sides. Flow wants only the face you finish.' } },
    steps: [
      { say: 'Cut Pattern: press the arrow of Surfaces and click the ramp.', short: 'Pick the surface', pick: ['face'] },
      { say: 'The Flowline window opens. Offset puts the tool on the right side, Cut direction turns the lines, Start sets the corner. Press OK.', short: 'Check the flow lines, OK', btn: 'OK' }],
    finish: 'The passes follow the lines the surface was made with.',
    real: [ribbon('Flow'), 'Cut Pattern: Surfaces, arrow, click the face, End Selection.', 'In the Flowline window press Offset until the arrows point away from the metal, then Cut direction and Start.', 'OK, then set the step across.'],
    tips: ['Two faces side by side need flow lines that line up. If they do not, use Unified.', 'Arrows that point into the part cut the wrong side: press Offset.'],
  },
  'mx-multisurface': {
    dialog: W('Collision Control', 'Tip control'), roles: { a: 'Compensation surfaces' },
    ents: { faces: { mesh: ['f0'], label: 'The dome with its details' }, base: { mesh: ['s0'], label: 'Outside wall', why: 'The outside wall is turned already.' } },
    steps: [
      { say: 'The pattern is a sphere: Cut Pattern, Pattern options Sphere, and you type its radius and centre. Then Collision Control: Compensate to surfaces, arrow, click the dome.', short: 'Pick the real faces', pick: ['faces'] },
      { say: 'Press OK.', short: 'OK', btn: 'OK' }],
    finish: 'The lines are drawn on the sphere and drop onto the real faces.',
    real: [ribbon('Multisurface'), 'Cut Pattern: Pattern options Surfaces, Cylinder, Sphere or Box, then its button for the size.', 'Tool Axis Control: Pattern surface makes the tool square to the simple shape, so it moves smoothly over the details.', 'Collision Control: compensate to the real faces.'],
    tips: ['Pick all the real faces, small ones too. A face you leave out gets cut through.', 'The closer the simple shape is to the part, the more even the finish.'],
  },
  'mx-mesh': {
    dialog: W('Cut Pattern', 'Machining geometries'), roles: { a: 'Machining geometries' },
    ents: { mesh: { mesh: ['f0'], label: 'The mesh' }, base: { mesh: ['s0'], label: 'The sides', why: 'Those are the sides of the block.' } },
    steps: [
      { say: 'Set the Pattern first: Parallel cuts. Then Machining geometries, arrow, click the mesh.', short: 'Pick the mesh', pick: ['mesh'] },
      { say: 'Press OK.', short: 'OK', btn: 'OK' }],
    finish: 'Straight passes over the mesh, no surfaces needed.',
    real: [ribbon('Triangular Mesh'), 'Cut Pattern: choose the Pattern, then Machining geometries, arrow, click the mesh, End Selection.', 'Tick Containment and chain a line to stay inside.'],
    tips: ['Look at the size of the triangles: a rough STL gives a finish with flats, whatever the stepover.', 'A solid works too. Use this toolpath when the others refuse the model.'],
  },
  'mx-auto32': {
    dialog: W('Geometry'), roles: { a: 'Machining Geometry', b: 'Avoidance Geometry' },
    ents: { part: { mesh: ['f0', 'f1', 'f2', 'f3', 'f4'], label: 'The part' }, fix: { mesh: ['s0'], label: 'Fixture plate' } },
    steps: [
      { say: 'Geometry page, Machining Geometry: arrow, click the part. Take the whole solid.', short: 'Pick the part', pick: ['part'], wrong: { fix: 'That is the fixture. It goes in Avoidance Geometry.' } },
      { say: 'Avoidance Geometry: arrow, click the fixture plate.', short: 'Pick the fixture', pick: ['fix'], role: 'b' },
      { say: 'Press OK, then turn on the Stock page: it needs the block.', short: 'OK', btn: 'OK' }],
    finish: 'Mastercam finds the tilts and roughs from each of them with the table locked.',
    real: [ribbon('3+2 Automatic Roughing'), 'Geometry page: Machining Geometry, arrow, double-click the solid, End Selection. Type Wall Stock and Floor Stock.', 'Avoidance Geometry: the vice, the clamps, the table.', 'Stock page: tick Stock, Job Setup.'],
    tips: ['With no stock set it does not know where the metal is, and it cuts air.', 'Too many tilts? Set the mode on Tool Axis Control to Semi-Automatic or Manual and give your own.'],
  },
  'mx-pocketing': {
    dialog: W('Cut Pattern', 'Part definition'), roles: { a: 'Floor geometries', b: 'Wall geometries' },
    ents: { floor: { region: ['f0', 'floor'], label: 'Pocket floor' }, wall: { region: ['f0', 'wall'], label: 'Pocket walls' }, skin: { region: ['f0', 'skin'], label: 'Outside skin', why: 'The skin outside the pocket is not cut.' }, side: { mesh: ['s0'], label: 'Sides of the block', why: 'Those are the sides of the block.' } },
    steps: [
      { say: 'Floor geometries: press the arrow and click the bottom of the pocket.', short: 'Pick the floor', pick: ['floor'], wrong: { wall: 'That is the wall. The floor comes first.' } },
      { say: 'Wall geometries: press the arrow and click the walls.', short: 'Pick the walls', pick: ['wall'], role: 'b' },
      { say: 'Press OK.', short: 'OK', btn: 'OK' }],
    finish: 'The levels follow the curved floor, and the tool stands square to it.',
    real: [ribbon('Pocketing'), 'Cut Pattern: Floor geometries, arrow, click the floor, End Selection.', 'Wall geometries, the same way.', 'Machining: Roughing. Copy the operation later for Floor finishing and Wall finishing.'],
    tips: ['The fillet between wall and floor goes with the walls.', 'Turn on Stock, so roughing starts at the skin and not in the air above it.'],
  },
  'mx-rotary': {
    dialog: W('Cut Pattern', 'Surfaces'), roles: { a: 'Surfaces' },
    ents: { cams: { mesh: ['f0'], label: 'The two cams and the shaft between them' }, ends: { mesh: ['s0', 's1'], label: 'Shaft ends', why: 'The ends are turned already.' }, chuck: { mesh: ['s2'], label: 'Chuck', why: 'That is the chuck. Keep the passes away from it.' } },
    steps: [
      { say: 'Cut Pattern: arrow of Surfaces, click the cams.', short: 'Pick the faces', pick: ['cams'] },
      { say: 'Tool Axis Control: Rotary axis X, 4th axis point on the centre line. Press OK.', short: 'Set the axis, OK', btn: 'OK' }],
    finish: 'Rings round the X axis. The part turns, the tool goes up and down.',
    real: [ribbon('Rotary'), 'Cut Pattern: Surfaces, arrow, click the faces, End Selection.', 'Rotary cut: round the axis or along it.', 'Tool Axis Control: the 4th axis point must be on the centre of rotation.'],
    tips: ['Zero the program on the centre of rotation. A 0.1 mm error there puts 0.1 mm on one side of the cam and takes it off the other.'],
  },
  'mx-rotary-advanced': {
    dialog: W('Cut Pattern', 'Machining geometries'), roles: { a: 'Machining geometries' },
    ents: { screw: { mesh: ['f0'], label: 'The screw' }, ends: { mesh: ['s0', 's1'], label: 'Shaft ends', why: 'The ends are turned already.' }, chuck: { mesh: ['s2'], label: 'Chuck', why: 'That is the chuck. Set a Start and an End so the passes stay clear of it.' } },
    steps: [
      { say: 'Part definition: Machining geometries, arrow, click the screw.', short: 'Pick the screw', pick: ['screw'] },
      { say: 'Set the rotation axis to X and the base point on the centre line. Press OK.', short: 'Set the axis, OK', btn: 'OK' }],
    finish: 'Three layers from the bar down to the root, then the finish.',
    real: [ribbon('Rotary Advanced'), 'Machining geometries: arrow, click the part, End Selection.', 'Axis of rotation and base point: the centre of your rotary.', 'Machining area: Axial Start and End, clear of the jaws and the tailstock.'],
    tips: ['Give it the round bar as stock, or it roughs from the outside of the model only.'],
  },
  'mx-port-expert': {
    dialog: W('Cut Pattern', 'Part definition'), roles: { a: 'Machining geometries' },
    ents: { tube: { mesh: ['f0'], label: 'Inside of the duct' }, shell: { mesh: ['s0', 's1', 's2', 's3', 's4'], label: 'Outside of the casting', why: 'That is the outside.' }, spine: { chain: 'spine', label: 'Centre line', why: 'The centre line is only needed when Automatic spine fails.' } },
    steps: [
      { say: 'Machining geometries: arrow, click the inside of the duct.', short: 'Pick the inside faces', pick: ['tube'] },
      { say: 'Leave Automatic spine ticked and press OK.', short: 'OK', btn: 'OK' }],
    finish: 'Half from one mouth, half from the other, and they meet in the middle.',
    real: [ribbon('Port Expert'), 'Cut Pattern: Machining geometries, arrow, click all the inside faces, End Selection.', 'Automatic spine on. If the preview looks wrong, untick it and pick your own centre line.'],
    tips: ['The faces have to make a closed tube. A small gap between two faces stops the spine.', 'Take the seat faces out of the selection: they are cut with another tool.'],
  },
  'mx-port': {
    dialog: W('Tool Axis Control', 'Chain'), roles: { a: 'Surfaces', b: 'Chain for the tool axis' },
    ents: { tube: { mesh: ['f0'], label: 'Inside of the port' }, mouth: { chain: 'mouth', label: 'Edge of the mouth' }, shell: { mesh: ['s0', 's1', 's2', 's3', 's4'], label: 'Outside', why: 'That is the outside.' } },
    steps: [
      { say: 'Cut Pattern: Surfaces, arrow, click the inside of the port.', short: 'Pick the inside faces', pick: ['tube'], wrong: { mouth: 'The edge is for the tool axis. First the faces.' } },
      { say: 'Tool Axis Control: Chain, arrow, click the edge of the mouth. The shank will always pass inside it.', short: 'Pick the edge of the mouth', pick: ['mouth'], role: 'b' },
      { say: 'Press OK.', short: 'OK', btn: 'OK' }],
    finish: 'The tool goes round the port and its shank stays in the opening.',
    real: [ribbon('Port'), 'Cut Pattern: Surfaces, arrow, faces, End Selection. Check the flow: passes go round, not along.', 'Tool Axis Control: Chain or From point, at the mouth.'],
    tips: ['The chain should be smaller than the opening. Offset it inwards by the shank radius and a bit.'],
  },
  'mx-blade': {
    dialog: W('Part Definition'), roles: { a: 'Blades, splitters, fillets', b: 'Hub' },
    ents: { blade: { mesh: ['f0', 's3', 's4', 's5', 's6'], label: 'One blade, all its faces' }, hub: { mesh: ['s0'], label: 'Hub' }, disc: { mesh: ['s1', 's2'], label: 'Rim and bore', why: 'The rim and the bore are turned.' }, other: { mesh: [...Array(6)].flatMap((_, i) => [0, 1, 2, 3, 4].map((k) => `s${7 + i * 5 + k}`)), label: 'Another blade', why: 'One blade is enough: type the number of segments and it copies round.' } },
    steps: [
      { say: 'Part Definition: Blades, splitters, fillets. Arrow, click the blade in front, both sides and its edges.', short: 'Pick one blade', pick: ['blade'], wrong: { hub: 'The hub has its own box.' } },
      { say: 'Hub: arrow, click the curved floor between the blades.', short: 'Pick the hub', pick: ['hub'], role: 'b' },
      { say: 'Segments: 7. Press OK.', short: 'Segments, OK', btn: 'OK' }],
    finish: 'One channel is worked out, then copied for all seven.',
    real: [ribbon('Blade Expert'), 'Cut Pattern: choose Roughing, Blade finishing, Hub finishing or Fillet finishing.', 'Part Definition: blades with their fillets, hub, shroud if there is one. End Selection after each.', 'Segments: how many blades the wheel has.'],
    tips: ['Pick the fillets with the blades, or the tool digs into them.', 'The hub must reach under the blades. If it is trimmed round them, untrim it first.', 'Keep the axis of the wheel on Z and the zero on its centre.'],
  },
  'mx-convert': {
    dialog: W('Toolpath To 5-axis'), roles: { a: 'Collision geometry' },
    ents: { wall: { mesh: ['f0'], label: 'Cavity walls' }, top: { mesh: ['s0'], label: 'Top face', why: 'The top is far from the holder once the tool leans in. Pick the walls.' }, floor: { mesh: ['s1'], label: 'Cavity floor', why: 'The floor is already in the 3 axis toolpath. Pick the walls the holder would hit.' } },
    steps: [
      { say: 'Toolpath To 5-axis: choose the Waterline operation in the list. No geometry needed for the passes.', short: 'Choose the source operation', btn: 'Waterline' },
      { say: 'Collision Control: geometry arrow, click the walls that the holder would hit.', short: 'Pick the walls to check', pick: ['wall'] },
      { say: 'Press OK.', short: 'OK', btn: 'OK' }],
    finish: 'The same Waterline, but the tool leans off the wall and can be half as long.',
    real: [ribbon('Convert to 5 axis'), 'Toolpath To 5-axis: pick the operation to convert.', 'Tool Axis Control: Fixed angle to axis for a steady lean, or To Chain above the cavity.', 'Collision Control: tick Holder and Shank, pick the walls.'],
    tips: ['The source operation has to be calculated first. If it is dirty, regenerate it.', 'Post only the converted one.'],
  },
};
