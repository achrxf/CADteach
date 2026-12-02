// "Your STEP parts": the parts from the user's own 2D PRACTICE folder. Each one opens in a 3D
// viewer; the features found on the solid are listed with the toolpath that cuts them and a link
// to how you select that geometry in Mastercam, and a suggested program order is built from them.
import { html, raw } from '../util.js';
import { nm } from '../i18n.js';
import { opById } from '../data/index.js';
import { stepParts } from '../data/step-parts.js';
import { levels } from '../data/practice.js';

const byId = Object.fromEntries(stepParts.map((p) => [p.id, p]));
const fmt = (n) => (+(+n).toFixed(2)).toString();
const STD = [3, 4, 5, 6, 8, 10, 12, 16, 20];
const fit = (max) => [...STD].reverse().find((d) => d <= max) || 2;

const KIND = {
  top: ['Facing', 'top'], step: ['Open steps', 'steps'], pocket: ['Pockets', 'pockets'], slot: ['Slots', 'slots'],
  outside: ['Outside', 'outside'], dish: ['Dishes', 'dish'], dome: ['Domes', 'dome'], freeform: ['3D shapes', 'freeform'],
  hole: ['Holes', 'holes'], chamfer: ['Chamfers', 'chamfers'], round: ['Rounded edges', 'rounds'], engrave: ['Engraving', 'engrave'], walls: ['Other walls', 'walls'],
};
const ORDER = ['top', 'step', 'pocket', 'slot', 'outside', 'dish', 'dome', 'freeform', 'round', 'hole', 'chamfer', 'engrave', 'walls'];

const opLink = (id) => (opById[id] ? html`<a class="op-chip" data-group="${opById[id].group}" href="#/op/${id}">${nm(opById[id])}</a>` : '');
const selLink = (id) => (opById[id] ? html`<a class="sel-link" href="#/op/${id}/select">How to select it</a>` : '');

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

export function list() {
  return {
    title: 'Your STEP parts',
    html: html`
      <h1 class="page-title">Your STEP parts</h1>
      <p class="lede">The 15 parts from your 2D PRACTICE folder. Open one: turn it in 3D, tap a feature to see which toolpath cuts it and how you select it in Mastercam, and follow the suggested program order.</p>
      <div class="part-grid big sp-grid">
        ${stepParts.map((p) => {
          const k = (kind) => p.features.filter((f) => f.kind === kind).reduce((a, f) => a + (f.count || 1), 0);
          const ops = [...new Set(plan(p).map((s) => s.op))];
          return html`<a class="part-card sp-card" href="#/myparts/${p.id}">
            <img src="img/step-parts/${p.id}.png" alt="" loading="lazy" width="520" height="400">
            <span class="part-body">
              <span class="part-name">P${p.n} · ${p.name}</span>
              <span class="muted">${p.blurb}</span>
              <span class="part-meta">${fmt(p.size[0])} × ${fmt(p.size[1])} × ${fmt(p.size[2])} mm · ${k('hole')} holes · ${k('pocket') + k('step') + k('slot')} pockets/steps · ${ops.length} toolpaths</span>
            </span>
          </a>`;
        })}
      </div>`,
  };
}

// One of the user's 15 parts: a job card like the other practice parts, then the 3D viewer
// (viewer/index.html, the one from the practice-parts chat) in a machine screen.
function viewer(n) {
  const part = stepParts.find((p) => p.n === n) || stepParts[0];
  const idx = stepParts.indexOf(part), prev = stepParts[idx - 1], next = stepParts[idx + 1];
  const steps = plan(part), ops = [...new Set(steps.map((s) => s.op))];
  const [X, Y, H] = part.size;
  const file = `Part${part.n}_${part.name.replace(/[^A-Za-z0-9]+/g, '_')}.step`;
  return {
    title: `Part ${part.n} · ${part.name}`,
    html: html`
      <div class="crumbs"><a href="#/practice">Practice parts</a> › <a href="#/practice" data-jump="your-parts">Your 15 parts</a> › ${levels[part.level]}</div>
      <section class="machine part-head sp-job" data-group="${opById[ops[1] || ops[0]]?.group || 'standard'}">
        <div class="machine-bar"><span class="lamp" aria-hidden="true"></span><span>Job card · Part ${part.n} of ${stepParts.length}</span><span class="machine-bar-r">${levels[part.level]}${part.test ? ' · test' : ''}</span></div>
        <div class="machine-body sp-job-body">
          <div>
            <h1>Part ${part.n} · ${part.name}</h1>
            <p class="summary">${part.blurb}${part.test ? ' This one is a test: decide the toolpaths yourself before you open the suggested program.' : ''}</p>
            <span class="op-chips">${ops.map((o) => html`<a class="op-chip" data-group="${opById[o].group}" href="#/op/${o}">${nm(opById[o])}</a>`)}</span>
            <dl class="counters job">
              <div><dt>Size mm</dt><dd>${fmt(X)} × ${fmt(Y)} × ${fmt(H)}</dd></div>
              <div><dt>Material</dt><dd>${part.mat}</dd></div>
            </dl>
            <div class="head-actions">
              <a class="btn btn-cycle" href="parts/user/${part.id}.step" download="${file}"><span class="cycle-dot" aria-hidden="true"></span>Download STEP</a>
              <a class="btn ghost" href="#/myparts/${part.id}/plan">Feature finder and program</a>
              <a class="btn ghost" href="viewer/index.html#part-${part.n}" target="_blank" rel="noopener">Full screen ↗</a>
            </div>
          </div>
          <div class="screen sp-job-thumb"><img src="img/step-parts/${part.id}.png" alt="Part ${part.n} in 3D" width="520" height="400"></div>
        </div>
      </section>
      <section class="machine sp-screen">
        <div class="machine-bar"><span class="lamp" aria-hidden="true"></span><span>3D viewer</span><span class="machine-bar-r">Wheel-drag rotate · Shift+wheel-drag pan · wheel zoom · Alt+1 Top · Alt+7 Iso</span></div>
        <iframe class="sp-frame" src="viewer/index.html#part-${part.n}" title="3D viewer of Part ${part.n}" allow="fullscreen"></iframe>
      </section>
      <nav class="pager sp-pager">
        ${prev ? html`<a href="#/myparts/${prev.id}"><small>‹ Previous</small>Part ${prev.n} · ${prev.name}</a>` : html`<span></span>`}
        ${next ? html`<a href="#/myparts/${next.id}" class="nx"><small>Next ›</small>Part ${next.n} · ${next.name}</a>` : ''}
      </nav>`,
    mount(root) {
      const onClick = (e) => { const a = e.target.closest('[data-jump]'); if (a) { e.preventDefault(); location.hash = '#/practice'; setTimeout(() => document.getElementById(a.dataset.jump)?.scrollIntoView(), 120); } };
      root.addEventListener('click', onClick);
      return () => root.removeEventListener('click', onClick);
    },
  };
}

export function render(r) {
  const id = r.parts[1];
  if (!id || r.parts[2] !== 'plan') return viewer(+(id || 'part1').replace('part', '') || 1);
  const part = byId[id];
  if (!part) return { title: 'Not found', html: html`<p class="empty">No part called “${id}”. <a href="#/myparts">All your parts</a></p>` };
  const steps = plan(part);
  const [X, Y, H] = part.size;
  const feats = part.features.map((f, i) => ({ ...f, i })).sort((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind));
  const idx = stepParts.indexOf(part);
  const prev = stepParts[idx - 1], next = stepParts[idx + 1];
  return {
    title: `${part.name} — your parts`,
    html: html`
      <div class="crumbs"><a href="#/practice">Practice parts</a> › <a href="#/myparts/${part.id}">Part ${part.n} · ${part.name}</a> › Feature finder</div>
      <section class="machine part-head sp-head" data-group="standard">
        <div class="machine-bar"><span class="lamp" aria-hidden="true"></span><span>${part.file}</span><span class="machine-bar-r">P${part.n} of ${stepParts.length}</span></div>
        <div class="machine-body sp-body">
          <div class="sp-left">
            <h1>${part.name}</h1>
            <p class="summary">${part.blurb}</p>
            <dl class="counters job">
              <div><dt>Part</dt><dd>${fmt(X)} × ${fmt(Y)} × ${fmt(H)}</dd></div>
              <div><dt>Stock</dt><dd>${fmt(X + 4)} × ${fmt(Y + 4)} × ${fmt(H + 1)}</dd></div>
              <div><dt>Toolpaths</dt><dd>${steps.length}</dd></div>
            </dl>
            <p class="muted sp-zero">Work zero: top of the finished part, front-left corner (X0 Y0 Z0 on the triad). Stock: 2 mm round the sides, 1 mm on top.</p>
            <div class="row-btns" data-stepdl hidden><a class="btn" href="parts/user/${part.id}.step" download="${part.file}">Download STEP</a></div>
          </div>
          <div class="sp-view">
            <div class="part-stage sp-stage" id="sp-stage" role="img" aria-label="3D model of ${part.name}. Drag to turn, tap a feature."><p class="sp-loading">Loading the 3D model…</p></div>
            <div class="sp-tools" role="toolbar" aria-label="View">
              <label class="sp-check"><input type="checkbox" data-stock> Stock</label>
            </div>
            <label class="sp-section"><span>Section at Z</span><input type="range" min="0" max="${H}" step="0.5" value="0" data-section aria-label="Section depth"><output data-secout>off</output></label>
          </div>
        </div>
      </section>

      <div class="sp-cols">
        <section>
          <h2 class="section-title">What is on it</h2>
          <p class="muted">Tap a feature (here or on the model) to light it up.</p>
          <ul class="sp-feats" role="list">
            ${feats.map((f) => html`<li><button type="button" class="sp-feat" data-feat="${f.i}" aria-pressed="false">
                <span class="sp-kind sp-k-${f.kind}">${KIND[f.kind]?.[0] || f.kind}</span>
                <span class="sp-name">${f.name}</span>
                ${f.depth != null && f.kind !== 'top' ? html`<span class="sp-depth">${f.kind === 'hole' ? 'to ' : ''}Z−${fmt(f.depth)}</span>` : ''}
              </button>
              <div class="sp-more">
                ${f.rmin && f.rmin <= 25 ? html`<p class="muted">Smallest inside corner R${fmt(f.rmin)} → tool Ø${fmt(f.rmin * 2)} at most (Ø${fit(f.rmin * 1.6)} to keep the corner smooth).</p>` : ''}
                ${f.note ? html`<p class="muted">${f.note}</p>` : ''}
                <p class="sp-ops">${f.ops.map((o) => opLink(o))} ${selLink(f.ops[0])}</p>
              </div></li>`)}
          </ul>
        </section>
        <section>
          <h2 class="section-title">Suggested program</h2>
          <p class="muted">One way to run it, in order. Tap a step to see what it cuts.</p>
          <ol class="sp-plan">
            ${steps.map((s, k) => html`<li><button type="button" class="sp-step" data-step="${k}">
                <span class="sp-n">${k + 1}</span>
                <span class="sp-op">${nm(opById[s.op])}</span>
                <span class="sp-tool">${s.tool}</span>
                <span class="sp-what">${s.what}</span>
                ${s.note ? html`<span class="sp-note">${s.note}</span>` : ''}
              </button>
              <p class="sp-links"><a href="#/op/${s.op}">${nm(opById[s.op])} page</a> · <a href="#/op/${s.op}/select">How to select it</a></p></li>`)}
          </ol>
          <p class="muted">Feature recognition is automatic: check depths and sizes against the drawing before you cut.</p>
        </section>
      </div>
      <nav class="pager">
        ${prev ? html`<a href="#/myparts/${prev.id}/plan">‹ P${prev.n} ${prev.name}</a>` : html`<span></span>`}
        ${next ? html`<a href="#/myparts/${next.id}/plan">P${next.n} ${next.name} ›</a>` : ''}
      </nav>`,
    mount(root) {
      const stage = root.querySelector('#sp-stage');
      // the STEP file is only there when the site is served from the repo
      fetch(`parts/user/${part.id}.step`, { method: 'HEAD' }).then((r) => { if (r.ok) root.querySelector('[data-stepdl]').hidden = false; }).catch(() => {});
      let viewer = null, cancelled = false, cur = [];
      const featBtns = [...root.querySelectorAll('[data-feat]')];
      const select = (ids, scroll) => {
        cur = ids;
        featBtns.forEach((b) => { const on = ids.includes(+b.dataset.feat); b.setAttribute('aria-pressed', String(on)); b.closest('li').classList.toggle('open', on); });
        viewer?.highlight(ids.length ? ids : -1);
        if (scroll && ids.length) root.querySelector(`[data-feat="${ids[0]}"]`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      };
      import('../viz/step3d.js').then((m) => m.mountStep(stage, part, {
        onPick: (f) => select(f >= 0 ? [f] : [], true),
        onHover: (f) => featBtns.forEach((b) => b.classList.toggle('hov', +b.dataset.feat === f)),
      })).then((v) => { if (cancelled) v.dispose(); else { viewer = v; stage.querySelector('.sp-loading')?.remove(); if (cur.length) v.highlight(cur); } })
        .catch(() => { stage.innerHTML = '<p class="empty">The 3D model could not load (it needs WebGL).</p>'; });
      const onClick = (e) => {
        const fb = e.target.closest('[data-feat]');
        if (fb) { const i = +fb.dataset.feat; select(cur.length === 1 && cur[0] === i ? [] : [i]); }
        const sb = e.target.closest('[data-step]');
        if (sb) { root.querySelectorAll('[data-step]').forEach((b) => b.classList.toggle('on', b === sb)); select(steps[+sb.dataset.step].feats); stage.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
        const vb = e.target.closest('[data-view]');
        if (vb) viewer?.view(vb.dataset.view);
      };
      const onInput = (e) => {
        if (e.target.matches('[data-section]')) { const d = +e.target.value; viewer?.section(d > 0 ? d : null); root.querySelector('[data-secout]').textContent = d > 0 ? `−${fmt(d)}` : 'off'; }
        if (e.target.matches('[data-stock]')) viewer?.stock(e.target.checked);
      };
      root.addEventListener('click', onClick);
      root.addEventListener('input', onInput);
      return () => { cancelled = true; viewer?.dispose(); root.removeEventListener('click', onClick); root.removeEventListener('input', onInput); };
    },
  };
}
