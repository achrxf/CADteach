import { html, raw, store, toast, esc } from '../util.js';
import { t, nm } from '../i18n.js';
import { ui } from '../icons.js';
import { opById, defaultPageIndex } from '../data/index.js';
import { mountViz, hasViz, vizTitles } from '../viz/param-viz.js';
import { markVisited } from './progress.js';
import { lnav } from './opnav.js';
import { statusIn } from '../data/versions.js';
import { vnotes, vhistory } from './vnotes.js';
import { selectGuides } from '../data/select.js';
import { dialogFor, dialogQuery, dialogRow, dialogWidget, pageSlug } from './dialogs.js';
import { liveWindow, hasLive as hasRebuilt } from './livewin.js';
import { shotWindow, hasShots, has22 } from './shotwin.js';
const hasLive = (id) => hasRebuilt(id) || hasShots(id);

// the drop-down (or option buttons) whose choice changes a whole page of the live window
const SWITCHER = { contour: 'the Contour type', pocket: 'the Pocket type or the entry', facing: 'the cutting method', drill: 'the cycle' };



const keyOf = (...p) => p.join('/');

export function render(r) {
  const [, opId, pageId] = r.parts;
  const op = opById[opId];
  if (!op) return { title: 'Not found', html: html`<p class="empty">No operation called “${opId}”. <a href="#/">Back to all operations</a></p>` };
  const guide = selectGuides[op.id];
  const isSel = pageId === 'select' && !!guide;
  const dlg = dialogFor(op.id);
  // ops with a live window keep everything in it: their guide pages (and links to a setting) open the window there
  const liveOp = !!dlg && hasLive(op.id) && !r.query.has('shot') && !r.query.has('guide');
  const isGuidePage = !!pageId && op.pages.some((p) => p.id === pageId);
  const isWin = !!dlg && (pageId === 'window' || (liveOp && !isSel));
  const deep = liveOp && isGuidePage ? { page: pageId, param: r.parts[3] } : {};
  const page = isSel ? { id: 'select', name: 'How to select', params: [] } : isWin ? { id: 'window', name: 'Mastercam window', params: [] }
    : op.pages.find((p) => p.id === pageId) || op.pages[defaultPageIndex(op)];
  // the real Mastercam window: whole tree on its own tab, just this page's window on a guide page
  // every param of the toolpath, this page's first: a field in the window links to its card and shows its drawing
  const allParams = [...(isWin || isSel ? [] : page.params.map((q) => ({ name: q.name, viz: q.viz, here: true, href: `#/op/${op.id}/${page.id}/${q.id}` }))),
    ...op.pages.filter((p) => p !== page).flatMap((p) => p.params.map((q) => ({ name: q.name, viz: q.viz, href: `#/op/${op.id}/${p.id}/${q.id}` })))];
  // the live (rebuilt) window when this op has one, unless the pictures are asked for (?shot)
  const live = isWin && liveOp;
  const y22 = isWin && !r.query.has('shot') && has22(op.id) && (r.query.get('win') || (+store.get('version', '2025') <= 2022 ? '2022' : '2025')) === '2022';
  const win = y22 ? shotWindow(op, allParams, deep, { year: '2022', q: r.query.has('win') ? '?win=2022' : '' }) : live ? (hasShots(op.id) ? shotWindow : liveWindow)(op, allParams, deep) : isWin ? dialogWidget(dlg, { p: r.query.get('p'), v: r.query.get('v'), f: r.query.get('f'), base: `#/op/${op.id}/window`, params: allParams })
    : !isSel && dlg && dialogRow(op.id, page.id) ? dialogWidget(dlg, {
      p: pageSlug(dialogRow(op.id, page.id)[0]), v: r.query.get('v'), f: r.query.get('f'), tree: false, base: `#/op/${op.id}/${page.id}`,
      params: allParams,
    }) : null;
  const bookmarks = store.get('bookmarks', {});
  const notes = store.get('notes', {});
  const verified = store.get('verified', {});
  const version = store.get('version', '2025');
  const pageKey = keyOf(op.id, page.id);

  markVisited(op.id, page.id);
  const recent = store.get('recent', []).filter((id) => id !== op.id);
  store.set('recent', [op.id, ...recent].slice(0, 6));

  const values = (p) => {
    if (p.values)
      return html`<dl class="values">${['al', 'steel', 'ti'].map((m) => html`<div><dt>${t(m)}</dt><dd>${p.values[m]}</dd></div>`)}</dl>`;
    if (p.typical) return html`<dl class="values single"><div><dt>${t('typical')}</dt><dd>${p.typical}</dd></div></dl>`;
    return '';
  };

  const shownViz = new Set();
  const shotImg = (name, alt, cls = 'shot') =>
    html`<button type="button" class="${cls}" data-zoom="img/mc2025/${name}.webp" aria-label="Enlarge screenshot: ${alt}"><img src="img/mc2025/${name}.webp" alt="${alt}" loading="lazy"></button>`;

  const V = version;
  const param = (p) => {
    const k = keyOf(op.id, page.id, p.id);
    const st = statusIn({ op: op.id, page: page.id, param: p.id }, V);
    const notesV = vnotes(st, V);
    const saved = !!bookmarks[k];
    let side = '';
    if (p.viz && hasViz(p.viz)) {
      if (!shownViz.has(p.viz)) { shownViz.add(p.viz); side = html`<div class="param-viz" data-viz="${p.viz}"></div>`; }
      else side = html`<a class="viz-ref" href="#/op/${op.id}/${page.id}/${firstWithViz(page, p.viz)}">See the visual “${vizTitles[p.viz]}” above</a>`;
    }
    const shot = p.shot ? html`<figure class="param-shot">${shotImg(p.shot, `${p.name} in the Mastercam 2025 dialog`)}<figcaption>In the Mastercam 2025 dialog${V !== '2025' ? ` (yours, ${V}, may differ)` : ''}</figcaption></figure>` : '';
    const nMist = p.mistakes?.length || 0;
    return html`<article class="param ${side && !String(side).includes('viz-ref') ? 'has-viz' : ''} ${st.missing || st.gone ? 'v-missing' : ''}" id="p-${p.id}" data-param="${p.id}">
      <div class="param-text">
        <div class="param-top">
          <div class="titles">
            <h3>${nm(p)} ${p.isNew ? html`<span class="pill new">${t('newIn')} ${p.isNew}</span>` : ''}</h3>
          </div>
          <div class="param-actions">
            <button class="icon-btn" type="button" data-note="${k}" aria-label="${t('note')}" title="${t('addNote')}" aria-expanded="${!!notes[k]}">${raw(ui.note)}</button>
            <button class="icon-btn" type="button" data-bookmark="${k}" aria-pressed="${saved}" aria-label="${saved ? t('bookmarked') : t('bookmark')}" title="${t('bookmark')}">${raw(saved ? ui.savedFill : ui.saved)}</button>
            <button class="icon-btn" type="button" data-copy="#/op/${op.id}/${page.id}/${p.id}" aria-label="${t('copyLink')}" title="${t('copyLink')}">${raw(ui.link)}</button>
          </div>
        </div>
        ${notesV}
        <p class="what">${p.what}</p>
        ${p.when ? html`<p class="when">${p.when}</p>` : ''}
        ${values(p)}
        ${nMist || p.gcode || p.tip || st.all.length
          ? html`<details class="more">
              <summary>${nMist ? html`<span class="warn-dot" aria-hidden="true"></span>${nMist} common mistake${nMist > 1 ? 's' : ''}` : 'More'}${p.gcode ? ' · G-code' : ''}${p.tip ? ' · Formula' : ''}${st.all.length ? ' · History' : ''}</summary>
              ${vhistory(st)}
              ${p.tip ? html`<p class="tip">${p.tip}</p>` : ''}
              ${nMist ? html`<ul class="mistakes" aria-label="${t('mistakes')}">${p.mistakes.map((m) => html`<li>${m}</li>`)}</ul>` : ''}
              ${p.gcode ? html`<p class="gcode-note">G-code: <code>${p.gcode}</code></p>` : ''}
            </details>`
          : ''}
        ${shot}
        <div class="note-box" ${notes[k] ? '' : raw('hidden')}>
          <textarea class="input" data-note-text="${k}" placeholder="Your own note — e.g. the value your shop uses on the DMU">${notes[k] || ''}</textarea>
        </div>
      </div>
      ${side}
    </article>`;
  };

  const isVerified = !!verified[pageKey];

  return {
    title: `${op.name} — ${page.name}`,
    keepFocus: !!pageId,
    html: html`
      ${lnav(op.id, isSel ? 'select' : isWin ? 'window' : 'pages')}
      ${isSel || isWin ? '' : html`<nav class="page-tabs" aria-label="Pages of the ${op.name} window">${op.pages.map((p) => { const ps = statusIn({ op: op.id, page: p.id }, V); return html`<a href="#/op/${op.id}/${p.id}${r.query.has('guide') ? '?guide=1' : ''}" class="${ps.missing ? 'v-missing' : ''}" ${p.id === page.id ? raw('aria-current="page"') : ''}>${String(nm(p)).replace(/ \(names? to check\)/, '')}${ps.missing ? html`<span class="v-tag">${ps.missing.v}+</span>` : ''}</a>`; })}</nav>`}
      ${isSel ? selectBody(op, guide) : isWin ? windowBody(op, dlg, win, live, y22, version) : html`<div class="page-body">
        <div class="page-intro ${page.shot && !win ? 'with-shot' : ''}">
          <div>
            <h2>${nm(page)} ${page.isNew ? html`<span class="pill new">${t('newIn')} ${page.isNew}</span>` : ''}</h2>
            ${vnotes(statusIn({ op: op.id, page: page.id }, V), V)}
            ${page.intro ? html`<p>${page.intro}</p>` : ''}
            ${op.checked && page.shot ? html`<p class="checked-note">${raw(ui.check)} Field names checked against Mastercam 2025</p>` : ''}
          </div>
          ${page.shot && !win ? html`<figure class="page-shot">${shotImg(page.shot, `${page.name} page in Mastercam 2025`)}<figcaption>This page in Mastercam 2025${V !== '2025' ? ` (yours, ${V}, may differ)` : ''} · tap to enlarge</figcaption></figure>` : ''}
        </div>
        ${win ? html`<section class="win-embed" aria-label="${page.name} in the Mastercam window">
          <div class="win-embed-head"><h3>${raw(ui.dialog)} ${dialogRow(op.id, page.id)[0]} in Mastercam 2025</h3>
            <span class="muted">Point at a field (tap on a phone) to read it.${V !== '2025' ? ` Yours (${V}) may differ.` : ''}</span>
            <a href="#/op/${op.id}/window${dialogQuery(op.id, page.id)}">All pages of the window ›</a></div>
          ${win.html}
        </section>` : ''}
        <div class="params">${page.params.map(param)}</div>
        <div class="verify-bar">
          ${isVerified
            ? html`<span class="pill ok">${raw(ui.check)} ${t('verified')}</span><button class="btn ghost" type="button" data-verify="${pageKey}">Undo</button>`
            : html`<span>Does this page match your Mastercam? Mark it so you know which pages you have checked yourself.</span><button class="btn ghost" type="button" data-verify="${pageKey}">${raw(ui.check)} ${t('markVerified')}</button>`}
        </div>
        ${pagerLinks(op, page)}
      </div>`}
      <dialog class="lightbox" aria-label="Screenshot"><form method="dialog" class="lightbox-bar"><span>Mastercam 2025 dialog · scroll to see all of it</span><button class="icon-btn lightbox-close">Close</button></form><div class="lightbox-scroll"><img alt=""></div></dialog>
    `,
    mount(root) {
      const cleanups = [];
      const vizStops = [];
      const io = new IntersectionObserver((entries) => {
        for (const e of entries) if (e.isIntersecting) { io.unobserve(e.target); vizStops.push(mountViz(e.target.dataset.viz, e.target)); }
      }, { rootMargin: '300px' });
      root.querySelectorAll('.param-viz').forEach((el) => io.observe(el));
      const simEl = root.querySelector('[data-select-sim]');
      if (simEl && guide.ents) import('../viz/mxselect.js').then((m) => { if (root.contains(simEl)) cleanups.push(m.mountMxSelect(simEl, guide, { opId: op.id })); });
      else if (simEl) import('../viz/select-sim.js').then(async (m) => { const { scenes } = await import('../data/select.js'); if (root.contains(simEl)) cleanups.push(m.mountSelect(simEl, guide, scenes[guide.scene], { opId: op.id, sceneId: guide.scene })); });
      cleanups.push(() => { io.disconnect(); vizStops.forEach((f) => f()); });
      if (win) cleanups.push(win.mount(root));
      const lightbox = root.querySelector('.lightbox');

      const onClick = (e) => {
        const z = e.target.closest('[data-zoom]');
        if (z) { lightbox.querySelector('img').srcset = z.dataset.zoom + ' 2x'; lightbox.querySelector('img').alt = z.getAttribute('aria-label'); lightbox.showModal(); }
        if (e.target === lightbox) lightbox.close();
        const b = e.target.closest('[data-bookmark]');
        if (b) {
          const k = b.dataset.bookmark;
          const bm = store.get('bookmarks', {});
          if (bm[k]) { delete bm[k]; toast(t('removedToast')); }
          else {
            const [o, pg, pa] = k.split('/');
            const opx = opById[o];
            const pgx = pg ? opx.pages.find((x) => x.id === pg) : null;
            const pax = pa ? pgx.params.find((x) => x.id === pa) : null;
            bm[k] = { href: `#/op/${k}`, title: pax ? pax.name : opx.name, sub: pax ? `${opx.name} › ${pgx.name}` : 'Operation', ts: Date.now() };
            toast(t('savedToast'));
          }
          store.set('bookmarks', bm);
          const on = !!bm[k];
          root.querySelectorAll(`[data-bookmark="${CSS.escape(k)}"]`).forEach((el) => {
            el.setAttribute('aria-pressed', on);
            el.innerHTML = el.classList.contains('btn') ? `${on ? ui.savedFill : ui.saved} ${esc(on ? t('bookmarked') : t('bookmark'))}` : on ? ui.savedFill : ui.saved;
          });
        }
        const n = e.target.closest('[data-note]');
        if (n) {
          const box = n.closest('.param').querySelector('.note-box');
          box.hidden = !box.hidden;
          n.setAttribute('aria-expanded', String(!box.hidden));
          if (!box.hidden) box.querySelector('textarea').focus();
        }
        const c = e.target.closest('[data-copy]');
        if (c) {
          const url = location.href.split('#')[0] + c.dataset.copy;
          const fallback = () => {
            const ta = document.createElement('textarea');
            ta.value = url; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;opacity:0;top:0';
            document.body.append(ta); ta.select();
            let ok = false; try { ok = document.execCommand('copy'); } catch { /* blocked */ }
            ta.remove();
            toast(ok ? t('linkCopied') : 'Copy this link: ' + url);
          };
          try { navigator.clipboard.writeText(url).then(() => toast(t('linkCopied')), fallback); } catch { fallback(); }
        }
        const vf = e.target.closest('[data-verify]');
        if (vf) {
          const all = store.get('verified', {});
          if (all[vf.dataset.verify]) delete all[vf.dataset.verify]; else all[vf.dataset.verify] = new Date().toISOString().slice(0, 10);
          store.set('verified', all);
          window.dispatchEvent(new HashChangeEvent('hashchange'));
        }
      };
      let noteTimer;
      const onInput = (e) => {
        const k = e.target.dataset.noteText;
        if (!k) return;
        clearTimeout(noteTimer);
        noteTimer = setTimeout(() => {
          const all = store.get('notes', {});
          const v = e.target.value.trim();
          if (v) all[k] = v; else delete all[k];
          store.set('notes', all);
        }, 300);
      };
      root.addEventListener('click', onClick);
      root.addEventListener('input', onInput);
      cleanups.push(() => {
        root.removeEventListener('click', onClick);
        root.removeEventListener('input', onInput);
      });
      // keep the current tab visible in the scrolling tab bar
      root.querySelector('.page-tabs [aria-current]')?.scrollIntoView({ block: 'nearest', inline: 'center' });
      return () => cleanups.forEach((f) => f());
    },
  };
}

function selectBody(op, g) {
  const first = op.pages[defaultPageIndex(op)];
  return html`<div class="page-body sel-page">
    <h1 class="visually-hidden">How to select the geometry for ${op.name}</h1>
    <p class="tip-line">Pick the geometry in the order the panel asks, check the arrow, press OK. A wrong pick tells you why; a right one shows the toolpath.</p>
    <div class="sel-grid">
      <div class="sel-sim" data-select-sim></div>
      <div class="sel-side">
        <div><h3>In Mastercam 2025</h3>
        <ol class="sel-real">${g.real.map((s) => html`<li>${s}</li>`)}</ol>
        ${g.shot ? html`<figure class="page-shot"><button type="button" class="shot" data-zoom="${g.shot}" aria-label="Enlarge screenshot"><img src="${g.shot}" alt="${g.dialog} in Mastercam 2025" loading="lazy"></button><figcaption>${g.dialog} in Mastercam 2025 · tap to enlarge</figcaption></figure>` : ''}
        </div><div><h3>Good to know</h3>
        <ul class="sel-tips">${g.tips.map((s) => html`<li>${s}</li>`)}</ul>
        <p><a class="btn ghost" href="#/op/${op.id}/${first.id}">Now set the ${nm(first)} page</a></p></div>
      </div>
    </div>
  </div>`;
}

function windowBody(op, d, win, live, y22, V) {
  const to = (y) => `#/op/${op.id}/window?win=${y}`;
  const other = y22 ? html`<p class="win-switch">This is Mastercam 2022${V !== '2022' && +V < 2022 ? html`, the closest we have to ${V}` : ''}. <a href="${to(2025)}">Show 2025</a></p>`
    : html`<p class="win-switch">${hasShots(op.id) ? 'The real Mastercam 2025 window, page by page.' : !hasLive(op.id) ? (+V <= 2022 ? 'This is the 2025 window. We have no 2022 capture of it.' : '') : live
      ? html`Rebuilt from Mastercam 2025, control by control. Prefer the originals? <a href="#/op/${op.id}/window?shot=1">Screenshots</a> or <a href="#/op/${op.id}/${op.pages[0].id}?guide=1">one page per tab</a>.`
      : html`<a href="#/op/${op.id}/window">Open the live window</a>, where the drop-downs work.`}${has22(op.id) ? html` <a href="${to(2022)}">Show Mastercam 2022</a>` : ''}</p>`;
  const touch = matchMedia('(pointer: coarse)').matches;
  return html`<div class="page-body win-page">
    <h1 class="visually-hidden">The ${d.name} window</h1>
    ${win.html}
    ${other}
  </div>`;
}

function pagerLinks(op, page) {
  const i = op.pages.indexOf(page);
  const prev = op.pages[i - 1], next = op.pages[i + 1];
  return html`<nav style="display:flex;justify-content:space-between;gap:12px;margin-top:24px" aria-label="Pages">
    ${prev ? html`<a class="btn ghost" href="#/op/${op.id}/${prev.id}">‹ ${nm(prev)}</a>` : raw('<span></span>')}
    ${next ? html`<a class="btn ghost" href="#/op/${op.id}/${next.id}">${nm(next)} ›</a>` : ''}
  </nav>`;
}

function firstWithViz(page, kind) {
  return page.params.find((p) => p.viz === kind)?.id || '';
}
