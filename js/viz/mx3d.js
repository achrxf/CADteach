// Multiaxis backplots: the tool with its real axis at every point, the machined face changing from raw to finished
// as the tool goes over it, and a switch between the programmer's view (the part stands still, the tool leans) and
// the machine's view of a table-table 5 axis (the spindle stands still, the table tilts with A and turns with C).
// Each scene returns { tool, faces, solids, path, box, dir }:
//   path  [{ p: tip, a: tool axis (towards the holder), r: rapid, k: stage }]
//   faces [{ nu, nv, wrap, at: [(u, v) → raw point, …, (u, v) → finished point] }]   one step per stage
import { createStage, cssVar, reducedMotion, isDarkTheme, endMill } from './stage3d.js';
import { colletChuck } from './verify.js';
import { backplot } from '../data/backplots.js';

const { PI, sin, cos, tan, hypot, sqrt, max, min, abs, atan2 } = Math;
const D2 = PI / 180;
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = (a) => hypot(a[0], a[1], a[2]);
const nrm = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const clamp = (v, a, b) => max(a, min(b, v));
const Z = [0, 0, 1];
const smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

/** Normal of a surface S(u, v), pointing to the side of `up`. */
const normalOf = (S, up = Z) => (u, v) => {
  const e = 1e-3, a = sub(S(min(1, u + e), v), S(max(0, u - e), v)), b = sub(S(u, min(1, v + e)), S(u, max(0, v - e)));
  const n = nrm(cross(a, b)), w = typeof up === 'function' ? up(u, v) : up;
  return dot(n, w) < 0 ? [-n[0], -n[1], -n[2]] : n;
};

/** Collects the path: cuts, and links that back out along the tool, cross over and come in along the next axis. */
function pathOf({ out = 24 } = {}) {
  const P = [];
  let k = 1;
  const push = (p, a, r) => P.push({ p, a: nrm(a), r, k });
  return {
    P,
    stage(n) { k = n; return this; },
    cut(p, a) { push(p, a, false); return this; },
    run(pts, { lift = out, gap = 6 } = {}) { // one pass: [[tip, axis], …]
      if (!pts.length) return this;
      const [p0, a0] = pts[0], l = P[P.length - 1];
      if (!l) { push(add(p0, nrm(a0), 45), a0, true); push(add(p0, nrm(a0), 3), a0, true); } else if (len(sub(l.p, p0)) > gap) {
        const h = min(lift, 6 + len(sub(l.p, p0)));
        push(add(l.p, l.a, h), l.a, true);
        const A = add(l.p, l.a, h), B = add(p0, nrm(a0), h);
        for (let i = 1; i < 6; i++) push(mix(A, B, i / 6), mix(l.a, nrm(a0), i / 6), true);
        push(B, a0, true); push(add(p0, nrm(a0), 2), a0, true);
      }
      pts.forEach(([p, a]) => push(p, a, false));
      return this;
    },
    end(h = 45) { const l = P[P.length - 1]; push(add(l.p, l.a, h), l.a, true); return P; },
  };
}

/** Passes over a surface with a ball tool. `lean(n, t, u, v)` gives the tool axis from the normal and the direction of travel. */
function passes(b, S, N, { R, rows, cols = 40, along = 'u', zig = true, lean, from = 0, to = 1, c0 = 0, c1 = 1, opts }) {
  for (let i = 0; i < rows; i++) {
    const w = from + ((to - from) * i) / max(1, rows - 1), pts = [];
    for (let j = 0; j <= cols; j++) {
      const s = c0 + ((c1 - c0) * j) / cols, [u, v] = along === 'u' ? [s, w] : [w, s];
      const c = S(u, v), n = N(u, v), e = 0.01, [u2, v2] = along === 'u' ? [min(1, s + e), w] : [w, min(1, s + e)], [u1, v1] = along === 'u' ? [max(0, s - e), w] : [w, max(0, s - e)];
      const t = nrm(sub(S(u2, v2), S(u1, v1))), a = nrm(lean(n, t, u, v));
      pts.push([sub(add(c, n, R), [a[0] * R, a[1] * R, a[2] * R]), a]);
    }
    b.run(zig && i % 2 ? pts.reverse() : pts, opts);
  }
}
const leadSide = (lead, side) => (n, t) => add(add(n, t, tan(lead * D2)), cross(n, t), tan(side * D2));

// a rounded rectangle as a closed curve of u: point and outward normal
const rrect = (w, h, r) => {
  const a = w / 2 - r, b = h / 2 - r, L = [2 * a, (PI / 2) * r, 2 * b, (PI / 2) * r], per = 2 * (L[0] + L[1] + L[2] + L[3]);
  return (u) => {
    let s = (((u % 1) + 1) % 1) * per; // starts at the middle of nothing: bottom-left corner of the bottom edge, counter-clockwise
    const seq = [['l', -a, -b - r, 1, 0, L[0]], ['c', a, -b, -PI / 2, r, L[1]], ['l', a + r, -b, 0, 1, L[2]], ['c', a, b, 0, r, L[1]], ['l', a, b + r, -1, 0, L[0]], ['c', -a, b, PI / 2, r, L[1]], ['l', -a - r, b, 0, -1, L[2]], ['c', -a, -b, PI, r, L[1]]];
    for (const q of seq) {
      if (s <= q[5] + 1e-9) {
        if (q[0] === 'l') return { p: [q[1] + q[3] * s, q[2] + q[4] * s], n: [q[4], -q[3]] };
        const g = q[3] + s / (r || 1); return { p: [q[1] + r * cos(g), q[2] + r * sin(g)], n: [cos(g), sin(g)] };
      }
      s -= q[5];
    }
    return { p: [-a, -b - r], n: [0, -1] };
  };
};

// ───────────────────────────── the scenes (mm; the part stands on Z0)
const SC = {
  // an O-ring groove round a domed cover, the tool square to the face all the way
  'mx-curve'() {
    const S = (u, v) => { const x = (u - 0.5) * 104, y = (v - 0.5) * 76; return [x, y, 32 - 14 * (x / 52) ** 2 - 9 * (y / 38) ** 2]; };
    const C = (t) => { const a = t * 2 * PI, k = 1 + 0.13 * cos(3 * a); return [0.5 + 0.33 * k * cos(a), 0.5 + 0.33 * k * sin(a)]; };
    const N = normalOf(S), R = 3, dep = 2.6, line = Array.from({ length: 240 }, (_, i) => S(...C(i / 240)));
    const groove = (u, v) => {
      const p = S(u, v); let d = 1e9;
      for (const q of line) { const e = (q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2; if (e < d) d = e; }
      d = sqrt(d); return d < R ? add(p, N(u, v), -max(0, dep - R + sqrt(R * R - d * d))) : p;
    };
    const b = pathOf(), pts = [];
    for (let i = 0; i <= 180; i++) { const [u, v] = C(i / 180), n = N(u, v); pts.push([add(S(u, v), n, -dep), n]); }
    b.run(pts);
    return { tool: { R, L: 42, kind: 'ball' }, faces: [{ nu: 150, nv: 110, at: [S, groove] }], solids: [{ skirt: S }], chains: { line: (t) => S(...C(t)) }, path: b.end(), box: [104, 76, 40], reach: 0.3 };
  },
  // every sharp edge of a plate broken by a lollipop leaning 45° away from it
  'mx-deburr'() {
    const c = 1.7, H = 24, out = rrect(104, 70, 14), hole = (u) => { const a = -u * 2 * PI; return { p: [22 + 15 * cos(a), 15 * sin(a)], n: [-cos(a), -sin(a)] }; };
    const slot = (u) => { const q = rrect(26, 40, 9)(-u); return { p: [q.p[0] - 26, q.p[1]], n: [-q.n[0], -q.n[1]] }; };
    const strip = (E, k) => (u, v) => { const { p, n } = E(u), t = 1 - v; // v 0 top … 1 side
      const top = [p[0] - n[0] * c, p[1] - n[1] * c, H], side = [p[0], p[1], H - c], cor = [p[0], p[1], H];
      return v <= 0.5 ? mix(top, k ? mix(top, side, 0.5) : cor, v * 2) : mix(k ? mix(top, side, 0.5) : cor, side, (v - 0.5) * 2 + t * 0); };
    const b = pathOf(), R = 4;
    for (const E of [out, slot, hole]) {
      const pts = [];
      for (let i = 0; i <= 120; i++) { const { p, n } = E(i / 120), m = [p[0] - (n[0] * c) / 2, p[1] - (n[1] * c) / 2, H - c / 2], q = nrm([n[0], n[1], 1]), a = nrm([n[0] * 0.75, n[1] * 0.75, 1]); pts.push([add(add(m, q, R), a, -R), a]); }
      b.run(pts);
    }
    const faces = [out, slot, hole].map((E) => ({ nu: 160, nv: 4, wrap: true, at: [strip(E, 0), strip(E, 1)] }));
    return { tool: { R, L: 44, kind: 'lollipop' }, faces, solids: [{ plate: { out, holes: [slot, hole], H, inset: c } }], chains: { outer: (t) => [...out(t).p, H], slot: (t) => [...slot(t).p, H], hole: (t) => [...hole(t).p, H] }, path: b.end(), box: [104, 70, 30], reach: 1.2 };
  },
  // a drafted boss: the side of the tool takes the whole wall in one lap, roughing layer then finish
  'mx-swarf-milling'() {
    const lo = rrect(76, 50, 14), h = 32, z0 = 8, dr = tan(16 * D2) * h, R = 5;
    const wall = (o) => (u, v) => { const { p, n } = lo(u); const k = o - dr * v; return [p[0] + n[0] * k, p[1] + n[1] * k, z0 + h * v]; };
    const b = pathOf();
    [2.2, 0].forEach((o, i) => {
      b.stage(i + 1); const pts = [];
      for (let j = -4; j <= 168; j++) {
        const { p, n } = lo(j / 160), a = nrm([-n[0] * dr, -n[1] * dr, h]), wn = nrm([n[0] * h, n[1] * h, dr]);
        const off = o + (j < 0 ? -j * 2 : j > 162 ? (j - 162) * 2 : 0);
        pts.push([add([p[0] + n[0] * off, p[1] + n[1] * off, z0], wn, R), a]);
      }
      b.run(pts, { gap: 14 });
    });
    return { tool: { R, L: 58, kind: 'flat' }, faces: [{ nu: 150, nv: 14, wrap: true, at: [wall(4.4), wall(2.2), wall(0)] }], solids: [{ slab: [116, 90, z0] }, { cap: (u) => { const { p, n } = lo(u); return [p[0] - n[0] * dr, p[1] - n[1] * dr, z0 + h]; } }], path: b.end(), box: [116, 90, 40], reach: 0.6 };
  },
  // the older swarf on a twisted wall: the lean changes all the way along
  'mx-swarf'() {
    const R = 5, z0 = 8, h = 34, lo = (u) => [(u - 0.5) * 104, -6 + 9 * sin(u * PI * 1.6), z0], up = (u) => [(u - 0.5) * 104, 9 - 15 * u + 5 * sin(u * PI * 1.6), z0 + h];
    const N = normalOf((u, v) => mix(lo(u), up(u), v), [0, -1, 0]);
    const S = (o) => (u, v) => add(mix(lo(u), up(u), v), [0, -1, 0], o);
    const b = pathOf();
    [3, 0].forEach((o, i) => { b.stage(i + 1); const pts = []; for (let j = -4; j <= 64; j++) { const u = clamp(j / 60, 0, 1), a = nrm(sub(up(u), lo(u))), q = add(add(lo(u), [0, -1, 0], o), N(u, 0.2), R); pts.push([[q[0] + (j < 0 ? j * 2 : j > 60 ? (j - 60) * 2 : 0), q[1], q[2]], a]); } b.run(pts); });
    return { tool: { R, L: 60, kind: 'flat' }, faces: [{ nu: 90, nv: 16, at: [S(6), S(3), S(0)] }], solids: [{ slab: [104, 76, z0] }, { strip: [up, (u) => [(u - 0.5) * 104, 38, z0 + h]] }, { strip: [(u) => [(u - 0.5) * 104, 38, z0 + h], (u) => [(u - 0.5) * 104, 38, z0]] }, { strip: [(t) => mix(lo(0), up(0), t), (t) => [-52, 38, z0 + h * t]] }, { strip: [(t) => mix(lo(1), up(1), t), (t) => [52, 38, z0 + h * t]] }], chains: { lower: lo, upper: up }, path: b.end(), box: [104, 80, 44], reach: 0.6 };
  },
  // a blade finished with passes that morph from the root to the tip, the tool leaning away from the platform
  'mx-unified'() {
    const R = 4, z0 = 10, H = 46, th = (u) => 4.2 * sqrt(max(0, u * (1 - u))) * 2 + 0.6;
    const mid = (u, v) => { const x = (u - 0.5) * (84 - 18 * v), y = 10 * sin(u * PI) * (1 - 0.25 * v) - 5, tw = 26 * D2 * v; return [x * cos(tw) - y * sin(tw), x * sin(tw) + y * cos(tw), z0 + H * v]; };
    const side = (s) => (u, v) => { const p = mid(u, v), n = nrm(cross(sub(mid(min(1, u + 0.01), v), mid(max(0, u - 0.01), v)), Z)); return add(p, n, s * th(u) * (1 - 0.35 * v)); };
    const S = side(1), N = normalOf(S, [0, -1, 0.05]), b = pathOf();
    passes(b, S, N, { R, rows: 15, cols: 44, along: 'u', from: 0.97, to: 0.08, lean: (n, t, u, v) => add(add([0, 0, 1], n, 0.62 - 0.12 * v), t, 0.08) });
    const raw = (u, v) => add(S(u, v), N(u, v), 1.8);
    return { tool: { R, L: 56, kind: 'ball' }, faces: [{ nu: 90, nv: 60, at: [raw, S] }], solids: [{ slab: [112, 64, z0] }, { grid: side(-1), nu: 60, nv: 20 }, { strip: [(u) => side(1)(u, 1), (u) => side(-1)(u, 1)] }], chains: { tip: (t) => S(t, 1), root: (t) => S(t, 0) }, path: b.end(), box: [112, 72, 56], reach: 0.9 };
  },
  // flow lines along an S-shaped ramp, the tool square to the face with a small lead
  'mx-flow'() {
    const R = 5, S = (u, v) => { const x = (u - 0.5) * 108, y = (v - 0.5) * 62; return [x, y + 6 * sin(u * PI), 14 + 26 * smooth(u) + 4 * cos((v - 0.5) * PI)]; }, N = normalOf(S), b = pathOf();
    passes(b, S, N, { R, rows: 15, cols: 46, along: 'u', from: 0.01, to: 0.99, lean: leadSide(8, 0) });
    return { tool: { R, L: 50, kind: 'ball' }, faces: [{ nu: 96, nv: 60, at: [(u, v) => add(S(u, v), Z, 2), S] }], solids: [{ skirt: S }], path: b.end(), box: [108, 74, 46], reach: 1 };
  },
  // rings drawn on a simple shape and dropped on a dome with real details
  'mx-multisurface'() {
    const R = 4, hgt = (r, a) => 12 + 26 * sqrt(max(0, 1 - (r / 50) ** 2)) + (r < 40 ? 2.2 * smooth((cos(6 * a) - 0.35) * 3) * smooth((r - 14) / 5) * smooth((40 - r) / 5) : 0);
    const S = (u, v) => { const a = u * 2 * PI, r = 2 + 44 * v; return [r * cos(a), r * sin(a), hgt(r, a)]; }, b = pathOf();
    const soft = (u, v) => { const a = u * 2 * PI, r = 2 + 44 * v; return nrm([r * cos(a) / 34, r * sin(a) / 34, 1]); };
    const N = normalOf(S), pts = [];
    for (let i = 0; i <= 15 * 48; i++) { const t = i / (15 * 48), u = (t * 15) % 1, v = 0.02 + 0.97 * t, a = soft(u, v); pts.push([add(add(S(u, v), N(u, v), R), a, -R), a]); }
    b.run(pts, { gap: 1e9 });
    return { tool: { R, L: 48, kind: 'ball' }, faces: [{ nu: 144, nv: 48, wrap: true, at: [(u, v) => { const p = S(u, v); return [p[0], p[1], 14.6 + 26 * sqrt(max(0, 1 - (hypot(p[0], p[1]) / 50) ** 2)) + 1.4]; }, S] }], solids: [{ disc: { r: 46, z: 10.2, top: (a) => [46 * cos(a), 46 * sin(a), hgt(46, a)] } }], path: b.end(), box: [96, 96, 46], reach: 1.1 };
  },
  // a scanned shape: flat triangles, the tool leaning a little so the holder clears the tall side
  'mx-mesh'() {
    const R = 5, g = (x, y, a, b, c, s) => c * Math.exp(-((x - a) ** 2 + (y - b) ** 2) / (2 * s * s));
    const S = (u, v) => { const x = (u - 0.5) * 104, y = (v - 0.5) * 72; return [x, y, 12 + g(x, y, -22, 6, 26, 14) + g(x, y, 20, -10, 17, 12) + g(x, y, 32, 20, 9, 10) + 1.2 * sin(x * 0.35) * cos(y * 0.3)]; }, N = normalOf(S), b = pathOf(), A = nrm([0, -0.36, 1]);
    passes(b, S, N, { R, rows: 18, cols: 44, along: 'u', from: 0.01, to: 0.99, lean: () => A });
    return { tool: { R, L: 50, kind: 'ball' }, faces: [{ nu: 52, nv: 36, flat: true, at: [(u, v) => add(S(u, v), Z, 2.4), S] }], solids: [{ skirt: S }], path: b.end(), box: [104, 72, 42], reach: 1.4 };
  },
  // five locked tilts found for you: the top, then each side square to its slope
  'mx-auto32'() {
    const R = 7, B = [50, 38], H = 44, t = [26, 16], z0 = 8, zt = 36, b = pathOf({ out: 40 }), faces = [];
    const lay = 3;
    // the top
    const topS = (k) => (u, v) => [(u - 0.5) * 2 * mix([t[0], 0, 0], [t[0], 0, 0], 0)[0], (v - 0.5) * 2 * t[1], H - ((H - zt) * k) / 2];
    faces.push({ nu: 20, nv: 14, st: [1, 2], at: [topS(0), topS(1), topS(2)] });
    for (let k = 1; k <= 2; k++) { b.stage(k); for (let i = 0, y = -t[1]; y <= t[1] + 1; y += 9, i++) { const z = H - ((H - zt) * k) / 2, r = [[-t[0] - 6, y, z], [t[0] + 6, y, z]].map((p) => [p, Z]); b.run(i % 2 ? r.reverse() : r, { gap: 16 }); } }
    // four sides: from the block wall down to the slope, in layers along the slope's own normal
    [[1, 0], [0, 1], [-1, 0], [0, -1]].forEach(([nx, ny], f) => {
      const ax = nx ? 0 : 1, half = B[1 - ax], th = t[1 - ax], reach = B[ax], tr = t[ax], n = nrm([nx * (zt - z0), ny * (zt - z0), reach - tr]);
      const P = (s, v) => { const w = mix([half, 0, 0], [th, 0, 0], v)[0] * s, d = reach + (tr - reach) * v; return nx ? [nx * d, w * nx, z0 + (zt - z0) * v] : [-w * ny, ny * d, z0 + (zt - z0) * v]; };
      const raw = (s, v) => { const q = P(s, v), d = reach; const e = v < 0.5 ? 1 : 1; return nx ? [nx * mix([d, 0, 0], [tr, 0, 0], smooth((v - 0.55) / 0.45) * e)[0], q[1], z0 + (zt - z0) * min(1, v / 0.55)] : [q[0], ny * mix([d, 0, 0], [tr, 0, 0], smooth((v - 0.55) / 0.45))[0], z0 + (zt - z0) * min(1, v / 0.55)]; };
      const st = [2 + f * lay + 1, 2 + f * lay + 2, 2 + f * lay + 3];
      const at = [0, 1, 2, 3].map((k) => (u, v) => mix(raw(u * 2 - 1, v), P(u * 2 - 1, v), k / lay));
      faces.push({ nu: 24, nv: 18, at, st });
      const dir = sub(P(0, 1), P(0, 0)), L = len(dir), up = nrm(dir), depth = dot(sub(raw(0, 0.55), P(0, 0.55)), n);
      for (let k = 1; k <= lay; k++) {
        b.stage(2 + f * lay + k); const off = (depth * (lay - k)) / lay;
        for (let i = 0, s = R * 0.7; s < L + 3; s += R * 1.35, i++) {
          const v = clamp(s / L, 0, 1), w = (half + (th - half) * v) + 7, c = add(add(P(0, 0), up, s), n, off), e = nx ? [0, nx, 0] : [-ny, 0, 0];
          const r = [[add(c, e, -w), n], [add(c, e, w), n]]; b.run(i % 2 ? r.reverse() : r, { gap: 18 });
        }
      }
    });
    return { tool: { R, L: 52, kind: 'flat' }, faces, solids: [{ slab: [100, 76, z0] }], path: b.end(), box: [100, 76, 48], reach: 1.5, slow: 1.7 };
  },
  // a pocket whose floor follows the curved skin, the tool square to that floor
  'mx-pocketing'() {
    const R = 5, rad = 92, S = (u, v) => { const g = (u - 0.5) * 1.16, y = (v - 0.5) * 74; return [rad * sin(g), y, rad * cos(g) - 62]; }, N = (u) => { const g = (u - 0.5) * 1.16; return [sin(g), 0, cos(g)]; };
    const pw = 0.33, ph = 0.33, inside = (u, v, m = 0) => { const a = abs(u - 0.5) / pw, b2 = abs(v - 0.5) / ph; return (a ** 5 + b2 ** 5) ** 0.2 - 1 + m; };
    const dep = 11, at = (d) => (u, v) => { const s = inside(u, v); return add(S(u, v), N(u), -d * smooth(-s / 0.06)); }, b = pathOf();
    [dep / 2, dep].forEach((d, i) => {
      b.stage(i + 1); const pts = [];
      for (let j = 0; j <= 6.5 * 44; j++) { const t = j / (6.5 * 44), a = t * 6.5 * 2 * PI, r = min(1, 0.06 + t * 1.02) * 0.76, ca = cos(a), sa = sin(a), k = r / ((abs(ca) ** 5 + abs(sa) ** 5) ** 0.2), u = 0.5 + pw * k * ca, v = 0.5 + ph * k * sa; pts.push([add(S(u, v), N(u), -d), N(u)]); }
      b.run(pts, { gap: 8 });
    });
    return { tool: { R, L: 46, kind: 'flat' }, faces: [{ nu: 120, nv: 96, at: [S, at(dep / 2), at(dep)] }], solids: [{ skirt: S, z: 0 }], regions: { f0: (u, v) => { const q = inside(u, v); return q < -0.05 ? 'floor' : q < 0.004 ? 'wall' : 'skin'; } }, path: b.end(), box: [102, 74, 32], reach: 1 };
  },
  // a cam: rings round the axis while the part turns
  'mx-rotary'() {
    const R = 4, zc = 34, r = (x, a) => 15 + (abs(x + 18) < 11 ? 9 * smooth((cos(a) + 0.35) / 1.35) : abs(x - 18) < 11 ? 9 * smooth((cos(a - 2.2) + 0.35) / 1.35) : 0);
    const P = (o) => (u, v) => { const x = (v - 0.5) * 84, a = u * 2 * PI, q = r(x, a) + o; return [x, q * sin(a), zc + q * cos(a)]; }, b = pathOf(), S = P(0), pts = [];
    const turns = 24, n = 40;
    for (let i = 0; i <= turns * n; i++) { const t = i / (turns * n), x = (t - 0.5) * 80, a = t * turns * 2 * PI, q = max(r(x, a), r(x - 3, a), r(x + 3, a)); pts.push([[x, q * sin(a), zc + q * cos(a)], [0, sin(a), cos(a)]]); }
    b.run(pts, { gap: 1e9 }); void S;
    return { tool: { R, L: 48, kind: 'ball' }, faces: [{ nu: 90, nv: 84, wrap: true, at: [P(2.6), P(0)] }], solids: [{ shaft: { x0: 42, x1: 58, r: 15, zc } }, { shaft: { x0: -62, x1: -42, r: 15, zc } }, { chuck: { x: -62, zc } }], path: b.end(), box: [130, 60, 64], reach: 0.9, rot: 'A', piv: [0, 0, zc], slow: 0.55 };
  },
  // a screw roughed from bar in rings of depth
  'mx-rotary-advanced'() {
    const R = 5, zc = 34, R0 = 23, pitch = 30, core = 11, prof = (x, a) => { const f = (((x / pitch - a / (2 * PI)) % 1) + 1) % 1, d = abs(f - 0.5) * 2; return core + (R0 - 1 - core) * smooth((d - 0.42) / 0.34); };
    const rt = (x, a) => (abs(x) > 40 ? R0 - 1 : prof(x, a)), lv = [R0, 18.5, 14.5, core];
    const at = lv.map((L, k) => (u, v) => { const x = (v - 0.5) * 92, a = u * 2 * PI, q = k ? max(rt(x, a), L) : R0; return [x, q * sin(a), zc + q * cos(a)]; });
    const b = pathOf({ out: 14 });
    [1, 2, 3].forEach((k) => {
      b.stage(k);
      const wide = [0.13, 0.08, 0.04][k - 1];
      [-wide, 0, wide].forEach((o, m) => { const pts = []; for (let i = 0; i <= 110; i++) { const x = -36 + (72 * i) / 110, a = (x / pitch - 0.5 + o * (1.4)) * 2 * PI; pts.push([[x, lv[k] * sin(a), zc + lv[k] * cos(a)], [0, sin(a), cos(a)]]); } b.run(m % 2 ? pts.reverse() : pts); });
    });
    return { tool: { R, L: 50, kind: 'flat' }, faces: [{ nu: 96, nv: 110, wrap: true, at }], solids: [{ shaft: { x0: 46, x1: 58, r: 16, zc } }, { shaft: { x0: -62, x1: -46, r: 16, zc } }, { chuck: { x: -62, zc } }], path: b.end(), box: [130, 60, 64], reach: 1.4, rot: 'A', piv: [0, 0, zc], slow: 0.7 };
  },
  // a curved duct from both ends with a lollipop (cut open so you can look inside)
  'mx-port-expert'() { return port({ bend: 84, both: true, turns: 8 }); },
  'mx-port'() { return port({ bend: 44, both: false, turns: 11 }); },
  // one blade of a wheel, finished from the shroud down to the hub
  'mx-blade'() {
    const R = 2.6, n = 7, hub = (m) => { const r = 13 + 34 * m; return [r, 36 - 28 * sin(m * PI * 0.5) ** 1.1]; }, top = (m) => { const r = 22 + 25 * m; return [r, 44 - 26 * m ** 1.4]; };
    const wrap = (m) => (1 - m) ** 2 * 0.95, pt = (r, z, a) => [r * cos(a), r * sin(a), z];
    const blade = (i, o) => (u, v) => { const h = hub(u), t = top(u), r = h[0] + (t[0] - h[0]) * v, z = h[1] + (t[1] - h[1]) * v, a = (i / n) * 2 * PI - wrap(u) - 0.16 * v * (1 - u) + (o * (1 - 0.4 * v)) / r; return pt(r, z, a); };
    const S = blade(0, 1.3), N = normalOf(S, (u) => { const a = -wrap(u); return [-sin(a), cos(a), 0]; }), b = pathOf({ out: 30 });
    passes(b, S, N, { R, rows: 11, cols: 34, along: 'u', from: 0.98, to: 0.12, zig: true, c0: 0.02, c1: 0.98, lean: (q, t, u, v) => { const w = nrm(sub(S(u, 1), S(u, 0))); return add(w, q, 0.32); } });
    const solids = [{ grid: (u, v) => { const h = hub(v); return pt(h[0], h[1], u * 2 * PI); }, nu: 96, nv: 24 }, { disc: { r: 47, z: 0, top: (a) => pt(...hub(1), a) } }, { bore: { r: 13, z: 36, z1: 40 } }];
    for (let i = 0; i < n; i++) { if (i) solids.push({ grid: blade(i, 1.3), nu: 24, nv: 8 }); solids.push({ grid: blade(i, -1.3), nu: 24, nv: 8 }, { strip: [(u) => blade(i, 1.3)(u, 1), (u) => blade(i, -1.3)(u, 1)] }, { strip: [(v) => blade(i, 1.3)(1, v), (v) => blade(i, -1.3)(1, v)] }, { strip: [(v) => blade(i, 1.3)(0, v), (v) => blade(i, -1.3)(0, v)] }); }
    return { tool: { R, L: 44, kind: 'ball' }, faces: [{ nu: 60, nv: 30, at: [(u, v) => add(S(u, v), N(u, v), 1.2), S] }], solids, path: b.end(), box: [96, 96, 44], reach: 0.7, dir: [0.62, 0.66, 0.62] };
  },
  // a 3 axis Waterline leaned away from the wall, so a short tool reaches the bottom
  'mx-convert'() {
    const R = 4, E = rrect(78, 52, 14), H = 46, d = 38, dr = tan(5 * D2) * d;
    const wall = (o) => (u, v) => { const { p, n } = E(u), k = -(o + dr * (1 - v)); return [p[0] + n[0] * k, p[1] + n[1] * k, H - d + d * v]; }, b = pathOf({ out: 46 }), pts = [], rows = 13;
    for (let i = 0; i <= rows * 70; i++) { const t = i / (rows * 70), u = (t * rows) % 1, v = 0.98 - 0.9 * t, { n } = E(u), a = nrm([-n[0] * 0.33, -n[1] * 0.33, 1]), wn = nrm([-n[0], -n[1], dr / d]); pts.push([add(add(wall(0)(u, v), wn, R), a, -R), a]); }
    b.run(pts, { gap: 1e9 });
    return { tool: { R, L: 40, kind: 'ball' }, faces: [{ nu: 140, nv: 26, wrap: true, at: [wall(1.6), wall(0)] }], solids: [{ plate: { out: rrect(116, 88, 6), holes: [(u) => { const q = E(-u); return { p: q.p, n: q.n }; }], H, inset: 0, hollow: true } }, { slab: [96, 70, H - d] }], path: b.end(), box: [116, 88, 50], reach: 1 };
  },
};

function port({ bend, both, turns }) {
  const R = 7, rt = 15, rb = 58, B = bend * D2, z0 = 24;
  // the centre line: an arc in the XZ plane, both mouths looking up and out
  const c = (s) => { const g = (s - 0.5) * B; return [rb * sin(g) * 1.0, 0, z0 + rb * (1 - cos(g))]; }, tan0 = (s) => { const g = (s - 0.5) * B; return [cos(g), 0, sin(g)]; };
  const open = 200 * D2, a0 = PI / 2 - open / 2 - 0.45; // the near side is cut away
  const S = (q) => (u, v) => { const a = a0 + u * open, t = tan0(v), n = cross(t, [0, 1, 0]), o = [0, 1, 0]; const y = -cos(a + PI / 2) * q, w = sin(a + PI / 2) * q; const p = c(v); return [p[0] + o[0] * y - n[0] * w, p[1] + o[1] * y - n[1] * w, p[2] + o[2] * y - n[2] * w]; };
  const b = pathOf({ out: 10 }), run = (from, to, end) => {
    const pts = [], n = 34, m = add(c(end), tan0(end), end ? 34 : -34);
    for (let i = 0; i <= turns * n; i++) {
      const t = i / (turns * n), v = from + (to - from) * t, tri = abs((((t * turns) % 1) * 2) - 1), u = 0.04 + 0.92 * tri; // back and forth over the open shell
      const w = S(rt)(u, v), k = c(v), q = nrm(sub(k, w)), ctr = add(w, q, R), a = nrm(sub(m, ctr)); pts.push([add(ctr, a, -R), a]);
    }
    if (b.P.length) [36, 3].forEach((h) => b.P.push({ p: add(pts[0][0], pts[0][1], h), a: pts[0][1], r: true, k: 1 }));
    b.run(pts, { gap: 1e9 });
  };
  if (both) { run(0.03, 0.5, 0); const l = b.P[b.P.length - 1]; for (let i = 1; i <= 8; i++) b.P.push({ p: add(l.p, l.a, i * 12), a: l.a, r: true, k: 1 }); const m2 = tan0(1), s = add(c(1), m2, 60); b.P.push({ p: add([0, 0, 120], [0, 0, 0]), a: Z, r: true, k: 1 }, { p: s, a: m2, r: true, k: 1 }); run(0.97, 0.5, 1); } else run(0.03, 0.97, 0);
  return { tool: { R, L: both ? 62 : 74, kind: 'lollipop' }, faces: [{ nu: 60, nv: 80, at: [S(rt - 2), S(rt)] }], solids: [{ grid: S(rt + 6), nu: 48, nv: 40 }, { strip: [(v) => S(rt)(0, v), (v) => S(rt + 6)(0, v)] }, { strip: [(v) => S(rt)(1, v), (v) => S(rt + 6)(1, v)] }, { strip: [(u) => S(rt)(u, 0), (u) => S(rt + 6)(u, 0)] }, { strip: [(u) => S(rt)(u, 1), (u) => S(rt + 6)(u, 1)] }], chains: { mouth: (t) => S(rt)(t, 0), spine: c }, path: b.end(), box: [110, 44, 44], reach: 1.2, dir: [0.12, -0.8, 0.62], slow: 0.8, float: true };
}
export const mxScenes = Object.keys(SC);
export const mxScene = (id) => SC[id]();

// ───────────────────────────── geometry
export function gridGeo(T, f, nu, nv) {
  const pos = new Float32Array((nu + 1) * (nv + 1) * 3), idx = [];
  for (let j = 0, k = 0; j <= nv; j++) for (let i = 0; i <= nu; i++, k += 3) pos.set(f(i / nu, j / nv), k);
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + nu + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
const outline = (T, E, n, k = 0, Sh = T.Shape) => { const s = new Sh(); for (let i = 0; i <= n; i++) { const { p, n: q } = E(i / n); s[i ? 'lineTo' : 'moveTo'](p[0] - q[0] * k, p[1] - q[1] * k); } return s; };

export function solid(T, s, mat, dark) {
  const g = new T.Group(), put = (geo, m = mat) => { const o = new T.Mesh(geo, m); g.add(o); return o; };
  if (s.slab) { const [x, y, z] = s.slab; const b = new T.BoxGeometry(x, y, z); b.translate(0, 0, z / 2 - 0.02); put(b); }
  if (s.grid) put(gridGeo(T, s.grid, s.nu, s.nv));
  if (s.strip) put(gridGeo(T, (u, v) => mix(s.strip[0](u), s.strip[1](u), v), 60, 1));
  if (s.skirt) { const S = s.skirt; [(t) => S(t, 0), (t) => S(1, t), (t) => S(1 - t, 1), (t) => S(0, 1 - t)].forEach((e) => put(gridGeo(T, (u, v) => { const p = e(u); return [p[0], p[1], p[2] * (1 - v)]; }, 60, 1))); }
  if (s.cap) { const n = 160, pos = [], c = [0, 0, s.cap(0)[2]]; for (let i = 0; i < n; i++) pos.push(...c, ...s.cap(i / n), ...s.cap((i + 1) / n)); const q = new T.BufferGeometry(); q.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); q.computeVertexNormals(); put(q); }
  if (s.disc) { const { r, z, top } = s.disc; put(gridGeo(T, (u, v) => { const a = u * 2 * PI, p = top(a); return v < 1 ? p : [r * cos(a), r * sin(a), 0]; }, 96, 1)); void z; }
  if (s.bore) { const { r, z, z1 } = s.bore; put(gridGeo(T, (u, v) => { const a = u * 2 * PI, q = v < 0.5 ? r : r * 0.55, h = v < 0.5 ? mix([z, 0, 0], [z1, 0, 0], v * 2)[0] : z1; return [q * cos(a), q * sin(a), v === 1 ? z1 : h]; }, 64, 2)); }
  if (s.plate) {
    const { out, holes, H, inset, hollow } = s.plate, sh = outline(T, out, 160, inset); holes.forEach((h) => sh.holes.push(outline(T, h, 120, inset, T.Path)));
    const top = new T.ShapeGeometry(sh, 1); top.translate(0, 0, H); put(top);
    [out, ...(hollow ? [] : holes)].forEach((E) => put(gridGeo(T, (u, v) => { const { p } = E(u); return [p[0], p[1], (H - inset) * (1 - v)]; }, 160, 1)));
    if (!hollow) { const bot = new T.ShapeGeometry(outline(T, out, 80), 1); put(bot); }
  }
  if (s.shaft) { const { x0, x1, r, zc } = s.shaft, c = new T.CylinderGeometry(r, r, abs(x1 - x0), 64); c.rotateZ(PI / 2); c.translate((x0 + x1) / 2, 0, zc); put(c); }
  if (s.chuck) {
    const { x, zc } = s.chuck, body = new T.CylinderGeometry(28, 28, 16, 64); body.rotateZ(PI / 2); body.translate(x - 10, 0, zc); put(body, dark);
    for (let k = 0; k < 3; k++) { const j = new T.BoxGeometry(16, 9, 13); j.translate(x + 2, 0, 21); const m = put(j, dark); m.position.set(0, 0, zc); m.rotation.x = (k / 3) * 2 * PI; }
  }
  return g;
}

/** A tool on its holder. The lollipop has a ball on a thin neck. */
function makeTool(T, { R, L, kind }) {
  let g;
  if (kind === 'lollipop') {
    g = new T.Group(); const coat = new T.MeshStandardMaterial({ color: 0x3a3d4a, metalness: 0.7, roughness: 0.3 }), sh = new T.MeshStandardMaterial({ color: 0xd5dbe1, metalness: 0.95, roughness: 0.18 });
    const s = new T.SphereGeometry(R * 0.98, 40, 28); s.translate(0, 0, R); g.add(new T.Mesh(s, coat));
    const c = new T.CylinderGeometry(R * 0.52, R * 0.45, L - R, 32); c.rotateX(PI / 2); c.translate(0, 0, R + (L - R) / 2); g.add(new T.Mesh(c, sh));
  } else g = endMill(T, { R, L, flute: min(L * 0.55, max(R * 4.4, 14)), kind, z: 3 });
  g.add(colletChuck(T, { bore: min(max(R, 3), 8) * (kind === 'lollipop' ? 0.55 : 1), at: L, scale: max(0.62, min(1.1, R / 5)) }));
  return g;
}

// A and C of a table-table machine that bring the tool axis upright: C turns it into the YZ plane, A tilts it up.
export function tableAngles(path, rot) {
  let A = 0, C = 0; const out = [];
  const near = (v, ref) => { while (v - ref > PI) v -= 2 * PI; while (v - ref < -PI) v += 2 * PI; return v; };
  for (const { a } of path) {
    if (rot === 'A') { A = near(atan2(a[1], a[2]), A); C = 0; }
    else { const s = hypot(a[0], a[1]); if (s > 0.012) C = near(PI / 2 - atan2(a[1], a[0]), C); A = atan2(s, a[2]); }
    out.push([A, C]);
  }
  return out;
}

const RAPID = 15000, SPEEDS = [1, 2, 4, 0.5];
const I = {
  pause: '<svg viewBox="0 0 16 16" aria-hidden="true"><rect x="3.6" y="2.6" width="3" height="10.8" rx="1"/><rect x="9.4" y="2.6" width="3" height="10.8" rx="1"/></svg>',
  play: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4.6 2.9v10.2c0 .6.7 1 1.2.7l8-5.1c.5-.3.5-1 0-1.4l-8-5.1c-.5-.3-1.2.1-1.2.7z"/></svg>',
  restart: '<svg viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M3.3 6.2A5 5 0 1 1 3 9.4"/><path d="M2.6 2.8v3.6h3.6"/></svg>',
};

export async function mountMx(el, kind, { autoRotate = true, onTick = null, clean = false, table = false } = {}) {
  const sc = SC[kind](), info = backplot(kind), P = sc.path;
  const bx = sc.box, mid = [0, 0, bx[2] * 0.5], size = hypot(bx[0], bx[1], bx[2] * 1.5);
  let T;
  const st = await createStage(el, { fit: () => new T.Box3(new T.Vector3(-bx[0] / 2, -bx[1] / 2, 0), new T.Vector3(bx[0] / 2, bx[1] / 2, bx[2] + 30)), onTheme: () => applyColors(), exposure: 1, viewBar: false });
  T = st.T;
  const { scene, camera, controls } = st, c = (n) => cssVar(n, el);
  const partMat = st.materials.metal(0xc5ccd4, { roughness: 0.32, side: T.DoubleSide }), dark = new T.MeshStandardMaterial({ color: 0x3a3f46, metalness: 0.8, roughness: 0.4 });
  const cutMat = st.materials.metal(0xffffff, { roughness: 0.3, vertexColors: true, side: T.DoubleSide }), flatMat = st.materials.metal(0xffffff, { roughness: 0.36, vertexColors: true, side: T.DoubleSide, flatShading: true });
  // the part and everything that turns with the table
  const part = new T.Group(), swing = new T.Group(); swing.add(part); scene.add(swing);
  sc.solids.forEach((s) => part.add(solid(T, s, partMat, dark)));

  // when is each point of the machined faces reached? the first pass that comes close enough decides
  const cuts = [], times = [0];
  const seg = []; let total = 0, realTotal = 0, feedIdx = 0; const slow = sc.slow || 1;
  for (let i = 1; i < P.length; i++) {
    const a = P[i - 1], b = P[i], l = len(sub(b.p, a.p)), da = Math.acos(clamp(dot(a.a, b.a), -1, 1));
    const dur = max(l / (b.r ? 190 : 62 * slow), da / 2.2, 1e-4), real = (l / (b.r ? RAPID : info.f)) * 60 + 1e-6;
    seg.push({ a, b, i, dur, start: total, done: feedIdx, real, realStart: realTotal }); if (!b.r) feedIdx++;
    total += dur; realTotal += real; times.push(total);
  }
  const { R, L } = sc.tool, fl = sc.tool.kind === 'lollipop' ? R : L * 0.72;
  const faces = sc.faces.map((f) => {
    const nu = f.nu, nv = f.nv, N = (nu + 1) * (nv + 1), n = f.at.length - 1, st0 = f.st || f.at.slice(1).map((_, i) => i + 1);
    const lv = f.at.map((g) => { const q = new Float32Array(N * 3); for (let j = 0, k = 0; j <= nv; j++) for (let i = 0; i <= nu; i++, k += 3) q.set(g(i / nu, j / nv), k); return q; });
    const ev = [];
    for (let s = 1; s <= n; s++) {
      const pi = []; P.forEach((q, i) => { if (!q.r && q.k === st0[s - 1]) pi.push(i); });
      const to = lv[s], lim = R + sc.reach, tm = new Float32Array(N).fill(-1);
      for (let v = 0; v < N; v++) {
        const x = to[v * 3], y = to[v * 3 + 1], z = to[v * 3 + 2]; let best = 1e9, bi = pi[0] ?? 0;
        if (abs(x - lv[s - 1][v * 3]) + abs(y - lv[s - 1][v * 3 + 1]) + abs(z - lv[s - 1][v * 3 + 2]) < 1e-3) continue; // never touched
        for (const i of pi) { // distance from the point to the cutting part of the tool
          const { p, a } = P[i], dx = x - p[0], dy = y - p[1], dz = z - p[2], h = dx * a[0] + dy * a[1] + dz * a[2], t = h < R ? R : h > fl ? fl : h, qx = dx - a[0] * t, qy = dy - a[1] * t, qz = dz - a[2] * t;
          const d = sc.tool.kind === 'flat' && h < R ? max(sqrt(max(0, dx * dx + dy * dy + dz * dz - h * h)), R - h) : sqrt(qx * qx + qy * qy + qz * qz);
          if (d < lim) { best = d; bi = i; break; }
          if (d < best) { best = d; bi = i; }
        }
        tm[v] = times[bi];
      }
      for (let v = 0; v < N; v++) if (tm[v] >= 0) ev.push([tm[v], v, s]);
    }
    ev.sort((a, b) => a[0] - b[0]);
    const geo = gridGeo(T, f.at[0], nu, nv), col = new Float32Array(N * 3); geo.setAttribute('color', new T.BufferAttribute(col, 3));
    const o = new T.Mesh(geo, f.flat ? flatMat : cutMat); part.add(o);
    // the step between raw and finished at the open edges, so the metal still on has a thickness
    const fin = lv[n], ring = []; for (let i = 0; i <= nu; i++) ring.push(i); if (!f.wrap) { for (let j = 1; j <= nv; j++) ring.push(j * (nu + 1) + nu); for (let i = nu - 1; i >= 0; i--) ring.push(nv * (nu + 1) + i); for (let j = nv - 1; j >= 0; j--) ring.push(j * (nu + 1)); }
    const rings = f.wrap ? [ring, ring.map((i) => nv * (nu + 1) + i)] : [ring];
    const sk = rings.map((r) => { const g = new T.BufferGeometry(), p = new Float32Array(r.length * 6), id = []; r.forEach((v, i) => { p.set(fin.subarray(v * 3, v * 3 + 3), i * 6 + 3); if (i) id.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2, i * 2 - 1, i * 2 + 1); }); g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setIndex(id); part.add(new T.Mesh(g, partMat)); return { g, r }; });
    return { geo, lv, ev, at: 0, N, sk, n, state: new Uint8Array(N) };
  });
  let raw = [0.3, 0.32, 0.35], done = [0.9, 0.93, 0.96];
  const applyFace = (f, t, force) => {
    const pos = f.geo.attributes.position, col = f.geo.attributes.color; let hit = force;
    if (force) { f.at = 0; f.state.fill(0); pos.array.set(f.lv[0]); for (let v = 0; v < f.N; v++) col.array.set(raw, v * 3); }
    while (f.at < f.ev.length && f.ev[f.at][0] <= t) { const [, v, s] = f.ev[f.at++]; if (s <= f.state[v]) continue; f.state[v] = s; pos.array.set(f.lv[s].subarray(v * 3, v * 3 + 3), v * 3); const k = s / f.n; col.array.set([0, 1, 2].map((q) => raw[q] + (done[q] - raw[q]) * k), v * 3); hit = true; }
    if (!hit) return 0;
    f.sk.forEach(({ g, r }) => { const p = g.attributes.position; r.forEach((v, i) => p.array.set(pos.array.subarray(v * 3, v * 3 + 3), i * 6)); p.needsUpdate = true; g.computeVertexNormals(); });
    pos.needsUpdate = true; col.needsUpdate = true; f.geo.computeVertexNormals(); f.geo.computeBoundingSphere(); return 1;
  };

  // the toolpath turns with the part
  const feedSegs = [], rapidSegs = [], axes = [];
  for (let i = 1; i < P.length; i++) (P[i].r ? rapidSegs : feedSegs).push(...P[i - 1].p, ...P[i].p);
  P.forEach((q, i) => { if (!q.r && i % max(3, Math.round(P.length / 56)) === 0) axes.push(...q.p, ...add(q.p, q.a, 9)); });
  const full = st.fatLines(feedSegs, { width: 1.3, opacity: 0.35 }), rapid = st.fatLines(rapidSegs, { width: 1.5, dashed: true, dash: 2.5, gap: 2 }), trail = st.fatLines(feedSegs, { width: 2.6 }), ax = st.fatLines(axes, { width: 1.2, opacity: 0.55 });
  trail.geometry.instanceCount = 0; part.add(full, rapid, trail); if (!clean) part.add(ax);
  const tool = makeTool(T, sc.tool); swing.add(tool);
  full.visible = trail.visible = rapid.visible = ax.visible = false;
  const shadow = st.contactShadow(new T.Box3().setFromObject(part), { spread: 1.4, from: part, opacity: sc.piv || sc.float ? 0.28 : 0.5 }); scene.add(shadow);
  full.visible = trail.visible = rapid.visible = ax.visible = true;
  const applyColors = () => {
    const d = isDarkTheme(); raw = d ? [0.09, 0.1, 0.115] : [0.25, 0.27, 0.3]; done = d ? [0.6, 0.65, 0.7] : [0.93, 0.95, 0.97];
    full.material.color.set(c('--feed')); trail.material.color.set(c('--feed')); rapid.material.color.set(c('--rapid')); ax.material.color.set(c('--rapid'));
    faces.forEach((f) => applyFace(f, clock, true)); st.invalidate();
  };

  const ang = tableAngles(P, sc.rot), q = new T.Quaternion(), zv = new T.Vector3(0, 0, 1), av = new T.Vector3(), piv = sc.piv || [0, 0, 0];
  let onTable = table, blend = table ? 1 : 0, lastT = -1, lastTick = 0, load = 0, clock = 0;
  const place = (t, dt = 0) => {
    if (t < lastT - 1e-6) faces.forEach((f) => applyFace(f, t, true)); lastT = t;
    let lo = 0, hi = seg.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (seg[m].start + seg[m].dur <= t) lo = m + 1; else hi = m; }
    const s = seg[lo], k = clamp((t - s.start) / s.dur, 0, 1), p = mix(s.a.p, s.b.p, k), a = nrm(mix(s.a.a, s.b.a, k));
    tool.position.set(...p); av.set(...a); tool.quaternion.setFromUnitVectors(zv, av).multiply(q.setFromAxisAngle(zv, spin));
    trail.geometry.instanceCount = s.done + (s.b.r ? 0 : k > 0.999 ? 1 : 0);
    let got = 0; faces.forEach((f) => { got += applyFace(f, t, false); });
    load += ((dt > 0 && got && !s.b.r ? 0.55 + 0.2 * sin(t * 3) : 0) - load) * 0.15;
    const A = ang[s.i - 1][0] + (ang[s.i][0] - ang[s.i - 1][0]) * k, C = ang[s.i - 1][1] + (ang[s.i][1] - ang[s.i - 1][1]) * k;
    // the table's view: turn part and tool together until the tool stands upright
    swing.position.set(0, 0, 0); swing.rotation.set(A * blend, 0, 0); swing.updateMatrix();
    const rz = new T.Matrix4().makeRotationZ(C * blend), rx = new T.Matrix4().makeRotationX(A * blend), m = new T.Matrix4().makeTranslation(...piv).multiply(rx).multiply(rz).multiply(new T.Matrix4().makeTranslation(-piv[0], -piv[1], -piv[2]));
    swing.matrixAutoUpdate = false; swing.matrix.copy(m); swing.matrixWorldNeedsUpdate = true; shadow.visible = blend < 0.02;
    if (onTick) { const now = performance.now(); if (now - lastTick > 70 || dt === 0) { lastTick = now; onTick({ x: p[0], y: p[1], z: p[2] - bx[2], a: A / D2, c: C / D2, tilt: Math.acos(clamp(a[2], -1, 1)) / D2, rapid: !!s.b.r, block: lo, to: [s.b.p[0], s.b.p[1], s.b.p[2] - bx[2]], toA: ang[s.i][0] / D2, toC: ang[s.i][1] / D2, blocks: seg.length, prog: min(1, t / total), time: s.realStart + s.real * k, total: realTotal, vol: 0, load }); } }
  };
  let spin = 0;

  // camera
  const dir = nrm(sc.dir || [0.56, -0.72, 0.6]), dist = size * 1.95;
  controls.target.set(...mid); camera.position.set(mid[0] + dir[0] * dist, mid[1] + dir[1] * dist, mid[2] + dir[2] * dist); controls.update();
  applyColors();
  const motion = !reducedMotion(); let auto = autoRotate && motion && !sc.dir; controls.addEventListener('start', () => { auto = false; });

  let playing = motion, speed = 1, running = false;
  const frame = (now, dt) => {
    let more = false;
    const want = onTable ? 1 : 0; if (abs(want - blend) > 1e-3) { blend += clamp(want - blend, -dt / 0.7, dt / 0.7); more = true; }
    if (playing) { if (auto && !onTable) controls.rotate(dt * 0.1, 0); clock += dt * speed; spin -= dt * 22 * min(speed, 2); if (clock >= total) { clock = total; playing = false; sync(); } more = more || playing; }
    place(clock, dt); if (!more) running = false; return more;
  };
  const run = () => { if (!running) { running = true; st.animate(frame); } };
  const seek = (f) => { clock = clamp(f, 0, 1) * total; place(clock, 0); st.invalidate(); };
  const ctl = document.createElement('div'); ctl.className = 'bp-ctl'; ctl.setAttribute('role', 'group'); ctl.setAttribute('aria-label', 'Backplot controls');
  ctl.innerHTML = `<button type="button" class="bp-btn" data-bp="play"></button><button type="button" class="bp-btn" data-bp="restart" aria-label="Restart" title="Restart">${I.restart}</button><button type="button" class="bp-btn bp-speed" data-bp="speed" aria-label="Speed 1×" title="Speed">1×</button><button type="button" class="bp-btn bp-table" data-bp="table" aria-pressed="${table}" title="See it the way a table-table machine does it: the spindle stands still, the table moves">Table turns</button>`;
  el.append(ctl);
  const pb = ctl.querySelector('[data-bp="play"]'), sync = () => { pb.innerHTML = playing ? I.pause : I.play; pb.setAttribute('aria-label', playing ? 'Pause' : 'Play'); pb.title = playing ? 'Pause' : 'Play'; ctl.classList.toggle('is-paused', !playing); };
  ctl.addEventListener('click', (e) => {
    const b = e.target.closest('[data-bp]'); if (!b) return; const a = b.dataset.bp;
    if (a === 'play') { playing = !playing; if (playing && clock >= total) clock = 0; }
    else if (a === 'restart') { clock = 0; place(0, 0); playing = true; }
    else if (a === 'table') { onTable = !onTable; b.setAttribute('aria-pressed', String(onTable)); if (reducedMotion()) { blend = onTable ? 1 : 0; place(clock, 0); } else run(); }
    else { speed = SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length]; const l = (speed === 0.5 ? '½' : speed) + '×'; b.textContent = l; b.setAttribute('aria-label', 'Speed ' + l); }
    if (playing) run(); sync(); st.invalidate();
  });
  sync();
  const bar = el.closest('.screen')?.querySelector('.dro-prog'); let drag = false, was = false;
  const at = (e) => { const r = bar.getBoundingClientRect(); return (e.clientX - r.left) / r.width; };
  const onDown = (e) => { drag = true; was = playing; playing = false; bar.setPointerCapture?.(e.pointerId); bar.classList.add('is-drag'); seek(at(e)); sync(); }, onMove = (e) => { if (drag) seek(at(e)); }, onUp = () => { if (!drag) return; drag = false; bar.classList.remove('is-drag'); if (was) { playing = true; run(); } sync(); };
  if (bar) { bar.addEventListener('pointerdown', onDown); bar.addEventListener('pointermove', onMove); bar.addEventListener('pointerup', onUp); bar.addEventListener('pointercancel', onUp); }
  if (playing) run(); else { clock = total; place(total, 0); st.invalidate(); }
  const dispose = () => { if (bar) { bar.removeEventListener('pointerdown', onDown); bar.removeEventListener('pointermove', onMove); bar.removeEventListener('pointerup', onUp); bar.removeEventListener('pointercancel', onUp); } ctl.remove(); st.dispose(); };
  dispose.still = (f, tbl) => { playing = false; if (tbl != null) { onTable = tbl; blend = tbl ? 1 : 0; } seek(f); sync(); st.invalidate(); };
  return dispose;
}
