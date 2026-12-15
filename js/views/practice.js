// Practice parts: a list, then one page per part with the 3D setup, the drawing,
// downloads, the job brief and a suggested plan.
import { stepParts } from '../data/step-parts.js';
import { plan as stepPlan } from './stepparts.js';
import { models3d, opsInText } from '../data/practice3d.js';
import { stepTops } from '../data/step-tops.js';
import { partContext } from '../data/part-context.js';
import { cutData } from '../data/cutting.js';
import { html, raw, store, toast } from '../util.js';
import { nm } from '../i18n.js';
import { opById, groups, operations, productOf } from '../data/index.js';
const opsOrder = operations.map((o) => o.id);
import { parts, partById, machines, levels } from '../data/practice.js';
import { svgPaths, geoBox } from '../practice-geom.js';
import { chips as burst } from './quiz.js';

const fmt = (n) => String(+n.toFixed(2));
const shownFeats = (p) => p.features.filter((f) => !f.hidden);
const groupOf = (opId) => opById[opId]?.group;

// Top-view drawing: geometry clipped to the stock, feature letters, overall size and
// ordinate dimensions (every feature position from the work zero, like a shop print).
let clipN = 0;
export function drawing(part, { small = false } = {}) {
  const outside = part.features.find((f) => f.kind === 'outside');
  const bb = geoBox(part.base), ob = outside ? geoBox(outside.geo) : bb;
  const bw = bb[2] - bb[0], bh = bb[3] - bb[1];
  const pw = +(ob[2] - ob[0]).toFixed(1), ph = +(ob[3] - ob[1]).toFixed(1);
  const u = Math.max(bw, bh) / 120; // drawing unit: keeps text and bubbles the same size on any part
  const m = small ? 6 : 30 * u, ml = small ? 6 : 40 * u;
  const vb = [bb[0] - ml, -bb[3] - ml, bw + ml + m, bh + ml + m];
  const paths = svgPaths(part);
  const id = 'dwclip' + ++clipN;
  // ordinate values: centres of round features and slots, and edges of rectangular ones
  const xs = new Set([0, +ob[0].toFixed(2), +ob[2].toFixed(2)]), ys = new Set([0, +ob[1].toFixed(2), +ob[3].toFixed(2)]);
  for (const f of part.features) {
    const g = f.geo; if (!g || f.kind === 'note') continue;
    const add = (x, y) => { if (x >= bb[0] - 0.01 && x <= bb[2] + 0.01) xs.add(+x.toFixed(2)); if (y >= bb[1] - 0.01 && y <= bb[3] + 0.01) ys.add(+y.toFixed(2)); };
    if (g.circles) g.circles.at.forEach(([x, y]) => add(x, y));
    else if (g.circle || g.obround) add((g.circle || g.obround)[0], (g.circle || g.obround)[1]);
    else if (g.band) g.band.forEach((v) => (g.axis === 'y' ? add(1e9, v) : add(v, 1e9)));
    else if (g.rrect && !g.rrect[5]) { const [cx, cy, w, h] = g.rrect; add(cx - w / 2, cy - h / 2); add(cx + w / 2, cy + h / 2); }
  }
  const fs = 3.6 * u;
  const ordX = [...xs].sort((a, b) => a - b), ordY = [...ys].sort((a, b) => a - b);
  // skip labels that would overlap the previous one
  const spaced = (vals) => { const out = []; let last = -Infinity; for (const v of vals) { if (v - last >= fs * 1.25) { out.push(v); last = v; } } return out; };
  const ordinates = small ? '' : `<g class="dw-ord" style="font-size:${fmt(fs)}px">
      ${spaced(ordX).map((x) => `<path d="M${x} ${-bb[3] - 2 * u}V${-bb[3] - 9 * u}"/><text x="${x}" y="${-bb[3] - 10.5 * u}" transform="rotate(-90 ${x} ${-bb[3] - 10.5 * u})">${fmt(x)}</text>`).join('')}
      ${spaced(ordY).map((y) => `<path d="M${bb[0] - 2 * u} ${-y}H${bb[0] - 9 * u}"/><text x="${bb[0] - 10.5 * u}" y="${-y + fs * 0.35}">${fmt(y)}</text>`).join('')}
    </g>`;
  // bubbles, nudged apart when they would overlap
  const placed = [];
  const R = 4.6 * u;
  const bubble = (f) => {
    const g = f.geo; if (!g || small) return '';
    let x, y;
    if (g.band) {
      const lo = g.axis === 'y' ? bb[1] : bb[0], hi = g.axis === 'y' ? bb[3] : bb[2];
      const mid = (Math.max(g.band[0], lo) + Math.min(g.band[1], hi)) / 2;
      [x, y] = g.axis === 'y' ? [bb[2] - 12 * u, mid] : [mid, bb[1] + 12 * u];
    } else if (g.circles) { const [px, py] = g.circles.at[g.circles.at.length - 1]; [x, y] = [px + 4 * u, py + 4 * u]; }
    else if (g.obround) [x, y] = [g.obround[0], g.obround[1]];
    else if (g.circle) { const k = f.kind === 'island' ? -0.72 : 0.72; [x, y] = [g.circle[0] + (g.circle[2] / 2) * k, g.circle[1] + (g.circle[2] / 2) * 0.72]; }
    else { const b = geoBox(g); const cb = [Math.max(b[0], bb[0]), Math.max(b[1], bb[1]), Math.min(b[2], bb[2]), Math.min(b[3], bb[3])]; [x, y] = f.kind === 'outside' ? [(cb[0] + cb[2]) / 2, cb[3]] : [(cb[0] + cb[2]) / 2, cb[3] - 6 * u]; }
    for (let k = 0; k < 12 && placed.some(([px, py]) => Math.hypot(px - x, py - y) < 2.2 * R); k++) { x += 2.4 * R * Math.cos(k * 1.3); y += 2.4 * R * Math.sin(k * 1.3); }
    x = Math.min(Math.max(x, bb[0] + R), bb[2] - R); y = Math.min(Math.max(y, bb[1] + R), bb[3] - R);
    placed.push([x, y]);
    return `<g class="dw-tag" data-f="${f.id}"><circle cx="${fmt(x)}" cy="${fmt(-y)}" r="${fmt(R)}"/><text x="${fmt(x)}" y="${fmt(-y + R * 0.38)}" style="font-size:${fmt(R * 1.05)}px">${f.id}</text></g>`;
  };
  const dim = small ? '' : `
    <g class="dw-dim" style="font-size:${fmt(fs * 1.15)}px">
      <path d="M${ob[0]} ${-bb[1] + 3 * u}V${-bb[1] + m - 2 * u}M${ob[2]} ${-bb[1] + 3 * u}V${-bb[1] + m - 2 * u}M${ob[0]} ${-bb[1] + m - 7 * u}H${ob[2]}" />
      <text x="${(ob[0] + ob[2]) / 2}" y="${-bb[1] + m - 9 * u}">${pw}</text>
      <path d="M${bb[2] + 3 * u} ${-ob[3]}H${bb[2] + m - 2 * u}M${bb[2] + 3 * u} ${-ob[1]}H${bb[2] + m - 2 * u}M${bb[2] + m - 7 * u} ${-ob[3]}V${-ob[1]}" />
      <text x="${bb[2] + m - 9 * u}" y="${-(ob[1] + ob[3]) / 2}" transform="rotate(-90 ${bb[2] + m - 9 * u} ${-(ob[1] + ob[3]) / 2})">${ph}</text>
      <path class="dw-axis" d="M0 0h${fmt(8 * u)}M0 0v${fmt(-8 * u)}"/>
    </g>`;
  return `<svg class="drawing" viewBox="${vb.map(fmt).join(' ')}" role="img" aria-label="Top view of ${part.name}">
    <defs><clipPath id="${id}"><rect x="${bb[0]}" y="${-bb[3]}" width="${bw}" height="${bh}"/></clipPath></defs>
    <g clip-path="url(#${id})">${paths.map((p) => `<path d="${p.d}" class="${p.layer === 'BLANK' ? 'dw-blank' : 'dw-geo'}"${p.layer === 'BLANK' ? '' : ` data-f="${p.layer.split('_')[0]}"`}/>`).join('')}</g>
    ${dim}${ordinates}
    ${shownFeats(part).filter((f) => f.geo).map(bubble).join('')}
  </svg>`;
}

const chips = (ops) => html`<span class="op-chips">${[...new Set(ops)].map((o) => html`<span class="op-chip" data-group="${groupOf(o)}">${nm(opById[o])}</span>`)}</span>`;

// Jobs that come as a 3D model (STEP): same cards and job page as the other practice parts.
const modelOf = (n) => models3d.find((m) => m.id === n);
// the Speeds & feeds material for a material name (shop jobs carry theirs in part-context.js)
const MAT_RULES = [[/Al-Li|2050|2198/i, 'al-li'], [/7075|2024|2618/, 'al-7075'], [/5083|5754/, 'al-5083'], [/^Al |606[13]|6082/, 'al'], [/Brass|CuZn/i, 'brass'],
  [/POM|acetal/i, 'plastic'], [/Ti-6Al/, 'ti'], [/Inconel 718/, 'inconel'], [/P20|1\.231[12]/, 'tool-steel'], [/42CrMo4|31CrV3|Cr-?V/i, 'steel-alloy'],
  [/C45/, 'steel'], [/S355|S235/, 'steel-low'], [/30[34]|316/, 'stainless']];
export const matIdOf = (p) => partContext[p.n]?.matId || (MAT_RULES.find(([re]) => re.test(p.mat)) || [null, 'al'])[1];
const modelOps = (p) => { const m = modelOf(p.n); const ops = [...new Set(m.feats.flatMap((f) => opsInText(f[5])))]; return ops.length ? ops : [...new Set(stepPlan(p).map((s) => s.op))]; };
const modelSize = (p) => modelOf(p.n).size.replace(/ \(.*\)/, '');
const modelFile = (p) => `Practice_${p.n}_${p.name.replace(/[^A-Za-z0-9]+/g, '_')}.step`;
// top view with the feature letters, in the same style as the other drawings
function modelDrawing(p, { small = false } = {}) {
  const t = stepTops[p.id], m = modelOf(p.n);
  const [x, y, w, h] = t.vb, pad = Math.max(w, h) * (small ? 0.04 : 0.06), u = Math.max(w, h) / 120;
  const cx = x + w / 2, cy = -(y + h / 2);
  const tags = small ? '' : m.feats.map(([L, fx, fy]) => `<g class="dw-tag" data-f="${L}"><circle cx="${fmt(cx + fx)}" cy="${fmt(-(cy + fy))}" r="${fmt(3.6 * u)}"/><text x="${fmt(cx + fx)}" y="${fmt(-(cy + fy) + 1.4 * u)}" style="font-size:${fmt(3.9 * u)}px">${L}</text></g>`).join('');
  return `<svg class="drawing" viewBox="${fmt(x - pad)} ${fmt(y - pad)} ${fmt(w + 2 * pad)} ${fmt(h + 2 * pad)}" role="img" aria-label="Top view of ${p.name}">${t.c ? `<path class="dw-iso" d="${t.c}" style="stroke-width:${fmt((small ? 0.7 : 0.35) * u)}px"/>` : ''}<path class="dw-geo" d="${t.d}" style="stroke-width:${fmt((small ? 1.1 : 0.55) * u)}px"/>${tags}</svg>`;
}
const modelCard = (p) => {
  const m = modelOf(p.n), ops = modelOps(p);
  return html`<article class="part-card big" data-group="${groupOf(ops.find((o) => o !== 'facing') || ops[0])}">
    <span class="part-thumb">${raw(modelDrawing(p, { small: true }))}</span>
    <span class="part-info">
      <strong><a class="card-link" href="#/practice/model-${p.n}">${p.name}</a>${p.test ? html` <span class="tier tier-2">test</span>` : ''}</strong>
      ${p.test ? html`<span class="muted">No hints: you pick the toolpaths</span>` : chips(ops)}
      <span class="part-meta">${p.mat} · ${modelSize(p)} mm · ${m.feats.length} features${typeof opsOf(p) === 'number' ? ` · ${opsOf(p)} operations` : ''}</span>
      <span class="card-dl"><a href="parts/user/${p.id}.step" download="${modelFile(p)}">⬇ STEP</a></span>
    </span>
  </article>`;
};

// one card for the small "one toolpath" parts, whichever way they were made
const singleCard = (p) => p.n ? html`<article class="part-card" data-group="${groupOf(p.op)}">
    <span class="part-thumb">${raw(modelDrawing(p, { small: true }))}</span>
    <span class="part-info">
      <strong><a class="card-link" href="#/practice/model-${p.n}">${p.name}</a> <span class="tier tier-${p.tier || 1}">${p.tier === 2 ? 'harder' : 'first'}</span></strong>
      <span class="muted">${nm(opById[p.op])}</span>
      <span class="part-meta">${p.mat} · ${modelSize(p)} mm</span>
      <span class="card-dl"><a href="parts/user/${p.id}.step" download="${modelFile(p)}">⬇ STEP</a></span>
    </span>
  </article>` : html`<article class="part-card" data-group="${groupOf(p.ops[0])}">
    <span class="part-thumb">${raw(drawing(p, { small: true }))}</span>
    <span class="part-info">
      <strong><a class="card-link" href="#/practice/${p.id}">${p.name}</a> <span class="tier tier-${p.tier || 1}">${p.tier === 2 ? 'harder' : 'first'}</span></strong>
      <span class="muted">${nm(opById[p.ops[0]])}</span>
      <span class="part-meta">${p.material.split(',')[0]} · ${p.qty || p.brief.qty} pcs · target ${p.brief.cycle} min</span>
      <span class="card-dl"><a href="parts/${p.id}.dxf" download>⬇ DXF</a><a href="parts/${p.id}.step" download>⬇ STEP</a></span>
    </span>
  </article>`;
const singleOp = (p) => (p.n ? p.op : p.ops[0]);
// operations of a model job: its plan's steps (the counter, the list and the plan agree)
const opsOf = (p) => { const m = modelOf(p.n); return m ? curatedPlan(p, m)?.length ?? m.ops : undefined; };
const opsN = (p) => { const n = opsOf(p); return typeof n === 'number' ? n : 99; };
export const shopJobs = () => stepParts.filter((p) => p.level !== 'single');
export const singleParts = () => [...parts.filter((p) => p.level === 'single'), ...stepParts.filter((p) => p.level === 'single')];

// 2D or 3D Mill: the practice list follows the Product picked in the sidebar, and has its own switch
const prodOf = (p) => p.product || (p.level === 'single' ? productOf(opById[singleOp(p)]) : 'mill-2d');
function list() {
  const LV = ['beginner', 'intermediate', 'advanced', 'expert'];
  const prod = store.get('practiceProduct', store.get('product', 'mill-2d')) === 'mill-3d' ? 'mill-3d' : 'mill-2d';
  const lvHead = (lv, n) => html`<h3 class="part-group"><span class="level level-${lv}">${levels[lv]}</span><span class="muted" style="font:400 var(--t-sm) var(--f-body)">${n} part${n > 1 ? 's' : ''}</span></h3>`;
  const singles = singleParts(), order = (o) => opsOrder.indexOf(o);
  return {
    title: 'Practice parts',
    html: html`
      <h1 class="page-title">Practice parts</h1>
      <p class="lede">Real parts from real things: a bottle opener, a bike chainring, a turbine disc, a race car upright. Grab the STEP, program it in your own Mastercam, then peek at how we’d do it. <a href="#/practice" data-jump="jobs">Shop jobs</a> go from Beginner to Expert; <a href="#/practice" data-jump="singles">one toolpath at a time</a> gives every toolpath its own little test piece.</p>
      <div class="seg prod-seg" role="group" aria-label="Product"><button type="button" data-prod="mill-2d" aria-pressed="${prod === 'mill-2d'}">2D Mill</button><button type="button" data-prod="mill-3d" aria-pressed="${prod === 'mill-3d'}">3D Mill</button></div>
      <h2 class="section-title" id="jobs">${prod === 'mill-3d' ? '3D shop jobs' : 'Shop jobs'}</h2>
      <p class="muted">${prod === 'mill-3d'
        ? 'Cores, cavities, punches and blades: the work a 3D programmer actually gets. Each one is a solid, a material and a place it goes. Rough it, finish the walls, finish the flats, clean the corners — and pick the tools that can reach.'
        : 'Each one arrives the way jobs really do: a solid model, a material, a place it has to fit. See where it bolts in, then program it. Start on a bottle opener, finish on a titanium wing fitting. Parts tagged test come with no hints at all.'}</p>
      ${LV.map((lv) => { const ps = shopJobs().filter((p) => p.level === lv && prodOf(p) === prod).sort((a, b) => !!a.test - !!b.test || opsN(a) - opsN(b)); /* easiest first, tests last */ return ps.length ? html`${lvHead(lv, ps.length)}<div class="part-grid big">${ps.map(modelCard)}</div>` : ''; })}
      <h2 class="section-title" id="singles">One toolpath at a time</h2>
      <p class="muted">A small test piece for each ${prod === 'mill-3d' ? '3D ' : ''}toolpath: a first one to learn the settings, a harder one to see where they break.</p>
      ${groups.filter((g) => (g.product || 'mill-2d') === prod).map((g) => { const ps = singles.filter((p) => groupOf(singleOp(p)) === g.id).sort((a, b) => order(singleOp(a)) - order(singleOp(b)) || (a.tier || 1) - (b.tier || 1)); return ps.length ? html`<h3 class="part-group" data-group="${g.id}"><span class="group-chip"></span>${nm(g)}</h3>
        <div class="part-grid">${ps.map(singleCard)}</div>` : ''; })}
    `,
    mount(root) {
      const onClick = (e) => {
        const pr = e.target.closest('[data-prod]');
        if (pr) { store.set('practiceProduct', pr.dataset.prod); window.dispatchEvent(new HashChangeEvent('hashchange')); return; }
        const a = e.target.closest('[data-jump]'); if (a) { e.preventDefault(); root.querySelector('#' + a.dataset.jump)?.scrollIntoView({ behavior: 'smooth' }); }
      };
      root.addEventListener('click', onClick);
      return () => root.removeEventListener('click', onClick);
    },
  };
}

export function render(r) {
  const id = r.parts[1];
  if (!id) return list();
  if (/^model-\d+$/.test(id)) return modelPage(+id.slice(6));
  const part = partById[id];
  if (!part) return { title: 'Not found', html: html`<p class="empty">No practice part called “${id}”. <a href="#/practice">All practice parts</a></p>` };
  const mach = machines[part.machine];
  const b = part.brief;
  const log = store.get('cycles', {})[part.id];
  const feats = shownFeats(part);
  const jawNote = part.fixture.type === 'vise' ? (() => {
    const deepest = Math.min(...part.features.filter((f) => f.kind === 'outside' || f.kind === 'channel').map((f) => f.z1), 0);
    const jaw = -part.H + part.fixture.grip;
    return deepest < 0 ? `Vise jaws top at Z${fmt(jaw)}; deepest outside cut Z${fmt(deepest)} → ${fmt(deepest - jaw)} mm clearance.` : `Vise jaws top at Z${fmt(jaw)}.`;
  })() : part.fixture.type === 'clamps'
    ? `Clamp tops at Z${fmt(part.stock.z - part.H + 10)}: keep every move 5 mm clear (Avoidance region, or a Clearance plane above them). Through cuts go 0.5 mm into the spoilboard.`
    : 'Through cuts go 0.5–1 mm into the spoilboard.';
  return {
    title: `${part.name} — practice`,
    html: html`
      <div class="crumbs"><a href="#/practice">Practice parts</a> › ${levels[part.level]}</div>
      <section class="machine part-head" data-group="${groupOf(part.ops[0])}">
        <div class="machine-bar"><span class="lamp" aria-hidden="true"></span><span>Job card</span><span class="machine-bar-r">${levels[part.level]}</span></div>
        <div class="machine-body">
          <div>
            <h1>${part.name}</h1>
            <p class="summary">${b.story}</p>
            ${chips(part.ops)}
            <dl class="counters job">
              <div><dt>Quantity</dt><dd>${b.qty}</dd></div>
              <div><dt>Target cycle</dt><dd>${b.cycle} min</dd></div>
              <div><dt>Toolpaths</dt><dd>${new Set(part.ops).size}</dd></div>
            </dl>
            <div class="head-actions" style="margin-top:18px">
              <a class="btn btn-cycle" href="parts/${part.id}.dxf" download><span class="cycle-dot" aria-hidden="true"></span>Download DXF</a>
              <button class="btn ghost" type="button" data-stl>Mesh (STL)</button>
              <a class="btn ghost" href="parts/${part.id}.step" download>3D model (STEP)</a>
              <button class="btn ghost" type="button" data-svg>Drawing (SVG)</button>
              <button class="btn ghost" type="button" data-print>Print job card</button>
            </div>
          </div>
          <div class="screen">
            <div class="part-stage" id="part-stage" aria-label="3D view of the part in its workholding"><div class="stage-hint">${matchMedia('(pointer: coarse)').matches ? 'Two fingers to rotate' : 'Drag to rotate'}</div></div>
            <div class="stage-toggles" role="group" aria-label="Show in the 3D view">
              <label><input type="checkbox" data-show="fixture" checked> Workholding</label>
              <label><input type="checkbox" data-show="stock" checked> Stock</label>
              <button type="button" class="linkish" data-home>Reset view</button>
            </div>
          </div>
        </div>
      </section>

      <div class="part-layout">
        <section>
          <h2 class="section-title">Drawing</h2>
          <figure class="drawing-wrap">${raw(drawing(part))}<figcaption>Top view, mm. Point at a feature or a table row to light up both. Numbers along the top and left edges are X and Y positions from the work zero (X0 Y0 at the centre, Z0 on the finished top). Depths are in the table.</figcaption></figure>
          <div class="table-wrap"><table class="feat-table">
            <thead><tr><th></th><th>Feature</th><th>Size</th><th>Position X, Y</th><th>Depth</th><th>Toolpath</th></tr></thead>
            <tbody>${feats.map((f) => html`<tr data-f="${f.id}" tabindex="0"><td><span class="tag">${f.id === 'face' ? '—' : f.id}</span></td><td>${f.name}</td><td>${f.size || ''}</td><td class="pos">${posText(f, part)}</td><td class="pos">${depthText(f)}</td><td><a href="#/op/${f.op}" data-group="${groupOf(f.op)}" class="op-chip">${nm(opById[f.op])}</a></td></tr>`)}</tbody>
          </table></div>
        </section>
        <aside class="job-facts">
          <h2 class="section-title">The job</h2>
          <dl class="facts">
            <div><dt>Machine</dt><dd><strong>${mach.name}</strong><br><span class="muted">${mach.spec}</span></dd></div>
            <div><dt>Material</dt><dd>${part.material}</dd></div>
            <div><dt>Stock</dt><dd>${part.stock.x} × ${part.stock.y} × ${part.stock.z} mm</dd></div>
            <div><dt>Workholding</dt><dd>${part.fixture.name}<br><span class="muted">${jawNote}</span></dd></div>
            <div><dt>Tolerances</dt><dd><ul>${b.tol.map((t) => html`<li>${t}</li>`)}</ul></dd></div>
            <div><dt>Surface</dt><dd>${b.ra}</dd></div>
          </dl>
          <h3 class="facts-title">Tools in the magazine</h3>
          <ul class="tool-list">${part.tools.map(([t, d]) => html`<li><code>${t}</code> ${d}</li>`)}</ul>
        </aside>
      </div>

      <h2 class="section-title">How we’d program it</h2>
      <p class="muted">Have a go yourself first. This is one good plan; yours can be different and still right.</p>
      <details class="plan-reveal">
        <summary>Peek at our plan (${part.plan.length} steps)</summary>
        <ol class="plan">${part.plan.map((s) => html`<li data-group="${groupOf(s.op)}"><a class="op-chip" href="#/op/${s.op}/${s.page}">${nm(opById[s.op])} › ${opById[s.op].pages.find((p) => p.id === s.page)?.name || ''}</a><p>${s.do}</p></li>`)}</ol>
      </details>

      ${toolList(partTools(part), MAT_RULES.find(([re]) => re.test(part.material))?.[1] || 'al', machineMax(mach), { intro: `${mach.name}. ` })}

      <h2 class="section-title">Before you hit Post</h2>
      <ul class="checks">${part.checks.map((c) => html`<li>${c}</li>`)}</ul>

      <section class="cycle-log">
        <h2 class="section-title">Your cycle time</h2>
        <p class="muted">Put in the cycle time Mastercam or Vericut gives you for the whole program, and see if you beat ours.</p>
        <form data-log class="log-row">
          <label for="cyc">Minutes</label><input id="cyc" class="input" type="number" min="0.1" step="any" inputmode="decimal" value="${log || ''}" placeholder="e.g. ${b.cycle + 1.5}">
          <button class="btn" type="submit">Save</button>
          <output data-verdict>${log ? verdict(log, b.cycle) : ''}</output>
        </form>
      </section>
    `,
    mount(root) {
      const stage = root.querySelector('#part-stage');
      let viewer = null, cancelled = false;
      import('../viz/part3d.js').then((m) => m.mountPart(stage, part)).then((v) => { if (cancelled) v.dispose(); else viewer = v; })
        .catch(() => { stage.innerHTML = '<p class="empty">3D preview needs WebGL.</p>'; });
      // link the feature table and the drawing: hover or tap either one to light up the other
      const light = (fid, scroll) => {
        root.querySelectorAll('[data-f].hl').forEach((e) => e.classList.remove('hl'));
        if (!fid) return;
        root.querySelectorAll(`[data-f="${CSS.escape(fid)}"]`).forEach((e) => e.classList.add('hl'));
        if (scroll) root.querySelector(`tr[data-f="${CSS.escape(fid)}"]`)?.scrollIntoView({ block: 'nearest' });
      };
      const dw = root.querySelector('.drawing-wrap .drawing'), tb = root.querySelector('.feat-table');
      dw?.addEventListener('pointerover', (e) => { const f = e.target.closest('[data-f]'); if (f) light(f.dataset.f); });
      dw?.addEventListener('click', (e) => { const f = e.target.closest('[data-f]'); light(f?.dataset.f, true); });
      tb?.addEventListener('pointerover', (e) => { const r = e.target.closest('tr[data-f]'); if (r) light(r.dataset.f); });
      tb?.addEventListener('focusin', (e) => { const r = e.target.closest('tr[data-f]'); if (r) light(r.dataset.f); });
      tb?.addEventListener('click', (e) => { const r = e.target.closest('tr[data-f]'); if (r && !e.target.closest('a')) light(r.dataset.f); });
      const save = (name, text, type) => {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob([text], { type }));
        a.download = name; document.body.append(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 2000);
      };
      const onClick = (e) => {
        if (e.target.closest('[data-stl]')) { if (viewer) save(`${part.id}.stl`, viewer.stl(), 'model/stl'); else toast('The 3D model is still loading'); }
        if (e.target.closest('[data-svg]')) save(`${part.id}-drawing.svg`, drawingFile(part), 'image/svg+xml');
        if (e.target.closest('[data-home]')) viewer?.home();
        if (e.target.closest('[data-print]')) { root.querySelector('.plan-reveal')?.setAttribute('open', ''); window.print(); }
      };
      const onChange = (e) => { const s = e.target.closest('[data-show]'); if (s) viewer?.show(s.dataset.show, s.checked); };
      const form = root.querySelector('[data-log]');
      const onSubmit = (e) => {
        e.preventDefault();
        const v = +form.querySelector('input').value;
        if (!(v > 0)) return;
        const all = store.get('cycles', {}); all[part.id] = Math.round(v * 10) / 10; store.set('cycles', all);
        const out = form.querySelector('[data-verdict]');
        out.innerHTML = verdict(all[part.id], b.cycle);
        if (all[part.id] <= b.cycle && !matchMedia('(prefers-reduced-motion: reduce)').matches) { out.style.position = 'relative'; burst(out); }
      };
      root.addEventListener('click', onClick); root.addEventListener('change', onChange); form.addEventListener('submit', onSubmit);
      return () => { cancelled = true; viewer?.dispose(); root.removeEventListener('click', onClick); root.removeEventListener('change', onChange); };
    },
  };
}

// ---------------------------------------------------------------- a job from a 3D model
// ---------------------------------------------------------------------------
// Tool list: every tool in the job, what it does, and starting cutting data for the part's material.
// tools: [{ t: 'T1', str: 'Ø10 end mill', uses: [{ op, what }] }]
const n0 = (v) => Math.round(v).toLocaleString('en-US');
const f3 = (v) => String(+v.toFixed(3));
const f1 = (v) => String(+v.toFixed(1));
function toolList(tools, matId, maxRpm, { intro = '' } = {}) {
  const cards = tools.map((tl) => {
    const rows = [];
    const seen = new Set();
    for (const u of tl.uses.length ? tl.uses : [{ op: '', what: '' }]) {
      const d = cutData(tl.str, u.op, u.what, matId, maxRpm);
      if (seen.has(d.st)) { rows.find((r) => r.d.st === d.st).ops.add(u.op); continue; }
      seen.add(d.st); rows.push({ d, ops: new Set([u.op].filter(Boolean)) });
    }
    const d0 = rows[0].d, t = d0.tool;
    const spec = t.kind === 'face' ? `${d0.z} inserts` : t.kind === 'tap' ? `pitch ${f3(t.pitch || 0)}` : `${d0.z} flute${d0.z > 1 ? 's' : ''}`;
    return html`<article class="tl-card" data-kind="${t.kind}">
      <header><span class="tl-t">${tl.t}</span><div><h3>${tl.str}</h3><p class="muted">${d0.label} · ${spec}</p></div>
        ${d0.calc ? html`<a class="tl-calc" href="${d0.calc}" title="Open these numbers in the Speeds &amp; feeds calculator">Tweak ›</a>` : ''}</header>
      ${rows.map(({ d, ops }) => html`<div class="tl-use">
        <p class="tl-job">${[...ops].map((o) => opById[o] ? html`<a class="op-chip" data-group="${groupOf(o)}" href="#/op/${o}">${nm(opById[o])}</a> ` : '')}<b>${d.job}</b></p>
        <dl class="tl-data">
          <div><dt>Vc</dt><dd>${n0(d.vc)}<small>m/min</small></dd></div>
          <div class="${d.capped ? 'capped' : ''}"><dt>n</dt><dd>${n0(d.n)}<small>rpm${d.capped ? ' max' : ''}</small></dd></div>
          ${d.fr ? html`<div><dt>f</dt><dd>${f3(d.fr)}<small>mm/rev</small></dd></div>` : html`<div><dt>fz</dt><dd>${f3(d.fz)}<small>mm</small></dd></div>`}
          <div class="hl"><dt>F</dt><dd>${n0(d.F)}<small>mm/min</small></dd></div>
          ${d.ap ? html`<div><dt>ap × ae</dt><dd>${f1(d.ap)} × ${f1(d.ae)}<small>mm</small></dd></div>` : ''}
        </dl>
        ${d.note ? html`<p class="tl-note">${d.note}</p>` : ''}
      </div>`)}
    </article>`;
  });
  const m = cutData('Ø10 end mill', '', '', matId, maxRpm).mat;
  return html`<section class="tool-sheet">
    <h2 class="section-title">Tool list</h2>
    <p class="muted">${intro}Starting numbers for carbide in <b>${m.name}</b>, spindle capped at ${n0(maxRpm)} rpm. Chip thinning is already in the fz. Check them against the tool maker’s data, then tweak any milling tool in <a href="#/tools/feeds/${m.id}">Speeds &amp; feeds</a>.</p>
    <div class="tl-grid">${cards}</div>
  </section>`;
}
// The plan of a model job from its lettered features (what the drawing table says), so the plan, the tool list and the
// table agree. Each "a + b" in a feature's toolpath text is one operation, like the Operations counter. Test parts
// (no toolpaths written) keep the plan worked out from the analysed model.
const PITCH = { 2: 0.4, 2.5: 0.45, 3: 0.5, 4: 0.7, 5: 0.8, 6: 1, 8: 1.25, 10: 1.5, 12: 1.75, 14: 2, 16: 2, 20: 2.5 };
const STDD = [2, 3, 4, 5, 6, 8, 10, 12, 16, 20];
const CLEAR = { 2: 2.4, 2.5: 2.9, 3: 3.4, 4: 4.5, 5: 5.5, 6: 6.6, 8: 9, 10: 11, 12: 13.5, 16: 17.5, 20: 22 }; // clearance holes, medium fit
const fitD = (max) => [...STDD].reverse().find((d) => d <= max) || 2;
const fmtD = (x) => String(Math.round(x * 100) / 100);
const OP_RANK = { facing: 0, 'dynamic-mill': 1, 'area-mill': 1, 'peel-mill': 1, pocket: 1, 'slot-mill': 1, 'fbm-mill': 1, contour: 2, 'dynamic-contour': 2, 'blend-mill': 2, 'swept-2d': 3, 'swept-3d': 3, revolved: 3, lofted: 3, ruled: 3, coons: 3, optirough: 1, 'area-roughing': 1, 'surf-rough-pocket': 1, 'surf-rough-parallel': 1, 'surf-rough-project': 1, 'surf-rough-plunge': 1, 'multisurface-pocket': 1, 'horizontal-area': 2.4, waterline: 2.5, hybrid: 2.5, 'surf-finish-contour': 2.5, scallop: 2.6, 'equal-scallop': 2.6, raster: 2.6, spiral: 2.6, radial: 2.6, 'blend-3d': 2.6, 'surf-flowline': 2.6, 'project-3d': 2.8, pencil: 2.9, drill: 4, 'advanced-drill': 4, 'fbm-drill': 4, 'process-hole': 4, 'circle-mill': 4, 'helix-bore': 4, 'thread-mill': 4, 'chamfer-drill': 5, 'model-chamfer': 5, engrave: 6 };
const EXTRA_OPS = [[/advanced drill/i, 'advanced-drill'], [/process hole/i, 'process-hole'], [/fbm drill/i, 'fbm-drill'], [/fbm mill/i, 'fbm-mill'], [/swept 3d/i, 'swept-3d'], [/coons/i, 'coons'], [/start hole/i, 'drill']];
function curatedPlan(p, m) {
  if (p.test || !m.feats.length || m.feats.some((f) => /^Test\b/.test(f[5]))) return null;
  const [X, Y] = p.size, top = m.stock[3];
  const steps = [{ op: 'facing', tool: `Ø${Math.max(X, Y) > 130 ? 63 : 50} face mill`, what: `Face the top flat: ${top} mm of stock to take off`, rank: 0 }];
  m.feats.forEach(([L, , , , name, how], fi) => {
    const big = Math.max(0, ...[...name.matchAll(/Ø\s*([\d.]+)/g)].map((x) => +x[1]));
    const M = name.match(/\bM(\d+(?:\.\d+)?)/), cb = !/\btap|thread/i.test(how);
    const ds = [...name.matchAll(/Ø\s*([\d.]+)/g)].map((x) => +x[1]), thru = +(name.match(/Ø\s*([\d.]+)\s*(?:thru|through)/) || [])[1];
    const first = (M && cb && CLEAR[M[1]]) || thru || (ds.length ? Math.min(...ds) : 0);
    const tapDrill = M ? +M[1] - (PITCH[M[1]] || 0) : 0;
    const parts = how.split(/\s\+\s/);
    const later = (k, re) => parts.slice(k + 1).some((x) => re.test(x));
    const rank = Math.min(...parts.map((x) => OP_RANK[opOfText(x)] ?? 2)) + (/^outside/i.test(name) ? 6.5 : 0);
    parts.forEach((part, k) => {
      const head = part.split(/,|\s—\s|\(/)[0];
      const op = (/transform/i.test(part) && k && steps[steps.length - 1].op) || (/fine bore|g76/i.test(head) && 'drill') || (/^\s*2D chamfer/i.test(head) && 'contour') || opOfText(head) || opOfText(part) || opsInText(how)[0] || 'contour';
      const d = +(part.match(/Ø\s*([\d.]+)/) || [])[1] || 0;
      let tool;
      if (/transform/i.test(part) && k) tool = steps[steps.length - 1].tool;
      else if (/chamfer/i.test(head) && !/model chamfer|chamfer drill/i.test(head)) tool = 'Ø10 chamfer mill, 90°';
      else if (/counterbore|c.bore/i.test(head) && /g82|drill/i.test(head + how) && op === 'drill') tool = `Ø${fmtD(big)} counterbore`;
      else if (/fine bore|bore bar|boring bar|g76/i.test(head)) tool = `Ø${fmtD(first || big)} boring bar`;
      else if (/\bspot\b/i.test(head) && !/spot face/i.test(head)) tool = 'Ø10 90° spot drill';
      else if (/\bface\b|facing/i.test(part) && op === 'facing') tool = d && d < 25 ? `Ø${d} end mill` : d ? `Ø${d} face mill` : steps[0].tool;
      else if (/\btap\b/i.test(head) && M) tool = `M${M[1]} tap`;
      else if (op === 'drill' && /ream/i.test(head) && first) tool = `Ø${fmtD(first)} reamer`;
      else if (op === 'thread-mill') tool = M ? `M${M[1]} thread mill` : 'thread mill';
      else if (op === 'engrave') tool = /60°/.test(part) ? 'Ø6 engraver, 60°' : 'Ø6 engraver, 90°';
      else if (op === 'model-chamfer' || op === 'chamfer-drill') tool = 'Ø10 chamfer mill, 90°';
      else if (op === 'drill' || op === 'advanced-drill' || op === 'process-hole' || op === 'fbm-drill') {
        const dd = d || (later(k, /\btap\b|thread mill/i) && tapDrill) || (later(k, /ream/i) && first ? first - 0.2 : 0) || (later(k, /fine bore|boring|g76|g8[5-9]|bore #/i) && first ? first - 1 : 0) || first || tapDrill;
        tool = dd ? `Ø${fmtD(dd)} drill` : (stepPlan(p).find((x) => x.op === 'drill' && !/spot/.test(x.tool)) || { tool: 'Ø8 drill' }).tool;
      } else if (/ball/i.test(part)) tool = `Ø${d || 6} ball mill`;
      else if (op === 'circle-mill' || op === 'helix-bore') tool = `Ø${d || fitD(Math.min(Math.max(big, 6) * 0.6, 16))} end mill`;
      else tool = `Ø${d || (op === 'slot-mill' ? 6 : op === 'pocket' ? 8 : 10)} end mill${/bull/i.test(part) ? ` (bull nose${(part.match(/R[\d.]+/) || [''])[0] ? ' ' + part.match(/R[\d.]+/)[0] : ''})` : ''}`;
      steps.push({ op, tool, what: `${L} · ${name}${parts.length > 1 ? ` (${k + 1}/${parts.length})` : ''}`, note: k === 0 ? how : '', rank: rank + fi / 1000 + k / 1e5 });
    });
  });
  return steps.sort((a, b) => a.rank - b.rank);
}
const opOfText = (t) => (EXTRA_OPS.find(([re]) => re.test(t)) || [])[1] || opsInText(t)[0] || null;
// The tools a model job uses, numbered in the order they first come up in the plan.
function modelTools(steps) {
  const out = [];
  for (const st of steps) {
    let tl = out.find((x) => x.str === st.tool);
    if (!tl) out.push((tl = { t: `T${out.length + 1}`, str: st.tool, uses: [] }));
    tl.uses.push({ op: st.op, what: st.what });
  }
  return out;
}
// The 2D jobs list their tools; the plan steps name them (T3…) or the toolpath gives them away.
function partTools(part) {
  const kindOps = { face: ['facing'], spot: ['drill'], drill: ['drill'], tap: ['drill'], reamer: ['drill'], thread: ['thread-mill'], chamfer: ['contour', 'drill'] };
  return part.tools.map(([t, str]) => {
    const uses = [];
    const named = part.plan.filter((s) => new RegExp(`\\b${t}\\b`).test(s.do));
    const kind = cutData(str, '', '', 'al').tool.kind;
    const pick = named.length ? named : part.tools.length === 1 ? part.plan : part.plan.filter((s) => (kindOps[kind] || []).includes(s.op));
    for (const s of pick) {
      const what = kind === 'endmill' && s.op === 'contour' ? (/finish/i.test(s.do) ? 'profile finish' : 'profile') : '';
      if (!uses.some((u) => u.op === s.op)) uses.push({ op: s.op, what });
    }
    return { t, str, uses };
  });
}
const machineMax = (mach) => +(mach.spec.match(/([\d,]+) rpm/) || [0, '12000'])[1].replace(/,/g, '');
const userMax = () => +store.get('feeds', {}).max || 12000;

const STD_CHECKS = [
  'Import the STEP, check its units (mm) and that the top of the part is at Z0 on the WCS.',
  'Stock from the Stock Setup: bounding box plus the stock shown here.',
  'Backplot, then Verify (or Vericut) with the real holder: look for gouges and rest material in corners.',
  'Every hole depth, thread and fit from the drawing, not only from the model.',
];
function modelPage(n) {
  const p = stepParts.find((x) => x.n === n), m = modelOf(n);
  if (!p || !m) return { title: 'Not found', html: html`<p class="empty">No practice part ${n}. <a href="#/practice">All practice parts</a></p>` };
  const ops = modelOps(p), steps = curatedPlan(p, m) || stepPlan(p).map((s) => (s.op === 'facing' ? { ...s, what: `Face the top flat: ${m.stock[3]} mm of stock to take off` } : s)), ctx = partContext[p.n];
  const LVO = ['beginner', 'intermediate', 'advanced', 'expert'];
  const seq = p.level === 'single' ? stepParts.filter((x) => x.level === 'single') : shopJobs().sort((a, b) => LVO.indexOf(a.level) - LVO.indexOf(b.level));
  const idx = seq.indexOf(p), prev = seq[idx - 1], next = seq[idx + 1];
  const [sx, sy, sz, top] = m.stock;
  return {
    title: `${p.name} — practice`,
    html: html`
      <div class="crumbs"><a href="#/practice">Practice parts</a> › ${p.level === 'single' ? html`<a href="#/practice" data-jump="singles">One toolpath at a time</a> › ${nm(opById[p.op])}` : html`<a href="#/practice" data-jump="jobs">Shop jobs</a> › ${levels[p.level]}`}</div>
      <section class="machine part-head" data-group="${groupOf(ops.find((o) => o !== 'facing') || ops[0])}">
        <div class="machine-bar"><span class="lamp" aria-hidden="true"></span><span>Job card</span><span class="machine-bar-r">${p.level === 'single' ? `One toolpath · ${p.tier === 2 ? 'harder' : 'first'}` : levels[p.level]}${p.test ? ' · test' : ''}</span></div>
        <div class="machine-body">
          <div>
            <h1>${p.name}</h1>
            <p class="summary">${p.blurb}${p.test ? ' This one’s a test: no toolpaths given. Decide them yourself, then check your answer against the plan at the bottom.' : ''}</p>
            ${p.test ? '' : chips(ops)}
            <dl class="counters job">
              <div><dt>Size mm</dt><dd>${modelSize(p)}</dd></div>
              <div><dt>Features</dt><dd>${m.feats.length}</dd></div>
              <div><dt>Operations</dt><dd>${typeof m.ops === 'number' ? steps.length : '?'}</dd></div>
            </dl>
            <div class="head-actions" style="margin-top:18px">
              <a class="btn btn-cycle" href="parts/user/${p.id}.step" download="${modelFile(p)}"><span class="cycle-dot" aria-hidden="true"></span>Download STEP</a>
              <a class="btn ghost" href="viewer/index.html#part-${n}" target="_blank" rel="noopener">3D viewer: section, edit model ↗</a>
            </div>
          </div>
          <div class="screen">
            <div class="part-stage" id="part-stage" aria-label="3D view of the part"><div class="stage-hint">${matchMedia('(pointer: coarse)').matches ? 'Two fingers to rotate' : 'Wheel-drag to rotate'}</div></div>
            <div class="stage-toggles" role="group" aria-label="Show in the 3D view">
              <label><input type="checkbox" data-show="stock"> Stock</label>
              <label class="sp-sec">Section Z <input type="range" min="0" max="${p.size[2]}" step="0.5" value="0" data-section aria-label="Section depth"><output data-secout>off</output></label>
              <button type="button" class="linkish" data-home>Reset view</button>
            </div>
          </div>
        </div>
      </section>

      ${ctx ? html`<section class="where">
        <h2 class="section-title">Where it goes</h2>
        <div class="where-grid">
          <div class="where-text">
            <p class="where-what">${ctx.what}</p>
            <p>${ctx.where}</p>
            <p class="where-mat"><b>${p.mat}</b> <span class="muted">— ${ctx.why}</span></p>
            <a class="btn" href="#/tools/feeds/${matIdOf(p)}">Speeds &amp; feeds for ${p.mat.split(' (')[0]}</a>
            ${ctx.asm ? html`<div class="asm-tools" hidden>
              <button type="button" class="btn ghost sm" data-explode aria-pressed="false">Explode</button>
              <ul class="asm-legend"></ul>
            </div>` : ''}
          </div>
          ${ctx.asm ? html`<div class="screen asm-screen"><div class="asm-stage" id="asm-stage" aria-label="The part in its assembly"><p class="asm-wait">Loading the assembly…</p></div></div>` : ''}
        </div>
      </section>` : ''}

      <div class="part-layout">
        <section>
          <h2 class="section-title">Drawing</h2>
          <figure class="drawing-wrap">${raw(modelDrawing(p))}<figcaption>Top view from the model, mm. Point at a letter or a table row to light up both. X and Y are from the centre of the part, Z0 is the finished top.</figcaption></figure>
          <div class="table-wrap"><table class="feat-table">
            <thead><tr><th></th><th>Feature</th><th>Position X, Y</th><th>Z</th><th>Toolpath</th></tr></thead>
            <tbody>${m.feats.map(([L, x, y, z, what, how]) => { const os = opsInText(how); return html`<tr data-f="${L}" tabindex="0"><td><span class="tag">${L}</span></td><td>${what}</td><td class="pos">${fmt(x)}, ${fmt(y)}</td><td class="pos">${z ? `Z${fmt(z)}` : 'Z0'}</td><td>${p.test ? html`<span class="muted">you decide</span>` : html`${os.map((o) => html`<a href="#/op/${o}" data-group="${groupOf(o)}" class="op-chip">${nm(opById[o])}</a> `)}<span class="muted feat-how">${how}</span>`}</td></tr>`; })}</tbody>
          </table></div>
        </section>
        <aside class="job-facts">
          <h2 class="section-title">The job</h2>
          <dl class="facts">
            <div><dt>Material</dt><dd>${p.mat}<br><a href="#/tools/feeds/${matIdOf(p)}">Speeds &amp; feeds for it ›</a></dd></div>
            <div><dt>Finished</dt><dd>${m.size} mm</dd></div>
            <div><dt>Stock</dt><dd>${sx} × ${sy} × ${sz} mm<br><span class="muted">${top} mm on the top face</span></dd></div>
            <div><dt>Work zero</dt><dd>Centre of the part, Z0 on the finished top</dd></div>
            <div><dt>Model</dt><dd>${p.file}<br><span class="muted">STEP solid, mm</span></dd></div>
          </dl>
        </aside>
      </div>

      <h2 class="section-title">How we’d program it</h2>
      <p class="muted">Have a go yourself first. This is one good plan, built from the features on the model; yours can be different and still right.</p>
      <details class="plan-reveal">
        <summary>Peek at our plan (${steps.length} steps)</summary>
        <ol class="plan">${steps.map((st) => html`<li data-group="${groupOf(st.op)}"><a class="op-chip" href="#/op/${st.op}">${nm(opById[st.op])}</a> <span class="muted">${st.tool}</span><p>${st.what}${st.note ? html` <span class="muted">${st.note}</span>` : ''}</p></li>`)}</ol>
      </details>

      ${p.test ? html`<details class="plan-reveal tl-reveal"><summary>Tool list with cutting data (gives the plan away)</summary>${toolList(modelTools(steps), matIdOf(p), userMax())}</details>` : toolList(modelTools(steps), matIdOf(p), userMax())}

      <h2 class="section-title">Before you hit Post</h2>
      <ul class="checks">${STD_CHECKS.map((c) => html`<li>${c}</li>`)}</ul>

      <nav class="pager sp-pager">
        ${prev ? html`<a href="#/practice/model-${prev.n}"><small>‹ Previous</small>${prev.name}</a>` : html`<span></span>`}
        ${next ? html`<a href="#/practice/model-${next.n}" class="nx"><small>Next ›</small>${next.name}</a>` : ''}
      </nav>
    `,
    mount(root) {
      const stage = root.querySelector('#part-stage');
      let viewer = null, cancelled = false;
      import('../viz/step3d.js').then((mod) => mod.mountStep(stage, p, {})).then((v) => { if (cancelled) v.dispose(); else viewer = v; })
        .catch(() => { stage.innerHTML = '<p class="empty">3D preview needs WebGL.</p>'; });
      const light = (fid) => { root.querySelectorAll('[data-f].hl').forEach((e) => e.classList.remove('hl')); if (fid) root.querySelectorAll(`[data-f="${CSS.escape(fid)}"]`).forEach((e) => e.classList.add('hl')); };
      const over = (e) => { const f = e.target.closest('[data-f]'); if (f) light(f.dataset.f); };
      root.querySelector('.drawing-wrap')?.addEventListener('pointerover', over);
      root.querySelector('.feat-table')?.addEventListener('pointerover', over);
      root.querySelector('.feat-table')?.addEventListener('focusin', over);
      const onClick = (e) => {
        if (e.target.closest('[data-home]')) viewer?.view('iso');
        const a = e.target.closest('[data-jump]'); if (a) { e.preventDefault(); location.hash = '#/practice'; setTimeout(() => document.getElementById(a.dataset.jump)?.scrollIntoView(), 150); }
      };
      const onInput = (e) => {
        if (e.target.matches('[data-show="stock"]')) viewer?.stock(e.target.checked);
        if (e.target.matches('[data-section]')) { const d = +e.target.value; viewer?.section(d > 0 ? d : null); root.querySelector('[data-secout]').textContent = d > 0 ? `Z−${fmt(d)}` : 'off'; }
      };
      // the assembly: loaded when it scrolls into view
      let asm = null, io = null;
      const asmStage = root.querySelector('#asm-stage');
      if (asmStage) {
        io = new IntersectionObserver((es) => {
          if (!es.some((e) => e.isIntersecting)) return;
          io.disconnect(); io = null;
          import('../viz/asm3d.js').then((mod) => mod.mountAsm(asmStage, p.n, {
            onReady(bodies) {
              asmStage.querySelector('.asm-wait')?.remove();
              const tools = root.querySelector('.asm-tools'); tools.hidden = false;
              tools.querySelector('.asm-legend').innerHTML = `<li><span class="sw sw-part"></span>${p.name} (this part)</li>` +
                bodies.map((b, i) => `<li><label><input type="checkbox" checked data-body="${i}"> <span class="sw sw-${b.kind}"></span>${b.name}</label></li>`).join('');
            },
          })).then((v) => { if (cancelled) v.dispose(); else asm = v; })
            .catch(() => { asmStage.innerHTML = '<p class="empty">The 3D assembly needs WebGL.</p>'; });
        }, { rootMargin: '200px' });
        io.observe(asmStage);
      }
      const onAsm = (e) => {
        const b = e.target.closest('[data-explode]');
        if (b) { const on = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', String(on)); b.textContent = on ? 'Put it together' : 'Explode'; asm?.explode(on ? 1 : 0); }
      };
      const onBody = (e) => { if (e.target.matches('[data-body]')) asm?.show(+e.target.dataset.body, e.target.checked); };
      root.addEventListener('click', onClick); root.addEventListener('input', onInput); root.addEventListener('click', onAsm); root.addEventListener('change', onBody);
      return () => { cancelled = true; io?.disconnect(); asm?.dispose(); viewer?.dispose(); root.removeEventListener('click', onClick); root.removeEventListener('input', onInput); root.removeEventListener('click', onAsm); root.removeEventListener('change', onBody); };
    },
  };
}

// Where each feature is, from the work zero (centre of the part, Z0 on top).
const xy = ([x, y]) => `${fmt(x)}, ${fmt(y)}`;
function centres(g) {
  if (!g) return [];
  if (g.circles) return g.circles.at;
  if (g.circle) return [g.circle.slice(0, 2)];
  if (g.obround) return [g.obround.slice(0, 2)];
  if (g.rrect) return [g.rrect.slice(0, 2)];
  if (g.poly) { const b = geoBox(g); return [[(b[0] + b[2]) / 2, (b[1] + b[3]) / 2]]; }
  return [];
}
function posText(f, part) {
  const g = f.geo;
  if (!g) return '—';
  if (g.band) return g.axis === 'y' ? `Y ${fmt(g.band[0])} to ${fmt(g.band[1])}` : `X ${fmt(g.band[0])} to ${fmt(g.band[1])}`;
  if (g.poly) return 'see DXF (corner points)';
  const pts = part.features.filter((x) => x.name === f.name && x.op === f.op).flatMap((x) => centres(x.geo));
  const list = pts.slice(0, 4).map(xy).join(' · ');
  return pts.length > 4 ? `${list} … (${pts.length} in all, see DXF)` : list;
}
function depthText(f) {
  if (f.kind === 'face') return 'to Z0';
  if (f.kind === 'note') return '—';
  if (f.kind === 'island') return `top at Z${fmt(f.top ?? 0)}`;
  return f.z0 ? `Z${fmt(f.z0)} → Z${fmt(f.z1)}` : `Z${fmt(f.z1)}`;
}

function verdict(v, target) {
  const d = Math.round((v - target) * 10) / 10;
  return d <= 0 ? `<span class="ok">On target: ${Math.abs(d)} min under. That job would make money. The card on the parts list now shows your time.</span>` : `<span class="over">${d} min over target. Look at tool changes, rapids and stepovers.</span>`;
}

// Stand-alone drawing file with its own colours.
function drawingFile(part) {
  return `<?xml version="1.0" encoding="UTF-8"?>\n` + drawing(part).replace('<svg ', `<svg xmlns="http://www.w3.org/2000/svg" width="800" `)
    .replace('>', `><style>.dw-geo{fill:none;stroke:#1f5fd6;stroke-width:.6}.dw-blank{fill:none;stroke:#b97e06;stroke-width:.4;stroke-dasharray:3 2}.dw-dim path{fill:none;stroke:#455562;stroke-width:.3}.dw-dim text{font:5px sans-serif;fill:#15212c;text-anchor:middle}.dw-tag circle{fill:#fff;stroke:#15212c;stroke-width:.4}.dw-tag text{font:600 5px sans-serif;text-anchor:middle;fill:#15212c}.dw-axis{stroke:#b0391f}.dw-zero{font-size:3.5px!important;text-anchor:start!important}</style>`);
}
