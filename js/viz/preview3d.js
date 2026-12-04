// 3D operation previews: stock, finished part, toolpath (blue feed, amber rapid)
// and a tool running along it. Three.js is loaded lazily the first time a
// preview is shown so the rest of the site stays light.

import { createStage, endMill, cssVar, reducedMotion, isDarkTheme, three } from './stage3d.js';
import { createVerify, createChips, colletChuck, heightsFromObject, dilate } from './verify.js';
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
const circlePts = (cx, cy, r, z, ccw = true, seg = 48, a0 = 0) => {
  const pts = [];
  for (let i = 0; i <= seg; i++) { const a = a0 + (ccw ? 1 : -1) * (i / seg) * Math.PI * 2; pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a), z]); }
  return pts;
};

// Each scene: { part: (THREE) => Mesh geometry, toolR, path: [[x,y,z,rapid?]...] }
// A path is built with a small builder that marks rapid vs feed moves.
function builder() {
  const p = [];
  return {
    rapid(x, y, z) { p.push([x, y, z, 1]); return this; },
    feed(x, y, z) { p.push([x, y, z, 0]); return this; },
    feedPts(pts) { for (const q of pts) p.push([q[0], q[1], q[2], 0]); return this; },
    pts: p,
  };
}

const cx = STOCK.x / 2, cy = STOCK.y / 2;
const SAFE = 40;

const scenes = {
  facing() {
    const R = 25, top = STOCK.z, cut = top - 1;
    const b = builder();
    const y0 = -R * 0.6, y1 = STOCK.y + R * 0.6, step = (y1 - y0) / Math.ceil((y1 - y0) / (R * 1.4));
    b.rapid(-R - 10, y0, SAFE).rapid(-R - 10, y0, cut + 2).feed(-R - 10, y0, cut);
    for (let y = y0; y <= y1 + 0.01; y += step) {
      b.feed(-R - 10, y, cut).feed(STOCK.x + R + 10, y, cut);
      if (y + step <= y1 + 0.01) b.rapid(STOCK.x + R + 10, y, cut + 2).rapid(-R - 10, y + step, cut + 2).feed(-R - 10, y + step, cut);
    }
    b.rapid(STOCK.x + R + 10, y1, SAFE);
    return { toolR: R, toolH: 30, tool: 'face', path: b.pts, part: (T) => box(T, STOCK.x, STOCK.y, cut) };
  },
  contour() {
    const R = 5, w = 70, h = 46, rc = 6, ztop = STOCK.z;
    const b = builder();
    const levels = [17, 9, 0.0].map((z) => z);
    b.rapid(cx, cy - h / 2 - R - 12, SAFE);
    levels.forEach((z, i) => {
      const sx = cx, sy = cy - h / 2 - R, lc = sy - 10;
      const arc = (a0, a1) => { for (let k = 0; k <= 8; k++) { const a = a0 + ((a1 - a0) * k) / 8; b.feed(sx + 10 * Math.cos(a), lc + 10 * Math.sin(a), z); } };
      if (i === 0) b.rapid(sx + 10, lc, ztop + 2);
      b.feed(sx + 10, lc, z);
      arc(0, Math.PI / 2); // tangent arc lead-in
      b.feedPts(rrPoints(cx, cy, w + 2 * R, h + 2 * R, rc + R, z, false)); // clockwise = climb
      arc(Math.PI / 2, Math.PI); // arc lead-out
      if (i < levels.length - 1) b.rapid(sx - 10, lc, z + 2).rapid(sx + 10, lc, z + 2);
    });
    b.rapid(cx - 10, cy - h / 2 - R - 10, SAFE);
    return {
      toolR: R, toolH: 35, path: b.pts, skin: 4,
      part: (T) => {
        const g = new T.Group();
        g.add(mesh(T, box(T, STOCK.x, STOCK.y, 0.01)));
        g.add(mesh(T, extrude(T, roundedRect(new T.Shape(), cx, cy, w, h, rc), ztop)));
        return g;
      },
      noStockSolid: true,
    };
  },
  pocket(kind = 'spiral') {
    const R = 5, w = 64, h = 40, rc = 6, depth = 12, zf = STOCK.z - depth;
    const b = builder();
    b.rapid(cx, cy, SAFE).rapid(cx, cy, STOCK.z + 2);
    const levels = [STOCK.z - 6, zf];
    let zPrev = STOCK.z;
    for (const z of levels) {
      b.feedPts(helixPts(cx, cy, 3, zPrev + 0.5, z, 1.2));
      const offs = [];
      const W2 = w - 2 * R, H2 = h - 2 * R;
      for (let o = 0; H2 - 2 * o * 6 > 0; o++) offs.unshift([W2 - 2 * o * 6, H2 - 2 * o * 6]);
      for (const [ww, hh] of offs) {
        const r = kind === 'area' ? Math.min(ww, hh) / 2 : Math.max(0.5, rc - R);
        b.feedPts(rrPoints(cx, cy, ww, hh, r, z, true));
      }
      b.rapid(cx, cy - (h - 2 * R) / 2, z + 1).rapid(cx, cy, z + 1);
      zPrev = z;
    }
    b.rapid(cx, cy, SAFE);
    return {
      toolR: R, toolH: 35, path: b.pts,
      part: (T) => blockWith(T, (s) => s.holes.push(roundedRect(new T.Path(), cx, cy, w, h, rc, false)), depth),
    };
  },
  area() { return scenes.pocket('area'); },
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
  dynamic() {
    // Open pocket cleared from outside with trochoidal loops.
    const R = 5, depth = 18, zf = STOCK.z - depth, y0 = 14, y1 = STOCK.y - 14;
    const b = builder();
    const x0 = 20;
    b.rapid(x0 - 14, y0 - 10, SAFE).rapid(x0 - 14, y0 - 10, zf).feed(x0 - 14, y0, zf);
    const rl = 6, adv = 1.6;
    let x = x0 - 8, row = 0;
    for (let yc = y0 + R; yc <= y1 - R + 0.01; yc += 8, row++) {
      const dirR = row % 2 === 0;
      const xs = dirR ? x0 - 8 : STOCK.x - x0 + 8, xe = dirR ? STOCK.x - x0 + 8 : x0 - 8;
      const n = Math.floor(Math.abs(xe - xs) / adv);
      for (let i = 0; i <= n; i++) {
        const c = xs + (dirR ? 1 : -1) * i * adv;
        const a = (i / 6) * Math.PI * 2;
        b.feed(c + rl * Math.cos(a) * 0.6, yc + rl * Math.sin(a), zf);
      }
      x = xe;
    }
    b.rapid(x, y1, SAFE);
    return {
      toolR: R, toolH: 40, path: b.pts,
      part: (T) => {
        const g = new T.Group();
        g.add(mesh(T, box(T, STOCK.x, STOCK.y, zf)));
        const wallB = new T.Shape(); roundedRect(wallB, cx, 5, STOCK.x, 10, 0);
        const wallT = new T.Shape(); roundedRect(wallT, cx, STOCK.y - 5, STOCK.x, 10, 0);
        g.add(mesh(T, extrude(T, wallB, STOCK.z))); g.add(mesh(T, extrude(T, wallT, STOCK.z)));
        return g;
      },
      noStockSolid: true,
    };
  },
  drill() {
    const holes = [];
    for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) holes.push([25 + i * 25, 22 + j * 26]);
    const r = 4, depth = 20, Rz = STOCK.z + 3;
    const b = builder();
    b.rapid(holes[0][0], holes[0][1], SAFE);
    holes.forEach(([x, y], i) => {
      b.rapid(x, y, Rz);
      let z = STOCK.z;
      while (z > STOCK.z - depth + 0.01) { const z2 = Math.max(STOCK.z - depth, z - 7); b.feed(x, y, z2); if (z2 > STOCK.z - depth) { b.rapid(x, y, Rz).rapid(x, y, z2 + 1); } z = z2; }
      b.rapid(x, y, Rz);
    });
    b.rapid(holes[5][0], holes[5][1], SAFE);
    return {
      toolR: r, toolH: 45, tip: true, path: b.pts,
      part: (T) => blockWith(T, (s) => holes.forEach(([x, y]) => s.holes.push(circleHole(T, x, y, r))), depth),
    };
  },
  circle() {
    const R = 5, hr = 15, depth = 14, zf = STOCK.z - depth;
    const b = builder();
    b.rapid(cx, cy, SAFE).rapid(cx, cy, STOCK.z + 2);
    b.feedPts(helixPts(cx, cy, 3, STOCK.z + 0.5, zf, 1.5));
    for (let rr = 6; rr < hr - R; rr += 3.5) b.feed(cx + rr, cy, zf).feedPts(circlePts(cx, cy, rr, zf));
    b.feed(cx + hr - R - 3, cy, zf);
    for (let i = 0; i <= 12; i++) { const a = Math.PI + (i / 12) * (Math.PI / 2); b.feed(cx + hr - R - 3 + 3 * Math.cos(a) + 3, cy - 3 + 3 * Math.sin(a) + 3, zf); }
    b.feedPts(circlePts(cx, cy, hr - R, zf));
    b.rapid(cx, cy, SAFE);
    return { toolR: R, toolH: 35, path: b.pts, part: (T) => blockWith(T, (s) => s.holes.push(circleHole(T, cx, cy, hr)), depth) };
  },
  helix() {
    const R = 6, hr = 14, depth = 22, zf = STOCK.z - depth;
    const b = builder();
    b.rapid(cx + hr - R, cy, SAFE).rapid(cx + hr - R, cy, STOCK.z + 1);
    b.feedPts(helixPts(cx, cy, hr - R, STOCK.z + 1, zf, 3));
    b.feedPts(circlePts(cx, cy, hr - R, zf));
    b.rapid(cx, cy, zf + 1).rapid(cx, cy, SAFE);
    return { toolR: R, toolH: 40, path: b.pts, part: (T) => blockWith(T, (s) => s.holes.push(circleHole(T, cx, cy, hr)), STOCK.z - 0.01) };
  },
  thread() {
    const R = 6, hr = 12, depth = 18, zf = STOCK.z - depth + 2;
    const b = builder();
    b.rapid(cx, cy, SAFE).rapid(cx, cy, zf);
    for (let i = 0; i <= 10; i++) { const a = Math.PI + (i / 10) * Math.PI; const rr = (hr - R) / 2; b.feed(cx + rr + rr * Math.cos(a), cy + rr * Math.sin(a), zf); }
    b.feedPts(helixPts(cx, cy, hr - R, zf, STOCK.z - 2, 1.5, true, 48));
    b.rapid(cx, cy, STOCK.z - 2).rapid(cx, cy, SAFE);
    return { toolR: R, toolH: 40, thread: true, path: b.pts, part: (T) => blockWith(T, (s) => s.holes.push(circleHole(T, cx, cy, hr)), STOCK.z - 0.01) };
  },
  'model-chamfer'() {
    // Boss with a 2 mm chamfer on its top edge; 90° chamfer mill, tip 0.4 mm below the chamfer.
    const w = 64, h = 44, rc = 8, ch = 2, tip = 0.4, top = STOCK.z, zb = 15;
    const z = top - ch - tip, o = tip; // 45° cone: the axis sits `tip` outside the outline
    const b = builder();
    const sx = cx, sy = cy - h / 2 - o;
    b.rapid(sx, sy - 12, SAFE).rapid(sx, sy - 12, z + 3).feed(sx, sy - 12, z).feed(sx, sy, z);
    b.feedPts(rrPoints(cx, cy, w + 2 * o, h + 2 * o, rc + o, z, false));
    b.feed(sx, sy - 12, z).rapid(sx, sy - 12, SAFE);
    return {
      toolR: 4, toolH: 30, tool: 'chamfer', path: b.pts,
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
    // Six drilled holes (two sizes) chamfered with one 90° spot/chamfer tool: down to the depth that gives the width.
    const holes = [[25, 22, 4], [50, 22, 4], [75, 22, 4], [25, 48, 6], [50, 48, 6], [75, 48, 6]];
    const b = builder(), w = 1, Rz = STOCK.z + 3;
    b.rapid(holes[0][0], holes[0][1], SAFE);
    holes.forEach(([x, y, r]) => { b.rapid(x, y, Rz).feed(x, y, STOCK.z - (r + w)).rapid(x, y, Rz); });
    b.rapid(holes[5][0], holes[5][1], SAFE);
    return { toolR: 8, toolH: 40, tool: 'chamfer', path: b.pts, part: (T) => blockWith(T, (s) => holes.forEach(([x, y, r]) => s.holes.push(circleHole(T, x, y, r + w))), 18) };
  },
  engrave() {
    // The letters "MC" engraved 0.4 deep with a 60° engraving tool, one stroke at a time.
    const z = STOCK.z - 0.4, sc = 1.1, ox = 18, oy = 15;
    const strokes = [
      [[0, 0], [0, 36], [14, 14], [28, 36], [28, 0]],
      [[66, 30], [60, 35], [50, 36], [42, 32], [38, 24], [38, 12], [42, 4], [50, 0], [60, 1], [66, 6]],
    ].map((st) => st.map(([x, y]) => [ox + x * sc, oy + y * sc * 1.05]));
    const b = builder();
    b.rapid(strokes[0][0][0], strokes[0][0][1], SAFE);
    strokes.forEach((st) => { b.rapid(st[0][0], st[0][1], STOCK.z + 2).feed(st[0][0], st[0][1], z).feedPts(st.map(([x, y]) => [x, y, z])); const e = st.at(-1); b.rapid(e[0], e[1], STOCK.z + 2); });
    const e = strokes.at(-1).at(-1); b.rapid(e[0], e[1], SAFE);
    return { toolR: 3, toolH: 30, tool: 'chamfer', feed: 60, path: b.pts, part: (T) => box(T, STOCK.x, STOCK.y, STOCK.z - 0.5) };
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
      toolR: R, toolH: 30, tool: 'ball', feed: 90, path: b.pts,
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
    return { toolR: R, toolH: 30, tool: 'ball', feed: 80, path: b.pts, part: (T) => mesh(T, heightField(T, hf)) };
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
    return { toolR: R, toolH: 30, tool: 'ball', feed: 80, path: b.pts, part: (T) => mesh(T, heightField(T, hf)) };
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
scenes.peel = scenes.slot;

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
  return { toolR: R, toolH: 30, tool: 'ball', path: b.pts, feed: 90, part: (T) => mesh(T, heightField(T, hf)) };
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
// The backplot: machined part, ghost stock, the toolpath in fat lines (faint full path, bright trail,
// dashed amber rapids), a real end mill running along it, a soft shadow under it all.
let introDone = false;
export async function mountPreview(el, kind, { autoRotate = true, onTick = null } = {}) {
  await load();
  const T = THREE;
  const make = scenes[kind] || scenes.contour;
  const sc = make();
  const fitBox = () => new T.Box3(new T.Vector3(cx - 66, cy - 46, -8), new T.Vector3(cx + 66, cy + 46, 40));
  const st = await createStage(el, { fit: fitBox, onTheme: () => applyColors(), exposure: 1.0, viewBar: false });
  const { scene, camera, controls } = st;
  const c = (n) => cssVar(n, el);

  // materials
  const mats = {};
  mats.part = st.materials.metal(0xc5ccd4, { roughness: 0.3, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
  partMat = mats.part;
  mats.edge = new T.LineBasicMaterial({ transparent: true, opacity: 0.35 });
  mats.stock = st.materials.glass(0x9fb4c8, { opacity: 0.07 });
  mats.stockEdge = new T.LineBasicMaterial({ transparent: true, opacity: 0.5 });

  // the stock is cut live (height field); some jobs start from an already-machined state
  const coarse = matchMedia('(pointer: coarse)').matches;
  const cell = coarse ? 0.8 : 0.6;
  const vf = createVerify(T, { sx: STOCK.x, sy: STOCK.y, top: STOCK.z, cell });
  const startMode = sc.tool === 'ball' ? 'finish' : ['model-chamfer', 'chamfer-drill', 'thread'].includes(kind) ? 'part' : sc.skin ? 'skin' : 'block';
  if (startMode !== 'block') {
    let part = sc.part(T);
    if (part.isBufferGeometry) part = mesh(T, part);
    const hs = heightsFromObject(T, st.renderer, part, { sx: STOCK.x, sy: STOCK.y, cell });
    if (hs) { if (startMode === 'finish') for (let k = 0; k < hs.length; k++) hs[k] = Math.min(STOCK.z, hs[k] + 0.7); vf.setStart(startMode === 'skin' ? dilate(hs, { sx: STOCK.x, sy: STOCK.y, cell }, sc.skin) : hs); }
    part.traverse?.((o) => o.geometry?.dispose?.());
  }
  scene.add(vf.mesh);
  scene.add(st.contactShadow(new T.Box3(new T.Vector3(0, 0, 0), new T.Vector3(STOCK.x, STOCK.y, STOCK.z)), { opacity: 0.32, spread: 1.5 }));
  const chips = createChips(T, { size: Math.max(1.1, sc.toolR * 0.22) });
  scene.add(chips.points);
  const cutKind = sc.tool === 'ball' ? 'ball' : sc.tool === 'chamfer' ? 'chamfer' : sc.tip ? 'drill' : 'flat';
  const drawKind = sc.tool === 'face' ? 'face' : cutKind;

  // toolpath
  const P = sc.path;
  const feedSegs = [], rapidSegs = [];
  for (let i = 1; i < P.length; i++) (P[i][3] ? rapidSegs : feedSegs).push(P[i - 1][0], P[i - 1][1], P[i - 1][2], P[i][0], P[i][1], P[i][2]);
  const full = st.fatLines(feedSegs, { width: 1.4, opacity: 0.4 });
  const rapid = st.fatLines(rapidSegs, { width: 1.6, dashed: true, dash: 2.5, gap: 2 });
  const trail = st.fatLines(feedSegs, { width: 2.8 });
  trail.geometry.instanceCount = 0;
  scene.add(full, rapid, trail);

  // tool
  const tool = endMill(T, { R: sc.toolR, L: sc.toolH, flute: Math.min(sc.toolH * 0.55, sc.toolR * 4.4), kind: drawKind, z: cutKind === 'drill' ? 2 : 3 });
  if (kind !== 'facing') tool.add(colletChuck(T, { bore: Math.min(sc.toolR, 8), at: sc.toolH, scale: Math.max(0.7, Math.min(1.2, sc.toolR / 5)) }));
  scene.add(tool);

  const applyColors = () => {
    const dark = isDarkTheme();
    vf.setColors(dark ? [0.2, 0.215, 0.235] : [0.56, 0.58, 0.61], dark ? [0.52, 0.56, 0.61] : [0.93, 0.95, 0.97]);
    full.material.color.set(c('--feed')); trail.material.color.set(c('--feed')); rapid.material.color.set(c('--rapid'));
    st.invalidate();
  };
  applyColors();

  // timing along path (rapids 4× faster)
  const seg = [];
  let total = 0, feedIdx = 0;
  for (let i = 1; i < P.length; i++) {
    const len = Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1], P[i][2] - P[i - 1][2]);
    const dur = Math.max(len / (P[i][3] ? 160 : sc.feed || 40), 1e-4);
    seg.push({ a: P[i - 1], b: P[i], dur, start: total, done: feedIdx });
    if (!P[i][3]) feedIdx++;
    total += dur;
  }
  // walk the path from where we were to where we are, stamping the cutter every ~0.8 cell
  let cutSeg = 0, cutF = 0, lastLoop = -1;
  const cutTo = (si, f) => {
    let got = 0;
    while (cutSeg < si || (cutSeg === si && cutF < f)) {
      const s = seg[cutSeg], to = cutSeg < si ? 1 : f;
      if (!s.b[3] && Math.min(s.a[2], s.b[2]) < STOCK.z + 0.01) {
        const len = Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1], s.b[2] - s.a[2]);
        const n = Math.max(1, Math.ceil((len * (to - cutF)) / (cell * 0.8)));
        for (let k = 1; k <= n; k++) {
          const u = cutF + ((to - cutF) * k) / n;
          got += vf.cut(s.a[0] + (s.b[0] - s.a[0]) * u, s.a[1] + (s.b[1] - s.a[1]) * u, s.a[2] + (s.b[2] - s.a[2]) * u, sc.toolR, cutKind);
        }
      }
      if (to >= 1) { cutSeg++; cutF = 0; if (cutSeg >= seg.length) break; } else cutF = to;
    }
    return got;
  };
  let lastTick = 0, loadF = 0;
  const place = (t, dt = 0) => {
    const loop = Math.floor(t / (total + 1.5));
    if (loop !== lastLoop) { lastLoop = loop; vf.reset(); chips.clear(); cutSeg = 0; cutF = 0; }
    const tt = t % (total + 1.5);
    let lo = 0, hi = seg.length - 1;
    while (lo < hi) { const mid = (lo + hi) >> 1; if (seg[mid].start + seg[mid].dur <= tt) lo = mid + 1; else hi = mid; }
    const s = seg[lo];
    const f = Math.min(1, Math.max(0, (tt - s.start) / s.dur));
    tool.position.set(s.a[0] + (s.b[0] - s.a[0]) * f, s.a[1] + (s.b[1] - s.a[1]) * f, s.a[2] + (s.b[2] - s.a[2]) * f);
    tool.rotation.z -= 0.35; // the spindle turns
    trail.geometry.instanceCount = s.done;
    const got = tt <= total ? cutTo(lo, f) : 0;
    vf.flush();
    loadF += ((dt > 0 ? Math.min(1, got / (dt * sc.toolR * sc.toolR * 30)) : 0) - loadF) * 0.15;
    if (got > 0.05) chips.emit(tool.position.x, tool.position.y, tool.position.z + 0.5, sc.toolR, Math.min(3, 1 + Math.floor(got / 4)));
    chips.step(dt);
    if (onTick) {
      const now = performance.now();
      if (now - lastTick > 70) {
        lastTick = now;
        const p = tool.position;
        onTick({ x: p.x - cx, y: p.y - cy, z: p.z - STOCK.z, rapid: !!s.b[3], block: lo, to: [s.b[0] - cx, s.b[1] - cy, s.b[2] - STOCK.z], blocks: seg.length, prog: Math.min(1, tt / total), time: Math.min(tt, total), total, vol: vf.volume() / 1000, load: loadF });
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

  const animateTool = motion;
  const t0 = performance.now();
  if (animateTool) {
    st.animate((now, dt) => {
      if (auto) controls.rotate(dt * 0.12, 0);
      place((now - t0) / 1000, dt);
      return true;
    });
  } else {
    tool.position.set(P[0][0], P[0][1], P[0][2]); trail.geometry.instanceCount = feedSegs.length / 6;
    cutTo(seg.length - 1, 1); vf.flush();
    onTick?.({ x: P[0][0] - cx, y: P[0][1] - cy, z: P[0][2] - STOCK.z, rapid: true, block: 0, to: [P[0][0] - cx, P[0][1] - cy, P[0][2] - STOCK.z], blocks: seg.length, still: true });
    st.invalidate();
  }

  return () => { chips.dispose(); st.dispose(); };
}
