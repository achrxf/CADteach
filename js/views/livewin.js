// Live Mastercam windows: the 2025 dialog rebuilt in HTML at the exact positions of the capture
// (1136 × 934 window pixels), so every drop-down opens, every box ticks and the page changes the way
// Mastercam does it. Point at any control to read what it does (tap on a phone).
// Specs live in js/data/live/<op>.js; a page with no live spec shows its capture with the hotspots.
import { esc, store, raw } from '../util.js';
import { dialogFor, fieldCard } from './dialogs.js';
import { SPOTS } from '../data/dialog-spots.js';
import { LIVE } from '../data/live/index.js';
import { mountViz } from '../viz/param-viz.js';

export const hasLive = (opId) => !!LIVE[opId];
const W = 1136, H = 934, CROP = { x: 450, y: 80 }; // capture size; hotspot images start at the panel

// ───────────────────────────── drawing the controls (one HTML string per item)
const px = (n) => `${n}px`;
const pos = (x, y, w, h) => `left:${px(x)};top:${px(y)}${w != null ? `;width:${px(w)}` : ''}${h != null ? `;height:${px(h)}` : ''}`;
const chev = '<svg viewBox="0 0 10 6" aria-hidden="true"><path d="M1 1l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.1"/></svg>';
const tick = '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2.6 6.3l2.3 2.3 4.6-5" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';

function itemHtml(it, i) {
  const [t, x, y] = it, o = it.o || {};
  const a = `data-i="${i}"${o.id ? ` data-id="${o.id}"` : ''}`;
  switch (t) {
    case 't': return `<span class="mcw-t${o.b ? ' b' : ''}${o.bg ? ' bg' : ''}" ${a} style="${pos(x, y)}">${esc(it[3])}</span>`;
    case 'cb': return `<label class="mcw-cb${o.bg ? ' bg' : ''}" ${a} style="${pos(x, y)}"><input type="checkbox"${it[4] ? ' checked' : ''}><i>${tick}</i>${it[3] ? `<span>${esc(it[3])}</span>` : ''}</label>`;
    case 'rb': return `<label class="mcw-rb" ${a} style="${pos(x, y)}"><input type="radio" name="${o.g}"${it[4] ? ' checked' : ''}><i></i>${it[3] ? `<span>${esc(it[3])}</span>` : ''}</label>`;
    case 'ed': return `<input class="mcw-ed${o.yel ? ' yel' : ''}" ${a} style="${pos(x, y, it[3], it[4])}" value="${esc(it[5])}" spellcheck="false" aria-label="${esc(o.label || '')}">`;
    case 'co': return `<button type="button" class="mcw-co" ${a} style="${pos(x, y, it[3], it[4])}" aria-haspopup="listbox"><span>${esc(it[5])}</span>${chev}</button>`;
    case 'gb': return `<fieldset class="mcw-gb" ${a} style="${pos(x, y, it[3], it[4])}">${it[5] == null ? '' : `<legend>${o.cb != null ? `<label class="mcw-cb in"><input type="checkbox" data-id="${o.cbid}"${o.cb ? ' checked' : ''}><i>${tick}</i><span>${esc(it[5])}</span></label>` : esc(it[5])}</legend>`}</fieldset>`;
    case 'im': return `<span class="mcw-im${o.f ? ' hit' : ''}" ${a} style="${pos(x, y, it[3], it[4])};background-image:url(${it[5]})"></span>`;
    case 'ib': return `<button type="button" class="mcw-bt ib" ${a} style="${pos(x, y, it[3], it[4])}" aria-label="${esc(o.label || '')}"><span style="background-image:url(${it[5]})"></span></button>`;
    case 'bt': return `<button type="button" class="mcw-bt" ${a} style="${pos(x, y, it[3], it[4])}">${esc(it[5])}</button>`;
    case 'ln': return `<span class="mcw-ln" ${a} style="${pos(x, y, it[3], it[4])}"></span>`;
    default: return '';
  }
}

// ───────────────────────────── the frame: title, toolbar, page tree, quick view, buttons
function treeHtml(spec, cur, open, state) {
  const rows = spec.tree.filter((r) => !r.parent || open.has(r.parent));
  const ROW = 16, Y0 = 84;
  let lines = '', items = '';
  const lx = (dep) => 15 + dep * 19; // x of the vertical dotted line of that depth
  rows.forEach((r, i) => {
    const y = Y0 + i * ROW, cy = y + 7.5, tx = 47 + r.d * 19;
    lines += `<path d="M${lx(r.d) + 0.5} ${cy}H${tx - 3}"/>`;
    if (r.kids) {
      const box = lx(r.d) - 4;
      items += `<button type="button" class="mcw-exp" data-exp="${esc(r.k || r.l)}" style="${pos(box, cy - 4.5)}" aria-label="${open.has(r.k || r.l) ? 'Collapse' : 'Expand'} ${esc(r.l)}">${open.has(r.k || r.l) ? '−' : '+'}</button>`;
    }
    const dis = r.dis && !state[r.dis];
    if (r.l) items += `<button type="button" class="mcw-row${r.k === cur ? ' on' : ''}" data-row="${esc(r.k || '')}" style="${pos(tx - 2, y)}">${esc(r.l)}</button>`;
    if (dis) items += `<span class="mcw-dis" style="${pos(tx - 15, y + 2)}"></span>`;
  });
  // vertical dotted lines: from the first row of a level to the last sibling
  const runs = {};
  rows.forEach((r, i) => { const k = `${r.d}:${r.parent || ''}`; (runs[k] ||= []).push(i); });
  for (const [k, ix] of Object.entries(runs)) {
    const d = +k.split(':')[0], a = ix[0], b = ix[ix.length - 1];
    const top = d === 0 ? Y0 + 7.5 : Y0 + a * ROW - 3;
    lines += `<path d="M${lx(d) + 0.5} ${top}V${Y0 + b * ROW + 7.5}"/>`;
  }
  return `<svg class="mcw-tl" viewBox="0 0 ${W} ${H}" aria-hidden="true">${lines}</svg>${items}`;
}

function frameHtml(spec) {
  return `
    <div class="mcw-title"><span class="mcw-ico" style="background-image:url(${spec.img.icon})"></span><span>${esc(spec.title)}</span><span class="mcw-close" aria-hidden="true">✕</span></div>
    <span class="mcw-im" style="${pos(0, 27, 212, 43)};background-image:url(${spec.img.toolbar})"></span>
    <span class="mcw-sep" style="${pos(0, 70, W, 1)}"></span>
    <div class="mcw-box" style="${pos(3, 81, 440, 548)}"></div>
    <div class="mcw-tree" data-tree></div>
    <span class="mcw-t" style="${pos(4, 643)}">Quick View Settings</span>
    <div class="mcw-box" style="${pos(4, 657, 438, 211)}"></div>
    ${spec.qv.map(([k, v], i) => `<span class="mcw-t" style="${pos(11, 665 + i * 17)}">${esc(k)}</span><span class="mcw-t" style="${pos(207, 665 + i * 17)}">${esc(v)}</span>`).join('')}
    <span class="mcw-leg ok" style="${pos(8, 887)}"></span><span class="mcw-t" style="${pos(27, 887)}">= edited</span>
    <span class="mcw-dis" style="${pos(7, 911)}"></span><span class="mcw-t" style="${pos(27, 910)}">= disabled</span>
    <div class="mcw-panel" style="${pos(450, 82, 684, 804)}"></div>
    <div class="mcw-page" data-page></div>
    <label class="mcw-cb" style="${pos(754, 905)}"><input type="checkbox" checked><i>${tick}</i><span>Generate toolpath</span></label>
    ${['ok', 'cancel', 'add', 'help'].map((b, i) => `<button type="button" class="mcw-bb" style="${pos([900, 960, 1020, 1078][i], 899, i === 2 ? 50 : 50, 27)}" title="${['OK', 'Cancel', 'Add', 'Help'][i]}"><span style="background-image:url(${spec.img[b]})"></span></button>`).join('')}`;
}

// ───────────────────────────── page content
function visible(it, st) {
  const o = it.o || {};
  if (o.sh) { const v = st[o.sh[0]]; if (!o.sh.slice(1).includes(v)) return false; }
  return true;
}
function enabled(it, st) {
  const o = it.o || {};
  if (o.dis) return false;
  // a key is on when its box is ticked, or when it is the radio picked in a group
  const on = (c) => !!st[c] && (st[c] === true || typeof st[c] === 'string') || Object.values(st).includes(c);
  for (const c of [].concat(o.d || [])) {
    if (c.startsWith('!')) { if (on(c.slice(1))) return false; } else if (!on(c)) return false;
  }
  return true;
}

// the hotspot under a point of the page → the field it explains. The capture's boxes mostly cover the
// label, so a value box with nothing under it takes the field of the label on its row (left), else the
// line just above (second line of a two-line label).
function fieldAt(key, x, y) {
  const e = SPOTS[key];
  if (!e) return null;
  const sx = x - CROP.x, sy = y - CROP.y;
  let best = null;
  for (const [fid, bx, by, bw, bh, li] of e.s) {
    if (sx >= bx - 2 && sx <= bx + bw + 2 && sy >= by - 2 && sy <= by + bh + 2) {
      const area = bw * bh;
      if (!best || area < best.area) best = { fid, li, area };
    }
  }
  if (best) return best;
  let row = null;
  for (const [fid, bx, by, bw, bh, li] of e.s) {
    if (sy < by - 4 || sy > by + bh + 4) continue;
    const gap = sx - (bx + bw);
    if (gap >= -4 && gap < 320 && (!row || gap < row.gap)) row = { fid, li, gap };
  }
  if (row) return row;
  let up = null;
  for (const [fid, bx, by, bw, bh, li] of e.s) {
    const dy = sy - (by + bh);
    if (dy >= -2 && dy < 18 && sx >= bx - 8 && sx <= bx + bw && (!up || dy < up.dy)) up = { fid, li, dy };
  }
  return up;
}

// ───────────────────────────── public: the live window for an op
const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const fade = (el, from = 0, ms = 140) => { if (!reduce() && el?.animate) el.animate([{ opacity: from }, { opacity: 1 }], { duration: ms, easing: 'ease-out' }); };

export function liveWindow(op, params) {
  const spec = LIVE[op.id];
  const d = dialogFor(op.id);
  if (!spec || !d) return null;
  return {
    html: raw(`<div class="mcw-wrap" data-mcw>
        <div class="mcw-bar">
          <p class="mcw-hint muted">Tap a field to read it. The drop-downs, boxes and page tree work like in Mastercam.</p>
          <label class="mcw-pick" data-pick-wrap><span class="visually-hidden">Page</span><select class="select" data-pick>${spec.tree.filter((r) => r.k && spec.pages[r.k]).map((r) => `<option value="${esc(r.k)}">${' '.repeat(r.d)}${esc(r.l)}</option>`).join('')}</select></label>
          <div class="seg" role="group" aria-label="View"><button type="button" data-zoom="fit" aria-pressed="true">Window</button><button type="button" data-zoom="page" aria-pressed="false">Page only</button><button type="button" data-zoom="100" aria-pressed="false">100 %</button></div>
        </div>
        <div class="mcw-grid">
          <div class="mcw-view" data-view><div class="mcw-stage" data-stage>${frameHtml(spec)}</div></div>
          <aside class="dlg-panel mcw-side" data-panel aria-live="polite"></aside>
        </div>
      </div>`),
    mount(root) {
      const wrap = root.querySelector('[data-mcw]');
      const view = wrap.querySelector('[data-view]'), stage = wrap.querySelector('[data-stage]');
      const pageEl = stage.querySelector('[data-page]'), treeEl = stage.querySelector('[data-tree]');
      const panel = wrap.querySelector('[data-panel]');
      const fine = matchMedia('(hover: hover) and (pointer: fine)');
      const st = { ...spec.state };
      const open = new Set(spec.open || []);
      let cur = spec.start, items = [], els = [], fids = [], pinned = null, shown, vizStop = null, zoom = store.get('mcwZoom', '');

      // scale the 1136 × 934 window into the space we have
      let lastZ = '';
      const fit = () => {
        const avail = view.clientWidth;
        const z = zoom || (avail < 620 ? 'page' : 'fit');
        // Page only: just the page area (the tree becomes the drop-down above), as big as it fits
        const [ox, oy, w, h] = z === 'page' ? [450, 80, 686, 808] : [0, 0, W, H];
        const sc = z === '100' ? 1 : Math.min(z === 'page' ? 1.4 : 1, avail / w);
        stage.style.transform = `scale(${sc}) translate(${-ox}px, ${-oy}px)`;
        view.style.height = `${h * sc}px`;
        view.classList.toggle('pan', z === '100' && avail < W);
        wrap.querySelector('[data-pick-wrap]').hidden = z !== 'page';
        wrap.querySelectorAll('[data-zoom]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.zoom === z)));
        if (lastZ && lastZ !== z) fade(stage, 0.4);
        lastZ = z;
      };
      const ro = new ResizeObserver(fit); ro.observe(view);

      const pageSpec = () => spec.pages[cur];
      const keyFor = () => {
        const ps = pageSpec();
        const v = ps.variant ? st[ps.variant] : null;
        const k = ps.variant && v ? `${ps.key}@${v}` : ps.key; // the left column shows on every variant
        return SPOTS[k] ? k : ps.key;
      };
      const label = () => spec.tree.find((r) => r.k === cur)?.l || '';

      // ── the explanation card, always in the same place (right of the window; a sheet on small screens)
      const hint = () => `<div class="dlg-hint"><p><b>${esc(label())}</b></p><p class="muted">${fine.matches
        ? 'Point at a field to read it here. Click it to keep it (and see its drawing). The drop-downs, boxes and page tree work like in Mastercam.'
        : 'Tap a field to read it. Tap a drop-down to open it.'}</p></div>`;
      const card = (fid, li, keep, it) => {
        const ps = pageSpec();
        const v = ps.variant && it?.o?.sh ? (spec.optionText?.[st[ps.variant]] || st[ps.variant]) : '';
        return fieldCard({ d: dialogFor(op.id), pk: keyFor(), page: label(), variant: v, fid, li, keep, params });
      };
      const showCard = (html, keep, key) => {
        if (shown === key) return;
        shown = key;
        try { vizStop?.(); } catch { /* gone */ } vizStop = null;
        panel.innerHTML = html;
        panel.classList.toggle('open', !!key);
        panel.classList.toggle('pinned', !!keep);
        fade(panel.firstElementChild, 0.25, 120);
        const vz = panel.querySelector('.dlg-viz'); if (vz) vizStop = mountViz(vz.dataset.viz, vz);
      };
      const rest = () => (pinned ? showCard(card(pinned.fid, pinned.li, true, pinned.it), true, 'pin:' + pinned.fid + ':' + pinned.li) : showCard(hint(), false, null));
      const pin = (f, it) => { pinned = { ...f, it }; shown = null; rest(); markPinned(); };
      const unpin = () => { pinned = null; rest(); markPinned(); };
      const markPinned = () => els.forEach((el, i) => el?.classList.toggle('pin', !!pinned && fids[i]?.fid === pinned.fid));

      // ── the page: built once per page, then only its state changes (no flicker, typing is kept)
      const fieldFor = (it) => {
        if (it?.o?.f) return { fid: it.o.f, li: it.o.li ?? 0 };
        if (!it || it[0] === 'ln' || (it[0] === 'im' && !it.o?.f) || (it[0] === 'gb' && it[5] == null)) return null;
        const [t, x, y] = it;
        const [px, py] = t === 'ed' || t === 'co' || t === 'ib' ? [x + 4, y + it[4] / 2] : t === 't' ? [x + 6, y + 4] : [x + 6, y + 6];
        return fieldAt(keyFor(), px, py);
      };
      const build = () => {
        const ps = pageSpec();
        treeEl.innerHTML = treeHtml(spec, cur, open, st);
        const pick = wrap.querySelector('[data-pick]'); if (pick) pick.value = cur;
        items = []; els = []; fids = [];
        if (!ps) { pageEl.innerHTML = ''; return; }
        if (ps.shot) {
          // no live spec yet: the capture of the panel, with its hotspots
          const e = SPOTS[ps.key], k = 684 / e.w; // Tool / Holder were captured smaller
          pageEl.innerHTML = `<span class="mcw-im" style="${pos(CROP.x, CROP.y, 684, e.h * k)};background-image:url(${e.img})"></span>
            ${e.s.map(([fid, x, y, w, h, li], i) => `<span class="mcw-spot" data-spot="${i}" data-f="${fid}" data-li="${li ?? ''}" style="${pos(x * k + CROP.x, y * k + CROP.y, w * k, h * k)}"></span>`).join('')}
            <span class="mcw-shot-note">Picture of this page — not rebuilt yet</span>`;
          return;
        }
        items = ps.items;
        pageEl.innerHTML = items.map((it, i) => itemHtml(it, i)).join('');
        els = items.map((_, i) => pageEl.querySelector(`[data-i="${i}"]`));
        sync(false);
      };
      // apply the state: what shows (variant), what is enabled, ticks, radios, combo text, red marks
      let lastVariant = null;
      const sync = (animate = true) => {
        const ps = pageSpec();
        if (!ps || ps.shot) return;
        const vk = keyFor();
        if (vk !== lastVariant) { fids = items.map((it) => fieldFor(it)); lastVariant = vk; }
        items.forEach((it, i) => {
          const el = els[i]; if (!el) return;
          const vis = visible(it, st);
          if (el.hidden === vis) { el.hidden = !vis; if (vis && animate) fade(el, 0, 160); }
          const on = enabled(it, st);
          el.classList.toggle('off', !on);
          if (el.matches('input, button')) el.disabled = !on; else el.querySelectorAll('input, button').forEach((c) => { c.disabled = !on; });
          const id = it.o?.id;
          if (id && it[0] === 'cb') el.querySelector('input').checked = !!st[id];
          if (id && it[0] === 'rb') el.querySelector('input').checked = st[it.o.g] === id;
          if (id && it[0] === 'co') el.querySelector('span').textContent = (it.o.opts.find(([, v]) => v === st[id]) || [st[id] ?? ''])[0];
        });
        pageEl.querySelectorAll('.mcw-gb input[data-id]').forEach((c) => { c.checked = !!st[c.dataset.id]; });
        // the red "disabled" marks in the tree follow the page's main tick
        treeEl.innerHTML = treeHtml(spec, cur, open, st);
        markPinned();
      };
      const go = (k) => {
        if (k === cur) return;
        cur = k; closeMenu(); pinned = null; shown = undefined; lastVariant = null;
        build(); rest(); fade(pageEl, 0.15, 160);
      };

      // ── drop-down list (keyboard too)
      let menu = null, menuIt = null;
      const closeMenu = () => { menu?.remove(); menu = null; menuIt = null; };
      const choose = (v) => { st[menuIt.o.id] = v; closeMenu(); sync(); };
      const openMenu = (it) => {
        closeMenu();
        const [, x, y, w, h] = it, cur0 = st[it.o.id];
        menuIt = it;
        menu = document.createElement('ul');
        menu.className = 'mcw-menu'; menu.setAttribute('role', 'listbox');
        menu.style.cssText = pos(x, y + h + 1, Math.max(w, it.o.mw || 0));
        menu.innerHTML = it.o.opts.map(([t, v]) => `<li role="option" data-v="${esc(v)}" aria-selected="${v === cur0}">${esc(t)}</li>`).join('');
        stage.appendChild(menu);
        if (!reduce()) menu.animate([{ opacity: 0, transform: 'translateY(-4px)' }, { opacity: 1, transform: 'none' }], { duration: 120, easing: 'ease-out' });
        menu.addEventListener('click', (e) => { const li = e.target.closest('li'); if (li) choose(li.dataset.v); });
        menu.addEventListener('pointermove', (e) => { const li = e.target.closest('li'); if (!li) return; menu.querySelectorAll('li').forEach((n) => n.setAttribute('aria-selected', String(n === li))); });
      };

      const itemOf = (el) => { const n = el?.closest('[data-i]'); return n && pageEl.contains(n) ? items[+n.dataset.i] : null; };

      const onClick = (e) => {
        if (menu && !menu.contains(e.target)) closeMenu();
        const zb = e.target.closest('[data-zoom]');
        if (zb) { zoom = zb.dataset.zoom; store.set('mcwZoom', zoom); fit(); return; }
        if (e.target.closest('[data-close]')) { unpin(); return; }
        const ex = e.target.closest('[data-exp]');
        if (ex) { const k = ex.dataset.exp; open.has(k) ? open.delete(k) : open.add(k); treeEl.innerHTML = treeHtml(spec, cur, open, st); return; }
        const row = e.target.closest('[data-row]');
        if (row && row.dataset.row) {
          // a group row with no page of its own opens its first child, as in Mastercam
          const k = spec.pages[row.dataset.row] ? row.dataset.row : spec.tree.find((r) => r.parent === row.dataset.row && spec.pages[r.k])?.k;
          if (k) go(k);
          return;
        }
        const spot = e.target.closest('[data-spot]');
        if (spot) { pin({ fid: spot.dataset.f, li: +spot.dataset.li || 0 }); return; }
        if (e.target.closest('.mcw-menu')) return;
        const it = itemOf(e.target);
        if (!it) { if (pinned && e.target.closest('[data-stage]')) unpin(); return; }
        const f = fids[items.indexOf(it)];
        if (it[0] === 'co') { const was = menuIt === it; if (!was) openMenu(it); }
        if (f) pin(f, it);
      };
      const onChange = (e) => {
        const c = e.target;
        if (c.matches('[data-pick]')) { go(c.value); return; }
        const gid = c.closest('.mcw-gb') ? c.dataset.id : null;
        if (gid) { st[gid] = c.checked; sync(); return; }
        const it = itemOf(c);
        if (!it?.o?.id) return;
        if (it[0] === 'cb') st[it.o.id] = c.checked;
        if (it[0] === 'rb') st[it.o.g] = it.o.id;
        if (it[0] === 'ed') { st[it.o.id] = c.value; return; }
        sync();
      };
      // hover: light the field up and read it in the card; leaving goes back to the kept one
      let lastHover = null, raf = 0, hoverTimer = 0, ev = null;
      const hover = () => {
        raf = 0;
        const e = ev; if (!e) return;
        const spot = e.target.closest?.('[data-spot]');
        const i = spot ? -1 : els.indexOf(e.target.closest?.('[data-i]'));
        const it = i >= 0 ? items[i] : null;
        const f = spot ? { fid: spot.dataset.f, li: +spot.dataset.li || 0 } : (i >= 0 ? fids[i] : null);
        const key = f ? f.fid + ':' + f.li : null;
        if (key === lastHover) return;
        lastHover = key;
        pageEl.querySelectorAll('.hov').forEach((n) => n.classList.remove('hov'));
        clearTimeout(hoverTimer);
        if (!f) { hoverTimer = setTimeout(rest, 140); return; }
        els.forEach((el, j) => { if (fids[j]?.fid === f.fid) el?.classList.add('hov'); });
        if (spot) spot.classList.add('hov');
        // a short rest before the card changes, so sweeping across the window does not flash it
        hoverTimer = setTimeout(() => showCard(card(f.fid, f.li, false, it), false, 'hov:' + key), shown && String(shown).startsWith('hov:') ? 40 : 70);
      };
      const onMove = (e) => { if (!fine.matches) return; ev = e; if (!raf) raf = requestAnimationFrame(hover); };
      const onLeave = () => { ev = null; lastHover = null; clearTimeout(hoverTimer); pageEl.querySelectorAll('.hov').forEach((n) => n.classList.remove('hov')); hoverTimer = setTimeout(rest, 160); };
      const onKey = (e) => {
        if (menu) {
          const lis = [...menu.querySelectorAll('li')], at = lis.findIndex((n) => n.getAttribute('aria-selected') === 'true');
          if (e.key === 'Escape') { closeMenu(); e.preventDefault(); }
          else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { const n = lis[Math.max(0, Math.min(lis.length - 1, at + (e.key === 'ArrowDown' ? 1 : -1)))]; lis.forEach((x) => x.setAttribute('aria-selected', String(x === n))); e.preventDefault(); }
          else if (e.key === 'Enter' && at >= 0) { choose(lis[at].dataset.v); e.preventDefault(); }
          return;
        }
        if (e.key === 'Escape' && pinned) unpin();
      };

      wrap.addEventListener('click', onClick);
      wrap.addEventListener('change', onChange);
      stage.addEventListener('pointermove', onMove);
      stage.addEventListener('pointerleave', onLeave);
      document.addEventListener('keydown', onKey);
      build(); rest(); fit();
      return () => {
        ro.disconnect(); closeMenu(); clearTimeout(hoverTimer); if (raf) cancelAnimationFrame(raf);
        try { vizStop?.(); } catch { /* gone */ }
        wrap.removeEventListener('click', onClick); wrap.removeEventListener('change', onChange);
        stage.removeEventListener('pointermove', onMove); stage.removeEventListener('pointerleave', onLeave);
        document.removeEventListener('keydown', onKey);
      };
    },
  };
}
