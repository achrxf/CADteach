// Mastercam dialogs: #/dialogs (every 2D toolpath window) and #/dialogs/<id>?p=<page>&v=<variant>&f=<field>.
// Each page is the real Mastercam 2025 capture with every field clickable (hover on desktop, tap on touch):
// the boxes come from js/data/dialog-spots.js (scripts/dialogs/build.py), the text from dialog-fields.js.
import { html, raw, esc } from '../util.js';
import { ui } from '../icons.js';
import { opById } from '../data/index.js';
import { DIALOGS, VARIANTS, dialogById } from '../data/dialogs.js';
import { SPOTS } from '../data/dialog-spots.js';
import { FIELDS } from '../data/dialog-fields.js';
import { PAGE_FIELDS } from '../data/mx/page-fields.js';
import { MX_FIELDS } from '../data/mx/fields-c.js';
import { EACH } from '../data/dialog-each.js';
import { mountViz, hasViz } from '../viz/param-viz.js';

const GROUPS = ['Milling', 'Hole making', '3D Mill', 'Multiaxis', 'Manual'];
const GROUP_BLURB = {
  Milling: 'Contour, pocket, dynamic, face, slot, engrave, FBM and the wireframe toolpaths.',
  'Hole making': 'Drill, circle mill, helix bore, thread mill, FBM drill, auto drill and start holes.',
  '3D Mill': 'The High Speed toolpaths and the classic surface ones.',
  Multiaxis: 'Sixteen toolpaths, from Curve to Blade Expert. Real captures with live controls.',
  Manual: 'Manual entry and point: the toolpaths you write by hand.',
};
const slug = (s) => s.toLowerCase().replace(/›/g, ' ').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// The page key behind a tree row, with its variant ('' = none): pocket/cut + island-facing → pocket/cut@island-facing
export const spotKey = (pk, v) => (VARIANTS[pk] ? (v ? `${pk}@${v}` : pk) : pk);
const firstVariant = (pk) => (VARIANTS[pk] ? VARIANTS[pk].options.find(([, v]) => SPOTS[spotKey(pk, v)])?.[1] ?? '' : '');

// The label to show for a hotspot: the exact label Mastercam prints there when we know it.
// Some labels in dialog-fields.js are OCR spellings kept so the matcher finds the box: never show those.
const OCR_SPELLING = /^Stock t CO$|dearance|^Ostop$|^Bld o|rough ster$|^Gouae|^Oclimb|^OConv|^Cyde$|^Clockw$|^Counte$|^First-peck|^Retrack|^Rigid$|^flumber|^Plungerate$|smailer|dockwise|^Propertes|Maxirnum|^Distributi$|^Seament|^Roughparameters|^Direc$|^distanc$|^Selecte$|arcs int$|^Ooff$/i;
const clean = (l) => /^[A-Z0-9*#]/.test(l) && l.length >= 3 && !/[@]/.test(l) && !OCR_SPELLING.test(l);
export const labelOf = (fid, li) => {
  const f = FIELDS[fid];
  const l = (f.l[li ?? 0] ?? f.l[0]).replace(/:$/, '');
  if (clean(l)) return l;
  // nearest clean label of the same field (longest shared start), else the field's name
  const k = l.toLowerCase();
  let best = f.l[0], n = 0;
  for (const c of f.l) {
    if (!clean(c)) continue;
    let i = 0; const cl = c.toLowerCase();
    while (i < k.length && i < cl.length && k[i] === cl[i]) i++;
    if (i > n) { n = i; best = c; }
  }
  return n >= 3 ? best : f.l[0];
};

// the other real labels one explanation covers (OCR spellings and fragments left out)
const key6 = (x) => x.toLowerCase().replace(/[^a-z0-9#]/g, '');
function alsoLabels(fid, li) {
  const me = labelOf(fid, li), kept = [key6(me)], out = [];
  for (const x of FIELDS[fid].l) {
    if (!/^[A-Z][a-z]/.test(x) || /[:@]/.test(x) || x.length < 4 || OCR_SPELLING.test(x)) continue;
    const k = key6(x);
    if (kept.some((o) => o === k || (o.slice(0, 6) === k.slice(0, 6) && Math.abs(o.length - k.length) <= 2))) continue;
    kept.push(k); out.push(x);
  }
  // drop a label that is just the start or the end of a longer one ("Use clearance only at")
  const all = [me, ...out].map(key6);
  return out.filter((x) => {
    if (/\s(at|the|of|to|and|for|in|on|is|than|when)$/i.test(x)) return false;
    const k = key6(x);
    return !all.some((o) => o !== k && k.length > 12 && o.startsWith(k));
  }).slice(0, 8);
}

// the guide card on the same page that explains this field, when there is one
const pn = (x) => String(x).toLowerCase().replace(/\(.*?\)/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
export function paramFor(fid, li, params) {
  const labels = [labelOf(fid, li), ...FIELDS[fid].l].map(pn).filter((l) => l.length > 2);
  const names = params.map((q) => [q, pn(q.name), pn(q.name.split(/ — | \/ /)[0])]);
  return names.find(([, n, h]) => labels.includes(n) || labels.includes(h))?.[0]
    || names.find(([, n]) => labels.some((l) => l.length > 5 && (n.startsWith(l) || l.startsWith(n))))?.[0]
    || names.find(([, n]) => labels.some((l) => l.length >= 8 && (' ' + n + ' ').includes(' ' + l + ' ')))?.[0] || null;
}
function paramLink(fid, li, params) {
  const p = paramFor(fid, li, params);
  return p ? { href: p.href, text: `More on ${p.name}${p.here ? ' below' : ' in the guide'}`, viz: p.viz } : null;
}

// app guide page for a dialog page (best match, else the op's first page)
const GUIDE_PAGE = {
  type: null, tool: 'tool', holder: 'holder', cut: 'cut', roughing: 'roughing', entry: 'entry-motion', finishing: 'finishing',
  lead: 'lead-in-out', 'finish-lead': 'lead-in-out', depth: 'depth-cuts', multi: 'multi-passes', tabs: 'tabs', 'tab-cutoff': 'tab-cutoff',
  linking: 'linking', home: 'home', 'arc-filter': 'arc-filter', planes: 'planes', coolant: 'coolant', 'canned-text': 'canned-text',
  'misc-values': 'misc-values', 'rotary-axis': 'axis-control', 'axis-combination': 'axis-control', 'chain-options': 'chain-options',
  stock: 'stock-page', corner: 'corner-pretreatment', 'finish-passes': 'finish-passes', 'hole-def': 'hole-definition',
  // 3D Mill pages whose capture key differs from the guide page id
  break: 'linking', 'tip-comp': 'linking', transitions: 'entry-motion',
  'finish-control': 'control', zdepth: 'steep', 'finish-linking': 'linking', rough: 'cut', finish: 'cut', 'surface-finish': 'surface',
};
/** The guide page (its id) that a window page belongs to, or null. */
export function guidePageOf(op, pk) {
  const suffix = pk.split('/')[1]?.replace(/@.*/, '');
  const want = GUIDE_PAGE[suffix] || (pk.endsWith('/cut') && op.pages.some((p) => p.id === 'cycle') ? 'cycle' : null);
  return ((want && op.pages.find((p) => p.id === want)) || op.pages.find((p) => p.id === suffix))?.id || null;
}
/** The 2025 captures of a page: [[view name, spot]], one per choice for the pages that change with a choice. */
export const spotViews = (pk) => {
  if (!VARIANTS[pk]) return SPOTS[pk] ? [['', SPOTS[pk]]] : [];
  return VARIANTS[pk].options.map(([n, v]) => [n, SPOTS[spotKey(pk, v)]]).filter((x) => x[1]);
};
function guideLink(d, pk) {
  const op = d.op && opById[d.op];
  if (!op) return null;
  const want = GUIDE_PAGE[pk.split('/')[1]?.replace(/@.*/, '')] || (pk.endsWith('/cut') && op.pages.some((p) => p.id === 'cycle') ? 'cycle' : null);
  const suffix = pk.split('/')[1]?.replace(/@.*/, '');
  const page = (want && op.pages.find((p) => p.id === want)) || op.pages.find((p) => p.id === suffix);
  return { href: `#/op/${op.id}${page ? '/' + page.id : ''}`, text: page ? `${op.name} guide › ${page.name}` : `${op.name} guide` };
}


// The explanation card for one field, shared with the live windows (livewin.js).
export function fieldCard({ d, pk, page, variant = '', fid, li, keep, params }) {
  const f = FIELDS[fid];
  if (!f) return '';
  const g = (params && paramLink(fid, li, params)) || guideLink(d, pk), one = EACH[fid]?.[labelOf(fid, li)];
  const also = alsoLabels(fid, li);
  return `
      <button class="icon-btn dlg-x" type="button" data-close aria-label="Close">×</button>
      <p class="dlg-where">${esc(d.name)} › ${esc(page)}${variant ? ' · ' + esc(variant) : ''}</p>
      <h2>${esc(labelOf(fid, li))}</h2>
      ${group && group.toLowerCase() !== label.toLowerCase() && f.l.length > 1 ? `<p class="dlg-also"><span class="dlg-also-l">Part of</span><span>${esc(group)}</span></p>` : ''}
      ${also.length ? `<p class="dlg-also"><span class="dlg-also-l">${one ? 'Same group' : 'Also covers'}</span>${also.map((x) => `<span>${esc(x)}</span>`).join('')}</p>` : ''}
      ${one ? `<p class="dlg-what">${esc(one)}</p><div class="dlg-row grp"><b>The whole group</b><p>${esc(f.w)}</p></div>` : `<p class="dlg-what">${esc(f.w)}</p>`}
      ${f.t ? `<div class="dlg-row tip"><b>At the machine</b><p>${esc(f.t)}</p></div>` : ''}
      ${f.v ? `<div class="dlg-row typ"><b>Typical</b><p>${esc(f.v)}</p></div>` : ''}
      ${f.m ? `<div class="dlg-row bad"><b>Classic mistake</b><p>${esc(f.m)}</p></div>` : ''}
      ${g?.viz && hasViz(g.viz) ? (keep ? `<div class="dlg-viz param-viz" data-viz="${esc(g.viz)}"></div>` : `<p class="dlg-viz-hint muted">Click the field to see it drawn.</p>`) : ''}
      ${g ? `<p class="dlg-more"><a href="${g.href}">${esc(g.text)} ${ui.chev}</a></p>` : ''}`;
}
export const fieldLabel = (fid, li) => (FIELDS[fid] ? labelOf(fid, li) : '');
// the guide page behind a dialog page key (contour/cut → cut, common/rotary-axis → axis-control)
export const guidePageId = (pk) => { const s = pk.split('/')[1]?.replace(/@.*/, ''); return s in GUIDE_PAGE ? GUIDE_PAGE[s] : s; };

// The live window's card: the field's dialog text and everything the guide says about it, in one place.
// p = the guide parameter (or null), f = the dialog field (or null: a guide entry no control maps to).
const MAT = [['al', 'Aluminium'], ['steel', 'Steel'], ['ti', 'Titanium']];
export function liveCard({ d, page, variant = '', fid, li, p, keep, vn = '', hist = '', key, saved, note, choices = '', title = '', oneLine = '' }) {
  const f = fid && FIELDS[fid];
  if (!f && !p) return '';
  const label = title || (f ? labelOf(fid, li) : p.name);
  const one = oneLine || (f && (EACH[fid]?.[title] || EACH[fid]?.[labelOf(fid, li)]));
  // in the live window a card is about one control: name its group instead of listing the other boxes
  const group = title && f ? labelOf(fid, 0) : '';
  const also = f && !title ? alsoLabels(fid, li) : [];
  // two texts that say the same thing (most of the shorter one's words are in the other)
  const words = (x) => new Set(String(x).toLowerCase().match(/[a-z0-9]{3,}/g) || []);
  const same = (a, b) => { if (!a || !b) return false; const A = words(a), B = words(b), [m, n] = A.size < B.size ? [A, B] : [B, A]; let k = 0; m.forEach((w) => { if (n.has(w)) k++; }); return m.size ? k / m.size >= 0.7 : false; };
  const mist = [...(f?.m ? [f.m] : []), ...(p?.mistakes || []).filter((m) => !same(m, f?.m))];
  const typical = f?.v || p?.typical;
  const viz = p?.viz && hasViz(p.viz) ? p.viz : null;
  const row = (cls, title, body) => (body ? `<div class="dlg-row ${cls}"><b>${title}</b><p>${esc(body)}</p></div>` : '');
  return `
      <button class="icon-btn dlg-x" type="button" data-close aria-label="Close">×</button>
      <p class="dlg-where">${esc(d.name)} › ${esc(page)}${variant ? ' · ' + esc(variant) : ''}</p>
      <h2>${esc(label)}</h2>
      ${p?.fr ? `<p class="dlg-fr" lang="fr">${esc(p.fr)}</p>` : ''}
      ${group && group.toLowerCase() !== label.toLowerCase() && f.l.length > 1 ? `<p class="dlg-also"><span class="dlg-also-l">Part of</span><span>${esc(group)}</span></p>` : ''}
      ${also.length ? `<p class="dlg-also"><span class="dlg-also-l">${one ? 'Same group' : 'Also covers'}</span>${also.map((x) => `<span>${esc(x)}</span>`).join('')}</p>` : ''}
      ${vn}
      ${f ? (one ? `<p class="dlg-what">${esc(one)}</p>${row('grp', 'The whole group', f.w)}` : `<p class="dlg-what">${esc(f.w)}</p>`) : `<p class="dlg-what">${esc(p.what)}</p>`}
      ${choices}
      ${f && p?.what && !same(p.what, f.w) ? row('grp', `In the guide${p.name && !same(p.name, label) ? ': ' + esc(p.name) : ''}`, p.what) : ''}
      ${row('when', 'When to change it', p?.when)}
      ${p?.values ? `<div class="dlg-row typ"><b>Starting values</b><dl class="values mcw-vals">${MAT.map(([k, n]) => `<div><dt>${n}</dt><dd>${esc(p.values[k])}</dd></div>`).join('')}</dl></div>` : row('typ', 'Typical', typical)}
      ${row('tip', 'At the machine', f?.t)}
      ${p?.tip ? row('tip', 'Rule of thumb', p.tip) : ''}
      ${p?.gcode ? `<div class="dlg-row tip"><b>G-code</b><p><code>${esc(p.gcode)}</code></p></div>` : ''}
      ${mist.length ? `<div class="dlg-row bad"><b>${mist.length > 1 ? 'Classic mistakes' : 'Classic mistake'}</b>${mist.length > 1 ? `<ul>${mist.map((m) => `<li>${esc(m)}</li>`).join('')}</ul>` : `<p>${esc(mist[0])}</p>`}</div>` : ''}
      ${viz ? (keep ? `<div class="dlg-viz param-viz" data-viz="${esc(viz)}"></div>` : `<p class="dlg-viz-hint muted">Click the field to see it drawn.</p>`) : ''}
      ${hist}
      ${key && keep ? `<div class="mcw-acts">
        <button class="btn ghost sm" type="button" data-bm="${esc(key)}" aria-pressed="${!!saved}">${saved ? ui.savedFill : ui.saved} ${saved ? 'Saved' : 'Save'}</button>
        <button class="btn ghost sm" type="button" data-note-open aria-expanded="${!!note}">${ui.note} Note</button>
        <button class="btn ghost sm" type="button" data-copy-k="${esc(key)}">${ui.link} Link</button>
      </div>
      <div class="note-box" ${note ? '' : 'hidden'}><textarea class="input" data-note-k="${esc(key)}" placeholder="Your own note — e.g. the value your shop uses on the DMU">${esc(note || '')}</textarea></div>` : ''}`;
}


export const windowHref = (d) => (d.op && opById[d.op] ? `#/op/${d.op}/window` : `#/dialogs/${d.id}`);

// ───────── index
export function render(r) {
  const d = dialogById[r.parts[1]];
  if (!r.parts[1]) return index();
  if (!d) return { title: 'Not found', html: html`<p class="empty">No such dialog. <a href="#/dialogs">All Mastercam dialogs</a></p>` };
  return dialogPage(d, r);
}

const pagesOf = (d) => d.tree.filter(([, pk]) => pk);
const fieldCount = (d) => d.shots ? new Set(pagesOf(d).flatMap(([, pk]) => PAGE_FIELDS[pk] || (SPOTS[pk]?.s || []).map((s) => s[0]))).size : new Set(pagesOf(d).flatMap(([, pk]) => (VARIANTS[pk] ? VARIANTS[pk].options.map(([, v]) => spotKey(pk, v)) : [pk])).flatMap((k) => (SPOTS[k]?.s || []).map((s) => s[0]))).size;

function index() {
  const allPages = new Set([...Object.keys(SPOTS), ...Object.keys(PAGE_FIELDS)]).size;
  const allFields = new Set([...Object.values(SPOTS).flatMap((p) => p.s.map((s) => s[0])), ...Object.values(PAGE_FIELDS).flat().map((f) => `mx-${f}`)]).size;
  return {
    title: 'Mastercam windows',
    html: html`
      <header class="phead">
        <h1>Mastercam windows</h1>
        <p>All ${DIALOGS.length} toolpath windows of Mastercam 2025, ${allPages} pages. Point at any of the ${allFields} fields and it tells you what it does, when to change it and what goes wrong.</p>
        <div class="dlg-find">
          <label for="dlg-q" class="visually-hidden">Find a field</label>
          <span class="dlg-find-ic" aria-hidden="true">${raw(ui.search)}</span>
          <input class="input" id="dlg-q" type="search" placeholder="Type what you see in Mastercam, e.g. island facing overlap" autocomplete="off" spellcheck="false">
          <ul class="dlg-hits" id="dlg-hits" role="list" hidden></ul>
        </div>
      </header>
      ${GROUPS.map((g) => html`
        <section class="dlg-group lv" aria-labelledby="dg-${slug(g)}">
          <h2 id="dg-${slug(g)}">${g}</h2>
          <p>${GROUP_BLURB[g]}</p>
          <ul class="rows two">
            ${DIALOGS.filter((d) => d.group === g).map((d) => html`<li><a href="${windowHref(d)}"><span><b>${d.name}</b><small>${pagesOf(d).length} page${pagesOf(d).length === 1 ? "" : "s"}, ${fieldCount(d)} field${fieldCount(d) === 1 ? "" : "s"}</small></span>${raw(ui.chev)}</a></li>`)}
          </ul>
        </section>`)}
    `,
    mount(root) {
      const q = root.querySelector('#dlg-q'), out = root.querySelector('#dlg-hits');
      const run = () => {
        const hits = findFields(q.value, 14);
        out.hidden = !q.value.trim();
        out.innerHTML = hits.length
          ? hits.map((h) => `<li><a href="${h.href}"><b>${esc(h.title)}</b><span>${esc(h.where)}</span></a></li>`).join('')
          : `<li class="dlg-none">Nothing with that name yet. Try fewer words, or search the whole app with <kbd>/</kbd>.</li>`;
      };
      q.addEventListener('input', run);
      return () => q.removeEventListener('input', run);
    },
  };
}

// ───────── one dialog: toolpaths open inside their guide (#/op/<op>/window); the few windows with no guide stay here
function dialogPage(d, r) {
  if (d.op && opById[d.op]) {
    const q = r.query.toString();
    setTimeout(() => location.replace(`#/op/${d.op}/window${q ? '?' + q : ''}`), 0);
    return { title: d.name, html: html`<p class="empty">Opening the ${d.name} window…</p>` };
  }
  const w = dialogWidget(d, { p: r.query.get('p'), v: r.query.get('v'), f: r.query.get('f'), base: `#/dialogs/${d.id}` });
  return {
    title: `${d.name} window`,
    html: html`
      <div class="crumbs"><a href="#/dialogs">Mastercam windows</a> › ${d.group}</div>
      <header class="dlg-head">
        <h1 class="page-title">${d.name}</h1>
        <p class="lede">${d.blurb || 'The Mastercam 2025 window. Point at any field to read what it does; tap on a phone.'}</p>
      </header>
      ${w.html}`,
    mount: w.mount,
  };
}

// The interactive window: page tree (optional), variant switch, the capture with its boxes, the explanation panel.
// opts: p (page slug), v (variant), f (field), base (hash the URL is kept on), tree (show the page tree),
// only (page keys to allow, for a guide page showing just its own page), params (op page params, to link "read more below").
// with a mouse the fields light up as you pass; on a touch screen they start marked, or nobody finds them
const mark = () => !matchMedia('(hover: hover) and (pointer: fine)').matches;
export function dialogWidget(d, opts = {}) {
  const rows = d.tree;
  const tree = opts.tree !== false;
  let row = rows.find(([l, pk]) => pk && slug(l) === opts.p) || rows.find(([, pk]) => pk && pk.endsWith('/cut')) || rows.find(([, pk]) => pk);
  return {
    row,
    html: html`
      <div class="dlg ${tree ? '' : 'dlg-compact'}" data-dlg="${d.id}">
        ${tree ? html`<nav class="dlg-tree" aria-label="${d.name} pages">
          <label class="dlg-tree-pick"><span class="visually-hidden">Page</span>
            <select class="select" data-pick>${rows.filter(([, pk]) => pk).map(([l, pk, dep]) => html`<option value="${slug(l)}" ${row[0] === l ? raw('selected') : ''}>${' '.repeat(dep)}${l}</option>`)}</select>
          </label>
          <ul class="dlg-tree-list" role="list">
            ${rows.map(([l, pk, dep]) => html`<li style="--dep:${dep}">${pk
              ? html`<button type="button" data-page="${slug(l)}" ${row[0] === l ? raw('aria-current="page"') : ''}><i aria-hidden="true"></i>${l.replace(/ \((tab|window)\)$/, '')}</button>`
              : html`<button type="button" class="dlg-node" data-page="${slug((rows.slice(rows.findIndex((r) => r[0] === l)).find((r) => r[1]) || [''])[0])}" title="Group: opens its first page, as in Mastercam"><i aria-hidden="true"></i>${l.replace(/ \((tab|window)\)$/, '')}</button>`}</li>`)}
          </ul>
        </nav>` : ''}
        <div class="dlg-stage">
          <div class="dlg-bar">
            <div class="dlg-vars" data-vars></div>
            <label class="dlg-show"><input type="checkbox" data-show ${mark() ? raw('checked') : ''}> Mark every field</label>
          </div>
          <div class="dlg-scroll"><div class="dlg-shot${mark() ? ' show' : ''}" data-shot></div></div>
          <details class="dlg-list" ${tree ? raw('open') : ''}><summary>Every field on this page</summary><div class="dlg-chips" data-chips></div></details>
        </div>
        <aside class="dlg-panel" data-panel aria-live="polite"></aside>
      </div>`,
    mount: (root) => mountDialog(root.querySelector(`.dlg[data-dlg="${d.id}"]`) || root, d, row, opts.v, opts.f, opts),
  };
}

function mountDialog(root, d, row, v0, f0, opts = {}) {
  const $ = (s) => root.querySelector(s);
  const shot = $('[data-shot]'), panel = $('[data-panel]'), chips = $('[data-chips]'), vars = $('[data-vars]');
  const fine = matchMedia('(hover: hover) and (pointer: fine)');
  let pk = row[1], variant = VARIANTS[pk] ? (v0 ?? firstVariant(pk)) : '', pinned = null, label = row[0];

  const url = () => {
    const q = new URLSearchParams({ p: slug(label) });
    if (variant) q.set('v', variant);
    if (pinned) q.set('f', pinned.fid);
    history.replaceState(null, '', `${opts.base || '#/dialogs/' + d.id}?${q}`);
  };

  let vizStop = null;
  const stopViz = () => { try { vizStop?.(); } catch { /* already gone */ } vizStop = null; };
  const empty = () => {
    stopViz();
    const g = opts.params ? null : guideLink(d, pk);
    panel.classList.remove('open');
    panel.innerHTML = `<div class="dlg-hint"><span class="dlg-hint-ic" aria-hidden="true">${ui.dialog}</span>
      <p><b>${esc(label)}</b></p><p class="muted">${fine.matches ? 'Point at a field to read it, click to keep it here.' : 'Tap a field on the picture, or pick one from the list under it.'}</p>
      ${g ? `<p><a href="${g.href}">${esc(g.text)}</a></p>` : ''}</div>`;
  };

  const show = (fid, li, keep, idx) => {
    const f = FIELDS[fid];
    if (!f) return;
    const g = (opts.params && paramLink(fid, li, opts.params)) || guideLink(d, pk), one = EACH[fid]?.[labelOf(fid, li)];
    panel.innerHTML = `
      <button class="icon-btn dlg-x" type="button" data-close aria-label="Close">×</button>
      <p class="dlg-where">${esc(d.name)} › ${esc(label)}${variant ? ' · ' + esc(VARIANTS[pk].options.find(([, v]) => v === variant)?.[0] || '') : ''}</p>
      <h2>${esc(labelOf(fid, li))}</h2>
      ${(() => { const also = alsoLabels(fid, li); return also.length ? `<p class="dlg-also"><span class="dlg-also-l">${one ? 'Same group' : 'Also covers'}</span>${also.map((x) => `<span>${esc(x)}</span>`).join('')}</p>` : ''; })()}
      ${one ? `<p class="dlg-what">${esc(one)}</p><div class="dlg-row grp"><b>The whole group</b><p>${esc(f.w)}</p></div>` : `<p class="dlg-what">${esc(f.w)}</p>`}
      ${f.t ? `<div class="dlg-row tip"><b>At the machine</b><p>${esc(f.t)}</p></div>` : ''}
      ${f.v ? `<div class="dlg-row typ"><b>Typical</b><p>${esc(f.v)}</p></div>` : ''}
      ${f.m ? `<div class="dlg-row bad"><b>Classic mistake</b><p>${esc(f.m)}</p></div>` : ''}
      ${g?.viz && hasViz(g.viz) ? (keep ? `<div class="dlg-viz param-viz" data-viz="${esc(g.viz)}"></div>` : `<p class="dlg-viz-hint muted">Click the field to see it drawn.</p>`) : ''}
      ${g ? `<p class="dlg-more"><a href="${g.href}">${esc(g.text)} ${ui.chev}</a></p>` : ''}`;
    stopViz(); const vz = panel.querySelector('.dlg-viz'); if (vz) vizStop = mountViz(vz.dataset.viz, vz);
    panel.classList.add('open');
    if (idx == null) idx = shot.querySelector(`.dlg-spot[data-f="${fid}"][data-li="${li}"]`)?.dataset.i ?? shot.querySelector(`.dlg-spot[data-f="${fid}"]`)?.dataset.i;
    shot.querySelectorAll('.dlg-spot').forEach((b) => { const me = b.dataset.i === String(idx); b.classList.toggle('on', me); b.classList.toggle('sib', !me && b.dataset.f === fid); });
    chips.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.f === fid)));
    if (keep) { pinned = { fid, li, idx }; url(); }
  };

  const drawVariants = () => {
    const V = VARIANTS[pk];
    vars.innerHTML = V ? `<span class="dlg-vars-l">${esc(V.label)}</span><div class="seg" role="group" aria-label="${esc(V.label)}">${V.options
      .filter(([, v]) => SPOTS[spotKey(pk, v)])
      .map(([n, v]) => `<button type="button" data-v="${esc(v)}" aria-pressed="${v === variant}">${esc(n)}</button>`).join('')}</div>` : '';
  };

  const draw = () => {
    const S = SPOTS[spotKey(pk, variant)];
    drawVariants();
    if (!S) { shot.innerHTML = '<p class="empty">This page is not captured yet.</p>'; chips.innerHTML = ''; empty(); return; }
    shot.style.setProperty('--ar', `${S.w} / ${S.h}`);
    shot.style.maxWidth = `min(${Math.round(S.w * 1.35)}px, calc((100vh - 200px) * ${(S.w / S.h).toFixed(3)}))`; // the pictures are 2x, so a little bigger stays sharp
    shot.innerHTML = `<img src="${S.img}" width="${S.w}" height="${S.h}" alt="Mastercam 2025 ${esc(d.name)} dialog, ${esc(label)} page" decoding="async">` +
      S.s.map(([fid, x, y, w, h, li], i) => `<button type="button" class="dlg-spot" data-f="${fid}" data-li="${li ?? 0}" data-i="${i}"
        style="left:${(x / S.w) * 100}%;top:${(y / S.h) * 100}%;width:${(w / S.w) * 100}%;height:${(h / S.h) * 100}%"
        aria-label="${esc(labelOf(fid, li))}"></button>`).join('');
    // one chip per field, in reading order
    const seen = new Set();
    chips.innerHTML = S.s.filter(([fid]) => !seen.has(fid) && seen.add(fid))
      .map(([fid, , , , , li]) => `<button type="button" class="chip" data-f="${fid}" data-li="${li ?? 0}" aria-pressed="false">${esc(labelOf(fid, li))}</button>`).join('');
    pinned = null;
    empty();
  };

  const goPage = (s) => {
    const r2 = d.tree.find(([l, p]) => p && slug(l) === s);
    if (!r2) return;
    label = r2[0]; pk = r2[1]; variant = firstVariant(pk);
    root.querySelectorAll('[data-page]').forEach((b) => (b.dataset.page === s && !b.classList.contains('dlg-node') ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current')));
    const sel = root.querySelector('[data-pick]'); if (sel) sel.value = s;
    draw(); url();
  };

  // events
  const onClick = (e) => {
    const t = e.target;
    const pg = t.closest('[data-page]');
    if (pg) { goPage(pg.dataset.page); return; }
    const vb = t.closest('[data-v]');
    if (vb) { variant = vb.dataset.v; draw(); url(); return; }
    const sp = t.closest('.dlg-spot, .dlg-chips [data-f]');
    if (sp) {
      show(sp.dataset.f, +sp.dataset.li, true, sp.classList.contains('chip') ? null : sp.dataset.i);
      if (sp.classList.contains('chip')) shot.querySelector(`.dlg-spot[data-f="${sp.dataset.f}"]`)?.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
      return;
    }
    if (t.closest('[data-close]')) { pinned = null; shot.querySelectorAll('.dlg-spot.on, .dlg-spot.sib').forEach((b) => b.classList.remove('on', 'sib')); empty(); url(); }
  };
  const onChange = (e) => {
    if (e.target.matches('[data-pick]')) goPage(e.target.value);
    if (e.target.matches('[data-show]')) shot.classList.toggle('show', e.target.checked);
  };
  // hover preview on mouse; settle back on the pinned field when the pointer leaves the picture
  let hoverT = 0;
  const onOver = (e) => {
    if (!fine.matches) return;
    const sp = e.target.closest?.('.dlg-spot');
    if (!sp) return;
    clearTimeout(hoverT);
    hoverT = setTimeout(() => show(sp.dataset.f, +sp.dataset.li, false, sp.dataset.i), 40);
  };
  const onLeave = () => { clearTimeout(hoverT); if (!fine.matches) return; if (pinned) show(pinned.fid, pinned.li, false, pinned.idx); else { shot.querySelectorAll('.dlg-spot.on, .dlg-spot.sib').forEach((b) => b.classList.remove('on', 'sib')); empty(); } };
  const onKey = (e) => { if (e.key === 'Escape' && panel.classList.contains('open')) { pinned = null; shot.querySelectorAll('.dlg-spot.on, .dlg-spot.sib').forEach((b) => b.classList.remove('on', 'sib')); empty(); url(); } };

  root.addEventListener('click', onClick);
  root.addEventListener('change', onChange);
  shot.addEventListener('pointerover', onOver);
  shot.addEventListener('pointerleave', onLeave);
  addEventListener('keydown', onKey);

  if (v0 && VARIANTS[pk] && !SPOTS[spotKey(pk, v0)]) variant = firstVariant(pk);
  draw();
  if (f0 && FIELDS[f0]) {
    const sp = shot.querySelector(`.dlg-spot[data-f="${CSS.escape(f0)}"]`);
    show(f0, sp ? +sp.dataset.li : 0, true);
    if (sp) setTimeout(() => sp.scrollIntoView({ block: 'center' }), 60);
  }
  return () => {
    clearTimeout(hoverT); stopViz();
    removeEventListener('keydown', onKey);
    root.removeEventListener('click', onClick);
    root.removeEventListener('change', onChange);
  };
}

// ───────── search over every field of every dialog (also used by the app search)
let FIDX = null;
export function dialogIndex() {
  if (FIDX) return FIDX;
  const used = {}; // page key → dialogs using it
  for (const d of DIALOGS) for (const [, pk] of d.tree) if (pk) (used[pk] ||= []).push(d);
  const items = [], seen = new Set();
  for (const d of DIALOGS) for (const [l, pk] of d.tree) {
    if (!pk) continue;
    if (d.shots) { // Multiaxis: the fields found on each captured page
      for (const f0 of PAGE_FIELDS[pk] || []) {
        const f = MX_FIELDS['mx-' + f0], shared = used[pk].length > 1, key = pk + '|' + f0; if (!f || seen.has(key)) continue; seen.add(key);
        items.push({ title: f.l[0].replace(/[:=]\s*$/, ''), fid: 'mx-' + f0, text: `${f.l.join(' ')} ${f.fr} ${f.w} ${f.t || ''}`, snip: f.w, where: `${shared ? 'Multiaxis' : d.name} › ${l}`, kind: `${shared ? 'Multiaxis' : d.name} window › ${l}`, href: `#/op/${d.op}/${pk.split('/').pop()}/${f0}` });
      }
      if (pk.startsWith('mx/')) continue;
    }
    const keys = VARIANTS[pk] ? VARIANTS[pk].options.map(([n, v]) => [spotKey(pk, v), v, n]) : [[pk, '', '']];
    for (const [k, v, vn] of keys) {
      const S = SPOTS[k];
      if (!S) continue;
      const shared = used[pk].length > 1;
      for (const [fid, , , , , li] of S.s) {
        const key = (shared ? pk : d.id + pk) + '@' + v + '|' + fid + '|' + (li ?? 0);
        if (seen.has(key)) continue;
        seen.add(key);
        const f = FIELDS[fid], title = labelOf(fid, li), one = EACH[fid]?.[title];
        const q = new URLSearchParams({ p: slug(l) }); if (v) q.set('v', v); q.set('f', fid);
        items.push({
          title, fid, text: f.l.join(' ') + ' ' + (one || '') + ' ' + f.w + ' ' + (f.t || ''), snip: one || f.w,
          where: (shared ? `${l}` : `${d.name} › ${l}`) + (vn ? ` (${vn})` : ''),
          kind: (shared ? 'Mastercam window' : `${d.name} window`) + ` › ${l}${vn ? ` (${vn})` : ''}`,
          href: `${windowHref(d)}?${q}`,
        });
      }
    }
  }
  return (FIDX = items);
}

const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
function findFields(q, limit) {
  const tk = norm(q).split(/\s+/).filter(Boolean);
  if (!tk.length) return [];
  const out = [];
  for (const it of dialogIndex()) {
    const t = norm(it.title), w = norm(it.where), x = norm(it.text);
    let sc = 0;
    for (const k of tk) {
      const s = t.includes(k) ? (t.startsWith(k) ? 12 : 9) : w.includes(k) ? 5 : x.includes(k) ? 1.5 : 0;
      if (!s) { sc = 0; break; }
      sc += s;
    }
    if (sc) out.push({ ...it, sc });
  }
  const seen = new Set();
  return out.sort((a, b) => b.sc - a.sc).filter((h) => { const k = h.title + h.where; return !seen.has(k) && seen.add(k); }).slice(0, limit);
}

// From a guide page to the same page of the Mastercam window (used by the op pages).
export const dialogFor = (opId) => DIALOGS.find((d) => d.op === opId) || null;
// guide page id → the dialog page suffixes that show it (when the names differ)
const ROW_ALIAS = {
  tool: ['toolpath'], cut: ['params', 'engraving', 'rough', 'finish'], control: ['finish-control'], steep: ['zdepth'], surface: ['surface-finish'], 'rough-finish': ['rough-finish'], linking: ['linking-nodepth', 'linking-mill', 'engraving', 'params', 'finish-linking'], 'contour-wall': ['wall'],
  trochoidal: ['trochoidal'], setup: ['setup'], finishing: ['floor-finish'], strategy: ['mapping'],
  tools: ['tools'], 'depth-cuts': ['depth-cuts'],
};
export function dialogRow(opId, pageId) {
  const d = dialogFor(opId);
  if (!d) return null;
  const suf = (pk) => pk.split('/')[1];
  return d.tree.find(([, pk]) => pk && GUIDE_PAGE[suf(pk)] === pageId)
    || d.tree.find(([, pk]) => pk && (ROW_ALIAS[pageId] || []).includes(suf(pk)))
    || d.tree.find(([, pk]) => pk && suf(pk) === pageId)
    || (pageId === 'cycle' && d.tree.find(([, pk]) => pk && pk.endsWith('/cut'))) || null;
}
export function dialogQuery(opId, pageId) {
  const row = dialogRow(opId, pageId);
  return row ? `?p=${slug(row[0])}` : '';
}
export const pageSlug = slug;
