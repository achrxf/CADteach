// Live Mastercam windows by op id (see js/views/livewin.js).
// Contour and the shared pages (Tool, Holder, Linking, Home, Arc Filter, Planes, Coolant, Canned Text,
// Misc Values, Axis Combination, Rotary Axis) are hand-built in contour.js; the other 2D Mill windows are
// generated from the captures by scripts/live/build_specs.py (gen-ops.js + gen-pages.js).
import { contour } from './contour.js';
import { GEN_PAGES } from './gen-pages.js';
import { GEN_OPS } from './gen-ops.js';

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
  return {
    title: g.title || `2D Toolpaths - ${g.name}`, img: contour.img, qv: g.qv || contour.qv, tool: g.toolDim || contour.tool,
    start: pages[g.start] ? g.start : g.tree.find((r) => pages[r.k])?.k, open: g.open, tree: g.tree.filter((r) => pages[r.k]),
    state, optionText, guide: contour.guide, pages,
  };
}

export const LIVE = { contour, ...Object.fromEntries(Object.entries(GEN_OPS).map(([id, g]) => [id, generated(g)])) };
