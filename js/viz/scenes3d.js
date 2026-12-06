// 3D Mill backplots: the same 100 × 70 × 25 block, machined into a mould core
// (a rounded boss with smooth walls on a floor) or a dome. Roughing starts from the block,
// finishing from the part left 0.7 mm over ('finish'). The helpers come from preview3d.js.
//
// Core: rounded rectangle 52 × 32, R8, top flat at Z20, floor at Z5. The wall is an S-curve
// from offset -3 (top edge) to +9 (foot) — steep in the middle (about 62°), flat at both ends,
// so the steep / shallow toolpaths have something to choose between.

export function scenes3d(h) {
  const { builder, hfTip, heightField, mesh, rrPoints, STOCK, SAFE } = h;
  const cx = STOCK.x / 2, cy = STOCK.y / 2;
  const HW = 26, HH = 16, RC = 8, ZT = 20, ZF = 5, S0 = -3, S1 = 9;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const sd = (x, y) => {
    const qx = Math.abs(x - cx) - (HW - RC), qy = Math.abs(y - cy) - (HH - RC);
    return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - RC;
  };
  const prof = (s) => { const t = clamp((s - S0) / (S1 - S0), 0, 1); return ZT - (ZT - ZF) * (3 * t * t - 2 * t * t * t); };
  const core = (x, y) => prof(sd(x, y));
  // offset of the wall at height z (inverse of the S-curve)
  const sOf = (z) => {
    if (z >= ZT) return S0 - 11;
    if (z <= ZF) return S1;
    const u = (ZT - z) / (ZT - ZF), t = 0.5 - Math.sin(Math.asin(1 - 2 * u) / 3);
    return S0 + (S1 - S0) * t;
  };
  // dome for Spiral / Radial / Flowline: spherical cap Ø56, 15 high, on the Z5 floor
  const RP = 28, HD = 15, RS = (RP * RP + HD * HD) / (2 * HD);
  const dome = (x, y) => { const r = Math.hypot(x - cx, y - cy); return r < RP ? ZF + Math.sqrt(RS * RS - r * r) - (RS - HD) : ZF; };

  // a ring round the core at offset o (tool centre or surface), clamped to the block
  const ring = (o, z, ccw = false, seg = 8) => rrPoints(cx, cy, 2 * (HW + o), 2 * (HH + o), Math.max(0.5, RC + o), z, ccw, seg)
    .map((p) => [clamp(p[0], -2, STOCK.x + 2), clamp(p[1], -2, STOCK.y + 2), p[2]]);
  // split long straight runs so a ball can follow the surface along them
  const dense = (pts, step = 2) => {
    const out = [pts[0]];
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step));
      for (let k = 1; k <= n; k++) out.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n, a[2] + ((b[2] - a[2]) * k) / n]);
    }
    return out;
  };
  const onSurf = (hf, pts, R) => dense(pts).map((p) => hfTip(hf, p[0], p[1], R));
  // highest point of the surface under a flat tool
  const under = (hf, x, y, R) => {
    let m = hf(x, y);
    for (let k = 0; k < 12; k++) { const a = (k / 12) * Math.PI * 2; m = Math.max(m, hf(x + R * Math.cos(a), y + R * Math.sin(a)), hf(x + 0.5 * R * Math.cos(a), y + 0.5 * R * Math.sin(a))); }
    return m;
  };
  const corePart = (T) => mesh(T, heightField(T, core));
  const domePart = (T) => mesh(T, heightField(T, dome));
  const end = (b) => { const l = b.pts[b.pts.length - 1]; b.rapid(l[0], l[1], SAFE); };
  const go = (b, p, first) => { if (first) b.rapid(p[0], p[1], SAFE).rapid(p[0], p[1], Math.max(p[2], STOCK.z) + 2).feed(p[0], p[1], p[2]); else b.feed(p[0], p[1], p[2]); };
  const hop = (b, p, z = STOCK.z + 2) => { const l = b.pts[b.pts.length - 1]; b.rapid(l[0], l[1], Math.max(l[2], z)).rapid(p[0], p[1], Math.max(l[2], z)).feed(p[0], p[1], p[2]); };

  // rings at one Z level from `from` to `to` offset (tool centre), feeding from ring to ring
  const level = (b, z, from, to, step, first) => {
    const n = Math.max(1, Math.round(Math.abs(from - to) / step)), d = (to - from) / n;
    for (let k = 0; k <= n; k++) {
      const pts = ring(from + d * k, z);
      if (k === 0) { if (first) go(b, pts[0], true); else hop(b, pts[0]); } else b.feed(pts[0][0], pts[0][1], z);
      b.feedPts(pts);
    }
  };
  const roughCentre = (z, R, leave) => (z >= ZT + leave ? -14 : sOf(z - leave) + R + leave);
  const OUT = 31; // a ring this far out covers the corners of the block

  // ───── roughing
  const optirough = () => {
    const R = 5, L = 0.5, b = builder();
    // two deep stepdowns cut from outside in at full flute, then stepups take the steps off the wall
    [21, 12.5, ZF + L].forEach((z, i) => level(b, z, OUT, roughCentre(z, R, L), 2.5, i === 0));
    [16.5, 8.5].forEach((z) => { const c = roughCentre(z, R, L); level(b, z, c + 4, c, 2, false); });
    end(b);
    return { toolR: R, toolH: 40, draw: 'flat', cut: 'bull', feed: 260, path: b.pts, part: corePart };
  };
  const areaRough = (cutKind) => () => {
    const R = 5, L = 0.5, b = builder();
    [21, 17, 13, 9, ZF + L].forEach((z, i) => level(b, z, roughCentre(z, R, L), OUT, 4.5, i === 0));
    end(b);
    return { toolR: R, toolH: 40, draw: 'flat', cut: cutKind, feed: 220, path: b.pts, part: corePart };
  };
  // classic Parallel / Multisurface: zigzag lines at each Z, lifting over the core
  const zigLevels = (dir) => () => {
    const R = 5, L = 0.5, b = builder(), step = 7;
    let first = true;
    [21, 15, 9, ZF + L].forEach((z) => {
      const c = roughCentre(z, R, L), A = dir === 'x' ? STOCK.y : STOCK.x, Bl = dir === 'x' ? STOCK.x : STOCK.y;
      for (let a = 1, k = 0; a <= A - 1; a += step, k++) {
        // segments of the line where the tool centre stays clear of the wall
        const segs = []; let cur = null;
        for (let t = -2; t <= Bl + 2; t += 1) {
          const [x, y] = dir === 'x' ? [t, a] : [a, t];
          if (sd(x, y) >= c) { if (!cur) segs.push((cur = [])); cur.push([x, y, z]); } else cur = null;
        }
        if (k % 2) { segs.reverse(); segs.forEach((s) => s.reverse()); }
        segs.forEach((s) => { if (first) { go(b, s[0], true); first = false; } else hop(b, s[0], z + 3); b.feedPts(s); });
      }
    });
    end(b);
    return { toolR: R, toolH: 40, draw: 'flat', cut: 'flat', feed: 160, path: b.pts, part: corePart };
  };
  const roughProject = () => {
    // a zigzag "source" toolpath dropped onto the core, three Z slices deep
    const R = 5, b = builder();
    let first = true;
    [15, 9, ZF + 0.5].forEach((zl) => {
      for (let y = 2, k = 0; y <= STOCK.y - 2; y += 7, k++) {
        const pts = [];
        for (let x = -2; x <= STOCK.x + 2; x += 2) pts.push([x, y, Math.max(zl, under(core, x, y, R) + 0.5)]);
        if (k % 2) pts.reverse();
        if (first) { go(b, pts[0], true); first = false; } else b.feed(pts[0][0], pts[0][1], Math.max(pts[0][2], b.pts[b.pts.length - 1][2]));
        b.feedPts(pts);
      }
      const l = b.pts[b.pts.length - 1]; b.rapid(l[0], l[1], STOCK.z + 2);
    });
    end(b);
    return { toolR: R, toolH: 40, draw: 'flat', cut: 'flat', feed: 160, path: b.pts, part: corePart };
  };
  const plunge = () => {
    const R = 5, b = builder(), step = 8;
    let first = true;
    for (let y = 3, k = 0; y <= STOCK.y - 3; y += step, k++) {
      const xs = []; for (let x = 3; x <= STOCK.x - 3; x += step) xs.push(x);
      if (k % 2) xs.reverse();
      xs.forEach((x) => {
        const z = under(core, x, y, R) + 0.5;
        if (first) { b.rapid(x, y, SAFE); first = false; }
        b.rapid(x, y, STOCK.z + 2).feed(x, y, z).rapid(x, y, STOCK.z + 2);
      });
    }
    end(b);
    return { toolR: R, toolH: 40, draw: 'flat', cut: 'flat', feed: 70, path: b.pts, part: corePart };
  };

  // ───── finishing (ball unless said)
  const fin = (R, b, extra = {}) => ({ toolR: R, toolH: 30, draw: 'ball', cut: 'ball', start: 'finish', feed: 90, path: b.pts, part: corePart, ...extra });
  const waterline = (step, ramp) => () => {
    const R = 4, b = builder();
    let first = true;
    for (let z = ZT - 0.6; z >= ZF + 0.6; z -= step) {
      const pts = onSurf(core, ring(sOf(z), z), R);
      if (first) { go(b, pts[0], true); first = false; } else if (ramp) b.feed(pts[0][0], pts[0][1], pts[0][2]); else hop(b, pts[0], pts[0][2] + 2);
      b.feedPts(pts);
    }
    end(b);
    return fin(R, b);
  };
  // rings in constant 3D spacing: the step on the top view shrinks where the wall is steep
  const offsets3d = (from, to, step3d) => {
    const out = []; let o = from; const dir = Math.sign(to - from);
    while (dir > 0 ? o <= to : o >= to) {
      out.push(o);
      const dz = (prof(o + 0.2) - prof(o - 0.2)) / 0.4;
      o += dir * step3d / Math.sqrt(1 + dz * dz);
    }
    return out;
  };
  const ringsOnSurf = (b, offs, R, firstIn = true) => {
    let first = firstIn;
    offs.forEach((o) => {
      const pts = onSurf(core, ring(o, 0), R);
      if (first) { go(b, pts[0], true); first = false; } else b.feed(pts[0][0], pts[0][1], pts[0][2]);
      b.feedPts(pts);
    });
  };
  const scallop = () => { const R = 3, b = builder(); ringsOnSurf(b, offsets3d(16, -13, 2.2), R); end(b); return fin(R, b, { feed: 110 }); };
  const eqScallop = () => { const R = 3, b = builder(); ringsOnSurf(b, offsets3d(-13, 16, 1.8), R); end(b); return fin(R, b, { feed: 120 }); };
  const horizontal = () => {
    const R = 5, b = builder();
    // only the flats: the top of the core from the edge in, then the floor from the foot out
    level(b, ZT, S0 - R + 1, -14, 4, true);
    const l = b.pts[b.pts.length - 1]; b.rapid(l[0], l[1], STOCK.z + 2);
    level(b, ZF, S1 + R - 1, OUT, 4.5, false);
    end(b);
    return { toolR: R, toolH: 40, draw: 'flat', cut: 'bull', start: 'finish', feed: 140, path: b.pts, part: corePart };
  };
  const raster = () => {
    const R = 4, b = builder();
    for (let y = 2, k = 0; y <= STOCK.y - 2; y += 3, k++) {
      const pts = []; for (let x = -2; x <= STOCK.x + 2; x += 2) pts.push(hfTip(core, x, y, R));
      if (k % 2) pts.reverse();
      if (k === 0) go(b, pts[0], true); else b.feed(pts[0][0], pts[0][1], pts[0][2]);
      b.feedPts(pts);
    }
    end(b);
    return fin(R, b, { feed: 130 });
  };
  const pencil = () => {
    const R = 3, b = builder();
    // the foot of the wall, where the floor turns up: centre pass and one offset each side
    [7.5, 6.3, 8.7].forEach((o, i) => { const pts = onSurf(core, ring(o, 0), R); if (i === 0) go(b, pts[0], true); else hop(b, pts[0], pts[0][2] + 2); b.feedPts(pts); });
    end(b);
    return fin(R, b, { feed: 60 });
  };
  const hybrid = () => {
    const R = 4, b = builder();
    let first = true;
    // Z levels where the wall is steep, 3D-stepover rings where it lies down
    for (let z = ZT - 1.5; z >= ZF + 1.5; z -= 1.5) {
      const s = sOf(z), dz = (prof(s + 0.2) - prof(s - 0.2)) / 0.4;
      if (Math.abs(dz) < 1) continue;
      const pts = onSurf(core, ring(s, z), R);
      if (first) { go(b, pts[0], true); first = false; } else b.feed(pts[0][0], pts[0][1], pts[0][2]);
      b.feedPts(pts);
    }
    const shallow = offsets3d(-1, -13, 2.5);
    ringsOnSurf(b, shallow, R, false);
    const l = b.pts[b.pts.length - 1]; b.rapid(l[0], l[1], STOCK.z + 2);
    ringsOnSurf(b, offsets3d(7.5, 16, 2.5), R, false);
    end(b);
    return fin(R, b);
  };
  const project = () => {
    // three wavy lines engraved across the core: the curves are drawn flat and dropped onto the surface
    const R = 1.5, b = builder();
    [cy - 9, cy, cy + 9].forEach((y0, k) => {
      const pts = []; for (let x = 6; x <= STOCK.x - 6; x += 1.5) { const y = y0 + 3 * Math.sin(x / 6); const p = hfTip(core, x, y, R); pts.push([p[0], p[1], p[2] - 0.6]); }
      if (k % 2) pts.reverse();
      if (k === 0) go(b, pts[0], true); else hop(b, pts[0], pts[0][2] + 3);
      b.feedPts(pts);
    });
    end(b);
    return { toolR: R, toolH: 26, draw: 'ball', cut: 'ball', start: 'part', feed: 60, path: b.pts, part: corePart };
  };
  const blend = () => {
    // passes that morph from a wavy front curve to a wavy back curve, along X
    const R = 3, b = builder();
    const A = (x) => 6 + 4 * Math.sin(x / 14), B = (x) => STOCK.y - 6 - 4 * Math.cos(x / 11), N = 20;
    for (let k = 0; k <= N; k++) {
      const pts = []; for (let x = 2; x <= STOCK.x - 2; x += 2) { const y = A(x) + ((B(x) - A(x)) * k) / N; pts.push(hfTip(core, x, y, R)); }
      if (k % 2) pts.reverse();
      if (k === 0) go(b, pts[0], true); else b.feed(pts[0][0], pts[0][1], pts[0][2]);
      b.feedPts(pts);
    }
    end(b);
    return fin(R, b, { feed: 130 });
  };
  const spiral = () => {
    const R = 4, b = builder(), pitch = 2.4, rMax = RP + R;
    const pts = [];
    for (let a = 0; a <= (rMax / pitch) * Math.PI * 2; a += 0.12) { const r = (a / (Math.PI * 2)) * pitch; pts.push(hfTip(dome, cx + r * Math.cos(a), cy + r * Math.sin(a), R)); }
    go(b, pts[0], true); b.feedPts(pts); end(b);
    return fin(R, b, { part: domePart, feed: 120 });
  };
  const radial = () => {
    const R = 4, b = builder(), rMax = RP + R;
    for (let k = 0; k < 36; k++) {
      const a = (k / 36) * Math.PI * 2, pts = [];
      for (let r = 1; r <= rMax; r += 1.5) pts.push(hfTip(dome, cx + r * Math.cos(a), cy + r * Math.sin(a), R));
      if (k % 2) pts.reverse();
      if (k === 0) go(b, pts[0], true); else b.feed(pts[0][0], pts[0][1], pts[0][2]);
      b.feedPts(pts);
    }
    end(b);
    return fin(R, b, { part: domePart, feed: 130 });
  };
  const flowline = () => {
    // the dome's own u/v lines: arcs over it that stay evenly spaced on the surface
    const R = 4, b = builder();
    for (let v = -RP - 2, k = 0; v <= RP + 2; v += 2.6, k++) {
      const half = Math.sqrt(Math.max(0, (RP + 6) ** 2 - v * v)), pts = [];
      for (let u = -half; u <= half; u += 1.5) pts.push(hfTip(dome, cx + u, cy + v, R));
      if (pts.length < 2) continue;
      if (k % 2) pts.reverse();
      if (k === 0) go(b, pts[0], true); else b.feed(pts[0][0], pts[0][1], pts[0][2]);
      b.feedPts(pts);
    }
    end(b);
    return fin(R, b, { part: domePart, feed: 130 });
  };

  return {
    optirough, 'area-rough': areaRough('bull'), 'surf-rough-pocket': areaRough('flat'),
    'surf-rough-parallel': zigLevels('x'), 'multisurface-pocket': zigLevels('y'), 'surf-rough-project': roughProject, 'surf-rough-plunge': plunge,
    waterline: waterline(1, false), 'surf-finish-contour': waterline(1.5, true), scallop, 'equal-scallop': eqScallop, 'horizontal-area': horizontal,
    raster, pencil, hybrid, 'project-3d': project, 'blend-3d': blend, spiral, radial, flowline,
  };
}
