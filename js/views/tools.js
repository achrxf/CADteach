import { html, raw, store, fmt, esc } from '../util.js';
import { t } from '../i18n.js';
import { ui } from '../icons.js';
import { gcodes, words } from '../data/reference.js';
import { feeds } from './feeds.js';
import { xCard } from './home.js';

export function render(r) {
  const which = r.parts[1];
  if (which === 'feeds') return feeds(r.parts[2], r.parts.slice(3));
  if (which === 'gcode') return gcode(r);
  return {
    title: t('tools'),
    html: html`<h1 class="page-title">${t('tools')}</h1>
      <p class="lede">The sums you do between the CAM station and the machine, done for you.</p>
      <div class="x-grid" style="margin-top:22px">
        ${xCard('#/tools/feeds', ui.calc, t('feeds'), 'Every stage of a job, roughing to finishing and holes, with the numbers to type into Mastercam and why each one.')}
        ${xCard('#/tooling', ui.endmill, 'All things tools', 'Every Mastercam tool type, field by field, with standards, holders, inserts and cutting data.')}
        ${xCard('#/tools/gcode', ui.gcode, t('gcode'), 'Paste posted code and read what every line does, with warnings for risky blocks.')}
        ${xCard('#/fix', ui.fix, t('fix'), 'Symptom, cause, the field that fixes it.')}
        ${xCard('#/quiz', ui.check, 'Test yourself', 'Quizzes on every toolpath: problems at the machine, picking the toolpath, the fields.')}
        ${xCard('#/glossary', ui.book, t('glossary'), 'EN / FR shop vocabulary with drawings.')}
        ${xCard('#/cad', ui.part, 'Design (CAD)', 'Every ribbon tab explained, with the real panels.')}
        ${xCard('#/versions', ui.versions, 'Versions 2018–2026', 'What changed in each Mastercam release, and what is different in yours.')}
        ${xCard('#/saved', ui.saved, t('saved'), 'Your bookmarks and notes, with export and import.')}
      </div>`,
  };
}


// ---------------------------------------------------------------------------
const SAMPLE = `%
O1001 (BRACKET OP10)
(T1 | 10MM FLAT ENDMILL | H1)
G21
G0 G17 G40 G49 G80 G90
T1 M6
G0 G90 G54 X-12. Y-8. A0. S6000 M3
G43 H1 Z50. M8
Z2.
G1 Z-5. F400.
G41 D1 X0. Y-5. F1200.
G3 X5. Y0. R5.
G1 Y40.
X60.
Y0.
X0.
G40 G1 X-8. Y-8.
G0 Z50.
M5
M9
G91 G28 Z0.
(T2 - two deliberate mistakes below, see the warnings)
T2 M6
G0 G90 G54 X20. Y20. S2500 M3
G0 Z50.
G43 H3 Z50. M8
G99 G83 Z-24. R2. Q6. F250.
X40.
X60.
G80
M5
G91 G28 Z0.
M30
%`;

function explainLine(raw0, st) {
  let line = raw0.trim();
  const comments = [];
  line = line.replace(/\(([^)]*)\)/g, (_, c) => { comments.push(c); return ' '; });
  const semi = line.indexOf(';');
  if (semi >= 0) { comments.push(line.slice(semi + 1)); line = line.slice(0, semi); }
  if (line.trim() === '%') return { parts: ['Program start/end marker'], warn: [] };
  const toks = [...line.toUpperCase().matchAll(/([A-Z])\s*([-+]?\d*\.?\d+)/g)].map((m) => ({ l: m[1], v: m[2] }));
  const parts = [];
  const warn = [];
  const has = (code) => toks.some((x) => x.l === 'G' && +x.v === code);
  let motion = null;
  for (const tk of toks) {
    const code = tk.l + tk.v.replace(/^0+(?=\d)/, '');
    const code2 = tk.l + (tk.v.includes('.') ? tk.v : String(+tk.v).padStart(2, '0'));
    if (tk.l === 'G' || tk.l === 'M') {
      const d = gcodes[code2] || gcodes[code] || gcodes[tk.l + tk.v];
      parts.push(`<b>${esc(tk.l + tk.v)}</b> ${d ? esc(d) : '<span class="warn">unknown here — check your control manual</span>'}`);
      const n = +tk.v;
      if (tk.l === 'G') {
        if ([0, 1, 2, 3].includes(n)) { motion = n; st.motion = n; }
        if (n === 90) st.abs = true;
        if (n === 91) st.abs = false;
        if (n === 20) st.units = 'in';
        if (n === 21) st.units = 'mm';
        if ([73, 74, 76, 81, 82, 83, 84, 85, 86, 87, 89].includes(n)) { st.cycle = n; motion = 'cycle'; }
        if (n === 80) st.cycle = null;
        if (n === 41 || n === 42) st.comp = n;
        if (n === 40) st.comp = null;
        if (n === 43) { st.lengthComp = true; const h = toks.find((x) => x.l === 'H'); if (h && st.tool != null && +h.v !== st.tool) warn.push(`G43 H${h.v} but the active tool is T${st.tool} — wrong length offset?`); }
        if (n === 187) st.g187 = true;
        if (n === 28 && st.abs && !has(91)) warn.push('G28 in absolute mode moves through the given point in work coordinates first. Use G91 G28 Z0 to go straight up.');
      } else {
        if (n === 3 || n === 4) st.spindle = true;
        if (n === 5) st.spindle = false;
        if (n === 6) { st.lengthComp = false; st.toolChanged = true; st.tool = st.nextTool ?? st.tool; }
      }
    } else if (tk.l === 'N') {
      // line number, skip
    } else if (tk.l === 'O') parts.push(`<b>O${esc(tk.v)}</b> program number`);
    else {
      let d = words[tk.l] || 'word';
      if (st.cycle && tk.l === 'R') d = 'R plane — where the rapid stops and the feed starts';
      if (st.cycle && tk.l === 'Z') d = 'hole bottom';
      if (st.cycle && tk.l === 'Q') d = st.cycle === 76 ? 'shift away from the wall' : 'peck depth';
      if (st.cycle && tk.l === 'P') d = 'dwell at the bottom';
      if (!st.cycle && tk.l === 'R' && (st.motion === 2 || st.motion === 3)) d = 'arc radius';
      if (tk.l === 'H') d = 'tool length offset number';
      if (tk.l === 'D') d = 'cutter comp offset number';
      if (tk.l === 'F') d = `feed rate (${st.units === 'in' ? 'in/min' : 'mm/min'})`;
      parts.push(`<b>${esc(tk.l + tk.v)}</b> ${esc(d)}`);
      if (tk.l === 'F') st.feed = true;
      if (tk.l === 'T') st.nextTool = +tk.v;
      if (tk.l === 'T' && !toks.some((x) => x.l === 'M' && +x.v === 6)) parts[parts.length - 1] += ' (pre-selected for the next M6)';
    }
  }
  const moves = toks.some((x) => 'XYZ'.includes(x.l));
  if (moves && !motion && st.cycle && !has(80)) parts.push('<b>→</b> repeats the active canned cycle at this position');
  if (moves && (st.motion === 1 || st.motion === 2 || st.motion === 3) && !st.cycle) {
    if (!st.spindle) warn.push('Feed move with the spindle stopped.');
    if (!st.feed) warn.push('Feed move before any F word.');
  }
  if ((has(41) || has(42)) && (st.motion === 2 || st.motion === 3)) warn.push('Cutter comp switched on during an arc — most controls need a linear move (G1) to start G41/G42.');
  if (st.toolChanged && moves && toks.some((x) => x.l === 'Z') && !st.lengthComp && !has(43) && !has(28) && !has(53)) warn.push('Z move after a tool change without G43 H — the tool length is not applied.');
  if (has(83) || has(73)) { if (!toks.some((x) => x.l === 'Q')) warn.push('Peck cycle without a Q value.'); }
  st.g187 = false;
  return { parts, warn, comments };
}

function gcode(r) {
  const code = r.query.get('code');
  const saved = store.get('gcode', SAMPLE);
  const single = code ? (gcodes[code.toUpperCase()] || null) : null;
  return {
    title: t('gcode'),
    html: html`
      <h1 class="page-title">${t('gcode')}</h1>
      <p class="lede">Paste a program straight from your post (Fanuc or Haas style). Every line gets explained in plain words, and the risky ones get flagged before the machine finds them for you.</p>
      ${code ? html`<div class="panel" style="padding:14px 16px;margin-top:16px;max-width:640px"><div class="muted" style="font-size:var(--t-xs)">Code</div><div style="font-family:var(--f-head);font-size:var(--t-2xl);font-weight:600">${code.toUpperCase()}</div><p style="margin:0">${single || 'Not in the list — check your control manual.'}</p></div>` : ''}
      <div class="tool-grid" style="grid-template-columns:minmax(0,1fr)">
        <div>
          <label class="visually-hidden" for="gc-in">G-code</label>
          <textarea class="input" id="gc-in" spellcheck="false">${saved}</textarea>
          <div style="display:flex;gap:8px;margin-top:8px;flex-wrap:wrap">
            <button class="btn ghost" type="button" data-sample>Load sample program</button>
            <button class="btn ghost" type="button" data-clear>Clear</button>
          </div>
          <div class="gcode-out" id="gc-out"></div>
        </div>
      </div>`,
    mount(root) {
      const ta = root.querySelector('#gc-in');
      const out = root.querySelector('#gc-out');
      const run = () => {
        store.set('gcode', ta.value);
        const st = { abs: true, units: 'mm', motion: null, cycle: null, spindle: false, feed: false, lengthComp: false, toolChanged: false };
        const lines = ta.value.split(/\r?\n/).filter((l) => l.trim());
        if (!lines.length) { out.innerHTML = `<div class="empty">Paste a program above, or load the sample to see how it works.</div>`; return; }
        out.innerHTML = lines
          .slice(0, 1500)
          .map((l) => {
            const e = explainLine(l, st);
            const hl = esc(l)
              .replace(/\(([^)]*)\)/g, '<span class="tok-c">($1)</span>')
              .replace(/\b(G\d+\.?\d*)/gi, '<span class="tok-g">$1</span>')
              .replace(/\b(M\d+)/gi, '<span class="tok-m">$1</span>');
            const expl = [...e.parts, ...(e.comments || []).map((c) => `<span class="muted">Comment: ${esc(c.trim())}</span>`)].join('<br>');
            const w = e.warn.map((x) => `<div class="warn">⚠ ${esc(x)}</div>`).join('');
            return `<div class="gline"><code>${hl}</code><div class="exp">${expl || '<span class="muted">—</span>'}${w}</div></div>`;
          })
          .join('');
      };
      let tm;
      ta.addEventListener('input', () => { clearTimeout(tm); tm = setTimeout(run, 200); });
      root.querySelector('[data-sample]').addEventListener('click', () => { ta.value = SAMPLE; run(); });
      root.querySelector('[data-clear]').addEventListener('click', () => { ta.value = ''; run(); ta.focus(); });
      run();
    },
  };
}
