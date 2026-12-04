// Fix a problem: pick what you see at the machine, read the causes in the order to check them.
// Desktop: list on the left, the causes in a panel on the right. Phone: the causes open under the card.
import { html, raw } from '../util.js';
import { t, nm } from '../i18n.js';
import { symptoms } from '../data/reference.js';
import { opById } from '../data/index.js';

const s = (p) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
// one look per area: icon + colour
export const AREAS = {
  Finish: { icon: s('<path d="M3 8c2.5-2 4.5 2 7 0s4.5 2 7 0 3 1 4 0"/><path d="M3 13c2.5-2 4.5 2 7 0s4.5 2 7 0 3 1 4 0" opacity=".6"/><path d="M3 18h18" opacity=".35"/>'), col: '#2f6fe0', blurb: 'Marks, steps, ridges, chatter' },
  Size: { icon: s('<path d="M4 7h16M4 17h16"/><path d="M8 7v10M16 7v10" opacity=".5"/><path d="M10 12h4M10 12l1.5-1.5M10 12l1.5 1.5M14 12l-1.5-1.5M14 12l-1.5 1.5"/>'), col: '#7a55d8', blurb: 'Out of tolerance, gouges' },
  'Tool life': { icon: s('<path d="M9 3h6v7l-2 2 2 2-3 7H9z"/><path d="M15 10l-2 2" opacity=".5"/><path d="M18 6l2-2M19 9h2M17 3V1" opacity=".7"/>'), col: '#d04a2f', blurb: 'Breaking, wearing, squealing' },
  Setup: { icon: s('<rect x="3" y="12" width="18" height="6" rx="1"/><path d="M6 12V8h4v4M14 12V8h4v4"/><path d="M12 18v3" opacity=".5"/>'), col: '#c4880c', blurb: 'Parts moving, zero, clamping' },
  Holes: { icon: s('<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2.5"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3" opacity=".5"/>'), col: '#0f8a86', blurb: 'Drilling, tapping, reaming' },
  Motion: { icon: s('<path d="M4 18c3 0 4-12 8-12s5 8 8 8"/><circle cx="4" cy="18" r="1.6"/><path d="M18 12l2 2-2 2" /> '), col: '#2c8a4e', blurb: 'Rapids, links, air cutting' },
};
const areaOf = (a) => AREAS[a] || { icon: s('<circle cx="12" cy="12" r="8"/>'), col: '#64748b', blurb: '' };

const linkLabel = ([o, pg, pa]) => {
  const op = opById[o];
  const page = op?.pages.find((x) => x.id === pg);
  const p = page?.params.find((x) => x.id === pa);
  return p ? [op.name, p.name] : page ? [op.name, page.name] : [op?.name || o, ''];
};

function detail(sym) {
  if (!sym) return html`<div class="fx-empty"><p><b>Pick a problem</b> on the left.</p><p class="muted">The causes come in the order we’d check them at the machine, each one linked to the field that fixes it.</p></div>`;
  const A = areaOf(sym.area);
  return html`<article class="fx-detail" style="--a:${A.col}" aria-live="polite">
    <header><span class="fx-ic">${raw(A.icon)}</span><div><span class="fx-area">${sym.area}</span><h2>${nm(sym)}</h2></div></header>
    <p class="muted fx-how">Check these in order: the first is the most common.</p>
    <ol class="fx-causes">${sym.causes.map((c, i) => html`<li>
      <span class="fx-n">${i + 1}</span>
      <div><p>${c.text}</p>
        ${c.links.length || c.tool ? html`<div class="fx-links">${c.links.map((l) => { const [a, b] = linkLabel(l); return html`<a href="#/op/${l.filter(Boolean).join('/')}" data-group="${opById[l[0]]?.group}"><small>${a}</small>${b || 'Open'}</a>`; })}${c.tool === 'feeds' ? html`<a href="#/tools/feeds"><small>Tool</small>${t('feeds')}</a>` : ''}</div>` : ''}
      </div></li>`)}</ol>
  </article>`;
}

export function render(r) {
  let openId = r.parts[1] || '';
  let area = r.query.get('area') || '';
  let q = '';
  const areas = Object.keys(AREAS).filter((a) => symptoms.some((x) => x.area === a));
  return {
    title: t('fix'),
    html: html`
      <h1 class="page-title">${t('fix')}</h1>
      <p class="lede">Chatter on the wall, a step on the floor, a tool that keeps snapping? Start from what you see on the part or hear at the machine; every cause points to the exact field to change.</p>
      <div class="fx-areas" role="group" aria-label="Filter by area">
        <button type="button" class="fx-area-btn" data-area="" aria-pressed="${String(!area)}" style="--a:var(--ink)"><span class="fx-ic">${raw(s('<path d="M4 6h16M4 12h16M4 18h16"/>'))}</span><b>All problems</b><small>${symptoms.length}</small></button>
        ${areas.map((a) => html`<button type="button" class="fx-area-btn" data-area="${a}" aria-pressed="${String(a === area)}" style="--a:${AREAS[a].col}"><span class="fx-ic">${raw(AREAS[a].icon)}</span><b>${a}</b><small>${symptoms.filter((x) => x.area === a).length}</small></button>`)}
      </div>
      <div class="fx-search"><input class="input" type="search" placeholder="Or describe it: chatter, burr, oversize, snapped…" aria-label="Search problems" data-q></div>
      <div class="fx-layout">
        <ul class="fx-list" data-list>${symptoms.map((sym) => { const A = areaOf(sym.area); return html`<li data-id="${sym.id}" data-a="${sym.area}">
          <button type="button" class="fix-card" aria-pressed="${String(sym.id === openId)}" style="--a:${A.col}">
            <span class="fx-ic">${raw(A.icon)}</span>
            <span class="fx-t"><b>${nm(sym)}</b><small>${sym.area} · ${sym.causes.length} cause${sym.causes.length > 1 ? 's' : ''}</small></span>
            <span class="fx-chev" aria-hidden="true">›</span>
          </button></li>`; })}</ul>
        <aside class="fx-panel" data-panel>${detail(symptoms.find((x) => x.id === openId))}</aside>
      </div>
      <p class="muted fx-none" data-none hidden>Nothing matches. Try another word, or pick All problems.</p>`,
    mount(root) {
      const list = root.querySelector('[data-list]'), panel = root.querySelector('[data-panel]');
      const narrow = () => matchMedia('(max-width: 899px)').matches;
      const place = () => {
        const li = openId && list.querySelector(`[data-id="${CSS.escape(openId)}"]`);
        if (narrow() && li) li.after(panel); else root.querySelector('.fx-layout').append(panel);
        panel.classList.toggle('inline', narrow() && !!li);
        panel.hidden = narrow() && !li;
      };
      const show = (id, scroll) => {
        openId = id;
        list.querySelectorAll('.fix-card').forEach((b) => b.setAttribute('aria-pressed', String(b.parentElement.dataset.id === id)));
        panel.innerHTML = String(detail(symptoms.find((x) => x.id === id)));
        panel.classList.remove('swap'); void panel.offsetWidth; panel.classList.add('swap');
        history.replaceState(null, '', `#/fix${id ? '/' + id : ''}${area ? '?area=' + encodeURIComponent(area) : ''}`);
        place();
        if (scroll && narrow()) panel.previousElementSibling?.scrollIntoView({ block: 'start', behavior: 'smooth' });
      };
      const filter = () => {
        const words = q.toLowerCase().split(/\s+/).filter(Boolean);
        let n = 0;
        list.querySelectorAll('li[data-id]').forEach((li) => {
          const sym = symptoms.find((x) => x.id === li.dataset.id);
          const hay = (nm(sym) + ' ' + sym.causes.map((c) => c.text).join(' ')).toLowerCase();
          const ok = (!area || sym.area === area) && words.every((w) => hay.includes(w));
          li.hidden = !ok; if (ok) n++;
        });
        root.querySelector('[data-none]').hidden = n > 0;
      };
      root.addEventListener('click', (e) => {
        const a = e.target.closest('[data-area]');
        if (a) { area = a.dataset.area; root.querySelectorAll('[data-area]').forEach((b) => b.setAttribute('aria-pressed', String(b === a))); filter(); history.replaceState(null, '', `#/fix${openId ? '/' + openId : ''}${area ? '?area=' + encodeURIComponent(area) : ''}`); return; }
        const c = e.target.closest('.fix-card');
        if (c) { const id = c.parentElement.dataset.id; show(id === openId && narrow() ? '' : id, true); }
      });
      root.querySelector('[data-q]').addEventListener('input', (e) => { q = e.target.value; filter(); });
      const onResize = () => place();
      addEventListener('resize', onResize);
      filter();
      if (!openId && !narrow()) show(symptoms.find((x) => !area || x.area === area)?.id || '', false);
      else { place(); if (openId) list.querySelector(`[data-id="${CSS.escape(openId)}"]`)?.scrollIntoView({ block: 'center' }); }
      return () => removeEventListener('resize', onResize);
    },
  };
}
