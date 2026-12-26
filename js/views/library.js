// The toolpath library: every toolpath as a picture, a filter, and "help me choose".
import { html, raw, store } from '../util.js';
import { nm } from '../i18n.js';
import { groups, ops as all, opsIn, opById, productOf } from '../data/lite.js';
import { wants } from '../data/finder.js';
import { opProgress, bestScore } from './progress.js';

const norm = (s) => String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
export const opImg = (id) => `img/ops/${id}.webp`;
export const opTile = (o) => {
  const pr = opProgress(o), best = bestScore(o.id);
  return html`<a class="tp" href="#/op/${o.id}" data-k="${norm([o.name, o.fr, o.line].join(' '))}">
    <span class="tp-pic"><img src="${opImg(o.id)}" alt="" width="480" height="320" loading="lazy" decoding="async"></span>
    <b>${nm(o)}</b><span>${o.line}</span>
    ${pr.seen || best ? html`<small>${pr.f === 1 ? 'All pages opened' : pr.seen ? `${pr.seen} of ${pr.total} pages opened` : ''}${best ? `${pr.seen ? ', ' : ''}quiz ${best.score}/${best.of}` : ''}</small>` : ''}
  </a>`;
};

const answer = (w) => html`<div class="find-out">${w.picks.map(([id, why], i) => { const o = opById[id]; return html`<a class="find-pick ${i ? '' : 'first'}" href="#/op/${id}">
    <span class="tp-pic"><img src="${opImg(id)}" alt="" width="480" height="320"></span>
    <span class="find-t"><small>${i ? 'Or' : 'Start with'}</small><b>${nm(o)}</b><span>${why}</span></span></a>`; })}</div>`;

export function render(r) {
  const V = store.get('version', '2025');
  const here = opsIn(V), gone = all.filter((o) => !here.includes(o));
  let prod = r.query.get('p') || store.get('libProduct', 'all'), want = r.query.get('find') && r.query.get('find') !== '1' ? r.query.get('find') : '';
  const w0 = wants.find((w) => w.id === want);
  return {
    title: 'Toolpaths',
    html: html`
      <header class="phead"><h1>Toolpaths</h1><p>${here.length} of them, each explained in its own Mastercam window. Pick one, or say what you’re cutting.</p></header>
      <section class="finder" id="finder" aria-labelledby="find-h">
        <h2 id="find-h">What are you cutting?</h2>
        <div class="chipset" role="group" aria-label="What you want to cut">${wants.map((w) => html`<button type="button" data-want="${w.id}" aria-pressed="${w.id === want}">${w.name}</button>`)}</div>
        <div data-answer aria-live="polite">${w0 ? answer(w0) : ''}</div>
      </section>
      <div class="bar">
        <div class="seg" role="group" aria-label="Product">${[['all', 'All'], ['mill-2d', '2D Mill'], ['mill-3d', '3D Mill'], ['multiaxis', 'Multiaxis']].map(([v, l]) => html`<button type="button" data-prod="${v}" aria-pressed="${v === prod}">${l}</button>`)}</div>
        <input class="input" type="search" placeholder="Filter by name" aria-label="Filter toolpaths by name" data-q>
      </div>
      ${groups.filter((g) => here.some((o) => o.group === g.id)).map((g) => html`<section class="tp-group" data-p="${g.product}">
        <h2>${nm(g)}</h2><p>${g.blurb}${g.id === 'mx-edges' ? html` New to it? Start with <a href="#/5axis">5 axis basics</a>.` : ''}</p>
        <div class="tp-grid">${here.filter((o) => o.group === g.id).map(opTile)}</div></section>`)}
      <p class="muted" data-none hidden>No toolpath with that name.</p>
      ${gone.length ? html`<p class="muted">Not in Mastercam ${V}: ${gone.map((o) => o.name).join(', ')}. Pick another version at the top to see them.</p>` : ''}`,
    mount(root) {
      let q = '';
      const filter = () => {
        let n = 0;
        root.querySelectorAll('.tp-group').forEach((s) => {
          let k = 0;
          s.querySelectorAll('.tp').forEach((a) => { const ok = !q || a.dataset.k.includes(q); a.hidden = !ok; if (ok) k++; });
          s.hidden = !k || (prod !== 'all' && s.dataset.p !== prod);
          if (!s.hidden) n += k;
        });
        root.querySelector('[data-none]').hidden = n > 0;
      };
      const onClick = (e) => {
        const p = e.target.closest('[data-prod]');
        if (p) { prod = p.dataset.prod; store.set('libProduct', prod); root.querySelectorAll('[data-prod]').forEach((b) => b.setAttribute('aria-pressed', String(b === p))); filter(); }
        const b = e.target.closest('[data-want]');
        if (b) {
          want = want === b.dataset.want ? '' : b.dataset.want;
          root.querySelectorAll('[data-want]').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.want === want)));
          const w = wants.find((x) => x.id === want);
          root.querySelector('[data-answer]').innerHTML = w ? String(answer(w)) : '';
          history.replaceState(null, '', `#/toolpaths${want ? '?find=' + want : ''}`);
        }
      };
      root.addEventListener('click', onClick);
      root.querySelector('[data-q]').addEventListener('input', (e) => { q = norm(e.target.value.trim()); filter(); });
      filter();
      return () => root.removeEventListener('click', onClick);
    },
  };
}
export { productOf };
