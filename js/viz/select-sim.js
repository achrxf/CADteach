// "How to select" simulator: a small drawing where you pick the geometry for a toolpath in the
// right order, the way you would in Mastercam. Each step says what to click; the drawing reacts
// (picked chain lights up in the colour of its role, start point and direction arrow appear,
// Reverse flips it), and a wrong click explains why.
//
//   mountSelect(el, guide, scene) -> stop()
// guide.steps: [{ say, pick?: [ids], all?: true (pick every id, any order), role?, btn?, done? }]

const NS = 'http://www.w3.org/2000/svg';
const f2 = (n) => +n.toFixed(1);
const ptsD = (pts, closed) => 'M' + pts.map((p) => p.map(f2).join(',')).join('L') + (closed ? 'Z' : '');

export function mountSelect(el, guide, scene) {
  const S = scene;
  let k = 0;                 // current step
  const picked = new Map();  // id -> { role, order, start, rev }
  let order = 0, msg = '';

  el.classList.add('ss');
  el.innerHTML = `
    <div class="ss-top">
      <div class="ss-dialog"><b>${guide.dialog}</b><span>${guide.where}</span></div>
      <div class="ss-legend"></div>
    </div>
    <svg class="ss-svg" viewBox="0 0 ${S.w || 420} ${S.h || 260}" role="img" aria-label="Drawing to pick geometry on"></svg>
    <p class="ss-say" aria-live="polite"></p>
    <div class="ss-btns"></div>
    <ol class="ss-steps"></ol>`;
  const svg = el.querySelector('svg'), say = el.querySelector('.ss-say'), btns = el.querySelector('.ss-btns'), list = el.querySelector('.ss-steps'), legend = el.querySelector('.ss-legend');

  const roles = guide.roles || { a: 'Picked' };
  legend.innerHTML = Object.entries(roles).map(([r, t]) => `<span class="ss-key ss-r-${r}"><i></i>${t}</span>`).join('');

  const step = () => guide.steps[k];
  const ent = (id) => S.ents[id];

  function draw() {
    const cur = step();
    const want = new Set(cur && cur.pick ? cur.pick.filter((id) => !picked.has(id)) : []);
    let o = S.decor || '';
    for (const [id, e] of Object.entries(S.ents)) {
      const p = picked.get(id);
      const cls = ['ss-ent', 'ss-' + (e.kind || 'chain'), p ? 'ss-on ss-r-' + p.role : '', !p && want.has(id) && msg ? 'ss-hint' : '', e.faint ? 'ss-faint' : ''].join(' ');
      if (e.kind === 'point') o += `<g class="${cls}" data-id="${id}"><circle cx="${e.at[0]}" cy="${e.at[1]}" r="10" class="ss-hit"/><path d="M${e.at[0] - 5},${e.at[1]}h10M${e.at[0]},${e.at[1] - 5}v10" class="ss-line"/></g>`;
      else {
        const d = ptsD(e.pts, e.closed);
        o += `<g class="${cls}" data-id="${id}"><path d="${d}" class="ss-hit"/><path d="${d}" class="ss-line"/></g>`;
      }
      if (e.label) o += `<text x="${e.label[0]}" y="${e.label[1]}" class="ss-lab">${e.label[2]}</text>`;
      if (p && e.pts && !e.noArrow) {
        // start point and direction arrow
        let pts = e.pts.slice();
        if (e.closed) pts = [...pts.slice(p.start), ...pts.slice(0, p.start + 1)];
        if (p.rev) pts.reverse();
        const [a, b] = [pts[0], pts[Math.min(3, pts.length - 1)]];
        const ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
        const tip = [a[0] + Math.cos(ang) * 22, a[1] + Math.sin(ang) * 22];
        o += `<circle cx="${f2(a[0])}" cy="${f2(a[1])}" r="4.5" class="ss-start"/>`;
        o += `<path d="M${f2(a[0])},${f2(a[1])}L${f2(tip[0])},${f2(tip[1])}" class="ss-arrow ss-r-${p.role}"/>`;
        o += `<path d="M${f2(tip[0] + Math.cos(ang) * 8)},${f2(tip[1] + Math.sin(ang) * 8)}L${f2(tip[0] + Math.cos(ang + 2.5) * 8)},${f2(tip[1] + Math.sin(ang + 2.5) * 8)}L${f2(tip[0] + Math.cos(ang - 2.5) * 8)},${f2(tip[1] + Math.sin(ang - 2.5) * 8)}Z" class="ss-head ss-r-${p.role}"/>`;
      }
      if (p && guide.numbers) {
        const c = e.at || e.center || e.pts[0];
        o += `<text x="${c[0] + 9}" y="${c[1] - 9}" class="ss-num">${p.order}</text>`;
      }
    }
    svg.innerHTML = o;

    say.textContent = msg || (cur ? cur.say : guide.finish);
    say.classList.toggle('ss-bad', !!msg);
    say.classList.toggle('ss-ok', !cur);
    btns.innerHTML = (cur && cur.btn ? `<button type="button" class="btn sm" data-ss="${cur.btn}">${cur.btn}</button>` : '')
      + (cur && cur.alt ? `<button type="button" class="btn ghost sm" data-ss="${cur.alt}">${cur.alt}</button>` : '')
      + `<button type="button" class="btn ghost sm" data-ss="reset">Start over</button>`;
    list.innerHTML = guide.steps.map((s, i) => `<li class="${i < k ? 'done' : i === k ? 'cur' : ''}">${s.short || s.say}</li>`).join('');
  }

  const next = () => { k++; msg = ''; draw(); };

  function click(id, x, y) {
    const cur = step();
    if (!cur) return;
    if (!cur.pick) { msg = cur.btn ? `Press ${cur.btn} first.` : ''; draw(); return; }
    if (picked.has(id)) { msg = 'Already picked. ' + cur.say; draw(); return; }
    if (!cur.pick.includes(id)) {
      const e = ent(id);
      msg = (cur.wrong && cur.wrong[id]) || (e && e.why) || `Not this one. ${cur.say}`;
      draw(); return;
    }
    const e = ent(id);
    let start = 0;
    if (e.closed && e.pts) { let best = 1e9; e.pts.forEach((p, i) => { const d = Math.hypot(p[0] - x, p[1] - y); if (d < best) { best = d; start = i; } }); }
    let rev = !!e.rev;
    if (!e.closed && e.pts && !e.noArrow) {
      // an open chain runs away from the end you click near
      const a = e.pts[0], b = e.pts[e.pts.length - 1];
      rev = Math.hypot(b[0] - x, b[1] - y) < Math.hypot(a[0] - x, a[1] - y);
      if (cur.sameDir) {
        const prev = [...picked.values()].pop();
        if (prev && prev.rev !== rev) { msg = 'Its arrow would run the other way from the chain before. Click near the other end.'; draw(); return; }
      }
    }
    picked.set(id, { role: cur.role || 'a', order: ++order, start, rev });
    msg = '';
    if (cur.all && cur.pick.some((i) => !picked.has(i))) { draw(); return; }
    next();
  }

  const toPoint = (ev) => { const pt = svg.createSVGPoint(); pt.x = ev.clientX; pt.y = ev.clientY; return pt.matrixTransform(svg.getScreenCTM().inverse()); };
  const onSvg = (ev) => {
    const g = ev.target.closest('[data-id]');
    const p = toPoint(ev);
    if (!g) { const cur = step(); if (cur && cur.pick) { msg = 'Nothing there: click right on a line or arc. ' + cur.say; draw(); } return; }
    click(g.dataset.id, p.x, p.y);
  };
  const onBtn = (ev) => {
    const b = ev.target.closest('[data-ss]');
    if (!b) return;
    const a = b.dataset.ss, cur = step();
    if (a === 'reset') { k = 0; order = 0; msg = ''; picked.clear(); draw(); return; }
    if (!cur) return;
    if (a === 'Reverse' || a === cur.alt && cur.altRev) { const last = [...picked.values()].pop(); if (last) last.rev = !last.rev; }
    if (a === cur.btn && cur.btn === 'Window') cur.pick.forEach((id) => { if (!picked.has(id)) picked.set(id, { role: cur.role || 'a', order: ++order, start: 0 }); });
    if (a === cur.btn) next(); else draw();
  };
  svg.addEventListener('click', onSvg);
  btns.addEventListener('click', onBtn);
  draw();
  return () => { svg.removeEventListener('click', onSvg); btns.removeEventListener('click', onBtn); el.innerHTML = ''; };
}
