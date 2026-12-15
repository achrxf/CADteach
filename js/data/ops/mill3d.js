// 3D Mill toolpaths of Mastercam 2025 (Toolpaths tab → 3D gallery). Pages and field names come
// from the 2025 windows (3D High Speed Toolpaths dialog and the classic Surface Rough / Finish
// tabbed dialogs, captured on Mill Default MM). Behaviour we could not see is marked "(to check)".
// The 3D High Speed toolpaths share one window: switching the type on the Toolpath Type page
// turns the op into another one and keeps what the pages have in common.
import { toolPage, coolant } from '../common.js';

const P = (id, name, fr, what, when = '', typical = '', mistakes = [], viz) => ({ id, name, fr, what, when, typical, mistakes, ...(viz ? { viz } : {}) });

// ─────────────────────────────────────────────── pages shared by the 3D High Speed toolpaths
const modelGeometry = {
  id: 'model',
  name: 'Model Geometry',
  fr: 'Géométrie du modèle',
  intro: 'What the tool cuts and what it must not touch. Three tables, each a list of groups of faces with their own stock to leave.',
  params: [
    P('machining', 'Machining Geometry — Wall Stock / Floor Stock', 'Géométrie à usiner — surépaisseur parois / fonds',
      'The faces (or solid bodies) the toolpath machines. Each row is a group with its own wall and floor stock: Wall Stock is left on steep faces, Floor Stock on flat ones. "Same wall and floor stock" ties the two numbers together.',
      'Roughing: 0.3–0.5 mm on walls and floors. Semi-finish 0.2. Finish 0. Pick the whole solid for roughing, only the faces you want for finishing.',
      'Rough 0.5 / 0.5, finish 0 / 0',
      ['Picking only the visible faces for roughing: the tool does not know the faces you left out and can cut through them.', 'Negative stock on a ball finish because the model was drawn at nominal: check the drawing tolerance first.']),
    P('avoidance', 'Avoidance Geometry', 'Géométrie à éviter',
      'Faces the tool must stay clear of by their own stock value (the old "check surfaces"). The toolpath is computed as if they were part of the model, but they are never cut on purpose.',
      'A finished wall you want to protect, a neighbouring boss, an insert in a mould.', 'Stock 0 or a small gap',
      ['Avoidance stock bigger than the gap to the drive faces: whole areas disappear from the toolpath.']),
    P('workholding', 'Workholding Geometry', 'Géométrie de bridage',
      'Vice jaws, clamps and fixtures, picked from the Workholding set-up. The toolpath stays away from them by their wall and floor stock.',
      'Always add the vice and clamps: a 3D toolpath runs wherever the model goes, often right next to the jaws.', '1–2 mm', []),
    P('display-remaining', 'Display remaining entities', 'Afficher les entités restantes',
      'Shows the geometry that is in none of the tables, so you see at a glance what you forgot to pick.', '', 'On', []),
  ],
};

const controlParams = (extra = []) => [
  P('boundary', 'Containment boundary — Boundary chains / Automatic boundary / Include stock', 'Limite de confinement',
    'Closed chains, drawn on the top view, that limit where the tool goes. Automatic boundary builds one from the model outline (None / Silhouette… — options to check); Include stock adds the stock outline.',
    'Finishing a zone: chain it and keep the rest of the part out. Roughing a whole part: an automatic boundary or a chain round the stock.', 'A chain round the area',
    ['No boundary on finishing: the toolpath runs over the whole model, including faces another op already finished.'], 'contain-3d'),
  P('contain', 'Contain — Tool tip / Tool contact point', 'Confinement — pointe / point de contact',
    'What the boundary limits. Tool tip: the centre of the tool end. Tool contact point: the point that actually touches the surface — on a slope it is off to one side, so the tool runs further out.',
    'Tool contact point when the boundary is the edge of a face you finish: the edge itself gets cut.', 'Tool tip', [], 'contain-3d'),
  P('compensate', 'Compensate to — Inside / Center / Outside, Offset distance, Include tool radius', 'Compensation — intérieur / centre / extérieur',
    'Where the tool sits on the boundary. Inside keeps the whole tool in, Center puts the centre on it, Outside lets the tool run a radius past. Offset distance moves the boundary further; with Include tool radius the radius is part of it. Total offset distance shows the sum.',
    'Inside next to a wall that must not be touched; Outside on an open edge so it is cut clean.', 'Center', [], 'contain-3d'),
  ...extra,
  P('start-point', 'Approximate start point', 'Point de départ approximatif',
    'A point the toolpath starts near. Mastercam picks the nearest place it can start.', 'Start where the tool can enter in air, or away from a clamp.', 'Off', []),
  P('curves-points', 'Curves / Points', 'Courbes / points',
    'Extra geometry some toolpaths use: curves for Project and Blend, a centre point for Spiral and Radial, Equal Scallop offsets from curves. Greyed out when the toolpath does not use it.', '', '', []),
];
const controlRough = {
  id: 'control', name: 'Toolpath Control', fr: 'Contrôle du parcours',
  intro: 'Where the tool may go: the boundary, how it is compensated, and how the roughing approaches the material.',
  params: controlParams([
    P('strategy', 'Strategy — From outside / Stay inside', 'Stratégie — de l’extérieur / rester à l’intérieur',
      'From outside: the tool starts outside the boundary and works in, entering in air. Stay inside: everything happens inside the boundary, so the tool has to enter the material (helix, ramp).',
      'From outside whenever the stock is open round the part. Stay inside for a cavity.', 'From outside', ['Stay inside on an open core: needless helix entries in solid material.']),
    P('skip-pockets', 'Skip pockets (Skip all / Smaller than) — Minimum pocket size, Tool diameter percent', 'Ignorer les poches',
      'Leaves out closed areas the tool would have to plunge into: all of them, or those smaller than a size (or a % of the tool diameter).',
      'Skip pockets too small for a big roughing tool and clear them later with a smaller one.', 'Off; or < 150 % of the tool', [], 'skip-pockets'),
  ]),
};
const controlFinish = {
  id: 'control', name: 'Toolpath Control', fr: 'Contrôle du parcours',
  intro: 'Where the finishing tool may go. Most finishing toolpaths only need a boundary chain and the compensation.',
  params: controlParams(),
};

const stock3d = {
  id: 'stock', name: 'Stock', fr: 'Brut',
  intro: 'Rest material: cut only where an earlier op (or a bigger tool) left material. Off by default (the red mark on the page).',
  params: [
    P('rest', 'Rest material — Compute remaining stock from: Previous operations / Roughing Tool / CAD file', 'Reprise — calculer le brut restant',
      'Previous operations: Mastercam builds the stock left by the ops you tick (All groups or one group) and machines only what is left. Roughing Tool: it imagines a tool of this diameter and corner radius and cuts what that tool could not reach. CAD file: a stock model you give it.',
      'Rest rough after a big OptiRough with a small tool: Previous operations. Quick rest with no history: Roughing Tool with the diameter of the previous tool.',
      'Previous operations, all groups', ['Previous operations ticked, then the earlier op changed: the rest op must be regenerated too.'], 'rest'),
    P('break-through', 'Detect stock break through', 'Détecter le débouchage du brut',
      'Finds places where the remaining stock is cut right through, so the tool does not plunge into a hole it thinks is full. (to check)', '', 'On with previous operations', []),
    P('overlap', 'Overlap distance / Step In (Distance, Maximum step ins)', 'Distance de recouvrement / Pas vers l’intérieur',
      'Overlap distance runs the rest passes a little further into already-cut areas so no thin edge is left. Step In makes a few extra passes stepping into the rest zone. (exact behaviour to check)', 'Rest finishing a corner after a bigger ball.', 'Overlap 0.5–1 mm', []),
    P('resolution', 'Stock resolution / Adjustments to remaining stock', 'Résolution du brut / Ajustement',
      'Stock resolution is the size of the grid the remaining stock is computed on: smaller = more precise and slower. Adjustments: use the stock as computed, ignore stock thinner than a distance, or add a distance (Use as computed by default).',
      'Ignore thin stock (0.05–0.1) so the rest op does not chase scraps.', 'Use as computed', []),
    P('max-engagement', 'Maximum Stock Engagement — Stock model, Maximum depth', 'Engagement maximum dans le brut',
      'Checks a stock model and limits how deep the tool may bury itself (2025). Above that the toolpath is cut up into extra levels. (to check)', 'Rest roughing a deep corner with a long small tool.', 'Off', []),
  ],
};

const zDepths = (angles) => ({
  id: 'steep',
  name: 'Steep / Shallow',
  fr: 'Pentes raides / faibles',
  intro: angles ? 'Which slopes this toolpath cuts (by angle), and between which heights.' : 'For roughing, only the Z limits: the highest and lowest level cut.',
  viz: angles ? 'steep-angle' : undefined,
  params: [
    ...(angles ? [P('angles', 'Angle — From / To', 'Angle — de / à',
      'The slope range that gets cut: 0° flat, 90° vertical. Waterline is usually 45–90°, Raster / Scallop 0–45°. The cut follows the faces whose slope is in range.',
      'Use two finishing ops that overlap 2–5°, one for the walls and one for the flats.', 'Waterline 45–90, Raster 0–45', ['No overlap between the two ranges: a band round 45° is left uncut.'], 'steep-angle')] : []),
    P('z-limits', 'Z depth — Minimum depth / Maximum depth (Detect limit, Automatically detect depth, Include stock, Adjust for stock to leave)', 'Profondeur Z mini / maxi',
      'Limits the toolpath to a height band. Minimum depth is the top, Maximum depth the bottom. Detect limit reads them from the model; Automatically detect depth does it every time the op is regenerated. Include stock takes the stock top as the top. Adjust for stock to leave keeps the limit off the finished surface by the stock.',
      'Rough the top half with one tool and the bottom with a longer one. Keep a long tool out of the area it cannot reach.', 'Off (whole model)',
      ['Absolute limits typed on a part whose WCS later moves: the band is cut in the wrong place.']),
    ...(angles ? [P('contact', 'Contact — Flute contact / …, Follow containment', 'Contact',
      'How the steep / shallow limit is judged: by where the flute touches the surface (Flute contact) or by other contact rules in the list (to check). Follow containment trims the result to the containment boundary.', '', 'Flute contact', [])] : []),
  ],
});

const linkingRough = {
  id: 'linking',
  name: 'Linking Parameters',
  fr: 'Paramètres de liaison',
  intro: 'How the tool gets from one cut to the next: retracts, keeping the tool down, the leads on each pass and how passes are trimmed and joined.',
  viz: 'linking',
  params: [
    P('clearance', 'Retract — Clearance plane, Position Absolute / Incremental', 'Plan de dégagement',
      'The safe plane the tool goes up to between areas and at the start and end. The arrow picks it on the model.', 'Above every clamp. Absolute from Z0 is clearest.', '50 absolute',
      ['Incremental clearance on a tall part: the tool crosses clamps at a height that changes with every pass.'], 'linking'),
    P('retract-type', 'Type — Full Vertical Retract / … , Part clearance', 'Type de retrait / Distance de sécurité',
      'How the tool leaves the cut: Full Vertical Retract goes straight up to the clearance plane. The other types (minimum vertical retract, shortest path — names to check) stay lower and only clear the part by Part clearance.',
      'Minimum or shortest path for speed when there is nothing tall in the way; full vertical when clamps are close.', 'Full Vertical Retract, part clearance 4', ['Shortest path with a tall clamp not picked as Workholding: the tool takes the clamp with it.']),
    P('arc-fit', 'Arc fit radius / Feed rate / Linear entry/exit', 'Rayon de raccord / Entrée-sortie linéaire',
      'Arc fit radius rounds the corners of the retract moves so the machine does not stop. Feed rate gives those moves a feed instead of rapid. Linear entry/exit is the short straight move before and after each pass.', '', 'Arc fit off, linear 0.5', []),
    P('keep-down', 'Keep tool down within — Percentage of tool diameter / Distance', 'Rester en bas si…',
      'If the next pass starts closer than this, the tool moves over in the cut instead of retracting.', 'High values (500 %) keep HSM roughing smooth; lower it if the tool drags across finished faces.', '500 % of Ø', [], 'keep-down'),
    P('micro-lift', 'Transition — Micro lift retract, Micro lift distance, Back feed rate, Keep tool down between Z depths, Apply leads', 'Micro-relevage',
      'When the tool moves back over cut material it lifts by Micro lift distance and moves at Back feed rate, so it does not rub. Micro lift retract chooses when (Never / … — options to check). Keep tool down between Z depths goes to the next level without a full retract.',
      'Lift 0.2–0.3 mm on dynamic roughing; back feed fast.', 'Never, 0.25, back feed = rapid-ish', [], 'move-between'),
    P('leads', 'Leads — Same lead in and out, Lead In / Lead Out Type (Horizontal / Vertical…), Distance, Sweep angle, Radius, Ramp angle', 'Entrées / sorties',
      'The arc or line the tool uses to start and end each pass, so it never touches down on the part. Horizontal arcs lie in the plane of the pass; Vertical arcs come down from above.', '', 'Horizontal, radius 2, sweep 90°', [], 'lead'),
    P('secondary-leads', 'Secondary Leads', 'Entrées / sorties secondaires',
      'A second lead added to the first one, for example a vertical arc before a horizontal arc, to arrive tangent in both directions.', 'Smooth entries on finishing walls.', 'On, vertical, radius 2', []),
    P('fitting', 'Fitting — Type (Minimize Trimming / …), Maximum trimming distance, Fit transitions', 'Ajustement des passes',
      'When a lead does not fit, Mastercam trims the pass or changes the lead. Minimize Trimming keeps as much of the pass as it can, up to Maximum trimming distance. Fit transitions applies the same rule to the moves between passes.', '', 'Minimize Trimming, 1 mm', []),
  ],
};
const linkingFinish = {
  ...linkingRough,
  intro: 'Same page as for roughing, with a Transition section for finishing: how the tool goes from one pass to the next while staying down.',
  params: linkingRough.params.map((p) => (p.id !== 'micro-lift' ? p : P('transition', 'Transition — Type (Tangential Ramp / …), Angle, Feed rate, Maximum lift, Apply leads (Open passes / Open and closed passes)', 'Transition entre passes',
    'The move between two passes that are close enough to stay down. Tangential Ramp slides down to the next pass at Angle; other types (smooth, straight… — to check) join differently. Maximum lift limits how high the move may rise. Apply leads uses the lead arcs on open passes only, or on all of them.',
    'Tangential ramp on waterline walls: no witness marks where the levels change.', 'Tangential Ramp, 30°', ['Transition straight down on a finished wall: a mark at every level.'], 'move-between'))),
};

const entry3d = {
  id: 'entry', name: 'Entry Motion', fr: 'Mouvement d’entrée',
  intro: 'How the roughing tool gets down into closed areas where it cannot come in from the side.',
  viz: 'entry-type',
  params: [
    P('method', 'Method (Helix / …), Helix radius, Trochoidal loop radius, Additional slot width', 'Méthode d’entrée',
      'How the tool goes down: a helix of Helix radius, or other entries in the list (profile ramp, trochoidal slot… — options to check). The trochoidal fields are for the slot-type entries.',
      'Helix radius about 45 % of the tool diameter.', 'Helix, radius 0.9 × R', ['Helix bigger than the pocket: no entry is possible, the area is skipped.'], 'entry-type'),
    P('z-motion', 'Z clearance / Z motion — Plunge angle / Entry pitch', 'Dégagement Z / Angle de plongée',
      'Z clearance: how far above the material the entry starts. Then the helix goes down at Plunge angle, or by Entry pitch per turn.', 'Plunge angle 1–3° with carbide in steel, up to 5° in aluminium.', '3 mm, 2°', [], 'helix'),
    P('entry-feeds', 'Entry feeds / speeds — Ramp feed rate, Ramp spindle speed, Dwell before cut spindle speed', 'Avances d’entrée',
      'Own feed and RPM for the entry, and a dwell so the spindle reaches the cutting RPM before the tool starts.', '', 'Off', []),
  ],
};

const firstLast = {
  id: 'first-last', name: 'First/Last Leads', fr: 'Entrée / sortie première et dernière passe',
  intro: 'Leads used only on the very first and the very last pass of the op, on top of the leads on the Linking page.',
  viz: 'lead',
  params: [
    P('first-last-leads', 'Lead In / Lead Out — Type, Distance, Sweep angle, Radius, Ramp angle; Secondary Lead In / Out', 'Entrée / sortie',
      'A longer or different lead to arrive at the start and leave at the end, for example a big arc from outside the part.', 'Bring the tool in from air on a finishing op that starts on the part.', 'Off', []),
    P('first-last-feeds', 'Lead In / Lead Out Settings — Feed rate, Spindle speed', 'Avance / vitesse sur l’entrée',
      'Own feed and RPM on those leads.', '', 'Off', []),
    P('first-last-fitting', 'Fitting — Machine Entire Pass / …, Maximum trimming distance', 'Ajustement',
      'If the lead does not fit, machine the whole pass anyway (Machine Entire Pass) or trim it.', '', 'Machine Entire Pass', []),
  ],
};

const arcFilter3d = {
  id: 'arc-filter', name: 'Arc Filter / Tolerance', fr: 'Filtre arc / Tolérance',
  intro: 'How closely the path follows the model and how its points are turned into a clean G-code. The total tolerance is split between cutting, arc fitting and smoothing.',
  viz: 'tolerance',
  params: [
    P('total-tol', 'Tolerance Distribution — Total tolerance, Cut tolerance / Line/Arc tolerance / Smoothing tolerance (%)', 'Tolérance totale et répartition',
      'The total error allowed between the path and the model, split by the sliders: how far the cut may stray, how much the line/arc fitting and the smoothing may move it.',
      'Roughing 0.025–0.05. Finishing 0.005–0.01 with smoothing on, so the finish is smooth and the code short.', 'Rough 0.025, finish 0.01',
      ['Very tight tolerance and no filtering: millions of short lines, the control starves and the surface shows facets.'], 'tolerance'),
    P('line-arc', 'Line/Arc Filtering Settings — Create arcs in XY / XZ / YZ, One way filtering, Minimum / Maximum arc radius', 'Filtrage lignes / arcs',
      'Joins strings of short lines into arcs (G2/G3) in the planes you tick. Only arcs between the minimum and maximum radius are made. One way filtering filters the path in one direction only.',
      'XY on for any control; XZ / YZ only if the post handles G18 / G19 arcs.', 'XY, 1–1000 mm', [], 'arc-filter'),
    P('smoothing', 'Smoothing Settings — Use Fixed Segment Length, Shift points randomly, Minimize number of points, Present arcs as line segments', 'Lissage',
      'Re-spaces the points evenly so the machine looks ahead smoothly. Shift points randomly stops all passes having a point in the same place (no visible pattern). Present arcs as lines outputs everything as G1.',
      'Finishing on a machine with good look-ahead: smoothing on, fixed segment 0.2–0.4.', 'Off on roughing', []),
    P('arc-entry', 'Output 3D arc entry motion / Linking arc tolerance', 'Arcs 3D d’entrée',
      'Outputs the lead arcs as true 3D arcs (only if the post supports them), and the tolerance used to fit the linking moves.', '', 'Off', []),
  ],
};
const fillet = {
  id: 'fillet', name: 'Toolpath Fillet', fr: 'Arrondi du parcours',
  intro: 'Under Arc Filter / Tolerance: rounds the sharp corners of the path itself, so the machine does not have to stop in a corner. Off by default.',
  params: [
    P('fillet', 'Toolpath Fillet — Simple Fillet (Radius) / Tool Shape Fillet (Tool Diameter, Corner Radius, Taper Angle, Tool Height), Number of Facets', 'Arrondi du parcours',
      'Simple Fillet puts a radius in every sharp corner of the path. Tool Shape Fillet rolls an imaginary tool round the corner and uses its shape, so inside corners get the round a smaller tool would leave. Number of Facets sets how finely it is computed.',
      'Hard materials and machines that slow down in corners.', 'Off', []),
  ],
};
const trochoidal = {
  id: 'trochoidal', name: 'Trochoidal motion', fr: 'Mouvement trochoïdal',
  intro: 'Under Cut Parameters on Area Roughing and Horizontal Area. Off by default: the red mark.',
  params: [
    P('trochoidal', 'Off / Minimize burial — Stepover adjustment, Initial / Retry / Minimum loop radius, Feedrate adjustment', 'Trochoïdal',
      'Minimize burial adds loops where the tool would be buried (full slot), so the engagement stays light. The loop sizes are in % of the tool, the feed can be adjusted in the loops.',
      'Turn it on with Area Roughing in hard material.', 'Off', [], 'dynamic-loop'),
  ],
};

// roughLinks: a finishing toolpath whose window still has the roughing Linking and Entry Motion pages (Horizontal Area)
const hstPages = (cut, { rough = false, angles = true, extra = [], control, roughLinks = rough } = {}) => [
  modelGeometry,
  control || (rough ? controlRough : controlFinish),
  toolPage,
  stock3d,
  cut,
  ...extra,
  zDepths(!rough && angles),
  roughLinks ? linkingRough : linkingFinish,
  roughLinks ? entry3d : firstLast,
  arcFilter3d,
  fillet,
  coolant,
];
const cutPage = (intro, params, viz) => ({ id: 'cut', name: 'Cut Parameters', fr: 'Paramètres de coupe', intro, ...(viz ? { viz } : {}), params });

const tipComp = P('tip-comp', 'Tip compensation — Tip / Center', 'Correction de pointe',
  'The point of the tool the toolpath is output for: the tip (Z of the bottom) or the centre of the ball. Tip is what the machine is set to unless your post says otherwise.', '', 'Tip', [], 'tip-center');
const closedOpen = P('direction', 'Closed contour direction / Open contour direction', 'Sens des contours fermés / ouverts',
  'Climb or Conventional on closed loops; One Way or Zigzag on open passes (along a wall that does not close).', 'Climb on closed loops. Zigzag on open passes saves time; One Way gives the same cut everywhere.', 'Climb, One Way', [], 'climb-conv');
const cutMethod = P('cutting-method', 'Cutting method — One Way / Zigzag / …', 'Méthode de coupe',
  'One Way cuts every pass the same way and goes back over the top; Zigzag cuts both ways. Down / up mill options (when offered) let the tool always cut downhill or uphill.', 'Zigzag for speed; One Way when the finish must be the same everywhere.', 'One Way', [], 'cutting-method');
const optimizeOrder = P('optimize-order', 'Optimize cut order / Reverse cut order', 'Optimiser / inverser l’ordre',
  'Optimize finishes one area before going to the next instead of crossing the part on every pass. Reverse cut order runs the passes the other way (inside out instead of outside in).', '', 'Off', []);
const passes = (more = '') => P('passes', `Passes — Stepover / Scallop height${more}`, 'Pas latéral / Hauteur de crête',
  'Distance between passes, or the cusp height you want left; the two are linked through the tool radius. Down / up mill (Overlap, Shallow angle) is used when the cutting method keeps the tool cutting downhill.',
  'Ø6 ball, stepover 0.3 → about 4 µm cusp; 0.6 → 15 µm.', '5–10 % of the ball Ø', ['Same stepover for a Ø6 and a Ø12 ball: the cusp changes 2×.'], 'scallop-3d');
const cornerRound = P('corner-rounding', 'Corner rounding — Maximum radius, Profile tolerance, Offset tolerance', 'Arrondi des angles',
  'Rounds the sharp corners of the passes (up to Maximum radius) so the tool keeps its speed. The tolerances say how far the rounded pass may move away from the true one.', 'On for HSM roughing; off for finishing a sharp inside corner.', 'Off', []);
const criticalDepths = P('critical-depths', 'Critical Depths — Type (Include flats / …), Manual, Extend', 'Profondeurs critiques',
  'Adds a level exactly on each flat face of the model (Include flats) or at depths you pick (Manual), so no flat is left with a step on it.', 'Always on when the part has flat shoulders between stepdowns.', 'Off', ['Off with 2 mm stepdowns and a flat at -3.1: 1.1 mm left on that flat for the finisher.']);

// ─────────────────────────────────────────────── 3D High Speed toolpaths
export const optirough = {
  id: 'optirough', name: 'OptiRough', fr: 'OptiRough (ébauche dynamique 3D)', group: '3d-rough',
  path: 'Toolpaths → 3D → Roughing → OptiRough', preview: 'optirough',
  summary: 'Dynamic roughing for 3D parts: deep stepdowns at full flute with a light stepover, then stepups come back to take the steps off the walls. The fastest way to remove a lot of material.',
  useFor: ['Roughing moulds, dies and 3D parts from the block', 'Hard materials where the tool must keep a constant load', 'Long full-flute cuts with HEM end mills or bull noses'],
  avoid: ['Small machines with no look-ahead — Area Roughing', 'A few thin walls to clean — a finishing toolpath'],
  chaining: 'Pick the solid (or faces) as Machining Geometry on the Model Geometry page; a containment chain on Toolpath Control if only an area is roughed.',
  pages: hstPages(cutPage('The dynamic engagement settings: stepover as a % of the tool, the deep stepdown, and the stepups that go back up between the levels.', [
    P('cutting-method', 'Cutting method / Conventional feed rate', 'Méthode de coupe / avance en opposition',
      'Climb, conventional or both. When it has to cut conventional, the feed can be reduced (Conventional feed rate, % and value).', '', 'Climb', [], 'climb-conv'),
    tipComp,
    P('optimize', 'Optimize stepups (By depth / …) / Optimize stepdowns (Material / …)', 'Optimiser montées / descentes',
      'Order of the cuts: By depth finishes a level everywhere; Material finishes an area all the way down before moving on, so the tool goes back and forth less. (options to check)', 'Material on parts with separate cavities.', 'By depth / Material', []),
    P('stepover', 'Stepover — Distance (% and mm), Angle, Maximize engagement', 'Pas latéral',
      'The engagement of the dynamic motion, as % of the tool diameter and mm (linked). Angle is the corner angle used to keep the load constant (to check). Maximize engagement lets Mastercam raise the stepover where it can.',
      '10–25 % with HEM tools at full flute.', '25 %', ['Stepover 50 % with a full-depth dynamic cut: the dynamic tool breaks.'], 'engagement'),
    P('stepdown', 'Stepdown (% and mm) / Uniform stepdowns', 'Passe en Z',
      'Depth of each roughing level, as % of the tool and mm. Uniform stepdowns spreads the depth into equal levels.', 'Up to 2× the diameter with HEM tools, if the flute is that long.', '100 % of Ø', [], 'stepups'),
    P('stepup', 'Stepup (% and mm) / Mill vertical walls', 'Remontée (stepup)',
      'After the deep stepdowns, extra levels come back up between them and remove the steps left on curved and drafted walls. Mill vertical walls cleans vertical walls too (to check).',
      'Always on for 3D shapes: half the stepdown or smaller.', '10 %', ['Stepups off on a domed part: the finisher meets 10 mm stairs.'], 'stepups'),
    P('min-radius', 'Minimum toolpath radius', 'Rayon de parcours minimum',
      'Smallest radius the path may turn on, as % of the tool and mm, so the machine never makes a sharp turn.', '', '10 %', []),
  ], 'stepups'), { rough: true }),
};

export const areaRoughing = {
  id: 'area-roughing', name: 'Area Roughing', fr: 'Ébauche par zone', group: '3d-rough',
  path: 'Toolpaths → 3D → Roughing → Area Roughing', preview: 'area-rough',
  summary: 'Classic offset roughing at constant Z levels: each level is cleared with offsets from the part and the stock. Steady and predictable on any machine.',
  useFor: ['Roughing on machines without high-speed look-ahead', 'Rest roughing with a smaller tool after OptiRough', 'Parts where you want a lot of control on each level'],
  avoid: ['Heavy roughing in hard material at full flute — OptiRough', 'Only the flats — Horizontal Area'],
  chaining: 'Machining Geometry: the solid or faces; a containment chain if needed.',
  pages: hstPages(cutPage('Offsets at constant Z. The stepover has a minimum and a maximum so it can adapt round the part.', [
    closedOpen, tipComp, P('optimize-order', 'Optimize cut order', 'Optimiser l’ordre', 'Finishes each area through all its levels before moving to the next, instead of level by level over the whole part.', 'Parts with several separate cavities.', 'Off', []),
    P('stepdown', 'Stepdown / Add cuts (Minimum stepdown, Maximum profile stepover)', 'Passe en Z / passes supplémentaires',
      'Depth between levels. Add cuts puts extra levels where the wall slopes a lot between two levels, until the step on the wall is below Maximum profile stepover.', 'Add cuts on domes and drafted walls.', '2 mm', [], 'stepups'),
    P('xy-stepover', 'XY stepover — % of diameter, Minimum, Maximum', 'Pas latéral XY',
      'Stepover in % of the tool, with the minimum and maximum mm allowed when the offsets have to adapt.', '40–50 % for standard roughing.', '45 %', [], 'stepover'),
    cornerRound, criticalDepths,
  ]), { rough: true, extra: [trochoidal] }),
};

// Toolpath Control with "Skip pockets smaller than" (Waterline, Horizontal Area)
const controlSkip = { ...controlFinish, params: controlFinish.params.concat([P('skip-small', 'Skip pockets smaller than — Minimum pocket size, Tool diameter percent', 'Ignorer les petites poches',
  'Leaves out closed areas smaller than a size in mm, or than a % of the tool diameter: holes and little pockets the finishing tool should not dive into.',
  'Skip what a later, smaller tool will finish, or what is a drilled hole anyway.', '0 (off)', ['Leaving it at 0 on a part full of holes: the tool tries to finish inside every one.'])]) };

export const waterline = {
  id: 'waterline', name: 'Waterline', fr: 'Contournage en Z (Waterline)', group: '3d-finish',
  path: 'Toolpaths → 3D → Finishing → Waterline', preview: 'waterline',
  summary: 'Finishes walls with passes at constant Z, like the lines of a contour map. Even finish on steep faces, gets coarse as the slope flattens.',
  useFor: ['Steep walls and drafted faces (45–90°)', 'Semi-finishing after roughing to leave an even stock', 'Hard milling with constant engagement'],
  avoid: ['Flat or shallow areas — Raster, Scallop or Hybrid', 'Whole parts with both — Hybrid'],
  chaining: 'Machining Geometry: the faces to finish. Set the steep angles on Steep / Shallow.',
  pages: hstPages(cutPage('Constant-Z passes. The stepdown decides the finish on the walls.', [
    closedOpen, tipComp,
    P('cut-order', 'Cut order — By depth / Optimize, Bottom to top', 'Ordre de coupe',
      'By depth: each level all round the part before going down. Optimize: one area all the way down before the next. Bottom to top: starts at the bottom (good on thin walls only if the wall is stiff enough — to check).', '', 'By depth', []),
    P('stepdown', 'Stepdown / Add cuts (Allow partial cuts, Minimum stepdown, Maximum profile stepover)', 'Passe en Z',
      'Z distance between passes. Add cuts puts extra levels where the wall is not steep, so the 3D gap between passes stays under Maximum profile stepover.', '0.1–0.3 with a ball; add cuts on.', '0.2', ['Big stepdown on a 50° slope: the passes are far apart on the surface.'], 'steep-angle'),
    cornerRound, criticalDepths,
  ], 'steep-angle'), { control: controlSkip }),
};

export const scallop = {
  id: 'scallop', name: 'Scallop', fr: 'Crête constante (Scallop)', group: '3d-finish',
  path: 'Toolpaths → 3D → Finishing → Scallop', preview: 'scallop',
  summary: 'Passes that offset across the surface at a constant 3D distance, so the cusp height is the same on flats and slopes.',
  useFor: ['Mixed shapes where you want one even finish everywhere', 'Shallow and medium slopes, rounded cores'],
  avoid: ['Vertical walls — Waterline does them better', 'Long straight flats — Raster is faster'],
  chaining: 'Machining Geometry: the faces. A containment chain decides where the offsets start.',
  pages: hstPages(cutPage('The stepover is measured along the surface.', [
    cutMethod, tipComp, optimizeOrder, passes(),
  ], 'scallop-3d'), { control: { ...controlFinish, params: controlFinish.params.concat([P('offset-strategy', 'Strategy — Closed offsets / Trimmed offsets', 'Stratégie', 'Closed offsets: every pass is a closed loop. Trimmed offsets: the loops are cut where they leave the area, giving open passes.', '', 'Closed offsets', [])]) } }),
};

export const horizontalArea = {
  id: 'horizontal-area', name: 'Horizontal Area', fr: 'Zones horizontales', group: '3d-finish',
  path: 'Toolpaths → 3D → Finishing → Horizontal Area', preview: 'horizontal-area',
  summary: 'Finds the flat faces of the model and finishes only them, with offsets at their exact height.',
  useFor: ['Floors and flat shoulders of a 3D part', 'Leaving flats to a flat or bull nose tool after a ball finish'],
  avoid: ['Sloped faces — Scallop, Raster', 'Walls — Waterline'],
  chaining: 'Machining Geometry: the faces; it keeps only those that are flat.',
  pages: hstPages(cutPage('Offsets on each flat. Depth cuts let it take the floor stock off in more than one pass.', [
    cutMethod, tipComp,
    P('depth-cuts', 'Depth cuts — Number of depth cuts / Stepdown', 'Passes en Z', 'Takes the stock off each flat in several levels.', 'One pass for 0.2 stock; two when roughing left 0.5–1.', '1–2', [], 'depth-cuts'),
    P('xy-stepover', 'XY stepover — % of diameter, Minimum, Maximum', 'Pas latéral XY', 'Stepover in % of the tool, with min / max in mm.', '40–60 % with a bull nose.', '45 %', [], 'stepover'),
    cornerRound,
  ]), { angles: false, extra: [trochoidal], roughLinks: true, control: controlSkip }),
};

export const raster = {
  id: 'raster', name: 'Raster', fr: 'Balayage (Raster)', group: '3d-finish',
  path: 'Toolpaths → 3D → Finishing → Raster', preview: 'raster',
  summary: 'Parallel straight passes at an angle, dropped onto the model. Simple, fast, and the best finish on shallow faces.',
  useFor: ['Shallow and flat-ish faces (0–45°)', 'Long gentle shapes: tracks, blades, cavities', 'Cross-finishing at 90° to an earlier raster'],
  avoid: ['Steep walls — Waterline (the passes spread out going up)', 'Round shapes — Spiral or Radial'],
  chaining: 'Machining Geometry: the faces; a containment chain for the area.',
  pages: hstPages(cutPage('The angle of the passes and the stepover decide everything.', [
    cutMethod, tipComp,
    P('cut-order', 'Cut order (Regions / …) / Optimize cut order', 'Ordre de coupe', 'Regions finishes one area before the next instead of crossing the whole part on every pass (to check the other choices).', '', 'Regions', []),
    passes(),
    P('angle', 'Machining angle — Custom (angle, Perpendicular fill) / Automatic', 'Angle d’usinage',
      'Direction of the passes on the top view. Perpendicular fill adds a second set at 90° where the first set runs up a slope. Automatic lets Mastercam pick the angle.', 'Run the passes along the long direction of the shape, and across the steepest slope.', '0°', [], 'pass-angle'),
  ], 'scallop-3d')),
};

export const pencil = {
  id: 'pencil', name: 'Pencil', fr: 'Reprise d’angles (Pencil)', group: '3d-finish',
  path: 'Toolpaths → 3D → Finishing → Pencil', preview: 'pencil',
  summary: 'Runs along inside corners and fillets — wherever the model is concave — to remove what a bigger ball left.',
  useFor: ['Inside corners and fillets after finishing with a bigger ball', 'Cleaning the foot of walls before polishing'],
  avoid: ['Open faces — any area finishing toolpath'],
  chaining: 'Machining Geometry: the faces. Reference tool diameter says which corners need it.',
  pages: hstPages(cutPage('Where the pencil passes go and how many.', [
    cutMethod, tipComp,
    P('passes', 'Passes — Stepover / Scallop height, Maximum number of offsets', 'Pas / nombre d’offsets',
      'One pass in the corner, plus offsets each side spaced by the stepover, up to Maximum number of offsets (0 = only the centre pass).', '', '0–3 offsets', [], 'scallop-3d'),
    P('reference-tool', 'Reference tool diameter / Overthickness / Bitangency angle', 'Diamètre outil de référence',
      'Reference tool: the bigger ball used before. The offsets go out as far as that tool could not reach. Overthickness adds stock; Bitangency angle: corners sharper than it are treated as corners (where the tool touches two faces at once).',
      'Reference = the previous finishing ball, plus a bit.', 'Previous ball Ø', ['Reference smaller than the real previous tool: stock left beside the pencil passes.'], 'rest'),
  ])),
};

export const spiral3d = {
  id: 'spiral', name: 'Spiral', fr: 'Spirale', group: '3d-finish',
  path: 'Toolpaths → 3D → Finishing → Spiral', preview: 'spiral',
  summary: 'One continuous spiral from a centre point, dropped onto the model. No lifts and no marks: ideal on round shapes.',
  useFor: ['Domes, round cavities and lenses', 'Faces where a single unbroken pass gives the best finish'],
  avoid: ['Long rectangular shapes — Raster', 'Steep walls — Waterline'],
  chaining: 'Machining Geometry: the faces. Centre point: the arrow on Cut Parameters (or X / Y).',
  pages: hstPages(cutPage('The spiral is drawn flat from the centre point and projected onto the model.', [
    cutMethod, tipComp, optimizeOrder, passes(),
    P('centre', 'Center point (X, Y) / Inner radius / Outer radius / Spiral clockwise', 'Centre / rayons',
      'Where the spiral starts, the radius it starts and ends at (Outer radius must be bigger than 0 when ticked) and which way it turns.', 'Centre on the axis of the round shape.', 'Centre of the shape', ['Outer radius ticked and left at 0: Mastercam warns and refuses the page.']),
  ], 'scallop-3d')),
};

export const radial = {
  id: 'radial', name: 'Radial', fr: 'Radial', group: '3d-finish',
  path: 'Toolpaths → 3D → Finishing → Radial', preview: 'radial',
  summary: 'Spokes from a centre point, like a wheel, dropped onto the model.',
  useFor: ['Round shapes with features that run out from the centre', 'Turbine-like shapes and round cavities'],
  avoid: ['Large areas: the spokes spread apart at the outside — Spiral'],
  chaining: 'Machining Geometry: the faces. Centre point on Cut Parameters.',
  pages: hstPages(cutPage('Stepover is the gap at the outer radius; the spokes get closer towards the centre.', [
    cutMethod, tipComp, optimizeOrder, passes(),
    P('centre', 'Center point (X, Y) / Inner radius / Outer radius / Angles Start – End', 'Centre / rayons / angles',
      'Centre, the radius the spokes start at (avoids a pile of passes in the middle) and end at, and the angle range they cover.', 'Inner radius 1–2 mm.', '0–360°', ['Start and End both 0: no spokes.']),
  ], 'scallop-3d')),
};

export const hybrid = {
  id: 'hybrid', name: 'Hybrid', fr: 'Hybride', group: '3d-finish',
  path: 'Toolpaths → 3D → Finishing → Hybrid', preview: 'hybrid',
  summary: 'Waterline on the steep faces and 3D offset passes on the shallow ones, in one toolpath. One op for a whole mixed part.',
  useFor: ['Complete finishing of moulds and parts with walls and flats', 'Semi-finishing everything at once'],
  avoid: ['Parts that are only walls or only flats — Waterline or Raster'],
  chaining: 'Machining Geometry: the faces.',
  pages: hstPages(cutPage('Limiting angle decides which areas get Z levels and which get 3D offsets.', [
    closedOpen, tipComp, P('optimize-order', 'Optimize cut order', 'Optimiser l’ordre', 'Finishes each area before the next.', '', 'Off', []),
    P('step', 'Step — Z stepdown / Limiting angle / 3D stepover', 'Pas en Z / Angle limite / Pas 3D',
      'Z stepdown on faces steeper than the Limiting angle, 3D stepover on the others.', 'Limiting angle 30–45°; same scallop on both (3D stepover ≈ Z stepdown).', '2 / 0° / 2 default — set them', ['Limiting angle 0: everything is done as Z levels.'], 'steep-angle'),
    P('3d-passes', '3D passes — Preserve Z passes / Offset method (Closed offsets / …)', 'Passes 3D',
      'How the shallow passes are made: closed offset loops or other methods (to check). Preserve Z passes keeps the Z levels running across the shallow zones too.', '', 'Closed offsets', []),
    P('smoothing-flat', 'Smoothing (Angle, Blend distance) / Flat detection (Flat area, Flat stepover)', 'Lissage / Détection des plats',
      'Smoothing rounds the change between the two kinds of passes. Flat detection gives the flats their own stepover or leaves them out.', 'Exclude flats and do them with Horizontal Area and a bull nose.', 'Off', []),
  ], 'scallop-3d'), { angles: true }),
};

export const project3d = {
  id: 'project-3d', name: 'Project', fr: 'Projection', group: '3d-finish',
  path: 'Toolpaths → 3D → Finishing → Project', preview: 'project-3d',
  summary: 'Drops curves, points or an existing toolpath onto the model: engraving on a 3D face, a pattern, a groove.',
  useFor: ['Engraving text or logos on curved faces', 'Grooves and lines that follow the surface', 'Re-using a 2D toolpath on a 3D face'],
  avoid: ['Area finishing — Raster / Scallop'],
  chaining: 'Machining Geometry: the faces. The curves or points on Toolpath Control, or the source op on Cut Parameters.',
  pages: hstPages(cutPage('What is projected, and how deep.', [
    tipComp,
    P('order-depth', 'Order by depth / Depth cuts (Number of depth cuts, Stepdown)', 'Ordre par profondeur / Passes',
      'Goes deeper in several passes under the surface (an engraving deeper than one cut). Order by depth does each level everywhere first.', 'Engraving 0.5 deep with a small ball: 2 cuts.', '1 cut', []),
    P('projection', 'Projection type — NCI / Curves / Points', 'Type de projection',
      'NCI: an existing toolpath (picked in the tree on the right) is projected. Curves / Points: the geometry picked on Toolpath Control.', 'Curves for text and lines.', 'Curves', ['NCI with no source op picked: nothing to project.']),
  ]), { angles: true }),
};

export const equalScallop = {
  id: 'equal-scallop', name: 'Equal Scallop', fr: 'Crête égale', group: '3d-finish',
  path: 'Toolpaths → 3D → Finishing → Equal Scallop', preview: 'equal-scallop',
  summary: 'Passes offset from a boundary or curve across the surface at constant 3D distance: the same cusp everywhere, following the shape of the edge.',
  useFor: ['Faces whose passes should follow an edge or a curve', 'Even finish on complex faces before polishing'],
  avoid: ['Vertical walls — Waterline'],
  chaining: 'Machining Geometry: the faces. The containment or the curves on Toolpath Control are what the passes offset from.',
  pages: hstPages(cutPage('3D stepover from the boundary inward (or outward with Reverse).', [
    closedOpen, tipComp, optimizeOrder,
    P('smoothing', 'Smoothing', 'Lissage', 'Rounds the offsets where they would form sharp corners.', '', 'Off', []),
    passes(', Maximum number of offsets'),
  ], 'scallop-3d')),
};

export const blend3d = {
  id: 'blend-3d', name: 'Blend', fr: 'Raccordement 3D', group: '3d-finish',
  path: 'Toolpaths → 3D → Finishing → Blend', preview: 'blend-3d',
  summary: 'Passes that morph from one chain to another and are dropped onto the model: the passes follow the shape of the face between two edges.',
  useFor: ['Long faces between two edges that are not parallel', 'Fillets and blends where raster passes would cross the shape badly'],
  avoid: ['Whole parts — Hybrid or Scallop'],
  chaining: 'Machining Geometry: the faces. Two open chains (the Curves on Toolpath Control).',
  pages: hstPages(cutPage('The passes go from the first chain to the second.', [
    cutMethod, tipComp, P('optimize-order', 'Optimize cut order', 'Optimiser l’ordre', 'Finishes each area before the next.', '', 'Off', []),
    P('passes', 'Passes — Stepover / Scallop height, Number of passes, Flip stepover', 'Pas / nombre de passes',
      'Stepover or a fixed number of passes between the two chains. Flip stepover starts from the other chain.', '', '', [], 'scallop-3d'),
    P('blend', 'Blend — Project (2D / 3D), Direction Across / Along, Flatten chains, Distance, % of stepover', 'Raccordement',
      'Project 2D: the passes are built flat and dropped onto the model; 3D: built along the 3D chains. Across: the passes run from one chain to the other. Along: they follow the chains. Distance / % of stepover set the step along the chains for Across.',
      'Along on a long blend face.', '2D, Across', ['Chains pointing opposite ways: the passes twist.']),
  ]), {
    control: { ...controlFinish, params: controlFinish.params.map((p) => (p.id !== 'curves-points' ? p : P('curves-points', 'Curves (the two chains) — Project 2D / 3D, Contain Tool tip / contact point', 'Courbes', 'The two open chains the passes blend between, and how they are applied to the model.', '', '', []))) },
  }),
};

// ─────────────────────────────────────────────── the classic surface toolpaths (tabbed windows)
const legacyTool = { ...toolPage, intro: 'Same tool list and data as every op. The buttons at the bottom open Coolant, Misc values, Home pos, Planes and Canned text.' };
const legacySurface = {
  id: 'surface', name: 'Surface parameters', fr: 'Paramètres de surface',
  intro: 'The second tab of every classic surface toolpath: heights, stock to leave on drive and check surfaces, and the tool containment.',
  viz: 'linking',
  params: [
    P('heights', 'Clearance… / Retract… / Feed plane… / Top of stock… (Absolute / Incremental), Use clearance only at the start and end of operation', 'Hauteurs',
      'Same heights as the 2D Linking page. Clearance is off by default on finishing toolpaths. Top of stock tells roughing where the material starts.', 'Clearance on, absolute, above the clamps.', 'Clearance 50 abs, retract 25 inc, feed plane 5 inc', [], 'linking'),
    P('stock', 'Stock to leave on drive / Stock to leave on check', 'Surépaisseur sur surfaces usinées / de contrôle',
      'Stock on the surfaces being cut (drive) and on the ones the tool must avoid (check). The number in brackets is how many surfaces are picked.', 'Rough 0.5; finish 0.', '0.5 rough, 0 finish', [], 'stock'),
    P('tip-comp', 'Tip comp', 'Correction de pointe', 'Tip or Center, as on the 3D High Speed pages.', '', 'Tip', [], 'tip-center'),
    P('containment', 'Tool containment — Compensate to Inside / Center / Outside, Additional offset', 'Confinement de l’outil',
      'The containment boundary picked in the selection window, and where the tool sits on it.', '', 'Center', [], 'contain-3d'),
    P('regen-direction', 'Regen… / Direction…', 'Régénérer / Direction',
      'Regen re-opens the surface selection; Direction sets the entry / exit direction on some toolpaths (greyed when not used).', '', '', []),
  ],
};
const legacySelection = {
  id: 'selection', name: 'Toolpath/surface selection', fr: 'Sélection des surfaces',
  intro: 'The small window that opens after you pick the surfaces, and again with Regen…',
  params: [
    P('drive', 'Drive (surfaces, CAD file…, Show…)', 'Surfaces à usiner', 'The surfaces or solid faces cut. CAD file reads them from an STL. Show… highlights what is picked.', '', '', []),
    P('check', 'Check', 'Surfaces de contrôle', 'Surfaces the tool must not touch (by the check stock).', 'Clamps, finished faces.', '', []),
    P('containment', 'Containment / Entry point / Curves / Grid / Flowline', 'Confinement / point d’entrée…',
      'The boundary chain, an entry point, and the extra input of each toolpath: curves for Project, the grid for Plunge, the flowline data for Flowline.', '', '', []),
  ],
};
const legacyBossCavity = {
  id: 'boss-cavity', name: 'Select Boss/Cavity', fr: 'Bossage / Empreinte',
  intro: 'Parallel, Project and Plunge roughing ask this first.',
  params: [P('boss-cavity', 'Boss / Cavity / Undefined', 'Bossage / Empreinte / Non défini',
    'Boss: the shape stands up, the tool can come in from outside. Cavity: a hollow, the tool has to enter inside. Undefined keeps the general settings. It sets defaults like plunge control.', 'Answer what the part is: core = Boss.', 'Undefined', [])],
};
const legacyRough = (name, extra) => ({
  id: 'cut', name, fr: 'Paramètres d’ébauche', intro: 'The roughing settings of this classic toolpath. Cut depths…, Gap settings… and Advanced settings… open the small windows below.', viz: 'depth-cuts',
  params: [
    P('tolerance', 'Total tolerance… / Maximum stepdown', 'Tolérance / Passe maxi', 'Tolerance of the cut, and the biggest step between Z levels.', '', '0.025 / 2', [], 'tolerance'),
    ...extra,
  ],
});
const cutDepths = {
  id: 'cut-depths', name: 'Cut depths… (window)', fr: 'Profondeurs de coupe',
  intro: 'Where the Z levels start and stop.',
  params: [P('cut-depths', 'Absolute / Incremental — Minimum / Maximum depth, Adjustment to top cut / other cuts, Keep top cut at max. stepdown, Auto-detect flats, Detect flats, Critical depths…, Relative to', 'Profondeurs',
    'Incremental: the first and last levels are measured from the top and bottom of the surfaces (Adjustment to top cut / other cuts). Absolute: you type the Z range. Detect flats adds a level on each flat; Critical depths adds levels you pick. Relative to: Tip or Center of the tool.',
    'Incremental with Auto-detect flats on parts with shoulders.', 'Incremental 0.2 / 0.2', [], 'depth-cuts')],
};
const gapSettings = {
  id: 'gap', name: 'Gap settings… (window)', fr: 'Gestion des espaces',
  intro: 'What the tool does when it meets a gap in the surfaces or has to jump between passes.',
  params: [
    P('gap-size', 'Gap size — Distance / % of stepover', 'Taille d’espace', 'Gaps smaller than this are crossed with the tool down; bigger ones mean a retract.', '', '300 % of stepover', [], 'keep-down'),
    P('gap-motion', 'Motion < Gap size: Broken / Direct / Smooth…, Use plunge, retract rate in gap, Check gap motion for gouge; Motion > Gap size: Check retract motion for gouge', 'Mouvement dans l’espace',
      'How the tool crosses a small gap (Broken = up, across, down — other types in the list) and whether those moves are checked for gouges.', 'Keep the gouge checks on.', 'Broken, checks on', []),
    P('gap-order', 'Bottom to top / Optimize cut order / Plunge into previously cut area / Follow containment boundary at gap', 'Ordre', 'Order of the passes and whether the tool may plunge where it has already cut.', '', 'Off', []),
    P('gap-arcs', 'Tangential arc radius / angle / line length', 'Arcs tangents', 'Arcs and lines added at the ends of passes so the tool enters and leaves smoothly.', '', '0', []),
  ],
};
const advancedSettings = {
  id: 'advanced', name: 'Advanced settings… (window)', fr: 'Paramètres avancés',
  intro: 'How the tool behaves at the edges of surfaces.',
  params: [P('edges', 'At surface (solid face) edge, roll tool — Automatically / Only between surfaces / Over all edges; Sharp corner tolerance; Skip hidden face test; Check for internal sharp corner', 'Bords de surface',
    'Rolling the tool round an edge makes a smooth move instead of a sharp drop. Sharp corner tolerance decides when an edge counts as sharp.', '', 'Automatically, 100 % of cut tolerance', [])],
};
const legacyPages = (first, ...rest) => [legacySelection, ...(first ? [legacyBossCavity] : []), legacyTool, legacySurface, ...rest, cutDepths, gapSettings, advancedSettings];
const plungeCtl = P('plunge-control', 'Plunge control — Allow multiple plunges along cut / Cut from one side / Cut from both sides; Allow negative / positive Z motion along surface', 'Contrôle des plongées',
  'Whether a pass may dive into several hollows (multiple plunges) or only cut from one side or both. Negative / positive Z motion lets the pass go down or up along the surface.', 'Cut from both sides on bosses.', 'Cut from both sides', []);

export const surfRoughPocket = {
  id: 'surf-rough-pocket', name: 'Pocket (surface roughing)', fr: 'Poche (ébauche surfaces)', group: '3d-classic',
  path: 'Toolpaths → 3D → Roughing → Pocket', preview: 'surf-rough-pocket',
  summary: 'The classic surface roughing: Z slices, each cleared like a 2D pocket (zigzag, spiral, high speed…) within the containment boundary.',
  useFor: ['Cavities and parts where you know Pocket from the 2D tab', 'Old programs and machines with plain G1 roughing'],
  avoid: ['Fast roughing with modern tools — OptiRough or Area Roughing'],
  chaining: 'Pick the surfaces / solid, then a containment boundary in the Toolpath/surface selection window.',
  pages: legacyPages(false, legacyRough('Rough parameters', [
    P('direction', 'Climb / Conventional, Detect undercuts', 'Avalant / opposition', 'Cutting direction. Detect undercuts keeps the tool out of material under an overhang.', '', 'Climb', [], 'climb-conv'),
    P('entry', 'Entry options — Entry – Helix, Use entry point, Plunge outside containment boundary, Align plunge entries for start holes', 'Options d’entrée', 'How each level is entered: a helix, at the picked entry point, outside the boundary, or above start holes drilled earlier.', 'Plunge outside when the stock is open.', 'Helix', [], 'entry-type'),
    P('facing', 'Facing…', 'Surfaçage', 'Adds a facing pass on top of the stock first.', '', 'Off', []),
  ]), {
    id: 'pocket', name: 'Pocket parameters', fr: 'Paramètres de poche', intro: 'Same choices as the 2D Pocket roughing.', viz: 'stepover',
    params: [
      P('method', 'Rough — Cutting method (Zigzag, Constant Overlap Spiral, Parallel Spiral, Parallel Spiral Clean Corners, High Speed, True Spiral, One Way, Morph…)', 'Méthode d’ébauche', 'How each Z slice is cleared, like 2D Pocket.', 'High Speed or Parallel spiral.', 'High Speed', [], 'pocket-type'),
      P('stepover', 'Stepover percentage (Diameter / Flat) / Stepover distance / Roughing angle, Minimize tool burial, Spiral inside to outside, Use quick zigzag', 'Pas latéral', 'Same as Pocket.', '', '75 % default — 40–50 % is kinder', [], 'stepover'),
      P('finish', 'Finish — Passes, Spacing, Spring passes, Compensation type, Finish containment boundary, Override Feed Speed, Lead in/out, Thin wall', 'Finition', 'A finish pass round each level, like Pocket finishing.', '', '1 pass', []),
    ],
  }),
};
export const surfRoughParallel = {
  id: 'surf-rough-parallel', name: 'Parallel (surface roughing)', fr: 'Parallèle (ébauche surfaces)', group: '3d-classic',
  path: 'Toolpaths → 3D → Roughing → Parallel', preview: 'surf-rough-parallel',
  summary: 'Classic roughing with straight parallel passes at each Z level, lifting over the shape between areas.',
  useFor: ['Simple shapes on older machines', 'Roughing along the length of a long part'],
  avoid: ['Pockets with many walls — the passes lift a lot; use Area Roughing'],
  chaining: 'Answer Boss / Cavity, pick the surfaces, then the containment boundary.',
  pages: legacyPages(true, legacyRough('Rough parallel parameters', [
    P('method', 'Cutting method (One way / Zigzag) / Max. stepover… / Machining angle', 'Méthode / Pas / Angle', 'Pass direction, gap between passes and their angle on the top view.', '', 'Zigzag, 50 % of Ø', [], 'pass-angle'),
    plungeCtl,
    P('start', 'Use approximate start point', 'Point de départ approximatif', 'Starts near the point picked in the selection window.', '', 'Off', []),
  ])),
};
export const surfRoughProject = {
  id: 'surf-rough-project', name: 'Project (surface roughing)', fr: 'Projection (ébauche surfaces)', group: '3d-classic',
  path: 'Toolpaths → 3D → Roughing → Project', preview: 'surf-rough-project',
  summary: 'Roughs by dropping an existing toolpath, curves or points onto the surfaces, in Z slices.',
  useFor: ['Re-using a 2D pattern as roughing on a 3D face', 'Special patterns the other roughers cannot make'],
  avoid: ['Ordinary roughing — OptiRough / Area Roughing'],
  chaining: 'Boss / Cavity, surfaces, then the curves (or the source op on the parameters tab).',
  pages: legacyPages(true, legacyRough('Rough project parameters', [
    P('projection', 'Projection type — NCI / Curves / Points; Source operations', 'Type de projection', 'What is dropped onto the surfaces: an op from the tree, curves or points.', '', 'NCI', ['NCI with no source op ticked: nothing to rough.']),
    P('retract', 'Retract between cuts', 'Retrait entre passes', 'Goes up between the projected passes instead of linking along the surface.', '', 'Off', []),
    plungeCtl,
  ])),
};
export const surfRoughPlunge = {
  id: 'surf-rough-plunge', name: 'Plunge (surface roughing)', fr: 'Plongée (ébauche surfaces)', group: '3d-classic',
  path: 'Toolpaths → 3D → Roughing → Plunge', preview: 'surf-rough-plunge',
  summary: 'Roughs with straight-down plunges, like drilling, on a grid or along an existing path. The tool pushes axially, where the machine is stiffest.',
  useFor: ['Deep cavities with long tools that would chatter sideways', 'Weak set-ups and big overhangs'],
  avoid: ['Shallow parts — any side-cutting roughing is faster'],
  chaining: 'Boss / Cavity, surfaces, then the grid corners in the selection window.',
  pages: legacyPages(true, legacyRough('Rough plunge parameters', [
    P('path', 'Plunge path — NCI / Zigzag, Maximum stepover, Allow small steps, Helix…', 'Trajet de plongée', 'Plunges along an existing op (NCI) or on a zigzag grid with this stepover. Helix… adds a helical entry.', 'Stepover under the tool radius.', 'Zigzag', []),
  ])),
};
export const multisurfacePocket = {
  id: 'multisurface-pocket', name: 'Multisurface Pocket', fr: 'Poche multisurfaces', group: '3d-classic',
  path: 'Toolpaths → 3D → Roughing → Multisurface', preview: 'multisurface-pocket',
  summary: 'Quick planar roughing between the surfaces: zigzag or one-way cuts at each Z level.',
  useFor: ['Fast clearing of lots of stock with plain moves'],
  avoid: ['Modern roughing — OptiRough'],
  chaining: 'Surfaces, then the containment boundary.',
  pages: legacyPages(false, legacyRough('Rough parameters', [
    P('direction', 'Climb / Conventional, Detect undercuts', 'Avalant / opposition', 'Cutting direction.', '', 'Conventional by default (to check)', [], 'climb-conv'),
    P('entry', 'Entry options — Entry – Helix, Use entry point, Plunge outside containment boundary, Align plunge entries for start holes', 'Options d’entrée', 'How each level is entered.', '', '', [], 'entry-type'),
  ]), {
    id: 'pocket', name: 'Pocket parameters', fr: 'Paramètres de poche', intro: 'Only Zigzag and One Way here.', viz: 'stepover',
    params: [
      P('method', 'Cutting method — Zigzag / One Way; Stepover percentage (of diam. / of flat), Stepover distance, Roughing angle', 'Méthode / pas / angle', 'Straight passes at each level.', '', 'Zigzag', [], 'stepover'),
      P('finish', 'Finish pass / Finish containment boundary / Cutter compensation / Lead in/out / Override Feed Speed', 'Passe de finition', 'A pass round the level at the end.', '', 'Off', []),
    ],
  }),
};
export const surfFinishContour = {
  id: 'surf-finish-contour', name: 'Contour (surface finishing)', fr: 'Contournage (finition surfaces)', group: '3d-classic',
  path: 'Toolpaths → 3D → Finishing → Contour', preview: 'surf-finish-contour',
  summary: 'The classic Z-level finishing — the old Waterline — with its own transition and entry options.',
  useFor: ['Steep walls on old programs', 'When you need its transitions (high speed loops, ramps)'],
  avoid: ['New programs — Waterline (3D High Speed)'],
  chaining: 'Surfaces, then the containment boundary.',
  pages: legacyPages(false, {
    id: 'cut', name: 'Finish contour parameters', fr: 'Paramètres de contournage', intro: 'Z levels down the surfaces.', viz: 'steep-angle',
    params: [
      P('tolerance', 'Total tolerance… / Maximum stepdown / Detect undercuts / Corner rounding radius', 'Tolérance / Passe maxi', 'Tolerance, Z gap between levels, and rounding of sharp corners in the passes.', '', '0.025 / 2 — finish 0.2', [], 'tolerance'),
      P('direction', 'Direction of closed contours (Climb / Conventional, Start length) / Direction of open contours (One way / Zigzag)', 'Sens', 'Direction on closed and open levels.', '', 'Climb / One way', [], 'climb-conv'),
      P('transition', 'Transition — High speed / Broken / Ramp / Follow surface, Loop length, Ramp length', 'Transition', 'How the tool goes down to the next level: a loop, straight down, a ramp, or along the surface.', 'Ramp or Follow surface on finished walls.', 'Broken', [], 'move-between'),
      P('entry-exit', 'Entry/exit arc/line (Arc radius, Arc sweep, Line length, Allow outside boundary)', 'Entrée / sortie', 'Arcs and lines on and off each level.', '', 'Off', [], 'lead'),
      P('order', 'Use approximate start point / Optimize cut order / Minimize burial / Order cuts bottom to top / Spiral limit / Helix… / Shallow… / Flats…', 'Ordre et options', 'Order of the levels and extras: Shallow… adds passes on shallow areas, Flats… handles flats.', '', '', []),
    ],
  }),
};
export const surfFlowline = {
  id: 'surf-flowline', name: 'Flowline', fr: 'Lignes de flux (Flowline)', group: '3d-classic',
  path: 'Toolpaths → 3D → Finishing → Flowline', preview: 'flowline',
  summary: 'Passes that follow the flow lines (the U/V directions) of the surface: they bend with the face, perfect on single smooth surfaces.',
  useFor: ['One smooth surface: a blend, a fillet, a ruled face', 'Very even finish that follows the shape'],
  avoid: ['Many faces with different flow — Scallop or Blend (3D High Speed)'],
  chaining: 'One face or a set of joined surfaces; set the direction and start in the Flowline data panel.',
  pages: legacyPages(false, {
    id: 'cut', name: 'Finish flowline parameters', fr: 'Paramètres de flowline', intro: 'Spacing along and across the flow lines.', viz: 'scallop-3d',
    params: [
      P('cut-control', 'Cut control — Distance / Total tolerance…, Check flowline motion for gouge', 'Contrôle le long', 'Point spacing along the passes and gouge checking.', '', 'Tolerance 0.025', []),
      P('stepover-control', 'Stepover control — Distance / Scallop height', 'Contrôle du pas', 'Gap between passes, or the cusp left (Scallop height).', '', 'Scallop 0.5 default — 0.005–0.01 to finish', ['Leaving the default scallop height of 0.5: a ploughed field.'], 'wf-scallop'),
      P('method', 'Cutting method (Zigzag / …) / Single row only', 'Méthode', 'Zigzag or one way; Single row only cuts one row of surfaces.', '', 'Zigzag', [], 'cutting-method'),
      P('rib', 'Rib cut / Depth limits…', 'Nervure / Limites', 'Rib cut finishes a thin rib with a resolution in % of the tool. Depth limits keep the passes in a Z band.', '', 'Off', []),
    ],
  }),
};

// Down / up mill sits on the Cut Parameters page of these finishing toolpaths
const downUp = P('down-up', 'Down / up mill — Overlap, Shallow angle', 'Descendant / montant',
  'With a down-mill or up-mill cutting method every pass cuts downhill (or uphill) only. Overlap is how far the two halves overlap so no strip is missed; under the Shallow angle the slope is too flat for the direction to matter, so the passes are left alone. Greyed with One Way and Zigzag.',
  'Down mill with a ball nose on steep-ish faces: the cutting edge works, not the dead centre.', 'Overlap 0.03, 5°', []);
for (const op of [scallop, raster, pencil, spiral3d, radial, equalScallop, blend3d]) op.pages.find((p) => p.id === 'cut').params.push(downUp);

export const mill3dOps = [optirough, areaRoughing, waterline, scallop, horizontalArea, raster, pencil, spiral3d, radial, hybrid, project3d, equalScallop, blend3d,
  surfRoughPocket, surfRoughParallel, surfRoughProject, surfRoughPlunge, multisurfacePocket, surfFinishContour, surfFlowline];
export const LEGACY_3D = ['surf-rough-pocket', 'surf-rough-parallel', 'surf-rough-project', 'surf-rough-plunge', 'multisurface-pocket', 'surf-finish-contour', 'surf-flowline'];
