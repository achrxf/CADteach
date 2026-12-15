import { html, raw, $, store, toast } from './util.js';
import { t, nm, getLang, setLang } from './i18n.js';
import { ui, opIcons } from './icons.js';
import { operations, groups, versions, products, opById, defaultPageIndex, opsIn, productOf } from './data/index.js';
import { versionList, changes as vchanges, BASE_VERSION } from './data/versions.js';
import { where as vwhere } from './views/versions.js';
import { openSearch } from './views/palette.js';
import { DIALOGS } from './data/dialogs.js';
const dialogFor = (opId) => DIALOGS.find((d) => d.op === opId) || null;
import { cadTabs } from './data/cad.js';
import { selectGuides } from './data/select.js';

export const APP_VERSION = '2.7.0';

// ---------- theme ----------
const applyTheme = (th) => {
  if (th === 'auto') delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = th;
  window.dispatchEvent(new Event('cadteach:theme'));
};
let theme = store.get('theme', 'auto');
applyTheme(theme);
const isDark = () => document.documentElement.dataset.theme === 'dark' || (!document.documentElement.dataset.theme && matchMedia('(prefers-color-scheme: dark)').matches);

// ---------- routing ----------
function parse() {
  const h = location.hash.replace(/^#\/?/, '');
  const [pathPart, query = ''] = h.split('?');
  const [path, anchor] = pathPart.split('#');
  return { parts: path.split('/').filter(Boolean).map(decodeURIComponent), query: new URLSearchParams(query), anchor: anchor && decodeURIComponent(anchor) };
}

// views load on first visit (each pulls its own data and drawings), so the first page only pays for itself
const lazy = (f) => { let p = null; return () => (p ||= f()); };
const V = {
  home: lazy(() => import('./views/home.js')), op: lazy(() => import('./views/op.js')), fix: lazy(() => import('./views/fix.js')),
  tools: lazy(() => import('./views/tools.js')), tooling: lazy(() => import('./views/tooling.js')), misc: lazy(() => import('./views/misc.js')),
  quiz: lazy(() => import('./views/quiz.js')), practice: lazy(() => import('./views/practice.js')), cad: lazy(() => import('./views/cad.js')),
  versions: lazy(() => import('./views/versions.js')), myparts: lazy(() => import('./views/stepparts.js')), dialogs: lazy(() => import('./views/dialogs.js')),
};
const routes = {
  '': V.home, learn: V.home, op: V.op, fix: V.fix, tools: V.tools, tooling: V.tooling, glossary: V.misc, saved: V.misc, about: V.misc,
  quiz: V.quiz, practice: V.practice, cad: V.cad, versions: V.versions, myparts: V.myparts, dialogs: V.dialogs,
};
let renderSeq = 0;

let cleanup = () => {};
let lastKey = '';

async function render() {
  const seq = ++renderSeq;
  const r = parse();
  const top = r.parts[0] || '';
  const load = routes[top] || V.misc;
  let view;
  try { view = await load(); } catch (e) { console.error(e); toast('Could not load this page. Check your connection and try again.'); return; }
  if (seq !== renderSeq) return; // a newer navigation won
  const key = r.parts.slice(0, 2).join('/') + '?' + r.query;
  const content = $('#content');
  const samePage = key === lastKey && top === 'op' && r.parts[2] === lastPage;
  // Moving between params of the same page: just scroll, don't re-render.
  if (samePage && r.parts[3]) { focusParam(r.parts[3]); return; }
  cleanup();
  document.querySelectorAll('.toast').forEach((t) => t.remove());
  const out = view.render(r);
  content.innerHTML = String(out.html);
  document.title = out.title ? `${out.title} — CADteach` : 'CADteach — Mastercam explained';
  const pageCleanup = out.mount?.(content, r) || (() => {});
  const fxCleanup = enhance(content);
  cleanup = () => { pageCleanup(); fxCleanup(); };
  lastKey = key;
  lastPage = r.parts[2];
  renderNav(r);
  if (top === 'op' && r.parts[3]) focusParam(r.parts[3]);
  else if (r.anchor) document.getElementById(r.anchor)?.scrollIntoView();
  else if (top === 'op' && prevOp === r.parts[1]) {
    const head = document.querySelector('.op-head');
    const y = head ? head.getBoundingClientRect().bottom + scrollY + 6 - (innerWidth < 1024 ? 53 : 0) : 0;
    if (scrollY > y) window.scrollTo(0, y);
  } else window.scrollTo(0, 0);
  prevOp = top === 'op' ? r.parts[1] : null;
  if (!out.keepFocus) content.focus({ preventScroll: true });
}
let lastPage = null;
let prevOp = null;

// ---------- motion & interaction applied to every page ----------
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const GRIDS = '.tt-grid, .strip, .quiz-pick, .part-grid, .tl-grid, .rule-grid, .coat-grid, .x-grid, .fix-list, .gl-grid, .home-cards, .op-grid';
function enhance(root) {
  // page enters with a short rise
  root.classList.remove('page-in'); void root.offsetWidth; root.classList.add('page-in');
  setTimeout(() => root.classList.remove('page-in'), 420);
  if (reduced()) return () => {};
  // card grids cascade in as they come into view
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px' });
  root.querySelectorAll(GRIDS).forEach((g) => {
    if (g.children.length < 3) return;
    [...g.children].forEach((c, i) => c.style.setProperty('--i', Math.min(i, 14)));
    g.classList.add('reveal-grid');
    io.observe(g);
  });
  // big numbers count up the first time they show
  const io2 = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { countUp(e.target); io2.unobserve(e.target); } }));
  root.querySelectorAll('.counters dd, [data-count]').forEach((el) => { if (/^\s*[\d,.]+\s*$/.test(el.textContent)) io2.observe(el); });
  return () => { io.disconnect(); io2.disconnect(); };
}
function countUp(el) {
  const txt = el.textContent.trim(), to = parseFloat(txt.replace(/,/g, '')), dec = (txt.split('.')[1] || '').length;
  if (!Number.isFinite(to) || to === 0) return;
  const t0 = performance.now(), dur = 700;
  const step = (t) => {
    const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3);
    el.textContent = (to * e).toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec });
    if (k < 1) requestAnimationFrame(step); else el.textContent = txt;
  };
  requestAnimationFrame(step);
}
// cursor spotlight on cards (one listener for the whole app)
document.addEventListener('pointermove', (e) => {
  const c = e.target.closest?.('.tt-card, .strip a, .quiz-pick a, .x-card, .fix-card, .part-grid > *, .gl-card');
  if (!c) return;
  const b = c.getBoundingClientRect();
  c.style.setProperty('--mx', `${e.clientX - b.left}px`);
  c.style.setProperty('--my', `${e.clientY - b.top}px`);
}, { passive: true });

function focusParam(id, again = true) {
  const el = document.getElementById('p-' + id);
  if (!el) return;
  if (again) {
    // Visuals above mount lazily and change the page height: settle on the parameter again.
    let moved = false;
    const stop = () => { moved = true; };
    addEventListener('wheel', stop, { once: true, passive: true });
    addEventListener('touchstart', stop, { once: true, passive: true });
    [450, 1100].forEach((ms) => setTimeout(() => { if (!moved) el.scrollIntoView({ block: 'start' }); }, ms));
  }
  el.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
  el.classList.remove('flash');
  void el.offsetWidth;
  el.classList.add('flash');
}

// ---------- shell ----------
// The version picker: one button, and a panel with the versions on a line and what each one changed.
// (This is the Versions page in small; its full comparison stays at #/versions.)
function versionSelect(id) {
  const v = store.get('version', '2025');
  return html`<button type="button" class="ver-btn" id="${id}" data-ver-open aria-haspopup="dialog" aria-expanded="false" aria-label="${t('version')}: Mastercam ${v}. Change version or see what changed">
    <span class="ver-btn-l">Mastercam</span><b>${v}</b>${raw(ui.chev)}</button>`;
}
function versionPanel() {
  const v = store.get('version', '2025');
  const info = versionList.find((x) => x.id === v);
  const list = vchanges.filter((c) => c.v === v);
  const kind = { added: 'New', changed: 'Changed', removed: 'Removed', info: 'Better' };
  return html`<div class="ver-pop" role="dialog" aria-label="Mastercam version">
    <div class="ver-pop-head"><b>Your Mastercam version</b><button type="button" class="icon-btn" data-ver-close aria-label="Close">×</button></div>
    <div class="ver-line" role="radiogroup" aria-label="Versions">
      ${versionList.map((x) => html`<button type="button" role="radio" aria-checked="${x.id === v}" data-ver="${x.id}" class="${x.id === BASE_VERSION ? 'base' : ''}">
        <i aria-hidden="true"></i><span>${x.id}</span></button>`)}
    </div>
    <p class="ver-note">${v === BASE_VERSION ? 'The guide is written for this one.' : `The guide is written for ${BASE_VERSION}; pages mark what is missing or different in ${v}.`} ${info.note}</p>
    ${list.length ? html`<h3>New in ${v} <span class="muted">${list.length}</span></h3>
      <ul class="ver-list">${list.slice(0, 6).map((c) => { const w = vwhere(c); return html`<li><span class="vc-type vc-${c.type}">${kind[c.type]}</span><span>${w.href ? html`<a href="${w.href}">${c.text}</a>` : c.text}</span></li>`; })}</ul>` : ''}
    <a class="btn ghost ver-all" href="#/versions/${v}">Every change, 2018 to 2026 ${raw(ui.chev)}</a>
  </div>`;
}
let verPop = null;
function closeVersion() {
  if (!verPop) return;
  verPop.remove(); verPop = null;
  document.querySelectorAll('[data-ver-open]').forEach((b) => b.setAttribute('aria-expanded', 'false'));
}
function openVersion(btn) {
  closeVersion();
  const wrap = document.createElement('div');
  wrap.innerHTML = String(versionPanel());
  verPop = wrap.firstElementChild;
  document.body.append(verPop);
  btn.setAttribute('aria-expanded', 'true');
  const r = btn.getBoundingClientRect();
  if (innerWidth >= 1024) { verPop.style.left = `${Math.max(8, r.left)}px`; verPop.style.top = `${r.bottom + 8}px`; }
  else verPop.classList.add('sheet');
  verPop._from = btn;
  verPop.querySelector('[aria-checked="true"]')?.focus();
}
function setVersion(v) {
  store.set('version', v);
  document.querySelectorAll('[data-ver-open] b').forEach((b) => { b.textContent = v; });
  toast(`Mastercam ${v}${v === '2025' ? '' : ' — differences from 2025 are marked'}`);
  lastKey = '';
  render();
}

// sidebar panel icon (a window with its left column)
const SIDE_ICON = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16"/></svg>';
// the sidebar can be hidden on wide screens (remembered on this device)
function applySide() {
  const hidden = store.get('sideHidden', false);
  document.body.classList.toggle('side-hidden', hidden);
  document.querySelector('.sidebar')?.toggleAttribute('inert', hidden);
}
function toggleSide() {
  store.set('sideHidden', !store.get('sideHidden', false));
  applySide();
  // 3D views and canvases resize with their box; nudge anything that listens to the window
  setTimeout(() => window.dispatchEvent(new Event('resize')), 260);
  (store.get('sideHidden', false) ? document.querySelector('.side-show') : document.querySelector('.side-hide'))?.focus();
}

function renderShell() {
  document.body.innerHTML = String(html`
  <a class="visually-hidden" href="#content" id="skip">Skip to content</a>
  <div class="shell">
    <aside class="sidebar" aria-label="Navigation">
      <div class="brand-row">
        <a class="brand" href="#/">${raw(ui.logo)}<span><span class="brand-name">CADteach</span><span class="brand-sub">Mastercam, explained</span></span></a>
        <button class="icon-btn side-hide" type="button" data-side-toggle aria-label="Hide the menu" title="Hide the menu ( [ )">${raw(SIDE_ICON)}</button>
      </div>
      <div class="version-picker">
        <div><label for="ver-side">${t('version')}</label>${versionSelect('ver-side')}</div>
        <div><label for="prod-side">${t('product')}</label>
          <select class="select" id="prod-side" data-product>${products.map((p) => html`<option value="${p.id}" ${p.status !== 'content' ? raw('disabled') : ''}>${p.name}${p.status !== 'content' ? ' (soon)' : ''}</option>`)}</select>
        </div>
      </div>
      <button class="search-trigger" type="button" data-search>${raw(ui.search)}<span>${t('search')}</span><kbd>/</kbd></button>
      <nav class="nav" id="nav"></nav>
      <div class="sidebar-foot">
        <button class="icon-btn" type="button" data-theme-toggle aria-label="Toggle dark mode"></button>
        <button class="icon-btn text-size" type="button" data-text-size aria-pressed="false" aria-label="Larger text">A+</button>
        <a class="icon-btn" href="#/about" style="margin-left:auto;text-decoration:none">v${APP_VERSION}</a>
      </div>
    </aside>
    <header class="topbar">
      <a class="brand" href="#/">${raw(ui.logo)}<span class="brand-name">CADteach</span></a>
      ${versionSelect('ver-top')}
      <button class="icon-btn text-size" type="button" data-text-size aria-pressed="false" aria-label="Larger text">A+</button>
      <button class="icon-btn" type="button" data-theme-toggle aria-label="Toggle dark mode"></button>
    </header>
    <button class="icon-btn side-show" type="button" data-side-toggle aria-label="Show the menu" title="Show the menu ( [ )">${raw(SIDE_ICON)}<span>Menu</span></button>
    <main class="main"><div class="content" id="content" tabindex="-1"></div></main>
    <nav class="tabbar" aria-label="Main">
      <a href="#/learn" data-tab="learn">${raw(ui.learn)}<span>${t('learn')}</span></a>
      <a href="#/practice" data-tab="practice">${raw(ui.part)}<span>Practice</span></a>
      <button type="button" data-search>${raw(ui.search)}<span>${t('search')}</span></button>
      <a href="#/fix" data-tab="fix">${raw(ui.fix)}<span>${t('fixShort')}</span></a>
      <a href="#/tools" data-tab="tools">${raw(ui.tools)}<span>${t('tools')}</span></a>
    </nav>
  </div>`);
  updateThemeButtons();
  applyTextSize();
  applySide();
}

// Larger text for people who need it: scales every rem-based size.
const applyTextSize = () => {
  const big = store.get('bigText', false);
  document.documentElement.classList.toggle('big-text', big);
  document.querySelectorAll('[data-text-size]').forEach((b) => { b.setAttribute('aria-pressed', String(big)); b.setAttribute('aria-label', big ? 'Normal text size' : 'Larger text'); b.textContent = big ? 'A−' : 'A+'; });
};

function updateThemeButtons() {
  document.querySelectorAll('[data-theme-toggle]').forEach((b) => {
    b.innerHTML = isDark() ? ui.sun : ui.moon;
    b.setAttribute('aria-label', isDark() ? 'Switch to light mode' : 'Switch to dark mode');
  });
}

function renderNav(r) {
  const [top, opId, pageId] = r.parts;
  const cur = (cond) => (cond ? raw('aria-current="page"') : '');
  const nav = $('#nav');
  const fold = store.get('navFold', {});
  // the product picked in the sidebar decides which toolpaths are listed; opening a toolpath of the other one switches it
  let product = store.get('product', 'mill-2d');
  if (top === 'op' && opById[opId] && productOf(opById[opId]) !== product) { product = productOf(opById[opId]); store.set('product', product); }
  const sel = document.getElementById('prod-side');
  if (sel) sel.value = product;
  nav.innerHTML = String(html`
    <div class="nav-section">
      <a href="#/" ${cur(!top || top === 'learn')}>${raw(ui.learn)}${t('learn')}</a>
      <a href="#/fix" ${cur(top === 'fix')}>${raw(ui.fix)}${t('fix')}</a>
      <a href="#/tools/feeds" ${cur(top === 'tools' && opId === 'feeds')}>${raw(ui.calc)}${t('feeds')}</a>
      <a href="#/tooling" ${cur(top === 'tooling')}>${raw(ui.endmill)}All things tools</a>
      <a href="#/tools/gcode" ${cur(top === 'tools' && opId === 'gcode')}>${raw(ui.gcode)}${t('gcode')}</a>
      <a href="#/practice" ${cur(top === 'practice' || top === 'myparts')}>${raw(ui.part)}Practice parts</a>
      <a href="#/cad" ${cur(top === 'cad')}>${raw(ui.book)}Design (CAD)</a>
      <a href="#/quiz" ${cur(top === 'quiz')}>${raw(ui.check)}Test yourself</a>
      <a href="#/glossary" ${cur(top === 'glossary')}>${raw(ui.book)}${t('glossary')}</a>
      <a href="#/saved" ${cur(top === 'saved')}>${raw(ui.saved)}${t('saved')}</a>
    </div>
    ${groups.filter((g) => g.product === product && opsIn(store.get('version', '2025')).some((o) => o.group === g.id)).map((g) => {
      const ops = opsIn(store.get('version', '2025')).filter((o) => o.group === g.id);
      // a group folds away; the group of the open toolpath always stays open
      const open = !fold[g.id] || (top === 'op' && ops.some((o) => o.id === opId));
      return html`<div class="nav-section nav-fold" data-group="${g.id}">
        <button type="button" class="nav-heading nav-fold-btn" data-fold="${g.id}" aria-expanded="${open}">${raw(ui.chev)}<span>${nm(g)}</span><span class="nav-count">${ops.length}</span></button>
        <div class="nav-fold-body" ${open ? '' : raw('inert')}><div>
        ${ops.map((o) => html`
          <a href="#/op/${o.id}" ${cur(top === 'op' && opId === o.id)}><span class="op-icon">${raw(opIcons[o.id] || '')}</span>${nm(o)}</a>
          ${top === 'op' && opId === o.id ? html`<div class="sub">${selectGuides[o.id] ? html`<a class="sub-select" href="#/op/${o.id}/select" ${cur(pageId === 'select')}>▶ How to select</a>` : ''}${dialogFor(o.id) ? html`<a class="sub-window" href="#/op/${o.id}/window" ${cur(pageId === 'window')}>${raw(ui.dialog)} Mastercam window</a>` : ''}${o.pages.map((p, i) => html`<a href="#/op/${o.id}/${p.id}" ${cur(pageId !== 'select' && pageId !== 'window' && (pageId || o.pages[defaultPageIndex(o)].id) === p.id)}>${String(nm(p)).replace(/ \(names? to check\)/, '')}</a>`)}</div>` : ''}
        `)}
        ${g.id === 'holes' ? DIALOGS.filter((d) => !d.op && d.group === 'Hole making').map((d) => html`<a href="#/dialogs/${d.id}" ${cur(top === 'dialogs' && opId === d.id)}><span class="op-icon">${raw(ui.dialog)}</span>${d.name}</a>`) : ''}
        </div></div>
      </div>`;
    })}
    <div class="nav-section nav-fold" data-group="windows">
      <button type="button" class="nav-heading nav-fold-btn" data-fold="windows" aria-expanded="${!fold.windows || top === 'dialogs'}">${raw(ui.chev)}<span>Other windows</span><span class="nav-count">${DIALOGS.filter((d) => !d.op && d.group !== 'Hole making').length + 1}</span></button>
      <div class="nav-fold-body" ${!fold.windows || top === 'dialogs' ? '' : raw('inert')}><div>
        <a href="#/dialogs" ${cur(top === 'dialogs' && !opId)}><span class="op-icon">${raw(ui.dialog)}</span>All Mastercam windows</a>
        ${DIALOGS.filter((d) => !d.op && d.group !== 'Hole making').map((d) => html`<a href="#/dialogs/${d.id}" ${cur(top === 'dialogs' && opId === d.id)}><span class="op-icon">${raw(ui.dialog)}</span>${d.name}</a>`)}
      </div></div>
    </div>
    <div class="nav-section" data-group="dynamic"><div class="nav-heading">Design (CAD)</div>
      <a href="#/cad" ${cur(top === 'cad' && !opId)}><span class="op-icon">${raw(ui.part)}</span>Overview</a>
      ${cadTabs.map((t) => html`<a href="#/cad/${t.id}" ${cur(top === 'cad' && opId === t.id)}><span class="op-icon">${raw(ui.chev)}</span>${t.name}</a>`)}
    </div>`);
  // Only bring the current item into view when it is hidden, and never while the pointer is over the sidebar.
  const curEl = nav.querySelector('[aria-current="page"]:not(.nav-section:first-child a)');
  if (curEl && !nav.closest('.sidebar').matches(':hover')) {
    const sb = nav.closest('.sidebar').getBoundingClientRect(), b = curEl.getBoundingClientRect();
    if (b.top < sb.top || b.bottom > sb.bottom) curEl.scrollIntoView({ block: 'nearest' });
  }
  document.querySelectorAll('.tabbar [data-tab]').forEach((a) => {
    const tab = a.dataset.tab;
    const on = tab === 'practice' ? top === 'practice' || top === 'myparts' : tab === 'learn' ? !top || top === 'learn' || top === 'op' || top === 'dialogs' || top === 'glossary' || top === 'quiz' || top === 'cad' : tab === 'tools' ? top === 'tools' || top === 'tooling' || top === 'saved' : top === tab;
    if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  });
}

// ---------- global events ----------
function bind() {
  document.addEventListener('click', (e) => {
    if (e.target.closest('[data-search]')) { e.preventDefault(); openSearch(); }
    if (e.target.closest('[data-side-toggle]')) toggleSide();
    const fb = e.target.closest('[data-fold]');
    if (fb) {
      const f = store.get('navFold', {}), open = fb.getAttribute('aria-expanded') === 'true';
      f[fb.dataset.fold] = open;
      store.set('navFold', f);
      fb.setAttribute('aria-expanded', String(!open));
      fb.nextElementSibling.toggleAttribute('inert', open);
    }
    if (e.target.closest('[data-text-size]')) { store.set('bigText', !store.get('bigText', false)); applyTextSize(); }
    if (e.target.closest('[data-theme-toggle]')) {
      theme = isDark() ? 'light' : 'dark';
      store.set('theme', theme);
      const swap = () => { applyTheme(theme); updateThemeButtons(); };
      // cross-fade the whole page rather than flashing from dark to light
      if (document.startViewTransition) document.startViewTransition(swap); else swap();
    }
    if (e.target.closest('[data-lang-toggle]')) {
      setLang(getLang() === 'fr' ? 'en' : 'fr');
      renderShell();
      lastKey = '';
      render();
    }
  });
  document.addEventListener('click', (e) => {
    const ob = e.target.closest('[data-ver-open]');
    if (ob) { if (verPop && verPop._from === ob) closeVersion(); else openVersion(ob); return; }
    const vb = e.target.closest('.ver-pop [data-ver]');
    if (vb) { const v = vb.dataset.ver, from = verPop._from; setVersion(v); openVersion(document.getElementById(from.id) || from); return; }
    if (e.target.closest('[data-ver-close]') || e.target.closest('.ver-pop a')) { closeVersion(); return; }
    if (verPop && !e.target.closest('.ver-pop')) closeVersion();
  });
  document.addEventListener('keydown', (e) => {
    if (!verPop) return;
    if (e.key === 'Escape') { const b = verPop._from; closeVersion(); b?.focus(); }
    if ((e.key === 'ArrowRight' || e.key === 'ArrowLeft') && e.target.closest('.ver-line')) {
      const bs = [...verPop.querySelectorAll('[data-ver]')], i = bs.indexOf(e.target.closest('[data-ver]'));
      bs[(i + (e.key === 'ArrowRight' ? 1 : -1) + bs.length) % bs.length]?.focus();
    }
  });
  document.addEventListener('change', (e) => {
    if (!e.target.matches('[data-product]')) return;
    store.set('product', e.target.value);
    store.set('practiceProduct', e.target.value); // the practice list follows
    if (location.hash.startsWith('#/practice') && !/model-|\/p\d/.test(location.hash)) window.dispatchEvent(new HashChangeEvent('hashchange'));
    const p = products.find((x) => x.id === e.target.value);
    toast(`${p ? p.name : ''} toolpaths in the menu`);
    // leaving a toolpath of the other product: go to its first toolpath
    const [top, opId] = (location.hash.replace(/^#\/?/, '') || '').split('/');
    if (top === 'op' && opById[opId] && productOf(opById[opId]) !== e.target.value) {
      const first = operations.find((o) => productOf(o) === e.target.value);
      if (first) { location.hash = `#/op/${first.id}`; return; }
    }
    lastKey = ''; render();
  });
  window.addEventListener('cadteach:version', () => { const v = store.get('version', '2025'); document.querySelectorAll('[data-ver-open] b').forEach((b) => { b.textContent = v; }); lastKey = ''; render(); });
  window.addEventListener('resize', closeVersion);
  document.addEventListener('keydown', (e) => {
    const typing = /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName) || document.activeElement?.isContentEditable;
    if (e.key === '[' && !typing && !e.ctrlKey && !e.metaKey && !e.altKey && matchMedia('(min-width: 1024px)').matches) { e.preventDefault(); toggleSide(); }
    if ((e.key === '/' && !typing) || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k')) {
      e.preventDefault();
      openSearch();
    }
  });
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { if (theme === 'auto') { updateThemeButtons(); window.dispatchEvent(new Event('cadteach:theme')); } });
  window.addEventListener('hashchange', render);
}

renderShell();
bind();
render();

if ('serviceWorker' in navigator && location.protocol === 'https:') {
  // When a new version of the app takes over, reload once so the new pages show straight away.
  const hadController = !!navigator.serviceWorker.controller;
  let reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController || reloaded) return;
    reloaded = true;
    location.reload();
  });
  navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).then((r) => r.update()).catch(() => {});
}

export { opById };
