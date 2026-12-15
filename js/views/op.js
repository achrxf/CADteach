import { html, raw, store, toast, esc } from '../util.js';
import { t, nm } from '../i18n.js';
import { ui } from '../icons.js';
import { opById, groups, defaultPageIndex } from '../data/index.js';
import { mountViz, hasViz, vizTitles } from '../viz/param-viz.js';
import { droHtml, droTicker } from './machine.js';
import { backplotVariants } from '../data/backplots.js';
import { markVisited, opProgress, bestScore } from './progress.js';
import { statusIn, opDiff, BASE_VERSION } from '../data/versions.js';
import { vnotes, vhistory } from './vnotes.js';
import { selectGuides } from '../data/select.js';
import { dialogFor, dialogQuery, dialogRow, dialogWidget, pageSlug } from './dialogs.js';
import { liveWindow, hasLive } from './livewin.js';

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
  const win = live ? liveWindow(op, allParams, deep) : isWin ? dialogWidget(dlg, { p: r.query.get('p'), v: r.query.get('v'), f: r.query.get('f'), base: `#/op/${op.id}/window`, params: allParams })
    : !isSel && dlg && dialogRow(op.id, page.id) ? dialogWidget(dlg, {
      p: pageSlug(dialogRow(op.id, page.id)[0]), v: r.query.get('v'), f: r.query.get('f'), tree: false, base: `#/op/${op.id}/${page.id}`,
      params: allParams,
    }) : null;
  const group = groups.find((g) => g.id === op.group);
  const bookmarks = store.get('bookmarks', {});
  const notes = store.get('notes', {});
  const verified = store.get('verified', {});
  const version = store.get('version', '2025');
  const opSt = statusIn({ op: op.id }, version), opMissing = opSt.missing || opSt.gone ? opSt : null;
  const opKey = keyOf(op.id);
  const pageKey = keyOf(op.id, page.id);

  markVisited(op.id, page.id);
  const visited = store.get('visited', {});
  const prog = opProgress(op);
  const best = bestScore(op.id);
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
    html`<button type="button" class="${cls}" data-zoom="img/mc2025/${name}.png" aria-label="Enlarge screenshot: ${alt}"><img src="img/mc2025/${name}.png" alt="${alt}" loading="lazy"></button>`;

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
      <div class="crumbs"><a href="#/">Mastercam ${version}</a> › ${(group?.product || 'mill-2d') === 'mill-3d' ? '3D Mill' : '2D Mill'} › ${nm(group)}</div>
      <div class="op-head">
        <header class="machine op-machine" data-group="${op.group}">
          <div class="machine-bar">
            <span class="lamp" aria-hidden="true"></span><span>${nm(group)}</span>
            <span class="machine-bar-r" title="Where to find it in Mastercam">${op.path}</span>
          </div>
          <div class="machine-body">
            <div class="op-head-text">
              <h1>${nm(op)}</h1>
              <p class="summary">${op.summary}</p>
              ${opMissing ? html`<p class="vnote vnote-missing op-missing"><b>Not in Mastercam ${version}.</b> ${opMissing.missing ? html`${op.name} arrived in ${opMissing.missing.v}. ${opMissing.missing.before || ''}` : html`Removed in ${opMissing.gone.v}.`} The page stays here so you know what it is.</p>` : ''}
              <div class="head-actions">
                ${guide ? html`<a class="btn btn-select" href="#/op/${op.id}/select">▶ How to select</a>` : ''}
                ${dlg ? html`<a class="btn ghost btn-dialog" href="#/op/${op.id}/window${isSel || isWin ? '' : dialogQuery(op.id, page.id)}">${raw(ui.dialog)} Mastercam window</a>` : ''}
                <a class="btn btn-cycle" href="#/quiz/${op.id}"><span class="cycle-dot" aria-hidden="true"></span>Test yourself${best ? html` <span class="quiz-badge ${best.score === best.of ? 'perfect' : ''}">best ${best.score}/${best.of}</span>` : ''}</a>
                <button class="btn ghost" type="button" data-bookmark="${opKey}" aria-pressed="${!!bookmarks[opKey]}">${raw(bookmarks[opKey] ? ui.savedFill : ui.saved)} ${bookmarks[opKey] ? t('bookmarked') : t('bookmark')}</button>
              </div>
              <div class="page-meter" title="Pages of this toolpath you have opened">
                <span class="meter" aria-hidden="true">${op.pages.map((p) => html`<i class="${visited[op.id + '/' + p.id] ? 'on' : ''} ${p.id === page.id ? 'cur' : ''}"></i>`)}</span>
                <span>${prog.seen} of ${prog.total} pages opened</span>
              </div>
            </div>
            <div class="screen">
              ${backplotVariants[op.id] ? html`<div class="bp-vars" role="group" aria-label="Backplot to show">${backplotVariants[op.id].map(([l, k], i) => html`<button type="button" data-bpv="${k}" aria-pressed="${i === 0}">${l}</button>`)}</div>` : ''}
              <div class="op-stage" id="op-stage" aria-label="3D preview of the ${op.name} toolpath">
                <div class="stage-legend"><span><i></i>feed</span><span><i class="rapid"></i>rapid</span></div>
                <div class="stage-hint">${matchMedia('(pointer: coarse)').matches ? 'Two fingers to rotate' : 'Wheel-drag to rotate · wheel to zoom'}</div>
              </div>
              ${droHtml(op.preview)}
            </div>
          </div>
        </header>
        <div class="op-brief">
          <div class="use-avoid">
            <div class="use"><h3>${t('useFor')}</h3><ul>${op.useFor.map((u) => html`<li>${u}</li>`)}</ul></div>
            <div class="avoid"><h3>${t('avoid')}</h3><ul>${op.avoid.map((u) => html`<li>${u}</li>`)}</ul></div>
          </div>
          <p class="chain-note"><strong>${t('chaining')}:</strong> ${op.chaining} ${guide ? html`<a href="#/op/${op.id}/select">Try it: how to select</a>` : ''}</p>
          ${versionBox(op, V)}
        </div>
      </div>

      <nav class="page-tabs" aria-label="Parameter pages">
        <span class="tabs-op">${nm(op)}</span>
        ${guide ? html`<a href="#/op/${op.id}/select" class="tab-select" ${isSel ? raw('aria-current="page"') : ''}>▶ How to select</a>` : ''}
        ${dlg ? html`<a href="#/op/${op.id}/window" class="tab-window" ${isWin ? raw('aria-current="page"') : ''}>${raw(ui.dialog)} Mastercam window</a>` : ''}
        ${liveOp && isWin ? '' : op.pages.map((p) => { const ps = statusIn({ op: op.id, page: p.id }, V); return html`<a href="#/op/${op.id}/${p.id}${r.query.has('guide') ? '?guide=1' : ''}" class="${ps.missing ? 'v-missing' : ''}" ${p.id === page.id ? raw('aria-current="page"') : ''} ${ps.missing ? raw(`title="Not in Mastercam ${V}: added in ${ps.missing.v}"`) : ''}>${String(nm(p)).replace(/ \(names? to check\)/, '')}${ps.missing ? html`<span class="v-tag">${ps.missing.v}+</span>` : p.isNew ? ' ●' : ''}</a>`; })}
      </nav>

      ${isSel ? selectBody(op, guide) : isWin ? windowBody(op, dlg, win, live) : html`<div class="page-body">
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
      // opening How to select: bring the drawing into view instead of leaving it under the header
      if (simEl) setTimeout(() => { const t = root.querySelector('.sel-page'); if (t && t.getBoundingClientRect().top > innerHeight * 0.5) t.scrollIntoView({ block: 'start' }); }, 60);
      if (simEl) import('../viz/select-sim.js').then(async (m) => { const { scenes } = await import('../data/select.js'); if (root.contains(simEl)) cleanups.push(m.mountSelect(simEl, guide, scenes[guide.scene], { opId: op.id, sceneId: guide.scene })); });
      cleanups.push(() => { io.disconnect(); vizStops.forEach((f) => f()); });
      if (win) cleanups.push(win.mount(root));
      const lightbox = root.querySelector('.lightbox');

      // 3D preview (lazy)
      const stage = root.querySelector('#op-stage');
      let dispose3d = () => {};
      let cancelled = false, gen = 0;
      const mount3d = (kind) => {
        const my = ++gen;
        dispose3d(); dispose3d = () => {};
        import('../viz/preview3d.js')
          .then((m) => m.mountPreview(stage, kind, { onTick: droTicker(root, kind) }))
          .then((d) => { if (cancelled || my !== gen) d(); else dispose3d = d; })
          .catch(() => { stage.innerHTML = '<p class="empty">3D preview needs WebGL.</p>'; });
      };
      // the first backplot starts once it is (nearly) on screen and the page has painted: the window and
      // the text come first
      if (stage) {
        const idle = (f) => (window.requestIdleCallback ? requestIdleCallback(f, { timeout: 700 }) : setTimeout(f, 150));
        const io3 = new IntersectionObserver(([e]) => { if (e.isIntersecting) { io3.disconnect(); idle(() => { if (!cancelled && !gen) mount3d(op.preview); }); } }, { rootMargin: '200px' });
        io3.observe(stage);
        cleanups.push(() => io3.disconnect());
      }
      // switch the backplot to another option of this toolpath (Zigzag, Chip break, Ramp…)
      const onVar = (e) => {
        const b = e.target.closest('[data-bpv]');
        if (!b || b.getAttribute('aria-pressed') === 'true') return;
        root.querySelectorAll('[data-bpv]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
        const dro = root.querySelector('[data-dro]');
        const wrap = document.createElement('div'); wrap.innerHTML = String(droHtml(b.dataset.bpv));
        dro.replaceWith(wrap.firstElementChild);
        mount3d(b.dataset.bpv);
      };
      root.querySelector('.bp-vars')?.addEventListener('click', onVar);
      cleanups.push(() => { cancelled = true; dispose3d(); });

      const onClick = (e) => {
        const z = e.target.closest('[data-zoom]');
        if (z) { lightbox.querySelector('img').src = z.dataset.zoom; lightbox.querySelector('img').alt = z.getAttribute('aria-label'); lightbox.showModal(); }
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
    <div class="page-intro"><div>
      <h2>How to select the geometry</h2>
      <p>Do it here first, like in Mastercam: click the geometry in the graphics window in the order the panel asks, check the arrow, press OK. A wrong pick tells you why. After OK you see the toolpath that a correct pick gives, in 2D or 3D.</p>
    </div></div>
    <div class="sel-grid">
      <div class="sel-sim" data-select-sim></div>
      <div class="sel-side">
        <h3>In Mastercam 2025</h3>
        <ol class="sel-real">${g.real.map((s) => html`<li>${s}</li>`)}</ol>
        ${g.shot ? html`<figure class="page-shot"><button type="button" class="shot" data-zoom="${g.shot}" aria-label="Enlarge screenshot"><img src="${g.shot}" alt="${g.dialog} in Mastercam 2025" loading="lazy"></button><figcaption>${g.dialog} in Mastercam 2025 · tap to enlarge</figcaption></figure>` : ''}
        <h3>Good to know</h3>
        <ul class="sel-tips">${g.tips.map((s) => html`<li>${s}</li>`)}</ul>
        <p><a class="btn ghost" href="#/op/${op.id}/${first.id}">Next: ${nm(first)} ›</a></p>
      </div>
    </div>
  </div>`;
}

function windowBody(op, d, win, live) {
  const other = hasLive(op.id) ? html`<p class="win-switch">${live
    ? html`Rebuilt live from the Mastercam 2025 captures. <a href="#/op/${op.id}/window?shot=1">Show the screenshots instead</a> · <a href="#/op/${op.id}/${op.pages[0].id}?guide=1">Old layout, one page per tab</a>`
    : html`<a href="#/op/${op.id}/window">Open the live window</a> (rebuilt, drop-downs work)`}</p>` : '';
  return html`<div class="page-body win-page">
    <div class="page-intro"><div>
      <h2>The ${d.name} window</h2>
      <p>${live ? `Everything about this toolpath, in the window you know: the Mastercam 2025 window rebuilt control by control, every page of the tree. Open the drop-downs and tick the boxes: the fields switch on and off${SWITCHER[op.id] ? `, and changing ${SWITCHER[op.id]} changes the page,` : ''} like in Mastercam. Point at a setting (tap on a phone or tablet) and its card gives it all: what it does, when to change it, starting values, what to do at the machine, the mistakes people make, the drawing, and what changes in other Mastercam versions.`
        : "The real Mastercam 2025 window, every page in Mastercam's order. Point at a field (tap on a phone) and it tells you what it does, what to do at the machine and the usual mistake. Pages whose content changes with a dropdown have a switch above the picture."}</p>
      ${other}
    </div></div>
    ${win.html}
  </div>`;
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
