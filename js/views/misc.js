import { mountViz } from '../viz/param-viz.js';
import { html, raw, store, toast } from '../util.js';
import { t, nm } from '../i18n.js';
import { ui } from '../icons.js';
import { glossary } from '../data/reference.js';
import { operations, whatsNew, roadmap, opById } from '../data/index.js';

export function render(r) {
  const top = r.parts[0];
  if (top === 'glossary') return glossaryView();
  if (top === 'saved') return saved();
  if (top === 'about') return about();
  if (top === 'more') return morePage();
  return { title: 'Not found', html: html`<h1 class="page-title">Nothing at this address</h1><p>The link may be old. <a href="#/">Back to all the toolpaths</a></p>` };
}

// Everything that is not a toolpath or a part, as one short list (the phone's More tab, and #/tools)
export function morePage() {
  const row = (href, icon, name, text) => html`<li><a href="${href}"><span class="ic">${raw(icon)}</span><span><b>${name}</b><small>${text}</small></span>${raw(ui.chev)}</a></li>`;
  const big = store.get('bigText', false);
  return {
    title: 'More',
    html: html`<header class="phead"><h1>More</h1></header>
      <div class="lists">
      <section><h2>At the machine</h2><ul class="rows">
        ${row('#/tools/feeds', ui.calc, 'Speeds & feeds', 'Every stage of a job, with the numbers to type and why')}
        ${row('#/tooling', ui.endmill, 'Cutting tools', 'Every tool type, field by field, holders, inserts, coatings')}
        ${row('#/fix', ui.fix, 'Fix a problem', 'From what you see to the field that causes it')}
        ${row('#/tools/gcode', ui.gcode, 'G-code explainer', 'Paste a program, read it line by line')}</ul></section>
      <section><h2>Learn</h2><ul class="rows">
        ${row('#/cad', ui.part, 'Design (CAD)', 'Every ribbon tab, and your first part drawn from nothing')}
        ${row('#/quiz', ui.check, 'Test yourself', 'Eight questions per toolpath')}
        ${row('#/glossary', ui.book, 'Glossary', 'Shop words in English and French')}
        ${row('#/dialogs', ui.dialog, 'Mastercam windows', 'Every window, every field')}
        ${row('#/versions', ui.versions, 'Versions 2018 to 2026', 'What changed in each one, and what yours has')}</ul></section>
      <section><h2>Yours</h2><ul class="rows">
        ${row('#/saved', ui.saved, 'Saved', 'Your bookmarks and notes')}
        <li><button type="button" data-text-size aria-pressed="${big}"><span class="ic txt">Aa</span><span><b>Larger text</b><small>Scale up everything on the page</small></span><i class="tgl" aria-hidden="true"></i></button></li>
        ${row('#/about', ui.learn, 'About CADteach', 'What it covers, what changed, how to get it on your phone')}</ul></section>
      </div>`,
  };
}

function glossaryView() {
  const sorted = [...glossary].sort((a, b) => a.en.localeCompare(b.en));
  const letters = [...new Set(sorted.map((g) => g.en[0].toUpperCase()))];
  let frFirst = store.get('glossFr', false);
  const card = (g) => html`<article class="gl-card${g.viz ? ' has-viz' : ''}" id="${g.en}" data-l="${g.en[0].toUpperCase()}">
    <header><h3 data-en>${frFirst ? g.fr : g.en}</h3><span class="gl-alt" data-alt>${frFirst ? g.en : g.fr}</span></header>
    <p>${g.def}</p>
    ${g.viz ? html`<button type="button" class="gl-show" data-viz="${g.viz}" aria-expanded="false"><span class="gl-play" aria-hidden="true"></span>Show it</button><div class="gl-viz" hidden></div>` : ''}
  </article>`;
  return {
    title: t('glossary'),
    html: html`<h1 class="page-title">${t('glossary')}</h1>
      <p class="lede">The words you hear round the machines, in English and in French, the way people at the machine actually use them. ${glossary.filter((g) => g.viz).length} of them come with a drawing you can play with.</p>
      <div class="gl-bar">
        <input class="input" type="search" placeholder="Find a word, in English or French…" aria-label="Find a word" data-q>
        <div class="seg" role="group" aria-label="Language first"><button type="button" data-lang="en" aria-pressed="${String(!frFirst)}">English first</button><button type="button" data-lang="fr" aria-pressed="${String(frFirst)}">Français d’abord</button></div>
      </div>
      <nav class="gl-az" aria-label="Jump to a letter">${letters.map((l) => html`<a href="#/glossary#gl-${l}" data-jump="${l}">${l}</a>`)}</nav>
      <div class="gl-grid" data-grid>${sorted.map(card)}</div>
      <p class="muted" data-none hidden>No word like that yet.</p>`,
    mount(root) {
      const stops = new Map();
      const grid = root.querySelector('[data-grid]');
      const close = (b) => { const box = b.nextElementSibling; stops.get(b)?.(); stops.delete(b); box.innerHTML = ''; box.hidden = true; b.setAttribute('aria-expanded', 'false'); b.lastChild.textContent = 'Show it'; b.closest('.gl-card').classList.remove('open'); };
      const onClick = (e) => {
        const b = e.target.closest('.gl-show');
        if (b) {
          if (stops.has(b)) { close(b); return; }
          const box = b.nextElementSibling; box.hidden = false;
          b.closest('.gl-card').classList.add('open');
          stops.set(b, mountViz(b.dataset.viz, box) || (() => {}));
          b.setAttribute('aria-expanded', 'true'); b.lastChild.textContent = 'Hide';
          return;
        }
        const j = e.target.closest('[data-jump]');
        if (j) { e.preventDefault(); grid.querySelector(`[data-l="${j.dataset.jump}"]:not([hidden])`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
        const lg = e.target.closest('[data-lang]');
        if (lg) {
          frFirst = lg.dataset.lang === 'fr'; store.set('glossFr', frFirst);
          root.querySelectorAll('[data-lang]').forEach((x) => x.setAttribute('aria-pressed', String(x === lg)));
          grid.querySelectorAll('.gl-card').forEach((c) => { const g = glossary.find((x) => x.en === c.id); c.querySelector('[data-en]').textContent = frFirst ? g.fr : g.en; c.querySelector('[data-alt]').textContent = frFirst ? g.en : g.fr; });
        }
      };
      root.addEventListener('click', onClick);
      root.querySelector('[data-q]').addEventListener('input', (e) => {
        const w = e.target.value.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
        let n = 0;
        grid.querySelectorAll('.gl-card').forEach((c) => { const ok = !w || c.textContent.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').includes(w); c.hidden = !ok; if (ok) n++; });
        root.querySelector('[data-none]').hidden = n > 0;
      });
      return () => { root.removeEventListener('click', onClick); stops.forEach((f) => f()); };
    },
  };
}

function saved() {
  const bm = store.get('bookmarks', {});
  const notes = store.get('notes', {});
  const items = Object.entries(bm).sort((a, b) => b[1].ts - a[1].ts);
  const noteOnly = Object.keys(notes).filter((k) => !bm[k]);
  const label = (k) => {
    const [o, pg, pa] = k.split('/');
    const op = opById[o];
    const page = op?.pages.find((x) => x.id === pg);
    const p = page?.params.find((x) => x.id === pa);
    return { title: p ? nm(p) : op ? nm(op) : k, sub: p ? `${nm(op)} › ${nm(page)}` : '' };
  };
  return {
    title: t('saved'),
    html: html`<h1 class="page-title">${t('saved')}</h1>
      <p class="lede">Your bookmarks and notes. They live on this device: export them to take them to another one.</p>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:14px">
        <button class="btn ghost" type="button" data-export>Export (.json)</button>
        <label class="btn ghost" style="cursor:pointer">Import<input type="file" accept="application/json" data-import hidden></label>
      </div>
      ${!items.length && !noteOnly.length ? html`<p class="empty">Nothing here yet. Hit the bookmark on any field you want to come back to.</p>` : ''}
      <ul class="saved-list">
        ${items.map(([k, v]) => {
          const l = label(k);
          return html`<li><div><a href="${v.href}"><strong>${l.title}</strong></a><div class="muted" style="font-size:var(--t-sm)">${l.sub}</div>${notes[k] ? html`<div class="note">${notes[k]}</div>` : ''}</div><button class="icon-btn" type="button" data-remove="${k}">Remove</button></li>`;
        })}
        ${noteOnly.map((k) => {
          const l = label(k);
          return html`<li><div><a href="#/op/${k}"><strong>${l.title}</strong></a><div class="muted" style="font-size:var(--t-sm)">${l.sub} — note</div><div class="note">${notes[k]}</div></div></li>`;
        })}
      </ul>`,
    mount(root) {
      root.addEventListener('click', (e) => {
        const rm = e.target.closest('[data-remove]');
        if (rm) {
          const all = store.get('bookmarks', {});
          delete all[rm.dataset.remove];
          store.set('bookmarks', all);
          rm.closest('li').remove();
          toast(t('removedToast'));
        }
        if (e.target.closest('[data-export]')) {
          const data = { app: 'CADteach', exported: new Date().toISOString(), bookmarks: store.get('bookmarks', {}), notes: store.get('notes', {}), verified: store.get('verified', {}) };
          const a = document.createElement('a');
          a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
          a.download = `cadteach-saved-${new Date().toISOString().slice(0, 10)}.json`;
          a.click();
          setTimeout(() => URL.revokeObjectURL(a.href), 1000);
        }
      });
      root.querySelector('[data-import]').addEventListener('change', async (e) => {
        const f = e.target.files[0];
        if (!f) return;
        try {
          const d = JSON.parse(await f.text());
          if (d.app !== 'CADteach') throw new Error();
          store.set('bookmarks', { ...store.get('bookmarks', {}), ...d.bookmarks });
          store.set('notes', { ...store.get('notes', {}), ...d.notes });
          store.set('verified', { ...store.get('verified', {}), ...d.verified });
          toast('Imported');
          window.dispatchEvent(new HashChangeEvent('hashchange'));
        } catch {
          toast('That file is not a CADteach export.');
        }
      });
    },
  };
}

function about() {
  const verified = store.get('verified', {});
  const pages = operations.flatMap((o) => o.pages.map((p) => ({ o, p })));
  const done = pages.filter(({ o, p }) => verified[`${o.id}/${p.id}`]).length;
  const wn = whatsNew['2025'];
  return {
    title: t('about'),
    html: html`<h1 class="page-title">${t('about')}</h1>
      <p class="lede">CADteach explains Mastercam parameter by parameter. It covers the ${operations.length} toolpaths of the Mastercam Mill 2D and 3D galleries, written for 2025, with the differences in 2018–2026 marked when you pick another version.</p>

      <h2 class="section-title">What’s new in Mastercam 2025 (2D mill)</h2>
      <ul class="timeline">
        ${wn.items.map((i) => html`<li><span class="v">2025</span><span>${i.text} ${i.op ? html`<a href="#/op/${i.op}/${i.page}">Open</a>` : ''}</span></li>`)}
      </ul>
      <p class="muted" style="font-size:var(--t-sm);margin-top:8px">Source: <a href="${wn.source}" target="_blank" rel="noopener">Mastercam 2025 milling enhancements</a>.</p>

      <h2 class="section-title">Checked pages</h2>
      <p>All toolpaths were checked by the author. Separately, <b>you</b> have marked ${done} of ${pages.length} pages as checked on your own machine with the button at the bottom of each page.</p>
      <p class="muted" style="font-size:var(--t-sm);max-width:70ch">Every window under Mastercam windows was captured from Mastercam 2025 (Mill Default MM template) and its field names read off the capture; the 2D Mill toolpaths are rebuilt live from those captures. The Multiaxis windows are the captures themselves. Process Hole and Coons have guide pages only. Explanations are our own words, not copied from the Mastercam help. Field names and defaults can differ slightly between versions — when a page matches your install, mark it as checked. Typical values are starting points for carbide in a rigid setup; the tool maker’s data always wins.</p>

      <h2 class="section-title">Use it without internet</h2>
      <p>Everything you open is kept on this device and opens again offline. To have it all, pictures, parts and drawings included, get the full copy (about <span data-off-size>50</span> MB).</p>
      <p><button class="btn ghost" type="button" data-offline>Keep everything on this device</button> <span class="muted" data-off-say role="status"></span></p>

      <h2 class="section-title">Next</h2>
      <ul>${roadmap.map((x) => html`<li>${x}</li>`)}</ul>

      <p class="muted" style="font-size:var(--t-sm);margin-top:28px">Mastercam is a trademark of CNC Software, LLC. CADteach is an independent learning resource and is not affiliated with or endorsed by CNC Software.</p>`,
    mount(root) {
      const say = root.querySelector('[data-off-say]'), btn = root.querySelector('[data-offline]');
      const sw = navigator.serviceWorker;
      if (!sw?.controller) { btn.disabled = true; say.textContent = 'Available once the site is installed or reloaded over https.'; return () => {}; }
      const on = (e) => {
        if (e.data?.type === 'size') root.querySelector('[data-off-size]').textContent = Math.max(1, Math.round(e.data.bytes / 1e6));
        if (e.data?.type === 'progress') { say.textContent = e.data.done < e.data.total ? `${e.data.done} of ${e.data.total} files` : e.data.failed ? `Done, but ${e.data.failed} files did not arrive. Try again.` : 'All here. You can go offline.'; btn.disabled = e.data.done < e.data.total; }
      };
      sw.addEventListener('message', on);
      sw.controller.postMessage({ type: 'size' });
      btn.addEventListener('click', () => { btn.disabled = true; sw.controller.postMessage({ type: 'all' }); });
      return () => sw.removeEventListener('message', on);
    },
  };
}
