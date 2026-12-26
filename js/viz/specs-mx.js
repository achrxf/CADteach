// Drawings for the Multiaxis settings. Every number shown is computed from the sliders.
export function addMxSpecs(specs, h) {
  const { W, H, ln, pl, ci, rc, tx, pa, arrowHead, hatch } = h;
  const f = (n, d = 2) => (+n.toFixed(d)).toString(), D = Math.PI / 180;
  // a tool standing on a point: tip (ball) at x, y, leaning by `a` radians to the right, R in px
  const tool = (x, y, a, R, L = 120, cls = 'v-tool') => {
    const s = Math.sin(a), c = Math.cos(a), cx = x, cy = y; // centre of the ball
    const p = (u, v) => `${f(cx + u * c + v * s)},${f(cy + u * s - v * c)}`;
    return pa(`M${p(-R, L)} L${p(-R, 0)} A${R},${R} 0 0 0 ${p(R, 0)} L${p(R, L)}Z`, cls) + `<line x1="${f(cx)}" y1="${f(cy)}" x2="${f(cx + (L + 14) * s)}" y2="${f(cy - (L + 14) * c)}" class="v-ink-thin"/>`;
  };

  // ───── what the tool leans on
  const hill = (x) => 176 - 62 * Math.exp(-(((x - 210) / 105) ** 2)), slope = (x) => (hill(x + 0.5) - hill(x - 0.5));
  const MODES = {
    surface: ['Surface', (x) => Math.atan(slope(x)), 'Square to the face at every point. The table never stops moving, and the centre of a ball does the cutting, where the speed is zero. Add a lead angle for a better finish.'],
    fixed: ['Fixed angle', () => 20 * D, 'The same lean everywhere, 20° here. The table can stand still: this is 3+2 inside one toolpath, and the most accurate of all.'],
    from: ['From point', (x) => Math.atan((x - 210) / 200), 'All the tools pass through one point below the part. They open out like a fan: good on the outside of a dome.'],
    to: ['To point', (x) => Math.atan((210 - x) / 170), 'All the tools aim at one point above the part. The way to work inside a cavity with a small opening: the holder stays in the same spot.'],
    toward: ['Towards axis', (x) => Math.atan(slope(x)) * 0.4, 'Follows the face, but pulled back towards the vertical. The tilt stays small, so the machine has less to do.'],
  };
  specs['mx-tac'] = {
    title: 'What the tool leans on',
    controls: [{ type: 'seg', key: 'm', label: 'Tool axis control', options: Object.entries(MODES).map(([k, v]) => [k, v[0]]) }, { type: 'range', key: 'x', label: 'Along the pass', min: 0, max: 100, step: 1, unit: '%' }],
    init: { m: 'surface', x: 28 },
    draw({ m, x }) {
      const P = []; for (let i = 14; i <= W - 14; i += 4) P.push([i, hill(i)]);
      let o = hatch + pa(`M14,${H} ${P.map((p) => `L${p[0]},${f(p[1])}`).join(' ')} L${W - 14},${H}Z`, 'v-hatch-fill') + pl(P, 'v-feed');
      const R = 9, at = (q) => { const a = MODES[m][1](q), s = Math.atan(slope(q)), n = [Math.sin(s), -Math.cos(s)]; return [q + n[0] * R, hill(q) + n[1] * R, a]; };
      for (let q = 50; q <= 370; q += 40) { const [cx, cy, a] = at(q); o += ln(cx, cy, cx + 62 * Math.sin(a), cy - 62 * Math.cos(a), 'v-ink-thin'); }
      if (m === 'to') o += ci(210, 14, 4, 'v-rapid-fill') + tx(220, 18, 'point', 'v-label');
      const q = 50 + 3.2 * x, [cx, cy, a] = at(q);
      return o + tool(cx, cy, a, R, 78) + tx(W - 12, H - 12, `Tilt ${f(Math.abs(a / D), 0)}°`, 'v-label-num', 'end');
    },
    caption: ({ m }) => `<b>${MODES[m][0]}.</b> ${MODES[m][2]}`,
  };

  // ───── lead and side tilt: where a ball really cuts
  specs['mx-lead'] = {
    title: 'Lead and side tilt: get off the centre of the ball',
    controls: [{ type: 'range', key: 'lead', label: 'Lead / lag', min: -20, max: 30, step: 1, unit: '°' }, { type: 'range', key: 'side', label: 'Side tilt', min: 0, max: 30, step: 1, unit: '°' }, { type: 'range', key: 'd', label: 'Ball Ø', min: 4, max: 16, step: 1, unit: 'mm' }],
    init: { lead: 10, side: 0, d: 10 },
    draw({ lead, side, d }) {
      const y = 188, R = 20 + d * 1.5; let o = hatch;
      [[108, lead, 'Along the feed'], [312, side, 'Across the feed']].forEach(([x, a, t], i) => {
        o += rc(x - 94, y, 188, 26, 'v-hatch-fill') + ln(x - 94, y, x + 94, y, 'v-ink');
        o += tool(x, y - R, a * D, R, 104) + ln(x, y + 4, x, y - R * 2.6, 'v-chain') + ci(x, y, 4, 'v-feed-fill');
        o += tx(x, 236, t, 'v-label', 'middle') + tx(x + 62, 30, `${a}°`, 'v-label-num', 'middle');
        if (!i) o += ln(x - 84, y - 12, x - 54, y - 12, 'v-feed') + arrowHead(x - 50, y - 12, 0);
        else o += ci(x - 74, y - 14, 7, 'v-ink-thin') + ci(x - 74, y - 14, 2, 'v-ink-fill');
      });
      return o;
    },
    caption({ lead, side, d }) {
      const t = Math.acos(Math.min(1, Math.cos(lead * D) * Math.cos(side * D))), de = d * Math.sin(t);
      return `The blue dot is where the ball touches. It sits <b>${f(de / 2)} mm</b> from the centre line, so the edge there turns on Ø${f(de)} and not Ø${d}. ${de < d * 0.1 ? 'That is almost nothing: the tip rubs and the finish goes dull. Give it 10° or more.' : `To get 200 m/min at the contact you need <b>${Math.round(200000 / (Math.PI * de)).toLocaleString('en-US')} rpm</b>.`}${lead < 0 ? ' Lag (minus) drags the heel: watch the back of the tool in a hollow face.' : ''}`;
    },
  };

  // ───── stepover and scallop, ball against barrel
  specs['mx-scallop'] = {
    title: 'Stepover and the ridge it leaves',
    controls: [{ type: 'range', key: 'ae', label: 'Stepover', min: 0.1, max: 6, step: 0.1, unit: 'mm' }, { type: 'seg', key: 'r', label: 'Tool', options: [['3', 'Ball Ø6'], ['5', 'Ball Ø10'], ['85', 'Barrel R85']] }],
    init: { ae: 1, r: '5' },
    draw({ ae, r: r0 }) {
      const r = +r0;
      const k = 300 / Math.max(3 * ae, 1), hgt = r - Math.sqrt(Math.max(0, r * r - (ae / 2) ** 2)), kv = Math.min(k * 40, hgt > 0 ? 60 / hgt : 1), y = 176;
      let d = `M10,${H - 20}`; const tops = [];
      for (let x = 10; x <= W - 10; x += 2) { const m = (x - W / 2) / k, u = m - Math.round(m / ae) * ae, z = r - Math.sqrt(Math.max(0, r * r - u * u)); d += ` L${x},${f(y - z * kv)}`; }
      for (let i = -3; i <= 3; i++) { const x = W / 2 + (i + 0.5) * ae * k; if (x > 30 && x < W - 30) tops.push(x); }
      let o = hatch + pa(`${d} L${W - 10},${H - 20}Z`, 'v-hatch-fill');
      const x0 = W / 2, x1 = W / 2 + ae * k;
      o += ln(x0, y + 8, x0, y + 30, 'v-ink-thin') + ln(x1, y + 8, x1, y + 30, 'v-ink-thin') + ln(x0, y + 24, x1, y + 24, 'v-feed') + tx((x0 + x1) / 2, y + 42, `${f(ae)} mm`, 'v-label-num', 'middle');
      o += ln(30, y, W - 30, y, 'v-chain') + ln(30, y - hgt * kv, W - 30, y - hgt * kv, 'v-chain') + tx(36, y - hgt * kv - 8, `ridge ${hgt < 0.001 ? '< 0.001' : f(hgt, 4)} mm`, 'v-label-strong');
      return o + tx(W - 12, 20, `height drawn ×${f(kv / k, 0)}`, 'v-label', 'end');
    },
    caption({ ae, r: r0 }) {
      const r = +r0;
      const h2 = r - Math.sqrt(Math.max(0, r * r - (ae / 2) ** 2)), same = 2 * Math.sqrt(2 * 85 * h2 - h2 * h2);
      return r === 85 ? `A barrel cutter works like a slice of a very big ball: R85 at ${f(ae)} mm leaves ${h2 < 0.001 ? 'under 0.001' : f(h2, 4)} mm. It has to sit within a degree or so of the face, so it needs 5 axis.`
        : `On a flat face the ridge is R − √(R² − (stepover ÷ 2)²) = <b>${f(h2, 4)} mm</b>. ${h2 > 0.02 ? 'You will feel that with a nail.' : h2 > 0.004 ? 'A decent finish, good enough to polish.' : 'Smooth to the touch.'} An R85 barrel leaves the same ridge at ${f(Math.min(same, 40), 1)} mm.`;
    },
  };

  // ───── the pattern: how the passes run between two edges
  const A = (t) => [40 + 340 * t, 58 + 26 * Math.sin(t * Math.PI)], B = (t) => [40 + 340 * t, 210 - 38 * Math.sin(t * Math.PI * 1.1)];
  const PAT = {
    morph: ['Morph', 'Starts as one edge and slowly turns into the other. Both edges get a pass exactly on them, and there is no short cut anywhere. The spacing changes: the stepover you type is the widest one.'],
    parallel: ['Parallel', 'Straight slices, whatever the edges do. Simple and quick to check. The ends stop on the curved edges, so the tool lifts a lot at the corners.'],
    guide: ['Along a curve', 'Copies of the top edge, always the same distance apart. The first pass is perfect on that edge, and the last ones run off the other side.'],
    project: ['Project', 'One line, dropped onto the face: engraving, an O-ring groove, a scribe line.'],
  };
  specs['mx-pattern'] = {
    title: 'How the passes run',
    controls: [{ type: 'seg', key: 'm', label: 'Style', options: Object.entries(PAT).map(([k, v]) => [k, v[0]]) }, { type: 'range', key: 'n', label: 'Passes', min: 4, max: 20, step: 1, unit: '' }],
    init: { m: 'morph', n: 9 },
    draw({ m, n }) {
      const T = Array.from({ length: 61 }, (_, i) => i / 60), up = T.map(A), lo = T.map(B);
      let o = pa(`M${up.map((p) => p.map((q) => f(q)).join(',')).join(' L')} L${[...lo].reverse().map((p) => p.map((q) => f(q)).join(',')).join(' L')}Z`, 'v-part'), len = [];
      const inside = (x, y) => { const t = (x - 40) / 340; return t >= 0 && t <= 1 && y >= A(t)[1] - 0.1 && y <= B(t)[1] + 0.1; };
      if (m === 'project') len = [T.map((t) => { const a = A(t), b = B(t), k = 0.5 + 0.28 * Math.sin(t * 9); return [a[0], a[1] + (b[1] - a[1]) * k]; })];
      else for (let i = 0; i < n; i++) {
        const k = i / (n - 1), L = m === 'morph' ? T.map((t) => { const a = A(t), b = B(t); return [a[0], a[1] + (b[1] - a[1]) * k]; }) : m === 'parallel' ? T.map((t) => [40 + 340 * t, 59 + 150 * k]) : T.map((t) => { const e = 0.004, a = A(t), b = A(t + e), l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [a[0] - ((b[1] - a[1]) / l) * 158 * k, a[1] + ((b[0] - a[0]) / l) * 158 * k]; });
        let cur = []; for (const p of L) { if (inside(...p)) cur.push(p); else { if (cur.length > 1) len.push(cur); cur = []; } } if (cur.length > 1) len.push(cur);
      }
      o += len.map((l) => pl(l, 'v-feed')).join('') + pl(up, 'v-chain') + pl(lo, 'v-chain');
      return o + tx(W / 2, 240, `${len.length} cut${len.length > 1 ? 's' : ''}`, 'v-label', 'middle');
    },
    caption: ({ m }) => `<b>${PAT[m][0]}.</b> ${PAT[m][1]}`,
  };

  // ───── a straight tool on a twisted wall
  specs['mx-swarf'] = {
    title: 'A straight tool on a twisted wall',
    controls: [{ type: 'range', key: 'tw', label: 'Twist, top to bottom', min: 0, max: 30, step: 1, unit: '°' }, { type: 'range', key: 'd', label: 'Tool Ø', min: 6, max: 25, step: 1, unit: 'mm' }],
    init: { tw: 10, d: 16 },
    draw({ tw, d }) {
      // looking down the tool: the wall line at the top, the middle and the bottom
      const cx = 210, cy = 96, R = 64, t = tw * D / 2, k = R / (d / 2), err = (d / 2) * (1 - Math.cos(t)); let o = '';
      const mid = R * Math.cos(t), big = Math.max(1, Math.min(30, 14 / Math.max(0.01, err * k)));
      const line = (a, dist, cls, dash) => { const n = [Math.sin(a), Math.cos(a)], p = [cx + n[0] * dist, cy + n[1] * dist], u = [n[1], -n[0]]; return `<line x1="${f(p[0] - u[0] * 170)}" y1="${f(p[1] - u[1] * 170)}" x2="${f(p[0] + u[0] * 170)}" y2="${f(p[1] + u[1] * 170)}" class="${cls}"${dash ? ' stroke-dasharray="6 5"' : ''}/>`; };
      o += rc(30, cy + R - (R - mid) * big, W - 60, 74, 'v-hatch-fill') + ci(cx, cy, R, 'v-tool') + line(t, R, 'v-ink', 1) + line(-t, R, 'v-ink', 1) + ln(30, cy + R - (R - mid) * big, W - 30, cy + R - (R - mid) * big, 'v-feed');
      return o + tx(40, 24, 'Looking down the tool', 'v-label') + tx(W - 34, cy + R + 60, 'wall at half height', 'v-label', 'end') + tx(40, 204 + 26, 'dashed: the wall at the top and at the bottom', 'v-label') + (err > 0.001 ? tx(cx, cy + 6, `${f(err, 3)} mm too deep`, 'v-label-strong', 'middle') : tx(cx, cy + 6, 'no error', 'v-label-strong', 'middle'));
    },
    caption({ tw, d }) {
      const e = (d / 2) * (1 - Math.cos((tw * D) / 2));
      return `The side of the tool is a straight line. It can touch the top and the bottom of a wall that twists ${tw}°, but at half height it cuts in by R × (1 − cos(twist ÷ 2)) = <b>${f(e, 3)} mm</b>. ${e > 0.05 ? 'Too much for a finish. Use a smaller tool, or cut the wall in shorter depths: half the height is half the twist, and about a quarter of the error.' : e > 0.01 ? 'Fine for most walls. Check it against the tolerance on the drawing.' : 'Nothing to worry about.'}`;
    },
  };
}
