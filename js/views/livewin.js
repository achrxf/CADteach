// Live Mastercam windows: the 2025 dialog rebuilt in HTML at the exact positions of the capture
// (1136 × 934 window pixels), so every drop-down opens, every box ticks and the page changes the way
// Mastercam does it. Point at any control to read what it does (tap on a phone).
// Specs live in js/data/live/<op>.js; a page with no live spec shows its capture with the hotspots.
import { esc, store, raw, toast } from '../util.js';
import { dialogFor, liveCard, paramFor, guidePageId, fieldLabel, dialogRow } from './dialogs.js';
import { FIELDS } from '../data/dialog-fields.js';
import { choicesFor, registerChoices } from '../data/live/choices.js';
import { FIELD_CHOICES } from '../data/live/field-choices.js';
import { statusIn } from '../data/versions.js';
import { vnotes, vhistory } from './vnotes.js';
import { markVisited } from './progress.js';
import { ui } from '../icons.js';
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
    case 'ed': return `<input class="mcw-ed${o.yel ? ' yel' : ''}${o.ro ? ' ro' : ''}" ${a} style="${pos(x, y, it[3], it[4])}" value="${esc(it[5])}" spellcheck="false"${o.ro ? ' readonly' : ''} aria-label="${esc(o.label || '')}">`;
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
  // Tool / Holder were captured smaller: their boxes are scaled up to the 684 px panel
  const k = 684 / e.w, sx = (x - CROP.x) / k, sy = (y - CROP.y) / k;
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

export function liveWindow(op, params, deep = {}) {
  const spec = LIVE[op.id];
  const d = dialogFor(op.id);
  if (!spec || !d) return null;
  return {
    html: raw(`<div class="mcw-wrap" data-mcw>
        <div class="mcw-bar">
          <p class="mcw-hint">${matchMedia('(pointer: coarse)').matches ? 'Tap' : 'Point at'} any setting to read it. Drop-downs, tick boxes and the page tree work.</p>
          <button type="button" class="btn ghost sm mcw-about" data-about>${ui.book || ''} About this page</button>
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
      // option-button groups start on the button drawn ticked in the capture, unless the spec says otherwise
      for (const ps of Object.values(spec.pages)) for (const it of ps.items || []) if (it[0] === 'rb' && it.o?.g && it[4] && st[it.o.g] == null) st[it.o.g] = it.o.id;
      const open = new Set(spec.open || []);
      let cur = spec.start, items = [], els = [], fids = [], pinned = null, shown, vizStop = null, zoom = store.get('mcwZoom', '');

      // scale the 1136 × 934 window into the space we have
      let lastZ = '';
      const fit = () => {
        // on a computer the window and its card share one screen: as wide as the height allows
        const wide = innerWidth > 1100, all = view.parentElement.clientWidth;
        const avail = wide ? all - 358 : all;
        const z = zoom || (avail < 620 ? 'page' : 'fit');
        // Page only: just the page area (the tree becomes the drop-down above), as big as it fits
        const [ox, oy, w, h] = z === 'page' ? [450, 80, 686, 808] : [0, 0, W, H];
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

      const pageSpec = () => spec.pages[cur];
      const keyFor = () => {
        const ps = pageSpec();
        const v = ps.variant ? st[ps.variant] : null;
        const k = ps.variant && v ? `${ps.key}@${v}` : ps.key; // the left column shows on every variant
        return SPOTS[k] ? k : ps.key;
      };
      const label = () => spec.tree.find((r) => r.k === cur)?.l || '';

      // ── the explanation card, always in the same place (right of the window; a sheet on small screens).
      // It holds the field's text from the window and everything the guide says about it.
      const V = store.get('version', '2025');
      // Toolpath Type has no guide page: its guide is the op's chaining note
      const typePage = { id: null, name: 'Toolpath Type', intro: `Which toolpath this is, and the geometry it runs on. ${op.chaining || ''}`.trim(),
        params: [{ id: 'chaining', name: 'Chaining', what: op.chaining || '' }] };
      const gpOf = (k = cur) => { const ps = spec.pages[k]; const id = ps && guidePageId(ps.key), own = ps && ps.key.split('/')[1]?.replace(/@.*/, ''); return op.pages.find((g) => g.id === id) || op.pages.find((g) => g.id === own) || (ps && /\/type$/.test(ps.key) ? typePage : null); };
      const paramOf = (f) => {
        const gp = gpOf(); if (!gp || !f) return null;
        // the first guide entry this page has: a map value can list several ('Cut style' → cutting method, or directions)
        const g = spec.guide || {}, ids = [f.p, g[`${gp.id}|${f.fid}:${f.li}`], g[`${gp.id}|${f.fid}`], g[`${f.fid}:${f.li}`], g[f.fid]].flat().filter(Boolean);
        for (const id of ids) { const q = gp.params.find((x) => x.id === id); if (q) return q; }
        return f.fid && FIELDS[f.fid] ? paramFor(f.fid, f.li, gp.params) : null;
      };
      const variantText = (it) => { const ps = pageSpec(); return ps.variant && it?.o?.sh ? (spec.optionText?.[st[ps.variant]] || st[ps.variant]) : ''; };
      const card = (fid, li, keep, it, p0, u) => {
        const gp = gpOf(), p = p0 || (fid ? paramOf({ fid, li, p: u ? unitF(u)?.p : it ? fids[items.indexOf(it)]?.p : undefined }) : null);
        const k = gp?.id && p ? `${op.id}/${gp.id}/${p.id}` : null;
        const vs = k && gp.id ? statusIn({ op: op.id, page: gp.id, param: p.id }, V) : null;
        const ch = it && choicesFor(groupOf(it) || ''), chOne = ch && it[0] === 'rb' ? ch.o[it.o.id]?.[0] : '';
        return liveCard({ d, page: label(), variant: variantText(it), fid, li, p, keep, key: k, choices: choicesHtml(it, keep),
          title: u?.label && u.label.length > 2 ? u.label : '', oneLine: chOne,
          vn: vs ? vnotes(vs, V).join('') : '', hist: vs && keep ? String(vhistory(vs)) : '',
          saved: k && !!store.get('bookmarks', {})[k], note: k && store.get('notes', {})[k] });
      };
      // ── the choices of a drop-down or an option-button group, each explained; the picked one is lit
      const groupOf = (it) => (it?.[0] === 'co' && it.o?.opts ? it.o.id : it?.[0] === 'rb' && it.o?.g ? it.o.g : null);
      const optsOf = (g) => {
        const co = items.find((x) => x[0] === 'co' && x.o?.id === g);
        if (co) return co.o.opts.map(([t, v]) => [t, v, enabled(co, st)]);
        return items.filter((x) => x[0] === 'rb' && x.o?.g === g).map((x) => [x[3], x.o.id, enabled(x, st)]);
      };
      const choicesHtml = (it, keep) => {
        const g = groupOf(it), c = g && choicesFor(g);
        if (!c) return '';
        const cur0 = st[g], ops = optsOf(g).filter(([, v]) => c.o[v]);
        if (ops.length < 2) return '';
        const nm = (t, v) => c.o[v][2] || t || v;
        const pick = ops.find(([, v]) => v === cur0) || ops[0];
        return `<section class="mcw-ch${keep ? ' live' : ''}" data-chg="${esc(g)}">
          <h3 class="mcw-h">${ops.length} choices${ops.some(([, , on]) => !on) ? ' <span class="muted">· greyed in this setup</span>' : ''}</h3>
          <div class="mcw-ch-list" role="radiogroup" aria-label="Choices"><span class="mcw-ch-hl" aria-hidden="true"></span>
            ${ops.map(([t, v, on]) => `<button type="button" role="radio" data-ch="${esc(v)}" aria-checked="${v === pick[1]}" ${on && keep ? '' : 'tabindex="-1"'} class="${on ? '' : 'dis'}"><b>${esc(nm(t, v))}</b><span>${esc(c.o[v][0])}</span></button>`).join('')}
          </div>
          <div class="mcw-ch-more" aria-live="polite">${moreHtml(c, pick[1], nm(pick[0], pick[1]), false)}</div>
        </section>`;
      };
      const moreHtml = (c, v, name, preview) => c.o[v][1] ? `<p class="mcw-ch-k">${preview ? 'If you pick' : 'Picked'}: <b>${esc(name)}</b></p><p>${esc(c.o[v][1])}</p>` : `<p class="mcw-ch-k">${preview ? 'If you pick' : 'Picked'}: <b>${esc(name)}</b></p>`;
      // light the picked (or previewed) choice: the highlight slides to it, the detail cross-fades
      const lightChoice = (v, preview = false) => {
        const sec = panel.querySelector('.mcw-ch'); if (!sec) return;
        const g = sec.dataset.chg, c = choicesFor(g), btn = sec.querySelector(`[data-ch="${CSS.escape(v)}"]`), hl = sec.querySelector('.mcw-ch-hl');
        if (!btn || !c) return;
        hl.style.transform = `translateY(${btn.offsetTop}px)`; hl.style.height = `${btn.offsetHeight}px`;
        hl.classList.toggle('preview', preview);
        if (!preview) sec.querySelectorAll('[data-ch]').forEach((b) => b.setAttribute('aria-checked', String(b === btn)));
        const more = sec.querySelector('.mcw-ch-more'), html = moreHtml(c, v, btn.querySelector('b').textContent, preview);
        if (more.dataset.v === v + preview) return;
        more.dataset.v = v + preview;
        more.innerHTML = html;
        if (!reduce()) more.animate([{ opacity: 0, transform: 'translateY(4px)' }, { opacity: 1, transform: 'none' }], { duration: 180, easing: 'cubic-bezier(.2,.8,.2,1)' });
      };
      const restChoice = () => { const sec = panel.querySelector('.mcw-ch'); if (sec) lightChoice(st[sec.dataset.chg] ?? sec.querySelector('[aria-checked="true"]')?.dataset.ch, false); };
      // the drawing follows the pick (when it has a matching switch)
      const driveViz = (g, v) => {
        const c = choicesFor(g); if (!c?.viz) return;
        const [kind, key, map = {}] = c.viz, vz = panel.querySelector(`.dlg-viz[data-viz^="${kind}"]`);
        const b = vz?.querySelector(`button[data-key="${key}"][data-val="${map[v] ?? v}"]`);
        if (b && b.getAttribute('aria-pressed') !== 'true') b.click();
      };
      // pick from the card: same as picking in the window
      const applyChoice = (g, v) => {
        const ctl = items.find((x) => (x[0] === 'co' && x.o?.id === g) || (x[0] === 'rb' && x.o?.g === g && x.o.id === v));
        if (!ctl || !enabled(ctl, st) || st[g] === v) { lightChoice(st[g] ?? v); return; }
        st[g] = v; sync();
        lightChoice(v); driveViz(g, v);
        items.forEach((x, i) => { if ((x[0] === 'co' && x.o?.id === g) || (x[0] === 'rb' && x.o?.g === g)) flash(els[i]); });
      };
      const flash = (el, cls = 'mcw-flash') => { if (!el || reduce()) return; el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); };
      // what a change switched on or off in the window, said in the card
      const lab = (it) => (['t', 'cb', 'rb'].includes(it[0]) ? it[3] : it[0] === 'gb' ? it[5] : '') || '';
      const showFx = (on, offs, shownL) => {
        panel.querySelector('.mcw-fx')?.remove();
        const lst = (a) => { const u = [...new Set(a.map((x) => x.replace(/:$/, '')).filter((x) => x.length > 2))]; return u.length > 5 ? `${u.slice(0, 5).map(esc).join(', ')} and ${u.length - 5} more` : u.map(esc).join(', '); };
        const rows = [[on, 'Switched on'], [offs, 'Greyed out'], [shownL, 'Now showing']].filter(([a]) => lst(a)).map(([a, t]) => `<p><b>${t}:</b> ${lst(a)}</p>`);
        if (!rows.length || !panel.classList.contains('pinned')) return;
        const fx = document.createElement('div'); fx.className = 'mcw-fx'; fx.setAttribute('role', 'status'); fx.innerHTML = rows.join('');
        const at = panel.querySelector('.mcw-ch') || panel.querySelector('.dlg-what');
        at ? at.after(fx) : panel.append(fx);
        if (!reduce()) fx.animate([{ opacity: 0, transform: 'translateY(-4px)' }, { opacity: 1, transform: 'none' }], { duration: 220, easing: 'cubic-bezier(.2,.8,.2,1)' });
      };
      // nothing picked: the page itself — what it is for, its fields, and anything the guide adds
      const overview = () => {
        const gp = gpOf(), seen = new Set(), list = [];
        units.forEach((u) => {
          const f = unitF(u);
          if (!f || !FIELDS[f.fid] || els[u.i]?.hidden) return;
          const l = u.label && u.label.length > 2 ? u.label : fieldLabel(f.fid, f.li);
          if (l.length < 3 || seen.has(l)) return; seen.add(l); list.push([u.i, l]);
        });
        const used = new Set(fids.map((f) => paramOf(f)?.id).filter(Boolean)); // hidden variants count: their settings show when picked
        const low = new Set([...seen].map((x) => x.toLowerCase()));
        const extra = gp ? gp.params.filter((p) => !used.has(p.id) && !low.has(p.name.replace(/ \(names? to check\)/, '').toLowerCase())) : [];
        const ver = gp?.id && store.get('verified', {})[`${op.id}/${gp.id}`];
        const ps = gp?.id ? statusIn({ op: op.id, page: gp.id }, V) : null;
        return `<p class="dlg-where">${esc(d.name)}</p><h2>${esc(label())}</h2>
          ${gp?.fr ? `<p class="dlg-fr" lang="fr">${esc(gp.fr)}</p>` : ''}
          ${ps ? vnotes(ps, V).join('') : ''}
          ${gp?.intro ? `<p class="dlg-what">${esc(gp.intro)}</p>` : ''}
          <p class="muted mcw-how">${fine.matches ? 'Point at a field to read it here; click it to keep it and see its drawing.' : 'Tap a field to read it.'} Or pick one below.</p>
          ${list.length ? `<h3 class="mcw-h">On this page</h3><div class="mcw-chips">${list.map(([i, l]) => `<button type="button" data-ov-f="${i}">${esc(l)}</button>`).join('')}</div>` : ''}
          ${extra.length ? `<h3 class="mcw-h">Also in the guide for this page</h3><div class="mcw-chips">${extra.map((p) => `<button type="button" data-ov-p="${esc(p.id)}">${esc(p.name.replace(/ \(names? to check\)/, ''))}</button>`).join('')}</div>` : ''}
          ${gp?.id ? `<p class="mcw-ver"><button class="btn ghost sm" type="button" data-verify="${op.id}/${gp.id}" aria-pressed="${!!ver}">${ui.check} ${ver ? 'Checked in my Mastercam' : 'Mark as checked in my Mastercam'}</button></p>` : ''}`;
      };
      const showCard = (html, keep, key, open = !!key) => {
        if (shown === key) return;
        shown = key;
        try { vizStop?.(); } catch { /* gone */ } vizStop = null;
        panel.innerHTML = html;
        panel.classList.toggle('open', open);
        panel.classList.toggle('pinned', !!keep);
        if (keep) panel.scrollTop = 0;
        fade(panel.firstElementChild, 0.25, 120);
        const vz = panel.querySelector('.dlg-viz'); if (vz) vizStop = mountViz(vz.dataset.viz, vz);
        const sec = panel.querySelector('.mcw-ch');
        if (sec) {
          const hl = sec.querySelector('.mcw-ch-hl'); hl.style.transition = 'none'; restChoice(); void hl.offsetWidth; hl.style.transition = '';
          if (keep) driveViz(sec.dataset.chg, st[sec.dataset.chg]);
        }
      };
      let about = false;
      const rest = () => (pinned ? showCard(card(pinned.fid, pinned.li, true, pinned.it, pinned.p, pinned.u), true, 'pin:' + (pinned.u ? 'u' + pinned.u.i : pinned.fid + ':' + pinned.li) + ':' + (pinned.p?.id || ''))
        : showCard(overview(), false, about ? 'about' : null, about));
      const url = (h) => { try { history.replaceState(history.state, '', h); } catch { /* sandboxed */ } };
      const pin = (f, it, p, u) => {
        pinned = { ...f, it, p, u }; shown = null; rest(); markPinned();
        const pp = p || paramOf(f), gp = gpOf();
        url(pp && gp?.id ? `#/op/${op.id}/${gp.id}/${pp.id}` : gp?.id ? `#/op/${op.id}/${gp.id}` : `#/op/${op.id}/window`);
      };
      const unpin = () => { pinned = null; shown = undefined; rest(); markPinned(); const gp = gpOf(); url(gp?.id ? `#/op/${op.id}/${gp.id}` : `#/op/${op.id}/window`); };
      const markPinned = () => light(pinned?.u, 'pin');
      const pinUnit = (u) => { const f = unitF(u); if (f) pin(f, items[u.i], null, u); };

      // ── the page: built once per page, then only its state changes (no flicker, typing is kept)
      const fieldAtItem = (it) => {
        const [t, x, y] = it;
        const [px, py] = t === 'ed' || t === 'co' || t === 'ib' ? [x + 4, y + it[4] / 2] : t === 't' ? [x + 6, y + 4] : [x + 6, y + 6];
        const ps = pageSpec(), own = it.o?.sh && `${ps.key}@${it.o.sh[1]}`; // a variant's controls read that variant's capture
        return fieldAt(own && SPOTS[own] ? own : keyFor(), px, py);
      };
      const fieldFor = (it) => {
        if (it?.o?.f) return { fid: it.o.f, li: it.o.li ?? 0, p: it.o.p };
        if (it?.o?.p) { const f = fieldAtItem(it); return f ? { ...f, p: it.o.p } : null; }
        if (!it || it[0] === 'ln' || (it[0] === 'im' && !it.o?.f) || (it[0] === 'gb' && it[5] == null)) return null;
        return fieldAtItem(it);
      };
      // ── units: one control and its own label(s). Hover, highlight and the card are about one unit only,
      // so "Length 100.0 % 20.0" is one thing and "Compensation type" never lights up its neighbours.
      const CTL = new Set(['cb', 'rb', 'ed', 'co', 'bt', 'ib']);
      const rowC = (it) => (it[0] === 't' ? it[2] + 5 : it[0] === 'cb' || it[0] === 'rb' ? it[2] + 6 : it[2] + (it[4] || 0) / 2);
      const shK = (it) => JSON.stringify(it.o?.sh || null);
      const words = (it) => it[0] === 't' && /[A-Za-z]{2}/.test(it[3]) && vis[items.indexOf(it)] !== false;
      const textOf = (it) => (it[0] === 'bt' ? it[5] : it[3]) || '';
      const ownText = (it) => ['cb', 'rb', 'bt'].includes(it[0]) && /[A-Za-z]{2}/.test(textOf(it));
      let uOf = [], units = [];
      // built for what shows: a page with variants is rebuilt when the variant changes, so a label joins the control
      // that is on screen with it (the same box can exist once per variant, greyed in one, yellow in another)
      let vis = [];
      const same = (a, b) => vis[items.indexOf(a)] && vis[items.indexOf(b)];
      const buildUnits = () => {
        uOf = items.map(() => null); units = [];
        vis = items.map((it) => visible(it, st));
        const mk = (i) => { const u = { i, m: [i] }; units.push(u); uOf[i] = u; return u; };
        const join = (u, i) => { u.m.push(i); uOf[i] = u; };
        items.forEach((it, i) => { if (vis[i] && (CTL.has(it[0]) || (it[0] === 'im' && (it.o?.f || it.o?.p)) || (it[0] === 'gb' && it[5]))) mk(i); });
        const tied = new Set();
        // second and third lines of a tick box's own text ("Automatically set to / post values when / posting")
        items.forEach((it, i) => {
          if (!words(it)) return;
          // not a label with its own box on the row ("Overlap:" under the "Island facing" tick box)
          if (items.some((c, j) => vis[j] && CTL.has(c[0]) && !ownText(c) && Math.abs(rowC(c) - rowC(it)) <= 8 && c[1] > it[1] && c[1] - it[1] < 330)) return;
          const cb = items.findIndex((c, j) => uOf[j] && (c[0] === 'cb' || c[0] === 'rb') && ownText(c) && Math.abs(c[1] + 16 - it[1]) <= 4 && it[2] - c[2] > 6 && it[2] - c[2] < 32 && same(c, it));
          if (cb >= 0) { join(uOf[cb], i); tied.add(i); }
        });
        // a label goes to the nearest control on its row, to its right
        items.forEach((it, i) => {
          if (!words(it) || tied.has(i)) return;
          let best = -1, bd = 1e9;
          items.forEach((c, j) => {
            if (!uOf[j] || !CTL.has(c[0]) || ownText(c) || !same(c, it)) return;
            const dx = c[1] - it[1];
            if (dx > 0 && dx < 330 && Math.abs(rowC(c) - rowC(it)) <= 8 && dx < bd) { bd = dx; best = j; }
          });
          if (best >= 0) { join(uOf[best], i); tied.add(i); }
        });
        // two-line labels ("Roll cutter / around corners") and labels over their box ("Comment:")
        for (let pass = 0; pass < 2; pass++) items.forEach((it, i) => {
          if (!words(it) || tied.has(i)) return;
          const nb = items.findIndex((t, j) => j !== i && tied.has(j) && Math.abs(t[1] - it[1]) <= 3 && Math.abs(t[2] - it[2]) <= 16 && same(t, it));
          if (nb >= 0) { join(uOf[nb], i); tied.add(i); return; }
          const below = items.findIndex((c, j) => uOf[j] && CTL.has(c[0]) && !ownText(c) && Math.abs(c[1] - it[1]) <= 4 && c[2] - it[2] > 0 && c[2] - it[2] < 22);
          if (below >= 0) { join(uOf[below], i); tied.add(i); }
        });
        // a box with no label of its own belongs to the labelled box on its left ("Length 100.0 % 20.0")
        items.forEach((it, i) => {
          const u = uOf[i];
          if (!u || u.i !== i || it[0] !== 'ed' || it.o?.label || u.m.some((m) => items[m][0] === 't')) return;
          let host = null, bd = 1e9;
          units.forEach((v) => {
            const c = items[v.i];
            const ok = (c[0] === 'ed' && v.m.some((m) => items[m][0] === 't')) || ((c[0] === 'cb') && ownText(c));
            if (v === u || !ok || !same(c, it)) return;
            const dx = it[1] - c[1];
            if (dx > 0 && dx < 260 && Math.abs(rowC(c) - rowC(it)) <= 6 && dx < bd) { bd = dx; host = v; }
          });
          if (host) { units.splice(units.indexOf(u), 1); join(host, i); }
        });
        // a drop-down with no words of its own takes the free line just above it ("Adjustments to remaining stock:")
        units.forEach((u) => {
          const c = items[u.i];
          if (c[0] !== 'co' || c.o?.label || u.m.some((m) => items[m][0] === 't')) return;
          const j = items.findIndex((t, k) => words(t) && !uOf[k] && vis[k] && c[2] - t[2] > 4 && c[2] - t[2] <= 30 && t[1] >= c[1] - 60 && t[1] <= c[1] + 10);
          if (j >= 0) join(u, j);
        });
        // left-over words with a field of their own ("Origin", "Reference points") explain themselves; "%" joins its row
        items.forEach((it, i) => {
          if (it[0] !== 't' || uOf[i] || !vis[i]) return;
          if (words(it) && it.o?.f) { mk(i); return; }
          const h = units.find((v) => { const c = items[v.i]; return ['ed', 'co'].includes(c[0]) && same(c, it) && Math.abs(rowC(c) - rowC(it)) <= 6 && it[1] - c[1] > 0 && it[1] - c[1] < 90; });
          if (h) join(h, i);
        });
        units.forEach((u) => {
          u.m.sort((a, b) => items[a][2] - items[b][2] || items[a][1] - items[b][1]);
          const c = items[u.i];
          const t = u.m.filter((m) => words(items[m]) && !(ownText(c) && items[m] === c)).map((m) => items[m][3]);
          let l = (c.o?.label || (ownText(c) ? [textOf(c), ...t].join(' ') : t.length ? t.join(' ') : c[0] === 'gb' ? c[5] : '') || '').replace(/\s+/g, ' ').replace(/[:.]+$/, '').trim();
          if (l.length <= 2 && c[0] !== 'gb') { // a box with no words, or X / Y / Z: say which frame it sits in (the smallest one)
            const gb = items.filter((g) => g[0] === 'gb' && g[5] && c[1] >= g[1] && c[1] <= g[1] + g[3] && c[2] >= g[2] && c[2] <= g[2] + g[4] && same(g, c) || (g[0] === 'gb' && g[5] && !g.o?.sh && c[1] >= g[1] && c[1] <= g[1] + g[3] && c[2] >= g[2] && c[2] <= g[2] + g[4])).sort((a, b) => a[3] * a[4] - b[3] * b[4])[0];
            l = gb ? `${gb[5].replace(/:$/, '')} ${l}`.trim() : l;
          }
          u.label = l;
        });
      };
      // the field behind a unit: its control's, with the label picked by the unit's own words
      const norm = (x) => String(x).toLowerCase().replace(/[^a-z0-9]/g, '');
      // no hotspot under the control: the field whose label is the unit's words, scoped to this page when it can be
      const frameOf = (it) => items.filter((g, j) => g[0] === 'gb' && g[5] && vis[j] && it[1] >= g[1] && it[1] <= g[1] + g[3] && it[2] >= g[2] && it[2] <= g[2] + g[4]).sort((a, b) => a[3] * a[4] - b[3] * b[4])[0];
      const byLabel = (label, it) => {
        const L = norm(label || ''); if (L.length < 3) return null;
        const k = keyFor().split('@')[0], inScope = (f) => f.on?.some((o) => k.startsWith(o) || o === '*/' + k.split('/')[1]);
        // what it sits under: its frame's title, or the heading line just above it ("Avoidance regions")
        const fr = it && frameOf(it), heads = [fr ? norm(fr[5]) : ''];
        if (it) items.forEach((h, j) => { if (h[0] === 't' && vis[j] && it[2] - h[2] > 4 && it[2] - h[2] < 70 && Math.abs(h[1] - it[1]) < 140) heads.push(norm(h[3])); });
        let hit = null, rank = 0;
        for (const [fid, f] of Object.entries(FIELDS)) {
          const li = f.l.findIndex((x) => norm(x) === L); if (li < 0) continue;
          const under = f.under ? f.under.some((x) => heads.includes(norm(x))) : true;
          const r = !under ? 0 : f.under ? 4 : inScope(f) ? 3 : !f.on ? 2 : 0;
          if (r > rank) { rank = r; hit = { fid, li }; }
        }
        return hit;
      };
      const unitF = (u) => {
        if (!u) return null;
        let f0 = fids[u.i] || u.m.map((m) => fids[m]).find(Boolean) || byLabel(u.label, items[u.i]);
        if (!f0) return null;
        // the hotspot under the control can belong to a neighbour: the unit's own words win when a field is named so
        if (u.label && !(FIELDS[f0.fid]?.l || []).some((x) => norm(x) === norm(u.label))) { const b = byLabel(u.label, items[u.i]); if (b) f0 = { ...b, p: f0.p }; }
        // a radio button belongs to its group's field: the mates' field wins when it names this button
        const g = items[u.i][0] === 'rb' && groupOf(items[u.i]);
        if (g) {
          const mate = items.map((it, k) => (k !== u.i && it[0] === 'rb' && groupOf(it) === g ? fids[k] : null)).find((x) => x && x.fid !== f0.fid && (FIELDS[x.fid]?.l || []).some((y) => norm(y) === norm(u.label)));
          if (mate && !(FIELDS[f0.fid]?.l || []).some((x) => norm(x) === norm(u.label))) f0 = { ...mate, p: f0.p };
        }
        const p = u.m.map((m) => items[m].o?.p).find(Boolean) || f0.p;
        const fl = FIELDS[f0.fid]?.l || [], L = norm(u.label);
        let li = f0.li, best = 0;
        if (L.length >= 3) fl.forEach((x, k) => {
          const X = norm(x); if (X.length < 3) return;
          const sc = X === L ? 1000 : L.startsWith(X) || X.startsWith(L) ? Math.min(X.length, L.length) : 0;
          if (sc > best && sc >= 4) { best = sc; li = k; }
        });
        return { fid: f0.fid, li, p };
      };
      const unitAt = (el) => { const i = els.indexOf(el?.closest?.('[data-i]')); return i >= 0 ? uOf[i] : null; };
      const light = (u, cls) => { pageEl.querySelectorAll('.' + cls).forEach((n) => n.classList.remove(cls)); u?.m.forEach((m) => els[m]?.classList.add(cls)); };
      // generated pages: a drop-down captured with one value gets its real list, option groups their texts
      const cslug = (x) => String(x).toLowerCase().replace(/[^a-z0-9]+/g, '');
      // the list that holds these words best (a drop-down's value, a group's option texts): when the field found for
      // the control has no list of its own, the words say which list it is ("Incremental" → the height modes)
      const byWords = (texts, need) => {
        let best = null, bn = 0;
        for (const fc of Object.values(FIELD_CHOICES)) {
          if (fc.opts.length < 2) continue;
          const n = texts.filter((t) => fc.opts.some(([o]) => cslug(o) === cslug(t || ''))).length;
          if (n > bn) { bn = n; best = fc; }
        }
        return bn >= need ? best : null;
      };
      const fcFor = (u) => {
        const f = unitF(u), raw = fids[u.i], it = items[u.i];
        for (const x of [f, raw]) { if (!x) continue; const fc = FIELD_CHOICES[`${x.fid}:${cslug(u.label)}`] || FIELD_CHOICES[x.fid]; if (fc && (it[0] !== 'co' || (it.o.opts?.length || 0) > 1 || !it.o.opts?.[0]?.[0] || findOpt(fc.opts, it.o.opts[0][0]))) return fc; }
        if (it[0] === 'co' && it.o?.opts?.length === 1 && it.o.opts[0][0]) return byWords([it.o.opts[0][0]], 1);
        return null;
      };
      const asChoices = (fc, map = (v) => v) => ({ viz: fc.viz, o: Object.fromEntries(fc.opts.map(([t, v, one, more]) => [map(v), [one || '', more || '', t]])) });
      // the control's words (OCR, may be a letter off) against the choice texts
      const findOpt = (opts, w) => {
        const W = cslug(w || ''); if (!W) return null;
        return opts.find(([t]) => cslug(t) === W) || (W.length >= 4 && opts.find(([t]) => { const T = cslug(t); return T.length >= 4 && (T.startsWith(W) || W.startsWith(T)); })) || null;
      };
      const fieldChoices = () => {
        const groups = {};
        units.forEach((u) => {
          const it = items[u.i], fc = fcFor(u);
          if (it[0] === 'rb' && it.o?.g) { const gr = (groups[it.o.g] ||= { fcs: [], rbs: [] }); if (fc && !gr.fcs.includes(fc)) gr.fcs.push(fc); gr.rbs.push([it, u.label]); }
          if (!fc) return;
          if (it[0] === 'co' && it.o?.id && !CHOICES_SEEN.has(it.o.id)) {
            if ((it.o.opts?.length || 0) <= 1) {
              // captured with one value: the real list, with the captured value picked
              const had = it.o.opts?.[0]?.[0] || '';
              it.o.opts = fc.opts.map(([t, v]) => [t, v]);
              const hit = findOpt(fc.opts, had);
              if (!fc.opts.some(([, v]) => v === st[it.o.id])) st[it.o.id] = (hit || fc.opts[0])[1]; // unread value: the first choice
              registerChoices(it.o.id, asChoices(fc));
            } else {
              // the list is in the capture (variant switches): explain each by its text
              const o = {}, vm = {};
              for (const [t, v] of it.o.opts) { const hit = findOpt(fc.opts, t); if (hit) { o[v] = [hit[2] || '', hit[3] || '', t]; vm[v] = fc.viz?.[2]?.[hit[1]] ?? hit[1]; } }
              if (Object.keys(o).length) registerChoices(it.o.id, { viz: fc.viz && [fc.viz[0], fc.viz[1], vm], o });
            }
            CHOICES_SEEN.add(it.o.id);
          }
        });
        for (const [g, { fcs: fcs0, rbs }] of Object.entries(groups)) {
          if (CHOICES_SEEN.has(g)) continue;
          const texts = rbs.map(([rb, ul]) => rb[3] || ul);
          const cover = (l) => texts.filter((t) => findOpt(l.flatMap((fc) => fc.opts), t)).length;
          const alt = byWords(texts, 2);
          const fcs = fcs0.length && cover(fcs0) >= Math.min(2, texts.length) ? fcs0 : alt ? [alt] : fcs0;
          if (!fcs.length) continue;
          const opts = fcs.flatMap((fc) => fc.opts), viz = fcs.find((fc) => fc.viz)?.viz;
          const o = {}, vm = {};
          for (const [rb, ul] of rbs) {
            // no words of its own: the label of the box right beside it (Top offset [ 0.0 ])
            const right = () => { const n = units.find((v) => { const c = items[v.i]; return c !== rb && c[1] > rb[1] && c[1] - rb[1] < 40 && Math.abs(rowC(c) - rowC(rb)) <= 6; }); return n?.label; };
            const hit = findOpt(opts, rb[3]) || findOpt(opts, ul) || findOpt(opts, right());
            if (hit) { o[rb.o.id] = [hit[2] || '', hit[3] || '', hit[0]]; vm[rb.o.id] = viz?.[2]?.[hit[1]] ?? hit[1]; }
          }
          if (Object.keys(o).length >= 2) { registerChoices(g, { viz: viz && [viz[0], viz[1], vm], o }); CHOICES_SEEN.add(g); }
        }
      };
      const CHOICES_SEEN = new Set();
      const build = () => {
        const ps = pageSpec();
        treeEl.innerHTML = treeHtml(spec, cur, open, st);
        const pick = wrap.querySelector('[data-pick]'); if (pick) pick.value = cur;
        items = []; els = []; fids = []; units = []; uOf = [];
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
        fids = items.map((it) => fieldFor(it)); buildUnits();
        fieldChoices();
        // typed values survive a page change
        items.forEach((it, i) => { if (it[0] === 'ed' && it.o?.id && st[it.o.id] != null && els[i]) els[i].value = st[it.o.id]; });
        sync(false);
      };
      // apply the state: what shows (variant), what is enabled, ticks, radios, combo text, red marks
      let lastVariant = null;
      const sync = (animate = true) => {
        const ps = pageSpec();
        if (!ps || ps.shot) return;
        const vk = keyFor();
        if (vk !== lastVariant) { const first = lastVariant == null; fids = items.map((it) => fieldFor(it)); lastVariant = vk; if (!first) { buildUnits(); fieldChoices(); } }
        const woke = [], slept = [], appeared = [];
        items.forEach((it, i) => {
          const el = els[i]; if (!el) return;
          const vis = visible(it, st);
          if (el.hidden === vis) { el.hidden = !vis; if (vis && animate) { fade(el, 0, 220); if (it[0] === 'gb' || it[0] === 't') appeared.push(lab(it)); } }
          const on = enabled(it, st), was = !el.classList.contains('off');
          if (animate && vis && on !== was && !it.o?.dis) { (on ? woke : slept).push(lab(it)); if (on) flash(el, 'mcw-wake'); }
          el.classList.toggle('off', !on); if (it.o?.ink) el.classList.add('ink');
          if (el.matches('input, button')) el.disabled = !on; else el.querySelectorAll('input, button').forEach((c) => { c.disabled = !on; });
          const id = it.o?.id;
          if (id && it[0] === 'cb') el.querySelector('input').checked = !!st[id];
          if (id && it[0] === 'rb') el.querySelector('input').checked = st[it.o.g] === id;
          if (id && it[0] === 'co') el.querySelector('span').textContent = (it.o.opts.find(([, v]) => v === st[id]) || (st[id] == null ? it.o.opts[0] : null) || [st[id] ?? ''])[0];
        });
        pageEl.querySelectorAll('.mcw-gb input[data-id]').forEach((c) => { c.checked = !!st[c.dataset.id]; });
        // the red "disabled" marks in the tree follow the page's main tick
        treeEl.innerHTML = treeHtml(spec, cur, open, st);
        markPinned();
        // the page overview lists what shows: refresh it when the page changes shape
        if (!pinned && animate && (shown === null || shown === 'about')) { shown = undefined; rest(); }
        if (animate) { restChoice(); showFx(woke, slept, appeared); }
      };
      const go = (k) => {
        if (k === cur) return;
        cur = k; closeMenu(); pinned = null; shown = undefined; lastVariant = null;
        build(); rest(); fade(pageEl, 0.15, 160);
        const gp = gpOf(); if (gp?.id) markVisited(op.id, gp.id);
        url(gp?.id ? `#/op/${op.id}/${gp.id}` : `#/op/${op.id}/window`);
      };

      // ── drop-down list (keyboard too)
      let menu = null, menuIt = null;
      const closeMenu = () => { menu?.remove(); menu = null; menuIt = null; };
      const choose = (v) => { const g = menuIt.o.id; st[g] = v; closeMenu(); sync(); driveViz(g, v); };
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
        menu.addEventListener('pointermove', (e) => { const li = e.target.closest('li'); if (!li) return; menu.querySelectorAll('li').forEach((n) => n.setAttribute('aria-selected', String(n === li))); lightChoice(li.dataset.v, li.dataset.v !== st[it.o.id]); });
        menu.addEventListener('pointerleave', () => restChoice());
      };

      const itemOf = (el) => { const n = el?.closest('[data-i]'); return n && pageEl.contains(n) ? items[+n.dataset.i] : null; };

      const onClick = (e) => {
        if (e.target.closest?.('.dlg-viz')) return; // the drawing's own buttons (also clicked when a pick turns it)
        if (menu && !menu.contains(e.target)) closeMenu();
        const zb = e.target.closest('[data-zoom]');
        if (zb) { zoom = zb.dataset.zoom; store.set('mcwZoom', zoom); fit(); return; }
        if (e.target.closest('[data-close]')) { about = false; unpin(); return; }
        if (e.target.closest('[data-about]')) { about = true; pinned = null; shown = undefined; rest(); markPinned(); return; }
        const ovf = e.target.closest('[data-ov-f]');
        if (ovf) { const i = +ovf.dataset.ovF; if (uOf[i]) pinUnit(uOf[i]); return; }
        const ovp = e.target.closest('[data-ov-p]');
        if (ovp) { const p = gpOf()?.params.find((q) => q.id === ovp.dataset.ovP); if (p) pin({ fid: null, li: 0 }, null, p); return; }
        const chb = e.target.closest('[data-ch]');
        if (chb && panel.contains(chb)) { if (!chb.classList.contains('dis') && panel.classList.contains('pinned')) applyChoice(chb.closest('.mcw-ch').dataset.chg, chb.dataset.ch); return; }
        const bm = e.target.closest('[data-bm]');
        if (bm) {
          const k = bm.dataset.bm, all = store.get('bookmarks', {}), [, gid, pid] = k.split('/');
          const gp = op.pages.find((g) => g.id === gid), p = gp?.params.find((q) => q.id === pid);
          if (all[k]) { delete all[k]; toast('Removed from saved'); } else { all[k] = { href: `#/op/${k}`, title: p?.name || k, sub: `${op.name} › ${gp?.name || ''}`, ts: Date.now() }; toast('Saved'); }
          store.set('bookmarks', all); bm.setAttribute('aria-pressed', String(!!all[k]));
          bm.innerHTML = `${all[k] ? ui.savedFill : ui.saved} ${all[k] ? 'Saved' : 'Save'}`;
          return;
        }
        const no = e.target.closest('[data-note-open]');
        if (no) { const box = panel.querySelector('.note-box'); box.hidden = !box.hidden; no.setAttribute('aria-expanded', String(!box.hidden)); if (!box.hidden) box.querySelector('textarea').focus(); return; }
        const cp = e.target.closest('[data-copy-k]');
        if (cp) { const u = `${location.origin}${location.pathname}#/op/${cp.dataset.copyK}`; navigator.clipboard?.writeText(u).then(() => toast('Link copied'), () => toast(u)); return; }
        const vf = e.target.closest('[data-verify]');
        if (vf) { const all = store.get('verified', {}), k = vf.dataset.verify; if (all[k]) delete all[k]; else all[k] = Date.now(); store.set('verified', all); shown = undefined; rest(); return; }
        if (panel.contains(e.target)) return;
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
        const u = uOf[items.indexOf(it)];
        if (it[0] === 'co') { const was = menuIt === it; if (!was) openMenu(it); }
        if (u) pinUnit(u);
      };
      // Tool page: speeds and feeds stay linked like in Mastercam (CS ↔ spindle speed, feed ↔ FPT)
      const recalc = (what) => {
        const val = (id) => parseFloat(pageEl.querySelector(`[data-id="${id}"]`)?.value);
        const put = (id, v, dp) => { const el = pageEl.querySelector(`[data-id="${id}"]`); if (el && Number.isFinite(v)) { el.value = v.toFixed(dp); st[id] = el.value; fade(el, 0.3, 300); } };
        const D = parseFloat(spec.tool?.d) || 20, z = spec.tool?.z || 4;
        if (what === 'rpm') { put('cs', Math.PI * D * val('rpm') / 1000, 4); put('feed', val('fpt') * z * val('rpm'), 2); }
        if (what === 'cs') { put('rpm', Math.round(val('cs') * 1000 / (Math.PI * D)), 0); put('feed', val('fpt') * z * val('rpm'), 2); }
        if (what === 'feed') put('fpt', val('feed') / (z * val('rpm')), 4);
        if (what === 'fpt') put('feed', val('fpt') * z * val('rpm'), 2);
      };
      const onNote = (e) => {
        const ta = e.target.closest('[data-note-k]'); if (!ta) return;
        const all = store.get('notes', {}); if (ta.value.trim()) all[ta.dataset.noteK] = ta.value; else delete all[ta.dataset.noteK]; store.set('notes', all);
      };
      const onChange = (e) => {
        const c = e.target;
        if (c.closest('[data-panel]')) return;
        if (c.matches('[data-pick]')) { go(c.value); return; }
        const gid = c.closest('.mcw-gb') ? c.dataset.id : null;
        if (gid) { st[gid] = c.checked; sync(); return; }
        const it = itemOf(c);
        if (!it?.o?.id) return;
        if (it[0] === 'cb') st[it.o.id] = c.checked;
        if (it[0] === 'rb') st[it.o.g] = it.o.id;
        if (it[0] === 'ed') { st[it.o.id] = c.value; if (it.o.calc) recalc(it.o.calc); return; }
        sync();
      };
      // hover: light the field up and read it in the card; leaving goes back to the kept one
      let lastHover = null, raf = 0, hoverTimer = 0, ev = null;
      const hover = () => {
        raf = 0;
        const e = ev; if (!e) return;
        if (menu) return; // a drop-down is open: the card previews its choices instead
        const spot = e.target.closest?.('[data-spot]');
        const u = spot ? null : unitAt(e.target);
        const f = spot ? { fid: spot.dataset.f, li: +spot.dataset.li || 0 } : unitF(u);
        const key = spot ? 's' + spot.dataset.spot : u && f ? 'u' + u.i : null;
        if (key === lastHover) return;
        lastHover = key;
        light(null, 'hov'); pageEl.querySelectorAll('[data-spot].hov').forEach((n) => n.classList.remove('hov'));
        clearTimeout(hoverTimer);
        if (!f) { hoverTimer = setTimeout(rest, 140); return; }
        // one thing lights up: the control under the pointer and its own label
        if (spot) spot.classList.add('hov'); else light(u, 'hov');
        // a short rest before the card changes, so sweeping across the window does not flash it
        hoverTimer = setTimeout(() => showCard(card(f.fid, f.li, false, u ? items[u.i] : null, null, u), false, 'hov:' + key), shown && String(shown).startsWith('hov:') ? 40 : 70);
      };
      const onMove = (e) => { if (!fine.matches) return; ev = e; if (!raf) raf = requestAnimationFrame(hover); };
      const onLeave = () => { ev = null; lastHover = null; clearTimeout(hoverTimer); pageEl.querySelectorAll('.hov').forEach((n) => n.classList.remove('hov')); hoverTimer = setTimeout(rest, 160); };
      const onKey = (e) => {
        if (menu) {
          const lis = [...menu.querySelectorAll('li')], at = lis.findIndex((n) => n.getAttribute('aria-selected') === 'true');
          if (e.key === 'Escape') { closeMenu(); e.preventDefault(); }
          else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { const n = lis[Math.max(0, Math.min(lis.length - 1, at + (e.key === 'ArrowDown' ? 1 : -1)))]; lis.forEach((x) => x.setAttribute('aria-selected', String(x === n))); lightChoice(n.dataset.v, n.dataset.v !== st[menuIt.o.id]); e.preventDefault(); }
          else if (e.key === 'Enter' && at >= 0) { choose(lis[at].dataset.v); e.preventDefault(); }
          return;
        }
        if (e.key === 'Escape' && pinned) unpin();
      };

      wrap.mcwDebug = () => ({ items, fids, els, cur, p: fids.map((f) => paramOf(f)?.id || null), units: units.map((u) => ({ i: u.i, m: u.m, label: u.label, t: items[u.i][0], g: groupOf(items[u.i]), f: unitF(u), p: paramOf(unitF(u))?.id || null, hidden: !!els[u.i]?.hidden })), gp: gpOf()?.id || null, gparams: (gpOf()?.params || []).map((q) => q.id) }); // for the checks in scripts
      wrap.addEventListener('click', onClick);
      wrap.addEventListener('change', onChange);
      panel.addEventListener('input', onNote);
      panel.addEventListener('pointerover', (e) => { const b = e.target.closest('[data-ch]'); if (b && fine.matches && !b.classList.contains('dis')) lightChoice(b.dataset.ch, b.getAttribute('aria-checked') !== 'true'); });
      panel.addEventListener('pointerout', (e) => { if (e.target.closest('.mcw-ch-list') && !e.relatedTarget?.closest?.('.mcw-ch-list')) restChoice(); });
      stage.addEventListener('pointermove', onMove);
      stage.addEventListener('pointerleave', onLeave);
      document.addEventListener('keydown', onKey);
      // a link to a guide page or one of its settings opens that page with the setting picked
      const startPk = deep.page && dialogRow(op.id, deep.page)?.[1];
      if (startPk && spec.pages[startPk]) { cur = startPk; for (const r of spec.tree) if (r.k === cur && r.parent) open.add(r.parent); }
      build(); rest(); fit();
      { const gp = gpOf(); if (gp?.id) markVisited(op.id, gp.id); }
      if (deep.param) {
        const p = gpOf()?.params.find((q) => q.id === deep.param);
        const u = p ? units.find((v) => !els[v.i]?.hidden && paramOf(unitF(v)) === p) : null;
        if (u) pinUnit(u); else if (p) pin({ fid: null, li: 0 }, null, p);
        if (p) requestAnimationFrame(() => wrap.scrollIntoView({ block: 'start', behavior: reduce() ? 'auto' : 'smooth' }));
      }
      return () => {
        ro.disconnect(); removeEventListener('resize', fit); closeMenu(); clearTimeout(hoverTimer); if (raf) cancelAnimationFrame(raf);
        try { vizStop?.(); } catch { /* gone */ }
        wrap.removeEventListener('click', onClick); wrap.removeEventListener('change', onChange);
        stage.removeEventListener('pointermove', onMove); stage.removeEventListener('pointerleave', onLeave);
        document.removeEventListener('keydown', onKey);
      };
    },
  };
}
