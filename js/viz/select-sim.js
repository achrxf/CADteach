// "How to select" simulator, laid out like Mastercam: a function panel on the left (Chaining,
// Chain Options, Toolpath Hole Definition or solid selection) and the graphics window on the
// right. You pick the geometry in the order Mastercam wants; wrong picks say why. After OK the
// toolpath a correct pick gives is played on the part (feed blue, rapid yellow, tool moving),
// in 2D or in 3D.
//
//   mountSelect(el, guide, scene, { opId, sceneId }) -> stop()

import { buildResult, solidFor, ents3d, faces3d } from './select-result.js';

const f2 = (n) => +n.toFixed(1);
const ptsD = (pts, closed) => 'M' + pts.map((p) => p.map(f2).join(',')).join('L') + (closed ? 'Z' : '');
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const ROLE_COL = { a: '#f07b00', b: '#c2185b', c: '#1e9e5a', d: '#7b3fe4' };
const VIEW = { revolve: 'Front', loft: 'Isometric' };
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

function panelKind(g) {
  if (/3D High Speed/i.test(g.dialog)) return 'hst';
  if (/surface selection/i.test(g.dialog)) return 'surf';
  if (/Chain Options/i.test(g.dialog)) return 'regions';
  if (/FBM/i.test(g.dialog)) return 'fbm';
  if (/Hole/i.test(g.dialog)) return 'holes';
  if (/Solid/i.test(g.dialog)) return 'solid';
  return 'chain';
}

export function mountSelect(el, guide, scene, opts = {}) {
  const S = scene, W = S.w || 420, H = S.h || 260;
  const kind = panelKind(guide);
  let k = 0, order = 0, msg = '', done = false, mode3d = false;
  const picked = new Map();
  let result = null, prog = 0, playing = false, raf = 0, v3 = null, v3loading = false;

  el.classList.add('ss', 'mc');
  el.innerHTML = `
    <div class="mc-panel">
      <div class="mc-ptitle"><span>${esc(guide.dialog)}</span></div>
      <div class="mc-pbody"></div>
      <div class="mc-say" aria-live="polite"></div>
      <div class="mc-pbtns"></div>
      <ol class="ss-steps"></ol>
    </div>
    <div class="mc-gfx">
      <svg class="ss-svg" viewBox="-36 -22 ${W + 72} ${H + 50}" role="img" aria-label="Graphics window: click the geometry to select it">
        <defs><linearGradient id="mcbg-${opts.opId}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9aa6b3"/><stop offset="1" stop-color="#f2f4f6"/></linearGradient><radialGradient id="mc-dome" cx=".42" cy=".4" r=".62"><stop offset="0" stop-color="#f1f3f5"/><stop offset=".7" stop-color="#cdd2d7"/><stop offset="1" stop-color="#9ea6ae"/></radialGradient></defs>
        <rect x="-60" y="-60" width="${W + 120}" height="${H + 120}" fill="url(#mcbg-${opts.opId})"/>
        <g class="ss-scene"></g><g class="ss-res"></g><g class="ss-gnomon"></g>
      </svg>
      <div class="mc-3d" hidden></div>
      <div class="mc-hint3d" hidden>${S.faces ? 'Click a face or a chain to select it' : 'Click an edge to select it'} · wheel-drag: rotate · Shift+wheel-drag: pan · wheel: zoom</div>
      <div class="mc-tools">
        <span class="mc-seg" role="group" aria-label="View"><button type="button" data-v="2d" aria-pressed="true">2D</button><button type="button" data-v="3d" aria-pressed="false">3D</button></span>
        <button type="button" class="mc-play" data-play hidden>▶ Play</button>
        <span class="mc-key" hidden><i class="f"></i>feed <i class="r"></i>rapid</span>
      </div>
      <div class="mc-status"><span>CPLANE: Top</span><span>TPLANE: Top</span><span>WCS: Top</span><span class="mc-sel">SELECTED ENTITIES: 0</span></div>
    </div>`;
  const $ = (s) => el.querySelector(s);
  const svg = $('svg'), sceneG = $('.ss-scene'), resG = $('.ss-res'), gnomon = $('.ss-gnomon');
  const pbody = $('.mc-pbody'), say = $('.mc-say'), pbtns = $('.mc-pbtns'), list = $('.ss-steps'), box3 = $('.mc-3d');
  const view = VIEW[opts.sceneId] || 'Top';
  gnomon.innerHTML = view === 'Top'
    ? `<g transform="translate(-24 ${H + 18})"><path d="M0,0H26" stroke="#d62828" stroke-width="2"/><path d="M0,0V-26" stroke="#2a9d47" stroke-width="2"/><text x="29" y="4" class="mc-ax" fill="#d62828">X</text><text x="-3" y="-30" class="mc-ax" fill="#2a9d47">Y</text></g><text x="${W + 30}" y="${H + 22}" text-anchor="end" class="mc-view">${view}</text>`
    : `<text x="${W + 30}" y="${H + 22}" text-anchor="end" class="mc-view">${view}</text>`;

  const step = () => guide.steps[k];
  // a scene shared by many guides (the 3D parts) draws its faces always, its chains only where this guide uses them
  const used = new Set(guide.steps.flatMap((st) => [...(st.pick || []), ...Object.keys(st.wrong || {})]));
  const shown = (id) => !S.faces || S.ents[id].face || used.has(id);
  const ent = (id) => S.ents[id];
  const roleName = (r) => (guide.roles || {})[r] || 'Chain';

  function orientPts(e, p) {
    let pts = e.pts.slice();
    if (e.closed) pts = [...pts.slice(p.start), ...pts.slice(0, p.start + 1)];
    if (p.rev) pts.reverse();
    return pts;
  }

  // ---------------------------------------------------------------- graphics window
  function drawScene() {
    const cur = step();
    const want = new Set(cur && cur.pick ? cur.pick.filter((id) => !picked.has(id)) : []);
    let o = S.decor || '', labs = '';
    // faces first (they are areas you click inside), then the lines and chains over them
    const order = Object.entries(S.ents).filter(([id]) => shown(id)).sort((a, b) => (b[1].face ? 1 : 0) - (a[1].face ? 1 : 0));
    for (const [id, e] of order) {
      const p = picked.get(id);
      const cls = ['ss-ent', e.face ? `ss-face ss-sh-${e.shade || 'top'}` : '', e.dash ? 'ss-dash' : '', e.point ? 'ss-pt' : '', p && !(e.face && done) ? 'ss-on' : '', !p && want.has(id) && msg ? 'ss-hint' : '', e.faint ? 'ss-faint' : '', done ? 'ss-done' : ''].join(' ');
      const col = p ? `style="--ssc:${ROLE_COL[p.role]}"` : '';
      const d = ptsD(e.pts, e.closed || e.face) + (e.holes || []).map((h) => ptsD(h, true)).join('');
      o += `<g class="${cls}" data-id="${id}" ${col}><path d="${d}" class="ss-hit"${e.holes ? ' fill-rule="evenodd"' : ''}/><path d="${d}" class="ss-line"${e.holes ? ' fill-rule="evenodd"' : ''}/></g>`;
      if (e.label && !done) labs += `<text x="${e.label[0]}" y="${e.label[1]}" class="ss-lab">${esc(e.label[2])}</text>`;
      if (e.face && p && !done) labs += `<text x="${e.at[0]}" y="${e.at[1] + 4}" text-anchor="middle" class="ss-num ss-fnum" style="--ssc:${ROLE_COL[p.role]}">${p.order}</text>`;
      if (e.face) continue;
      if (p && !e.noArrow && !done) {
        const pts = orientPts(e, p);
        const a = pts[0], b = pts[Math.min(3, pts.length - 1)], ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
        const tip = [a[0] + Math.cos(ang) * 24, a[1] + Math.sin(ang) * 24];
        o += `<g style="--ssc:${ROLE_COL[p.role]}"><path d="M${f2(a[0])},${f2(a[1])}L${f2(tip[0])},${f2(tip[1])}" class="ss-arrow"/>`
          + `<path d="M${f2(tip[0] + Math.cos(ang) * 9)},${f2(tip[1] + Math.sin(ang) * 9)}L${f2(tip[0] + Math.cos(ang + 2.6) * 8)},${f2(tip[1] + Math.sin(ang + 2.6) * 8)}L${f2(tip[0] + Math.cos(ang - 2.6) * 8)},${f2(tip[1] + Math.sin(ang - 2.6) * 8)}Z" class="ss-head"/>`
          + `<circle cx="${f2(a[0])}" cy="${f2(a[1])}" r="4" class="ss-start"/></g>`;
      }
      if (p && guide.numbers && !done) { const c = e.at || e.center || e.pts[0]; o += `<text x="${c[0] + 9}" y="${c[1] - 9}" class="ss-num">${p.order}</text>`; }
    }
    sceneG.innerHTML = o + labs;
    $('.mc-sel').textContent = `SELECTED ENTITIES: ${picked.size}`;
  }

  // the toolpath, drawn up to the current progress, with the tool on it
  let flat = null;
  function prepResult() {
    flat = []; let L = 0;
    for (const m of result.moves) for (let i = 1; i < m.p2.length; i++) {
      const a3 = m.p3[i - 1], b3 = m.p3[i];
      const l = Math.hypot(b3[0] - a3[0], b3[1] - a3[1], b3[2] - a3[2]) / (m.rapid ? 4 : 1);
      flat.push({ a: m.p2[i - 1], b: m.p2[i], rapid: m.rapid, L0: L, L1: L + l }); L += l;
    }
    flat.total = L || 1;
  }
  function drawResult() {
    if (!result) { resG.innerHTML = ''; return; }
    const Lnow = prog * flat.total;
    let feed = '', rap = '', tool = null;
    for (const s of flat) {
      if (s.L0 > Lnow) break;
      const u = Math.min(1, (Lnow - s.L0) / ((s.L1 - s.L0) || 1));
      const b = [s.a[0] + (s.b[0] - s.a[0]) * u, s.a[1] + (s.b[1] - s.a[1]) * u];
      const d = `M${f2(s.a[0])},${f2(s.a[1])}L${f2(b[0])},${f2(b[1])}`;
      if (s.rapid) rap += d; else feed += d;
      tool = b;
    }
    const r = result.tool.r, topView = (VIEW[opts.sceneId] || 'Top') === 'Top';
    resG.innerHTML = `<path d="${rap}" class="mc-rapid"/><path d="${feed}" class="mc-feed"/>`
      + (tool && prog < 1 ? (topView ? `<circle cx="${f2(tool[0])}" cy="${f2(tool[1])}" r="${r}" class="mc-tool"/><circle cx="${f2(tool[0])}" cy="${f2(tool[1])}" r="1.6" class="mc-toolc"/>` : `<circle cx="${f2(tool[0])}" cy="${f2(tool[1])}" r="3.2" class="mc-toolc"/>`) : '');
    v3?.setProgress(prog);
  }

  function play(from0 = true) {
    if (!result) return;
    cancelAnimationFrame(raf);
    if (from0 || prog >= 1) prog = 0;
    if (reduced()) { prog = 1; drawResult(); setPlay(); return; }
    playing = true; setPlay();
    const dur = 7000, t0 = performance.now() - prog * dur;
    const tick = (t) => { prog = Math.min(1, (t - t0) / dur); drawResult(); if (prog < 1 && playing) raf = requestAnimationFrame(tick); else { playing = false; setPlay(); } };
    raf = requestAnimationFrame(tick);
  }
  const setPlay = () => { const b = $('[data-play]'); b.hidden = !result; b.textContent = playing ? '❚❚ Pause' : prog >= 1 ? '↺ Replay' : '▶ Play'; $('.mc-key').hidden = !result; };

  // ---------------------------------------------------------------- 3D
  async function show3d(on) {
    mode3d = on;
    try { localStorage.setItem('cadteach:sel3d', on ? '1' : ''); } catch {}
    el.querySelectorAll('[data-v]').forEach((b) => b.setAttribute('aria-pressed', String((b.dataset.v === '3d') === on)));
    svg.style.visibility = on ? 'hidden' : ''; box3.hidden = !on;
    $('.mc-hint3d').hidden = !on || done;
    if (on && !v3 && !v3loading) {
      v3loading = true;
      try {
        const { mount3d } = await import('./select3d.js');
        const hex = (c) => parseInt(c.slice(1), 16);
        v3 = await mount3d(box3, {
          solid: result ? result.solid : solidFor(opts.opId, S, opts.sceneId), moves: result ? result.moves : [], tool: result?.tool,
          view: result?.view || (opts.sceneId === 'loft' ? 'oblique' : ''),
          ents3: Object.fromEntries(Object.entries(ents3d(opts.sceneId, S)).filter(([id]) => shown(id))), faces3: faces3d(opts.sceneId, S), roleCols: Object.fromEntries(Object.entries(ROLE_COL).map(([r, c]) => [r, hex(c)])),
          closed: Object.fromEntries(Object.entries(S.ents).map(([id, e]) => [id, !!e.closed])),
          noArrow: Object.fromEntries(Object.entries(S.ents).map(([id, e]) => [id, !!e.noArrow])),
          onHover: (id) => { const t = $('.mc-hint3d'); if (done) return; t.textContent = id ? `${(S.ents[id].label || [0, 0, S.ents[id].why ? S.ents[id].why.replace(/^(That is |A )|\.$/g, '') : id])[2]}: click to select` : `${S.faces ? 'Click a face or a chain' : 'Click an edge'} to select it · wheel-drag: rotate · Shift+wheel-drag: pan · wheel: zoom`; },
          onPick: (h) => {
            if (done) return;
            if (!h) { const cur = step(); if (cur && cur.pick) { msg = (S.faces ? 'Nothing there: click on a face or right on a chain. ' : 'Nothing there: click right on an edge or a line. ') + cur.say; draw(); } return; }
            const p2 = S.ents[h.id].face ? S.ents[h.id].at : S.ents[h.id].pts[h.idx] || S.ents[h.id].pts[0];
            click(h.id, p2[0], p2[1]);
          },
        });
        sync3d();
        v3.setProgress(prog);
      } catch { box3.innerHTML = '<p class="mc-no3d">3D needs WebGL.</p>'; }
      v3loading = false;
    }
  }
  const reset3d = () => { v3?.dispose(); v3 = null; if (mode3d) show3d(true); };

  // ---------------------------------------------------------------- function panel
  function drawPanel() {
    const cur = step();
    const roles = Object.keys(guide.roles || { a: 1 });
    const count = (r) => [...picked.values()].filter((p) => p.role === r).length;
    let o = '';
    if (kind === 'chain') {
      o += `<div class="mc-row"><span class="mc-lbl">Mode</span><span class="mc-chip on">Wireframe</span><span class="mc-chip">Solids</span></div>`
        + `<div class="mc-row"><span class="mc-lbl">Method</span><span class="mc-grid">${['Chain', 'Touch', 'Window', 'Polygon', 'Single', 'Area', 'Vector', 'Partial'].map((m, i) => `<span class="mc-chip ${i === 0 ? 'on' : ''}">${m}</span>`).join('')}</span></div>`;
      o += `<div class="mc-list"><div class="mc-lh">Chains selected</div>${[...picked.entries()].map(([id, p]) => `<div class="mc-li"><i style="background:${ROLE_COL[p.role]}"></i>${p.order}. ${esc(roleName(p.role))}${ent(id).closed ? ' (closed)' : ' (open)'}</div>`).join('') || '<div class="mc-li mc-none">None yet</div>'}</div>`;
    } else if (kind === 'regions') {
      const rows = [['a', 'Machining regions'], ['b', 'Avoidance regions'], ['-', 'Air regions'], ['-', 'Containment region']];
      o += `<div class="mc-regions">${rows.map(([r, t]) => { const active = cur && cur.pick && (cur.role || 'a') === r; return `<div class="mc-reg ${active ? 'on' : ''}"><span class="mc-arrow" aria-hidden="true">➤</span><span>${t}</span><b>${r === '-' ? 0 : count(r)}</b></div>`; }).join('')}</div>`
        + `<div class="mc-row"><span class="mc-lbl">Region strategy</span><label class="mc-radio"><input type="radio" checked disabled> Stay inside</label><label class="mc-radio"><input type="radio" disabled> From outside</label></div>`;
    } else if (kind === 'hst' || kind === 'surf') {
      const R = guide.roles || {};
      const rows = kind === 'hst'
        ? [['a', 'Model Geometry', 'Machining Geometry', 'faces'], ['b', 'Model Geometry', 'Avoidance Geometry', 'faces'], ['c', 'Toolpath Control', R.c && /Chain|Curves/.test(R.c) ? 'Curves' : 'Containment boundary', 'chains'], ['d', 'Cut Parameters', 'Center point', 'point']]
        : [['a', '', R.a || 'Drive surfaces', 'surfaces'], ['b', '', 'Check surfaces', 'surfaces'], ['c', '', R.c === 'Curves' ? 'Curves' : 'Containment', 'chains']];
      o += `<div class="mc-regions">${rows.filter(([r]) => kind === 'surf' || r !== 'd' || R.d).map(([r, pg, t, u]) => {
        const active = cur && cur.pick && (cur.role || 'a') === r;
        const lab = r === 'c' && R.b === 'Chain 1' ? 'Curves' : t;
        return `<div class="mc-reg ${active ? 'on' : ''}">${pg ? `<i class="mc-pg">${pg}</i>` : ''}<span class="mc-arrow" aria-hidden="true">➤</span><span>${lab} <em>${u}</em></span><b>${count(r) + (r === 'c' && R.b === 'Chain 1' ? count('b') : 0)}</b></div>`;
      }).join('')}</div>`;
      if (kind === 'hst') o += `<table class="mc-holes mc-mg"><thead><tr><th>Name</th><th>Entities</th><th>Wall</th><th>Floor</th></tr></thead><tbody><tr><td><i style="background:#2bb24c"></i>machining</td><td>${count('a')}</td><td>0.0</td><td>0.0</td></tr>${R.b && R.b !== 'Chain 1' ? `<tr><td><i style="background:#d62828"></i>avoidance</td><td>${count('b')}</td><td>0.0</td><td>0.0</td></tr>` : ''}</tbody></table>`;
    } else if (kind === 'holes') {
      o += `<div class="mc-row"><span class="mc-lbl">Select</span><span class="mc-chip on">Arcs / points</span><span class="mc-chip">Solid holes</span></div>`
        + `<table class="mc-holes"><thead><tr><th>#</th><th>Type</th><th>X</th><th>Y</th></tr></thead><tbody>${[...picked.entries()].sort((a, b) => a[1].order - b[1].order).map(([id, p]) => { const c = ent(id).center || ent(id).pts[0]; return `<tr><td>${p.order}</td><td>Arc</td><td>${f2(c[0] - 20)}</td><td>${f2(240 - c[1])}</td></tr>`; }).join('') || '<tr><td colspan="4" class="mc-none">No features yet</td></tr>'}</tbody></table>`;
    } else if (kind === 'fbm') {
      o += `<div class="mc-row"><span class="mc-lbl">Detect</span><span class="mc-chip on">Solid: Plate</span></div>`
        + `<div class="mc-list"><div class="mc-lh">Features found</div>${[...picked.keys()].map((id, i) => `<div class="mc-li"><i style="background:${ROLE_COL.a}"></i>☑ ${i + 1}. ${esc((ent(id).label || [0, 0, ent(id).why ? ent(id).why.replace(/^(That is |A )|\.$/g, '') : id])[2])}</div>`).join('') || '<div class="mc-li mc-none">Press Detect</div>'}</div>`;
    } else {
      o += `<div class="mc-row"><span class="mc-lbl">Select</span><span class="mc-chip on">Edge</span><span class="mc-chip">Face</span><span class="mc-chip">Loop</span></div>`
        + `<div class="mc-list"><div class="mc-lh">Edges selected</div>${[...picked.keys()].map((id, i) => `<div class="mc-li"><i style="background:${ROLE_COL.a}"></i>${i + 1}. ${esc((ent(id).label || [0, 0, id])[2])}</div>`).join('') || '<div class="mc-li mc-none">None yet</div>'}</div>`;
    }
    if (done && result) o += `<div class="mc-result"><b>Toolpath generated</b><span>${esc(result.note)}</span></div>`;
    pbody.innerHTML = o;

    say.textContent = msg || (cur ? cur.say : guide.finish);
    say.className = 'mc-say' + (msg ? ' bad' : done ? ' ok' : '');
    const needRev = kind === 'chain' || kind === 'regions' || ((kind === 'hst' || kind === 'surf') && [...picked.keys()].some((id) => !ent(id).face && !ent(id).noArrow));
    pbtns.innerHTML = done
      ? `<button type="button" class="mc-btn" data-ss="reset">Start over</button>`
      : `<button type="button" class="mc-btn ok" data-ss="OK" title="OK">✓ OK</button>`
        + `<button type="button" class="mc-btn x" data-ss="reset" title="Cancel and start over">✗</button>`
        + (needRev ? `<button type="button" class="mc-btn" data-ss="Reverse" ${picked.size ? '' : 'disabled'}>⇄ Reverse</button>` : '')
        + (cur && cur.btn === 'Window' ? `<button type="button" class="mc-btn" data-ss="Window">⬚ Window</button>` : '')
        + (cur && cur.auto ? `<button type="button" class="mc-btn" data-ss="${esc(cur.btn)}">⌕ ${esc(cur.btn)}</button>` : '');
    list.innerHTML = guide.steps.map((s, i) => `<li class="${i < k || done ? 'done' : i === k ? 'cur' : ''}">${esc(s.short || s.say)}</li>`).join('');
  }

  const hintSet = () => { const cur = step(); return new Set(msg && cur && cur.pick ? cur.pick.filter((id) => !picked.has(id)) : []); };
  const sync3d = () => v3?.setState({ picked: new Map(picked), hint: hintSet(), done });
  const draw = () => { drawScene(); drawPanel(); sync3d(); };
  function finish() {
    done = true; msg = '';
    try { result = buildResult(opts.opId, S, Object.fromEntries(picked)); } catch (e) { result = null; }
    if (result) { prepResult(); reset3d(); }
    draw(); setPlay(); play(true);
    $('.mc-hint3d').hidden = true;
  }
  const next = () => { k++; msg = ''; if (k >= guide.steps.length) finish(); else { draw(); } };

  function click(id, x, y) {
    const cur = step();
    if (done || !cur) return;
    if (!cur.pick) { msg = cur.btn === 'OK' ? 'All picked: press OK.' : cur.btn ? `Press ${cur.btn} first.` : ''; draw(); return; }
    if (picked.has(id)) { msg = 'Already selected. ' + cur.say; draw(); return; }
    if (!cur.pick.includes(id)) { const e = ent(id); msg = (cur.wrong && cur.wrong[id]) || (e && e.why ? `${e.why} ${cur.short || cur.say}.`.replace('..', '.') : `Not this one. ${cur.say}`); draw(); return; }
    const e = ent(id);
    let start = 0;
    if (e.closed && e.pts) { let best = 1e9; e.pts.forEach((p, i) => { const d = Math.hypot(p[0] - x, p[1] - y); if (d < best) { best = d; start = i; } }); }
    let rev = !!e.rev;
    if (!e.closed && e.pts && !e.noArrow) {
      const a = e.pts[0], b = e.pts[e.pts.length - 1];
      rev = Math.hypot(b[0] - x, b[1] - y) < Math.hypot(a[0] - x, a[1] - y);
      if (cur.sameDir) { const prev = [...picked.values()].pop(); if (prev && prev.rev !== rev) { msg = 'Its arrow would run the other way from the chain before. Click near the other end.'; draw(); return; } }
    }
    picked.set(id, { role: cur.role || 'a', order: ++order, start, rev });
    msg = '';
    if (cur.all && cur.pick.some((i) => !picked.has(i))) { draw(); return; }
    next();
  }

  const toPoint = (ev) => { const pt = svg.createSVGPoint(); pt.x = ev.clientX; pt.y = ev.clientY; return pt.matrixTransform(svg.getScreenCTM().inverse()); };
  const onSvg = (ev) => {
    if (done) return;
    const g = ev.target.closest('[data-id]'), p = toPoint(ev);
    if (!g) { const cur = step(); if (cur && cur.pick) { msg = (S.faces ? 'Nothing there: click on a face or right on a chain. ' : 'Nothing there: click right on a line or arc. ') + cur.say; draw(); } return; }
    click(g.dataset.id, p.x, p.y);
  };
  const onBtn = (ev) => {
    const vw = ev.target.closest('[data-view]');
    if (vw) { v3?.view(vw.dataset.view); return; }
    const v = ev.target.closest('[data-v]');
    if (v) { show3d(v.dataset.v === '3d'); return; }
    if (ev.target.closest('[data-play]')) { if (playing) { playing = false; cancelAnimationFrame(raf); setPlay(); } else play(prog >= 1); return; }
    const b = ev.target.closest('[data-ss]');
    if (!b) return;
    const a = b.dataset.ss, cur = step();
    if (a === 'reset') { cancelAnimationFrame(raf); playing = false; k = 0; order = 0; msg = ''; done = false; result = null; prog = 0; picked.clear(); resG.innerHTML = ''; reset3d(); draw(); setPlay(); return; }
    if (done || !cur) return;
    if (a === 'Reverse') {
      const last = [...picked.values()].pop();
      if (last) last.rev = !last.rev;
      if (cur.btn === 'Reverse') { next(); return; }
      draw(); return;
    }
    if (cur.auto && a === cur.btn) { cur.auto.forEach((id) => { if (!picked.has(id)) picked.set(id, { role: cur.role || 'a', order: ++order, start: 0 }); }); next(); return; }
    if (a === 'Window' && cur.btn === 'Window') { cur.pick.forEach((id) => { if (!picked.has(id)) picked.set(id, { role: cur.role || 'a', order: ++order, start: 0 }); }); next(); return; }
    if (a === 'OK') {
      if (cur.btn === 'OK') { next(); return; }
      if (cur.btn === 'Reverse') { msg = 'Not yet: check the arrow. ' + cur.say; draw(); return; }
      msg = `Not yet: ${cur.short || cur.say}`; draw();
    }
  };
  svg.addEventListener('click', onSvg);
  el.addEventListener('click', onBtn);
  draw(); setPlay();
  try { if (localStorage.getItem('cadteach:sel3d') === '1') show3d(true); } catch {}
  return () => { cancelAnimationFrame(raf); v3?.dispose(); svg.removeEventListener('click', onSvg); el.removeEventListener('click', onBtn); el.innerHTML = ''; el.classList.remove('mc'); };
}
