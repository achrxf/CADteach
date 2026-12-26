import { html, raw, $, store, toast } from './util.js';
import { t, nm, getLang, setLang } from './i18n.js';
import { ui, opIcons } from './icons.js';
import { groups, opsIn } from './data/lite.js';
import { openSearch } from './views/palette.js';

export const APP_VERSION = '4.0.0';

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
  home: lazy(() => import('./views/home.js')), library: lazy(() => import('./views/library.js')), op: lazy(() => import('./views/op.js')), fix: lazy(() => import('./views/fix.js')),
  tools: lazy(() => import('./views/tools.js')), tooling: lazy(() => import('./views/tooling.js')), misc: lazy(() => import('./views/misc.js')),
  quiz: lazy(() => import('./views/quiz.js')), practice: lazy(() => import('./views/practice.js')), cad: lazy(() => import('./views/cad.js')),
  versions: lazy(() => import('./views/versions.js')), myparts: lazy(() => import('./views/stepparts.js')), dialogs: lazy(() => import('./views/dialogs.js')), fiveaxis: lazy(() => import('./views/fiveaxis.js')),
};
const routes = {
  '': V.home, learn: V.library, toolpaths: V.library, op: V.op, fix: V.fix, tools: V.tools, tooling: V.tooling, glossary: V.misc, saved: V.misc, about: V.misc, more: V.misc,
  quiz: V.quiz, practice: V.practice, cad: V.cad, versions: V.versions, myparts: V.myparts, dialogs: V.dialogs, '5axis': V.fiveaxis,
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
  const out = await view.render(r);
  if (seq !== renderSeq) return;
  cleanup();
  document.querySelectorAll('.toast').forEach((t) => t.remove());
  document.body.dataset.route = top || 'home';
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
    // moving between the tabs of one toolpath: keep its local bar where it is
    const bar = document.querySelector('.lnav');
    const y = bar ? document.querySelector('.gnav').offsetHeight : 0;
    if (scrollY > y) window.scrollTo(0, y);
  } else window.scrollTo(0, 0);
  prevOp = top === 'op' ? r.parts[1] : null;
  if (!out.keepFocus) content.focus({ preventScroll: true });
}
let lastPage = null;
let prevOp = null;

// ---------- motion: one short entrance per page, nothing that runs on its own ----------
function enhance(root) {
  root.classList.remove('page-in'); void root.offsetWidth; root.classList.add('page-in');
  const t = setTimeout(() => root.classList.remove('page-in'), 420);
  return () => clearTimeout(t);
}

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
// the panel's data (every change since 2018) loads the first time it opens
let vdata = null;
const loadVersions = async () => (vdata ||= Object.assign({}, await import('./data/versions.js'), { where: (await import('./views/versions.js')).where }));
function versionPanel({ versionList, changes: vchanges, BASE_VERSION, where: vwhere }) {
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
async function openVersion(btn) {
  closeVersion(); closeMenu();
  const data = await loadVersions();
  const wrap = document.createElement('div');
  wrap.innerHTML = String(versionPanel(data));
  verPop = wrap.firstElementChild;
  document.body.append(verPop);
  btn.setAttribute('aria-expanded', 'true');
  const r = btn.getBoundingClientRect();
  if (innerWidth >= 834) { verPop.style.left = `${Math.max(12, Math.min(r.left, innerWidth - verPop.offsetWidth - 16))}px`; verPop.style.top = `${r.bottom + 8}px`; }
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

// ---------- the top bar and its two menus ----------
const caret = '<svg class="caret" viewBox="0 0 10 6" width="10" height="6" aria-hidden="true"><path d="M1 1l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
function renderShell() {
  document.body.innerHTML = String(html`
  <a class="visually-hidden" href="#content" id="skip">Skip to content</a>
  <header class="gnav" id="gnav">
    <div class="gnav-in">
      <a class="gbrand" href="#/" aria-label="CADteach home">${raw(ui.logo)}<span>CADteach</span></a>
      <nav class="glinks" aria-label="Main">
        <button type="button" data-menu="toolpaths" data-nav="toolpaths" aria-expanded="false" aria-controls="gmenu">Toolpaths${raw(caret)}</button>
        <a href="#/practice" data-nav="practice">Practice</a>
        <a href="#/tools/feeds" data-nav="feeds">Speeds &amp; feeds</a>
        <a href="#/tooling" data-nav="tooling">Cutting tools</a>
        <a href="#/fix" data-nav="fix">Fix a problem</a>
        <button type="button" data-menu="more" data-nav="more" aria-expanded="false" aria-controls="gmenu">More${raw(caret)}</button>
      </nav>
      <div class="gtools">
        <button class="gsearch" type="button" data-search aria-label="${t('search')}">${raw(ui.search)}<span>${t('search')}</span><kbd>/</kbd></button>
        ${versionSelect('ver-top')}
        <button class="gicon" type="button" data-theme-toggle aria-label="Toggle dark mode"></button>
      </div>
    </div>
  </header>
  <div class="gmenu" id="gmenu" hidden></div>
  <main class="main"><div class="content" id="content" tabindex="-1"></div></main>
  <nav class="tabbar" aria-label="Main">
    <a href="#/toolpaths" data-nav="toolpaths">${raw(ui.learn)}<span>Toolpaths</span></a>
    <a href="#/practice" data-nav="practice">${raw(ui.part)}<span>Practice</span></a>
    <button type="button" data-search>${raw(ui.search)}<span>${t('search')}</span></button>
    <a href="#/fix" data-nav="fix">${raw(ui.fix)}<span>${t('fixShort')}</span></a>
    <a href="#/more" data-nav="more">${raw(ui.more)}<span>More</span></a>
  </nav>`);
  updateThemeButtons();
  applyTextSize();
}

const menuBody = {
  toolpaths() {
    const ops = opsIn(store.get('version', '2025'));
    const recent = store.get('recent', []).map((id) => ops.find((o) => o.id === id)).filter(Boolean).slice(0, 5);
    const col = (g) => html`<section><h3>${nm(g)}</h3><ul>${ops.filter((o) => o.group === g.id).map((o) => html`<li><a href="#/op/${o.id}">${nm(o)}</a></li>`)}</ul></section>`;
    const side = (p) => groups.filter((g) => g.product === p && ops.some((o) => o.group === g.id)).map(col);
    return html`<div class="gm-in gm-tp">
      <div class="gm-lead">
        <a class="gm-big" href="#/toolpaths">All toolpaths</a>
        <a class="gm-big" href="#/toolpaths?find=1">Help me choose</a>
        <a class="gm-big" href="#/5axis">5 axis basics</a>
        ${recent.length ? html`<h3>Recent</h3><ul>${recent.map((o) => html`<li><a href="#/op/${o.id}">${nm(o)}</a></li>`)}</ul>` : ''}
      </div>
      <div class="gm-prod"><h2>2D Mill</h2><div class="gm-cols">${side('mill-2d')}</div></div>
      <div class="gm-prod"><h2>3D Mill</h2><div class="gm-cols">${side('mill-3d')}</div></div>
      <div class="gm-prod"><h2>Multiaxis</h2><div class="gm-cols">${side('multiaxis')}</div></div>
    </div>`;
  },
  more() {
    const li = (href, name, text) => html`<li><a href="${href}"><b>${name}</b><span>${text}</span></a></li>`;
    return html`<div class="gm-in gm-more">
      <section><h3>Learn</h3><ul>
        ${li('#/cad', 'Design (CAD)', 'Every ribbon tab, and your first part drawn from nothing')}
        ${li('#/5axis', '5 axis basics', 'Tilt, turn, point control, and the codes on your control')}
        ${li('#/quiz', 'Test yourself', 'Eight questions per toolpath')}
        ${li('#/glossary', 'Glossary', 'Shop words in English and French')}</ul></section>
      <section><h3>Look it up</h3><ul>
        ${li('#/tools/gcode', 'G-code explainer', 'Paste a program, read it line by line')}
        ${li('#/dialogs', 'Mastercam windows', 'Every window, every field')}
        ${li('#/versions', 'Versions 2018 to 2026', 'What changed, and what yours has')}</ul></section>
      <section><h3>Yours</h3><ul>
        ${li('#/saved', 'Saved', 'Your bookmarks and notes')}
        ${li('#/about', 'About CADteach', `Version ${APP_VERSION}`)}
        <li><button type="button" data-text-size aria-pressed="false"><b>Larger text</b><span>Scale up everything on the page</span></button></li></ul></section>
    </div>`;
  },
};
let menuOpen = null;
function closeMenu(refocus) {
  if (!menuOpen) return;
  const m = $('#gmenu'), b = menuOpen;
  menuOpen = null;
  m.hidden = true; m.innerHTML = '';
  document.body.classList.remove('menu-open');
  document.querySelectorAll('[data-menu]').forEach((x) => x.setAttribute('aria-expanded', 'false'));
  if (refocus) b.focus();
}
function openMenu(btn) {
  const same = menuOpen === btn;
  closeMenu();
  if (same) return;
  closeVersion();
  const m = $('#gmenu');
  m.innerHTML = String(menuBody[btn.dataset.menu]());
  m.style.top = `${Math.max(0, $('#gnav').getBoundingClientRect().bottom)}px`;
  m.hidden = false; menuOpen = btn;
  document.body.classList.add('menu-open');
  btn.setAttribute('aria-expanded', 'true');
  applyTextSize();
}

// Larger text for people who need it: scales every rem-based size.
const applyTextSize = () => {
  const big = store.get('bigText', false);
  document.documentElement.classList.toggle('big-text', big);
  document.querySelectorAll('[data-text-size]').forEach((b) => { b.setAttribute('aria-pressed', String(big));  });
};

function updateThemeButtons() {
  document.querySelectorAll('[data-theme-toggle]').forEach((b) => {
    b.innerHTML = isDark() ? ui.sun : ui.moon;
    b.setAttribute('aria-label', isDark() ? 'Switch to light mode' : 'Switch to dark mode');
  });
}

function renderNav(r) {
  const [top, sub] = r.parts;
  const on = top === 'op' || (top === 'quiz' && sub) || top === 'learn' || top === 'toolpaths' ? 'toolpaths' : top === 'practice' || top === 'myparts' ? 'practice'
    : top === 'tools' && sub === 'feeds' ? 'feeds' : top === 'tooling' ? 'tooling' : top === 'fix' ? 'fix' : top ? 'more' : '';
  document.querySelectorAll('[data-nav]').forEach((a) => {
    const phone = a.closest('.tabbar');
    const cur = a.dataset.nav === on || (phone && a.dataset.nav === 'more' && (on === 'feeds' || on === 'tooling'));
    if (cur) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  });
  closeMenu();
}

// ---------- global events ----------
function bind() {
  document.addEventListener('click', (e) => {
    if (e.target.closest('[data-search]')) { e.preventDefault(); openSearch(); }
    const mb = e.target.closest('[data-menu]');
    if (mb) { openMenu(mb); return; }
    if (menuOpen && (!e.target.closest('#gmenu') || e.target.closest('#gmenu a'))) closeMenu();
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
  window.addEventListener('cadteach:version', () => { const v = store.get('version', '2025'); document.querySelectorAll('[data-ver-open] b').forEach((b) => { b.textContent = v; }); lastKey = ''; render(); });
  window.addEventListener('resize', () => { closeVersion(); closeMenu(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && menuOpen) closeMenu(true); });
  document.addEventListener('keydown', (e) => {
    const typing = /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName) || document.activeElement?.isContentEditable;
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

if ('serviceWorker' in navigator && (location.protocol === 'https:' || store.get('swTest', false))) {
  // Pages open from this device's copy. A new release downloads in the background (only what changed), then asks.
  // The page never reloads by itself: only when Update is pressed. If another tab updated, this one catches up the
  // next time you go to another page.
  const sw = navigator.serviceWorker, had = !!sw.controller;
  let asked = false, stale = false;
  sw.addEventListener('controllerchange', () => { if (asked) location.reload(); else if (had) stale = true; });
  addEventListener('hashchange', () => { if (stale) location.reload(); });
  const offer = (w) => {
    if (!w || !sw.controller || document.querySelector('.update')) return;
    const b = document.createElement('div');
    b.className = 'update'; b.setAttribute('role', 'status');
    b.innerHTML = '<span>A new version is ready.</span><button type="button">Update</button><button type="button" aria-label="Later">Later</button>';
    b.addEventListener('click', (e) => { const x = e.target.closest('button'); if (!x) return; if (!x.hasAttribute('aria-label')) { asked = true; w.postMessage({ type: 'go' }); } b.remove(); });
    document.body.append(b);
  };
  sw.register('./sw.js', { updateViaCache: 'none' }).then((reg) => {
    if (reg.waiting) offer(reg.waiting);
    reg.addEventListener('updatefound', () => { const w = reg.installing; w?.addEventListener('statechange', () => { if (w.state === 'installed') offer(w); }); });
    reg.update().catch(() => {});
  }).catch(() => {});
}
