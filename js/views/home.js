// Home: one picture, one machining sequence you drive with the scroll wheel, then the doors into the app.
// Loads only the light index (lite.js) and images: no 3D, no guide data.
import { html, raw, store } from '../util.js';
import { nm } from '../i18n.js';
import { ui } from '../icons.js';
import { opsIn, COUNTS, problems } from '../data/lite.js';

// one card style for every "go somewhere" link in the app
export const xCard = (href, icon, title, text) => html`<a class="x-card" href="${href}">
  <span class="x-ic">${raw(icon)}</span><span class="x-t"><b>${title}</b><span>${text}</span></span><span class="x-go" aria-hidden="true">${raw(ui.chev)}</span></a>`;

const FRAMES = 60, LAST = 55; // frame LAST = the finished part; the rest only turns it
const frame = (i) => `img/home/seq/f${String(i).padStart(2, '0')}.webp`;
// where each operation ends on the timeline (0..1), same shares as scripts/render/hero_geo.py
const STEPS = [
  { to: 0.13, op: 'facing', name: 'Facing', text: 'Clean up the top. This flat is your Z0 for everything that follows.' },
  { to: 0.40, op: 'dynamic-mill', name: 'Dynamic Mill', text: 'Rough the outside. Light stepover, full flute, steady load.' },
  { to: 0.73, op: 'pocket', name: 'Pocket', text: 'Clear the inside in two levels and leave the island standing.' },
  { to: 0.82, op: 'helix-bore', name: 'Helix Bore', text: 'Open the bore from solid. The end mill spirals down, no drill needed.' },
  { to: 0.90, op: 'drill', name: 'Drill', text: 'Two holes, straight through. The cycle decides how the chips get out.' },
  { to: 1.0, op: 'contour', name: 'Contour', text: 'Finish the walls in one pass, all the way down.' },
];

export function render() {
  const version = store.get('version', '2025');
  const ops = opsIn(version);
  const recent = store.get('recent', []).map((id) => ops.find((o) => o.id === id)).filter(Boolean).slice(0, 4);
  const pick = ['chatter', 'step', 'gouge', 'undersize', 'break'].map((w) => problems.find((p) => (p.id + ' ' + p.name).toLowerCase().includes(w))).filter(Boolean);
  const list = [...new Set([...pick, ...problems])].slice(0, 5);
  return {
    title: '',
    html: html`
      <section class="hh">
        <h1>Know what every field does.</h1>
        <p>Mastercam’s toolpaths, explained in their own windows by someone who runs them.</p>
        <div class="hh-act"><a class="btn big" href="#/toolpaths">Browse toolpaths</a><button class="btn big ghost" type="button" data-search>Search</button></div>
        ${recent.length ? html`<p class="hh-recent">Continue with ${recent.map((o, i) => html`${i ? ', ' : ''}<a href="#/op/${o.id}">${nm(o)}</a>`)}</p>` : ''}
        <img class="hh-pic" src="img/home/hero.webp" srcset="img/home/hero-900.webp 900w, img/home/hero.webp 1800w" sizes="(max-width: 833px) 130vw, 1200px" width="1800" height="1000" alt="An end mill clearing the pocket of an aluminium part, its path drawn in blue" fetchpriority="high">
      </section>

      <section class="seq" aria-label="One part, six toolpaths">
        <div class="seq-pin">
          <div class="seq-head"><h2>One part. Six toolpaths.</h2></div>
          <canvas class="seq-cv" width="1040" height="650" role="img" aria-label="A block of aluminium being machined into a finished part"></canvas>
          <ol class="seq-steps">${STEPS.map((s, i) => html`<li data-i="${i}" class="${i ? '' : 'on'}"><a href="#/op/${s.op}"><b>${s.name}</b><span>${s.text}</span></a></li>`)}</ol>
          <div class="seq-prog" aria-hidden="true"><i></i></div>
        </div>
      </section>

      <section class="bento">
        <h2>Everything on the way from the model to the machine.</h2>
        <div class="bento-grid">
          <a class="bt bt-w2 bt-win" href="#/op/pocket/window">
            <div><h3>The window you already know.</h3><p>${COUNTS.fields} settings, explained where they sit. Open the drop-downs, tick the boxes, point at anything.</p></div>
            <img src="img/home/window.webp" alt="The Pocket window of Mastercam 2025, rebuilt in the browser" width="1400" height="900" loading="lazy">
          </a>
          <a class="bt bt-sel" href="#/op/contour/select">
            <div><h3>Pick it right the first time.</h3><p>Practise the selection, chain by chain. A wrong pick tells you why.</p></div>
            <img src="img/home/select.webp" alt="A chain being picked on a part" width="800" height="700" loading="lazy">
          </a>
          <a class="bt bt-feeds" href="#/tools/feeds/ti/10/4/8/24.5/88/0.04/hem/endmill/12000">
            <div><h3>Speeds and feeds, with reasons.</h3><p>Material, tool, machine. You get every stage of the job and why each number is what it is.</p></div>
            <dl><div><dt>Ø10, 4 flutes, TA6V, dynamic roughing</dt></div><div class="n"><dt>Spindle</dt><dd data-n="n">2,801</dd><dt>rpm</dt></div><div class="n"><dt>Feed</dt><dd data-n="F">826</dd><dt>mm/min</dt></div></dl>
          </a>
          <a class="bt bt-w2 bt-parts" href="#/practice">
            <div><h3>${COUNTS.parts} parts to program.</h3><p>From a bottle opener to a turbine disc. Take the STEP, program it, then look at our plan.</p></div>
            <div class="bt-row">${['part13', 'part24', 'part137', 'part36'].map((id) => html`<img src="img/parts/${id}.webp" alt="" width="640" height="480" loading="lazy">`)}</div>
          </a>
          <div class="bt bt-w2 bt-fix">
            <div><h3>Something wrong at the machine?</h3><p>Start from what you see. Every cause leads to the field that fixes it.</p></div>
            <ul>${list.map((p) => html`<li><a href="#/fix/${p.id}">${p.name}${raw(ui.chev)}</a></li>`)}<li><a href="#/fix">All ${COUNTS.problems} problems${raw(ui.chev)}</a></li></ul>
          </div>
          <a class="bt bt-tool" href="#/tooling">
            <div><h3>Know your tools.</h3><p>Every tool type, field by field, with holders, inserts and coatings.</p></div>
            <img src="img/home/tools.webp" alt="Four cutting tools: end mill, ball mill, drill and face mill" width="800" height="700" loading="lazy">
          </a>
        </div>
      </section>`,
    mount(root) {
      const seq = root.querySelector('.seq'), cv = root.querySelector('.seq-cv'), ctx = cv.getContext('2d');
      const steps = [...root.querySelectorAll('.seq-steps li')], bar = root.querySelector('.seq-prog i');
      const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
      // frames arrive as files (blobs), are decoded off the main thread, and only the ones near the scroll stay decoded
      const blobs = new Array(FRAMES), bmps = new Map(), busy = new Set(), KEEP = 20;
      let want = 0, shown = -1, tick = 0, live = true, phase = 0;
      const fade = ctx.createLinearGradient(0, 0, 0, 130); fade.addColorStop(0, '#000'); fade.addColorStop(1, 'transparent');
      const draw = () => {
        tick = 0;
        if (!live || !bmps.size) return;
        const k = [...bmps.keys()].reduce((m, i) => (Math.abs(i - want) < Math.abs(m - want) ? i : m));
        if (k === shown) return;
        shown = k;
        ctx.clearRect(0, 0, cv.width, cv.height);
        ctx.drawImage(bmps.get(k), 0, 0, cv.width, cv.height);
        ctx.globalCompositeOperation = 'destination-out'; // the holder fades out instead of ending at the picture's edge
        ctx.fillStyle = fade; ctx.fillRect(0, 0, cv.width, 130);
        ctx.globalCompositeOperation = 'source-over';
      };
      const ask = () => { tick ||= requestAnimationFrame(draw); };
      const decode = async (i) => {
        if (!blobs[i] || bmps.has(i) || busy.has(i)) return;
        busy.add(i);
        const bm = await createImageBitmap(blobs[i]).catch(() => null);
        busy.delete(i);
        if (!bm) return;
        if (!live) { bm.close(); return; }
        bmps.set(i, bm);
        if (bmps.size > KEEP) { const far = [...bmps.keys()].reduce((m, x) => (Math.abs(x - want) > Math.abs(m - want) ? x : m)); if (far !== shown) { bmps.get(far).close(); bmps.delete(far); } }
        ask();
      };
      const near = () => { for (let d = 0; d <= 6; d++) { decode(want + d); decode(want - d); } if (!blobs[want]) { const c = want - (want % 4); decode(c); decode(c + 4); } ask(); };
      const fetchAll = async (list) => { const q = [...list]; await Promise.all(Array.from({ length: 5 }, async () => { while (live && q.length) { const i = q.shift(); if (blobs[i]) continue; try { const r = await fetch(frame(i)); if (r.ok) blobs[i] = await r.blob(); } catch { /* offline: the frames that arrived still play */ } if (Math.abs(i - want) < 7) near(); } })); };
      const all = [...Array(FRAMES).keys()];
      const setStep = (t) => { const i = Math.min(STEPS.findIndex((s) => t < s.to) + 1 || STEPS.length, STEPS.length) - 1; steps.forEach((li, k) => li.classList.toggle('on', k === i)); };
      const onScroll = () => {
        const b = seq.getBoundingClientRect(), run = b.height - innerHeight;
        if (b.bottom < -200) return;
        // the first scroll brings every 4th frame; the rest come when the part is on screen
        if (phase === 0 && scrollY > 0) { phase = 1; fetchAll([0, ...all.filter((i) => i % 4 === 0), LAST]); }
        if (phase === 1 && b.top < innerHeight * 0.4) { phase = 2; fetchAll([...all].sort((x, y) => Math.abs(x - want) - Math.abs(y - want))); }
        if (b.top > innerHeight) return;
        const f = Math.max(0, Math.min(1, -b.top / run));
        want = Math.round(f * (FRAMES - 1));
        setStep(Math.min(1, want / LAST));
        bar.style.transform = `scaleX(${f.toFixed(3)})`;
        near();
      };
      if (still) { seq.classList.add('still'); want = FRAMES - 1; fetchAll([want]); steps.forEach((li) => li.classList.add('on')); }
      else { addEventListener('scroll', onScroll, { passive: true }); onScroll(); }
      return () => { live = false; removeEventListener('scroll', onScroll); bmps.forEach((x) => x.close()); bmps.clear(); };
    },
  };
}
