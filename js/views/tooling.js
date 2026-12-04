// All things tools: #/tooling (hub), #/tooling/<tool id> (one page per tool type, built live),
// #/tooling/<reference id> (build, threads, screws, fits, holders, inserts, materials, data, rules).
import { html, raw, store, esc } from '../util.js';
import { nm } from '../i18n.js';
import { opById } from '../data/index.js';
import { materials, materialGroups } from '../data/reference.js';
import { cutData, TOOL_MATS } from '../data/cutting.js';
import {
  FIELDS, FINISH, toolTypes, toolById, toolGroups, metricCoarse, metricFine, unified, screwHoles, fitRanges, fits, reamStock,
  tapers, holderTypes, collets, insertCode, commonInserts, substrates, coatings, matrixMats, matrixJobs, rules,
} from '../data/tooling.js';
import { toolSvg, toolIcon, assemblySvg, insertSvg, threadSvg, screwSvg, fitsSvg, deflectionSvg } from '../viz/tool-draw.js';

const n0 = (v) => (Number.isFinite(v) ? Math.round(v).toLocaleString('en-US') : '–');
const f2 = (v) => String(+(+v).toFixed(2));
const f3 = (v) => String(+(+v).toFixed(3));
const groupOf = (o) => opById[o]?.group;
const opChip = (o) => (opById[o] ? html`<a class="op-chip" data-group="${groupOf(o)}" href="#/op/${o}">${nm(opById[o])}</a> ` : '');
const prefs = () => store.get('tooling', { mat: 'al', max: store.get('feeds', {}).max || 12000, toolMat: 'carbide', tnum: 1 });
const savePrefs = (p) => store.set('tooling', p);

export const REFS = [
  { id: 'build', name: 'Build a tool in Mastercam', blurb: 'The Define Tool wizard page by page, holders, stick-out and naming.', icon: 'build' },
  { id: 'threads', name: 'Threads and tap drills', blurb: 'Metric coarse and fine, UNC/UNF, form taps, thread profile.', icon: 'threads' },
  { id: 'screws', name: 'Screw holes', blurb: 'Clearance (ISO 273), counterbores for cap screws, countersinks.', icon: 'screws' },
  { id: 'fits', name: 'Fits and reamed holes', blurb: 'H7, h6, g6, m6, p6 in microns, and what to leave for the reamer.', icon: 'fits' },
  { id: 'holders', name: 'Holders, tapers and collets', blurb: 'BT, CAT, HSK, ER ranges, which chuck for which job, stick-out.', icon: 'holders' },
  { id: 'inserts', name: 'Insert codes (ISO 1832)', blurb: 'Type a code like APMT 1604 PDER and read every letter.', icon: 'inserts' },
  { id: 'materials', name: 'Tool materials and coatings', blurb: 'HSS to PCD, TiN to diamond: what each is for.', icon: 'materials' },
  { id: 'data', name: 'Cutting data table', blurb: 'Every tool job across steel, stainless, aluminium, titanium, Inconel…', icon: 'data' },
  { id: 'rules', name: 'Rules of thumb', blurb: 'Stick-out, ramp angles, pecking, breakthrough, finishing stock.', icon: 'rules' },
];
const refById = Object.fromEntries(REFS.map((r) => [r.id, r]));

export function render(r) {
  const id = r.parts[1];
  if (!id) return hub();
  if (toolById[id]) return toolPage(toolById[id]);
  if (refById[id]) return REF_VIEWS[id]();
  return { title: 'Not found', html: html`<p class="empty">Nothing here. <a href="#/tooling">All things tools</a></p>` };
}

// ---------------------------------------------------------------------------
// Hub
const refIcon = (k) => {
  const T = (id) => toolIcon(toolById[id]);
  return raw({
    build: T('bull'), threads: T('tap'), screws: T('cbore'), fits: T('reamer'), holders: T('face'),
    inserts: insertSvg('A', 120), materials: `<svg viewBox="0 0 120 120" class="ref-swatch">${coatings.slice(0, 6).map((c, i) => `<rect x="${14 + (i % 3) * 32}" y="${26 + Math.floor(i / 3) * 36}" width="28" height="32" rx="3" fill="${c.col}"/>`).join('')}</svg>`,
    data: `<svg viewBox="0 0 120 120" class="ref-swatch">${Array.from({ length: 20 }, (_, i) => `<rect x="${12 + (i % 5) * 20}" y="${22 + Math.floor(i / 5) * 20}" width="18" height="18" rx="2" fill="var(--feed)" opacity="${0.15 + ((i * 7) % 10) / 13}"/>`).join('')}</svg>`,
    rules: T('flat'),
  }[k] || '');
};

function hub() {
  return {
    title: 'All things tools',
    html: html`
      <section class="tl-hero">
        <div>
          <h1 class="page-title">All things tools</h1>
          <p class="lede">Every tool you build in Mastercam: what each field means, standard sizes, the numbers to cut with, and the tables you keep taped to the machine. Pick a tool, type your sizes, and copy what goes in each box.</p>
          <div class="tl-steps">
            <a href="#/tooling/build"><b>1</b><span>Select tool type</span></a>
            <a href="#/tooling/build"><b>2</b><span>Define tool geometry</span></a>
            <a href="#/tooling/build"><b>3</b><span>Finish properties</span></a>
          </div>
        </div>
        <div class="tl-hero-art" aria-hidden="true">${raw(toolSvg(toolById.bull, toolById.bull.def, { W: 300, H: 330 }))}</div>
      </section>

      ${toolGroups.map((g) => html`
        <h2 class="section-title">${g.name}</h2>
        <p class="muted tl-gblurb">${g.blurb}</p>
        <div class="tt-grid">${toolTypes.filter((t) => t.group === g.id).map((t) => html`
          <a class="tt-card" href="#/tooling/${t.id}">
            <span class="tt-icon">${raw(toolIcon(t))}</span>
            <span class="tt-text"><b>${t.name}</b><small>${t.mc.replace(' (name to check)', '')} · <i>${t.fr}</i></small><span>${blurb(t.what)}</span></span>
          </a>`)}
        </div>`)}

      <h2 class="section-title" id="shelf">Reference shelf</h2>
      <div class="tt-grid ref-grid">${REFS.map((x) => html`
        <a class="tt-card" href="#/tooling/${x.id}"><span class="tt-icon">${refIcon(x.icon)}</span><span class="tt-text"><b>${x.name}</b><span>${x.blurb}</span></span></a>`)}
      </div>
      <p class="muted tl-foot">Standard sizes are typical catalogue values and the cutting data are starting numbers for the tool type: the tool maker’s catalogue has the last word. Field names we have not checked on a 2025 screen are marked “name to check”.</p>`,
  };
}

// first sentence for the cards (two when the first is very short)
const blurb = (w) => { const ss = w.match(/[^.]+\.(\s|$)/g) || [w]; return (ss[0].length < 40 && ss[1] ? ss[0] + ss[1] : ss[0]).trim(); };

// ---------------------------------------------------------------------------
// One tool type
const matOptions = (sel) => materialGroups.map((g) => html`<optgroup label="${g.name}">${materials.filter((m) => m.iso === g.id).map((m) => html`<option value="${m.id}" ${m.id === sel ? raw('selected') : ''}>${m.name}</option>`)}</optgroup>`);
const toolKey = (t) => 'tool:' + t.id;

function toolPage(t) {
  const saved = store.get(toolKey(t), null);
  const v = { ...t.def, z: t.z, ...(saved || {}) };
  const p = prefs();
  const i = toolTypes.indexOf(t), prev = toolTypes[i - 1], next = toolTypes[i + 1];
  const grp = toolGroups.find((g) => g.id === t.group);
  return {
    title: `${t.name} — All things tools`,
    html: html`
      <div class="crumbs"><a href="#/tooling">All things tools</a> › ${grp.name}</div>
      <header class="tl-head">
        <h1 class="page-title">${t.name}</h1>
        <p class="tl-names"><span class="tag">Mastercam: ${t.mc}</span> <span class="tag soft">FR: ${t.fr}</span></p>
        <p class="lede">${t.what}</p>
        <p class="tl-ops">Used in ${t.ops.map(opChip)}</p>
      </header>

      <section class="tl-build" aria-label="Build the tool">
        <div class="tl-stage panel">
          <div class="tl-stage-svg" data-draw>${raw(toolSvg(t, v))}</div>
          <p class="muted tl-stage-cap">Drawn to scale from your numbers. Point at a field to find it on the drawing.</p>
        </div>
        <form class="tl-form panel" onsubmit="return false" aria-label="Tool sizes">
          <div class="field wide"><label for="tl-preset">Standard size</label>
            <select class="select" id="tl-preset"><option value="">Pick a standard size…</option>${t.presets.map(([lab], k) => html`<option value="${k}">${lab}</option>`)}</select></div>
          <div class="tl-fields">
            ${t.fields.map((k) => html`<div class="field" data-field="${k}">
              <label for="tf-${k}"><span class="sym">${symOf(k)}</span> ${FIELDS[k].mc}</label>
              <input class="input" id="tf-${k}" name="${k}" type="number" step="any" min="0" inputmode="decimal" value="${v[k] ?? ''}">
            </div>`)}
            ${t.fields.includes('ins') || t.id === 'tap' ? '' : html`<div class="field" data-field="z"><label for="tf-z"><span class="sym">z</span> Number of flutes</label><input class="input" id="tf-z" name="z" type="number" step="1" min="1" inputmode="numeric" value="${v.z}"></div>`}
          </div>
          <div class="tl-row">
            <div class="field"><label for="tl-mat">Part material</label><select class="select" id="tl-mat">${matOptions(p.mat)}</select></div>
            <div class="field"><label for="tl-tm">Tool material</label><select class="select" id="tl-tm">${Object.entries(TOOL_MATS).map(([k, m]) => html`<option value="${k}" ${k === p.toolMat ? raw('selected') : ''}>${m.name}</option>`)}</select></div>
            <div class="field"><label for="tl-max">Machine max rpm</label><input class="input" id="tl-max" type="number" min="1000" step="500" value="${p.max}"></div>
            <div class="field"><label for="tl-tn">Tool number</label><input class="input" id="tl-tn" type="number" min="1" step="1" value="${p.tnum}"></div>
          </div>
          <button type="button" class="linkish" data-reset>Back to the default size</button>
        </form>
      </section>

      <h2 class="section-title">What to type in Mastercam</h2>
      <div class="tl-wizard" data-wizard></div>

      <h2 class="section-title">Cutting data</h2>
      <div data-cut></div>

      <h2 class="section-title">Field by field</h2>
      <dl class="tl-fielddefs">${[...t.fields, ...(t.fields.includes('ins') ? [] : [])].map((k) => html`<div data-field="${k}"><dt><span class="sym">${symOf(k)}</span> ${FIELDS[k].mc}</dt><dd>${FIELDS[k].what}</dd></div>`)}</dl>

      <div class="tl-two">
        <section>
          <h2 class="section-title">Standards and sizes</h2>
          <ul class="tl-std">${t.std.map((s) => html`<li>${s}</li>`)}</ul>
          <div class="table-wrap"><table class="feat-table tl-sizes">
            <thead><tr><th>Size</th>${t.fields.filter((k) => k !== 'Dsh' && k !== 'Ls').map((k) => html`<th title="${FIELDS[k].mc}">${symOf(k)}</th>`)}<th></th></tr></thead>
            <tbody>${t.presets.map(([lab, pv], k) => html`<tr><td>${lab}</td>${t.fields.filter((q) => q !== 'Dsh' && q !== 'Ls').map((q) => html`<td class="pos">${pv[q] ?? ''}</td>`)}<td><button type="button" class="linkish" data-use="${k}">Use</button></td></tr>`)}</tbody>
          </table></div>
          <p class="muted tl-foot">Typical catalogue values. Lengths change from maker to maker: measure the tool or take them from the maker’s 3D model.</p>
        </section>
        <section>
          <h2 class="section-title">Good to know</h2>
          <ul class="tl-tips">${t.tips.map((s) => html`<li>${s}</li>`)}</ul>
          <h3 class="tl-h3">Mistakes we see</h3>
          <ul class="mistakes">${t.mistakes.map((s) => html`<li>${s}</li>`)}</ul>
        </section>
      </div>

      <nav class="pager sp-pager">
        ${prev ? html`<a href="#/tooling/${prev.id}"><small>‹ Previous</small>${prev.name}</a>` : html`<a href="#/tooling"><small>‹ Back</small>All things tools</a>`}
        ${next ? html`<a href="#/tooling/${next.id}" class="nx"><small>Next ›</small>${next.name}</a>` : html`<a href="#/tooling/build" class="nx"><small>Next ›</small>Build a tool in Mastercam</a>`}
      </nav>`,
    mount(root) {
      const form = root.querySelector('.tl-form');
      const val = () => {
        const o = {};
        for (const el of form.querySelectorAll('.tl-fields input')) o[el.name] = el.value === '' ? undefined : +el.value;
        return o;
      };
      let hl = null;
      const draw = () => {
        const vv = { ...t.def, ...val() };
        root.querySelector('[data-draw]').innerHTML = toolSvg(t, vv, { hl });
      };
      const update = () => {
        const vv = { ...t.def, ...val() };
        store.set(toolKey(t), vv);
        const pp = { mat: root.querySelector('#tl-mat').value, toolMat: root.querySelector('#tl-tm').value, max: +root.querySelector('#tl-max').value || 12000, tnum: +root.querySelector('#tl-tn').value || 1 };
        savePrefs(pp);
        draw();
        root.querySelector('[data-wizard]').innerHTML = String(wizard(t, vv, pp));
        root.querySelector('[data-cut]').innerHTML = String(cutting(t, vv, pp));
      };
      const fill = (pv) => {
        for (const el of form.querySelectorAll('.tl-fields input')) if (pv[el.name] != null) el.value = pv[el.name];
        if (pv.ins) { const z = form.querySelector('#tf-z'); if (z) z.value = pv.ins; }
        update();
      };
      form.addEventListener('input', update);
      form.addEventListener('change', (e) => {
        if (e.target.id === 'tl-preset' && e.target.value !== '') fill(t.presets[+e.target.value][1]);
        else update();
      });
      root.querySelector('[data-reset]').addEventListener('click', () => { form.querySelector('#tl-preset').value = ''; fill({ ...t.def, z: t.z }); });
      root.addEventListener('click', (e) => {
        const u = e.target.closest('[data-use]');
        if (u) { const k = +u.dataset.use; form.querySelector('#tl-preset').value = String(k); fill(t.presets[k][1]); form.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
      });
      // point at a field → light up its dimension (and the other way round)
      const setHl = (k) => { if (k === hl) return; hl = k; draw(); root.querySelectorAll('[data-field]').forEach((el) => el.classList.toggle('on', el.dataset.field === k)); };
      root.addEventListener('pointerover', (e) => { const fEl = e.target.closest('[data-field], [data-dim]'); setHl(fEl ? (fEl.dataset.field || fEl.dataset.dim) : null); });
      root.addEventListener('focusin', (e) => { const fEl = e.target.closest('[data-field]'); if (fEl) setHl(fEl.dataset.field); });
      update();
    },
  };
}
const SYM = { D: 'D', Lc: 'Lc', Ls: 'Ls', Dsh: 'Ds', Dk: 'Dk', L: 'L', rc: 'r', pt: 'α', ca: 'α', ta: 'α', d0: 'd', P: 'P', pd: 'dp', pl: 'lp', rr: 'R', w: 'w', bar: 'Db', ins: 'z' };
const symOf = (k) => SYM[k] || k;

const kindTool = (t, v) => ({ D: t.draw === 'taper' ? +v.d0 || +v.D : +v.D, kind: t.kind, flutes: +(v.ins || v.z) || 0, pitch: +v.P || 0 });

function wizard(t, v, p) {
  const main = cutData(kindTool(t, v), '', '', p.mat, p.max, { st: t.st, toolMat: p.toolMat });
  const perRev = main.fr > 0;
  const plunge = perRev ? main.F : main.F * 0.4;
  const retract = perRev ? main.F : Math.min(main.F * 2, 10000);
  const geo = t.fields.map((k) => [FIELDS[k].mc, k === 'pt' || k === 'ca' || k === 'ta' ? `${f2(v[k])}°` : f2(v[k] ?? 0)]);
  if (t.id === 'bull' || t.id === 'flat') geo.push(['Corner type (name to check)', t.id === 'bull' ? 'Corner radius' : 'None (sharp)']);
  if (t.id === 'ball') geo.push(['Corner radius', `${f2((+v.D || 0) / 2)} (D/2, filled in for you)`]);
  const tn = p.tnum;
  const name = `T${tn} ${t.name.split(' (')[0]} Ø${f2(+v.D || +v.d0)}${v.rc ? ' R' + f2(v.rc) : ''}${v.P ? ' P' + f2(v.P) : ''} L${f2(v.L)}`;
  const fin = [
    ['Tool number', tn], ['Length offset', tn], ['Diameter offset', tn], ['Name', name],
    ['Number of flutes', main.z], ['Material (name to check)', TOOL_MATS[p.toolMat].name],
    ['Spindle direction (name to check)', t.id === 'tap' ? 'CW for Tap RH (G84), CCW for Tap LH (G74)' : 'CW'],
    ['Spindle speed', `${n0(main.n)} rpm${main.capped ? ' (machine max)' : ''}`],
    ['Feed rate', `${n0(main.F)} mm/min`], ['Plunge rate', `${n0(plunge)} mm/min`], ['Retract rate', `${n0(retract)} mm/min`],
    ['Coolant (name to check)', /^(ti|inconel|stainless|ss-|waspaloy|monel|cocr)/.test(p.mat) ? 'Flood or through-tool' : /^(al|mg|plastic|pc|ptfe|nylon|peek)/.test(p.mat) ? 'Flood, or air for HSM' : 'Flood'],
  ];
  const step = (n, title, rows, note = '') => html`<section class="wz-step"><header><b>${n}</b><h3>${title}</h3></header>
    <dl>${rows.map(([k, val]) => html`<div><dt>${k}</dt><dd>${val}</dd></div>`)}</dl>${note ? html`<p class="muted">${note}</p>` : ''}</section>`;
  return html`
    ${step(1, 'Select tool type', [['Tool type', t.mc]], 'In the Tool Manager: right-click the list → Create new tool (name to check).')}
    ${step(2, 'Define tool geometry', geo, 'Lengths from the presetter or the maker’s data. Then pick or build the holder so reach and collisions are real.')}
    ${step(3, 'Finish properties', fin, `Speed and feed for ${main.mat.name}, ${main.job.toLowerCase()}. Mastercam 2026 replaces this wizard with the Mill Tool Designer panels; the fields are the same.`)}`;
}

function cutting(t, v, p) {
  const tool = kindTool(t, v);
  const cards = t.jobs.map(([st]) => {
    const d = cutData(tool, '', '', p.mat, p.max, { st, toolMat: p.toolMat });
    return html`<article class="tl-card">
      <header><div><h3>${d.job}</h3><p class="muted">${d.mat.name} · ${TOOL_MATS[p.toolMat].name}</p></div>${d.calc ? html`<a class="tl-calc" href="${d.calc}">Tweak ›</a>` : ''}</header>
      <dl class="tl-data">
        <div><dt>Vc</dt><dd>${n0(d.vc)}<small>m/min</small></dd></div>
        <div class="${d.capped ? 'capped' : ''}"><dt>n</dt><dd>${n0(d.n)}<small>rpm${d.capped ? ' max' : ''}</small></dd></div>
        ${d.fr ? html`<div><dt>f</dt><dd>${f3(d.fr)}<small>mm/rev</small></dd></div>` : html`<div><dt>fz</dt><dd>${f3(d.fz)}<small>mm</small></dd></div>`}
        <div class="hl"><dt>F</dt><dd>${n0(d.F)}<small>mm/min</small></dd></div>
        ${d.ap ? html`<div><dt>ap × ae</dt><dd>${f2(d.ap)} × ${f2(d.ae)}<small>mm</small></dd></div>` : ''}
      </dl>
      ${d.note ? html`<p class="tl-note">${d.note}</p>` : ''}
    </article>`;
  });
  const [st0, job0] = t.jobs[0];
  const rows = matrixMats.map(([iso, id, lab]) => { const d = cutData(tool, '', '', id, p.max, { st: st0, toolMat: p.toolMat }); return { iso, id, lab, d }; });
  return html`<div class="tl-grid">${cards}</div>
    <h3 class="tl-h3">${job0} in other materials</h3>
    <div class="table-wrap"><table class="feat-table tl-mtable">
      <thead><tr><th>ISO</th><th>Material</th><th>Vc m/min</th><th>n rpm</th><th>${rows[0].d.fr ? 'f mm/rev' : 'fz mm'}</th><th>F mm/min</th></tr></thead>
      <tbody>${rows.map(({ iso, id, lab, d }) => html`<tr class="${id === p.mat ? 'on' : ''}"><td><span class="iso iso-${iso}">${iso}</span></td><td>${lab}</td><td class="pos">${n0(d.vc)}</td><td class="pos">${n0(d.n)}${d.capped ? '*' : ''}</td><td class="pos">${f3(d.fr || d.fz)}</td><td class="pos"><b>${n0(d.F)}</b></td></tr>`)}</tbody>
    </table></div>
    <p class="muted tl-foot">* capped at your machine’s ${n0(p.max)} rpm. Starting numbers for the tool type: the maker’s data for your exact tool wins.</p>`;
}

// ---------------------------------------------------------------------------
// Reference pages
const refHead = (id, lede) => html`<div class="crumbs"><a href="#/tooling">All things tools</a> › <a href="#/tooling#shelf">Reference shelf</a></div>
  <h1 class="page-title">${refById[id].name}</h1><p class="lede">${lede}</p>`;
const refPager = (id) => {
  const i = REFS.findIndex((r) => r.id === id), prev = REFS[i - 1], next = REFS[i + 1];
  return html`<nav class="pager sp-pager">${prev ? html`<a href="#/tooling/${prev.id}"><small>‹ Previous</small>${prev.name}</a>` : html`<a href="#/tooling"><small>‹ Back</small>All things tools</a>`}${next ? html`<a href="#/tooling/${next.id}" class="nx"><small>Next ›</small>${next.name}</a>` : html`<a href="#/tooling" class="nx"><small>Back ›</small>All things tools</a>`}</nav>`;
};
const seg = (name, opts, cur) => html`<div class="seg" role="group" aria-label="${name}">${opts.map(([v, l]) => html`<button type="button" data-${name}="${v}" aria-pressed="${String(String(v) === String(cur))}">${l}</button>`)}</div>`;

const REF_VIEWS = {
  build() {
    const st = { taper: 'BT40', holder: 'ER32 collet chuck', D: 10, L: 72, stick: 35, Lc: 22, gauge: 110 };
    return {
      title: 'Build a tool in Mastercam',
      html: html`${refHead('build', 'Every tool in a program comes from the Tool Manager. Build it once with real sizes and a real holder, save it in your library, and every toolpath, the simulation and Vericut see what the machine sees.')}
        <div class="tl-steps big">
          <div><b>1</b><h3>Select tool type</h3><p>Flat, bull, ball, drill, tap… The type decides the drawing, the fields you get and, for holes, the cycle that posts (a Tap posts G84, a Drill G81/G83).</p></div>
          <div><b>2</b><h3>Define tool geometry</h3><p>Cutting diameter, lengths, shoulder, shank, corner radius or angles. Type what the tool really is, from the presetter or the maker’s data.</p></div>
          <div><b>3</b><h3>Finish properties</h3><p>Tool number and offsets, name, flutes, tool material, default speed, feed and coolant. New operations start from these.</p></div>
        </div>
        <p class="muted tl-foot">Mastercam 2025 (and 2018–2025) uses this three-page Define Tool wizard. Mastercam 2026 replaces it with the Mill Tool Designer panels (Tool, Geometry, Parameters, Coolant pages) and redoes the Holder Designer the same way.</p>

        <h2 class="section-title">The finish properties, one by one</h2>
        <dl class="tl-fielddefs">${FINISH.map(([k, d]) => html`<div><dt>${k}</dt><dd>${d}</dd></div>`)}</dl>

        <h2 class="section-title">Holder and stick-out</h2>
        <div class="tl-build">
          <div class="tl-stage panel"><div class="tl-stage-svg" data-asm>${raw(assemblySvg(st))}</div></div>
          <form class="tl-form panel" onsubmit="return false">
            <div class="field wide"><label>Spindle taper</label>${seg('taper', tapers.slice(0, 6).map((x) => [x.name, x.name]), st.taper)}</div>
            <div class="field wide"><label>Holder</label>${seg('holder', ['ER32 collet chuck', 'Shrink-fit', 'Hydraulic chuck', 'Weldon side-lock'].map((x) => [x, x]), st.holder)}</div>
            <div class="tl-fields">
              <div class="field"><label for="as-D">Tool Ø</label><input class="input" id="as-D" name="D" type="number" min="1" step="any" value="${st.D}"></div>
              <div class="field"><label for="as-L">Overall length</label><input class="input" id="as-L" name="L" type="number" min="10" step="any" value="${st.L}"></div>
              <div class="field"><label for="as-Lc">Cutting length</label><input class="input" id="as-Lc" name="Lc" type="number" min="1" step="any" value="${st.Lc}"></div>
              <div class="field"><label for="as-stick">Stick-out</label><input class="input" id="as-stick" name="stick" type="range" min="10" max="100" step="1" value="${st.stick}"><output data-so>${st.stick} mm</output></div>
              <div class="field"><label for="as-gauge">Holder gauge length</label><input class="input" id="as-gauge" name="gauge" type="number" min="40" step="1" value="75"></div>
            </div>
            <p class="muted" data-asm-note></p>
          </form>
        </div>
        <ul class="tl-tips">
          <li><b>Gauge length</b> is spindle face (gauge line) to tool tip: what the presetter measures and what goes in the length offset. Holder gauge length + stick-out.</li>
          <li><b>Stick-out</b> is how much tool shows out of the holder. Mastercam takes it from the overall length and how deep the shank sits in the holder you pick; Check Tool Reach (2021+) tests it against the model.</li>
          <li>Build the holder from the maker’s STEP or DXF profile in the holder library: Vericut and the collision checks are only as good as that profile.</li>
          <li>Name tools so the setup sheet tells the operator everything: <code>T12 EM Ø10 R0.5 3FL L72 AlTiN – maker ref</code>.</li>
          <li>Save shop tools in a tool library (.tooldb) and pull from it; one tool built right once beats ten typed in a hurry.</li>
        </ul>
        ${refPager('build')}`,
      mount(root) {
        const form = root.querySelector('.tl-form');
        const upd = () => {
          const g = (n) => +form.querySelector(`[name=${n}]`).value;
          Object.assign(st, { D: g('D'), L: g('L'), Lc: Math.min(g('Lc'), g('L')), stick: Math.min(g('stick'), g('L') - 8) });
          st.gauge = g('gauge') + st.stick;
          form.querySelector('[data-so]').textContent = `${st.stick} mm (${f2(st.stick / st.D)}×D)`;
          root.querySelector('[data-asm]').innerHTML = assemblySvg(st);
          const k = st.stick / st.D, rel = Math.pow(k / 3, 3);
          form.querySelector('[data-asm-note]').textContent = `Gauge length ${f2(st.gauge)} mm. At ${f2(k)}×D the tool bends ${f2(rel)}× as much as at 3×D${st.stick < st.Lc ? '; stick-out is shorter than the flutes: the holder will hit the wall before the flutes are used' : ''}.`;
        };
        form.addEventListener('input', upd);
        form.addEventListener('click', (e) => {
          const b = e.target.closest('[data-taper], [data-holder]');
          if (!b) return;
          const key = b.dataset.taper ? 'taper' : 'holder';
          st[key] = b.dataset[key];
          b.parentElement.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
          upd();
        });
        upd();
      },
    };
  },

  threads() {
    let cur = 'M8';
    const row = () => metricCoarse.find((r) => r[0] === cur);
    const info = () => {
      const [s, P, drill, form] = row(), d = parseFloat(s.slice(1));
      const tm = d * 0.7;
      return html`<div class="results">
        <div class="result hl"><div class="k">Tap drill (cut tap)</div><div class="v">Ø${drill}</div></div>
        <div class="result"><div class="k">Form-tap drill</div><div class="v">${form ? html`Ø${form}` : '—'}</div></div>
        <div class="result"><div class="k">Pitch</div><div class="v">${P}<small>mm</small></div></div>
        <div class="result"><div class="k">Nut minor Ø (basic)</div><div class="v">${f2(d - 1.0825 * P)}</div></div>
        <div class="result"><div class="k">Thread mill Ø, about</div><div class="v">≤ ${f2(Math.floor(tm * 2) / 2)}</div></div>
        <div class="result"><div class="k">Tap feed at 500 rpm</div><div class="v">${n0(500 * P)}<small>mm/min</small></div></div>
      </div>`;
    };
    return {
      title: 'Threads and tap drills',
      html: html`${refHead('threads', 'The drill under every thread, the pitch the tap feeds at, and the profile you are cutting.')}
        <div class="field wide">${seg('size', metricCoarse.map((r) => [r[0], r[0]]), cur)}</div>
        <div class="tl-build tl-build-wide">
          <div class="tl-stage panel"><div class="tl-stage-svg" data-th>${raw(threadSvg(8, 1.25, 6.8))}</div></div>
          <div data-thinfo>${info()}</div>
        </div>
        <h2 class="section-title">Metric coarse (ISO 261 / 6H)</h2>
        <div class="table-wrap"><table class="feat-table"><thead><tr><th>Thread</th><th>Pitch</th><th>Tap drill</th><th>Form-tap drill</th><th>Minor Ø nut</th></tr></thead>
          <tbody>${metricCoarse.map(([s, P, dr, fo]) => html`<tr><td><b>${s}</b></td><td class="pos">${P}</td><td class="pos"><b>${dr}</b></td><td class="pos">${fo ?? '—'}</td><td class="pos">${f2(parseFloat(s.slice(1)) - 1.0825 * P)}</td></tr>`)}</tbody></table></div>
        <div class="tl-two">
          <section><h2 class="section-title">Metric fine</h2>
            <div class="table-wrap"><table class="feat-table"><thead><tr><th>Thread</th><th>Pitch</th><th>Tap drill</th></tr></thead>
            <tbody>${metricFine.map(([s, P, dr]) => html`<tr><td><b>${s}</b></td><td class="pos">${P}</td><td class="pos"><b>${dr}</b></td></tr>`)}</tbody></table></div></section>
          <section><h2 class="section-title">UNC / UNF (75% thread)</h2>
            <div class="table-wrap"><table class="feat-table"><thead><tr><th>Thread</th><th>TPI</th><th>Pitch mm</th><th>Drill</th><th>mm</th></tr></thead>
            <tbody>${unified.map(([s, tpi, , dr, mm]) => html`<tr><td><b>${s}</b></td><td class="pos">${tpi}</td><td class="pos">${f3(25.4 / tpi)}</td><td>${dr}</td><td class="pos"><b>${mm}</b></td></tr>`)}</tbody></table></div></section>
        </div>
        <ul class="tl-tips">
          <li>Cut-tap drill ≈ D − P (M8 × 1.25 → 6.8). Form-tap drill ≈ D − 0.45 × P: bigger, because the tap pushes the metal up into the crest.</li>
          <li>Tap or thread mill? Tap: fast, one tool per size. Thread mill: any diameter of that pitch, no broken tap stuck in a finished part, adjust the size with the offset.</li>
          <li>Tough materials (Ti, Inconel, hard stainless): drill 0.1–0.2 bigger than the table for a 65–70% thread. Strength barely drops, tap torque does a lot.</li>
          <li>Pick the tap with its tolerance on it: 6H is standard; 6HX / 6G for coatings and plating.</li>
        </ul>
        ${refPager('threads')}`,
      mount(root) {
        root.addEventListener('click', (e) => {
          const b = e.target.closest('[data-size]');
          if (!b) return;
          cur = b.dataset.size;
          b.parentElement.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
          const [s, P, drill] = row();
          root.querySelector('[data-th]').innerHTML = threadSvg(parseFloat(s.slice(1)), P, drill);
          root.querySelector('[data-thinfo]').innerHTML = String(info());
        });
      },
    };
  },

  screws() {
    let cur = 'M6', fit = 'med';
    const h = () => screwHoles.find((x) => x.s === cur);
    return {
      title: 'Screw holes',
      html: html`${refHead('screws', 'Clearance holes, counterbores and countersinks for metric screws: the three you program a hundred times a week.')}
        <div class="field wide">${seg('size', screwHoles.map((x) => [x.s, x.s]), cur)}</div>
        <div class="field wide" style="margin-top:8px">${seg('fit', [['fine', 'Fine (close)'], ['med', 'Medium (normal)'], ['coarse', 'Coarse (loose)']], fit)}</div>
        <div class="panel tl-wide-svg" data-sh>${raw(screwSvg(h(), fit))}</div>
        <div class="table-wrap"><table class="feat-table">
          <thead><tr><th>Screw</th><th>Fine</th><th>Medium</th><th>Coarse</th><th>Cap screw head Ø × h</th><th>Counterbore Ø (DIN 974-1)</th><th>Counterbore depth*</th><th>Countersink Ø 90°</th></tr></thead>
          <tbody>${screwHoles.map((x) => html`<tr><td><b>${x.s}</b></td><td class="pos">${x.fine}</td><td class="pos"><b>${x.med}</b></td><td class="pos">${x.coarse}</td><td class="pos">${x.dk} × ${x.k}</td><td class="pos"><b>${x.cb}</b></td><td class="pos">${f2(x.k + 0.4)}</td><td class="pos">${x.csk}</td></tr>`)}</tbody>
        </table></div>
        <p class="muted tl-foot">Clearance holes ISO 273. Cap screw heads ISO 4762 (DIN 912). Countersink Ø = theoretical head Ø of ISO 10642. *Depth = head height + 0.4 so the head sits just under the face; add the washer if there is one.</p>
        <ul class="tl-tips">
          <li>Medium clearance is the default. Fine when the screw also locates (and the holes come off the same program); coarse for welded or cast parts.</li>
          <li>Counterbore with one end mill and Circle Mill: one tool for every size, flat floor, no pilot to snap.</li>
          <li>Countersink depth with a 90° tool from the theoretical tip: Z = −(countersink Ø / 2). Chamfer Drill works it out from the diameter you want.</li>
        </ul>
        ${refPager('screws')}`,
      mount(root) {
        root.addEventListener('click', (e) => {
          const b = e.target.closest('[data-size], [data-fit]');
          if (!b) return;
          if (b.dataset.size) cur = b.dataset.size; else fit = b.dataset.fit;
          b.parentElement.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
          root.querySelector('[data-sh]').innerHTML = screwSvg(h(), fit);
        });
      },
    };
  },

  fits() {
    let size = 10;
    const ri = () => fitRanges.findIndex(([a, b]) => size > a && size <= b);
    const bands = () => Object.entries(fits).map(([k, x]) => ({ name: k, kind: x.kind, lo: x.v[ri()][0], hi: x.v[ri()][1] }));
    const lim = (k) => { const [lo, hi] = fits[k].v[ri()]; return `${f3(size + lo / 1000)} – ${f3(size + hi / 1000)}`; };
    const table = () => html`<div class="table-wrap"><table class="feat-table"><thead><tr><th>Fit</th><th>Limits µm</th><th>Size for Ø${size}</th><th>Use it for</th></tr></thead>
      <tbody>${Object.entries(fits).map(([k, x]) => { const [lo, hi] = x.v[ri()]; return html`<tr><td><b>${k}</b></td><td class="pos">${lo > 0 ? '+' : ''}${lo} / ${hi > 0 ? '+' : ''}${hi}</td><td class="pos">${lim(k)}</td><td>${x.use}</td></tr>`; })}</tbody></table></div>`;
    return {
      title: 'Fits and reamed holes',
      html: html`${refHead('fits', 'What H7 means in microns for your size, which shaft fit goes with it, and how much to leave for the reamer.')}
        <div class="field wide">${seg('fsize', [3, 4, 5, 6, 8, 10, 12, 16, 20, 25, 30, 40, 50].map((x) => [x, 'Ø' + x]), size)}</div>
        <div class="tl-build tl-build-wide">
          <div class="tl-stage panel"><div class="tl-stage-svg" data-fit>${raw(fitsSvg(bands()))}</div><p class="muted tl-stage-cap">Holes (H) sit above the nominal size, shafts below or above. The gap or overlap between them is the fit.</p></div>
          <div data-fittable>${table()}</div>
        </div>
        <div class="tl-two">
          <section><h2 class="section-title">Which pair</h2>
            <ul class="tl-tips"><li><b>H7 / g6</b>: sliding, comes apart by hand (locating pins you pull out).</li><li><b>H7 / h6</b>: snug location fit, goes together by hand or a light tap.</li><li><b>H7 / m6</b>: dowel pins (ISO 8734), light press.</li><li><b>H7 / p6</b>: press fit, bushes that must never move.</li></ul></section>
          <section><h2 class="section-title">Leave for the reamer (on Ø)</h2>
            <div class="table-wrap"><table class="feat-table"><thead><tr><th>Hole</th><th>Stock</th><th>Examples</th></tr></thead><tbody>${reamStock.map(([a, b, c]) => html`<tr><td>${a}</td><td class="pos"><b>${b}</b></td><td>${c}</td></tr>`)}</tbody></table></div></section>
        </div>
        <p class="muted tl-foot">Limits from ISO 286 for the size range your diameter falls in (over / up to and including).</p>
        ${refPager('fits')}`,
      mount(root) {
        root.addEventListener('click', (e) => {
          const b = e.target.closest('[data-fsize]');
          if (!b) return;
          size = +b.dataset.fsize;
          b.parentElement.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
          root.querySelector('[data-fit]').innerHTML = fitsSvg(bands());
          root.querySelector('[data-fittable]').innerHTML = String(table());
        });
      },
    };
  },

  holders() {
    let D = 10, stick = 35;
    return {
      title: 'Holders, tapers and collets',
      html: html`${refHead('holders', 'The holder decides runout, grip and how far the tool has to stick out. Half of chatter problems are solved here, not in the toolpath.')}
        <div class="tl-build tl-build-wide">
          <div class="tl-stage panel"><div class="tl-stage-svg">${raw(assemblySvg({ taper: 'BT40', holder: 'Shrink-fit holder', D: 10, L: 72, stick: 30, gauge: 105, Lc: 22 }))}</div></div>
          <ul class="tl-tips">
            <li><b>Gauge line</b>: where the taper meets the spindle face. Every length on the machine is measured from here.</li>
            <li><b>Gauge length</b>: gauge line to the tool tip. The presetter measures it; it goes in the length offset (H) and in Mastercam’s tool assembly.</li>
            <li><b>Stick-out</b>: how much tool shows out of the holder. Shortest that clears the part and the holder; the curve below shows why.</li>
            <li>Try your own tool and holder on <a href="#/tooling/build">Build a tool in Mastercam</a>.</li>
          </ul>
        </div>
        <h2 class="section-title">Spindle tapers</h2>
        <div class="table-wrap"><table class="feat-table"><thead><tr><th>Taper</th><th>Standard</th><th>Type</th><th>Gauge Ø mm</th><th>Notes</th></tr></thead>
          <tbody>${tapers.map((x) => html`<tr><td><b>${x.name}</b></td><td>${x.std}</td><td>${x.taper}</td><td class="pos">${x.gauge}</td><td>${x.note}</td></tr>`)}</tbody></table></div>
        <h2 class="section-title">Holder types</h2>
        <div class="tl-grid">${holderTypes.map((x) => html`<article class="tl-card"><header><div><h3>${x.name}</h3><p class="muted">FR: ${x.fr}</p></div></header>
          <dl class="tl-data"><div><dt>Runout</dt><dd class="sm">${x.runout}</dd></div><div><dt>Grip</dt><dd class="sm">${x.grip}</dd></div></dl>
          <p class="tl-note"><b>Best for</b> ${x.best}</p><p class="tl-note"><b>Avoid</b> ${x.avoid}</p></article>`)}</div>
        <div class="tl-two">
          <section><h2 class="section-title">ER collets (DIN 6499 / ISO 15488)</h2>
            <div class="table-wrap"><table class="feat-table"><thead><tr><th>Size</th><th>Clamping range Ø</th><th>Each collet covers</th></tr></thead>
              <tbody>${collets.map(([s, r, c]) => html`<tr><td><b>${s}</b></td><td class="pos">${r}</td><td class="pos">${c} mm</td></tr>`)}</tbody></table></div>
            <p class="muted tl-foot">Clamp on the nominal size of the collet, not at the edge of its range, for the best runout and grip. Torque the nut to the maker’s value with a proper key.</p></section>
          <section><h2 class="section-title">Stick-out vs bend</h2>
            <div class="panel tl-wide-svg" data-defl>${raw(deflectionSvg(D, stick))}</div>
            <div class="tl-row"><div class="field"><label for="dfD">Tool Ø</label><input class="input" id="dfD" type="number" min="1" step="any" value="${D}"></div>
            <div class="field"><label for="dfS">Stick-out</label><input class="input" id="dfS" type="range" min="10" max="80" step="1" value="${stick}"><output data-dfo>${stick} mm</output></div></div>
            <p class="muted tl-foot">An end mill is a cantilever: bend grows with stick-out³. Measured against the same tool at 3×D.</p></section>
        </div>
        ${refPager('holders')}`,
      mount(root) {
        const up = () => {
          D = +root.querySelector('#dfD').value || 10; stick = +root.querySelector('#dfS').value;
          root.querySelector('[data-dfo]').textContent = `${stick} mm (${f2(stick / D)}×D)`;
          root.querySelector('[data-defl]').innerHTML = deflectionSvg(D, stick);
        };
        root.querySelector('#dfD').addEventListener('input', up);
        root.querySelector('#dfS').addEventListener('input', up);
        up();
      },
    };
  },

  inserts() {
    return {
      title: 'Insert codes',
      html: html`${refHead('inserts', 'Every indexable insert carries its shape, clearance, tolerance, fixing, size, thickness and corner in its name (ISO 1832). Type one and read it.')}
        <div class="ins-in"><label for="ins-code" class="visually-hidden">Insert code</label><input class="input" id="ins-code" value="APMT 1604 PDER" autocomplete="off" spellcheck="false" placeholder="e.g. SEKN 1203 AFTN"></div>
        <div class="ins-out" data-ins></div>
        <h2 class="section-title">Common milling inserts</h2>
        <ul class="tl-tips">${commonInserts.map(([c, d]) => html`<li><button type="button" class="linkish" data-code="${c}"><b>${c}</b></button> — ${d}</li>`)}</ul>
        <h2 class="section-title">Shapes (position 1)</h2>
        <div class="ins-gallery">${Object.entries(insertCode[0].vals).map(([k, d]) => html`<figure>${raw(insertSvg(k, 90))}<figcaption><b>${k}</b> ${d}</figcaption></figure>`)}</div>
        <p class="muted tl-foot">After position 7 or 9 the maker adds its own chip-breaker and grade code (e.g. -PM, -MM, GC1130). That part is not standard: look it up in their catalogue.</p>
        ${refPager('inserts')}`,
      mount(root) {
        const inp = root.querySelector('#ins-code');
        const run = () => { root.querySelector('[data-ins]').innerHTML = String(decodeInsert(inp.value)); };
        inp.addEventListener('input', run);
        root.addEventListener('click', (e) => { const b = e.target.closest('[data-code]'); if (b) { inp.value = b.dataset.code; run(); inp.scrollIntoView({ block: 'center', behavior: 'smooth' }); } });
        run();
      },
    };
  },

  materials() {
    return {
      title: 'Tool materials and coatings',
      html: html`${refHead('materials', 'What the tool is made of decides how fast it can go; the coating decides what it can go into.')}
        <h2 class="section-title">Tool materials, softest to hardest</h2>
        <ol class="sub-ladder">${substrates.map((x, i) => html`<li style="--k:${i / (substrates.length - 1)}"><b>${x.name}</b> <span class="muted">FR: ${x.fr}</span><p>${x.use}</p></li>`)}</ol>
        <h2 class="section-title">Coatings</h2>
        <div class="coat-grid">${coatings.map((c) => html`<article class="coat"><span class="coat-sw" style="background:${c.col}"></span><div><h3>${c.name}</h3><p>${c.use}</p>${c.temp ? html`<div class="coat-temp"><span style="width:${(c.temp / 1100) * 100}%"></span></div><small class="muted">works to about ${c.temp} °C</small>` : ''}</div></article>`)}</div>
        <ul class="tl-tips"><li>Aluminium: uncoated polished, ZrN, TiB₂ or DLC. Aluminium-based coatings (TiAlN, AlTiN) love to weld to aluminium chips.</li><li>Steel and cast iron: TiAlN / AlTiN. Stainless, Inconel, titanium: AlTiN or AlCrN, with coolant.</li><li>Colours vary from maker to maker; the coating name on the box is what counts.</li></ul>
        ${refPager('materials')}`,
    };
  },

  data() {
    let D = 10, max = prefs().max;
    const table = () => html`<div class="table-wrap"><table class="feat-table data-matrix">
      <thead><tr><th>Ø${D} tool, ${n0(max)} rpm max</th>${matrixMats.map(([iso, , lab]) => html`<th><span class="iso iso-${iso}">${iso}</span><br>${lab}</th>`)}</tr></thead>
      <tbody>${matrixJobs.map(([tid, st, lab]) => {
        const t = toolById[tid];
        const tp = metricCoarse.find((r) => r[0] === 'M' + D);
        const tool = tid === 'face' ? { D: 50, kind: 'face', flutes: 5 } : tid === 'tap' ? { D, kind: 'tap', pitch: tp ? tp[1] : 1.5 } : { D, kind: t.kind, flutes: 0 };
        const cells = matrixMats.map(([, id]) => cutData(tool, '', '', id, max, { st }));
        const top = Math.max(...cells.map((d) => d.F));
        return html`<tr><th><a href="#/tooling/${tid}">${tid === 'tap' ? `Tap M${D} × ${tp ? tp[1] : 1.5}` : tid === 'face' ? lab : lab.replace('Carbide drill', `Carbide drill Ø${D}`)}</a></th>${cells.map((d) => html`<td style="--h:${(d.F / top).toFixed(2)}"><b>${n0(d.F)}</b><small>${n0(d.n)} rpm · ${d.fr ? f3(d.fr) + '/rev' : f3(d.fz)}</small></td>`)}</tr>`;
      })}</tbody></table></div>`;
    return {
      title: 'Cutting data table',
      html: html`${refHead('data', 'Feed (mm/min) and rpm for each tool job across the materials you meet in aerospace and general work, all from one set of rules. Darker = faster.')}
        <div class="tl-row">
          <div class="field"><label>Tool Ø</label>${seg('dd', [3, 6, 8, 10, 12, 16, 20].map((x) => [x, 'Ø' + x]), D)}</div>
          <div class="field"><label for="dm-max">Machine max rpm</label><input class="input" id="dm-max" type="number" min="1000" step="500" value="${max}"></div>
        </div>
        <div data-matrix>${table()}</div>
        <p class="muted tl-foot">Solid carbide; face mill is a Ø50 with 5 inserts at any Ø you pick; the tap row is the coarse metric tap of that size. Starting points to sanity-check the catalogue, not to replace it. Open any tool for its own numbers, or the <a href="#/tools/feeds">Speeds &amp; feeds calculator</a>.</p>
        ${refPager('data')}`,
      mount(root) {
        const re = () => { root.querySelector('[data-matrix]').innerHTML = String(table()); };
        root.addEventListener('click', (e) => { const b = e.target.closest('[data-dd]'); if (!b) return; D = +b.dataset.dd; b.parentElement.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); re(); });
        root.querySelector('#dm-max').addEventListener('input', (e) => { max = +e.target.value || 12000; re(); });
      },
    };
  },

  rules() {
    return {
      title: 'Rules of thumb',
      html: html`${refHead('rules', 'The numbers you start from before the catalogue is open. Every one has exceptions; none of them is wrong to start with.')}
        <div class="rule-grid">${rules.map((x) => html`<article class="rule"><h3>${x.t}</h3><p class="rule-v">${x.v}</p><p>${x.d}</p></article>`)}</div>
        <h2 class="section-title">Why stick-out matters so much</h2>
        <div class="panel tl-wide-svg">${raw(deflectionSvg(10, 40))}</div>
        <p class="muted tl-foot">Ø10 end mill at 40 mm stick-out (4×D): 2.4× the bend of the same tool at 3×D. Try your own on <a href="#/tooling/holders">Holders</a>.</p>
        ${refPager('rules')}`,
    };
  },
};

// ISO 1832 decoder: "APMT 1604 PDER" → one chip per position.
function decodeInsert(code) {
  const c = String(code).toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (!c) return html`<p class="muted">Type an insert code.</p>`;
  const parts = [];
  const letters = c.slice(0, 4);
  for (let i = 0; i < letters.length; i++) {
    const pos = insertCode[i];
    const m = pos.vals?.[letters[i]];
    parts.push({ ch: letters[i], name: pos.name, mean: m || 'Not a standard letter here' , bad: !m });
  }
  const rest = c.slice(4);
  const mm = rest.match(/^(\d{2})([0-9T]\d)?(M0|\d{2}|[A-Z]{2})?([FETSKP])?([RLN])?(.*)$/);
  if (mm) {
    if (mm[1]) parts.push({ ch: mm[1], name: 'Size', mean: `Cutting edge about ${+mm[1]} mm${letters[0] === 'R' ? ' (diameter)' : ''}` });
    if (mm[2]) {
      const th = { '02': 2.38, '03': 3.18, T3: 3.97, '04': 4.76, '05': 5.56, '06': 6.35, '07': 7.94, '09': 9.52 }[mm[2]];
      parts.push({ ch: mm[2], name: 'Thickness', mean: th ? `${th} mm` : `${(+mm[2] / 10).toFixed(1)} mm (maker writes tenths)` });
    }
    if (mm[3]) {
      const k = mm[3];
      const lead = { A: '45°', D: '60°', E: '75°', F: '85°', P: '90°' }, cl = insertCode[1].vals;
      parts.push({ ch: k, name: 'Corner', mean: k === 'M0' ? 'Round insert (metric)' : /^\d\d$/.test(k) ? (k === '00' ? 'Sharp corner' : `Corner radius R${(+k / 10).toFixed(1)}`) : `${lead[k[0]] || '?'} lead with a ${cl[k[1]] || '?'} wiper` });
    }
    if (mm[4]) parts.push({ ch: mm[4], name: 'Edge', mean: insertCode[7].vals[mm[4]] });
    if (mm[5]) parts.push({ ch: mm[5], name: 'Hand', mean: insertCode[8].vals[mm[5]] });
    if (mm[6]) parts.push({ ch: mm[6], name: 'Maker code', mean: 'Chip breaker / grade: see the maker’s catalogue' });
  } else if (rest) parts.push({ ch: rest, name: 'Rest', mean: 'Could not read this part: check the spacing and the maker’s catalogue', bad: true });
  return html`<div class="ins-dec">
    <div class="ins-shape">${raw(insertSvg(letters[0] || 'S', 150, ['A', 'G', 'M', 'T', 'W', 'Q', 'U', 'B', 'H', 'C', 'J'].includes(letters[3])))}</div>
    <ol class="ins-chips">${parts.map((p) => html`<li class="${p.bad ? 'bad' : ''}"><code>${p.ch}</code><span><b>${p.name}</b>${p.mean}</span></li>`)}</ol>
  </div>`;
}

// search index entries
export const toolingSearch = () => [
  { kind: 'All things tools', title: 'All things tools', alt: 'Outils coupants', text: 'tool library mastercam define tool geometry standards holders inserts coatings', href: '#/tooling', w: 2.5 },
  ...toolTypes.map((t) => ({ kind: 'Tool type', title: t.name, alt: t.fr, text: [t.mc, t.what, ...t.tips, ...t.std].join(' '), snip: t.what, href: `#/tooling/${t.id}`, w: 2.4 })),
  ...REFS.map((r) => ({ kind: 'All things tools', title: r.name, alt: '', text: r.blurb, snip: r.blurb, href: `#/tooling/${r.id}`, w: 2.2 })),
];
void esc;
