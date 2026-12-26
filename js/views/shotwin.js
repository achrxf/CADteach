// Real-capture windows: the picture of each Mastercam page with every control live on top of it. Point at a control
// to read it, open its real list, tick it. Where we captured the page in that state the picture changes with it,
// otherwise the control is redrawn in place. Used for the Multiaxis windows and for the Mastercam 2022 windows.
// Data: js/data/mx/windows.js (page trees) and js/data/shots*/<op>.js (controls, written by scripts/live/build_shots.py).
import { esc, store, raw, toast } from '../util.js';
import { liveCard, paramFor, labelOf, guidePageOf, spotViews } from './dialogs.js';
import { FIELDS } from '../data/dialog-fields.js';
import { SPOTS } from '../data/dialog-spots.js';
import { MX_FIELDS } from '../data/mx/fields-c.js';
import { optionsFor } from '../data/mx/lists.js';
import { WINDOWS } from '../data/mx/windows.js';
import { WIN22 } from '../data/win22.js';
import { FIELDS22 } from '../data/fields22.js';
import { mxPageId } from '../data/ops/multiaxis.js';
import { FIELD_CHOICES } from '../data/live/field-choices.js';
import { opById } from '../data/index.js';
import { markVisited } from './progress.js';
import { ui } from '../icons.js';
import { contour } from '../data/live/contour.js';
import { mountViz } from '../viz/param-viz.js';

Object.assign(FIELDS, MX_FIELDS, FIELDS22);
export const hasShots = (opId) => !!WINDOWS[opId];
export const has22 = (opId) => !!WIN22[opId];

// 2022: many toolpaths share a page, and we captured each shared page once. Which toolpath the picture comes from.
const FROM = [[/^common_|^contour_/, 'Contour'], [/^hst_/, 'Dynamic Mill'], [/^drill_/, 'Drill'], [/^optirough_control|^hst3d_(model|stock|zdepth|linking|entry)/, 'OptiRough'], [/^hst3d_/, 'Waterline'], [/^mx_(linking|tac|collision)/, 'Parallel'], [/^curve_type|^mx_type/, 'Curve']];

const W = 1138, H = 934, TOP = 79;
const pos = (x, y, w, h) => `left:${x}px;top:${y}px${w != null ? `;width:${w}px` : ''}${h != null ? `;height:${h}px` : ''}`;
const tickSvg = '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2.6 6.3l2.3 2.3 4.6-5" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const chev = '<svg viewBox="0 0 10 6" aria-hidden="true"><path d="M1 1l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.1"/></svg>';
const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const fade = (el, from = 0, ms = 160) => { if (!reduce() && el?.animate) el.animate([{ opacity: from }, { opacity: 1 }], { duration: ms, easing: 'ease-out' }); };
const low = (s) => String(s ?? '').toLowerCase();

/** The page keys ending: the guide page a window page belongs to. */
const COMMON = { 'axis-combination': 'axis-control', 'rotary-axis': 'axis-control' };
const guideId = (k) => { const s = mxPageId(k); return COMMON[s] || s; };

// the tree as Mastercam draws it (16 px rows, dotted lines, everything open to start with)
function treeHtml(rows, cur, shut) {
  const ROW = 16, Y0 = 5, lx = (d) => 10 + d * 19;
  let lines = '', items = '', hide = false; const list = [];
  rows.forEach((r, i) => {
    if (r.d === 0) hide = shut.has(i);
    if (r.d > 0 && hide) return;
    list.push({ ...r, i, kids: r.d === 0 && rows[i + 1]?.d > 0 });
  });
  list.forEach((r, n) => {
    const y = Y0 + n * ROW, cy = y + 7.5, tx = 42 + r.d * 19;
    lines += `<path d="M${lx(r.d) + 0.5} ${cy}H${tx - 3}"/>`;
    if (r.kids) items += `<button type="button" class="mcw-exp" data-exp="${r.i}" style="${pos(lx(r.d) - 4, cy - 4.5)}" aria-label="${shut.has(r.i) ? 'Expand' : 'Collapse'} ${esc(r.l)}">${shut.has(r.i) ? '+' : '−'}</button>`;
    if (r.l) items += `<button type="button" class="mcw-row${r.i === cur ? ' on' : ''}" data-row="${r.i}" style="${pos(tx - 2, y)}">${esc(r.l)}</button>`;
  });
  const last0 = list.map((r) => r.d).lastIndexOf(0);
  lines += `<path d="M${lx(0) + 0.5} ${Y0 + 7.5}V${Y0 + last0 * ROW + 7.5}"/>`;
  list.forEach((r, n) => { if (r.d > 0 && list[n - 1].d === 0) { let m = n; while (list[m + 1]?.d > 0) m++; lines += `<path d="M${lx(1) + 0.5} ${Y0 + n * ROW - 3}V${Y0 + m * ROW + 7.5}"/>`; } });
  return `<div class="sw-tin" style="height:${Y0 + list.length * ROW + 4}px"><svg class="mcw-tl" viewBox="0 0 ${W} ${H}" aria-hidden="true">${lines}</svg>${items}</div>`;
}

const QV = [['Tool', 'BALL-NOSE END MI…'], ['Tool Diameter', '12'], ['Corner Radius', '6'], ['Feed Rate', '6207.24'], ['Spindle Speed', '7958'], ['Coolant', 'Off'], ['Tool Length', '24'], ['Length Offset', '241'], ['Diameter Offset', '241'], ['Cplane / Tplane', 'Top'], ['Axis Combination', 'Default (1)']];
const QV22 = [['Tool', '20. FLAT ENDMILL'], ['Tool Diameter', '20'], ['Corner Radius', '0'], ['Feed Rate', '7.1625'], ['Spindle Speed', '3500'], ['Coolant', 'Off'], ['Tool Length', '0'], ['Length Offset', '229'], ['Diameter Offset', '229'], ['Cplane / Tplane', 'Top'], ['Axis Combination', 'Default (1)']];
function frameHtml(win) {
  const I = contour.img, tw = win.px - 14, two = tw > 300 ? 207 : 114;
  return `
    <div class="mcw-title"><span class="mcw-ico" style="background-image:url(${I.icon})"></span><span>${esc(win.title)}</span><span class="mcw-close" aria-hidden="true">✕</span></div>
    ${win.year === '2025' ? `<span class="mcw-im" style="${pos(0, 31, 200, 41)};background-image:url(${I.toolbar})"></span>` : `<span class="mcw-im" style="${pos(0, 31, 200, 41)};background-image:url(img/mc2022/bar-${win.bar}.webp)"></span>`}
    <span class="mcw-sep" style="${pos(0, 73, W, 1)}"></span>
    <div class="mcw-box" style="${pos(4, 78, tw, 552)}"></div>
    <div class="sw-tree" style="${pos(5, 79, tw - 2, 550)}"><div data-tree></div></div>
    <span class="mcw-t" style="${pos(4, 645)}">Quick View Settings</span>
    <div class="mcw-box" style="${pos(4, 660, tw, 210)}"></div>
    ${(win.px === 450 ? QV22 : QV).map(([k, v], i) => `<span class="mcw-t" style="${pos(11, 668 + i * 17)}">${esc(k)}</span><span class="mcw-t" style="${pos(two, 668 + i * 17)}">${esc(v)}</span>`).join('')}
    <span class="mcw-leg ok" style="${pos(8, 887)}"></span><span class="mcw-t" style="${pos(27, 887)}">= edited</span>
    <span class="mcw-dis" style="${pos(7, 911)}"></span><span class="mcw-t" style="${pos(27, 910)}">= disabled</span>
    <div class="mcw-panel" style="${pos(win.px - 1, TOP, W - win.px - 7, 808)}"></div>
    <div class="mcw-page" data-page></div>
    <label class="mcw-cb" style="${pos(738, 906)}"><input type="checkbox" checked><i>${tickSvg}</i><span>Generate toolpath</span></label>
    ${['ok', 'cancel', 'add', 'help'].map((b, i) => `<button type="button" class="mcw-bb" tabindex="-1" style="${pos([900, 960, 1020, 1078][i], 899, 50, 27)}" title="${['OK', 'Cancel', 'Add', 'Help'][i]}"><span style="background-image:url(${I[b]})"></span></button>`).join('')}`;
}

// the sixteen toolpaths on the Toolpath Type page: click one to open it, like Mastercam does
const TYPES = [['mx-curve', 'mx-swarf-milling', 'mx-unified', 'mx-deburr', 'mx-pocketing'], ['mx-rotary-advanced', 'mx-flow', 'mx-mesh', 'mx-auto32', 'mx-swarf'], ['mx-rotary', 'mx-convert', 'mx-blade', 'mx-port-expert', 'mx-port'], ['mx-multisurface']];

const none = () => ({ default: {} });
const LOAD = {
  2025: async (id) => (await import(`../data/shots/${id}.js`)).default,
  // a page with no 2022 capture falls back on the 2025 one, marked `old`
  2022: async (id) => {
    const [own, all, old] = await Promise.all([import(`../data/shots22/${id}.js`), import('../data/shots22/common.js'), WINDOWS[id] ? import(`../data/shots/${id}.js`) : none()]);
    const px = WIN22[id].px, out = {};
    for (const [k, v] of Object.entries(old.default)) out[k] = v.map((x) => ({ ...x, old: 1 }));
    for (const [k, v] of Object.entries({ ...all.default, ...own.default })) out[k] = v.map((x) => {
      const dx = px - x.x, mv = (q) => q && [q[0] + dx, ...q.slice(1)];
      return { ...x, w: W - 9 - x.x, flush: 1, s: x.s.map((e) => ({ ...e, n: e.f && !/^(mx|v22)-/.test(e.f) && FIELDS[e.f]?.l.includes(e.n) ? labelOf(e.f, e.i) : e.n, c: mv(e.c), l: mv(e.l), m: e.m?.map((m) => [m[0], m[1] + dx, ...m.slice(2)]) })) };
    });
    return out;
  },
};

export function shotWindow(op, params, deep = {}, opts = {}) {
  const year = opts.year || '2025', src = opts.win || (year === '2022' ? WIN22 : WINDOWS)[op.id];
  if (!src) return null;
  const win = { px: 239, year, ...src };
  const d = { id: op.id, name: op.name, op: op.id };
  const gid = (k) => (op.id.startsWith('mx-') || k.startsWith('mx/') ? guideId(k) : guidePageOf(op, k));
  const rows = win.tree.map(([l, k, dep]) => ({ l, k, d: dep }));
  const first = () => {
    if (deep.page) { const i = rows.findIndex((r) => r.k && gid(r.k) === deep.page); if (i >= 0) return i; }
    const i = rows.findIndex((r) => r.k && /\/(cut|input|params)$/.test(r.k)); return i >= 0 ? i : rows.findIndex((r) => r.k);
  };
  return {
    html: raw(`<div class="mcw-wrap shotw" data-mcw>
        <div class="mcw-bar">
          <p class="mcw-hint">${matchMedia('(pointer: coarse)').matches ? 'Tap' : 'Point at'} any setting to read it. Drop-downs, tick boxes and the page tree work.</p>
          <div class="sw-views" data-views hidden></div>
          <button type="button" class="btn ghost sm mcw-about" data-about>${ui.book || ''} About this page</button>
          <label class="mcw-pick" data-pick-wrap><span class="visually-hidden">Page</span><select class="select" data-pick>${rows.map((r, i) => (r.k ? `<option value="${i}">${' '.repeat(r.d)}${esc(r.l)}</option>` : '')).join('')}</select></label>
          <div class="seg" role="group" aria-label="View"><button type="button" data-zoom="fit" aria-pressed="true">Window</button><button type="button" data-zoom="page" aria-pressed="false">Page only</button><button type="button" data-zoom="100" aria-pressed="false">100 %</button></div>
        </div>
        <div class="mcw-grid">
          <div class="mcw-view" data-view><div class="mcw-stage sw-stage" data-stage>${frameHtml(win)}</div></div>
          <aside class="dlg-panel mcw-side" data-panel aria-live="polite"></aside>
        </div>
      </div>`),
    mount(root) {
      const wrap = root.querySelector('[data-mcw]'), view = wrap.querySelector('[data-view]'), stage = wrap.querySelector('[data-stage]');
      const pageEl = stage.querySelector('[data-page]'), treeEl = stage.querySelector('[data-tree]'), panel = wrap.querySelector('[data-panel]'), viewsEl = wrap.querySelector('[data-views]');
      const fine = matchMedia('(hover: hover) and (pointer: fine)');
      const shut = new Set(), chg = new Map(), at = {}; // at: page → which captured view shows
      let data = null, cur = first(), units = [], pinned = null, shown, vizStop = null, about = false, dead = false;
      let zoom = store.get('mcwZoom', ''), lastZ = '', pageBox = [win.px - 4, TOP - 4, W - win.px - 2, 560];

      const key = () => rows[cur].k, label = () => rows[cur].l;
      const views = () => {
        const k = key();
        if (data?.[k]) return data[k];
        return spotViews(k).map(([n, s]) => { // the pages every window shares: their own capture, with its boxes
        const z = 684 / s.w;
        return { n, old: year !== '2025', img: s.img, h: s.h * z, w: 684, s: s.s.map(([f, x, y, w, h, i]) => ({ k: 't', f, i: i ?? 0, n: FIELDS[f] ? labelOf(f, i) : '', l: [x * z + win.px + 1, y * z + TOP, w * z, h * z], own: 1 })) }; });
      };
      const V = () => views()[at[key()] || 0];
      const sigs = (v) => { // the same control has the same name in every view of a page
        if (v.sig) return v.sig;
        const n = {}; v.sig = v.s.map((e) => { const b = `${e.f || e.n}|${e.i ?? ''}|${e.u || ''}|${e.k}`; n[b] = (n[b] || 0) + 1; return `${b}|${n[b]}`; });
        return v.sig;
      };
      const base = (e) => (e.k === 'cb' || e.k === 'rb' ? !!e.on : e.v ?? '');
      const val = (e, sig) => { const k = `${key()}§${sig}`; return chg.has(k) ? chg.get(k) : base(e); };

      const fit = () => {
        const wide = innerWidth > 1100, all = view.parentElement.clientWidth, avail = wide ? all - 358 : all;
        const z = zoom || (avail < 620 ? 'page' : 'fit');
        const [ox, oy, w, h] = z === 'page' ? pageBox : [0, 0, W, H];
        const tall = wide ? Math.max(0.7, (innerHeight - 190) / h) : 9;
        const sc = z === '100' ? 1 : Math.min(z === 'page' ? 1.4 : 1, avail / w, tall);
        wrap.querySelector('.mcw-bar').style.maxWidth = wide && z !== '100' ? `${w * sc + 358}px` : '';
        view.style.width = z === '100' ? '' : `${w * sc}px`;
        panel.style.maxHeight = wide ? `${Math.max(420, h * Math.min(sc, 1))}px` : '';
        stage.style.transform = `scale(${sc}) translate(${-ox}px, ${-oy}px)`;
        view.style.height = `${h * sc}px`;
        view.classList.toggle('pan', z === '100' && avail < W);
        wrap.querySelector('[data-pick-wrap]').hidden = z !== 'page';
        wrap.querySelectorAll('[data-zoom]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.zoom === z)));
        if (lastZ && lastZ !== z) fade(stage, 0.4);
        lastZ = z;
      };
      const ro = new ResizeObserver(fit); ro.observe(view.parentElement); addEventListener('resize', fit);

      // ── the page: picture, hit areas, and the controls you changed drawn over it
      const rectOf = (e) => {
        const r = [e.c, e.l, ...(e.m || []).map((m) => m.slice(1, 5))].filter(Boolean);
        const x = Math.min(...r.map((q) => q[0])), y = Math.min(...r.map((q) => q[1]));
        return [x, y, Math.max(...r.map((q) => q[0] + q[2])) - x, Math.max(...r.map((q) => q[1] + q[3])) - y];
      };
      const ghost = (u) => {
        const { e } = u, v = val(e, u.sig), was = base(e);
        if (v === was) return '';
        const [x, y, w, h] = e.c;
        if (e.k === 'cb') return `<span class="mcw-cb sw-g" style="${pos(x, y)}"><input type="checkbox" tabindex="-1"${v ? ' checked' : ''}><i>${tickSvg}</i></span>${(e.m || []).filter((m) => m[0] === 'ed').map((m) => `<span class="mcw-ed sw-g${v ? ' yel' : ' off'}" style="${pos(...m.slice(1, 5))}">${esc(m[5] ?? '')}</span>`).join('')}`;
        if (e.k === 'rb') return `<span class="mcw-rb sw-g" style="${pos(x, y)}"><input type="radio" tabindex="-1"${v ? ' checked' : ''}><i></i></span>`;
        if (e.k === 'co') return `<span class="mcw-co sw-g" style="${pos(x, y, w, h)}"><span>${esc(v)}</span>${chev}</span>`;
        if (e.k === 'ed') return `<span class="mcw-ed sw-g yel" style="${pos(x, y, w, h)}">${esc(v)}</span>`;
        return '';
      };
      const keepRow = () => { const b = treeEl.querySelector('.mcw-row.on'), box = treeEl.parentElement; if (b && (b.offsetTop < box.scrollTop || b.offsetTop + 18 > box.scrollTop + box.clientHeight)) box.scrollTop = b.offsetTop - box.clientHeight / 2; };
      const paint = () => { pageEl.querySelector('.sw-ghosts').innerHTML = units.filter((u) => u.e.c).map(ghost).join(''); };
      const build = (soft) => {
        treeEl.innerHTML = treeHtml(rows, cur, shut); keepRow();
        const pick = wrap.querySelector('[data-pick]'); if (pick) pick.value = cur;
        const v = V();
        if (!v) { pageEl.innerHTML = ''; units = []; return; }
        const w = v.w || W - 9 - win.px, dx = v.w && !v.flush ? 1 : 0, sg = sigs(v), old = soft && pageEl.querySelector('.sw-pic');
        units = v.s.map((e, i) => ({ e, i, sig: sg[i], r: rectOf(e) })).filter((u) => FIELDS[u.e.f]);
        const order = [...units].sort((a, b) => b.r[2] * b.r[3] - a.r[2] * a.r[3]);
        const isType = /\/type$/.test(key()) && year === '2025';
        pageEl.innerHTML = `<img class="sw-pic" alt="" draggable="false" src="${v.img}" style="${pos(win.px + dx, TOP, w, v.h)}"><span class="sw-ghosts" aria-hidden="true"></span>
          ${order.map((u) => `<button type="button" class="sw-u" data-u="${u.i}" aria-label="${esc(u.e.n || FIELDS[u.e.f].l[0])}" style="${pos(u.r[0] - 2, u.r[1] - 2, u.r[2] + 4, u.r[3] + 4)}"></button>`).join('')}
          ${isType ? TYPES.map((row, a) => row.map((id, b) => `<a class="sw-u sw-type${id === op.id ? ' on' : ''}" href="#/op/${id}/window" aria-label="${esc(opById[id]?.name || id)}" style="${pos(250 + b * 75, 92 + a * 75, 74, 68)}"></a>`).join('')).join('') : ''}`;
        if (old && old.src !== pageEl.querySelector('.sw-pic').src) fade(pageEl.querySelector('.sw-pic'), 0.35, 180);
        paint();
        const right = Math.max(w * 0.55, ...units.map((u) => u.r[0] + u.r[2] - win.px + 14));
        pageBox = [win.px - 4, TOP - 4, (innerWidth < 640 ? Math.min(w, right) : w) + 8, Math.max(300, v.h) + 8];
        const vs = views();
        viewsEl.hidden = vs.length < 2; wrap.classList.toggle('has-views', vs.length > 1);
        viewsEl.innerHTML = vs.length < 2 ? '' : `<span class="sw-vl">Shown with</span>${vs.length > 5 ? `<select class="select" data-vs aria-label="Shown with">${vs.map((x, i) => `<option value="${i}"${x === v ? ' selected' : ''}>${esc(x.n || 'As it opens')}</option>`).join('')}</select>`
          : `<div class="seg" role="group" aria-label="Shown with">${vs.map((x, i) => `<button type="button" data-v="${i}" aria-pressed="${x === v}">${esc(x.n || 'As it opens')}</button>`).join('')}</div>`}`;
        fit(); markPinned();
      };

      // ── the card
      const gpOf = () => { const id = gid(key()); return op.pages.find((g) => g.id === id) || (/\/type$/.test(key()) ? { id: null, name: 'Toolpath Type', intro: `Which toolpath this is. Click another one to open it. ${op.chaining || ''}`, params: [] } : null); };
      const paramOf = (e) => {
        const gp = gpOf(); if (!gp || !e) return null;
        const own = e.f.startsWith('mx-') && gp.params.find((q) => q.id === e.f.slice(3));
        if (own) return { id: own.id, name: own.name, fr: own.fr, viz: own.viz };
        return e.f.startsWith('mx-') ? null : paramFor(e.f, e.i, gp.params);
      };
      const cap = () => V().img.split('/').pop().replace(/\.webp$/, '');
      const optsOf = (u) => {
        const o = FIELDS[u.e.f]?.o || Object.fromEntries((FIELD_CHOICES[u.e.f] || FIELD_CHOICES[`${u.e.f}:${u.e.n}`] || []).map?.((x) => [x[0], x[1]]) || []);
        const all = Object.keys(o); if (!all.length) return [];
        const above = units.filter((x) => x.e.k === 'co' && x.e.c[1] < u.e.c[1] && u.e.c[1] - x.e.c[1] < 40 && Math.abs(x.e.c[0] - u.e.c[0]) < 20).map((x) => val(x.e, x.sig)).pop();
        const L = u.e.f.startsWith('mx-') ? optionsFor(u.e.f, cap(), all, base(u.e), above) : all;
        return L.map((t) => [t, o[t] ?? o[all.find((a) => low(a) === low(t))] ?? '']);
      };
      const choices = (u, keep) => {
        if (u.e.k !== 'co') return '';
        const L = optsOf(u); if (L.length < 2) return '';
        const v = val(u.e, u.sig);
        return `<section class="mcw-ch${keep ? ' live' : ''}"><h3 class="mcw-h">${L.length} choices${u.e.d ? ' <span class="muted">· greyed in this setup</span>' : ''}</h3>
          <div class="mcw-ch-list" role="radiogroup" aria-label="Choices"><span class="mcw-ch-hl" aria-hidden="true"></span>${L.map(([t, x]) => `<button type="button" role="radio" data-ch="${esc(t)}" aria-checked="${low(t) === low(v)}" ${u.e.d || !keep ? 'tabindex="-1"' : ''} class="${u.e.d ? 'dis' : ''}"><b>${esc(t)}</b>${x ? `<span>${esc(x)}</span>` : ''}</button>`).join('')}</div></section>`;
      };
      const lightChoice = (preview) => {
        const sec = panel.querySelector('.mcw-ch'), hl = sec?.querySelector('.mcw-ch-hl'), b = preview || sec?.querySelector('[aria-checked="true"]');
        if (!hl) return;
        hl.classList.toggle('preview', !!preview);
        hl.style.opacity = b ? 1 : 0;
        if (b) { hl.style.transform = `translateY(${b.offsetTop}px)`; hl.style.height = `${b.offsetHeight}px`; }
      };
      const card = (u, keep) => {
        const gp = gpOf(), p = paramOf(u.e), k = gp?.id && p?.id ? `${op.id}/${gp.id}/${p.id}` : null;
        const vn = V().n && views().length > 1 ? V().n : '';
        return liveCard({ d, page: label(), variant: vn, fid: u.e.f, li: u.e.i, p, keep, key: k, choices: choices(u, keep), title: u.e.n && u.e.n.length > 2 ? u.e.n : '', saved: k && !!store.get('bookmarks', {})[k], note: k && store.get('notes', {})[k] });
      };
      const noteOf = () => {
        if (year === '2025') return '';
        const v = V(), f = v?.img && FROM.find(([re]) => re.test(cap()))?.[1];
        if (v?.old) return '<p class="sw-note">This picture is from Mastercam 2025. We have no 2022 capture of this page, so a field can sit elsewhere.</p>';
        if (op.id === 'mx-unified' && /\/cut$/.test(key()) && v?.n && v.n !== 'Unified') return `<p class="sw-note">In 2022, ${esc(v.n)} is a toolpath of its own. From 2023 on it is a style inside Unified.</p>`;
        return f && f !== op.name ? `<p class="sw-note">Captured on ${f}. ${esc(op.name)} uses the same page; a field or two can differ.</p>` : '';
      };
      const overview = () => {
        const gp = gpOf(), seen = new Set(); let list = [];
        units.forEach((u) => { const l = u.e.n || FIELDS[u.e.f].l[0]; if (l.length < 3 || seen.has(low(l)) || FIELDS[u.e.f].frame) return; seen.add(low(l)); list.push([u.i, l]); });
        const ver = gp?.id && store.get('verified', {})[`${op.id}/${gp.id}`];
        const names = list.map(([, l]) => low(l)); list = list.filter(([, l]) => !names.some((n) => n !== low(l) && n.startsWith(`${low(l)} `)));
        return `<p class="dlg-where">${esc(op.name)}${year !== '2025' ? ` · Mastercam ${year}` : ''}</p><h2>${esc(label())}</h2>
          ${gp?.fr ? `<p class="dlg-fr" lang="fr">${esc(gp.fr)}</p>` : ''}
          ${gp?.intro ? `<p class="dlg-what">${esc(gp.intro)}</p>` : ''}
          ${noteOf()}
          ${list.length ? `<p class="muted mcw-how">${fine.matches ? 'Point at a field to read it here; click it to keep it.' : 'Tap a field to read it.'} Or pick one below.</p><h3 class="mcw-h">On this page</h3><div class="mcw-chips">${list.map(([i, l]) => `<button type="button" data-ov="${i}">${esc(l)}</button>`).join('')}</div>` : ''}
          ${gp?.id ? `<p class="mcw-ver"><button class="btn ghost sm" type="button" data-verify="${op.id}/${gp.id}" aria-pressed="${!!ver}">${ui.check} ${ver ? 'Checked in my Mastercam' : 'Mark as checked in my Mastercam'}</button></p>` : ''}`;
      };
      const show = (html, keep, k, open) => {
        if (shown === k) return;
        shown = k;
        try { vizStop?.(); } catch { /* gone */ } vizStop = null;
        panel.innerHTML = html; panel.classList.toggle('open', open); panel.classList.toggle('pinned', !!keep);
        if (keep) panel.scrollTop = 0;
        fade(panel.firstElementChild, 0.25, 120);
        const vz = panel.querySelector('.dlg-viz'); if (vz) vizStop = mountViz(vz.dataset.viz, vz);
        const hl = panel.querySelector('.mcw-ch-hl'); if (hl) { hl.style.transition = 'none'; lightChoice(); void hl.offsetWidth; hl.style.transition = ''; }
      };
      const byI = (i) => units.find((u) => u.i === i);
      const rest = () => (pinned != null && byI(pinned) ? show(card(byI(pinned), true), true, `pin:${key()}:${at[key()] || 0}:${pinned}`, true) : show(overview(), false, about ? 'about' : null, about));
      const url = (h) => { try { history.replaceState(history.state, '', h); } catch { /* sandboxed */ } };
      const link = (p) => { const gp = gpOf(); return (gp?.id ? `#/op/${op.id}/${gp.id}${p ? `/${p.id}` : ''}` : `#/op/${op.id}/window`) + (opts.q || ''); };
      const markPinned = () => pageEl.querySelectorAll('.sw-u.pin, [data-u]').forEach((n) => n.classList.toggle('pin', pinned != null && +n.dataset.u === pinned));
      const pin = (u) => { pinned = u.i; shown = undefined; rest(); markPinned(); url(link(paramOf(u.e))); };
      const unpin = () => { pinned = null; shown = undefined; rest(); markPinned(); url(link()); };
      const go = (i) => {
        if (i === cur || !rows[i]?.k) return;
        cur = i; pinned = null; shown = undefined; closeMenu(); build(); rest(); fade(pageEl, 0.2);
        const gp = gpOf(); if (gp?.id) markVisited(op.id, gp.id);
        url(link());
      };

      // ── changing a control
      const flips = (from, to, sig) => { // how many other ticks and buttons would change with that picture
        const a = new Map(sigs(from).map((s, i) => [s, from.s[i]])); let n = 0;
        sigs(to).forEach((s, i) => { const o = a.get(s), e = to.s[i]; if (o && s !== sig && (e.k === 'cb' || e.k === 'rb') && val(o, s) !== base(e)) n++; });
        return n;
      };
      const change = (u, v) => {
        const k = (s) => `${key()}§${s}`, vs = views(), now = V(), { e } = u;
        if (e.k === 'rb') units.filter((x) => x.e.k === 'rb' && x !== u && (x.e.u || '') === (e.u || '') && (Math.abs(x.e.c[0] - e.c[0]) < 5 || Math.abs(x.e.c[1] - e.c[1]) < 6)).forEach((x) => chg.set(k(x.sig), false));
        chg.set(k(u.sig), v);
        let best = null;
        vs.forEach((w, i) => {
          if (w === now) return;
          const j = sigs(w).indexOf(u.sig); const named = e.k === 'co' && w.n && (low(w.n) === low(v) || low(w.n).startsWith(low(v)));
          if (!named && (j < 0 || low(base(w.s[j])) !== low(v))) return;
          const f = flips(now, w, u.sig), ok = named || f <= (e.k === 'co' ? 2 : 1);
          if (ok && (!best || (named && !best.named) || (named === best.named && f < best.f))) best = { i, f, named };
        });
        if (best && low(base(e)) !== low(v)) {
          at[key()] = best.i; chg.delete(k(u.sig));
          build(true);
          const n = sigs(V()).indexOf(u.sig); pinned = n >= 0 ? n : null; shown = undefined; rest(); markPinned();
        } else { paint(); shown = undefined; rest(); }
      };

      let menu = null, menuU = null;
      const closeMenu = () => { menu?.remove(); menu = null; menuU = null; };
      const openMenu = (u) => {
        const L = optsOf(u); if (L.length < 2) return;
        closeMenu(); menuU = u;
        const [x, y, w, h] = u.e.c, v = val(u.e, u.sig), room = H - (y + h + 1), tall = L.length * 19 + 6;
        menu = document.createElement('ul'); menu.className = 'mcw-menu'; menu.setAttribute('role', 'listbox');
        menu.style.cssText = pos(x, tall > room ? Math.max(4, y - tall) : y + h + 1, w) + ';min-width:max-content';
        menu.innerHTML = L.map(([t]) => `<li role="option" data-o="${esc(t)}" aria-selected="${low(t) === low(v)}">${esc(t)}</li>`).join('');
        stage.appendChild(menu);
        if (!reduce()) menu.animate([{ opacity: 0, transform: 'translateY(-4px)' }, { opacity: 1, transform: 'none' }], { duration: 120, easing: 'ease-out' });
        menu.addEventListener('pointermove', (ev) => { const li = ev.target.closest('li'); if (!li) return; menu.querySelectorAll('li').forEach((n) => n.setAttribute('aria-selected', String(n === li))); lightChoice([...panel.querySelectorAll('[data-ch]')].find((b) => b.dataset.ch === li.dataset.o)); });
      };
      let typing = null;
      const type = (u) => { // a yellow box: type in it, like in the window
        const [x, y, w, h] = u.e.c, inp = document.createElement('input');
        inp.className = 'mcw-ed yel sw-in'; inp.value = val(u.e, u.sig); inp.style.cssText = pos(x, y, w, h); inp.setAttribute('aria-label', u.e.n || '');
        pageEl.appendChild(inp); inp.focus({ preventScroll: true }); inp.select(); typing = inp;
        const done = () => { if (typing !== inp) return; typing = null; const v = inp.value.trim(); inp.remove(); if (v !== base(u.e)) chg.set(`${key()}§${u.sig}`, v); else chg.delete(`${key()}§${u.sig}`); paint(); };
        inp.addEventListener('blur', done); inp.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') inp.blur(); });
      };

      const onClick = (e) => {
        if (e.target.closest?.('.dlg-viz') || e.target === typing) return;
        const li = e.target.closest('.mcw-menu li');
        if (li) { const u = menuU; closeMenu(); change(u, li.dataset.o); return; }
        const was = menuU; closeMenu();
        const zb = e.target.closest('[data-zoom]'); if (zb) { zoom = zb.dataset.zoom; store.set('mcwZoom', zoom); fit(); return; }
        const vb = e.target.closest('[data-v]'); if (vb && viewsEl.contains(vb)) { setView(+vb.dataset.v); return; }
        if (e.target.closest('[data-close]')) { about = false; unpin(); return; }
        if (e.target.closest('[data-about]')) { about = true; pinned = null; shown = undefined; rest(); markPinned(); return; }
        const ov = e.target.closest('[data-ov]'); if (ov) { pin(byI(+ov.dataset.ov)); return; }
        const ch = e.target.closest('[data-ch]');
        if (ch && panel.contains(ch)) { const u = byI(pinned); if (u && !u.e.d) change(u, ch.dataset.ch); return; }
        const bm = e.target.closest('[data-bm]');
        if (bm) {
          const k = bm.dataset.bm, all = store.get('bookmarks', {}), [, gid, pid] = k.split('/'), gp = op.pages.find((g) => g.id === gid), p = gp?.params.find((q) => q.id === pid);
          if (all[k]) { delete all[k]; toast('Removed from saved'); } else { all[k] = { href: `#/op/${k}`, title: p?.name || k, sub: `${op.name} › ${gp?.name || ''}`, ts: Date.now() }; toast('Saved'); }
          store.set('bookmarks', all); bm.setAttribute('aria-pressed', String(!!all[k])); bm.innerHTML = `${all[k] ? ui.savedFill : ui.saved} ${all[k] ? 'Saved' : 'Save'}`; return;
        }
        const no = e.target.closest('[data-note-open]');
        if (no) { const box = panel.querySelector('.note-box'); box.hidden = !box.hidden; no.setAttribute('aria-expanded', String(!box.hidden)); if (!box.hidden) box.querySelector('textarea').focus(); return; }
        const cp = e.target.closest('[data-copy-k]');
        if (cp) { const u = `${location.origin}${location.pathname}#/op/${cp.dataset.copyK}`; navigator.clipboard?.writeText(u).then(() => toast('Link copied'), () => toast(u)); return; }
        const vf = e.target.closest('[data-verify]');
        if (vf) { const all = store.get('verified', {}), k = vf.dataset.verify; if (all[k]) delete all[k]; else all[k] = Date.now(); store.set('verified', all); shown = undefined; rest(); return; }
        if (panel.contains(e.target)) return;
        const ex = e.target.closest('[data-exp]'); if (ex) { const i = +ex.dataset.exp; shut.has(i) ? shut.delete(i) : shut.add(i); treeEl.innerHTML = treeHtml(rows, cur, shut); return; }
        const row = e.target.closest('[data-row]');
        if (row) { const i = +row.dataset.row; go(rows[i].k ? i : rows.findIndex((r, j) => j > i && r.k)); return; }
        const ub = e.target.closest('[data-u]');
        if (!ub) { if (pinned != null && e.target.closest('[data-stage]')) unpin(); return; }
        const u = byI(+ub.dataset.u), on = u.e;
        const [bx, , bw] = on.c || [0, 0, 0];
        pin(u);
        if (on.d || !on.c) return;
        if (on.k === 'cb') change(u, !val(on, u.sig));
        else if (on.k === 'rb') { if (!val(on, u.sig)) change(u, true); }
        else if (on.k === 'co') { if (was !== u) openMenu(u); }
        else if (on.k === 'ed' && fine.matches && bx + bw) type(u);
      };
      const setView = (i) => { at[key()] = i; for (const k of [...chg.keys()]) if (k.startsWith(`${key()}§`)) chg.delete(k); pinned = null; shown = undefined; build(true); rest(); };
      const onChange = (e) => { if (e.target.matches('[data-pick]')) go(+e.target.value); else if (e.target.matches('[data-vs]')) setView(+e.target.value); };
      const onNote = (e) => { const ta = e.target.closest('[data-note-k]'); if (!ta) return; const all = store.get('notes', {}); if (ta.value.trim()) all[ta.dataset.noteK] = ta.value; else delete all[ta.dataset.noteK]; store.set('notes', all); };
      let hovT = 0, lastH = null;
      const onOver = (e) => {
        if (!fine.matches || menu || e.pointerType === 'touch') return;
        const n = e.target.closest?.('[data-u]'), i = n ? +n.dataset.u : null;
        if (i === lastH) return; lastH = i; clearTimeout(hovT);
        hovT = setTimeout(() => { if (i == null) rest(); else if (i !== pinned) show(card(byI(i), false), false, `hov:${cur}:${i}`, false); else rest(); }, i == null ? 140 : 60);
      };
      const onLeave = () => { lastH = null; clearTimeout(hovT); hovT = setTimeout(rest, 160); };
      const onKey = (e) => {
        if (menu) {
          const lis = [...menu.children], n = lis.findIndex((x) => x.getAttribute('aria-selected') === 'true');
          if (e.key === 'Escape') { closeMenu(); e.preventDefault(); }
          else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { const m = lis[Math.max(0, Math.min(lis.length - 1, n + (e.key === 'ArrowDown' ? 1 : -1)))]; lis.forEach((x) => x.setAttribute('aria-selected', String(x === m))); lightChoice([...panel.querySelectorAll('[data-ch]')].find((b) => b.dataset.ch === m.dataset.o)); e.preventDefault(); }
          else if (e.key === 'Enter' && n >= 0) { const u = menuU, o = lis[n].dataset.o; closeMenu(); change(u, o); e.preventDefault(); }
          return;
        }
        if (e.key === 'Escape' && pinned != null && !typing) unpin();
      };
      wrap.addEventListener('click', onClick); wrap.addEventListener('change', onChange); panel.addEventListener('input', onNote);
      panel.addEventListener('pointerover', (e) => { const b = e.target.closest('[data-ch]'); if (b && fine.matches && !b.classList.contains('dis')) lightChoice(b); });
      panel.addEventListener('pointerout', (e) => { if (e.target.closest('.mcw-ch-list')) lightChoice(); });
      pageEl.addEventListener('pointerover', onOver); pageEl.addEventListener('pointerleave', onLeave);
      addEventListener('keydown', onKey);
      wrap.swDebug = () => ({ units, cur, rows, views: views(), at, go, setView });

      fit(); treeEl.innerHTML = treeHtml(rows, cur, shut);
      (opts.load ? opts.load() : LOAD[year](op.id)).then((m) => {
        if (dead) return;
        data = m; build(); rest();
        const gp = gpOf(); if (gp?.id) markVisited(op.id, gp.id);
        if (deep.param) {
          const ps = gp?.params || [], has = (v) => v.s.findIndex((e) => e.f && (e.f === `mx-${deep.param}` || (!e.f.startsWith('mx-') && paramFor(e.f, e.i, ps)?.id === deep.param))), vs = views();
          let i = has(vs[0]); if (i < 0) { const n = vs.findIndex((v) => has(v) >= 0); if (n > 0) { at[key()] = n; build(); i = has(vs[n]); } }
          const u = i >= 0 ? byI(i) : units.find((x) => paramOf(x.e)?.id === deep.param); if (u) pin(u);
        }
      }, () => { panel.innerHTML = '<p class="dlg-what">This window needs a connection the first time. Go online and open it again.</p>'; });
      return () => { dead = true; ro.disconnect(); removeEventListener('resize', fit); removeEventListener('keydown', onKey); clearTimeout(hovT); try { vizStop?.(); } catch { /* gone */ } };
    },
  };
}
