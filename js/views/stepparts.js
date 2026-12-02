// Practice jobs from a 3D model: the suggested program built from the features found on the solid
// (used by the practice job page), and the redirect from the old #/myparts addresses.
import { html } from '../util.js';

const fmt = (n) => (+(+n).toFixed(2)).toString();
const STD = [3, 4, 5, 6, 8, 10, 12, 16, 20];
const fit = (max) => [...STD].reverse().find((d) => d <= max) || 2;

// The program, in the order you would run it, built from the features found.
export function plan(part) {
  const F = part.features.map((f, i) => ({ ...f, i }));
  const of = (...k) => F.filter((f) => k.includes(f.kind));
  const [X, Y] = part.size;
  const steps = [];
  const add = (op, tool, what, feats, note = '') => feats.length && steps.push({ op, tool, what, feats: feats.map((f) => f.i), note });

  add('facing', `Ø${Math.max(X, Y) > 130 ? 63 : 50} face mill`, 'Face the top flat, 1 mm stock', of('top'));

  const rough = of('step', 'pocket', 'slot');
  if (rough.length) {
    const rmin = Math.min(...rough.map((f) => (f.rmin && f.rmin <= 25 ? f.rmin : 99)));
    const narrow = Math.min(...rough.filter((f) => f.width).map((f) => f.width), 99);
    const big = fit(Math.min(16, Math.max(X, Y) / 8));
    const finish = rmin < 99 ? fit(Math.min(2 * rmin * 0.8, 12)) : big;
    add('dynamic-mill', `Ø${big} end mill`, 'Rough the pockets and steps, 0.3 mm on walls and floors', rough.filter((f) => f.kind !== 'slot' || (f.width || 99) > big));
    const sl = of('slot');
    if (sl.length) add('slot-mill', `Ø${fit(Math.min(narrow, 10))} end mill`, `Slots ${fmt(narrow)} wide: Slot Mill (or Contour for a slot as wide as the tool)`, sl);
    add('contour', `Ø${finish} end mill`, rmin < 99 ? `Finish the walls. Smallest inside corner R${fmt(rmin)}: the tool radius must be smaller` : 'Finish the walls and floors', rough);
  }
  const out = of('outside');
  if (out.length) add(part.size[2] > 25 ? 'dynamic-contour' : 'contour', 'Ø12 end mill', `Outside profile, ${fmt(out[0].depth)} deep: leave a tab or a skin if it is a through profile`, out);
  for (const f of of('dish', 'dome')) add('revolved', `Ø${fit(Math.min(10, (parseFloat(f.name.match(/SR([\d.]+)/)?.[1]) || 10) * 0.6))} ball mill`, f.name + ': rough with Dynamic Mill in Z steps first, then Revolved (or a 3D finishing toolpath)', [f]);
  add('lofted', 'Ø6 ball mill', '3D faces: a 3D toolpath on the solid in production. Wireframe toolpaths only if you draw the sections', of('freeform'));
  add('swept-2d', 'Ø6 ball mill or corner-rounding tool', 'Rounded edges: corner-rounding tool along a Contour, or Swept 2D with a ball', of('round'));

  const holes = of('hole');
  if (holes.length) {
    const dr = (h) => h.drill || h.dia;
    const small = holes.filter((h) => dr(h) < 16);
    add('drill', 'Ø10 90° spot drill', `Spot every hole (${holes.reduce((a, h) => a + (h.count || 1), 0)} holes)`, holes);
    const sizes = [...new Set(small.map(dr))].sort((a, b) => a - b);
    for (const d of sizes) {
      const hs = small.filter((h) => dr(h) === d);
      add('drill', `Ø${fmt(d)} drill`, `Drill Ø${fmt(d)}: ${hs.map((h) => h.name).join('; ')}`, hs, hs.map((h) => h.note).filter(Boolean)[0] || '');
    }
    for (const h of holes.filter((x) => dr(x) >= 16)) {
      const D = dr(h);
      add(D < 40 ? 'helix-bore' : 'circle-mill', `Ø${fit(Math.min(D * 0.6, 16))} end mill`, `Bore Ø${fmt(D)} to size (${h.name})`, [h]);
    }
    for (const h of holes.filter((x) => /Counterbored/.test(x.name))) {
      add(h.dia > 60 ? 'dynamic-mill' : 'circle-mill', `Ø${fit(Math.min(h.dia * 0.6, 16))} end mill`, `Counterbore Ø${fmt(h.dia)} (${h.name})`, [h]);
    }
  }
  add('model-chamfer', 'Ø6 90° chamfer mill', 'Break the edges: pick the chamfer faces on the solid', of('chamfer'));
  add('contour', 'Ø3 30° engraving tool', 'Engraving: Engrave, or a Contour (Off comp) on the letters', of('engrave'));
  return steps;
}

// Old addresses (#/myparts/partN, #/myparts/partN/plan) now open the practice job page.
export function render(r) {
  const n = +String(r.parts[1] || 'part1').replace('part', '') || 1;
  return { title: 'Practice parts', html: html`<p class="empty">Opening practice part ${n}…</p>`, mount() { location.replace(`#/practice/model-${n}`); } };
}
