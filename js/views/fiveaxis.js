// #/5axis: how a table-table 5 axis moves, 3+2 or all five at once, the codes on Fanuc, Haas, Heidenhain and Siemens,
// and the checks before the first run.
import { html, raw, store } from '../util.js';
import { ui } from '../icons.js';

const CTL = {
  fanuc: { name: 'Fanuc', a: 'A', axis: 'x', lim: [-30, 120], wind: 'often ±360 or more',
    flat: [`G0 G90 G54 A0. C0.`, `G68.2 X0. Y0. Z0. I90. J35. K-90.`, `G53.1`, `G43 H1 Z50.`, `(3 axis code: G1, G2, G81…)`, `G69`, `G49`],
    flatNote: 'G68.2 describes the plane: its zero point, then three turns I, J, K. G53.1 turns the table so the tool stands square to it. G69 cancels the plane. Forget it and the next tool starts in a tilted world.',
    five: [`G0 G90 G54 A0. C0.`, `G43.4 H1 Z100.`, `G1 X42.1 Y-8.35 Z-3.2 A32.5 C118.4 F1500.`, `G49`],
    fiveNote: 'G43.4 is tool centre point control with A and C in the program. G43.5 does the same with the tool direction as I, J, K. G49 switches both off.' },
  haas: { name: 'Haas', a: 'B', axis: 'y', lim: [-35, 120], wind: 'turns on without end',
    flat: [`G0 G90 G54 B35. C90.`, `G254`, `G43 H01 Z2.`, `(3 axis code: G1, G2, G81…)`, `G255`, `G0 B0. C0.`],
    flatNote: 'Turn the table first, then G254, Dynamic Work Offset: the control moves the zero along with the part, so the part does not have to sit where it sat in Mastercam. G255 cancels it. The B value of the work offset must be zero.',
    five: [`G0 G90 G54 B0. C0.`, `G0 X-0.97 Y1.97`, `G234 H01`, `G1 X-0.57 Y1.15 Z0.24 B43.4 C115.2 F40.`, `G49`],
    fiveNote: 'G234 is tool centre point control. The rotary axes have to stand at zero when you call it, and the H goes on the same line. No rapid moves of B and C while it is on: the tip is not held during a rapid. G49 cancels it.' },
  heidenhain: { name: 'Heidenhain', a: 'A', axis: 'x', lim: [-30, 120], wind: 'often without end',
    flat: [`L A+0 C+0 R0 FMAX`, `PLANE SPATIAL SPA+0 SPB+35 SPC+90 TURN MB MAX FMAX SYM- TABLE ROT`, `L X+0 Y+0 R0 FMAX`, `; 3 axis blocks and cycles`, `PLANE RESET TURN MB MAX FMAX`],
    flatNote: 'PLANE SPATIAL gives the plane as three angles in space, whatever the axes of the machine are called. MB MAX backs the tool out before the table moves. SYM (SEQ on older controls) picks one of the two ways to reach the same plane: look at which one clears the vice.',
    five: [`M128 F2000`, `L X+42.1 Y-8.35 Z-3.2 A+32.5 C+118.4 F1500`, `M129`],
    fiveNote: 'M128 holds the tip while the table moves, M129 ends it. FUNCTION TCPM is the newer way to say the same with more choices, for example F TCP: the feed counts at the tip.' },
  siemens: { name: 'Siemens', a: 'A', axis: 'x', lim: [-30, 120], wind: 'often without end',
    flat: [`G0 G90 G54`, `CYCLE800(…)   ; swivel plane, filled in on the screen or by the post`, `G0 Z50`, `; 3 axis blocks and cycles`, `CYCLE800()    ; back to straight`],
    flatNote: 'CYCLE800 swivels the plane, retracts the tool and turns the table. It has many parameters: let the post write them. Empty brackets cancel the swivel.',
    five: [`TRAORI`, `G54`, `G1 X42.1 Y-8.35 Z-3.2 A32.5 C118.4 F1500`, `TRAFOOF`],
    fiveNote: 'TRAORI switches the 5 axis transformation on, TRAFOOF switches it off. Call the work offset again after TRAORI. The direction can also come as a vector: A3=, B3=, C3=.' },
};

export function render(r) {
  let k = CTL[r.parts[1]] ? r.parts[1] : store.get('fiveCtl', 'fanuc');
  const code = (l) => html`<pre class="ax-code"><code>${l.join('\n')}</code></pre>`;
  const codes = (c) => html`<div class="ax-two">
      <div class="panel"><h3>3+2: table locked</h3>${code(c.flat)}<p>${c.flatNote}</p></div>
      <div class="panel"><h3>All five moving</h3>${code(c.five)}<p>${c.fiveNote}</p></div></div>`;
  return {
    title: '5 axis basics',
    html: html`
      <header class="phead"><h1>5 axis basics</h1><p>Your table tilts and turns, the spindle stands still. That is a table-table machine, and it changes three things: where the tool can go, what the program has to say, and what can hit what.</p></header>

      <section class="ax-demo" aria-labelledby="ax-h">
        <h2 id="ax-h">Turn it yourself</h2>
        <div class="ax-grid">
          <div class="ax-view" data-ax-view><p class="ax-load">Loading the machine…</p></div>
          <div class="ax-side">
            <div class="seg" role="group" aria-label="Control">${Object.entries(CTL).map(([id, c]) => html`<button type="button" data-ctl="${id}" aria-pressed="${id === k}">${c.name}</button>`)}</div>
            <label class="ax-r"><span><b data-ax>A</b> tilt</span><output data-o="a">0°</output><input type="range" data-i="a" min="-60" max="150" step="1" value="0" aria-label="Tilt"></label>
            <label class="ax-r"><span><b>C</b> turn</span><output data-o="c">0°</output><input type="range" data-i="c" min="-180" max="180" step="1" value="0" aria-label="Turn"></label>
            <label class="ax-r"><span>Clearance above the part</span><output data-o="p">25 mm</output><input type="range" data-i="p" min="5" max="80" step="1" value="25" aria-label="Clearance plane"></label>
            <label class="ax-t"><input type="checkbox" data-i="tcp" checked><span><b>Tool centre point control</b><small>The tip stays on its orange spot while the table moves</small></span></label>
            <div class="ax-say" data-say aria-live="polite"></div>
            <button type="button" class="btn ghost" data-square>Square the tool to the slanted face</button>
          </div>
        </div>
      </section>

      <section class="lv"><h2>3+2 or all five?</h2><p>Two different jobs. Start with 3+2 whenever it can do the work.</p>
        <div class="ax-two">
          <div class="panel"><h3>3+2, tilt and lock</h3><ul><li>The table turns to an angle, clamps, and you run normal 2D and 3D toolpaths.</li><li>Stiff and accurate. Works with every toolpath you know already.</li><li>Holes, pockets and faces on the sides of a part, in one clamping.</li><li>In Mastercam: make a new plane on the face and set it as Tplane and Cplane on the Planes page.</li></ul></div>
          <div class="panel"><h3>Five at once</h3><ul><li>The table keeps moving while the tool cuts.</li><li>Needed when the lean has to change along the pass: blades, swarf walls, ducts.</li><li>As accurate as your two rotary axes and their centre, no better.</li><li>In Mastercam: the Multiaxis toolpaths. The Tool Axis Control page decides the lean.</li></ul></div>
        </div></section>

      <section class="lv" id="codes"><h2>What the program says</h2><p>The same two jobs on your control. The post writes this. You read it at the machine, so know the words.</p>
        <div class="seg" role="group" aria-label="Control">${Object.entries(CTL).map(([id, c]) => html`<button type="button" data-ctl="${id}" aria-pressed="${id === k}">${c.name}</button>`)}</div>
        <div data-codes>${codes(CTL[k])}</div>
        <p class="muted">Examples to read, not to run. The machine maker adds M codes for the clamps and sets the sign of the axes: compare with a program that already runs on your machine.</p>
        <details class="more ax-more"><summary>And G93?</summary><p>On a machine without tool centre point control, F cannot be in mm/min when only a rotary axis moves. The post writes G93, inverse time: F is then one divided by the minutes this line takes, so F200 means 0.3 seconds. Each line needs its own F. Go back to G94 before the next normal tool.</p></details></section>

      <section class="lv"><h2>What goes wrong</h2>
        <div class="ax-cards">
          <div class="panel"><h3>The table runs out of tilt</h3><p>A table-table machine reaches about 110 to 120° one way and only 30 or so the other. The post then looks for the second solution: C turned half round, and the tilt with the other sign. If neither fits, it stops or posts an error. Set your real limits on the <a href="#/op/mx-unified/limits">Limits page</a> and in the machine definition.</p></div>
          <div class="panel"><h3>C spins like mad</h3><p>With the tool nearly upright a tiny change of direction needs a big turn of C. It is called the pole. The feed drops, the table whips round, and you see a mark. Tilt the part 5° on its fixture, or give the tool a small constant lead, and stay away from upright.</p></div>
          <div class="panel"><h3>The corner is higher than you think</h3><p>A clearance of 25 mm over a flat part is nothing once a 200 mm block stands on its edge. Tilt the table in the demo and watch the orange plane. Use a big clearance, or a cylinder or sphere round the whole part.</p></div>
          <div class="panel"><h3>The holder hits the table</h3><p>At 90° the spindle nose comes down beside the platter. Raise the part on a riser or a small vice, use a longer tool there, and check it with the real holder in the model.</p></div>
          <div class="panel"><h3>The part is off by a few hundredths</h3><p>Every tilt adds the error of the rotary centre. Measure the centre, with a probe and a ball if you can, and put the values in the control. Do it warm, the way you cut.</p></div>
          <div class="panel"><h3>The feed crawls</h3><p>The rotary axes are the slow ones. Far from the centre they have to cover a long way for a small turn. Put the part near the middle of the platter, and smooth the tool axis.</p></div>
        </div></section>

      <section class="lv"><h2>Before the first run</h2>
        <ol class="ax-list">
          <li><b>Model everything that turns.</b><span>Riser, vice, clamps, screws and platter in Vericut or Machine Simulation. Backplot shows the tool and the part only.</span></li>
          <li><b>Same zero in both places.</b><span>Is your program zero on the part, or on the crossing point of the two axes? Your post wants one of the two. Without point control it is always the axes.</span></li>
          <li><b>Check the tool lengths.</b><span>With point control the length moves X and Y too. A length that is 1 mm wrong gouges sideways.</span></li>
          <li><b>Read the first lines.</b><span>Is the point control or the tilted plane switched on before the first cut, and off at the end?</span></li>
          <li><b>Run it high.</b><span>Shift Z up by more than the part is tall, single block, rapid at 5 %. Watch the holder and the table, not the tip.</span></li>
          <li><b>Go home before the table moves.</b><span>Z all the way up, then the turn, then X and Y. Every time.</span></li>
        </ol></section>

      <section class="lv"><h2>Now pick a toolpath</h2><ul class="rows two">
        ${[['mx-curve', 'Follow a line', 'Curve: the easiest one to start with'], ['mx-swarf-milling', 'Cut a leaning wall', 'Swarf Milling: with the side of the tool'], ['mx-unified', 'Finish a shaped face', 'Unified: parallel, morph, along a curve'], ['mx-auto32', 'Rough from many sides', '3+2 Automatic Roughing']].map(([id, a, b]) => html`<li><a href="#/op/${id}"><span><b>${a}</b><small>${b}</small></span>${raw(ui.chev)}</a></li>`)}
        <li><a href="#/toolpaths?p=multiaxis"><span><b>All 16 multiaxis toolpaths</b><small>Each in its real Mastercam window</small></span>${raw(ui.chev)}</a></li></ul></section>`,
    mount(root) {
      const $ = (s) => root.querySelector(s), S = { a: 0, c: 0, p: 25, tcp: true };
      let tb = null, gone = false, raf = 0;
      const say = (res) => {
        const c = CTL[k], out = S.a < c.lim[0] || S.a > c.lim[1], m = [];
        if (out) m.push(['bad', `${c.a}${S.a} is past the end of the travel (${c.lim[0]} to +${c.lim[1]} here${k === 'haas' ? ', a UMC-750' : ', a common range'}). ${S.a < 0 ? `Turn C half round and tilt to ${c.a}+${-S.a}: the same direction.` : 'Clamp the part another way up.'}`]);
        if (res) {
          if (res.over < 0) m.push(['bad', `The highest corner now stands ${Math.round(-res.over)} mm above the clearance plane. A rapid across would hit it.`]);
          else m.push([res.over < 8 ? 'warn' : 'ok', `The highest corner is ${Math.round(res.over)} mm below the clearance plane.`]);
          if (!S.tcp && res.off > 0.5) m.push(['bad', `Without point control the part has moved ${res.off.toFixed(1)} mm away from the tip.`]);
          m.push([res.lean < 1.5 ? 'ok' : '', res.lean < 1.5 ? 'The tool stands square to the slanted face.' : `The tool stands ${res.lean.toFixed(0)}° away from square on the slanted face.`]);
        }
        if (Math.abs(S.a) < 3 && Math.abs(S.c) > 5) m.push(['warn', 'Nearly upright: C can turn all the way round and the tool direction hardly changes. That is the pole.']);
        $('[data-say]').innerHTML = m.map(([t, x]) => `<p class="${t}">${x}</p>`).join('');
      };
      const upd = () => {
        root.querySelectorAll('[data-i]').forEach((i) => { if (i.type === 'range') i.value = S[i.dataset.i]; });
        $('[data-o="a"]').textContent = `${S.a}°`; $('[data-o="c"]').textContent = `${S.c}°`; $('[data-o="p"]').textContent = `${S.p} mm`;
        say(tb?.set({ a: S.a, c: S.c, tcp: S.tcp, plane: S.p }));
      };
      const ctl = (id) => {
        k = id; store.set('fiveCtl', k); root.querySelectorAll('[data-ctl]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.ctl === k)));
        $('[data-codes]').innerHTML = String(codes(CTL[k])); $('[data-ax]').textContent = CTL[k].a; tb?.turn(CTL[k].axis); upd();
      };
      const glide = (to) => {
        cancelAnimationFrame(raf); if (matchMedia('(prefers-reduced-motion: reduce)').matches) { Object.assign(S, to); upd(); return; }
        const from = { a: S.a, c: S.c }, t0 = performance.now();
        const f = (t) => { const q = Math.min(1, (t - t0) / 900), e = q * q * (3 - 2 * q); S.a = Math.round(from.a + (to.a - from.a) * e); S.c = Math.round(from.c + (to.c - from.c) * e); upd(); if (q < 1 && !gone) raf = requestAnimationFrame(f); }; raf = requestAnimationFrame(f);
      };
      const onIn = (e) => { const i = e.target.closest('[data-i]'); if (!i) return; cancelAnimationFrame(raf); S[i.dataset.i] = i.type === 'checkbox' ? i.checked : +i.value; upd(); };
      const onClick = (e) => { const b = e.target.closest('[data-ctl]'); if (b) ctl(b.dataset.ctl); if (e.target.closest('[data-square]')) glide({ a: 42, c: 90 }); };
      root.addEventListener('input', onIn); root.addEventListener('click', onClick);
      ctl(k);
      const view = $('[data-ax-view]'), io = new IntersectionObserver(([x]) => {
        if (!x.isIntersecting) return; io.disconnect();
        import('../viz/table5.js').then((m) => m.mountTable(view, { tilt: CTL[k].axis })).then((t) => { if (gone) { t.dispose(); return; } view.querySelector('.ax-load')?.remove(); tb = t; tb.turn(CTL[k].axis); upd(); }).catch(() => { view.innerHTML = '<p class="ax-load">This demo needs WebGL.</p>'; });
      }, { rootMargin: '200px' }); io.observe(view);
      if (r.parts[1] === 'codes' || CTL[r.parts[1]]) $('#codes').scrollIntoView();
      return () => { gone = true; io.disconnect(); cancelAnimationFrame(raf); tb?.dispose(); root.removeEventListener('input', onIn); root.removeEventListener('click', onClick); };
    },
  };
}
