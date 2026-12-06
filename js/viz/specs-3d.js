// Visuals for the 3D Mill toolpaths: steep / shallow angles, 3D stepover and scallop,
// stepdowns with stepups, and where the tool stops on a containment boundary.
// Every drawing is a section or a top view, true to the numbers on the sliders.

export function add3dSpecs(specs, h) {
  const { W, H, ln, pl, ci, rc, tx } = h;
  const f = (n, d = 2) => (+n.toFixed(d)).toString();
  const note = (s, y = H - 10) => tx(W - 10, y, s, 'v-label', 'end');
  const deg = Math.PI / 180;

  // A wall profile in section: floor, a quarter-round blend up to a vertical wall, then the top.
  // Returns points (x right, y down) and the slope angle at each.
  const wallProfile = (x0, yF, yT, r) => {
    const pts = [];
    for (let x = 14; x < x0 - r; x += 4) pts.push([x, yF, 0]);
    for (let a = 0; a <= 90; a += 3) { const t = a * deg; pts.push([x0 - r + r * Math.sin(t), yF - r + r * Math.cos(t), a]); }
    for (let y = yF - r - 4; y > yT; y -= 4) pts.push([x0, y, 90]);
    for (let x = x0; x < W - 14; x += 4) pts.push([x, yT, 0]);
    return pts;
  };

  specs['steep-angle'] = {
    title: 'Steep / Shallow: which slopes get cut',
    controls: [
      { type: 'range', key: 'from', label: 'From angle', min: 0, max: 90, step: 5, unit: '°' },
      { type: 'range', key: 'to', label: 'To angle', min: 0, max: 90, step: 5, unit: '°' },
      { type: 'seg', key: 'kind', label: 'Toolpath', options: [['wl', 'Waterline'], ['ras', 'Raster']] },
    ],
    init: { from: 0, to: 90, kind: 'wl' },
    draw({ from, to, kind }) {
      const lo = Math.min(from, to), hi = Math.max(from, to);
      const yF = 205, yT = 55, x0 = 250, r = 110;
      const P = wallProfile(x0, yF, yT, r);
      let o = rc(8, yF, W - 16, 30, 'v-hatch-fill');
      o += `<path d="M14,${yF + 30} ${P.map((p) => `L${f(p[0])},${f(p[1])}`).join(' ')} L${W - 14},${yF + 30}Z" class="v-part"/>`;
      // the slope range that is machined, drawn thick on the profile
      const on = P.filter((p) => p[2] >= lo - 0.01 && p[2] <= hi + 0.01);
      if (on.length > 1) o += pl(on.map((p) => [p[0], p[1]]), 'v-feed-wide') + pl(on.map((p) => [p[0], p[1]]), 'v-feed');
      // the passes: Z levels or X steps, only where they land in range
      const hit = (p) => p[2] >= lo - 0.01 && p[2] <= hi + 0.01;
      if (kind === 'wl') {
        for (let y = yT + 6; y < yF; y += 12) {
          const p = P.find((q) => q[0] > 30 && Math.abs(q[1] - y) < 4 && q[2] > 0) || null;
          if (p) o += ci(p[0] + 7, p[1] - 0.5, 6, hit(p) ? 'v-tool-ghost' : 'v-ink-faint');
        }
        o += tx(16, 22, 'Waterline: equal Z steps, tight on the steep wall', 'v-label');
      } else {
        for (let x = 20; x < W - 14; x += 14) {
          const p = P.reduce((a, q) => (Math.abs(q[0] - x) < Math.abs(a[0] - x) ? q : a), P[0]);
          o += ci(p[0], p[1] - 7, 6, hit(p) ? 'v-tool-ghost' : 'v-ink-faint');
        }
        o += tx(16, 22, 'Raster: equal X steps, tight on the flats', 'v-label');
      }
      o += tx(x0 + 6, yT + 70, '90°', 'v-label-num') + tx(36, yF - 6, '0°', 'v-label-num');
      return o + note(`Cut from ${lo}° to ${hi}°`);
    },
    caption({ from, to, kind }) {
      const lo = Math.min(from, to), hi = Math.max(from, to);
      const pair = kind === 'wl' ? 'Waterline on 45–90°, Raster or Scallop on 0–45°' : 'Raster on 0–45°, Waterline on 45–90°';
      return `The angle is the slope of the surface: 0° flat, 90° vertical. Only the thick part of the profile (${lo}°–${hi}°) gets cut. Split the part with two toolpaths that overlap by a few degrees: <b>${pair}</b>, overlap 2–5° so no band is left between them.`;
    },
  };

  specs['scallop-3d'] = {
    title: '3D stepover on a slope',
    controls: [
      { type: 'range', key: 'ang', label: 'Wall angle', min: 0, max: 80, step: 5, unit: '°' },
      { type: 'range', key: 's', label: 'Stepover', min: 0.2, max: 2, step: 0.1, unit: ' mm' },
      { type: 'seg', key: 'mode', label: 'Measured', options: [['2d', 'Flat (2D)'], ['3d', 'Along the surface (3D)']] },
    ],
    init: { ang: 50, s: 0.8, mode: '2d' },
    draw({ ang, s, mode }) {
      const R = 3, k = 22, a = ang * deg;
      const along = mode === '3d' ? s : s / Math.cos(a); // distance between passes along the surface
      const cusp = along >= 2 * R ? R : R - Math.sqrt(R * R - (along / 2) ** 2);
      const ox = 60, oy = 205, len = 300;
      const ux = Math.cos(a), uy = -Math.sin(a);
      let o = `<path d="M${ox},${oy} L${f(ox + ux * len)},${f(oy + uy * len)} L${f(ox + ux * len)},${oy + 20} L${ox},${oy + 20}Z" class="v-part"/>`;
      const n = Math.min(9, Math.floor(len / (along * k)) + 1), rr = R * k * 0.3, nx = -Math.sin(a), ny = -Math.cos(a);
      for (let i = 0; i < n; i++) {
        const d = 30 + i * along * k; if (d > len - 10) break;
        const px = ox + ux * d, py = oy + uy * d;
        o += ci(px + nx * rr, py + ny * rr, rr, i === 1 ? 'v-tool' : 'v-tool-ghost');
      }
      o += tx(16, 22, mode === '3d' ? 'Stepover measured along the surface: the same on every slope.' : 'Stepover measured flat: it stretches up the slope.', 'v-label');
      return o + note(`Passes ${f(along)} mm apart on the surface, cusp ${f(cusp * 1000, 0)} µm (Ø6 ball)`);
    },
    caption({ ang, s, mode }) {
      const R = 3, a = ang * deg, along = mode === '3d' ? s : s / Math.cos(a);
      const cusp = along >= 2 * R ? R : R - Math.sqrt(R * R - (along / 2) ** 2);
      const flat = R - Math.sqrt(R * R - (s / 2) ** 2);
      return mode === '3d'
        ? `Scallop, Equal Scallop and Hybrid space the passes along the surface, so the finish is even everywhere: <b>${f(cusp * 1000, 0)} µm</b> cusp on the flat and on the ${ang}° wall alike.`
        : `Raster and Radial space the passes on the top view. On a ${ang}° wall a ${s} mm step becomes ${f(along)} mm on the surface: cusp <b>${f(cusp * 1000, 0)} µm</b> instead of ${f(flat * 1000, 0)} µm on the flat.`;
    },
  };

  specs.stepups = {
    title: 'Stepdowns and stepups on a curved wall',
    controls: [
      { type: 'range', key: 'down', label: 'Stepdown', min: 2, max: 20, step: 1, unit: ' mm' },
      { type: 'seg', key: 'up', label: 'Stepup', options: [['off', 'Off'], ['on', 'On (½ stepdown)']] },
    ],
    init: { down: 12, up: 'off' },
    draw({ down, up }) {
      const k = 7, top = 30, base = top + 24 * k, x0 = 70, r = 24 * k;
      // a convex quarter round: narrow at the top, wide at the floor (like the edge of a dome)
      const wall = (z) => x0 + Math.sqrt(Math.max(0, r * r - (r - z * k) ** 2));
      const steps = []; for (let z = down; z < 24; z += down) steps.push(z); steps.push(24);
      const ups = up === 'on' ? steps.map((z, i) => z - (z - (i ? steps[i - 1] : 0)) / 2).filter((z) => z > 0) : [];
      const levels = [...new Set([...steps, ...ups])].sort((a, b) => a - b);
      // what the levels leave: down at the wall position of each level, then across to the next
      const stair = [[wall(levels[0]), top]];
      levels.forEach((z, i) => { stair.push([wall(z), top + z * k]); if (i < levels.length - 1) stair.push([wall(levels[i + 1]), top + z * k]); });
      const wp = []; for (let z = 24; z >= 0; z -= 0.5) wp.push([wall(z), top + z * k]);
      let o = `<path d="M${stair.map((p) => `${f(p[0])},${f(p[1])}`).join(' L')} L${wp.map((p) => `${f(p[0])},${f(p[1])}`).join(' L')} Z" class="v-stock"/>`;
      o += `<path d="M20,${top} L${f(wall(0))},${top} L${wp.slice().reverse().map((p) => `${f(p[0])},${f(p[1])}`).join(' L')} L${W - 20},${base} L${W - 20},${base + 12} L20,${base + 12} Z" class="v-part"/>`;
      levels.forEach((z) => o += ln(wall(z) + 2, top + z * k, W - 24, top + z * k, ups.includes(z) ? 'v-finish' : 'v-feed'));
      const worst = Math.max(...levels.map((z, i) => wall(z) - wall(i ? levels[i - 1] : 0))) / k;
      return o + tx(16, 20, 'Section through the wall: what each Z level leaves', 'v-label') + note(`Biggest step left on the wall ≈ ${f(worst, 1)} mm`);
    },
    caption({ down, up }) {
      return up === 'on'
        ? `Deep stepdowns at full flute length, then <b>stepups</b> come back up between them and take the stair steps off. The finisher gets an even wall without the roughing slowing down.`
        : `With ${down} mm stepdowns and no stepups, a curved or drafted wall is left as stairs. The finishing tool then hits a thick step every ${down} mm — load spikes and chatter. Turn stepups on (OptiRough) or add cuts (Area Roughing).`;
    },
  };

  specs['contain-3d'] = {
    title: 'Containment boundary: where the tool stops',
    controls: [
      { type: 'seg', key: 'contain', label: 'Contain', options: [['tip', 'Tool tip'], ['contact', 'Tool contact point']] },
      { type: 'seg', key: 'comp', label: 'Compensate to', options: [['in', 'Inside'], ['center', 'Center'], ['out', 'Outside']] },
    ],
    init: { contain: 'tip', comp: 'center' },
    draw({ contain, comp }) {
      const R = 26, xb = 220, yS = 190;
      // a slope going down to the right; the boundary is the dashed line
      const surf = (x) => yS - 40 - 0.45 * (x - 60);
      let o = `<path d="M30,${yS + 30} L30,${f(surf(30))} L${W - 20},${f(surf(W - 20))} L${W - 20},${yS + 30}Z" class="v-part"/>`;
      o += ln(xb, 30, xb, yS + 30, 'v-chain') + tx(xb + 6, yS + 24, 'boundary', 'v-label');
      let cxTip = comp === 'in' ? xb - R : comp === 'out' ? xb + R : xb;
      // contact point on a slope sits uphill of the tip: the tip runs further out
      const shift = contain === 'contact' ? R * Math.sin(Math.atan(0.45)) : 0;
      cxTip += shift;
      const cy = surf(cxTip) - R;
      o += ci(cxTip, cy, R, 'v-tool') + ln(cxTip, cy + R - 4, cxTip, cy + R + 4, 'v-ink');
      if (contain === 'contact') o += ci(cxTip - shift, surf(cxTip - shift), 3.5, 'v-feed-fill');
      o += ln(cxTip, 16, cxTip, 28, 'c-dim') + tx(cxTip, 12, 'tool centre', 'v-label', 'middle');
      return o + note(`${contain === 'tip' ? 'The tip' : 'The touching point'} stays ${comp === 'in' ? 'one radius inside' : comp === 'out' ? 'one radius outside' : 'on'} the boundary`);
    },
    caption({ contain, comp }) {
      const c = comp === 'in' ? 'Inside keeps the whole tool inside the boundary — safe next to a wall you must not touch.' : comp === 'out' ? 'Outside lets the tool run a radius past the boundary — so the edge of the area gets cut cleanly.' : 'Center puts the tool centre on the boundary: half the tool hangs over.';
      return `${c} ${contain === 'contact' ? 'Contact point: on a slope the point that touches is not under the centre, so the tool goes further than with Tool tip.' : 'Tool tip: measured at the centre of the tool tip.'} Draw the boundary on the top view (Z0); it is projected down.`;
    },
  };
}
