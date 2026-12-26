// Sanity checks for the content: unique ids, links that resolve, visuals that exist.
// Run: node scripts/check-data.mjs
import { operations, opById, whatsNew, fieldsMissing } from '../js/data/index.js';
import { symptoms } from '../js/data/reference.js';
import { hasViz } from '../js/viz/param-viz.js';
import { backplots } from '../js/data/backplots.js';

let errors = 0;
const err = (m) => { console.error('✗ ' + m); errors++; };
for (const k of fieldsMissing) err(`fields.js: no page ${k}`);
const ids = new Set();
let params = 0;
for (const op of operations) {
  if (op.preview && !backplots[op.preview]) err(`${op.id}: preview '${op.preview}' has no tool in js/data/backplots.js`);
  for (const sub of op.sub || []) if (sub.preview && !backplots[sub.preview]) err(`${sub.id}: preview '${sub.preview}' has no tool in js/data/backplots.js`);
  if (ids.has(op.id)) err(`duplicate op id ${op.id}`);
  ids.add(op.id);
  for (const k of ['name', 'fr', 'group', 'summary', 'useFor', 'avoid', 'chaining', 'preview']) if (!op[k]) err(`${op.id}: missing ${k}`);
  const pids = new Set();
  for (const pg of op.pages) {
    if (pids.has(pg.id)) err(`${op.id}: duplicate page ${pg.id}`);
    pids.add(pg.id);
    if (pg.viz && !hasViz(pg.viz)) err(`${op.id}/${pg.id}: unknown viz ${pg.viz}`);
    const prm = new Set();
    for (const p of pg.params) {
      params++;
      if (prm.has(p.id)) err(`${op.id}/${pg.id}: duplicate param ${p.id}`);
      prm.add(p.id);
      if (!p.name || !p.what) err(`${op.id}/${pg.id}/${p.id}: missing name/what`);
      if (!p.fr) err(`${op.id}/${pg.id}/${p.id}: missing French name`);
      if (p.viz && !hasViz(p.viz)) err(`${op.id}/${pg.id}/${p.id}: unknown viz ${p.viz}`);
    }
  }
}
const resolve = (o, pg, pa) => {
  const op = opById[o];
  if (!op) return false;
  if (!pg) return true;
  const page = op.pages.find((x) => x.id === pg);
  if (!page) return false;
  return !pa || page.params.some((x) => x.id === pa);
};
for (const s of symptoms) for (const c of s.causes) for (const l of c.links) if (!resolve(...l)) err(`symptom ${s.id}: bad link ${l.join('/')}`);
for (const i of whatsNew['2025'].items) if (i.op && !resolve(i.op, i.page)) err(`whatsNew: bad link ${i.op}/${i.page}`);
// Practice parts and CAD pages
import { parts } from '../js/data/practice.js';
import { cadTabs, cadTabById, drawWalkthrough } from '../js/data/cad.js';
import { existsSync } from 'node:fs';
const img = (p) => existsSync(new URL('../' + p, import.meta.url));
for (const p of parts) {
  for (const o of p.ops) if (!opById[o]) err(`practice ${p.id}: unknown op ${o}`);
  for (const s of p.plan) if (!resolve(s.op, s.page)) err(`practice ${p.id}: bad plan link ${s.op}/${s.page}`);
  for (const f of p.features) if (!opById[f.op]) err(`practice ${p.id}/${f.id}: unknown op ${f.op}`);
  if (!img(`parts/${p.id}.dxf`)) err(`practice ${p.id}: parts/${p.id}.dxf missing (run node scripts/build-parts.mjs)`);
}
{
  // the light index the home page, library and menus read must match the full data
  const { execFileSync } = await import('node:child_process');
  try { execFileSync(process.execPath, [new URL('./build-lite.mjs', import.meta.url).pathname, '--check'], { stdio: 'pipe' }); }
  catch (e) { err(String(e.stderr).trim() || 'build-lite.mjs failed'); }
}
let cadCmds = 0;
for (const t of cadTabs) {
  if (t.ribbon && !img(`img/mc2025/cad/${t.ribbon}.webp`)) err(`cad ${t.id}: missing ribbon image`);
  const ids = new Set();
  for (const g of t.groups) for (const c of g.cmds) {
    cadCmds++;
    if (ids.has(c.id)) err(`cad ${t.id}: duplicate ${c.id}`); ids.add(c.id);
    if (!c.name || !c.what) err(`cad ${t.id}/${c.id}: missing name/what`);
    if (c.viz && !hasViz(c.viz)) err(`cad ${t.id}/${c.id}: unknown viz ${c.viz}`);
    if (c.shot && !img(`img/mc2025/cad/${c.shot}.webp`)) err(`cad ${t.id}/${c.id}: missing shot ${c.shot}`);
  }
}
for (const s of drawWalkthrough.steps) if (!cadTabById[s.tab]?.groups.some((g) => g.cmds.some((c) => c.id === s.cmd))) err(`walkthrough: bad link ${s.tab}/${s.cmd}`);
// version changes must point at things that exist
const { changes, versionIds } = await import('../js/data/versions.js');
const cadIds = new Set(cadTabs.flatMap((t) => t.groups.flatMap((g) => g.cmds.map((c) => c.id))));
for (const c of changes) {
  const tag = `version ${c.v} "${c.text.slice(0, 40)}"`;
  if (!versionIds.includes(c.v)) err(`${tag}: unknown version`);
  if (!['added', 'changed', 'removed', 'info'].includes(c.type)) err(`${tag}: bad type`);
  if (c.type === 'changed' && !c.before) err(`${tag}: changed needs before`);
  if (c.cad) { if (!cadIds.has(c.cad)) err(`${tag}: unknown CAD ${c.cad}`); continue; }
  if (!c.op) continue;
  const ops = c.op === '*' ? operations.map((o) => o.id) : [].concat(c.op);
  let hit = 0;
  for (const id of ops) {
    const o = opById[id]; if (!o) { err(`${tag}: unknown op ${id}`); continue; }
    if (!c.page) { hit++; continue; }
    const pg = o.pages.find((x) => x.id === c.page); if (!pg) { if (c.op !== '*') err(`${tag}: ${id} has no page ${c.page}`); continue; }
    if (c.param && !pg.params.some((x) => x.id === c.param)) { if (c.op !== '*') err(`${tag}: ${id}/${c.page} has no param ${c.param}`); continue; }
    hit++;
  }
  if (!hit) err(`${tag}: matches nothing`);
}
// the Mastercam 2022 windows: every page has a picture and every control a text
{
  const { WIN22 } = await import('../js/data/win22.js'); const { FIELDS22 } = await import('../js/data/fields22.js');
  const { FIELDS: DF } = await import('../js/data/dialog-fields.js'); const { MX_FIELDS: MF } = await import('../js/data/mx/fields-c.js');
  const has = (f) => DF[f] || MF[f] || FIELDS22[f]; const seen = new Set(); let units = 0;
  const common = (await import('../js/data/shots22/common.js')).default;
  for (const [id, w] of Object.entries(WIN22)) {
    if (!opById[id]) err(`win22: unknown toolpath ${id}`);
    if (!img(`img/mc2022/bar-${w.bar}.webp`)) err(`win22 ${id}: no toolbar ${w.bar}`);
    const data = { ...common, ...(await import(`../js/data/shots22/${id}.js`)).default };
    for (const [l, k, , views] of w.tree) if (views.length && (data[k]?.length || 0) < views.length) err(`win22 ${id}/${l}: run build_shots.py 22`);
    for (const [k, vs] of Object.entries(data)) for (const v of vs) {
      if (seen.has(v.img)) continue; seen.add(v.img); units += v.s.length;
      if (!img(v.img)) err(`win22 ${k}: missing ${v.img}`);
      if (!v.s.some((e) => e.f)) err(`win22 ${k}: no controls`);
      for (const e of v.s) if (e.f && !has(e.f)) err(`win22 ${k}: unknown field ${e.f}`);
    }
  }
  console.log(`${seen.size} Mastercam 2022 pages, ${units} controls`);
}
console.log(`${changes.length} version changes 2018–2026`);
console.log(`${parts.length} practice parts, ${cadCmds} CAD functions`);
console.log(`${operations.length} operations, ${params} parameters, ${symptoms.length} symptoms`);

// All things tools
{
  const { toolTypes, FIELDS } = await import('../js/data/tooling.js');
  const DRAWS = ['flat', 'bull', 'ball', 'oval', 'lens', 'chamfer', 'csink', 'engrave', 'spot', 'drill', 'center', 'tap', 'reamer', 'cbore', 'face', 'disc', 'dovetail', 'lollipop', 'taper', 'thread', 'radius', 'bore'];
  const tids = new Set();
  for (const t of toolTypes) {
    if (tids.has(t.id)) err(`tooling: duplicate ${t.id}`); tids.add(t.id);
    for (const k of ['name', 'mc', 'fr', 'what', 'kind', 'st', 'draw']) if (!t[k]) err(`tooling ${t.id}: missing ${k}`);
    if (!DRAWS.includes(t.draw)) err(`tooling ${t.id}: unknown drawing ${t.draw}`);
    for (const o of t.ops) if (!opById[o]) err(`tooling ${t.id}: unknown op ${o}`);
    for (const k of t.fields) { if (!FIELDS[k]) err(`tooling ${t.id}: unknown field ${k}`); if (t.def[k] == null) err(`tooling ${t.id}: no default for ${k}`); }
    for (const [lab, v] of t.presets) for (const k of t.fields) if (v[k] == null && !['Ls', 'Dsh'].includes(k)) err(`tooling ${t.id}: preset ${lab} has no ${k}`);
  }
  console.log(`${toolTypes.length} tool types`);
}
// Mastercam dialogs: every hotspot has text, every page in a dialog tree has a capture, images exist
{
  const { DIALOGS, VARIANTS } = await import('../js/data/dialogs.js');
  const { SPOTS } = await import('../js/data/dialog-spots.js');
  const { FIELDS: DF } = await import('../js/data/dialog-fields.js');
  const { EACH } = await import('../js/data/dialog-each.js');
  const ids = new Set();
  for (const d of DIALOGS) {
    if (ids.has(d.id)) err(`dialogs: duplicate ${d.id}`); ids.add(d.id);
    if (d.op && !opById[d.op]) err(`dialog ${d.id}: unknown op ${d.op}`);
    if (d.shots) continue; // checked with the captures below
    const labs = new Set();
    for (const [l, pk] of d.tree) {
      const sl = l.toLowerCase().replace(/[^a-z0-9]+/g, '-');
      if (labs.has(sl)) err(`dialog ${d.id}: two pages named ${l}`); labs.add(sl);
      if (!pk) continue;
      const keys = VARIANTS[pk] ? VARIANTS[pk].options.map(([, v]) => (v ? `${pk}@${v}` : pk)) : [pk];
      if (!keys.some((k) => SPOTS[k])) err(`dialog ${d.id}: page ${l} (${pk}) has no capture`);
    }
  }
  let n = 0;
  for (const [k, p] of Object.entries(SPOTS)) {
    if (!existsSync(new URL('../' + p.img, import.meta.url))) err(`dialog spots ${k}: missing image ${p.img}`);
    for (const [fid, , , , , li] of p.s) { n++; if (!DF[fid]) err(`dialog spots ${k}: unknown field ${fid}`); else if (li != null && !DF[fid].l[li]) err(`dialog spots ${k}: ${fid} has no label ${li}`); }
  }
  for (const [id, f] of Object.entries(DF)) if (!f.w) err(`dialog field ${id}: no explanation`);
  for (const [id, m] of Object.entries(EACH)) for (const l of Object.keys(m)) if (!DF[id]?.l.some((x) => x === l || x.replace(/[:;]$/, '') === l)) err(`dialog-each ${id}: label ${l} is not a label of that field`);
  console.log(`${DIALOGS.length} dialogs, ${Object.keys(SPOTS).length} pages, ${n} hotspots, ${Object.keys(DF).length} field texts`);
}
if (errors) { console.error(`${errors} problem(s)`); process.exit(1); } else console.log('✓ content checks passed');
