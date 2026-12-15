// Live Mastercam windows by op id (see js/views/livewin.js).
// Contour and the shared pages (Tool, Holder, Linking, Home, Arc Filter, Planes, Coolant, Canned Text,
// Misc Values, Axis Combination, Rotary Axis) are hand-built in contour.js; the other 2D Mill windows are
// generated from the captures by scripts/live/build_specs.py (gen-ops.js + gen-pages.js).
import { contour } from './contour.js';
import { GEN_PAGES } from './gen-pages.js';
import { GEN_OPS } from './gen-ops.js';

// 3D High Speed: which guide card a field of the window opens ('guide page|field' or 'field:label index'), where
// matching by name would pick the wrong one (Type, Lead In and Fitting are on several cards)
const GUIDE3D = {
  'm3-tipcomp': 'tip-comp',
  'm3-retract-type': 'retract-type', 'linking|m3-fitting': 'fitting', 'first-last|m3-fitting': 'first-last-fitting',
  'm3-transition': 'transition', 'linking|m3-leads': 'leads',
  'm3-firstlast:10': 'first-last-feeds', 'm3-firstlast:11': 'first-last-feeds', 'm3-firstlast:12': 'first-last-feeds', 'm3-firstlast:13': 'first-last-feeds',
  'm3-entry': 'method', 'm3-entry:6': 'z-motion', 'm3-entry:7': 'z-motion', 'm3-entry:8': 'z-motion', 'm3-entry:9': 'z-motion', 'm3-entry:10': 'z-motion',
  'm3-entry-feeds': 'entry-feeds', 'm3-project': 'projection', 'm3-project:0': 'order-depth', 'm3-project:1': 'order-depth', 'm3-project:2': 'order-depth',
  'cut|m3-cutorder': 'cut-order', 'm3-xystep': 'xy-stepover', 'm3-critical': 'critical-depths', 'm3-corner': 'corner-rounding',
  'm3-addcuts': 'stepdown', 'm3-hybrid-step': 'step', 'm3-hybrid-3d': '3d-passes', 'm3-hybrid-smooth': 'smoothing-flat',
  'm3-trimmed': 'offset-strategy', 'm3-skip': 'skip-pockets', 'm3-strategy': 'strategy', 'm3-contain': 'contain', 'm3-compensate': 'compensate',
  'm3-boundary': 'boundary', 'm3-curves': 'curves-points', 'm3-angles': 'angles', 'm3-contact': 'contact', 'm3-zdepth': 'z-limits',
  'm3-tol': 'total-tol', 'm3-linearc': 'line-arc', 'm3-smooth': 'smoothing', 'm3-fillet': 'fillet', 'm3-max-engage': 'max-engagement',
  'm3-resolution': 'resolution', 'm3-rough-tool': 'overlap', 'm3-rough-tool:0': 'rest', 'm3-rest': 'rest', 'm3-cadfile': 'rest',
  'm3-keepdown': 'keep-down', 'm3-microlift': 'micro-lift', 'm3-arcfit': 'arc-fit', 'm3-retract': 'clearance',
  'm3-blend': 'blend', 'm3-passes': 'passes', 'm3-centre': 'centre', 'm3-pencil': 'reference-tool', 'm3-angle': 'angle',
  'm3-optimize-ud': 'optimize', 'm3-stepdown-dyn': 'stepdown',
  'm3-cutting': ['cutting-method', 'direction'], 'm3-directions': 'direction', 'm3-downup': 'down-up', 'm3-project:12': 'order-depth',
};

const page = (p) => (p.shot ? p : { ...p, items: p.items.map(([t, o]) => Object.assign([...t], { o })) });

function generated(g) {
  const pages = {}, state = { ...contour.state };
  for (const r of g.tree) {
    const gp = GEN_PAGES[r.k];
    if (gp) { pages[r.k] = page(gp); Object.assign(state, gp.state); } else if (contour.pages[r.k]) pages[r.k] = contour.pages[r.k];
  }
  // a drop-down that switches the page: its option texts name the variant in the card
  const optionText = {};
  for (const p of Object.values(pages)) for (const it of p.items || []) if (p.variant && it[0] === 'co' && it.o?.id === p.variant && it.o.opts) for (const [t, v] of it.o.opts) optionText[v] = t;
  // the tree as Mastercam draws it: "Axis Control" is a group with no page of its own, and blank rows
  // follow Holder and close the Linking group (before Arc Filter / Tolerance)
  const tree = [];
  for (const r0 of g.tree) {
    const r = r0.l === 'Axis Control' ? { ...r0, k: 'axis' } : r0.parent && g.tree.find((x) => x.k === r0.parent && x.l === 'Axis Control') ? { ...r0, parent: 'axis' } : r0;
    if (r.k !== 'axis' && !pages[r.k]) continue;
    if (r.k === 'common/arc-filter') tree.push({ l: '', d: 0 });
    tree.push(r);
    if (r.k === 'common/holder') tree.push({ l: '', d: 0 });
  }
  return {
    title: g.title || `2D Toolpaths - ${g.name}`, img: contour.img, qv: g.qv || contour.qv, tool: g.toolDim || contour.tool,
    start: pages[g.start] ? g.start : g.tree.find((r) => pages[r.k])?.k, open: (g.open || []).map((k) => (k === 'common/rotary-axis' ? 'axis' : k)), tree,
    state, optionText, guide: g.raw && /^(hst3d|optirough|arearough|waterline|scallop|horizontal|raster|pencil|spiral|radial|hybrid|project|eqscallop|blend3d)\//.test(g.raw) ? { ...contour.guide, ...GUIDE3D } : contour.guide, pages,
  };
}

export const LIVE = { contour, ...Object.fromEntries(Object.entries(GEN_OPS).map(([id, g]) => [id, generated(g)])) };
