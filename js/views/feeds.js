// Speeds & feeds: a job planner. Material + tool + machine + what you are after (time / finish)
// gives every stage of the job (slot, rough, dynamic, semi, finish walls and floors, 3D, facing, holes)
// with the numbers for Mastercam, and one stage opened in detail with its drawing, the fields to type,
// and why each number is what it is. The rules live in js/data/cutting.js (cutOp / planJob).
import { html, raw, store, fmt, esc } from '../util.js';
import { t } from '../i18n.js';
import { materials, materialGroups } from '../data/reference.js';
import { cutOp, planJob, toolDefaults, PRIOS, RIGS, TOOL_TYPES, TOOL_MATS, GROUP, OPS } from '../data/cutting.js';
import { GUIDE, KNOBS, FIXES, GROUP_TIPS } from '../data/feeds-guide.js';
import { toolIcon } from '../viz/tool-draw.js';
import { toolById } from '../data/tooling.js';
import { opById } from '../data/index.js';

const ICON_OF = { endmill: 'flat', bull: 'bull', ball: 'ball', face: 'face', drill: 'drill', tap: 'tap' };
const DEF = { unit: 'mm', mat: 'al', type: 'endmill', D: 10, z: 3, r: 1, loc: 25, stick: 30, toolMat: 'carbide', max: 12000, fmax: 10000, kw: 15, rig: 'normal', prio: 'bal', hole: 25, pitch: 0, op: 'hem', over: {} };

// ---------------------------------------------------------------------------------------------
// Units: everything is metric inside; inch only for what is shown and typed.
const U = (s) => {
  const inch = s.unit === 'in';
  return {
    inch,
    len: (mm) => (inch ? mm / 25.4 : mm), lenIn: (v) => (inch ? v * 25.4 : v), lu: inch ? 'in' : 'mm', ld: (mm) => fmt(inch ? mm / 25.4 : mm, inch ? (mm < 2.54 ? 4 : 3) : mm < 1 ? 2 : 1),
    vc: (v) => (inch ? v * 3.2808 : v), vcIn: (v) => (inch ? v / 3.2808 : v), vu: inch ? 'SFM' : 'm/min',
    f: (v) => (inch ? v / 25.4 : v), fIn: (v) => (inch ? v * 25.4 : v), fu: inch ? 'IPM' : 'mm/min', fd: (v) => fmt(inch ? v / 25.4 : v, inch ? 1 : 0),
    fz: (mm) => fmt(inch ? mm / 25.4 : mm, inch ? 4 : 3),
    mrr: (cm3) => (cm3 < (inch ? 0.16 : 0.1) ? `< ${inch ? '0.01' : '0.1'}` : fmt(inch ? cm3 / 16.387 : cm3, inch ? 2 : cm3 < 10 ? 1 : 0)), mu: inch ? 'in³/min' : 'cm³/min',
  };
};

function load(preset, more) {
  const s = { ...DEF, ...store.get('plan', {}) };
  s.over = s.over && typeof s.over === 'object' ? s.over : {};
  if (!materials.some((m) => m.id === s.mat)) s.mat = 'al';
  if (!TOOL_TYPES[s.type]) s.type = 'endmill';
  const pm = preset && materials.find((m) => m.id === preset);
  if (pm) {
    const prev = materials.find((m) => m.id === s.mat);
    if (prev && +s.z === toolDefaults(s.type, prev.iso).z) s.z = toolDefaults(s.type, pm.iso).z;
    s.mat = pm.id;
    // #/tools/feeds/<mat>/<Ø>/<flutes>/<ae %>/<ap>/<Vc>/<chip>[/<stage>/<tool type>/<max rpm>]: a tool from a practice part's tool list
    const [d, z, ae, ap, vc, hx] = more.slice(0, 6).map(Number);
    if (d > 0 && z > 0) {
      const type = TOOL_TYPES[more[7]] ? more[7] : 'endmill';
      const op = OPS[more[6]] && TOOL_TYPES[type].ops.includes(more[6]) ? more[6] : ae >= 99 ? 'slot' : ae > 0 && ae <= 20 ? 'hem' : 'rough';
      Object.assign(s, toolDefaults(type, pm.iso, d), { type, z, op, unit: 'mm' });
      if (+more[8] > 0) s.max = +more[8]; // the practice job's machine
      s.loc = Math.max(s.loc, ap > 0 ? ap + 1 : 0);
      const base = cutOp({ ...s, op }), near = (a, b) => !(a > 0) || Math.abs(a - b) <= Math.max(0.01, Math.abs(b) * 0.02);
      const o = {};
      if (!near(vc, base.sugg.vc)) o.vc = vc;
      if (!near(hx, base.sugg.hex)) o.hex = hx;
      if (!near((ae / 100) * d, base.sugg.ae)) o.ae = (ae / 100) * d;
      if (!near(ap, base.sugg.ap)) o.ap = ap;
      s.over = { [op]: o };
    } else s.over = {};
    store.set('plan', s);
  }
  if (!TOOL_TYPES[s.type].ops.includes(s.op)) s.op = TOOL_TYPES[s.type].ops[0];
  return s;
}

const cfgOf = (s) => ({ mat: s.mat, type: s.type, D: +s.D, z: +s.z, r: s.type === 'bull' ? +s.r : 0, loc: +s.loc, stick: +s.stick, toolMat: s.toolMat, max: +s.max, fmax: +s.fmax, kw: +s.kw, rig: s.rig, prio: s.prio, hole: +s.hole, pitch: +s.pitch });

// ---------------------------------------------------------------------------------------------
export function feeds(preset, more = []) {
  const s = load(preset, more);
  const matOpts = materialGroups.map(
    (g) => html`<optgroup label="${g.name}">${materials.filter((m) => m.iso === g.id).map((m) => html`<option value="${m.id}" data-aka="${m.aka || ''}" ${m.id === s.mat ? raw('selected') : ''}>${m.name}</option>`)}</optgroup>`,
  );
  const typeBtns = Object.entries(TOOL_TYPES).map(([k, T]) => html`<button type="button" class="pl-type" data-type="${k}" aria-pressed="${k === s.type}"><span class="pl-type-ic" aria-hidden="true">${raw(toolIcon(toolById[ICON_OF[k]]))}</span><span>${T.name}</span></button>`);
  const prioBtns = Object.entries(PRIOS).map(([k, P]) => html`<button type="button" class="pl-prio-b" data-prio="${k}" aria-pressed="${k === s.prio}">
      <span class="pl-prio-t">${P.name}</span>
      <span class="pl-bars">${['Cycle time', 'Surface', 'Tool life'].map((l, i) => html`<span class="pl-bar"><i>${l}</i><b style="--v:${P.bars[i] / 5}"></b></span>`)}</span>
      <span class="pl-prio-l">${P.line}</span></button>`);
  return {
    title: t('feeds'),
    html: html`
      <header class="phead"><h1>${t('feeds')}</h1><p>Set the material, the tool and the machine. Every stage of the job comes out with its numbers and the reason behind each. They’re starting values: the tool maker’s catalogue has the last word.</p><p class="phead-act pl-jump"><button type="button" class="btn ghost" onclick="document.querySelector('.pl-sheet').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'})">Straight to the numbers</button></p></header>

      <div class="pl-lay">
      <form class="pl-setup" id="pl-form" onsubmit="return false">
        <fieldset class="panel pl-col">
          <legend>Material</legend>
          <label class="pl-lab" for="pl-q">Find it <span class="muted">(${materials.length} materials, French and EN names work: TA6V, A-U4G1, 35NCD16, Z2CN18-10…)</span></label>
          <input class="input" id="pl-q" type="search" placeholder="e.g. TA6V, 7075, 316L, Inconel, POM" autocomplete="off">
          <select class="select" id="pl-mat" name="mat" aria-label="Material">${matOpts}</select>
          <div class="pl-matinfo" id="pl-matinfo"></div>
        </fieldset>
        <fieldset class="panel pl-col">
          <legend>Tool</legend>
          <div class="pl-types" role="group" aria-label="Tool type">${typeBtns}</div>
          <div class="form-grid pl-fields">
            <div class="field"><label for="pl-D">Ø <span data-u="len"></span></label><input class="input" id="pl-D" name="D" type="number" step="any" min="0" inputmode="decimal"></div>
            <div class="field"><label for="pl-z" data-lab="z">Flutes</label><input class="input" id="pl-z" name="z" type="number" step="1" min="1" inputmode="numeric"></div>
            <div class="field" data-for="bull"><label for="pl-r">Corner R <span data-u="len"></span></label><input class="input" id="pl-r" name="r" type="number" step="any" min="0" inputmode="decimal"></div>
            <div class="field" data-for="endmill bull ball face drill"><label for="pl-loc" data-lab="loc">Flute length <span data-u="len"></span></label><input class="input" id="pl-loc" name="loc" type="number" step="any" min="0" inputmode="decimal"></div>
            <div class="field" data-for="endmill bull ball drill"><label for="pl-stick">Stick-out <span data-u="len"></span></label><input class="input" id="pl-stick" name="stick" type="number" step="any" min="0" inputmode="decimal"></div>
            <div class="field" data-for="drill"><label for="pl-hole">Hole depth <span data-u="len"></span></label><input class="input" id="pl-hole" name="hole" type="number" step="any" min="0" inputmode="decimal"></div>
            <div class="field" data-for="tap"><label for="pl-pitch">Pitch <span data-u="len"></span> <span class="muted">(0 = coarse)</span></label><input class="input" id="pl-pitch" name="pitch" type="number" step="any" min="0" inputmode="decimal"></div>
            <div class="field wide"><label for="pl-tm">Tool material</label><select class="select" id="pl-tm" name="toolMat">${Object.entries(TOOL_MATS).map(([k, v]) => html`<option value="${k}">${v.name}</option>`)}</select></div>
          </div>
        </fieldset>
        <fieldset class="panel pl-col">
          <legend>Machine</legend>
          <div class="seg pl-units" role="group" aria-label="Units"><button type="button" data-unit="mm">Metric</button><button type="button" data-unit="in">Inch</button></div>
          <div class="form-grid pl-fields">
            <div class="field"><label for="pl-max">Max spindle <span class="muted">rpm</span></label><input class="input" id="pl-max" name="max" type="number" step="100" min="0" inputmode="numeric"></div>
            <div class="field"><label for="pl-fmax">Max feed <span data-u="feed"></span></label><input class="input" id="pl-fmax" name="fmax" type="number" step="any" min="0" inputmode="numeric"></div>
            <div class="field wide"><label for="pl-kw">Spindle power <span class="muted">kW (continuous rating)</span></label><input class="input" id="pl-kw" name="kw" type="number" step="any" min="0" inputmode="decimal"></div>
          </div>
          <span class="pl-lab">Setup</span>
          <div class="pl-rigs" role="radiogroup" aria-label="Setup rigidity">${Object.entries(RIGS).map(([k, R]) => html`<button type="button" role="radio" data-rig="${k}" aria-checked="${k === s.rig}"><b>${R.name}</b><span>${R.line}</span></button>`)}</div>
        </fieldset>
      </form>

      <div class="pl-main">
      <section class="pl-prio" aria-labelledby="pl-prio-h">
        <h2 class="pl-h2" id="pl-prio-h">What matters on this job?</h2>
        <div class="pl-prio-row" role="group" aria-label="Priority">${prioBtns}</div>
      </section>

      <section class="pl-sheet" aria-labelledby="pl-sheet-h">
        <div class="pl-sheet-head"><h2 class="pl-h2" id="pl-sheet-h">The job, stage by stage</h2><p class="muted" id="pl-sheet-sub"></p></div>
        <div class="pl-rows" id="pl-rows" role="listbox" aria-label="Stages"></div>
      </section>

      <section class="pl-detail" id="pl-detail" aria-live="polite"></section>

      </div></div>

      <section class="pl-guide" aria-labelledby="pl-guide-h">
        <h2 class="pl-h2" id="pl-guide-h">How to choose</h2>
        <div class="pl-tips panel" id="pl-tips"></div>
        ${GUIDE.map((g) => html`<article class="pl-art" id="g-${g.id}"><h3>${g.title}</h3>${g.p.map((x) => html`<p>${x}</p>`)}</article>`)}
        <article class="pl-art"><h3>Each knob, and what it costs</h3>
          <div class="pl-knobs" role="table" aria-label="What each setting does">
            <div class="pl-knob pl-knob-h" role="row"><span role="columnheader">Turn it up</span><span role="columnheader">Cycle time</span><span role="columnheader">Surface</span><span role="columnheader">Tool life</span><span role="columnheader">Why</span></div>
            ${KNOBS.map((k) => html`<div class="pl-knob" role="row"><b role="cell">${k.k}</b>${[k.time, k.surf, k.life].map((v, i) => html`<span role="cell" class="pl-eff ${v.startsWith('+') ? 'up' : v.startsWith('−') ? 'down' : ''}" aria-label="${['Cycle time', 'Surface', 'Tool life'][i]}: ${v === '0' ? 'hardly changes' : v.startsWith('+') ? 'better' : 'worse'}">${v === '0' ? '·' : v}</span>`)}<span role="cell" class="pl-knob-l">${k.line}</span></div>`)}
          </div>
        </article>
        <article class="pl-art"><h3>At the machine: what you see, what to change</h3>
          <div class="pl-fixes">${FIXES.map(([a, b, c]) => html`<div class="pl-fix"><b>${a}</b><span class="muted">${b}</span><span>${c}</span></div>`)}</div>
        </article>
      </section>`,
    mount(root) {
      const form = root.querySelector('#pl-form');
      const $ = (q) => root.querySelector(q);

      const fill = () => {
        const u = U(s);
        const put = (k, v, d) => { const el = form.elements[k]; if (el && document.activeElement !== el) el.value = v === '' ? '' : +(+v).toFixed(d); };
        put('D', u.len(+s.D), u.inch ? 4 : 2); put('z', s.z, 0); put('r', u.len(+s.r), u.inch ? 4 : 2); put('loc', u.len(+s.loc), u.inch ? 3 : 1); put('stick', u.len(+s.stick), u.inch ? 3 : 1);
        put('hole', u.len(+s.hole), u.inch ? 3 : 1); put('pitch', u.len(+s.pitch), u.inch ? 4 : 2); put('max', s.max, 0); put('fmax', u.f(+s.fmax), u.inch ? 0 : 0); put('kw', s.kw, 1);
        form.elements.mat.value = s.mat; form.elements.toolMat.value = s.toolMat;
        root.querySelectorAll('[data-u=len]').forEach((e) => (e.textContent = `(${u.lu})`));
        root.querySelectorAll('[data-u=feed]').forEach((e) => (e.textContent = `(${u.fu})`));
        root.querySelectorAll('[data-unit]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.unit === s.unit)));
        root.querySelectorAll('[data-type]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.type === s.type)));
        root.querySelectorAll('[data-prio]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.prio === s.prio)));
        root.querySelectorAll('[data-rig]').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.rig === s.rig)));
        root.querySelectorAll('[data-for]').forEach((e) => (e.hidden = !e.dataset.for.split(' ').includes(s.type)));
        $('[data-lab=z]').textContent = s.type === 'face' ? 'Inserts' : 'Flutes';
        $('[data-lab=loc]').firstChild.textContent = s.type === 'face' ? 'Max depth per pass ' : s.type === 'drill' ? 'Flute length ' : 'Flute length ';
        const m = materials.find((x) => x.id === s.mat);
        $('#pl-matinfo').innerHTML = `<span class="pl-iso iso-${m.iso}">${m.iso}</span><div><b>${esc(m.name)}</b>${m.aka ? `<span class="pl-aka">Also: ${esc(m.aka)}</span>` : ''}<span>${esc(m.note)}</span><span class="muted">Table speed ${u.inch ? `${Math.round(m.vc[0] * 3.2808 / 10) * 10}–${Math.round(m.vc[1] * 3.2808 / 10) * 10} SFM` : `${m.vc[0]}–${m.vc[1]} m/min`} (side milling, carbide) · chip ${u.fz(m.fz)} ${u.lu} at Ø10 · kc ${fmt(m.kc || GROUP[m.iso].kc, 0)} N/mm²</span></div>`;
        const tips = GROUP_TIPS[m.iso] || [];
        $('#pl-tips').innerHTML = `<h3>${esc(materialGroups.find((g) => g.id === m.iso)?.name || m.iso)}: keep in mind</h3><ul>${tips.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`;
      };

      // ---------------- job sheet
      const flagIc = { rpm: 'rpm max', feed: 'feed max', power: 'power', long: 'long tool', deep: 'deep hole' };
      const cell = (k, v, unit, cls = '') => `<span class="pl-c ${cls}"><i>${k}</i><b>${v}</b>${unit ? `<u>${unit}</u>` : ''}</span>`;
      const render = () => {
        const u = U(s), cfg = cfgOf(s);
        const rows = planJob(cfg).map((r0) => (s.over[r0.op] && Object.keys(s.over[r0.op]).length ? cutOp({ ...cfg, op: r0.op }, s.over[r0.op]) : r0));
        const T = TOOL_TYPES[s.type];
        $('#pl-sheet-sub').textContent = `${T.name} Ø${u.ld(+s.D)} ${u.lu}, ${s.z} ${s.type === 'face' ? 'inserts' : 'flutes'}, ${TOOL_MATS[s.toolMat].name.toLowerCase()} · ${PRIOS[s.prio].name.toLowerCase()} · ${RIGS[s.rig].name.toLowerCase()} setup. Pick a stage to open it below.`;
        const holeHead = s.type === 'drill' || s.type === 'tap';
        $('#pl-rows').innerHTML = `<div class="pl-row pl-row-h" aria-hidden="true"><span>Stage</span><span>${holeHead ? 'Ø' : 'ae'}</span><span>${holeHead ? 'Peck / depth' : 'ap'}</span><span>Vc</span><span>Spindle</span><span>${holeHead ? 'Feed / rev' : 'fz'}</span><span>Feed</span><span>${holeHead ? 'Cycle' : 'Plunge · entry'}</span><span>${holeHead ? '' : 'Leave'}</span><span>${holeHead ? 'Power' : 'Removal'}</span></div>` + rows.map((r) => {
          const own = s.over[r.op] && Object.keys(s.over[r.op]).length;
          const flags = r.flags.map((f) => `<em class="pl-flag f-${f[0]}" title="${esc(f[1])}">${flagIc[f[0]] || f[0]}</em>`).join('') + (own ? '<em class="pl-flag f-own" title="Your own values">edited</em>' : '');
          const c = r.perRev
            ? [cell('Ø', u.ld(r.spotD || r.D), r.spotD ? `${u.lu} spot drill` : u.lu), cell(r.op === 'peck' ? 'Peck' : 'Depth', r.op === 'peck' ? u.ld(r.q) : r.op === 'spot' ? u.ld(r.D / 2 + 0.3) : u.ld(r.depth), u.lu), cell('Vc', fmt(u.vc(r.vc), 0), u.vu), cell('S', fmt(r.n, 0), 'rpm', 'hl'), cell(r.op === 'tap' ? 'Pitch' : 'f', u.fz(r.fr), u.lu + (r.op === 'tap' ? '' : '/rev')), cell('F', u.fd(r.F), u.fu, 'hl'), cell('Cycle', r.op === 'tap' ? 'G84' : r.op === 'peck' ? (r.mat.iso === 'S' || r.mat.iso === 'M' ? 'G73' : 'G83') : r.op === 'spot' ? 'G81/82' : 'G81', ''), '<span class="pl-c"></span>', cell('Power', r.kw < 0.05 ? '< 0.1' : fmt(r.kw, 1), 'kW')]
            : [cell('ae', u.ld(r.ae), `${u.lu} · ${fmt(r.aeR * 100, r.aeR < 0.1 ? 1 : 0)}%`), cell('ap', u.ld(r.ap), u.lu), cell('Vc', fmt(u.vc(r.vc), 0), u.vu), cell('S', fmt(r.n, 0), 'rpm', 'hl'), cell('fz', u.fz(r.fz), u.lu), cell('F', u.fd(r.F), u.fu, 'hl'),
              cell('Plunge', u.fd(r.plunge), r.ownRamp ? `ramp ${r.ramp}° at ${u.fd(r.entry)}` : `= helix feed, ${r.ramp}°`), cell('Leave', r.leave[0] || r.leave[1] ? `${u.ld(r.leave[0])} / ${u.ld(r.leave[1])}` : '0', r.leave[0] || r.leave[1] ? `${u.lu} wall / floor` : ''), cell('Removal', u.mrr(r.mrr), `${u.mu} · ${r.kw < 0.05 ? '< 0.1' : fmt(r.kw, 1)} kW`)];
          return `<button type="button" class="pl-row cls-${r.cls}" role="option" data-op="${r.op}" aria-selected="${r.op === s.op}"><span class="pl-stage"><b>${esc(r.name)}</b><span>${esc(r.sub)}</span>${flags ? `<span class="pl-flags">${flags}</span>` : ''}</span>${c.join('')}</button>`;
        }).join('');
        detail(rows.find((r) => r.op === s.op) || rows[0]);
        store.set('plan', s);
      };

      // ---------------- one stage in detail
      const detail = (r) => {
        const u = U(s), over = s.over[r.op] || {};
        const P = PRIOS[s.prio];
        const fields = r.perRev ? [
          ['vc', 'Cutting speed Vc', u.vu, u.vc(r.sugg.vc), over.vc != null ? u.vc(over.vc) : null, 0],
          ...(r.op === 'tap' ? [] : [['fr', 'Feed per rev', `${u.lu}/rev`, u.len(r.sugg.fr), over.fr != null ? u.len(over.fr) : null, u.inch ? 4 : 3]]),
          ...(r.op === 'peck' ? [['q', 'Peck Q', u.lu, u.len(r.sugg.q), over.q != null ? u.len(over.q) : null, u.inch ? 3 : 2]] : []),
        ] : [
          ['vc', 'Cutting speed Vc', u.vu, u.vc(r.sugg.vc), over.vc != null ? u.vc(over.vc) : null, 0],
          ['hex', 'Chip you want (fz before thinning)', u.lu, u.len(r.sugg.hex), over.hex != null ? u.len(over.hex) : null, u.inch ? 4 : 3],
          ['ae', 'Stepover ae', u.lu, u.len(r.sugg.ae), over.ae != null ? u.len(over.ae) : null, u.inch ? 4 : 2],
          ['ap', r.op === 'steep3d' ? 'Stepdown ap' : 'Depth ap', u.lu, u.len(r.sugg.ap), over.ap != null ? u.len(over.ap) : null, u.inch ? 4 : 2],
        ];
        const res = r.perRev
          ? [['Spindle speed', fmt(r.n, 0), 'rpm', 1], ['Feed rate', u.fd(r.F), u.fu, 1], [r.op === 'tap' ? 'Pitch' : 'Feed per rev', u.fz(r.fr), u.lu, 0], ['Vc', fmt(u.vc(r.vc), 0), u.vu, 0], r.op === 'peck' ? ['Peck Q', u.ld(r.q), u.lu, 0] : null, ['Spindle power', fmt(r.kw, 1), `kW${s.kw > 0 ? ` of ${s.kw}` : ''}`, 0]].filter(Boolean)
          : [['Spindle speed', fmt(r.n, 0), 'rpm', 1], ['Feed rate', u.fd(r.F), u.fu, 1], ['FPT to program', u.fz(r.fz), u.lu, 0], [r.ownRamp ? 'Plunge rate (air)' : 'Plunge rate = entry', u.fd(r.plunge), u.fu, 0],
            [r.ownRamp ? 'Ramp feed' : 'Helix / ramp', r.ownRamp ? u.fd(r.entry) : `${r.ramp}°`, r.ownRamp ? `${u.fu} at ${r.ramp}°` : 'max angle', 0],
            ['Removal', u.mrr(r.mrr), u.mu, 0], ['Spindle power', r.kw < 0.05 ? '< 0.1' : fmt(r.kw, 1), `kW${s.kw > 0 ? ` of ${s.kw}` : ''}`, 0],
            r.defl ? ['Tool bends', r.defl < 0.001 ? '< 0.001' : u.inch ? fmt(r.defl / 25.4, 4) : fmt(r.defl, 3), `${u.lu} (about)`, 0] : ['Engagement', fmt(r.engageDeg, 0), '°', 0], ['Tool life', `×${fmt(r.life, r.life < 10 ? 1 : 0)}`, 'vs Balanced', 0]].filter(Boolean);
        const bendWarn = r.defl > (r.cls === 'fin' ? 0.01 : 0.05);
        const mc = mcRows(r, s, u);
        const links = r.links.filter((id) => opById[id]).map((id) => `<a href="#/op/${id}">${esc(opById[id].name)}</a>`).join(' · ');
        $('#pl-detail').innerHTML = `
          <div class="pl-d-head"><div><span class="pl-kicker">${{ rough: 'Roughing', semi: 'Semi-finishing', fin: 'Finishing', hole: 'Holes' }[r.cls]}</span><h2>${esc(r.name)}</h2><p>${esc(r.sub)}</p></div>${links ? `<p class="pl-ops">In Mastercam: ${links}</p>` : ''}</div>
          <div class="pl-d-grid">
            <div class="pl-d-main">
              ${fields.length ? `<div class="panel pl-edit"><div class="pl-edit-h"><b>Change a number</b><span class="muted">The rest follows. Empty = our suggestion.</span>${Object.keys(over).length ? '<button type="button" class="btn ghost sm" data-reset="all">Back to suggested</button>' : ''}</div><div class="form-grid pl-n${fields.length}">${fields.map(([k, l, unit, sug, own, d]) => `<div class="field${own != null ? ' own' : ''}"><label for="pl-o-${k}">${l} <span class="muted">${unit}</span></label><input class="input" id="pl-o-${k}" data-over="${k}" type="number" step="any" min="0" inputmode="decimal" placeholder="${+sug.toFixed(d)}" value="${own != null ? +(+own).toFixed(d) : ''}"><span class="pl-sug">suggested ${+sug.toFixed(d)}</span></div>`).join('')}</div></div>` : ''}
              <div class="results pl-res">${res.map(([k, v, unit, hl]) => `<div class="result${hl ? ' hl' : ''}${k === 'Tool bends' && bendWarn ? ' warn' : ''}"><div class="k">${k}</div><div class="v">${v}<small>${unit}</small></div></div>`).join('')}</div>
              ${r.flags.length ? `<ul class="pl-flaglist">${r.flags.map((f) => `<li class="f-${f[0]}">${esc(f[1])}</li>`).join('')}</ul>` : ''}
              ${bendWarn ? `<p class="pl-warn">The tool bends about ${fmt(r.defl, 3)} mm at the tip on this cut${r.cls === 'fin' ? ': that is in your wall. Shorter stick-out, smaller ae or a spring pass.' : '. Fine for roughing as long as it does not chatter; shorten the stick-out if you can.'}</p>` : ''}
            </div>
            <div class="pl-figs">
              <figure class="panel">${figure(r)}<figcaption>${figCap(r)}</figcaption></figure>
              <figure class="panel">${gaugeSvg(r.n, r.nWant, +s.max, r.F, !u.inch, u)}<figcaption>Spindle: where you run against what the material wants${s.max > 0 ? ' and the machine max' : ''}.</figcaption></figure>
            </div>
          </div>
          <div class="pl-d-grid2">
            <div class="panel pl-mc"><h3>Type this in Mastercam</h3><table><tbody>${mc.map(([pg, f, v, note]) => `<tr><th scope="row"><span class="muted">${esc(pg)} ›</span> ${esc(f)}</th><td><b>${v}</b>${note ? `<span class="muted"> ${esc(note)}</span>` : ''}</td></tr>`).join('')}</tbody></table>
              ${r.perRev ? '' : `<p class="muted pl-small">Retract rate: tick <b>Rapid retract</b> — the tool comes up in G0.</p>`}</div>
            <div class="panel pl-why"><h3>Why these numbers</h3><ul>${r.why.map((w) => `<li>${esc(w)}</li>`).join('')}${whyMore(r, s, P)}</ul>
              ${!r.perRev && (r.op === 'wall' || r.op === 'semi' || r.op === 'rough' || r.op === 'floor') ? cornerCalc(r, u) : ''}</div>
          </div>`;
        bindDetail(r);
      };
      const bindDetail = (r) => {
        root.querySelectorAll('[data-over]').forEach((inp) => inp.addEventListener('change', () => {
          const u = U(s), k = inp.dataset.over, v = inp.value === '' ? null : +inp.value;
          const o = { ...(s.over[r.op] || {}) };
          if (v == null || !(v > 0)) delete o[k];
          else o[k] = k === 'vc' ? u.vcIn(v) : u.lenIn(v);
          s.over = { ...s.over, [r.op]: o };
          render();
        }));
        root.querySelector('[data-reset]')?.addEventListener('click', () => { const o = { ...s.over }; delete o[r.op]; s.over = o; render(); });
        const cr = root.querySelector('#pl-corner');
        if (cr) {
          const out = root.querySelector('#pl-corner-out');
          const calcCorner = () => {
            const u = U(s), Rc = u.lenIn(+cr.value), rt = r.D / 2;
            if (!(Rc > 0)) { out.innerHTML = ''; return; }
            if (Rc <= rt) { out.innerHTML = `<b>Corner R${u.ld(Rc)} is not bigger than the tool radius (${u.ld(rt)}):</b> the tool wraps 180° or leaves the corner. Use a smaller tool for the corner, or ask for a bigger radius.`; return; }
            const Fc = (r.F * (Rc - rt)) / Rc, k = Rc / (Rc - rt);
            out.innerHTML = `Feed in that corner: <b>${u.fd(Fc)} ${u.fu}</b> for the same chip at the edge (the edge runs ×${fmt(k, 1)} faster than the centre). ${Rc < 1.2 * rt ? '<b>Tight:</b> under 1.2 × the tool radius the tool wraps close to 180° — expect chatter.' : 'Fine: over 1.2 × the tool radius.'}`;
          };
          cr.addEventListener('input', calcCorner); calcCorner();
        }
      };

      // ---------------- inputs
      // a new material: flutes follow it while they are still the default (3 in aluminium, 4 in steel…)
      const setMat = (id) => {
        const a = materials.find((x) => x.id === s.mat), b = materials.find((x) => x.id === id);
        if (a && b && +s.z === toolDefaults(s.type, a.iso).z) s.z = toolDefaults(s.type, b.iso).z;
        s.mat = id; s.over = {}; fill(); render();
      };
      const typeChange = (type) => {
        const m = materials.find((x) => x.id === s.mat);
        Object.assign(s, toolDefaults(type, m.iso), { type, over: {} });
        s.hole = 3 * s.D;
        if (type === 'tap') s.pitch = 0;
        s.op = TOOL_TYPES[type].ops.includes(s.op) ? s.op : TOOL_TYPES[type].ops[type === 'endmill' || type === 'bull' ? (type === 'bull' ? 0 : 2) : 0];
        fill(); render();
      };
      form.addEventListener('input', (e) => {
        const n = e.target.name; if (!n) return;
        const u = U(s), v = e.target.value;
        if (n === 'mat') { setMat(v); return; }
        if (n === 'toolMat') { s.toolMat = v; render(); return; }
        if (v === '' || !(+v >= 0)) return;
        const val = ['D', 'r', 'loc', 'stick', 'hole', 'pitch'].includes(n) ? u.lenIn(+v) : n === 'fmax' ? u.fIn(+v) : +v;
        if (n === 'D' && val > 0) {
          // flute length, stick-out and hole depth follow the Ø while they are still the defaults for the old Ø
          const iso = materials.find((x) => x.id === s.mat).iso, a = toolDefaults(s.type, iso, +s.D), b = toolDefaults(s.type, iso, val);
          for (const k of ['loc', 'stick']) if (Math.abs(+s[k] - a[k]) < 0.01) s[k] = b[k];
          if (Math.abs(+s.hole - 3 * +s.D) < 0.01) s.hole = 3 * val;
          fill();
        }
        s[n] = val;
        if (n === 'D') fill();
        if (n === 'D' || n === 'z') s.over = {};
        render();
      });
      form.addEventListener('change', () => fill());
      form.addEventListener('click', (e) => {
        const b = e.target.closest('[data-type],[data-unit],[data-rig]');
        if (!b) return;
        if (b.dataset.type && b.dataset.type !== s.type) typeChange(b.dataset.type);
        if (b.dataset.unit && b.dataset.unit !== s.unit) { s.unit = b.dataset.unit; fill(); render(); }
        if (b.dataset.rig) { s.rig = b.dataset.rig; fill(); render(); }
      });
      root.querySelector('.pl-prio-row').addEventListener('click', (e) => { const b = e.target.closest('[data-prio]'); if (!b) return; s.prio = b.dataset.prio; fill(); render(); });
      $('#pl-rows').addEventListener('click', (e) => {
        const b = e.target.closest('[data-op]'); if (!b) return;
        s.op = b.dataset.op; render();
        const d = $('#pl-detail'); if (d.getBoundingClientRect().top > innerHeight * 0.75) d.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
      });
      $('#pl-rows').addEventListener('keydown', (e) => {
        if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
        const bs = [...root.querySelectorAll('[data-op]')], i = bs.indexOf(document.activeElement); if (i < 0) return;
        e.preventDefault(); bs[(i + (e.key === 'ArrowDown' ? 1 : bs.length - 1)) % bs.length].focus();
      });
      // material search: names, ids and the other names (TA6V, AFNOR, EN, AMS)
      const sel = form.elements.mat, allOpts = sel.innerHTML;
      const norm = (x) => x.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[\s\-/.]/g, '');
      $('#pl-q').addEventListener('input', (e) => {
        const q = norm(e.target.value.trim());
        sel.innerHTML = allOpts;
        if (q) {
          sel.querySelectorAll('option').forEach((o) => { if (!norm(o.textContent + ' ' + o.value + ' ' + (o.dataset.aka || '')).includes(q)) o.remove(); });
          sel.querySelectorAll('optgroup').forEach((g) => { if (!g.children.length) g.remove(); });
        }
        if (sel.options.length && ![...sel.options].some((o) => o.value === s.mat)) { setMat(sel.options[0].value); sel.value = s.mat; }
        else sel.value = s.mat;
      });
      fill();
      render();
    },
  };
}

// ---------------------------------------------------------------------------------------------
// The Mastercam fields for one stage: [page, field, value, note].
function mcRows(r, s, u) {
  const L = (mm) => `${u.ld(mm)} ${u.lu}`, F = (v) => `${u.fd(v)} ${u.fu}`;
  const tool = r.perRev
    ? [['Tool', 'Spindle speed', `${fmt(r.n, 0)} rpm`], ['Tool', 'Feed rate', F(r.F), r.op === 'tap' ? `= rpm × pitch ${u.fz(r.fr)}` : `= ${u.fz(r.fr)} ${u.lu}/rev`], ['Tool', 'Plunge rate', F(r.F), 'same as the feed: whichever the post uses is right']]
    : [['Tool', 'Spindle speed', `${fmt(r.n, 0)} rpm`, `CS ${fmt(u.vc(r.vc), 0)} ${u.vu}`], ['Tool', 'Feed rate', F(r.F), `FPT ${u.fz(r.fz)} ${u.lu}`], ['Tool', 'Plunge rate', F(r.plunge), r.ownRamp ? 'moves in air, drop onto the stock' : 'the helix runs at this']];
  const stock = r.leave[0] || r.leave[1] ? [['Cut parameters', 'Stock to leave on walls', L(r.leave[0])], ['Cut parameters', 'Stock to leave on floors', L(r.leave[1])]] : [['Cut parameters', 'Stock to leave on walls / floors', '0']];
  const pct = `${fmt(r.aeR * 100, r.aeR < 0.1 ? 1 : 0)} %`;
  const M = {
    slot: [['Slot Mill', 'Ramp entry', 'on'], ['Depth cuts', 'Maximum rough step', L(r.ap)], ...stock],
    rough: [['Pocket › Roughing', 'Stepover percentage', pct, `= ${L(r.ae)}`], ['Pocket › Entry', 'Helix · Plunge angle', `${r.ramp}°`, 'entry feed: Plunge rate'], ['Depth cuts', 'Maximum rough step', L(r.ap)], ...stock],
    hem: [['Dynamic › Cut parameters', 'Stepover', pct, `Distance ${L(r.ae)}`], ['Depth cuts', 'Maximum rough step', L(r.ap), 'or off if the wall is shallower'], ['Entry method', 'Helix only · Plunge angle', `${r.ramp}°`], ['Entry feeds / speeds', 'Ramp feed rate', F(r.entry)], ...stock],
    rough3d: [['OptiRough / Area Roughing', 'Stepdown', L(r.ap)], ['Cut parameters', 'Stepover', pct, `= ${L(r.ae)}`], ['Planes / Stock', 'Stock to leave on drive', L(r.leave[0])]],
    semi: [['Contour', 'Stock to leave on walls', L(r.leave[0]), 'even skin for the finisher'], ['Depth cuts', 'Depth cuts', r.ap >= 2 * r.D ? 'off if the wall is under ' + L(r.ap) : 'off', 'one full-depth pass'], ['Lead In/Out', 'Arc', 'on', 'never straight into the wall']],
    wall: [['Contour', 'Stock to leave on walls', '0'], ['Multi Passes', 'Finish · Number / Spacing', `1 / ${L(r.ae)}`], ['Multi Passes', 'Spring pass', 'a 2nd finish pass, no stock', 'to check how your version writes it'], ['Depth cuts', 'Depth cuts', 'off', `full wall in one pass if under ${L(r.ap)}`], ['Lead In/Out', 'Arc', 'on', 'radius ≥ ½ Ø']],
    floor: [['Pocket › Roughing', 'Stepover percentage', pct, `= ${L(r.ae)}`], ['Depth cuts', 'Finish · Number / step', `1 / ${L(r.ap)}`], ['Cut parameters', 'Stock to leave on floors', '0']],
    semi3d: [['Scallop / Raster', 'Stepover', L(r.ae), `scallop ${fmt(r.scallop * 1000, 0)} µm`], ['Planes / Stock', 'Stock to leave on drive', L(r.leave[0])]],
    fin3d: [['Scallop / Raster', 'Stepover', L(r.ae)], ['Scallop / Raster', 'Scallop height', `${u.inch ? fmt(r.scallop / 25.4, 5) : fmt(r.scallop, 3)} ${u.lu}`, 'linked to the stepover'], ['Planes / Stock', 'Stock to leave on drive', '0']],
    steep3d: [['Waterline', 'Stepdown', L(r.ap), `scallop ${fmt(r.scallop * 1000, 0)} µm on a vertical wall`], ['Planes / Stock', 'Stock to leave on drive', '0']],
    face: [['Facing', 'Cutting method', 'Zigzag or One way'], ['Facing', 'Stepover', '70 %', `= ${L(r.ae)}`], ['Depth cuts', 'Maximum rough step', L(r.ap)], ['Facing', 'Stock to leave on floors', L(0.3)]],
    faceFin: [['Facing', 'Cutting method', 'One way', 'same pattern every pass'], ['Facing', 'Stepover', '70 %'], ['Depth cuts', 'Depth', L(r.ap), 'one pass'], ['Facing', 'Stock to leave on floors', '0']],
    spot: [['Drill', 'Cycle', 'Drill/Counterbore', 'G81, or G82 with a 0.2 s dwell'], ['Linking', 'Depth', `${L(r.D / 2 + 0.3)}`, `90° spot: ½ hole Ø + the chamfer you want (0.3 here)`]],
    drill: [['Drill', 'Cycle', 'Drill/Counterbore', 'G81'], ['Linking', 'Depth', L(r.depth), 'add the tip: 0.3 × Ø for 140°']],
    peck: [['Drill', 'Cycle', r.mat.iso === 'S' || r.mat.iso === 'M' ? 'Chip Break' : 'Peck Drill', r.mat.iso === 'S' || r.mat.iso === 'M' ? 'G73' : 'G83'], ['Drill', 'Peck', L(r.q), 'First peck and Subsequent peck'], ['Linking', 'Depth', L(r.depth)]],
    tap: [['Drill', 'Cycle', 'Tap', 'rigid tapping on (G84)'], ['Linking', 'Depth', L(r.depth), 'full thread + 2 pitches clear of the tap point']],
  };
  return [...tool, ...(M[r.op] || [])];
}

function whyMore(r, s, P) {
  const out = [];
  if (!r.perRev) {
    if (r.thin > 1.01 && r.op !== 'fin3d' && r.op !== 'semi3d' && r.op !== 'rough3d' && r.op !== 'face' && r.op !== 'faceFin') out.push(`FPT ${r.thin.toFixed(2)} × the chip you want: at ${fmt(r.aeR * 100, r.aeR < 0.1 ? 1 : 0)} % stepover the edge cuts a chip thinner than the feed per tooth (chip thinning), so you program more to get the chip you want.`);
    if (s.prio !== 'bal') out.push(`${P.name}: ${r.cls === 'rough' ? `Vc ×${P.vc}, chip ×${P.hex}, steps ×${P.ae}` : `chip ${Math.round(P.finHex * 100)} % of the roughing chip${r.scallop ? `, scallop ${fmt(P.scallop * 1000, 0)} µm` : ''}`}.`);
    if (r.ownRamp) out.push(`Plunge rate is ${Math.round(r.group.plunge * 100)} % of the feed: this toolpath ramps in on its own ramp feed (${Math.round(r.group.entry * 100)} % of F), so Plunge rate only covers moves in air.`);
    else if (r.op !== 'floor') out.push(`Plunge rate = ${Math.round(r.group.entry * 100)} % of the feed: the helix or ramp runs at it, and the tool cuts on its end and side at once on the way down.`);
    if (r.kw > 0.05) out.push(`Power: ${fmt(r.kw, 1)} kW at the spindle, from the metal removed (${fmt(r.mrr, 1)} cm³/min) × the cutting force of this material at a ${fmt(r.hm, 3)} mm chip (${fmt(r.kc, 0)} N/mm²).`);
  }
  return out.map((w) => `<li>${esc(w)}</li>`).join('');
}

function cornerCalc(r, u) {
  return `<div class="pl-corner"><label for="pl-corner"><b>Inside corner</b> — corner radius on the part <span class="muted">(${u.lu})</span></label><input class="input" id="pl-corner" type="number" step="any" min="0" inputmode="decimal" value="${+u.len(r.D * 0.6).toFixed(u.inch ? 3 : 1)}"><p id="pl-corner-out"></p></div>`;
}

// ---------------------------------------------------------------------------------------------
// Drawings
function figure(r) {
  if (r.op === 'semi3d' || r.op === 'fin3d') return scallopSvg(r);
  if (r.op === 'steep3d') return scallopSvg(r, true);
  if (r.op === 'rough3d') return leadSvg(r);
  if (r.perRev) return holeSvg(r);
  return cutSvg(r.aeR, r.thin, r.engageDeg);
}
function figCap(r) {
  if (r.op === 'semi3d' || r.op === 'fin3d') return `Side view across the passes: each pass of the ball leaves a ridge (scallop) between it and the next; the stepover sets its height.`;
  if (r.op === 'steep3d') return 'On a steep wall the ball cuts with its side: the stepdown between Z levels leaves the same scallop.';
  if (r.op === 'rough3d') return 'Side view: with the step-down under the corner radius, the edge meets the material at an angle and the chip gets thinner.';
  if (r.perRev) return r.op === 'tap' ? 'The tap advances one pitch per turn: feed and spindle are locked together.' : r.op === 'peck' ? 'Each peck goes down Q, then backs off to break or clear the chip.' : 'The drill point cuts; the flutes carry the chips out.';
  return 'Top view: the tool runs along the wall (climb, M03). Blue is the edge in the cut, amber the chip each tooth takes.';
}

// Top view of the cut: the tool runs +X along the wall (climb, M03), material below, engaged arc in blue and the chip in amber.
export function cutSvg(r, factor, engage) {
  const W = 360, H = 236, R = 66, cx = 140, cy = 96;
  const f = (n) => n.toFixed(1);
  const ae = Math.max(0.5, r * 2 * R), wallY = cy + R - ae;
  const t1 = Math.asin(Math.max(-1, Math.min(1, (wallY - cy) / R)));
  const a1 = [cx + R * Math.cos(t1), cy + R * Math.sin(t1)], a2 = [cx + R * Math.cos(Math.PI - t1), cy + R * Math.sin(Math.PI - t1)];
  const big = Math.PI - 2 * t1 > Math.PI ? 1 : 0;
  const sh = 14;
  const chip = `M${f(a1[0])},${f(a1[1])} A${R},${R} 0 ${big} 1 ${f(a2[0])},${f(a2[1])} L${f(a2[0] - sh)},${f(a2[1])} A${R},${R} 0 ${big} 0 ${f(a1[0] - sh)},${f(a1[1])} Z`;
  return `<svg class="tool-svg fv-cut" viewBox="0 0 ${W} ${H}" role="img" aria-label="Tool engagement ${Math.round(engage)} degrees">
    <path class="fv-stock" d="M10,${cy + R} H${cx} V${f(wallY)} H${W - 10} V${H - 8} H10 Z"/>
    <path class="fv-wall" d="M10,${cy + R} H${cx}"/>
    <circle class="fv-tool" cx="${cx}" cy="${cy}" r="${R}"/>
    <path class="fv-chip" d="${chip}"/>
    <path class="fv-arc" d="M${f(a1[0])},${f(a1[1])} A${R},${R} 0 ${big} 1 ${f(a2[0])},${f(a2[1])}"/>
    <path class="fv-spin" d="M${cx},${cy - 24} A24,24 0 1 1 ${cx - 22},${cy - 9}"/><path class="fv-spin" d="M${cx - 22},${cy - 9} l1,-7 M${cx - 22},${cy - 9} l6,3"/>
    <path class="fv-feed" d="M${cx - 34},14 h68 l-8,-5 M${cx + 34},14 l-8,5"/>
    <text class="fv-lab" x="${cx + 42}" y="18">feed</text>
    <g class="td-dim"><path d="M${cx + R + 16},${f(wallY)} V${cy + R} M${cx + R + 11},${f(wallY)} h10 M${cx + R + 11},${cy + R} h10"/><text x="${cx + R + 24}" y="${f((wallY + cy + R) / 2 + 4)}">ae ${r < 0.1 ? (r * 100).toFixed(1) : Math.round(r * 100)}%</text></g>
    <text class="fv-big" x="${W - 14}" y="44" text-anchor="end">${Math.round(engage)}°</text>
    <text class="fv-lab" x="${W - 14}" y="62" text-anchor="end">engaged</text>
    <text class="fv-lab" x="${W - 14}" y="78" text-anchor="end">chip ${(1 / factor).toFixed(2)}× fz</text>
  </svg>`;
}

// Ball mill passes side by side with the scallop between them. Drawn to an illustrative scale
// (a real 2 µm ridge would be invisible); the numbers are the real ones.
function scallopSvg(r, steep = false) {
  const W = 360, H = 236, R = 58, step = 0.78 * R, yS = 168, f = (n) => n.toFixed(1);
  const hPx = R - Math.sqrt(R * R - (step / 2) ** 2), cx0 = W / 2;
  const centres = [-4, -3, -2, -1, 0, 1, 2, 3, 4].map((k) => cx0 + k * step);
  let surf = '';
  centres.forEach((cx, i) => { const a = cx - step / 2, b = cx + step / 2; surf += `${i ? 'L' : 'M'}${f(a)},${f(yS - hPx)} A${R},${R} 0 0 0 ${f(b)},${f(yS - hPx)} `; });
  const left = 10, right = W - 10;
  return `<svg class="tool-svg fv-cut" viewBox="0 0 ${W} ${H}" role="img" aria-label="Scallop ${fmt(r.scallop * 1000, 0)} micrometres, ${steep ? 'stepdown' : 'stepover'} ${fmt(steep ? r.ap : r.ae, 2)} mm">
    <clipPath id="sc-clip"><rect x="10" y="0" width="${W - 20}" height="${H}"/></clipPath>
    <g clip-path="url(#sc-clip)"><path class="fv-stock" d="${surf} L${f(centres[8] + step)},${H - 8} L${f(centres[0] - step)},${H - 8} Z"/>
    ${centres.slice(3, 6).map((cx, i) => `<circle class="fv-tool" cx="${f(cx)}" cy="${f(yS - R)}" r="${R}" opacity="${i === 1 ? 0.95 : 0.25}"/>`).join('')}
    <path class="fv-arc" d="${surf}"/></g>
    <g class="td-dim">
      <path d="M${f(cx0 - step)},${yS + 18} H${f(cx0)} M${f(cx0 - step)},${yS + 12} v12 M${f(cx0)},${yS + 12} v12"/>
      <text x="${f(cx0 - step / 2)}" y="${yS + 38}" text-anchor="middle">${steep ? 'stepdown' : 'stepover'} ${fmt(steep ? r.ap : r.ae, 2)} mm</text>
      <path d="M${f(cx0 + step / 2 + 12)},${f(yS - hPx)} V${yS} M${f(cx0 + step / 2 + 6)},${f(yS - hPx)} h12 M${f(cx0 + step / 2 + 6)},${yS} h12"/>
    </g>
    <text class="fv-big" x="${W - 14}" y="40" text-anchor="end">${fmt(r.scallop * 1000, 0)} µm</text>
    <text class="fv-lab" x="${W - 14}" y="58" text-anchor="end">scallop (drawn bigger)</text>
    ${steep ? '<text class="fv-lab" x="14" y="24">turn it 90°: the wall</text>' : `<text class="fv-lab" x="14" y="24">Ø${fmt(r.D, 1)} ball cuts on Ø${fmt(r.Deff, 1)}</text>`}
  </svg>`;
}

// Bull nose seen from the side: step-down under the corner radius thins the chip.
function leadSvg(r) {
  // close-up of the corner: the corner radius is drawn 70 px, the step-down on the same scale
  const W = 360, H = 236, rr = 70, xr = 230, yb = 150, f = (n) => n.toFixed(1);
  const cr = r.cr || r.D * 0.1, apPx = Math.min(rr * 1.4, Math.max(5, (r.ap / cr) * rr));
  const yTop = yb - apPx, under = apPx < rr;
  const ex = under ? xr - rr + Math.sqrt(rr * rr - (rr - apPx) ** 2) : xr, ey = under ? yTop : yb - rr;
  return `<svg class="tool-svg fv-cut" viewBox="0 0 ${W} ${H}" role="img" aria-label="Corner radius R${fmt(cr, 1)}, step-down ${fmt(r.ap, 2)} mm, chip ${(r.lead || 1).toFixed(2)} times fz">
    <path class="fv-stock" d="M10,${yb} H${W - 10} V${H - 8} H10 Z" opacity="0.55"/>
    <path class="fv-stock" d="M${xr - rr},${yb} A${rr},${rr} 0 0 0 ${f(ex)},${f(ey)} ${under ? '' : `V${f(yTop)}`} H${W - 10} V${yb} Z"/>
    <path class="fv-tool" d="M10,14 H${xr} V${yb - rr} A${rr},${rr} 0 0 1 ${xr - rr},${yb} H10 Z"/>
    <path class="fv-arc" d="M${xr - rr},${yb} A${rr},${rr} 0 0 0 ${f(ex)},${f(ey)}"/>
    <path class="fv-feed" d="M${xr + 20},${yb - rr - 22} h56 l-8,-5 M${xr + 76},${yb - rr - 22} l-8,5"/>
    <g class="td-dim"><path d="M${W - 22},${f(yTop)} V${yb} M${W - 28},${f(yTop)} h12 M${W - 28},${yb} h12"/><text x="${W - 30}" y="${f(yTop - 6)}" text-anchor="end">ap ${fmt(r.ap, 2)}</text>
      <text x="${xr - rr - 10}" y="${yb - 14}" text-anchor="end">R${fmt(cr, 1)} corner</text></g>
    <text class="fv-big" x="14" y="${H - 30}">chip ×${(r.lead || 1).toFixed(2)}</text>
    <text class="fv-lab" x="14" y="${H - 12}">${under ? 'only the corner cuts: a thinner, wider chip' : 'step-down past the corner: full chip'}</text>
  </svg>`;
}

// Section through a hole: drill or tap, pecks marked.
function holeSvg(r) {
  const W = 360, H = 236, f = (n) => n.toFixed(1);
  const d = 56, cx = 150, top = 40, depthPx = r.op === 'spot' ? 30 : 150, bottom = top + depthPx;
  const pecks = r.op === 'peck' && r.q > 0 ? Math.max(1, Math.min(8, Math.floor(r.depth / r.q))) : 0;
  const marks = [];
  for (let i = 1; i <= pecks; i++) { const y = top + (depthPx * i) / (pecks + 1); marks.push(`<g class="td-dim"><path d="M${cx + d / 2 + 6},${f(y)} h18"/></g>`); }
  const threads = r.op === 'tap' ? Array.from({ length: 12 }, (_, i) => { const y = top + 8 + i * 11; return `<path class="fv-arc" d="M${cx - d / 2},${y} l-6,5 l6,5 M${cx + d / 2},${y} l6,5 l-6,5"/>`; }).join('') : '';
  return `<svg class="tool-svg fv-cut" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(r.name)}">
    <path class="fv-stock" d="M10,${top} H${cx - d / 2} V${bottom} L${cx},${bottom + (r.op === 'tap' ? 0 : 16)} L${cx + d / 2},${bottom} V${top} H${W - 10} V${H - 6} H10 Z"/>
    <path class="fv-tool" d="M${cx - d / 2 + 3},12 V${bottom - 2} L${cx},${bottom + (r.op === 'tap' ? 0 : 14)} L${cx + d / 2 - 3},${bottom - 2} V12 Z" opacity="0.9"/>
    ${threads}${marks.join('')}
    ${pecks ? `<text class="fv-lab" x="${cx + d / 2 + 30}" y="${top + depthPx / (pecks + 1) + 4}">peck ${fmt(r.q, 1)} mm</text>` : ''}
    <text class="fv-big" x="${W - 14}" y="44" text-anchor="end">${r.op === 'tap' ? `P ${fmt(r.fr, 2)}` : `${fmt(r.fr, 3)}`}</text>
    <text class="fv-lab" x="${W - 14}" y="62" text-anchor="end">${r.op === 'tap' ? 'mm per turn' : 'mm per rev'}</text>
  </svg>`;
}

// Spindle gauge: needle at the rpm you run, ghost at what the material wants, red past the machine max.
export function gaugeSvg(rpm, ideal, max, feed, metric) {
  const W = 360, H = 236, cx = 180, cy = 142, R = 112;
  const top = Math.max(max || 0, ideal, rpm) * 1.15 || 1000;
  const ang = (v) => Math.PI + Math.min(1, v / top) * Math.PI;
  const pt = (v, rr = R) => [cx + rr * Math.cos(ang(v)), cy + rr * Math.sin(ang(v))];
  const f = (n) => n.toFixed(1);
  const arc = (v0, v1, rr, cls) => { const a = pt(v0, rr), b = pt(v1, rr); return `<path class="${cls}" d="M${f(a[0])},${f(a[1])} A${rr},${rr} 0 0 1 ${f(b[0])},${f(b[1])}"/>`; };
  const ticks = [];
  for (let i = 0; i <= 10; i++) { const v = (top * i) / 10, a = pt(v, R + 4), b = pt(v, R - (i % 5 ? 6 : 12)); ticks.push(`<line class="fv-tick" x1="${f(a[0])}" y1="${f(a[1])}" x2="${f(b[0])}" y2="${f(b[1])}"/>`); }
  const nd = pt(rpm, R - 22), gh = pt(ideal, R - 22);
  const k = (v) => (v >= 10000 ? (v / 1000).toFixed(v >= 100000 ? 0 : 1) + 'k' : Math.round(v).toLocaleString('en-US'));
  return `<svg class="tool-svg fv-gauge" viewBox="0 0 ${W} ${H}" role="img" aria-label="Spindle ${Math.round(rpm)} rpm">
    ${arc(0, top, R, 'fv-track')}
    ${arc(0, Math.min(rpm, top), R, 'fv-val')}
    ${max > 0 && max < top ? arc(max, top, R, 'fv-red') : ''}
    ${ticks.join('')}
    <text class="fv-lab" x="${f(pt(0, R + 16)[0])}" y="${cy + 16}" text-anchor="middle">0</text>
    <text class="fv-lab" x="${f(pt(top, R + 16)[0])}" y="${cy + 16}" text-anchor="middle">${k(top)}</text>
    ${max > 0 ? `<text class="fv-lab fv-maxlab" x="${f(pt(max, R + 18)[0])}" y="${f(pt(max, R + 18)[1])}" text-anchor="middle">max ${k(max)}</text>` : ''}
    ${Math.abs(ideal - rpm) > 1 ? `<line class="fv-ghost" x1="${cx}" y1="${cy}" x2="${f(gh[0])}" y2="${f(gh[1])}"/>` : ''}
    <line class="fv-needle" x1="${cx}" y1="${cy}" x2="${f(nd[0])}" y2="${f(nd[1])}"/>
    <circle class="fv-hub" cx="${cx}" cy="${cy}" r="7"/>
    <text class="fv-big" x="${cx}" y="${cy + 46}" text-anchor="middle">${Math.round(rpm).toLocaleString('en-US')} <tspan class="fv-unit">rpm</tspan></text>
    <text class="fv-lab" x="${cx}" y="${cy + 68}" text-anchor="middle">feed ${Math.round(metric ? feed : feed / 25.4).toLocaleString('en-US')} ${metric ? 'mm/min' : 'IPM'}${Math.abs(ideal - rpm) > 1 ? ` · material wants ${Math.round(ideal).toLocaleString('en-US')}` : ''}</text>
  </svg>`;
}
