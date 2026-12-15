import { html, raw, store } from '../util.js';
import { t, nm } from '../i18n.js';
import { opIcons, ui } from '../icons.js';
import { operations as allOps, groups, opsIn } from '../data/index.js';
import { symptoms } from '../data/reference.js';
import { droHtml, droTicker } from './machine.js';
import { opProgress, totals, bestScore, ring } from './progress.js';
import { PRACTICE_TOTAL } from '../data/counts.js';

const firstSentence = (s) => (s.match(/^.*?[.!?](\s|$)/) || [s])[0].trim();

// one card style for every "go somewhere" link in the app
export const xCard = (href, icon, title, text, group = '') => html`<a class="x-card" href="${href}" ${group ? raw(`data-group="${group}"`) : ''}>
  <span class="x-ic">${raw(icon)}</span><span class="x-t"><b>${title}</b><span>${text}</span></span><span class="x-go" aria-hidden="true">${raw(ui.chev)}</span></a>`;

export function render() {
  const version = store.get('version', '2025');
  const operations = opsIn(version);
  const paramCount = new Set(operations.flatMap((o) => o.pages.flatMap((p) => p.params))).size;
  const recent = store.get('recent', []).map((id) => operations.find((o) => o.id === id)).filter(Boolean).slice(0, 4);
  const tot = totals();
  const path = ['facing', 'dynamic-mill', 'contour', 'pocket', 'drill'].map((id) => operations.find((o) => o.id === id));
  const pathWhy = { facing: 'Clean up the top', 'dynamic-mill': 'Rough out the bulk', contour: 'Finish the walls', pocket: 'Clear the pockets', drill: 'Drill the holes' };
  return {
    title: '',
    html: html`
      <section class="machine hero">
        <div class="machine-bar">
          <span class="lamp" aria-hidden="true"></span>
          <span>Mastercam ${version}</span><span>2D &amp; 3D Mill</span>
          <span class="machine-bar-r">${tot.seen ? `${tot.seen} of ${tot.total} pages explored` : 'Ready when you are'}</span>
        </div>
        <div class="machine-body">
          <div class="hero-text">
            <h1>Every Mastercam field, explained like you’re at the machine.</h1>
            <p class="lede">Open a toolpath, click through its Mastercam window, and see what each field does to the part. Values for aluminium, steel and titanium, and the mistakes that end with a scrapped part and a long chat with the shift lead.</p>
            <div class="actions">
              <a class="btn btn-cycle" href="#/op/contour"><span class="cycle-dot" aria-hidden="true"></span>Cycle start: Contour</a>
              <button class="btn ghost" type="button" data-search>${t('search')} <kbd>/</kbd></button>
            </div>
            <dl class="counters">
              <div><dt>Toolpaths in ${version}</dt><dd>${operations.length}</dd></div>
              <div><dt>Fields explained</dt><dd>${paramCount}</dd></div>
              <div><dt>Shop problems</dt><dd>${symptoms.length}</dd></div>
            </dl>
          </div>
          <div class="screen">
            <div class="hero-stage" id="hero-stage" aria-label="3D preview of a contour toolpath around a part">
              <div class="stage-legend"><span><i></i>feed</span><span><i class="rapid"></i>rapid</span></div>
              <div class="stage-hint">${matchMedia('(pointer: coarse)').matches ? 'Two fingers to rotate' : 'Drag to rotate'}</div>
            </div>
            ${droHtml('contour')}
          </div>
        </div>
      </section>

      <div class="x-grid doors-x">
        ${xCard('#/op/contour', ui.learn, 'Learn the toolpaths', `All ${operations.length}, page by page like the real dialog`, 'standard')}
        ${xCard('#/practice', ui.part, 'Practice parts', `${PRACTICE_TOTAL} real parts to program, from a bottle opener to a turbine disc`, 'dynamic')}
        ${xCard('#/tooling', ui.endmill, 'All things tools', 'Every tool type, field by field, with standards and cutting data', 'holes')}
        ${xCard('#/cad', ui.book, 'Design (CAD)', 'Every ribbon tab, and your first part drawn from nothing', 'surface')}
      </div>

      ${recent.length
        ? html`<h2 class="section-title">Continue</h2>
          <div class="strip">${recent.map((o) => html`<a href="#/op/${o.id}" data-group="${o.group}"><h3>${nm(o)}</h3><p>${o.summary}</p></a>`)}</div>`
        : ''}

      <section class="first-part" aria-labelledby="fp-title">
        <div class="fp-head">
          <h2 class="section-title" id="fp-title">Never programmed a part? Start here</h2>
          <p>Face, rough, finish, pocket, drill: the five toolpaths you’d run on a plate, in the order you’d run them.</p>
        </div>
        <ol class="fp-route">
          ${path.map((o, i) => {
            const pr = opProgress(o);
            return html`<li data-group="${o.group}" class="${pr.seen ? 'is-started' : ''} ${pr.f === 1 ? 'is-done' : ''}">
              <a href="#/op/${o.id}">
                <span class="fp-node" aria-hidden="true">${raw(opIcons[o.id] || '')}</span>
                <span class="fp-op">Op ${i + 1}</span>
                <strong>${nm(o)}</strong>
                <span class="fp-why">${pathWhy[o.id]}</span>
                <span class="fp-state">${pr.f === 1 ? 'All pages opened' : pr.seen ? `${pr.seen} of ${pr.total} pages` : 'Not started'}</span>
              </a>
            </li>`;
          })}
        </ol>
      </section>

      <h2 class="section-title">Every toolpath in Mastercam ${version}</h2>
      ${allOps.length > operations.length ? html`<p class="muted v-filter-note">${allOps.length - operations.length} toolpath${allOps.length - operations.length > 1 ? 's' : ''} hidden: not in ${version} (${allOps.filter((o) => !operations.includes(o)).map((o) => o.name).join(', ')}). Pick another version at the top to see them.</p>` : ''}
      <div class="op-groups">
        ${groups.filter((g) => operations.some((o) => o.group === g.id)).map(
          (g) => html`<section class="op-group" data-group="${g.id}">
            <h2><span class="group-chip" aria-hidden="true"></span>${nm(g)}</h2>
            <p>${g.blurb}</p>
            <div class="op-grid">
              ${operations.filter((o) => o.group === g.id).map((o) => {
                const pr = opProgress(o);
                const best = bestScore(o.id);
                return html`<a class="op-tile" href="#/op/${o.id}" data-group="${o.group}">
                  <span class="op-icon">${raw(ring(pr.f))}${raw(opIcons[o.id] || '')}</span>
                  <h3>${nm(o)}</h3>
                  <p>${firstSentence(o.summary)}</p>
                  ${pr.seen || best ? html`<span class="tile-meta">${pr.seen ? `${pr.seen}/${pr.total} pages` : ''}${best ? html`<span class="quiz-badge ${best.score === best.of ? 'perfect' : ''}">Quiz ${best.score}/${best.of}</span>` : ''}</span>` : ''}
                </a>`;
              })}
            </div>
          </section>`,
        )}
      </div>

      <h2 class="section-title">On the machine</h2>
      <div class="x-grid">
        ${xCard('#/fix', ui.fix, t('fix'), 'Chatter, marks, oversize walls, broken tools: find the field behind it.')}
        ${xCard('#/tools/feeds', ui.calc, t('feeds'), 'RPM, feed and chip thinning for dynamic stepovers, with the engagement drawn live.')}
        ${xCard('#/tools/gcode', ui.gcode, t('gcode'), 'Paste a Fanuc or Haas program, read it line by line.')}
        ${xCard('#/quiz', ui.check, 'Test yourself', 'Eight questions per toolpath. Your best score stays on this device.')}
        ${xCard('#/glossary', ui.book, t('glossary'), 'English and French shop terms side by side, with drawings you can play with.')}
        ${xCard('#/versions', ui.versions, 'Versions 2018–2026', 'What changed in each release, and what is different in yours.')}
      </div>
    `,
    mount(root) {
      const stage = root.querySelector('#hero-stage');
      let dispose = () => {};
      let cancelled = false;
      // the 3D hero starts once the page has painted and the browser is idle
      const idle = (f) => (window.requestIdleCallback ? requestIdleCallback(f, { timeout: 900 }) : setTimeout(f, 200));
      new Promise((res) => idle(res))
        .then(() => (cancelled ? Promise.reject(new Error('left')) : import('../viz/preview3d.js')))
        .then((m) => m.mountPreview(stage, 'contour', { onTick: droTicker(root, 'contour') }))
        .then((d) => { if (cancelled) d(); else dispose = d; })
        .catch((e) => { if (!cancelled) stage.innerHTML = '<p class="empty">3D preview needs WebGL.</p>'; });
      return () => { cancelled = true; dispose(); };
    },
  };
}
