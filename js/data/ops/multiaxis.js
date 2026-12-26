// Multiaxis toolpaths of Mastercam 2025 (Toolpaths tab → Multiaxis gallery). The pages come straight from the
// captured windows: js/data/mx/windows.js is the page tree, page-fields.js the settings found on each page and
// fields-*.js what each setting does. Only the overview texts are written here.
import { toolPage, coolant } from '../common.js';
import { WINDOWS } from '../mx/windows.js';
import { PAGE_INFO } from '../mx/pages-info.js';
import { PAGE_FIELDS } from '../mx/page-fields.js';
import { MX_FIELDS } from '../mx/fields-c.js';

export const mxPageId = (k) => k.split('/').pop();
/** One dictionary field as a guide entry. */
export const mxParam = (fid) => {
  const f = MX_FIELDS['mx-' + fid];
  return f && { id: fid, name: f.l[0].replace(/[:=]\s*$/, '').trim(), fr: f.fr, what: f.w, ...(f.t ? { when: f.t } : {}), ...(f.v ? { typical: f.v } : {}), mistakes: f.m ? [f.m] : [], ...(f.viz ? { viz: f.viz } : {}) };
};
const cache = {};
const pageOf = (label, k) => (cache[k + label] ||= (() => {
  const [fr, intro] = PAGE_INFO[k.slice(3)] || [];
  return { id: mxPageId(k), name: label.replace(/^\d - /, ''), fr, intro, params: (PAGE_FIELDS[k] || []).map(mxParam).filter(Boolean) };
})());
const pagesFor = (id) => {
  const out = [];
  for (const [label, k] of WINDOWS[id].tree) {
    if (!k || k.endsWith('/type')) continue;
    if (k === 'common/tool') out.push(toolPage);
    else if (k === 'common/coolant') out.push(coolant);
    else if (!k.startsWith('common/')) out.push(pageOf(label, k));
  }
  return out;
};
const mx = (id, name, fr, group, o) => ({ id, name, fr, group, path: `Toolpaths → Multiaxis → ${name}`, preview: id, ...o,
  ...(WINDOWS[id].tree.some(([, k]) => k === 'common/home') ? {} : { noShared: ['home'] }), pages: pagesFor(id) });

export const mxGroups = [
  { id: 'mx-edges', product: 'multiaxis', name: 'Curves and edges', fr: 'Courbes et arêtes', blurb: 'Follow a line in space, or break every sharp edge of a part.' },
  { id: 'mx-walls', product: 'multiaxis', name: 'Walls with the side of the tool', fr: 'Parois au flanc', blurb: 'Swarf cutting: one deep pass with the flutes instead of a hundred with the tip.' },
  { id: 'mx-surfaces', product: 'multiaxis', name: 'Surfaces', fr: 'Surfaces', blurb: 'Finish shaped faces with the tool leaning the way you want.' },
  { id: 'mx-rough', product: 'multiaxis', name: 'Roughing', fr: 'Ébauche', blurb: 'Take the metal out from tilted setups, or along a curved floor.' },
  { id: 'mx-rotary', product: 'multiaxis', name: 'Rotary', fr: 'Rotatif', blurb: 'The part turns while you cut: shafts, screws, cams.' },
  { id: 'mx-special', product: 'multiaxis', name: 'Ports, blades and conversion', fr: 'Conduits, aubes et conversion', blurb: 'One job each, done well: tubes, impellers, or leaning a 3 axis toolpath you already have.' },
];

export const multiaxisOps = [
  mx('mx-curve', 'Curve', 'Courbe 5 axes', 'mx-edges', {
    summary: 'Drives the tool along a curve in space, with the tool standing or leaning the way you choose. Think of it as Contour that is allowed to leave the flat plane.',
    useFor: ['Trimming the edge of a formed or composite part', 'Chamfers, O-ring grooves and engraved lines on a curved face', 'A weld prep that changes angle along the way'],
    avoid: ['Walls you can cut in one go with the side of the tool: Swarf Milling', 'Breaking all the sharp edges of a solid: Deburr finds them for you'],
    chaining: 'Curve type: 3D Curves for a chain or spline, Surface edge for the edge of a face. Then pick what the tool leans on: a surface is the easy one, the tool stands square to it.',
  }),
  mx('mx-deburr', 'Deburr', 'Ébavurage', 'mx-edges', {
    summary: 'Finds the sharp edges of a solid and breaks them with a ball or lollipop tool, all in one toolpath.',
    useFor: ['Finished parts that would go to the bench for hand deburring', 'Crossing holes and edges a chamfer mill cannot reach', 'The same small edge break on the whole part'],
    avoid: ['A chamfer with a size and an angle on the drawing: Model Chamfer or Curve', 'Edges beside a wall with no room for the holder'],
    chaining: 'Pick the whole solid as Machining geometry. Auto detect finds the edges; add Exclude edges for the ones that must stay sharp.',
  }),
  mx('mx-swarf-milling', 'Swarf Milling', 'Fraisage au flanc (Swarf Milling)', 'mx-walls', {
    summary: 'Cuts a leaning wall with the side of the end mill, floor included, in one pass or a few. The modern swarf toolpath of Mastercam: it checks the wall for you and spreads the error where the wall twists.',
    useFor: ['Leaning ribs and pockets in aerospace parts', 'Drafted walls where a ball tool would leave lines', 'Thin walls, taken in layers on both sides'],
    avoid: ['Walls that curve in the direction of the tool: the flute is straight, it cannot follow', 'Walls much taller than the flutes'],
    chaining: 'Swarf geometries: the wall faces, or an upper and a lower rail with Guide curves. Floor geometries: the floor, so the tip stays off it by the clearance you type.',
  }),
  mx('mx-swarf', 'Swarf', 'Swarf classique', 'mx-walls', {
    summary: 'The older swarf toolpath. Fewer settings and less checking than Swarf Milling, still fine for a simple ruled wall.',
    useFor: ['A plain leaning wall picked as surfaces or as two chains', 'Programs that already use it'],
    avoid: ['Twisted walls, or walls with a floor to protect: Swarf Milling handles both better'],
    chaining: 'Walls as Surfaces (then show the first surface and the first lower rail), or as Chains: lower rail first, then upper rail, both starting on the same side.',
  }),
  mx('mx-unified', 'Unified', 'Unified (parcours universel)', 'mx-surfaces', {
    summary: 'One window for nearly every surface finish: parallel, morph between two edges, along a curve, flowlines, slices. You build a table of patterns, pick the faces, then say how the tool leans.',
    useFor: ['Blades, moulds, ducts: any face where you want to choose the way the lines run', 'Finishing between two edges with an even step (Morph)', 'Keeping a short tool on a deep shape by leaning the holder away'],
    avoid: ['Tall flat walls: Swarf Milling is one pass', 'Plain open shapes a 3 axis Scallop or Raster can do without moving the table'],
    chaining: 'Two different picks. The row in the Pattern table takes the curves, surfaces or plane that shape the passes. Machining geometries takes the faces that get cut.',
  }),
  mx('mx-flow', 'Flow', 'Flowline 5 axes', 'mx-surfaces', {
    summary: 'Passes that follow the natural flow lines of a surface, with the tool square to it or leaned by a lead and a side angle.',
    useFor: ['One clean surface, or a few in a row that share the same flow', 'Blade faces and rolled shapes, for a very even finish'],
    avoid: ['A patchwork of trimmed faces: the lines run a different way on each one. Unified or Multisurface', 'Solids with holes in the face'],
    chaining: 'Pick the surfaces, then check the flow window: the side the tool is on, along or across, the start corner.',
  }),
  mx('mx-multisurface', 'Multisurface', 'Multisurface 5 axes', 'mx-surfaces', {
    summary: 'The passes are drawn on something simple, a cylinder, a sphere, a box or one clean surface, and then dropped onto the real faces.',
    useFor: ['A messy group of faces that should look like one', 'Round or domed parts with details on them'],
    avoid: ['Deep pockets: the projection drops straight down into them', 'New work where Unified does the same with more checking'],
    chaining: 'Pattern first: the simple shape. Then Compensation surfaces on Collision Control: the real faces.',
  }),
  mx('mx-mesh', 'Triangular Mesh', 'Maillage triangulé', 'mx-surfaces', {
    summary: 'Roughs and finishes from a mesh, a scan or a solid, with eleven patterns in one window. Mostly 3 axis, and it can lean to keep the holder clear.',
    useFor: ['STL files and scans that have no real surfaces', 'Deep 3D shapes where the tool must lean out of the way', 'Pencil and Constant Z on imported models that break other toolpaths'],
    avoid: ['Clean solids that a 3 axis High Speed toolpath cuts fine: it is quicker to set up'],
    chaining: 'Machining geometries: the mesh or the solid. Pick the Pattern first, because the rest of the page changes with it.',
  }),
  mx('mx-auto32', '3+2 Automatic Roughing', 'Ébauche automatique 3+2', 'mx-rough', {
    summary: 'Gives you the tilted roughing setups for free: Mastercam looks for the angles that reach the most metal and roughs from each one with the table locked.',
    useFor: ['Block to near-net on a part with work on many sides', 'Housings and brackets: short tools, few operations'],
    avoid: ['Parts you can rough from the top and the bottom: two OptiRough operations are easier to follow', 'A fixture that is not in the model: the table will tilt it into the spindle'],
    chaining: 'Machining Geometry: the whole solid with its wall and floor stock. Avoidance Geometry: vice and clamps. Set the Stock page, it works from the block.',
  }),
  mx('mx-pocketing', 'Pocketing', 'Poche 5 axes', 'mx-rough', {
    summary: 'Roughs and finishes a pocket whose floor or walls are not flat. The levels follow the floor or the ceiling, so the last one leaves an even skin.',
    useFor: ['Pockets in curved aerospace skins and ribs', 'Undercut walls the tool can only reach by leaning'],
    avoid: ['Flat-floor pockets: Dynamic Mill or Pocket, no 5 axis needed'],
    chaining: 'Floor and wall geometries, and a ceiling if there is one. Use one operation for each job: Roughing, then Floor finishing, then Wall finishing.',
  }),
  mx('mx-rotary', 'Rotary', 'Rotatif 4 axes', 'mx-rotary', {
    summary: 'Turns the part under the tool: rings round it, or lines along it. The classic 4 axis finish for shafts and cams.',
    useFor: ['Cams, rolls and shaped shafts on a 4th axis', 'Finishing after Rotary Advanced'],
    avoid: ['Undercuts and deep slots between ribs: the tool only points at the axis'],
    chaining: 'Pick the faces, then set the rotary axis and its centre point on Tool Axis Control. The axis has to match the one on your machine.',
  }),
  mx('mx-rotary-advanced', 'Rotary Advanced', 'Rotatif avancé', 'mx-rotary', {
    summary: 'Roughs a round part in layers while it turns, then finishes it. Made for screws, tool bodies and crankshafts from bar.',
    useFor: ['Screws and worms from round bar', 'Shafts with bosses and pockets all round'],
    avoid: ['A prismatic part with four flat sides: four tilted 2D setups are quicker and more accurate'],
    chaining: 'Pick the part, the rotation axis and the base point. Limit it along the axis with a start and an end, away from the chuck jaws.',
  }),
  mx('mx-port-expert', 'Port Expert', 'Port Expert', 'mx-special', {
    summary: 'Machines a tube from both ends with a lollipop tool and joins the two halves in the middle. It leans just enough to keep the shank off the wall.',
    useFor: ['Cylinder head ports, manifolds, curved ducts', 'Any tube you cannot see through'],
    avoid: ['Straight bores: Circle Mill or a drill', 'A bend tighter than the neck of your lollipop'],
    chaining: 'Machining geometries: the inside faces of the tube. Automatic spine finds the centre line. If it fails, draw one and pick it.',
  }),
  mx('mx-port', 'Port', 'Port (classique)', 'mx-special', {
    summary: 'The older port toolpath: passes round the tube with the tool leaning through a point or a chain at its mouth.',
    useFor: ['Short, open ports from one side', 'Programs that already use it'],
    avoid: ['Ports that need both ends: Port Expert joins the halves for you'],
    chaining: 'Pick the tube faces. For the tool axis use From point or Chain at the mouth, so the shank always passes through the opening.',
  }),
  mx('mx-blade', 'Blade Expert', 'Blade Expert', 'mx-special', {
    summary: 'Everything for a bladed wheel in one window: rough between the blades, finish the blades, the hub and the fillets. Model one section and it copies round the wheel.',
    useFor: ['Impellers, blisks and turbine wheels, with or without splitters'],
    avoid: ['One single blade: Unified with Morph gives you more control', 'A machine without enough tilt for the channel: check that first'],
    chaining: 'Part Definition: blades, splitters and fillets in one group, the hub in the other, the shroud if there is one, then the number of segments.',
  }),
  mx('mx-convert', 'Convert to 5 axis', 'Conversion en 5 axes', 'mx-special', {
    summary: 'Takes a 3 axis toolpath you already trust and leans the tool, usually to use a shorter one or to get the holder off a wall.',
    useFor: ['A deep cavity where the 3 axis finish needs a tool that sticks out too far', 'Reusing a proven Waterline or Scallop'],
    avoid: ['Starting from nothing: Unified in one step is cleaner'],
    chaining: 'No geometry for the passes: pick the source operation on the input page. Pick faces only for the lean and for the collision checks.',
  }),
];
