// A toolpath. Its overview reads only the light index, so it opens at once; the window, the selection trainer
// and the guide pages load with op-full.js when they are asked for.
import { html, raw, store, toast } from '../util.js';
import { t, nm } from '../i18n.js';
import { ui } from '../icons.js';
import { opById, groups, productOf } from '../data/lite.js';
import { droHtml, droTicker } from './machine.js';
import { backplotVariants } from '../data/backplots.js';
import { statusIn, opDiff, BASE_VERSION } from '../data/versions.js';
import { bestScore } from './progress.js';
import { lnav } from './opnav.js';
import { poster, armPoster } from './poster.js';

const NEEDS = /^(select|window)$/;
export async function render(r) {
  const [, id, page] = r.parts;
  const op = opById[id];
  if (!op) return { title: 'Not found', html: html`<header class="phead"><h1>No toolpath called “${id}”</h1><p><a href="#/toolpaths">See all the toolpaths</a></p></header>` };
  if (page || r.query.has('guide')) return (await import('./op-full.js')).render(r);
  return overview(op);
}

function overview(op) {
  const V = store.get('version', '2025'), group = groups.find((g) => g.id === op.group);
  const st = statusIn({ op: op.id }, V), missing = st.missing || st.gone ? st : null;
  const saved = !!store.get('bookmarks', {})[op.id], best = bestScore(op.id);
  store.set('recent', [op.id, ...store.get('recent', []).filter((x) => x !== op.id)].slice(0, 6));
  const vars = backplotVariants[op.id];
  return {
    title: op.name,
    html: html`${lnav(op.id, 'overview')}
      <section class="oh">
        <div class="oh-t">
          <p class="oh-where">${{ 'mill-3d': '3D Mill', multiaxis: 'Multiaxis' }[productOf(op)] || '2D Mill'}, ${nm(group)}</p>
          <h1>${nm(op)}</h1>
          <p class="oh-sum">${op.summary}</p>
          ${missing ? html`<p class="vnote vnote-missing op-missing"><b>Not in Mastercam ${V}.</b> ${missing.missing ? html`${op.name} arrived in ${missing.missing.v}. ${missing.missing.before || ''}` : html`Removed in ${missing.gone.v}.`} The page stays here so you know what it is.</p>` : ''}
          <div class="oh-act">
            ${op.dialog ? html`<a class="btn" href="#/op/${op.id}/window">Open the window</a>` : html`<a class="btn" href="#/op/${op.id}/${op.main}">See the settings</a>`}
            ${op.guide ? html`<a class="btn ghost" href="#/op/${op.id}/select">How to select</a>` : ''}
            <button class="btn ghost sq" type="button" data-bookmark aria-pressed="${saved}" aria-label="${saved ? 'Saved' : 'Save this toolpath'}" title="Save">${raw(saved ? ui.savedFill : ui.saved)}</button>
          </div>
          <p class="oh-path">In Mastercam: ${op.path}</p>
        </div>
        <div class="oh-s">
          ${vars ? html`<div class="bp-vars" role="group" aria-label="Backplot to show">${vars.map(([l, k], i) => html`<button type="button" data-bpv="${k}" aria-pressed="${i === 0}">${l}</button>`)}</div>` : ''}
          <div class="op-stage" id="op-stage" aria-label="3D backplot of the ${op.name} toolpath">
            <div class="stage-legend"><span><i></i>feed</span><span><i class="rapid"></i>rapid</span></div>
          </div>
          ${droHtml(op.preview)}
          ${poster(`img/ops/${op.id}.webp`, 'Play the backplot', 'play', `The ${op.name} toolpath on a part`)}
        </div>
      </section>

      <section class="duo">
        <div><h2>Reach for it when</h2><ul>${op.useFor.map((u) => html`<li>${u}</li>`)}</ul></div>
        <div><h2>Pick something else when</h2><ul>${op.avoid.map((u) => html`<li>${u}</li>`)}</ul></div>
      </section>

      <section class="doors2">
        ${op.dialog ? html`<a class="door" href="#/op/${op.id}/window"><div><h2>Every setting, in its window</h2><p>Click any field to see what it does, what to type and what goes wrong.</p></div>${op.shot ? html`<img src="${op.shot}" alt="The ${op.name} window in Mastercam 2025" loading="lazy">` : ''}</a>` : ''}
        ${op.guide ? html`<div class="door door-sel"><div><h2>What to pick</h2><p>${op.chaining}</p><a class="more-l" href="#/op/${op.id}/select">Try it on a part${raw(ui.chev)}</a></div></div>` : ''}
      </section>

      <section><h2>What’s in the window</h2>
        <ul class="plist wide">${op.pages.map((p) => html`<li><a href="#/op/${op.id}/${p.id}"><b>${p.name}</b>${p.line ? html`<span>${p.line}</span>` : ''}</a></li>`)}</ul></section>

      ${op.parts.length ? html`<section><div class="sec-h"><h2>Practise it</h2>${op.jobs > op.parts.length ? html`<a class="more-l" href="#/practice?op=${op.id}">All ${op.jobs} parts that use it${raw(ui.chev)}</a>` : ''}</div>
        <div class="pp-row">${op.parts.map((p) => html`<a class="pp" href="#/practice/${p.n ? `model-${p.n}` : p.id}"><span class="pp-pic"><img src="img/parts/${p.id}.webp" alt="" width="640" height="480" loading="lazy" decoding="async"></span><b>${p.name}</b><span>${p.level === 'single' ? (p.tier === 2 ? 'Test piece, harder' : 'First test piece') : p.level[0].toUpperCase() + p.level.slice(1) + ' job'}</span></a>`)}</div></section>` : ''}

      ${op.fixes.length ? html`<section><h2>When it goes wrong</h2><ul class="rows">${op.fixes.map((f) => html`<li><a href="#/fix/${f.id}">${f.name}${raw(ui.chev)}</a></li>`)}</ul></section>` : ''}

      <section class="oh-foot">
        <p>${best ? `Your best quiz score: ${best.score} of ${best.of}.` : 'Think you have it?'} <a href="#/quiz/${op.id}">${best ? 'Beat it' : 'Take the quiz, eight questions'}</a></p>
        ${versionBox(op, V)}
      </section>`,
    mount(root) {
      const stage = root.querySelector('#op-stage');
      const box = root.querySelector('.oh-s');
      let dispose = () => {}, cancelled = false, gen = 0, kind = op.preview;
      const mount3d = async (k) => {
        const my = ++gen;
        kind = k;
        dispose(); dispose = () => {};
        const mx = k.startsWith('mx-');
        const m = await import(mx ? '../viz/mx3d.js' : '../viz/preview3d.js');
        if (cancelled || my !== gen) return;
        const d = await (mx ? m.mountMx : m.mountPreview)(stage, k, { onTick: droTicker(root, k) });
        if (cancelled || my !== gen) d(); else dispose = d;
      };
      const go = armPoster(box, () => mount3d(kind));
      const onClick = (e) => {
        const b = e.target.closest('[data-bpv]');
        if (b && b.getAttribute('aria-pressed') !== 'true') {
          root.querySelectorAll('[data-bpv]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
          const wrap = document.createElement('div'); wrap.innerHTML = String(droHtml(b.dataset.bpv));
          root.querySelector('[data-dro]').replaceWith(wrap.firstElementChild);
          if (box.classList.contains('live')) mount3d(b.dataset.bpv).catch(() => {}); else { kind = b.dataset.bpv; go(); }
        }
        const s = e.target.closest('[data-bookmark]');
        if (s) {
          const all = store.get('bookmarks', {}), on = !all[op.id];
          if (on) all[op.id] = { ts: Date.now(), href: `#/op/${op.id}` }; else delete all[op.id];
          store.set('bookmarks', all);
          s.setAttribute('aria-pressed', String(on)); s.innerHTML = on ? ui.savedFill : ui.saved;
          toast(t(on ? 'savedToast' : 'removedToast'));
        }
      };
      root.addEventListener('click', onClick);
      return () => { cancelled = true; dispose(); root.removeEventListener('click', onClick); };
    },
  };
}

function versionBox(op, V) {
  const diff = opDiff(op.id, V);
  if (V === BASE_VERSION) return html`<p class="vbox-ok">Written for Mastercam 2025. <button type="button" class="link-btn" id="ver-inline" data-ver-open>Using another version?</button></p>`;
  if (!diff.length) return html`<p class="vbox-ok">No known differences on this toolpath between Mastercam ${V} and 2025. <button type="button" class="link-btn" id="ver-inline" data-ver-open>Change version</button></p>`;
  const newer = +V > +BASE_VERSION;
  const link = (c) => (c.page && op.pages.some((p) => p.id === c.page) ? `#/op/${op.id}/${c.page}${c.param ? '/' + c.param : ''}` : '');
  return html`<details class="vbox" ${diff.length <= 3 ? raw('open') : ''}>
    <summary><span class="v-tag">${V}</span> ${diff.length} difference${diff.length > 1 ? 's' : ''} from this guide (written for 2025)</summary>
    <ul>${diff.map((c) => { const l = link(c); return html`<li><span class="vhist-v">${c.v}</span>${newer ? '' : html`<b>${c.type === 'added' ? 'Not in yours: ' : c.type === 'changed' ? 'Different in yours: ' : 'Came later: '}</b>`}${l ? html`<a href="${l}">${c.text}</a>` : c.text}</li>`; })}</ul>
  </details>`;
}

