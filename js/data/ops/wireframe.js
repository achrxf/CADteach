// "3D in the 2D tab": the toolpaths under Toolpaths → 2D that cut a 3D shape.
// Model Chamfer (from solid edges) and the six wireframe toolpaths (Swept 2D, Swept 3D,
// Revolved, Lofted, Ruled, Coons) that build a surface from wireframe chains and cut it with a ball.
//
// These are written from shop use, not from screenshots: the wireframe toolpaths still open an
// older tabbed dialog, and some field names below are marked "(name to check)" until checked on a seat.
import { linking, toolPage, coolant, arcFilter } from '../common.js';

const pick = (page, ids) => ({ ...page, params: page.params.filter((p) => ids.includes(p.id)) });

// Clearance / Retract / Feed plane only: the wireframe toolpaths get their depth from the wireframe.
const heights = {
  ...pick(linking, ['clearance', 'retract', 'feed-plane']),
  name: 'Heights',
  fr: 'Hauteurs (Dégagement, Retrait, Plan d’avance)',
  intro: 'Only the safe heights. There is no Top of stock or Depth here: the Z of every move comes from the wireframe itself, so the chains must be drawn at their real Z.',
};

// ---------------------------------------------------------------- shared wireframe fields
const ballTool = {
  id: 'ball-tool',
  name: 'Tool type (picked on the Tool page) — Ball / Bull nose / Flat',
  fr: 'Type d’outil — Hémisphérique / Torique / Plat',
  what: 'Not a field on this page, but the first decision. A ball touches a curved shape at one point wherever the slope is, so the shape comes out true. A flat end mill on a slope cuts with its corner and leaves steps; on a concave shape it digs in with its edge.',
  when: 'Ball for any wireframe toolpath that finishes a curved shape. Bull nose for gentle shapes with a large flat area. Flat only for the straight rulings of a Ruled toolpath on a flat-ish face.',
  typical: 'Ball, Ø6–Ø12 for finishing',
  mistakes: ['Ball radius bigger than the smallest concave radius in the shape: the tool cannot get into it and Mastercam either gouges or leaves material, depending on the compensation.', 'Feeds from the Tool page set for the full diameter: on a shallow slope the ball cuts near its tip where the surface speed is almost zero. Raise the rpm or tilt the strategy.'],
  viz: 'wf-tool',
};

const compTo = {
  id: 'compensation',
  name: 'Compensation — the tool sits on the surface, not on the line (name to check)',
  fr: 'Correction — outil sur la surface',
  what: 'The wireframe describes the part surface. Mastercam offsets the ball centre along the surface normal by the tool radius, so the ball touches the shape. With compensation off, the tool tip runs on the wireframe itself and a ball cuts the shape too deep on every slope.',
  when: 'Keep the compensation on for finishing. Turn it off only when the wireframe is already the tool-centre path you want (rare).',
  typical: 'On (compensated to the surface)',
  mistakes: ['Wireframe drawn as the tool path instead of the part shape: the toolpath is offset twice and the part comes out small by one radius.', 'Checking the backplot only from the top: the error is in Z. Look from the side or run Verify against the solid.'],
  viz: 'wf-comp',
};

const cutTol = {
  id: 'cut-tolerance',
  name: 'Cut tolerance',
  fr: 'Tolérance de coupe',
  what: 'How far the straight G1 moves may stray from the true curve. A tighter tolerance means more, shorter moves: a truer shape and a much longer program.',
  when: 'Finishing: 0.005–0.01 mm. Roughing or a shape that gets polished: 0.02–0.05 mm. Older controls with a small look-ahead slow down on very short moves.',
  typical: '0.01 mm finishing, 0.025 mm roughing',
  mistakes: ['0.001 mm on a big shape: a program of several MB that the control drip-feeds slower than the feed you asked for.', 'Loose tolerance on a visible radius: you see the facets on the part.'],
  viz: 'wf-tolerance',
};

const stepover = {
  id: 'stepover',
  name: 'Maximum stepover / Number of cuts',
  fr: 'Pas latéral maximal / Nombre de passes',
  what: 'The distance between two passes across the shape, or how many passes you want. With a ball, the stepover sets the scallop (cusp) height left between passes.',
  when: 'Work it out from the finish you need: scallop h = R − √(R² − (stepover / 2)²). A Ø10 ball at 0.5 mm stepover leaves about 0.006 mm.',
  values: { al: '3–8% of Ø for finishing', steel: '3–6% of Ø', ti: '3–5% of Ø' },
  mistakes: ['A stepover set as a distance along the flat (top view) on a steep shape: the real distance on the slope is bigger and the scallops grow on the walls.', 'Roughing with a ball at 40% stepover: deep scallops for the finish tool to clean.'],
  viz: 'wf-scallop',
};

const cutMethod = {
  id: 'cut-method',
  name: 'Cutting method — Zigzag / One way',
  fr: 'Méthode — Zigzag / Unidirectionnel',
  what: 'Zigzag cuts on the way there and on the way back, with a short step between passes. One way always cuts in the same direction and goes back above the part (rapid or feed plane) between passes.',
  when: 'Zigzag for speed. One way when the finish must be the same on every pass (climb everywhere), or when the tool climbs a steep shape better than it goes down it.',
  typical: 'Zigzag (finishing), One way for a mirror finish',
  mistakes: ['One way with the retract set high: half of the cycle time is air.'],
  viz: 'wf-method',
};

const cutDir = {
  id: 'cut-direction',
  name: 'Cut direction — Along / Across',
  fr: 'Sens de coupe — Le long / En travers',
  what: 'Along: each pass follows the long direction of the shape (the along chain), and the tool steps over the profile. Across: each pass follows the profile and the tool steps along the length.',
  when: 'Along for long shapes: few long passes, fewer direction changes. Across on short shapes or when you want the tool to climb up the profile on every pass.',
  typical: 'Along for long features',
  mistakes: ['Across on a 400 mm long rounded edge: hundreds of short passes and a scallop pattern you can feel.'],
  viz: 'wf-direction',
};

// ---------------------------------------------------------------- Model Chamfer
export const modelChamfer = {
  id: 'model-chamfer',
  name: 'Model Chamfer',
  fr: 'Chanfrein sur modèle',
  group: 'surface',
  path: 'Toolpaths → 2D → Model Chamfer',
  preview: 'model-chamfer',
  summary: 'Chamfers or deburrs edges you pick on the solid: Mastercam reads the edge, even when it is not flat, and runs a chamfer mill along it at the right depth.',
  useFor: ['Chamfering edges of a solid model without drawing any chain', 'Edges that change height (a top edge on a slope, an edge around a boss on a curved face)', 'Deburring all the sharp edges of a part with one tool'],
  avoid: ['A simple flat chamfer around a 2D outline: Contour with Contour type 2D chamfer is quicker to set up and easier to edit', 'Edges the chamfer tool cannot reach from the top (undercuts, edges on the side walls in 3-axis)'],
  chaining: 'Pick solid edges, a face (all its edges) or a whole body. No wireframe needed. Check the side arrows: the chamfer goes on the material side of each edge.',
  pages: [
    toolPage,
    {
      id: 'cut',
      name: 'Cut Parameters',
      fr: 'Paramètres de coupe',
      intro: 'The chamfer size and where the cone sits on it, plus the usual contour compensation fields.',
      params: [
        {
          id: 'width',
          name: 'Chamfer width',
          fr: 'Largeur de chanfrein',
          what: 'The chamfer leg you want, measured on the face. With a 90° chamfer mill (45° each side), width 1 mm gives a 1 × 45° chamfer. The edges come from the Toolpath Type page (Machining geometry: solid edges, faces or bodies).',
          when: 'Type the size from the drawing. A "0.3–0.5" break edge: aim for the middle.',
          typical: '0.3–1 mm for edge breaks',
          mistakes: ['Width bigger than what the tool cone can give: the tool would need to go deeper than its flute length. Check the tool diameter against width + offset.', 'Picking the edge on the inside of a pocket floor: the chamfer mill cuts into the floor.'],
          viz: 'mc-width',
        },
        {
          id: 'tip-offset',
          name: 'Top offset / Bottom offset',
          fr: 'Décalage haut / bas',
          what: 'Two ways to place the cone on the chamfer, pick one with its radio button. Bottom offset: how far the tool tip goes below the bottom of the chamfer (the usual one: the tip of a chamfer mill has no speed). Top offset: how far the cone runs above the top of the chamfer instead.',
          when: 'Bottom offset 0.2–1 mm on a free edge. Next to a floor the tip would hit it: use Top offset or a small bottom offset.',
          typical: 'Bottom offset 0.5–1 mm',
          mistakes: ['Bottom offset 0: the tool cuts with its point, the chamfer is ragged and the tip chips.', 'Big bottom offset next to a floor: a groove around the boss.'],
          viz: 'mc-tip-offset',
        },
        {
          id: 'comp',
          name: 'Compensation type / direction, Tip compensation, Roll cutter around corners',
          fr: 'Correction, compensation de pointe, angles',
          what: 'As on Contour: Computer compensation by default, the direction puts the tool on the material side of each edge, Tip compensation is Center here (the path is written for the cone, not the tip), Roll cutter rounds outside corners.',
          when: 'Leave the defaults; check the side on the backplot.',
          typical: 'Computer, Left, Center, Sharp',
          mistakes: [],
          viz: 'comp-side',
        },
        {
          id: 'corners',
          name: 'Internal corner rounding radius / External corner break radius / Infinite look ahead / Maximum depth variance',
          fr: 'Rayons d’angle, anticipation, variation de profondeur',
          what: 'Internal corner rounding radius rounds the path in inside corners so the tool does not stop; External corner break radius rounds the chamfer on outside corners. Infinite look ahead stops the tool from cutting into another part of the chain. Maximum depth variance is how much the depth may wander on edges that are not flat.',
          when: 'Small radii (0.2–0.5) on parts with many sharp corners; leave the variance at its default.',
          typical: '0, 0, on, 0.005',
          mistakes: [],
        },
        {
          id: 'stock',
          name: 'Stock to leave',
          fr: 'Surépaisseur',
          what: 'Leaves material on the chamfer face (positive) or cuts deeper (negative).',
          when: 'Usually 0. Negative a few hundredths if the chamfer comes out small on the machine.',
          typical: '0',
          mistakes: [],
          viz: 'stock',
        },
      ],
    },
    linking,
    arcFilter,
    coolant,
  ],
};

// ---------------------------------------------------------------- wireframe toolpaths
// Fields below are the ones on the parameters tab of each window in Mastercam 2025 (checked on a seat).
const F = (id, name, fr, what, when, typical, mistakes = [], viz) => ({ id, name, fr, what, when, typical, mistakes, ...(viz ? { viz } : {}) });

const acrossDist = F('across', 'Across cut distance', 'Distance de passe en travers',
  'The step between two passes across the shape: the stepover. With a ball it sets the scallop left between passes.',
  'Work it out from the finish you need: scallop h = R − √(R² − (step / 2)²). A Ø10 ball at 0.5 mm leaves about 0.006 mm.',
  '0.3–0.8 mm finishing with a Ø6–Ø10 ball', ['2.5 mm (the default) with a small ball: deep scallops you can feel.'], 'wf-scallop');
const alongDist = F('along', 'Along cut distance', 'Distance de passe le long',
  'The step along each pass: how far apart the points of the path are along the shape. Smaller = truer shape, longer program.',
  'Close to the across distance on curved shapes; it can be bigger where the shape is straight along.',
  'Same as the across distance', ['Big along distance on a tight curve: the ball cuts flats between the points.'], 'wf-tolerance');
const method = F('cut-method', 'Cutting method — Zigzag / One way (Lofted also: Circular, 5 axis - zigzag, 5 axis - one way)', 'Méthode — Zigzag / Unidirectionnel',
  'Zigzag cuts on the way there and back with a short step between passes. One way always cuts the same direction and goes back at the rapid depth.',
  'Zigzag for speed; One way when every pass must climb, or for the best finish.', 'Zigzag', ['One way with the rapid depth set high: half of the cycle time is air.'], 'wf-method');
const stock = F('stock', 'Stock to leave', 'Surépaisseur',
  'Material left on the shape (the ball stays this much off it). Negative cuts deeper.',
  'Leave 0.2–0.5 mm for a roughing run, 0 for the finish.', '0', [], 'stock');
const rapid = F('rapid-depth', 'Rapid depth (absolute)', 'Hauteur de rapide (absolue)',
  'The Z the tool rapids at between passes and at the start and end. These toolpaths have no Clearance / Retract / Feed plane: just this one height, absolute. The Z of the cut comes from the wireframe.',
  'A few mm above the highest point of the shape and of any clamp near it.', '5 mm above the top', ['Rapid depth below the top of the stock or a clamp: the tool rapids through it between passes.'], 'linking');
const comp = F('compensation', 'Compensation in computer — Off / Left / Right', 'Correction dans l’ordinateur',
  'Which side of the chains Mastercam puts the tool: the wireframe is the part shape, the tool sits on the material side of it. Off runs the tool on the wireframe itself.',
  'Look at the chain arrow and pick the side where the part is not.', 'Left or Right, never Off for finishing',
  ['Wrong side: the ball cuts into the shape by one radius. Check the backplot from the side or run Verify.'], 'wf-comp');
const tipComp = F('tip-comp', 'Tip compensation — Tip / Center', 'Compensation de pointe',
  'Which point of the tool the path is written for: Tip (the bottom) or Center (the centre of the ball). It changes the Z numbers in the program, not the shape cut.',
  'Tip, unless your shop measures ball mills to the centre.', 'Tip', ['Tool length measured to the centre on the presetter with Tip here: the shape is cut too deep by one radius.']);
const sync = F('sync', 'Sync option — None / by Entity / by Branch / by Node / by Point / Manual / Manual/Density', 'Synchronisation',
  'How Mastercam matches points on the chains when it builds the shape: entity to entity, at branch points, at points you put on them, or by length. It decides where the straight lines or sections join, so it decides if the shape twists.',
  'by Entity when both chains have the same number of entities; otherwise by Point (put points at the matching places) or Manual, where you click the matching points yourself. Manual/Density also lets you set how many lines go between them.', 'by Entity',
  ['by Entity with a different number of entities on each chain: the shape twists.']);
const ballTool2 = ballTool;

const wireOp = (o, cutPage, extra = []) => ({
  group: 'surface',
  ...o,
  pages: [toolPage, { id: 'cut', fr: 'Paramètres', ...cutPage }, ...extra, coolant],
});

export const swept2d = wireOp(
  {
    id: 'swept-2d',
    name: 'Swept 2D',
    fr: 'Balayage 2D',
    path: 'Toolpaths → 2D → Wireframe → Swept 2D',
    preview: 'swept-2d',
    summary: 'Sweeps one profile (a radius, a chamfer, a cove) along a flat outline: the classic way to put a 3D rounded edge on a 2D part without surfaces.',
    useFor: ['A full radius or a cove on the top edge of a boss or a plate', 'Edge rounds that are too big for a corner-rounding tool', 'Short, clean code: the path is planar arcs and lines'],
    avoid: ['Profiles that change along the length (Swept 3D or Lofted)', 'Along outlines that are not flat in the tool plane'],
    chaining: 'Chain the across contour (the profile, drawn in a vertical plane) first, then the along contour (the outline, flat in the tool plane). One along chain only.',
  },
  {
    name: 'Swept 2D Parameters',
    intro: 'The second tab of the Swept 2D window. The profile is swept along the outline: each pass is the outline offset and lowered to one point on the profile.',
    params: [
      F('profile', 'Across contour (profile) and along contour (outline)', 'Profil en travers et contour le long',
        'The across contour is the shape of the edge in section: a quarter arc for a round, a line for a chamfer. The along contour is the outline it follows. The across contour must touch the along contour and stand square to it.',
        'Draw the profile at the start point of the outline, in a plane square to it (Front or Side view).', '—',
        ['Splines in either chain: not allowed, the toolpath fails.', 'Profile drawn away from the outline: the result is shifted by the gap.'], 'wf-swept2d'),
      acrossDist, method, stock, rapid, tipComp, sync,
      F('look-ahead', 'Infinite look ahead', 'Anticipation infinie',
        'Checks the whole path for places where the tool would cut into another part of the shape (tight inside corners) and removes those moves.',
        'On when the outline has inside corners tighter than the tool.', 'Off', []),
      F('roll', 'Across / Along: roll cutter around corners — None / Sharp / All', 'Rouler autour des angles',
        'How the tool goes round corners of each chain: None keeps the corner, Sharp rolls round corners sharper than 135°, All rolls round every corner.',
        'Along: Sharp for an outline with square corners, so the round follows the corner.', 'None / None', []),
      F('comp-side', 'Across / Along: cutter compensation in computer — Right / Left', 'Correction en travers / le long',
        'The side of each chain the tool sits on. Across: which side of the profile is the material. Along: inside or outside of the outline.',
        'Check both arrows after chaining; one wrong side cuts the round on the wrong side of the edge.', 'Right / Right', [], 'wf-comp'),
      F('rough', 'Rough passes — Start z / End z / Maximum z step / Order cuts by depth', 'Passes d’ébauche',
        'Adds roughing passes in Z steps before the finish sweep, from Start z down to End z, never more than Maximum z step apart. Order cuts by depth finishes each Z level all round before going lower.',
        'Big rounds or coves where the finish pass would take too much at once.', 'Off; on for coves deeper than 3 mm', []),
      ballTool2,
    ],
  },
);

export const swept3d = wireOp(
  {
    id: 'swept-3d',
    name: 'Swept 3D',
    fr: 'Balayage 3D',
    path: 'Toolpaths → 2D → Wireframe → Swept 3D',
    preview: 'swept-3d',
    summary: 'Sweeps a profile along a 3D path, or between two along chains so the profile stretches to fit: a channel that climbs, an edge round that follows a sloped edge.',
    useFor: ['Rounded grooves and channels that rise or fall', 'A profile that widens between two guide curves', 'Shapes where the along chain is not flat'],
    avoid: ['Flat outlines: Swept 2D gives shorter code', 'Large freeform faces: surface toolpaths in 3D Mill'],
    chaining: 'Chain the along contour(s) first (one, or two guide curves), then the across contour. Keep the chain directions the same.',
  },
  {
    name: 'Swept 3D Parameters',
    intro: 'The second tab of the Swept 3D window. The profile travels along the path. With two along chains it is scaled at every point so its ends stay on both.',
    params: [
      F('guides', 'Along contours — one path or two guide curves', 'Contours le long — un chemin ou deux guides',
        'With one along chain, the profile keeps its size and follows the path (which may climb in Z). With two, the profile is stretched or squeezed so its two ends ride on both chains.',
        'Two guides for a groove that gets wider or a round whose two tangent edges are not parallel.', '—',
        ['Guide chains in opposite directions: the profile flips half way and the surface twists.'], 'wf-swept3d'),
      alongDist, acrossDist, method, stock, rapid, comp, tipComp, sync,
      F('direction', 'Cutting direction — Along / Across', 'Sens de coupe — Le long / En travers',
        'Along: each pass follows the along chain and steps over the profile. Across: each pass follows the profile and steps along the length.',
        'Along for long shapes: fewer, longer passes.', 'Along', [], 'wf-direction'),
      F('rotate', 'Rotate the across contour / Translate the across contour', 'Tourner / Translater le profil',
        'Rotate: the profile turns to stay square to the path as it bends. Translate: it keeps its orientation and just slides along.',
        'Rotate for a round following a curved edge; Translate when the profile must stay vertical (a channel with vertical walls).', 'Rotate', []),
      ballTool2,
    ],
  },
);

export const revolved = wireOp(
  {
    id: 'revolved',
    name: 'Revolved',
    fr: 'Révolution',
    path: 'Toolpaths → 2D → Wireframe → Revolved',
    preview: 'revolved',
    summary: 'Spins a profile around an axis lying in X or Y and cuts that round shape on a 3-axis machine: half-cylinders, dome tops, barrel shapes, a radius on a shaft lying down.',
    useFor: ['Half-round shapes lying along X or Y (a shaft seat, a curved top)', 'Turned-looking shapes on a mill, cut from the top', 'Soft jaws with a round cradle'],
    avoid: ['Shapes that need the tool below the axis (an undercut): only the top half can be reached in 3-axis', 'Round parts that should go on a 4th axis or a lathe'],
    chaining: 'Chain the profile. The axis is X or Y, at the Axis depth you type.',
  },
  {
    name: 'Revolved Parameters',
    intro: 'The second tab of the Revolve window. Unlike the other wireframe toolpaths it has Clearance, Retract and Feed plane on the left.',
    params: [
      F('shape', 'Shape — Concave / Convex', 'Forme — Concave / Convexe',
        'Convex: the shape bulges up (a dome, a half-cylinder on top). Concave: it is hollow (a cradle, a groove going round).',
        'Match what the part is; the tool side follows from it.', 'Convex', ['Concave picked for a dome: the tool cuts the inside of the shape.'], 'wf-rev-sweep'),
      F('axis', 'Axis — X / Y, Axis depth (abs)', 'Axe — X / Y, profondeur de l’axe',
        'The axis the profile spins around, lying flat along X or Y, at the Z you type in Axis depth (absolute).',
        'Along the long side of the shape. Axis depth = the Z of the centre of the round.', 'X, depth from the drawing',
        ['Axis depth wrong: the whole shape is too high or too low by the error.'], 'wf-rev-axis'),
      F('step', 'Step size', 'Pas',
        'Distance between passes: the stepover.', 'Same scallop rules as any ball finish.', '0.3–0.8 mm', ['2 mm (the default) with a small ball: big scallops.'], 'wf-scallop'),
      F('retract-passes', 'Retract between passes', 'Retrait entre passes',
        'Lifts the tool to the feed plane between passes instead of staying down.', 'Leave off unless a pass would rub the part on the way across.', 'Off', []),
      comp, tipComp, stock,
      F('trim', 'Trim toolpath to — Nothing / Height / Width (From, To, Select lines…)', 'Limiter le parcours',
        'Cuts off part of the round. Height: only down to that Z below the top. Width: only between two positions From / To along the axis, or pick two lines.',
        'Height to stop above the clamps on a half-cylinder; Width for a round that only covers part of the length.', 'Nothing', []),
      ballTool2,
    ],
  },
  [heights],
);

export const lofted = wireOp(
  {
    id: 'lofted',
    name: 'Lofted',
    fr: 'Lissé (loft)',
    path: 'Toolpaths → 2D → Wireframe → Lofted',
    preview: 'lofted',
    summary: 'Blends a smooth shape through three or more section curves in order, like stringers on a hull, and cuts it with a ball.',
    useFor: ['Smooth shapes you know only from a few sections (a blade, a hull, a handle)', 'Old drawings that give sections and no model'],
    avoid: ['Shapes with only two sections (Ruled is simpler)', 'Customer solid models: cut the solid with a 3D toolpath instead'],
    chaining: 'Chain the sections one after the other in order. Every chain must run the same direction and start at the matching point.',
  },
  {
    name: 'Lofted Parameters',
    intro: 'The second tab of the Lofted window. The shape passes through every section and stays smooth between them.',
    params: [
      F('sections', 'Sections — order, direction and start points', 'Sections — ordre, sens, points de départ',
        'Mastercam joins section 1 to 2 to 3 in the order you chain them, matching start point to start point. A start point in the wrong place twists the shape.',
        'Before chaining, put each start point on the same edge of the shape and point the arrows the same way.', '—',
        ['One section chained the other way round: the shape folds over.', 'Sections chained out of order: the loft goes back and forth.'], 'wf-lofted'),
      alongDist, acrossDist, method, stock, rapid, comp, tipComp, sync,
      F('direction', 'Cutting direction — Along / Across', 'Sens de coupe — Le long / En travers',
        'Along: passes run through the sections (along the length of the shape). Across: passes follow each section.', 'Along on long shapes.', 'Along', [], 'wf-direction'),
      ballTool2,
    ],
  },
);

export const ruled = wireOp(
  {
    id: 'ruled',
    name: 'Ruled',
    fr: 'Réglé',
    path: 'Toolpaths → 2D → Wireframe → Ruled',
    preview: 'ruled',
    summary: 'Joins two (or more) chains with straight lines and cuts that face: a draft that changes, a wedge, a surface that goes from one shape at the bottom to another at the top.',
    useFor: ['Faces made of straight lines between two edges (a varying draft, a twisted wedge)', 'Joining a straight edge to a curved one'],
    avoid: ['Curved shapes between the chains (Lofted)', 'Constant draft walls: Contour with tapered walls on the Depth Cuts page'],
    chaining: 'Chain the first edge, then the second. Same direction and matching start points, or the straight lines cross over.',
  },
  {
    name: 'Ruled Parameters',
    intro: 'The second tab of the Ruled window. Every point on the first chain is joined to the matching point on the second by a straight line.',
    params: [
      F('start-points', 'Chains — matching start points', 'Chaînes — points de départ',
        'The straight lines join point 0 % of chain 1 to 0 % of chain 2, 50 % to 50 % and so on. Move one start point and every line skews.',
        'Put both start points at the same corner. On closed chains, break them at the same position.', '—',
        ['Start points half a turn apart on two closed chains: the lines cross in the middle and the tool cuts a twisted mess.'], 'wf-ruled'),
      F('ruled-method', 'Cutting method — Zigzag / One way / Circular / 5 axis swarf (Angle)', 'Méthode — Zigzag / Unidirectionnel / Circulaire / Swarf 5 axes',
        'Zigzag and One way run along the straight lines. Circular goes round, following the chains and stepping from one to the other. 5 axis swarf cuts with the side of the tool tilted along the lines (5-axis machine), at the Angle you give.',
        'Open chains: Zigzag. Closed chains (a cone that changes shape): Circular. Swarf only on a 5-axis.', 'Zigzag', [], 'wf-ruled-method'),
      acrossDist, stock, rapid, comp, tipComp, sync,
      F('constant-z', 'Constant Z cutting — Off / On (Initial, Final, Step)', 'Coupe à Z constant',
        'On: cuts the ruled face in flat Z levels from Initial to Final, Step apart, like a waterline, instead of along the lines.',
        'Steep ruled walls where passes along the lines would be long climbs.', 'Off', []),
      F('trim-planes', 'Trimming plane 1 / 2 — X / Y / Z / None, Value', 'Plans de limitation',
        'Up to two planes that stop the toolpath: at a value of X, Y or Z. None = no plane.',
        'Z plane to stop above the fixture; X or Y to cut only part of a long face.', 'None / None', []),
      F('gouge', 'Gouge check — Off / Perpendicular to machining; Trim the tool / Trim the toolpath', 'Contrôle de collision',
        'Checks the tool against the trimming planes. Trim the tool: stops where the tool touches the plane. Trim the toolpath: stops where the tool tip crosses it (to check: exact difference).',
        'On when a trimming plane is a real wall or fixture.', 'Off', []),
      ballTool2,
    ],
  },
);

export const coons = wireOp(
  {
    id: 'coons',
    name: 'Coons',
    fr: 'Coons',
    path: 'Toolpaths → 2D → Wireframe → Coons',
    preview: 'coons',
    summary: 'Builds a smooth patch inside four boundary curves (or a grid of them) and cuts it: the way to machine a freeform face when all you have is its four edges.',
    useFor: ['Freeform faces defined by their edges', 'A patchwork of faces drawn as a grid of curves'],
    avoid: ['Faces you have as a solid: use a 3D toolpath on the solid', 'Three-sided faces: draw a short fourth edge or use a surface'],
    chaining: 'Give the number of patches along and across, then chain the curves along, then across, in order. The four corners of each patch must meet exactly.',
  },
  {
    name: 'Coons Parameters',
    intro: 'Each patch is a smooth blend between its four edges. The patches line up edge to edge.',
    params: [
      {
        id: 'patches',
        name: 'Number of patches — along / across',
        fr: 'Nombre de carreaux — le long / en travers',
        what: 'How many patches the grid has in each direction. A 2 × 1 grid needs three across curves and two along curves (each split where the across curves meet it).',
        when: 'Tell Mastercam the grid before chaining: it then expects the right number of chains.',
        typical: '1 × 1 for a single face',
        mistakes: ['Corners that miss by 0.01 mm: the patch fails or the chaining stops. Snap every corner to an endpoint.'],
        viz: 'wf-coons',
      },
      ballTool,
      compTo,
      stepover,
      cutDir,
      cutMethod,
      cutTol,
    ],
  },
);

export const wireframeOps = [modelChamfer, swept2d, swept3d, revolved, lofted, ruled, coons];
