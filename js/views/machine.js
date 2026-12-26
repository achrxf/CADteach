// The "control screen" around a 3D preview: a DRO readout (X Y Z, feed, spindle) and the
// current program block, fed by the preview's onTick callback.
import { html } from '../util.js';
import { backplot, STOCK_NOTE } from '../data/backplots.js';

const MX_NOTE = 'G54 on the part, Z0 its top · TCP on (G43.4): X Y Z are the tool tip';

// Tool, speeds and feeds for each backplot come from js/data/backplots.js (the 3D reads the same table).
const nom = (kind) => { const b = backplot(kind); return { f: b.f, s: b.s, t: `T${b.t}  ${b.tool}`, note: b.note }; };

const pad = (v) => {
  const n = Math.abs(v) < 0.0005 ? 0 : v;
  return ((n < 0 ? '-' : '') + Math.abs(n).toFixed(3)).padStart(8, ' ');
};

export function droHtml(kind) {
  const n = nom(kind);
  return html`<div class="dro" data-dro aria-hidden="true">
    <div class="dro-axes">
      <span><b>X</b><output data-ax="x"> 0.000</output></span>
      <span><b>Y</b><output data-ax="y"> 0.000</output></span>
      <span><b>Z</b><output data-ax="z"> 0.000</output></span>
      ${kind.startsWith('mx-') ? html`<span><b>A</b><output data-ax="a"> 0.000</output></span><span><b>C</b><output data-ax="c"> 0.000</output></span>` : ''}
    </div>
    <div class="dro-mode">
      <span class="dro-f"><b>F</b><output data-f>${n.f}</output></span>
      <span><b>S</b><output>${n.s}</output></span>
      <span class="dro-tool">${n.t}</span>
    </div>
    <div class="dro-block"><span class="dro-lamp"></span><code data-block>N10 G00 G90 G54</code></div>
    <div class="dro-note"><span>${n.note}</span><small>${kind.startsWith('mx-') ? MX_NOTE : STOCK_NOTE}</small></div>
    <div class="dro-run">
      <div class="dro-prog" title="Drag to scrub through the cycle"><i data-prog></i></div>
      <span class="dro-stat" title="Estimated at the programmed feed, rapids at 15 m/min"><b>Cycle</b><output data-time>0:00</output></span>
      <span class="dro-stat"><b>${kind.startsWith('mx-') ? 'Tilt' : 'Removed'}</b><output data-vol>0.0</output><small>${kind.startsWith('mx-') ? '°' : 'cm³'}</small></span>
      <span class="dro-stat dro-load"><b>Load</b><span class="dro-meter"><i data-load></i></span></span>
    </div>
  </div>`;
}

// Returns the onTick callback for mountPreview.
export function droTicker(root, kind) {
  const n = nom(kind);
  const box = root.querySelector('[data-dro]');
  if (!box) return null;
  const ax = { x: box.querySelector('[data-ax="x"]'), y: box.querySelector('[data-ax="y"]'), z: box.querySelector('[data-ax="z"]') };
  const aEl = box.querySelector('[data-ax="a"]'), cEl = box.querySelector('[data-ax="c"]');
  const fEl = box.querySelector('[data-f]');
  const bEl = box.querySelector('[data-block]');
  let lastBlock = -1, lastRapid = null;
  const pEl = box.querySelector('[data-prog]'), tEl = box.querySelector('[data-time]'), vEl = box.querySelector('[data-vol]'), lEl = box.querySelector('[data-load]');
  const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  return (t) => {
    if (t.prog != null) {
      pEl.style.transform = `scaleX(${t.prog.toFixed(4)})`;
      tEl.textContent = `${mmss(t.time)} / ${mmss(t.total)}`;
      vEl.textContent = (t.tilt ?? t.vol).toFixed(1);
      lEl.style.transform = `scaleX(${Math.max(0.02, t.load || 0).toFixed(3)})`;
    }
    ax.x.textContent = pad(t.x);
    ax.y.textContent = pad(t.y);
    ax.z.textContent = pad(t.z);
    if (t.a != null) { aEl.textContent = pad(t.a); cEl.textContent = pad(t.c); }
    if (t.rapid !== lastRapid) {
      lastRapid = t.rapid;
      box.classList.toggle('is-rapid', t.rapid);
      fEl.textContent = t.rapid ? 'RAPID' : String(n.f);
    }
    if (t.block !== lastBlock) {
      lastBlock = t.block;
      const [x, y, z] = t.to.map((v) => (Math.abs(v) < 0.0005 ? 0 : v).toFixed(3).replace(/\.?0+$/, '') || '0');
      const rot = t.toA == null ? '' : ` A${t.toA.toFixed(2).replace(/\.?0+$/, '')} C${t.toC.toFixed(2).replace(/\.?0+$/, '')}`.replace(/-0(?= |$)/g, '0');
      const nn = 'N' + (t.block + 1) * 10;
      bEl.textContent = t.still ? 'N10 G00 G90 G54  (tool animation off: reduced motion)'
        : t.rapid ? `${nn} G00 X${x} Y${y} Z${z}${rot}` : `${nn} G01 X${x} Y${y} Z${z}${rot} F${n.f}`;
    }
  };
}
