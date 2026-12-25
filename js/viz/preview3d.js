// 3D operation previews: stock, finished part, toolpath (blue feed, amber rapid)
// and a tool running along it. Three.js is loaded lazily the first time a
// preview is shown so the rest of the site stays light.

import { createStage, endMill, cssVar, reducedMotion, isDarkTheme, three } from './stage3d.js';
import { createVerify, createChips, colletChuck, heightsFromObject, dilate } from './verify.js';
import { backplot } from '../data/backplots.js';
import { scenes3d } from './scenes3d.js';
let THREE = null;
async function load() { THREE = await three(); }

const css = (name, el = document.documentElement) => getComputedStyle(el).getPropertyValue(name).trim() || '#888';
const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---- geometry helpers (mm, Z up) ---------------------------------------
const STOCK = { x: 100, y: 70, z: 25 };

function roundedRect(path, cx, cy, w, h, r, ccw = true) {
  const x = cx - w / 2, y = cy - h / 2;
  r = Math.min(r, w / 2, h / 2);
  if (ccw) {
    path.moveTo(x + r, y);
    path.lineTo(x + w - r, y); path.absarc(x + w - r, y + r, r, -Math.PI / 2, 0, false);
    path.lineTo(x + w, y + h - r); path.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2, false);
    path.lineTo(x + r, y + h); path.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI, false);
    path.lineTo(x, y + r); path.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5, false);
  } else {
    path.moveTo(x + r, y);
    path.absarc(x + r, y + r, r, Math.PI * 1.5, Math.PI, true); path.lineTo(x, y + h - r);
    path.absarc(x + r, y + h - r, r, Math.PI, Math.PI / 2, true); path.lineTo(x + w - r, y + h);
    path.absarc(x + w - r, y + h - r, r, Math.PI / 2, 0, true); path.lineTo(x + w, y + r);
    path.absarc(x + w - r, y + r, r, 0, -Math.PI / 2, true); path.lineTo(x + r, y);
  }
  return path;
}

// Points around a rounded rectangle (closed), starting mid bottom edge, CW or CCW.
function rrPoints(cx, cy, w, h, r, z, ccw = true, seg = 10) {
  r = Math.max(0, Math.min(r, w / 2, h / 2));
  const x0 = cx - w / 2, y0 = cy - h / 2, x1 = cx + w / 2, y1 = cy + h / 2;
  const pts = [];
  const arc = (ax, ay, a0, a1) => { for (let i = 0; i <= seg; i++) { const a = a0 + ((a1 - a0) * i) / seg; pts.push([ax + r * Math.cos(a), ay + r * Math.sin(a), z]); } };
  pts.push([cx, y0, z]);
  arc(x1 - r, y0 + r, -Math.PI / 2, 0);
  arc(x1 - r, y1 - r, 0, Math.PI / 2);
  arc(x0 + r, y1 - r, Math.PI / 2, Math.PI);
  arc(x0 + r, y0 + r, Math.PI, Math.PI * 1.5);
  pts.push([cx, y0, z]);
  return ccw ? pts : pts.reverse();
}

const helixPts = (cx, cy, r, z0, z1, pitch, ccw = true, seg = 36) => {
  const turns = Math.abs(z1 - z0) / pitch;
  const n = Math.max(2, Math.ceil(turns * seg));
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const f = i / n, a = (ccw ? 1 : -1) * f * turns * Math.PI * 2;
    pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a), z0 + (z1 - z0) * f]);
  }
  return pts;
};
// angle of the last point around a centre (so a circle can start where a helix stopped)
const angleOf = (p, x, y) => Math.atan2(p[1] - y, p[0] - x);
const circlePts = (cx, cy, r, z, ccw = true, seg = 48, a0 = 0) => {
  const pts = [];
  for (let i = 0; i <= seg; i++) { const a = a0 + (ccw ? 1 : -1) * (i / seg) * Math.PI * 2; pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a), z]); }
  return pts;
};

// A path is built with a small builder that marks rapid vs feed moves (and can tag points).
function builder() {
  const p = [];
  return {
    rapid(x, y, z) { p.push([x, y, z, 1]); return this; },
    feed(x, y, z) { p.push([x, y, z, 0]); return this; },
    feedPts(pts, tag) { for (const q of pts) p.push(tag ? [q[0], q[1], q[2], 0, tag] : [q[0], q[1], q[2], 0]); return this; },
    pts: p,
  };
}

const cx = STOCK.x / 2, cy = STOCK.y / 2;
const SAFE = 40;

// Every scene: { toolR, toolH, path: [[x,y,z,rapid?,tag?]...], part(T), draw, cut, start, startPart(T), feed }
//   draw: how the tool looks (flat, ball, chamfer, drill, face, thread)   cut: its profile in the stock
//   start: block (default) | skin (the part grown by `skin` mm) | part (startPart, or part) | finish (part + 0.7)
//   feed: animation speed along feed moves, mm/s of screen time (rapids run at 160)
const scenes = {
  facing() {
    const R = 25, top = STOCK.z, cut = top - 1;
    const b = builder();
    const y0 = -R * 0.6, y1 = STOCK.y + R * 0.6, step = (y1 - y0) / Math.ceil((y1 - y0) / (R * 1.4));
    b.rapid(-R - 4, y0, SAFE).rapid(-R - 4, y0, cut + 2).feed(-R - 4, y0, cut);
    for (let y = y0; y <= y1 + 0.01; y += step) {
      b.feed(-R - 4, y, cut).feed(STOCK.x + R + 4, y, cut);
      if (y + step <= y1 + 0.01) b.rapid(STOCK.x + R + 4, y, cut + 2).rapid(-R - 4, y + step, cut + 2).feed(-R - 4, y + step, cut);
    }
    b.rapid(STOCK.x + R + 4, y1, SAFE);
    return { toolR: R, toolH: 30, draw: 'face', path: b.pts, part: (T) => box(T, STOCK.x, STOCK.y, cut) };
  },
  contour() {
    // A boss left 4 mm over by roughing, finished with 3 depth cuts down to the floor at Z-20.
    const R = 5, w = 70, h = 46, rc = 6, ztop = STOCK.z, floor = 5;
    const b = builder();
    const levels = [19, 12, floor];
    const sx = cx, sy = cy - h / 2 - R, lc = sy - 10;
    b.rapid(sx + 10, lc, SAFE);
    levels.forEach((z, i) => {
      const arc = (a0, a1) => { for (let k = 0; k <= 8; k++) { const a = a0 + ((a1 - a0) * k) / 8; b.feed(sx + 10 * Math.cos(a), lc + 10 * Math.sin(a), z); } };
      if (i === 0) b.rapid(sx + 10, lc, ztop + 2);
      b.feed(sx + 10, lc, z);
      arc(0, Math.PI / 2); // tangent arc lead-in
      b.feedPts(rrPoints(cx, cy, w + 2 * R, h + 2 * R, rc + R, z, false)); // clockwise round the outside = climb
      arc(Math.PI / 2, Math.PI); // arc lead-out
      if (i < levels.length - 1) b.rapid(sx - 10, lc, z + 2).rapid(sx + 10, lc, z + 2);
    });
    b.rapid(sx - 10, lc, SAFE);
    return { toolR: R, toolH: 35, path: b.pts, start: 'skin', skin: 4, part: (T) => boss(T, w, h, rc, floor) };
  },
  'dynamic-contour'() {
    // Same boss left 8 mm over: full-depth passes that step 2 mm in toward the wall each time round.
    const R = 5, w = 70, h = 46, rc = 6, floor = 5, z = floor;
    const b = builder();
    const offs = [6, 4, 2, 0];
    const y = (o) => cy - h / 2 - R - o;
    b.rapid(cx, y(offs[0]) - 14, SAFE).rapid(cx, y(offs[0]) - 14, STOCK.z + 2).feed(cx, y(offs[0]) - 14, z);
    offs.forEach((o, i) => {
      // step in on a small arc, once round climbing, then on to the next offset
      const y0 = y(o), ys = i === 0 ? y0 - 14 : y(offs[i - 1]);
      for (let k = 1; k <= 8; k++) { const t = k / 8; b.feed(cx + 3 * Math.sin(t * Math.PI), ys + (y0 - ys) * t, z); }
      b.feedPts(rrPoints(cx, cy, w + 2 * (R + o), h + 2 * (R + o), rc + R + o, z, false));
    });
    b.feed(cx - 6, y(0) - 8, z).rapid(cx - 6, y(0) - 8, SAFE);
    return { toolR: R, toolH: 40, feed: 80, path: b.pts, start: 'skin', skin: 8, part: (T) => boss(T, w, h, rc, floor) };
  },
  pocket() {
    const R = 5, w = 64, h = 40, rc = 6, depth = 12, zf = STOCK.z - depth;
    const b = builder();
    b.rapid(cx, cy, SAFE).rapid(cx, cy, STOCK.z + 2);
    const levels = [STOCK.z - 6, zf];
    let zPrev = STOCK.z;
    for (const z of levels) {
      b.feedPts(helixPts(cx, cy, 3, zPrev + 0.5, z, 1.2));
      const offs = [];
      const W2 = w - 2 * R, H2 = h - 2 * R;
      for (let o = 0; H2 - 2 * o * 6 > 0; o++) offs.unshift([W2 - 2 * o * 6, H2 - 2 * o * 6, o]);
      for (const [ww, hh, o] of offs) b.feedPts(rrPoints(cx, cy, ww, hh, Math.max(0.5, rc - R - o * 6), z, true));
      b.rapid(cx, cy - (h - 2 * R) / 2, z + 1).rapid(cx, cy, z + 1);
      zPrev = z;
    }
    b.rapid(cx, cy, SAFE);
    return {
      toolR: R, toolH: 35, path: b.pts,
      part: (T) => blockWith(T, (s) => s.holes.push(roundedRect(new T.Path(), cx, cy, w, h, rc, false)), depth),
    };
  },
  area() {
    // Area Mill: the same pocket at full depth. Helix down, then one spiral that morphs from the
    // helix circle out to the wall, so the tool never buries itself in a corner.
    const R = 5, w = 64, h = 40, rc = 6, depth = 12, zf = STOCK.z - depth, rh = 3.5;
    const b = builder();
    b.rapid(cx + rh, cy, SAFE).rapid(cx + rh, cy, STOCK.z + 2);
    b.feedPts(helixPts(cx, cy, rh, STOCK.z + 0.5, zf, 1.5));
    const a0 = angleOf(b.pts.at(-1), cx, cy);
    const ax = w / 2 - R, ay = h / 2 - R, r = Math.max(0.5, rc - R);
    const sdf = (x, y) => { const qx = Math.abs(x) - (ax - r), qy = Math.abs(y) - (ay - r); return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r; };
    const edge = (th) => { let lo = 0, hi = ax + ay; for (let k = 0; k < 26; k++) { const m = (lo + hi) / 2; if (sdf(m * Math.cos(th), m * Math.sin(th)) < 0) lo = m; else hi = m; } return lo; };
    const turns = Math.ceil((ax - rh) / 2.6), per = 90, pts = [];
    for (let i = 0; i <= turns * per; i++) {
      const th = a0 + (i / per) * Math.PI * 2, u = i / (turns * per), e = rh + (edge(th) - rh) * u;
      pts.push([cx + e * Math.cos(th), cy + e * Math.sin(th), zf]);
    }
    for (let i = 1; i <= per; i++) { const th = a0 + (i / per) * Math.PI * 2, e = edge(th); pts.push([cx + e * Math.cos(th), cy + e * Math.sin(th), zf]); }
    b.feedPts(pts).rapid(pts.at(-1)[0], pts.at(-1)[1], SAFE);
    return {
      toolR: R, toolH: 40, feed: 110, path: b.pts,
      part: (T) => blockWith(T, (s) => s.holes.push(roundedRect(new T.Path(), cx, cy, w, h, rc, false)), depth),
    };
  },
  slot() {
    const R = 4, len = 60, wid = 12, depth = 8, zf = STOCK.z - depth;
    const b = builder();
    const xa = cx - len / 2 + wid / 2, xb = cx + len / 2 - wid / 2;
    b.rapid(xa, cy, SAFE).rapid(xa, cy, STOCK.z + 1);
    let z = STOCK.z;
    while (z > zf + 0.01) { const z2 = Math.max(zf, z - 2); b.feed(xb, cy, (z + z2) / 2).feed(xa, cy, z2); z = z2; }
    b.feed(xb, cy, zf);
    const off = wid / 2 - R;
    const pts = [];
    for (let i = 0; i <= 16; i++) { const a = -Math.PI / 2 + (i / 16) * Math.PI; pts.push([xb + off * Math.cos(a), cy + off * Math.sin(a), zf]); }
    for (let i = 0; i <= 16; i++) { const a = Math.PI / 2 + (i / 16) * Math.PI; pts.push([xa + off * Math.cos(a), cy + off * Math.sin(a), zf]); }
    pts.push([xb, cy - off, zf]);
    b.feed(xb, cy - off, zf).feedPts(pts);
    b.rapid(xb, cy - off, SAFE);
    return {
      toolR: R, toolH: 30, path: b.pts,
      part: (T) => blockWith(T, (s) => s.holes.push(roundedRect(new T.Path(), cx, cy, len, wid, wid / 2, false)), depth),
    };
  },
  peel() {
    // Peel Mill: an open slot 16 wide right across the block, cut at full depth with trochoidal loops.
    const R = 4, wid = 16, depth = 10, zf = STOCK.z - depth, rl = wid / 2 - R, adv = 1.2;
    const b = builder();
    const y0 = -R - rl - 3, y1 = STOCK.y + R + rl + 3;
    b.rapid(cx, y0, SAFE).rapid(cx, y0, STOCK.z + 2).feed(cx, y0, zf);
    b.feedPts(trochoid(cx, y0, cx, y1, rl, adv, zf));
    b.feed(cx, y1, zf).rapid(cx, y1, SAFE);
    return {
      toolR: R, toolH: 32, feed: 110, path: b.pts,
      part: (T) => blockWith(T, (s) => s.holes.push(roundedRect(new T.Path(), cx, cy, wid, STOCK.y + 2, 0, false)), depth),
    };
  },
  dynamic() {
    // Dynamic Mill: an open channel between two 10 mm walls, cleared at full depth (18) from outside
    // the part, two rows of trochoidal loops that land exactly on the walls.
    const R = 5, depth = 18, zf = STOCK.z - depth, wall = 10, rl = 7.5, adv = 2;
    const rows = [wall + rl + R, STOCK.y - wall - rl - R];
    const xs = -R - rl - 3, xe = STOCK.x + R + rl + 3;
    const b = builder();
    b.rapid(xs, rows[0], SAFE).rapid(xs, rows[0], STOCK.z + 2).feed(xs, rows[0], zf);
    rows.forEach((yc, k) => {
      const [a, e] = k % 2 ? [xe, xs] : [xs, xe];
      b.feedPts(trochoid(a, yc, e, yc, rl, adv, zf)).feed(e, yc, zf);
      if (k < rows.length - 1) b.rapid(e, yc, STOCK.z + 2).rapid(e, rows[k + 1], STOCK.z + 2).feed(e, rows[k + 1], zf);
    });
    const last = b.pts.at(-1); b.rapid(last[0], last[1], SAFE);
    return {
      toolR: R, toolH: 40, feed: 200, path: b.pts,
      part: (T) => {
        const g = new T.Group();
        g.add(mesh(T, box(T, STOCK.x, STOCK.y, zf)));
        const wallB = new T.Shape(); roundedRect(wallB, cx, wall / 2, STOCK.x, wall, 0);
        const wallT = new T.Shape(); roundedRect(wallT, cx, STOCK.y - wall / 2, STOCK.x, wall, 0);
        g.add(mesh(T, extrude(T, wallB, STOCK.z))); g.add(mesh(T, extrude(T, wallT, STOCK.z)));
        return g;
      },
    };
  },
  drill() { return drillCycle('peck'); },
  'drill-g81'() { return drillCycle('g81'); },
  'drill-g73'() { return drillCycle('g73'); },
  'facing-zigzag'() {
    // Zigzag: cuts on the way there and on the way back, stepping over outside the part.
    const R = 25, cut = STOCK.z - 1;
    const b = builder();
    const y0 = -R * 0.6, y1 = STOCK.y + R * 0.6, step = (y1 - y0) / Math.ceil((y1 - y0) / (R * 1.4));
    const xa = -R - 4, xb = STOCK.x + R + 4;
    b.rapid(xa, y0, SAFE).rapid(xa, y0, cut + 2).feed(xa, y0, cut);
    let k = 0;
    for (let y = y0; y <= y1 + 0.01; y += step, k++) {
      const [from, to] = k % 2 ? [xb, xa] : [xa, xb];
      b.feed(from, y, cut).feed(to, y, cut);
      if (y + step <= y1 + 0.01) { const dir = to > cx ? 1 : -1; for (let i = 1; i <= 10; i++) { const a = -Math.PI / 2 + (i / 10) * Math.PI; b.feed(to + dir * (step / 2) * Math.cos(a), y + step / 2 + (step / 2) * Math.sin(a), cut); } }
    }
    const last = b.pts.at(-1); b.rapid(last[0], last[1], SAFE);
    return { toolR: R, toolH: 30, draw: 'face', path: b.pts, part: (T) => box(T, STOCK.x, STOCK.y, cut) };
  },
  'pocket-zigzag'() {
    // Pocket with the Zigzag roughing pattern: straight lines back and forth at 0°, then one finish pass
    // round the wall at each depth.
    const R = 5, w = 64, h = 40, rc = 6, depth = 12, zf = STOCK.z - depth, so = 6;
    const b = builder();
    const xa = cx - w / 2 + R + 1, xb = cx + w / 2 - R - 1, ya = cy - h / 2 + R + 1, yb = cy + h / 2 - R - 1;
    b.rapid(cx, cy, SAFE).rapid(cx, cy, STOCK.z + 2);
    let zp = STOCK.z;
    for (const z of [STOCK.z - 6, zf]) {
      b.feedPts(helixPts(cx, cy, 3, zp + 0.5, z, 1.2));
      b.feed(xa, ya, z);
      let k = 0;
      for (let y = ya; y <= yb + 0.01; y += so, k++) { const [f, t] = k % 2 ? [xb, xa] : [xa, xb]; b.feed(f, y, z).feed(t, y, z); if (y + so <= yb + 0.01) b.feed(t, y + so, z); }
      b.feed(cx, cy - h / 2 + R, z).feedPts(rrPoints(cx, cy, w - 2 * R, h - 2 * R, Math.max(0.5, rc - R), z, true));
      b.rapid(cx, cy - h / 2 + R, z + 1).rapid(cx, cy, z + 1);
      zp = z;
    }
    b.rapid(cx, cy, SAFE);
    return { toolR: R, toolH: 35, path: b.pts, part: (T) => blockWith(T, (s) => s.holes.push(roundedRect(new T.Path(), cx, cy, w, h, rc, false)), depth) };
  },
  'pocket-island'() {
    // A pocket with a Ø16 round island left standing in the middle: offsets from the wall in, and a
    // last loop round the island, at each depth.
    const R = 5, w = 64, h = 40, rc = 6, depth = 12, zf = STOCK.z - depth, ri = 8, so = 6;
    const b = builder();
    const ex = cx - 22, ey = cy;
    const ax = w / 2 - R, ay = h / 2 - R, r0 = Math.max(0.5, rc - R);
    const sdf = (x, y) => { const qx = Math.abs(x) - (ax - r0), qy = Math.abs(y) - (ay - r0); return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r0; };
    const edge = (th) => { let lo = 0, hi = ax + ay; for (let k = 0; k < 26; k++) { const m = (lo + hi) / 2; if (sdf(m * Math.cos(th), m * Math.sin(th)) < 0) lo = m; else hi = m; } return lo; };
    b.rapid(ex, ey, SAFE).rapid(ex, ey, STOCK.z + 2);
    let zp = STOCK.z;
    for (const z of [STOCK.z - 6, zf]) {
      b.feedPts(helixPts(ex, ey, 2.5, zp + 0.5, z, 1.2));
      // rings that morph from round the island out to the wall, so nothing is ever cut into the island
      for (const t of [0, 0.34, 0.67, 1]) {
        const ring = [];
        for (let i = 0; i <= 96; i++) { const th = Math.PI + (i / 96) * Math.PI * 2, e = (ri + R) + (edge(th) - (ri + R)) * t; ring.push([cx + e * Math.cos(th), cy + e * Math.sin(th), z]); }
        b.feedPts(ring);
      }
      b.rapid(cx, cy - h / 2 + R, z + 1).rapid(ex, ey, z + 1);
      zp = z;
    }
    b.rapid(ex, ey, SAFE);
    return {
      toolR: R, toolH: 35, path: b.pts,
      part: (T) => { const g = blockWith(T, (s) => s.holes.push(roundedRect(new T.Path(), cx, cy, w, h, rc, false)), depth); const isl = new T.Shape(); isl.absarc(cx, cy, ri, 0, Math.PI * 2, false); g.add(mesh(T, extrude(T, isl, depth, zf))); return g; },
    };
  },
  'contour-ramp'() {
    // Contour type Ramp: the tool spirals down round the boss, 3 mm per lap, then one lap flat at the floor.
    const R = 5, w = 70, h = 46, rc = 6, floor = 5, ztop = STOCK.z, lap = 3;
    const ring = rrPoints(cx, cy, w + 2 * R, h + 2 * R, rc + R, 0, false);
    const b = builder();
    b.rapid(ring[0][0], ring[0][1] - 10, SAFE).rapid(ring[0][0], ring[0][1] - 10, ztop + 1).feed(ring[0][0], ring[0][1], ztop + 0.5);
    let z = ztop + 0.5;
    while (z > floor + 0.01) { const z0 = z, z1 = Math.max(floor, z - lap); ring.forEach((q, i) => b.feed(q[0], q[1], z0 + ((z1 - z0) * i) / (ring.length - 1))); z = z1; }
    b.feedPts(ring.map((q) => [q[0], q[1], floor]));
    b.feed(ring[0][0], ring[0][1] - 10, floor).rapid(ring[0][0], ring[0][1] - 10, SAFE);
    return { toolR: R, toolH: 35, feed: 120, path: b.pts, start: 'skin', skin: 4, part: (T) => boss(T, w, h, rc, floor) };
  },
  'adv-drill'() {
    // Advanced Drill: two Ø8 holes right through, each cut in segments: a short straight entry,
    // pecks in the middle that back out to the top of the segment (Full Segment), and a straight
    // break-out at the bottom (slower feed in the table).
    const holes = [[32, cy], [68, cy]], r = 4, Rz = STOCK.z + 3, zEntry = STOCK.z - 4, zBreak = 4, zEnd = -1.5;
    const b = builder();
    b.rapid(holes[0][0], holes[0][1], SAFE);
    holes.forEach(([x, y]) => {
      b.rapid(x, y, Rz).feed(x, y, zEntry);
      let z = zEntry;
      while (z > zBreak + 0.01) { const z2 = Math.max(zBreak, z - 5); b.feed(x, y, z2); if (z2 > zBreak) b.rapid(x, y, zEntry).rapid(x, y, z2 + 0.8); z = z2; }
      b.feed(x, y, zEnd).rapid(x, y, Rz);
    });
    b.rapid(holes[1][0], holes[1][1], SAFE);
    return {
      toolR: r, toolH: 50, draw: 'drill', cut: 'drill', path: b.pts, feed: 40,
      part: (T) => blockWith(T, (s) => holes.forEach(([x, y]) => s.holes.push(circleHole(T, x, y, r))), STOCK.z),
    };
  },
  'fbm-drill'() {
    // FBM Drill: the holes it found on the solid (a Ø50 bolt circle of six + two dowel holes),
    // drilled straight (G81) in the shortest order, one tool for all of them.
    const r = 3.4, depth = 16, Rz = STOCK.z + 3;
    const holes = [];
    for (let i = 0; i < 6; i++) { const a = Math.PI / 6 + (i * Math.PI) / 3; holes.push([cx + 25 * Math.cos(a), cy + 25 * Math.sin(a)]); }
    holes.splice(3, 0, [10, 10]); holes.push([STOCK.x - 10, STOCK.y - 10]);
    const b = builder();
    b.rapid(holes[0][0], holes[0][1], SAFE);
    holes.forEach(([x, y]) => b.rapid(x, y, Rz).feed(x, y, STOCK.z - depth).rapid(x, y, Rz));
    b.rapid(holes.at(-1)[0], holes.at(-1)[1], SAFE);
    return {
      toolR: r, toolH: 45, draw: 'drill', cut: 'drill', path: b.pts,
      part: (T) => blockWith(T, (s) => holes.forEach(([x, y]) => s.holes.push(circleHole(T, x, y, r))), depth),
    };
  },
  'process-hole'() {
    // Process Hole: the first step of an M8 recipe on four solid holes, Ø6.8 tap drill with chip
    // break (G73): short back-offs of 0.5 mm every 3 mm. Spot, chamfer and tap follow as their own ops.
    const holes = [[20, 15], [80, 15], [80, 55], [20, 55]], r = 3.4, depth = 16, Rz = STOCK.z + 3;
    const b = builder();
    b.rapid(holes[0][0], holes[0][1], SAFE);
    holes.forEach(([x, y]) => {
      b.rapid(x, y, Rz).rapid(x, y, STOCK.z + 1);
      let z = STOCK.z;
      while (z > STOCK.z - depth + 0.01) { const z2 = Math.max(STOCK.z - depth, z - 3); b.feed(x, y, z2); if (z2 > STOCK.z - depth) b.rapid(x, y, z2 + 0.5); z = z2; }
      b.rapid(x, y, Rz);
    });
    b.rapid(holes.at(-1)[0], holes.at(-1)[1], SAFE);
    return {
      toolR: r, toolH: 45, draw: 'drill', cut: 'drill', path: b.pts, feed: 40,
      part: (T) => blockWith(T, (s) => holes.forEach(([x, y]) => s.holes.push(circleHole(T, x, y, r))), depth),
    };
  },
  'fbm-mill'() {
    // FBM Mill: it found two pockets on the solid (a 40 × 30 × 8 pocket and a 34 × 14 × 5 slot) and
    // roughs each one: helix down, offset passes out to the wall, the deep one in two cuts.
    const R = 4, A = { x: 30, y: cy, w: 40, h: 30, rc: 5, d: 8 }, Bp = { x: 76, y: cy, w: 34, h: 14, rc: 7, d: 5 };
    const b = builder();
    const rough = (P, levels) => {
      b.rapid(P.x + 2, P.y, SAFE).rapid(P.x + 2, P.y, STOCK.z + 2);
      let zp = STOCK.z;
      for (const z of levels) {
        b.feedPts(helixPts(P.x, P.y, 2, zp + 0.5, z, 1.2));
        const W2 = P.w - 2 * R, H2 = P.h - 2 * R, offs = [];
        for (let o = 0; H2 - 2 * o * 4.5 > 0; o++) offs.unshift([W2 - 2 * o * 4.5, H2 - 2 * o * 4.5, o]);
        for (const [ww, hh, o] of offs) b.feedPts(rrPoints(P.x, P.y, ww, hh, Math.max(0.5, P.rc - R - o * 4.5), z, true));
        b.rapid(P.x, P.y - H2 / 2, z + 1).rapid(P.x + 2, P.y, z + 1);
        zp = z;
      }
      b.rapid(P.x + 2, P.y, SAFE);
    };
    rough(A, [STOCK.z - 4, STOCK.z - A.d]);
    rough(Bp, [STOCK.z - Bp.d]);
    return {
      toolR: R, toolH: 32, path: b.pts, feed: 110,
      part: (T) => {
        const g = new T.Group();
        g.add(mesh(T, box(T, STOCK.x, STOCK.y, STOCK.z - A.d)));
        const sh = (holes) => { const s = new T.Shape(); s.moveTo(0, 0); s.lineTo(STOCK.x, 0); s.lineTo(STOCK.x, STOCK.y); s.lineTo(0, STOCK.y); s.lineTo(0, 0); holes.forEach((P) => s.holes.push(roundedRect(new T.Path(), P.x, P.y, P.w, P.h, P.rc, false))); return s; };
        g.add(mesh(T, extrude(T, sh([A]), A.d - Bp.d, STOCK.z - A.d)));
        g.add(mesh(T, extrude(T, sh([A, Bp]), Bp.d, STOCK.z - Bp.d)));
        return g;
      },
    };
  },
  circle() {
    // Ø30 bore, 14 deep: helix down at the centre, one rough circle, then a tangent arc onto the finish circle.
    const R = 5, hr = 15, depth = 14, zf = STOCK.z - depth, rf = hr - R, rr = 7, ra = 1.5;
    const b = builder();
    b.rapid(cx + 3, cy, SAFE).rapid(cx + 3, cy, STOCK.z + 2);
    b.feedPts(helixPts(cx, cy, 3, STOCK.z + 0.5, zf, 1.5));
    b.feed(cx + rr, cy, zf).feedPts(circlePts(cx, cy, rr, zf));
    b.feed(cx + rf - ra, cy - ra, zf);
    for (let i = 1; i <= 8; i++) { const a = -Math.PI / 2 + (i / 8) * (Math.PI / 2); b.feed(cx + rf - ra + ra * Math.cos(a), cy + ra * Math.sin(a), zf); }
    b.feedPts(circlePts(cx, cy, rf, zf, true, 64));
    for (let i = 1; i <= 8; i++) { const a = (i / 8) * (Math.PI / 2); b.feed(cx + rf - ra + ra * Math.cos(a), cy + ra * Math.sin(a), zf); }
    b.feed(cx, cy, zf).rapid(cx, cy, SAFE);
    return { toolR: R, toolH: 35, path: b.pts, part: (T) => blockWith(T, (s) => s.holes.push(circleHole(T, cx, cy, hr)), depth) };
  },
  helix() {
    // Ø24 bore right through with a Ø16 end mill: helix radius 4 < tool radius, so no core is left.
    const R = 8, hr = 12, rh = hr - R, zf = -1;
    const b = builder();
    b.rapid(cx + rh, cy, SAFE).rapid(cx + rh, cy, STOCK.z + 1);
    b.feedPts(helixPts(cx, cy, rh, STOCK.z + 1, zf, 2.5));
    b.feedPts(circlePts(cx, cy, rh, zf, true, 48, angleOf(b.pts.at(-1), cx, cy)));
    b.feed(cx, cy, zf).rapid(cx, cy, SAFE);
    return { toolR: R, toolH: 45, path: b.pts, part: (T) => blockWith(T, (s) => s.holes.push(circleHole(T, cx, cy, hr)), STOCK.z) };
  },
  'helix-up'() {
    // Helix Bore with a finish pass: rough helix down leaving 0.5 on the wall, a circle at the bottom,
    // then the finish helix climbs back up at size (Helix upwardly), so chips fall away from the wall.
    const R = 8, hr = 12, rf = hr - R, rr = rf - 0.5, zf = -1;
    const b = builder();
    b.rapid(cx + rr, cy, SAFE).rapid(cx + rr, cy, STOCK.z + 1);
    b.feedPts(helixPts(cx, cy, rr, STOCK.z + 1, zf, 3));
    b.feedPts(circlePts(cx, cy, rr, zf, true, 48, angleOf(b.pts.at(-1), cx, cy)));
    const a = angleOf(b.pts.at(-1), cx, cy);
    b.feed(cx + rf * Math.cos(a), cy + rf * Math.sin(a), zf);
    const up = helixPts(cx, cy, rf, zf, STOCK.z + 1, 3).map(([x, y, z]) => { const t = Math.atan2(y - cy, x - cx) + a; return [cx + rf * Math.cos(t), cy + rf * Math.sin(t), z]; });
    b.feedPts(up).feed(cx, cy, STOCK.z + 1).rapid(cx, cy, SAFE);
    return { toolR: R, toolH: 45, feed: 60, path: b.pts, part: (T) => blockWith(T, (s) => s.holes.push(circleHole(T, cx, cy, hr)), STOCK.z) };
  },
  thread() {
    // M20 × 2.5 in a Ø17.5 drilled hole, 18 deep. Ø14 single-profile thread mill: down the centre,
    // arc out to the major diameter, then climb CCW one pitch per turn (right-hand, climb cut).
    const D = 20, P = 2.5, Rt = 7, hd = 17.5 / 2, depth = 18, zb = STOCK.z - depth, rc = D / 2 - Rt;
    const turns = Math.ceil((depth + P) / P);
    const b = builder();
    b.rapid(cx, cy, SAFE).rapid(cx, cy, STOCK.z + 2).rapid(cx, cy, zb);
    for (let i = 1; i <= 10; i++) { const a = Math.PI + (i / 10) * Math.PI; b.feed(cx + rc / 2 + (rc / 2) * Math.cos(a), cy + (rc / 2) * Math.sin(a), zb); }
    b.feedPts(helixPts(cx, cy, rc, zb, zb + turns * P, P, true, 48), 'thread');
    const ze = zb + turns * P;
    for (let i = 1; i <= 10; i++) { const a = (i / 10) * Math.PI; b.feed(cx + rc / 2 + (rc / 2) * Math.cos(a), cy + (rc / 2) * Math.sin(a), ze); }
    b.rapid(cx, cy, SAFE);
    return {
      toolR: Rt, toolH: 42, draw: 'thread', cut: 'none', pitch: P, path: b.pts, feed: 30, start: 'part',
      thread: { r: hd, tooth: P * 0.45, top: STOCK.z, bottom: zb },
      part: (T) => blockWith(T, (s) => s.holes.push(circleHole(T, cx, cy, hd)), STOCK.z),
    };
  },
  'thread-down'() {
    // Same M20 × 2.5, cut Top to bottom: arc in at the top, then CW down one pitch a turn. Still a
    // right-hand thread, but with M03 this is conventional milling.
    const D = 20, P = 2.5, Rt = 7, hd = 17.5 / 2, depth = 18, zb = STOCK.z - depth, rc = D / 2 - Rt;
    const turns = Math.ceil((depth + P) / P), zt = zb + turns * P;
    const b = builder();
    b.rapid(cx, cy, SAFE).rapid(cx, cy, zt);
    for (let i = 1; i <= 10; i++) { const a = Math.PI - (i / 10) * Math.PI; b.feed(cx + rc / 2 + (rc / 2) * Math.cos(a), cy - (rc / 2) * Math.sin(a), zt); }
    b.feedPts(helixPts(cx, cy, rc, zt, zb, P, false, 48), 'thread');
    for (let i = 1; i <= 10; i++) { const a = -(i / 10) * Math.PI; b.feed(cx + rc / 2 + (rc / 2) * Math.cos(a), cy + (rc / 2) * Math.sin(a), zb); }
    b.feed(cx, cy, zb).rapid(cx, cy, SAFE);
    return {
      toolR: Rt, toolH: 42, draw: 'thread', cut: 'none', pitch: P, path: b.pts, feed: 30, start: 'part',
      thread: { r: hd, tooth: P * 0.45, top: STOCK.z, bottom: zb },
      part: (T) => blockWith(T, (s) => s.holes.push(circleHole(T, cx, cy, hd)), STOCK.z),
    };
  },
  'model-chamfer'() {
    // A sharp boss gets a 2 mm × 45° chamfer from a 90° chamfer mill. The tool rides 0.4 lower than the
    // chamfer needs (tip offset) so the point never does the cutting.
    const w = 64, h = 44, rc = 8, ch = 2, tipOff = 0.4, flat = 4 * 0.12, top = STOCK.z, zb = 15;
    const o = flat + tipOff, z = top - ch - tipOff;
    const b = builder();
    const sx = cx, sy = cy - h / 2 - o;
    b.rapid(sx, sy - 12, SAFE).rapid(sx, sy - 12, z + 3).feed(sx, sy - 12, z).feed(sx, sy, z);
    b.feedPts(rrPoints(cx, cy, w + 2 * o, h + 2 * o, rc + o, z, false));
    b.feed(sx, sy - 12, z).rapid(sx, sy - 12, SAFE);
    return {
      toolR: 4, toolH: 30, draw: 'chamfer', cut: 'chamfer', path: b.pts, start: 'part',
      startPart: (T) => boss(T, w, h, rc, zb),
      part: (T) => {
        const g = new T.Group();
        g.add(mesh(T, box(T, STOCK.x, STOCK.y, zb)));
        const shp = roundedRect(new T.Shape(), cx, cy, w, h, rc);
        const geo = new T.ExtrudeGeometry(shp, { depth: top - zb - ch, bevelEnabled: true, bevelThickness: ch, bevelSize: ch, bevelOffset: -ch, bevelSegments: 1, curveSegments: 24 });
        geo.translate(0, 0, zb);
        g.add(mesh(T, geo));
        return g;
      },
    };
  },
  'chamfer-drill'() {
    // Six drilled holes (Ø8, Ø12) get a 1 mm chamfer: the 90° spot drill goes down until its cone is
    // 2 mm wider than the hole at the top.
    const holes = [[25, 22, 4], [50, 22, 4], [75, 22, 4], [25, 48, 6], [50, 48, 6], [75, 48, 6]];
    const R = 8, flat = R * 0.12, w = 1, Rz = STOCK.z + 3;
    const b = builder();
    b.rapid(holes[0][0], holes[0][1], SAFE);
    holes.forEach(([x, y, r]) => { b.rapid(x, y, Rz).feed(x, y, STOCK.z - (r + w) + flat).rapid(x, y, Rz); });
    b.rapid(holes[5][0], holes[5][1], SAFE);
    return {
      toolR: R, toolH: 40, draw: 'chamfer', cut: 'chamfer', path: b.pts, start: 'part',
      startPart: (T) => blockWith(T, (s) => holes.forEach(([x, y, r]) => s.holes.push(circleHole(T, x, y, r))), 18),
      part: (T) => blockWith(T, (s) => holes.forEach(([x, y, r]) => s.holes.push(circleHole(T, x, y, r + w))), 18),
    };
  },
  engrave() {
    // The letters "MC" engraved 0.8 deep with a 90° engraver (2.3 wide at the top), one stroke at a time.
    const z = STOCK.z - 0.8, sc = 1.1, ox = 18, oy = 15;
    const strokes = [
      [[0, 0], [0, 36], [14, 14], [28, 36], [28, 0]],
      [[66, 30], [60, 35], [50, 36], [42, 32], [38, 24], [38, 12], [42, 4], [50, 0], [60, 1], [66, 6]],
    ].map((st) => st.map(([x, y]) => [ox + x * sc, oy + y * sc * 1.05]));
    const b = builder();
    b.rapid(strokes[0][0][0], strokes[0][0][1], SAFE);
    strokes.forEach((st) => { b.rapid(st[0][0], st[0][1], STOCK.z + 2).feed(st[0][0], st[0][1], z).feedPts(st.map(([x, y]) => [x, y, z])); const e = st.at(-1); b.rapid(e[0], e[1], STOCK.z + 2); });
    const e = strokes.at(-1).at(-1); b.rapid(e[0], e[1], SAFE);
    return { toolR: 3, toolH: 30, draw: 'chamfer', cut: 'chamfer', feed: 30, path: b.pts, part: (T) => box(T, STOCK.x, STOCK.y, STOCK.z - 0.8) };
  },
  blend() {
    // A wavy channel 4 deep: Blend Mill runs passes that morph from one wall to the other.
    const R = 4, zf = STOCK.z - 4;
    const yA = (x) => 16 + 7 * Math.sin((x / STOCK.x) * Math.PI * 1.4), yB = (x) => 50 + 5 * Math.sin((x / STOCK.x) * Math.PI * 2 + 1);
    const b = builder(), n = 6;
    for (let k = 0; k <= n; k++) {
      const pts = [];
      for (let x = -R - 4; x <= STOCK.x + R + 4; x += 3) { const t = k / n; pts.push([x, (1 - t) * (yA(x) + R) + t * (yB(x) - R), zf]); }
      if (k % 2) pts.reverse();
      if (k === 0) b.rapid(pts[0][0], pts[0][1], SAFE).rapid(pts[0][0], pts[0][1], STOCK.z + 2);
      b.feedPts(pts);
    }
    const last = b.pts.at(-1); b.rapid(last[0], last[1], SAFE);
    return { toolR: R, toolH: 30, path: b.pts, part: (T) => mesh(T, heightField(T, (x, y) => (y > yA(x) && y < yB(x) ? zf : STOCK.z))) };
  },
  'swept-2d'() {
    // Swept 2D: an R8 round swept along a rounded rectangle; Ø8 ball, one loop per step on the profile.
    const w = 64, h = 44, rc = 10, r = 8, R = 4, top = STOCK.z, zb = 10;
    const b = builder();
    const n = 9;
    b.rapid(cx, cy - h / 2 + r - 12, SAFE);
    for (let i = 0; i <= n; i++) {
      const th = (i / n) * (Math.PI / 2);
      const o = -r + (r + R) * Math.sin(th), zc = top - r + (r + R) * Math.cos(th), z = zc - R;
      if (i === 0) b.rapid(cx, cy - h / 2 - o, z + 3);
      b.feed(cx, cy - h / 2 - o, z).feedPts(rrPoints(cx, cy, w + 2 * o, h + 2 * o, Math.max(0.5, rc + o), z, false));
    }
    b.rapid(cx, cy - h / 2 - R, SAFE);
    return {
      toolR: R, toolH: 30, draw: 'ball', cut: 'ball', start: 'finish', feed: 90, path: b.pts,
      part: (T) => {
        const g = new T.Group();
        g.add(mesh(T, box(T, STOCK.x, STOCK.y, zb)));
        const geo = new T.ExtrudeGeometry(roundedRect(new T.Shape(), cx, cy, w, h, rc), { depth: top - zb - r, bevelEnabled: true, bevelThickness: r, bevelSize: r, bevelOffset: -r, bevelSegments: 10, curveSegments: 24 });
        geo.translate(0, 0, zb);
        g.add(mesh(T, geo));
        return g;
      },
    };
  },
  'swept-3d'() {
    // A round-bottom groove (R9) that wanders in Y and climbs 7 mm along X; Ø8 ball along it.
    const rg = 9, R = 4;
    const yc = (x) => cy + 10 * Math.sin((x / STOCK.x) * Math.PI * 1.5);
    const dy = (x) => (yc(x + 0.01) - yc(x - 0.01)) / 0.02;
    const zb = (x) => 10 + 7 * (x / STOCK.x);
    const hf = (x, y) => {
      const n = 1 / Math.hypot(1, dy(x)), d = Math.abs(y - yc(x)) * n;
      return d < rg ? Math.min(STOCK.z, zb(x) + rg - Math.sqrt(rg * rg - d * d)) : STOCK.z;
    };
    const b = builder();
    const phis = [-60, -40, -20, 0, 20, 40, 60];
    phis.forEach((p, k) => {
      const ph = (p * Math.PI) / 180, pts = [];
      for (let x = 0; x <= STOCK.x; x += 2) {
        const n = 1 / Math.hypot(1, dy(x)), nx = -dy(x) * n, ny = n;
        const lat = (rg - R) * Math.sin(ph), zc = zb(x) + rg - (rg - R) * Math.cos(ph);
        pts.push([x + nx * lat, yc(x) + ny * lat, zc - R]);
      }
      if (k % 2) pts.reverse();
      if (k === 0) b.rapid(pts[0][0], pts[0][1], SAFE).rapid(pts[0][0], pts[0][1], STOCK.z + 2);
      b.feedPts(pts);
    });
    const last = b.pts[b.pts.length - 1];
    b.rapid(last[0], last[1], SAFE);
    return { toolR: R, toolH: 30, draw: 'ball', cut: 'ball', start: 'finish', feed: 80, path: b.pts, part: (T) => mesh(T, heightField(T, hf)) };
  },
  revolved() {
    // Barrel shape revolved around an axis along X (axis at Z 6); Ø10 ball arcs over the top.
    const R = 5, az = 6;
    const rad = (x) => 18 - 6 * ((x - cx) / 50) ** 2;
    const hf = (x, y) => { const r = rad(x), d = Math.abs(y - cy); return d < r ? az + Math.sqrt(r * r - d * d) : az; };
    const b = builder();
    const xs = []; for (let x = 4; x <= STOCK.x - 4; x += 4) xs.push(x);
    xs.forEach((x, k) => {
      const pts = [];
      for (let a = 15; a <= 165; a += 6) {
        const ph = (a * Math.PI) / 180, rr = rad(x) + R;
        pts.push([x, cy + rr * Math.cos(ph), az + rr * Math.sin(ph) - R]);
      }
      if (k % 2) pts.reverse();
      if (k === 0) b.rapid(pts[0][0], pts[0][1], SAFE).rapid(pts[0][0], pts[0][1], pts[0][2] + 3);
      b.feedPts(pts);
    });
    const last = b.pts[b.pts.length - 1];
    b.rapid(last[0], last[1], SAFE);
    return { toolR: R, toolH: 30, draw: 'ball', cut: 'ball', start: 'finish', feed: 80, path: b.pts, part: (T) => mesh(T, heightField(T, hf)) };
  },
  lofted() {
    const hf = (x, y) => { const u = x / STOCK.x, v = y / STOCK.y; return 9 + (10 + 4 * Math.sin(u * Math.PI * 2)) * Math.sin(v * Math.PI) * (0.6 + 0.4 * Math.sin(u * Math.PI)); };
    return hfRaster(hf, 5, 'x', 6);
  },
  ruled() {
    const z0 = (x) => 8 + 5 * (x / STOCK.x), z1 = (x) => 23 - 9 * Math.sin((x / STOCK.x) * Math.PI);
    const hf = (x, y) => z0(x) + (z1(x) - z0(x)) * (y / STOCK.y);
    return hfRaster(hf, 5, 'y', 5);
  },
  coons() {
    const hf = (x, y) => { const u = x / STOCK.x, v = y / STOCK.y; return 11 + 7 * Math.sin(u * Math.PI) * Math.cos((v - 0.5) * 2.2) + 6 * u * v; };
    return hfRaster(hf, 5, 'x', 5);
  },
};

// A shape given as z = hf(x, y) over the stock footprint: top grid, four side walls and a bottom.
function heightField(T, hf, nx = 100, ny = 70) {
  const pos = [], idx = [];
  const v = (x, y, z) => (pos.push(x, y, z), pos.length / 3 - 1);
  const grid = [];
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const x = (i / nx) * STOCK.x, y = (j / ny) * STOCK.y; grid.push(v(x, y, hf(x, y))); }
  const g = (i, j) => grid[j * (nx + 1) + i];
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) idx.push(g(i, j), g(i + 1, j), g(i + 1, j + 1), g(i, j), g(i + 1, j + 1), g(i, j + 1));
  const wall = (pts, flip) => {
    for (let k = 0; k < pts.length - 1; k++) {
      const [x0, y0] = pts[k], [x1, y1] = pts[k + 1];
      const a = v(x0, y0, 0), b = v(x1, y1, 0), c = v(x1, y1, hf(x1, y1)), d = v(x0, y0, hf(x0, y0));
      if (flip) idx.push(a, c, b, a, d, c); else idx.push(a, b, c, a, c, d);
    }
  };
  const line = (n, f) => { const r = []; for (let k = 0; k <= n; k++) r.push(f(k / n)); return r; };
  wall(line(nx, (t) => [t * STOCK.x, 0]), false);
  wall(line(nx, (t) => [t * STOCK.x, STOCK.y]), true);
  wall(line(ny, (t) => [0, t * STOCK.y]), true);
  wall(line(ny, (t) => [STOCK.x, t * STOCK.y]), false);
  const b0 = v(0, 0, 0), b1 = v(STOCK.x, 0, 0), b2 = v(STOCK.x, STOCK.y, 0), b3 = v(0, STOCK.y, 0);
  idx.push(b0, b2, b1, b0, b3, b2);
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}
// Ball tip on a height field: centre offset along the normal by R, tip R below the centre.
function hfTip(hf, x, y, R) {
  const e = 0.05, zx = (hf(x + e, y) - hf(x - e, y)) / (2 * e), zy = (hf(x, y + e) - hf(x, y - e)) / (2 * e);
  const n = 1 / Math.hypot(zx, zy, 1);
  return [x - zx * n * R, y - zy * n * R, hf(x, y) + n * R - R];
}
// Zigzag raster with a ball over a height-field shape, passes along X or Y.
function hfRaster(hf, R, dir, step) {
  const b = builder();
  const lines = [];
  const A = dir === 'x' ? STOCK.y : STOCK.x, Bl = dir === 'x' ? STOCK.x : STOCK.y;
  for (let a = 3, k = 0; a <= A - 3; a += step, k++) {
    const pts = [];
    for (let t = 0; t <= Bl; t += 2) pts.push(dir === 'x' ? hfTip(hf, t, a, R) : hfTip(hf, a, t, R));
    if (k % 2) pts.reverse();
    lines.push(pts);
  }
  b.rapid(lines[0][0][0], lines[0][0][1], SAFE).rapid(lines[0][0][0], lines[0][0][1], lines[0][0][2] + 3);
  lines.forEach((l) => b.feedPts(l));
  const last = b.pts[b.pts.length - 1];
  b.rapid(last[0], last[1], SAFE);
  return { toolR: R, toolH: 30, draw: 'ball', cut: 'ball', start: 'finish', path: b.pts, feed: 90, part: (T) => mesh(T, heightField(T, hf)) };
}

// A rounded-rectangle boss standing on a floor `floor` high, top at the stock top.
// The six-hole drill job with the cycle you pick: peck (G83, out of the hole every 7 mm),
// chip break (G73, back 0.5 every 3 mm) or straight drill (G81).
function drillCycle(mode) {
  const holes = [];
  for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) holes.push([25 + i * 25, 22 + j * 26]);
  const r = 4, depth = 20, Rz = STOCK.z + 3, zb = STOCK.z - depth;
  const b = builder();
  b.rapid(holes[0][0], holes[0][1], SAFE);
  holes.forEach(([x, y]) => {
    b.rapid(x, y, Rz);
    if (mode === 'g81') b.feed(x, y, zb);
    else {
      const q = mode === 'g73' ? 3 : 7;
      let z = STOCK.z;
      while (z > zb + 0.01) {
        const z2 = Math.max(zb, z - q); b.feed(x, y, z2);
        if (z2 > zb) { if (mode === 'g73') b.rapid(x, y, z2 + 0.5); else b.rapid(x, y, Rz).rapid(x, y, z2 + 1); }
        z = z2;
      }
    }
    b.rapid(x, y, Rz);
  });
  b.rapid(holes[5][0], holes[5][1], SAFE);
  return {
    toolR: r, toolH: 45, draw: 'drill', cut: 'drill', path: b.pts, feed: mode === 'g73' ? 40 : undefined,
    part: (T) => blockWith(T, (s) => holes.forEach(([x, y]) => s.holes.push(circleHole(T, x, y, r))), depth),
  };
}

function boss(T, w, h, rc, floor) {
  const g = new T.Group();
  g.add(mesh(T, box(T, STOCK.x, STOCK.y, floor)));
  g.add(mesh(T, extrude(T, roundedRect(new T.Shape(), cx, cy, w, h, rc), STOCK.z - floor, floor)));
  return g;
}
// Trochoidal loops from (xa, ya) to (xb, yb): circles of radius rl, `adv` further on each turn, always
// counter-clockwise so the leading half climbs into the material whichever way the row runs.
function trochoid(xa, ya, xb, yb, rl, adv, z, per = 28) {
  const L = Math.hypot(xb - xa, yb - ya), ux = (xb - xa) / L, uy = (yb - ya) / L;
  const n = Math.ceil(L / adv), a0 = Math.atan2(-uy, -ux), pts = [];
  for (let i = 0; i <= n * per; i++) {
    const t = i / per, a = a0 + t * Math.PI * 2, d = Math.min(L, t * adv);
    // the first and last turn grow and shrink the loop so the tool enters and leaves on the row line
    const k = Math.min(1, t, n - t);
    pts.push([xa + ux * d + rl * k * Math.cos(a), ya + uy * d + rl * k * Math.sin(a), z]);
  }
  return pts;
}
function box(T, x, y, z) {
  const g = new T.BoxGeometry(x, y, z);
  g.translate(x / 2, y / 2, z / 2);
  return g;
}
function extrude(T, shape, h, z0 = 0) {
  const g = new T.ExtrudeGeometry(shape, { depth: h, bevelEnabled: false, curveSegments: 24 });
  g.translate(0, 0, z0);
  return g;
}
function circleHole(T, x, y, r) { const p = new T.Path(); p.absarc(x, y, r, 0, Math.PI * 2, true); return p; }
function blockWith(T, addHoles, depth) {
  const g = new T.Group();
  const s = new T.Shape();
  s.moveTo(0, 0); s.lineTo(STOCK.x, 0); s.lineTo(STOCK.x, STOCK.y); s.lineTo(0, STOCK.y); s.lineTo(0, 0);
  addHoles(s);
  g.add(mesh(T, box(T, STOCK.x, STOCK.y, STOCK.z - depth)));
  g.add(mesh(T, extrude(T, s, depth, STOCK.z - depth)));
  return g;
}
let partMat = null;
function mesh(T, geo) { return new T.Mesh(geo, partMat); }

// ---------------------------------------------------------------------------
// The backplot: the stock cut live, the toolpath in fat lines (faint full path, bright trail, dashed
// amber rapids), the work zero (G54) on the stock, the tool in its holder, and a small player:
// play / pause, restart, speed, and the DRO progress bar to scrub.
let introDone = false;
const RAPID = 15000; // mm/min, for the cycle-time estimate
const SPEEDS = [1, 2, 4, 0.5];
const ICON = {
  pause: '<svg viewBox="0 0 16 16" aria-hidden="true"><rect x="3.6" y="2.6" width="3" height="10.8" rx="1"/><rect x="9.4" y="2.6" width="3" height="10.8" rx="1"/></svg>',
  play: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4.6 2.9v10.2c0 .6.7 1 1.2.7l8-5.1c.5-.3.5-1 0-1.4l-8-5.1c-.5-.3-1.2.1-1.2.7z"/></svg>',
  restart: '<svg viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M3.3 6.2A5 5 0 1 1 3 9.4"/><path d="M2.6 2.8v3.6h3.6"/></svg>',
};

function textSprite(T, text, color, h) {
  const c = document.createElement('canvas'); c.width = 128; c.height = 64;
  const g = c.getContext('2d');
  g.font = '600 40px -apple-system, "SF Pro Text", "Helvetica Neue", Arial, sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineWidth = 8; g.strokeStyle = 'rgba(0,0,0,.35)'; g.strokeText(text, 64, 34);
  g.fillStyle = color; g.fillText(text, 64, 34);
  const tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace;
  const sp = new T.Sprite(new T.SpriteMaterial({ map: tex, depthTest: false, transparent: true, toneMapped: false }));
  sp.scale.set(h * 2, h, 1); sp.renderOrder = 22;
  return sp;
}

// The work coordinate system, as Mastercam draws it: X red, Y green, Z blue, from the program zero.
function workZero(T, st) {
  const g = new T.Group(), L = 13;
  const cols = [0xff3b30, 0x34c759, 0x0a84ff], css = ['#ff6961', '#4cd964', '#4da3ff'];
  [[1, 0, 0], [0, 1, 0], [0, 0, 1]].forEach((d, i) => {
    const ln = st.fatLines([0, 0, 0, d[0] * L, d[1] * L, d[2] * L], { color: cols[i], width: 2.6, depthTest: false });
    ln.renderOrder = 20; g.add(ln);
    const cone = new T.Mesh(new T.ConeGeometry(1.25, 3.6, 18), new T.MeshBasicMaterial({ color: cols[i], depthTest: false, transparent: true, toneMapped: false }));
    if (i === 0) cone.rotation.z = -Math.PI / 2; else if (i === 2) cone.rotation.x = Math.PI / 2;
    cone.position.set(d[0] * (L + 1.6), d[1] * (L + 1.6), d[2] * (L + 1.6));
    cone.renderOrder = 21; g.add(cone);
    const t = textSprite(T, 'XYZ'[i], css[i], 4.2);
    t.position.set(d[0] * (L + 6), d[1] * (L + 6), d[2] * (L + 6)); g.add(t);
  });
  const dot = new T.Mesh(new T.SphereGeometry(1.1, 20, 12), new T.MeshBasicMaterial({ color: 0xffffff, depthTest: false, toneMapped: false }));
  dot.renderOrder = 21; g.add(dot);
  const ring = new T.Mesh(new T.RingGeometry(1.1, 1.7, 24), new T.MeshBasicMaterial({ color: 0x1d1d1f, depthTest: false, toneMapped: false, side: T.DoubleSide }));
  ring.renderOrder = 21; g.add(ring);
  const lab = textSprite(T, 'G54', '#ffffff', 4.6);
  lab.position.set(-7, -7, 2.5); g.add(lab);
  return g;
}

// the 3D Mill toolpaths (mould core and dome), built from the same helpers
Object.assign(scenes, scenes3d({ builder, hfTip, heightField, mesh, rrPoints, STOCK, SAFE }));

export async function mountPreview(el, kind, { autoRotate = true, onTick = null, clean = false } = {}) {
  await load();
  const T = THREE;
  const make = scenes[kind] || scenes.contour;
  const sc = make();
  const info = backplot(kind);
  const fitBox = () => new T.Box3(new T.Vector3(cx - 66, cy - 46, -8), new T.Vector3(cx + 66, cy + 46, 40));
  const st = await createStage(el, { fit: fitBox, onTheme: () => applyColors(), exposure: 1.0, viewBar: false });
  const { scene, camera, controls } = st;
  const c = (n) => cssVar(n, el);

  // materials
  const mats = {};
  mats.part = st.materials.metal(0xc5ccd4, { roughness: 0.3, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
  partMat = mats.part;
  mats.stockEdge = new T.LineBasicMaterial({ transparent: true, opacity: 0.4 });

  // the stock is cut live (height field); some jobs start from an already-machined state
  const coarse = matchMedia('(pointer: coarse)').matches;
  const cell = coarse ? 0.8 : 0.6;
  const vf = createVerify(T, { sx: STOCK.x, sy: STOCK.y, top: STOCK.z, cell });
  const startMode = sc.start || 'block';
  if (startMode !== 'block') {
    let part = (startMode === 'part' && sc.startPart ? sc.startPart : sc.part)(T);
    if (part.isBufferGeometry) part = mesh(T, part);
    const hs = heightsFromObject(T, st.renderer, part, { sx: STOCK.x, sy: STOCK.y, cell });
    if (hs) { if (startMode === 'finish') for (let k = 0; k < hs.length; k++) hs[k] = Math.min(STOCK.z, hs[k] + 0.7); vf.setStart(startMode === 'skin' ? dilate(hs, { sx: STOCK.x, sy: STOCK.y, cell }, sc.skin) : hs); }
    part.traverse?.((o) => o.geometry?.dispose?.());
  }
  scene.add(vf.mesh);
  scene.add(st.contactShadow(new T.Box3(new T.Vector3(0, 0, 0), new T.Vector3(STOCK.x, STOCK.y, STOCK.z)), { opacity: 0.32, spread: 1.5 }));
  // the raw block as a thin outline, so you can see what has gone
  const eg = new T.EdgesGeometry(new T.BoxGeometry(STOCK.x, STOCK.y, STOCK.z)); eg.translate(cx, cy, STOCK.z / 2);
  scene.add(new T.LineSegments(eg, mats.stockEdge));
  const wcs = workZero(T, st); wcs.position.set(cx, cy, STOCK.z); wcs.visible = !clean; scene.add(wcs);
  const chips = createChips(T, { size: Math.max(1.1, sc.toolR * 0.22) });
  scene.add(chips.points);
  const cutKind = sc.cut || 'flat', drawKind = sc.draw || cutKind;

  // toolpath (+ for thread milling, the thread form appearing on the hole wall behind the tool)
  const P = sc.path;
  const feedSegs = [], rapidSegs = [], grooveSegs = [], grooveAt = [0];
  const th = sc.thread;
  const gp = (q) => { const a = Math.atan2(q[1] - cy, q[0] - cx), r = th.r - 0.35; return [cx + r * Math.cos(a), cy + r * Math.sin(a), q[2] + th.tooth]; };
  for (let i = 1; i < P.length; i++) {
    const a = P[i - 1], b = P[i];
    if (b[3]) { rapidSegs.push(a[0], a[1], a[2], b[0], b[1], b[2]); continue; }
    feedSegs.push(a[0], a[1], a[2], b[0], b[1], b[2]);
    if (th && a[4] === 'thread' && b[4] === 'thread') { const p = gp(a), q = gp(b); if (q[2] < th.top && p[2] < th.top) grooveSegs.push(...p, ...q); }
    grooveAt.push(grooveSegs.length / 6);
  }
  const full = st.fatLines(feedSegs, { width: 1.4, opacity: 0.4 });
  const rapid = st.fatLines(rapidSegs, { width: 1.6, dashed: true, dash: 2.5, gap: 2 });
  const trail = st.fatLines(feedSegs, { width: 2.8 });
  trail.geometry.instanceCount = 0;
  scene.add(full, rapid, trail);
  const groove = th ? st.fatLines(grooveSegs, { width: 3.2 }) : null;
  if (groove) { groove.geometry.instanceCount = 0; scene.add(groove); }

  // tool in its holder (the face mill sits on its own arbor)
  const tool = endMill(T, { R: sc.toolR, L: sc.toolH, flute: Math.min(sc.toolH * 0.55, sc.toolR * 4.4), kind: drawKind, z: drawKind === 'drill' ? 2 : 3, pitch: sc.pitch });
  if (drawKind !== 'face') tool.add(colletChuck(T, { bore: Math.min(sc.toolR, 8), at: sc.toolH, scale: Math.max(0.7, Math.min(1.2, sc.toolR / 5)) }));
  scene.add(tool);

  const applyColors = () => {
    const dark = isDarkTheme();
    vf.setColors(dark ? [0.2, 0.215, 0.235] : [0.56, 0.58, 0.61], dark ? [0.52, 0.56, 0.61] : [0.93, 0.95, 0.97]);
    full.material.color.set(c('--feed')); trail.material.color.set(c('--feed')); rapid.material.color.set(c('--rapid'));
    mats.stockEdge.color.set(dark ? 0x8e8e93 : 0x6e6e73);
    groove?.material.color.set(dark ? 0x101114 : 0x4a5058);
    st.invalidate();
  };
  applyColors();

  // timing: screen time (rapids 4× faster) and the real cycle time at the programmed feed
  const seg = [];
  let total = 0, realTotal = 0, feedIdx = 0;
  for (let i = 1; i < P.length; i++) {
    const len = Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1], P[i][2] - P[i - 1][2]);
    const dur = Math.max(len / (P[i][3] ? 160 : sc.feed || 40), 1e-4);
    const real = (len / (P[i][3] ? RAPID : info.f)) * 60;
    seg.push({ a: P[i - 1], b: P[i], dur, start: total, done: feedIdx, real, realStart: realTotal });
    if (!P[i][3]) feedIdx++;
    total += dur; realTotal += real;
  }
  // walk the path from where we were to where we are, stamping the cutter every ~0.8 cell
  let cutSeg = 0, cutF = 0;
  const cutTo = (si, f) => {
    let got = 0;
    while (cutSeg < si || (cutSeg === si && cutF < f)) {
      const s = seg[cutSeg], to = cutSeg < si ? 1 : f;
      if (!s.b[3] && Math.min(s.a[2], s.b[2]) < STOCK.z + 0.01) {
        if (cutKind === 'none') got += (to - cutF) * 0.4;
        else {
          const len = Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1], s.b[2] - s.a[2]);
          const n = Math.max(1, Math.ceil((len * (to - cutF)) / (cell * 0.8)));
          for (let k = 1; k <= n; k++) {
            const u = cutF + ((to - cutF) * k) / n;
            got += vf.cut(s.a[0] + (s.b[0] - s.a[0]) * u, s.a[1] + (s.b[1] - s.a[1]) * u, s.a[2] + (s.b[2] - s.a[2]) * u, sc.toolR, cutKind);
          }
        }
      }
      if (to >= 1) { cutSeg++; cutF = 0; if (cutSeg >= seg.length) break; } else cutF = to;
    }
    return got;
  };
  let lastTick = 0, loadF = 0, placedT = -1;
  const place = (t, dt = 0) => {
    if (t < placedT - 1e-6) { vf.reset(); chips.clear(); cutSeg = 0; cutF = 0; }
    placedT = t;
    let lo = 0, hi = seg.length - 1;
    while (lo < hi) { const mid = (lo + hi) >> 1; if (seg[mid].start + seg[mid].dur <= t) lo = mid + 1; else hi = mid; }
    const s = seg[lo];
    const f = Math.min(1, Math.max(0, (t - s.start) / s.dur));
    tool.position.set(s.a[0] + (s.b[0] - s.a[0]) * f, s.a[1] + (s.b[1] - s.a[1]) * f, s.a[2] + (s.b[2] - s.a[2]) * f);
    const shown = s.done + (s.b[3] ? 0 : f > 0.999 ? 1 : 0);
    trail.geometry.instanceCount = shown;
    if (groove) groove.geometry.instanceCount = grooveAt[shown];
    const got = cutTo(lo, f);
    vf.flush();
    loadF += ((dt > 0 ? Math.min(1, got / (dt * sc.toolR * sc.toolR * 30)) : 0) - loadF) * 0.15;
    if (got > 0.05 && dt > 0) chips.emit(tool.position.x, tool.position.y, tool.position.z + 0.5, sc.toolR, Math.min(3, 1 + Math.floor(got / 4)));
    chips.step(dt);
    if (onTick) {
      const now = performance.now();
      if (now - lastTick > 70 || dt === 0) {
        lastTick = now;
        const p = tool.position;
        onTick({ x: p.x - cx, y: p.y - cy, z: p.z - STOCK.z, rapid: !!s.b[3], block: lo, to: [s.b[0] - cx, s.b[1] - cy, s.b[2] - STOCK.z], blocks: seg.length, prog: Math.min(1, t / total), time: s.realStart + s.real * f, total: realTotal, vol: vf.volume() / 1000, load: loadF });
      }
    }
  };

  // camera: an easy iso, with a one-time fly-in the first time the app shows a backplot
  controls.target.set(cx, cy, 8);
  const home = () => { camera.position.set(cx + 105, cy - 135, 115); controls.target.set(cx, cy, 8); controls.update(); };
  home();
  const motion = !reducedMotion();
  let auto = autoRotate && motion;
  controls.addEventListener('start', () => { auto = false; });
  if (motion && !introDone) {
    introDone = true;
    const t0 = performance.now(), from = new T.Vector3(cx + 190, cy - 40, 60), to = camera.position.clone();
    camera.position.copy(from); controls.update();
    st.animate((now) => {
      const t = (now - t0) / 1000, w = (2 * Math.PI) / 0.9, e = t >= 1.4 ? 1 : 1 - (1 + w * t) * Math.exp(-w * t);
      camera.position.lerpVectors(from, to, e); controls.update();
      return t < 1.4;
    });
  }

  // ---- the player: runs on the stage's on-demand loop only while playing
  // the cycle runs once and stops on the finished part (Play runs it again): nothing keeps the GPU busy
  // while you read
  let playing = motion, speed = 1, clock = 0, running = false;
  const frame = (now, dt) => {
    if (!playing) { running = false; return false; }
    if (auto) controls.rotate(dt * 0.12, 0);
    clock += dt * speed;
    if (clock >= total) { clock = total; place(total, dt); playing = false; running = false; sync(); st.invalidate(); return false; }
    place(clock, dt);
    tool.rotation.z -= dt * 22 * Math.min(speed, 2); // M03: clockwise seen from the spindle
    return true;
  };
  const run = () => { if (!running) { running = true; st.animate(frame); } };
  const seek = (fr) => { clock = Math.max(0, Math.min(1, fr)) * total; place(clock, 0); st.invalidate(); };

  const ctl = document.createElement('div');
  ctl.className = 'bp-ctl';
  ctl.setAttribute('role', 'group');
  ctl.setAttribute('aria-label', 'Backplot controls');
  ctl.innerHTML = `<button type="button" class="bp-btn" data-bp="play"></button>`
    + `<button type="button" class="bp-btn" data-bp="restart" aria-label="Restart" title="Restart">${ICON.restart}</button>`
    + `<button type="button" class="bp-btn bp-speed" data-bp="speed" aria-label="Speed 1×" title="Speed">1×</button>`;
  el.append(ctl);
  const pb = ctl.querySelector('[data-bp="play"]');
  const sync = () => {
    pb.innerHTML = playing ? ICON.pause : ICON.play;
    pb.setAttribute('aria-label', playing ? 'Pause' : 'Play');
    pb.title = playing ? 'Pause' : 'Play';
    ctl.classList.toggle('is-paused', !playing);
  };
  ctl.addEventListener('click', (e) => {
    const b = e.target.closest('[data-bp]');
    if (!b) return;
    const a = b.dataset.bp;
    if (a === 'play') { playing = !playing; if (playing && clock >= total) clock = 0; }
    else if (a === 'restart') { clock = 0; place(0, 0); playing = true; }
    else if (a === 'speed') {
      speed = SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length];
      const lab = (speed === 0.5 ? '½' : speed) + '×';
      b.textContent = lab; b.setAttribute('aria-label', 'Speed ' + lab);
    }
    if (playing) run();
    sync(); st.invalidate();
  });
  sync();

  // scrub: press and drag on the DRO cycle bar
  const bar = el.closest('.screen')?.querySelector('.dro-prog');
  let drag = false, was = false;
  const at = (e) => { const r = bar.getBoundingClientRect(); return (e.clientX - r.left) / r.width; };
  const onDown = (e) => { drag = true; was = playing; playing = false; bar.setPointerCapture?.(e.pointerId); bar.classList.add('is-drag'); seek(at(e)); sync(); };
  const onMove = (e) => { if (drag) seek(at(e)); };
  const onUp = () => { if (!drag) return; drag = false; bar.classList.remove('is-drag'); if (was) { playing = true; run(); } sync(); };
  if (bar) { bar.addEventListener('pointerdown', onDown); bar.addEventListener('pointermove', onMove); bar.addEventListener('pointerup', onUp); bar.addEventListener('pointercancel', onUp); }

  if (playing) run();
  else { clock = total; place(total, 0); st.invalidate(); } // reduced motion: show the finished part, ready to play

  const dispose = () => {
    if (bar) { bar.removeEventListener('pointerdown', onDown); bar.removeEventListener('pointermove', onMove); bar.removeEventListener('pointerup', onUp); bar.removeEventListener('pointercancel', onUp); }
    ctl.remove(); chips.dispose(); st.dispose();
  };
  dispose.still = (fr) => { playing = false; seek(fr); sync(); st.invalidate(); }; // one frame of the cycle (library pictures)
  return dispose;
}
