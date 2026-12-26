// Fields that only the Mastercam 2022 windows have (or that sit on another page there). Same shape as FIELDS in
// js/data/dialog-fields.js: l = the words in the window, w = what it does, t = tip, v = a usual value, o = choices.
const F = {};
const d = (id, l, w, t = '', v = '', x = {}) => { F[`v22-${id}`] = { l: [].concat(l), w, t, v, ...x }; };
d('assoc', 'Associative', 'Ties this height to a point or a face you pick on the model.', 'Good when the part still changes: regenerate and the height follows. Delete the geometry and the operation loses it.');
d('silhouette', 'Include silhouette boundary', 'Adds the outline of the model, seen from the top, as a boundary.', 'Saves drawing a chain round the part. In newer versions it became the Automatic boundary list.', 'On when you have no chain');
d('expand', 'Expand inside to outside', 'Starts in the middle and works out. Off = from the edge in.', 'Newer versions call this Reverse cut order.');
d('entry-area', ['Entry method', 'Profile ramp', 'Entry helix', 'Radius'], 'How the tool gets down into each area: along the shape of the pass, or in a helix.', 'Helix when there is room for it. If it does not fit, Mastercam falls back on the profile ramp.', 'Entry helix, radius about 45 % of the tool diameter');
d('entry-feed', ['Entry feed rate', 'Plunge rate', 'Feed rate'], 'Which feed the way down runs at: the plunge rate or the feed of the cut.', 'Plunge rate is the safe one in steel and titanium.', 'Plunge rate');
d('entry-angle', ['Plunge angle', 'Z clearance', 'Preferred profile length'], 'The slope of the entry, how far above the material it starts, and the shortest shape it may ramp along.', 'A shape shorter than the preferred length is too tight to ramp along.', '2–3° in steel, 3–5° in aluminium');
d('skip', 'Skip pockets smaller than', 'Leaves out pockets too small to get into, in % of the tool or in mm.', 'Come back for them with a smaller tool.', 'About 110–150 % of the tool');
d('tipcomp', ['Tip Comp', 'Breakthrough amount', 'Tip length', 'Tip angle', 'Tool diameter'], 'Pushes the drill deeper by its point, plus the breakthrough, so the full diameter comes out at the bottom.', 'For through holes. From 2024 on this sits on the Linking Parameters page.', 'Breakthrough 0.5–1 mm');
d('shape', ['Define Shape', 'Shape'], 'Pick the shape the tool has to stay out of between holes: a box, a cylinder or a sphere round the part.', 'Useful when the holes are on several faces.');
d('peel-entry', 'Entry', 'How the tool comes into the slot at the start of the toolpath.', 'Take a longer entry in hard material.');
d('linking3d', ['Linear entry/exit (incremental)', 'Extension', 'Horizontal arc entry', 'Horizontal arc exit', 'Ramp angle', 'Vertical arc entry', 'Vertical arc exit'], 'The shape of every way in and out: a straight bit, an arc in the plane of the cut and an arc in Z.', 'Zero means no arc. In newer versions you pick this per lead in the Leads part of the page.', 'Arcs of 10–25 % of the tool diameter');
d('arcfit', 'Arc fit radius', 'Rounds the corners of the retract moves.', 'Keeps a fast machine from stopping dead at the top.', '1–5 mm');
d('separate', 'Separate lead in and out', 'Gives the lead in and the lead out their own values.', 'Pick it when the exit can be shorter than the entry.');
d('parallel', ['Parallel To', 'Curves', 'Surfaces', 'Angle'], 'What the passes run parallel to: a curve you pick, a surface, or a fixed angle.', 'In 2023 this toolpath moved into Unified, as its Parallel style.');
d('mach-angle', ['Machining angle in XY', 'Machining angle in Z', 'Select machining angles', 'Constant Z', 'Parallel'], 'The angle of the passes when you work with Angle. The buttons fill in the usual pairs.');
d('morph', ['Pattern From', 'Curves', 'Surfaces', 'Pattern to Geometry', 'Pattern To'], 'The two edges the passes blend between: the first pass follows one, the last pass follows the other.', 'In 2023 this toolpath moved into Unified, as its Morph style.');
d('along', ['Pattern', 'Lead'], 'The curve the passes stand square to. It runs lengthwise and the cuts go across it.', 'In 2023 this toolpath moved into Unified, as the Perpendicular style.');
d('project', ['Projection', 'Max. projection distance', 'Projection dir.', 'Type'], 'The curve that is dropped onto the surface, how it is dropped and how far away it may be.', 'In 2023 this toolpath moved into Unified, as the Project style.');
d('cutside', 'Cutting side', 'Which side of the projected curve the tool runs on: on it, left or right.', '', 'Center');
d('type-tab', ['Pattern', 'Application'], 'Two sets of toolpaths. Pattern: you say how the passes run. Application: made for one job, like a port or a blade.', 'Newer versions show all of them on one page.');
d('infinity', 'Extends tool to infinity', 'Treats the tool as endlessly long in the check, so nothing above it can be missed.', 'Leave it on unless it refuses good moves on a tall part.', 'On');
d('col-tol', ['Tolerance', 'Stock to leave'], 'How exact this collision check is, and how much it leaves on the geometry it checks.', 'Not looser than the cut tolerance.');
d('vector', 'Tool vector length', 'Length of the little lines that show the tool axis on the screen.', 'Only changes the drawing, not the program.', '25');
d('flow-btn', 'Flow parameters', 'Opens the window with the cut direction, the step direction and the start corner of the flow lines.', 'Look at the arrows before you accept.');
export const FIELDS22 = F;
