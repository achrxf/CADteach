// The toolpath each "How to select" guide produces once the geometry is picked correctly.
// buildResult(opId, picks) returns:
//   moves: [{ p2: [[sx,sy]...] (drawing), p3: [[X,Y,Z]...] (3D, Z up), rapid }]
//   tool: { r, type: 'flat'|'ball'|'chamfer'|'drill'|'face' }, note, solid: description of the part for 3D
// Drawing units are treated as mm. The drawings are top views (Y down on screen), except Lofted
// (oblique) and Revolved (side view), which give their own 2D projection.
import { rr, circ, obround, loftProj, loftH, loftSec, CORE, coreH, DOME, domeH } from '../data/select.js';

const TAU = Math.PI * 2;
const top = (pts, z) => pts.map(([x, y, zz]) => [x, y, zz ?? z]);
// one move from top-view points (x, y, z)
const mv = (pts, rapid = false) => ({ p2: pts.map(([x, y]) => [x, y]), p3: pts.map(([x, y, z]) => [x, -y, z]), rapid });
const lerp = (a, b, t) => a + (b - a) * t;
const closeLoop = (pts) => [...pts, pts[0]];

function centroid(pts) { let x = 0, y = 0; for (const p of pts) { x += p[0]; y += p[1]; } return [x / pts.length, y / pts.length]; }
// offset a closed, roughly convex loop; d > 0 = away from its centre
function offsetLoop(pts, d) {
  const c = centroid(pts), n = pts.length;
  return pts.map((p, i) => {
    const a = pts[(i - 1 + n) % n], b = pts[(i + 1) % n];
    let tx = b[0] - a[0], ty = b[1] - a[1]; const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l;
    let nx = ty, ny = -tx;
    if (nx * (p[0] - c[0]) + ny * (p[1] - c[1]) < 0) { nx = -nx; ny = -ny; }
    return [p[0] + nx * d, p[1] + ny * d];
  });
}
// keep only the parts of a polyline where keep(p) is true
function clip(pts, keep) {
  const out = []; let cur = [];
  for (const p of pts) { if (keep(p)) cur.push(p); else if (cur.length) { if (cur.length > 1) out.push(cur); cur = []; } }
  if (cur.length > 1) out.push(cur);
  return out;
}
function resample(pts, step) {
  const out = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(l / step));
    for (let k = 1; k <= n; k++) out.push([lerp(a[0], b[0], k / n), lerp(a[1], b[1], k / n)]);
  }
  return out;
}
// trochoidal (dynamic) motion along a polyline: small loops of radius rho, advancing `pitch` per loop
function troch(pts, rho, pitch) {
  const P = resample(pts, 1), out = [];
  let s = 0;
  for (let i = 1; i < P.length; i++) {
    const a = P[i - 1], b = P[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, tx = (b[0] - a[0]) / l, ty = (b[1] - a[1]) / l;
    s += l;
    const th = (s / pitch) * TAU;
    out.push([b[0] + rho * (Math.cos(th) * tx - Math.sin(th) * ty), b[1] + rho * (Math.cos(th) * ty + Math.sin(th) * tx)]);
  }
  return out;
}
// a closed loop resampled to exactly n points by arc length, starting at its first point
function resampleN(pts, n) {
  const P = closeLoop(pts), L = [0];
  for (let i = 1; i < P.length; i++) L.push(L[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
  const tot = L.at(-1), out = []; let j = 1;
  for (let k = 0; k <= n; k++) {
    const s = (k / n) * tot;
    while (j < L.length - 1 && L[j] < s) j++;
    const u = (s - L[j - 1]) / (L[j] - L[j - 1] || 1);
    out.push([lerp(P[j - 1][0], P[j][0], u), lerp(P[j - 1][1], P[j][1], u)]);
  }
  return out;
}
const orient = (ent, pick) => {
  let pts = ent.pts.slice();
  if (ent.closed) pts = [...pts.slice(pick.start), ...pts.slice(0, pick.start + 1)];
  if (pick.rev) pts.reverse();
  return pts;
};
const helix = (cx, cy, r, z0, z1, pitch, a0 = -Math.PI / 2) => {
  const turns = Math.abs(z1 - z0) / pitch, n = Math.max(24, Math.ceil(turns * 48)), out = [];
  for (let i = 0; i <= n; i++) { const t = i / n, a = a0 + t * turns * TAU; out.push([cx + r * Math.cos(a), cy + r * Math.sin(a), lerp(z0, z1, t)]); }
  return out;
};
const ring = (cx, cy, r, z, n = 64, a0 = -Math.PI / 2) => Array.from({ length: n + 1 }, (_, i) => [cx + r * Math.cos(a0 + (i / n) * TAU), cy + r * Math.sin(a0 + (i / n) * TAU), z]);

// ---------------------------------------------------------------- part solids (for 3D)
const PLATE = {
  kind: 'layers',
  layers: [
    { z0: -30, z1: -10, outer: rr(20, 20, 400, 240, 14), holes: [circ(250, 110, 6, 24), circ(370, 110, 6, 24), circ(250, 220, 6, 24), circ(370, 220, 6, 24), circ(310, 165, 22, 48)] },
    { z0: -10, z1: 0, outer: rr(20, 20, 400, 240, 14), holes: [rr(50, 50, 210, 200, 10), obround(256, 364, 62, 12), circ(250, 110, 6, 24), circ(370, 110, 6, 24), circ(250, 220, 6, 24), circ(370, 220, 6, 24), circ(310, 165, 22, 48)] },
    { z0: -10, z1: 0, outer: circ(130, 125, 26, 48), holes: [] },
  ],
};
const CHAMFER = {
  kind: 'layers',
  layers: [
    { z0: -30, z1: -15, outer: rr(20, 20, 400, 240, 4), holes: [] },
    { z0: -15, z1: 0, outer: rr(20, 20, 400, 240, 4), holes: [rr(60, 60, 220, 200, 10)] },
    { z0: 0, z1: 10, outer: rr(250, 60, 370, 160, 6), holes: [] },
  ],
};

// ---------------------------------------------------------------- generators
const G = {};
const plate = (ops) => ({ solid: PLATE, ...ops });

G.facing = () => {
  const R = 25, moves = [], ys = [];
  for (let y = 20 + R * 0.6; y <= 240 - R * 0.6 + 0.1; y += (220 - R * 1.2) / Math.ceil((220 - R * 1.2) / (R * 1.5))) ys.push(y);
  const x0 = 20 - R - 6, x1 = 400 + R + 6;
  moves.push(mv([[x0 - 20, ys[0], 25], [x0 - 20, ys[0], 2]], true));
  const path = [[x0 - 20, ys[0], 0]];
  ys.forEach((y, i) => { const a = i % 2 ? x1 : x0, b = i % 2 ? x0 : x1; path.push([a, y, 0], [b, y, 0]); });
  moves.push(mv(path));
  const e = path[path.length - 1]; moves.push(mv([e, [e[0], e[1], 25]], true));
  return plate({ moves, tool: { r: R, type: 'face' }, note: 'Ø50 face mill, zigzag, running past the outline on both sides.' });
};

G.contour = (sc, picks) => {
  const R = 6, base = orient(sc.ents.outer, picks.outer), loop = offsetLoop(base, R);
  const c = centroid(base), s = loop[0], n = [s[0] - c[0], s[1] - c[1]], l = Math.hypot(...n);
  const lead = [s[0] + (n[0] / l) * 14, s[1] + (n[1] / l) * 14];
  const moves = [];
  for (const z of [-10, -20]) {
    moves.push(mv([[lead[0], lead[1], 25], [lead[0], lead[1], 2]], true));
    moves.push(mv([[lead[0], lead[1], z], [s[0], s[1], z], ...top(closeLoop(loop).slice(1), z), [lead[0], lead[1], z]]));
    moves.push(mv([[lead[0], lead[1], z], [lead[0], lead[1], 25]], true));
  }
  return plate({ moves, tool: { r: R, type: 'flat' }, note: 'Ø12 end mill, outside the outline, clockwise (climb), from the start point you picked. Two depth cuts.' });
};

function pocketRings(R, stepover, smooth = 10) {
  const rings = [], isl = [130, 125, 26];
  const inIsl = (p, d) => Math.hypot(p[0] - isl[0], p[1] - isl[1]) < isl[2] + d;
  for (let d = R; d < 75; d += stepover) {
    const lp = rr(50 + d, 50 + d, 210 - d, 200 - d, Math.max(2, smooth - d * 0.4), 8);
    for (const seg of clip(resample(closeLoop(lp), 3), (p) => !inIsl(p, R))) rings.push(seg);
  }
  for (let r = 26 + R; r < 80; r += stepover) {
    const lp = ring(130, 125, r, 0, 72).map(([x, y]) => [x, y]);
    for (const seg of clip(lp, (p) => p[0] > 50 + R && p[0] < 210 - R && p[1] > 50 + R && p[1] < 200 - R)) rings.push(seg);
  }
  return rings;
}
G.pocket = () => {
  const R = 6, rings = pocketRings(R, 7.5), moves = [];
  const s = rings[rings.length - 1][0];
  moves.push(mv([[s[0], s[1], 25], [s[0], s[1], 2]], true));
  moves.push(mv(helix(s[0], s[1], 4, 0, -10, 2)));
  rings.slice().reverse().forEach((seg, i) => {
    if (i) { const a = moves[moves.length - 1].p3.at(-1); moves.push(mv([[a[0], -a[1], 2], [seg[0][0], seg[0][1], 2]], true)); }
    moves.push(mv(top(seg, -10)));
  });
  return plate({ moves, tool: { r: R, type: 'flat' }, note: 'Ø12 end mill: helix in, offsets round the island and out to the wall at Z−10.' });
};

G['slot-mill'] = () => {
  const R = 8, moves = [], z = [-2, -4, -6];
  moves.push(mv([[256, 62, 25], [256, 62, 2]], true));
  const path = [[256, 62, 0]];
  z.forEach((zz, i) => { path.push([i % 2 ? 256 : 364, 62, zz]); path.push([i % 2 ? 364 : 256, 62, zz]); });
  path.push(...top(closeLoop(offsetLoop(obround(256, 364, 62, 12), -(12 - R) + 0.01)).map(([x, y]) => [x, y]), -6));
  moves.push(mv(path));
  const e = path.at(-1); moves.push(mv([e, [e[0], e[1], 25]], true));
  return plate({ moves, tool: { r: R, type: 'flat' }, note: 'Ø16 end mill: ramps down along the centre line, then one finish pass round the slot.' });
};

G['dynamic-mill'] = () => {
  const R = 5, rings = pocketRings(R, 11, 18), moves = [];
  const s = rings[rings.length - 1][0];
  moves.push(mv([[s[0], s[1], 25], [s[0], s[1], 2]], true));
  moves.push(mv(helix(s[0], s[1], 5, 0, -10, 1.5)));
  rings.slice().reverse().forEach((seg, i) => {
    const t = troch(seg, 4, 6);
    if (t.length < 2) return;
    if (i) { const a = moves[moves.length - 1].p3.at(-1); moves.push(mv([[a[0], -a[1], -9.5], [t[0][0], t[0][1], -9.5]], true)); }
    moves.push(mv(top(t, -10)));
  });
  return plate({ moves, tool: { r: R, type: 'flat' }, note: 'Ø10 end mill at full depth: small loops keep the engagement constant. The island (avoidance region) is never touched.' });
};

G['area-mill'] = () => {
  const R = 5, rings = pocketRings(R, 8, 22), moves = [];
  const s = rings[rings.length - 1][0];
  moves.push(mv([[s[0], s[1], 25], [s[0], s[1], 2]], true));
  moves.push(mv(helix(s[0], s[1], 5, 0, -10, 1.5)));
  rings.slice().reverse().forEach((seg, i) => {
    if (i) { const a = moves[moves.length - 1].p3.at(-1); moves.push(mv([[a[0], -a[1], -9.5], [seg[0][0], seg[0][1], -9.5]], true)); }
    moves.push(mv(top(seg, -10)));
  });
  return plate({ moves, tool: { r: R, type: 'flat' }, note: 'Ø10 end mill: smooth offsets with rounded corners, full depth, round the island.' });
};

G['dynamic-contour'] = (sc, picks) => {
  const R = 5, base = orient(sc.ents.outer, picks.outer), moves = [];
  [18, 11, R].forEach((d, i) => {
    const t = troch(closeLoop(offsetLoop(base, d)), d === R ? 0.01 : 3.5, 6);
    moves.push(mv([[t[0][0], t[0][1], 25], [t[0][0], t[0][1], 2]], true));
    moves.push(mv(top(t, -20)));
    const e = t.at(-1); moves.push(mv([[e[0], e[1], -20], [e[0], e[1], 25]], true));
  });
  return plate({ moves, tool: { r: R, type: 'flat' }, note: 'Ø10 end mill at full depth, stepping in on the wall with small loops; the last pass finishes it.' });
};

G.drill = (sc, picks) => {
  const ids = Object.entries(picks).sort((a, b) => a[1].order - b[1].order).map(([id]) => id);
  const moves = []; let prev = null;
  for (const id of ids) {
    const [x, y] = sc.ents[id].center;
    moves.push(mv(prev ? [[prev[0], prev[1], 3], [x, y, 3]] : [[x, y, 25], [x, y, 3]], true));
    moves.push(mv([[x, y, 3], [x, y, -8]]));
    moves.push(mv([[x, y, -8], [x, y, 1]], true));
    moves.push(mv([[x, y, 1], [x, y, -16]]));
    moves.push(mv([[x, y, -16], [x, y, 1]], true));
    moves.push(mv([[x, y, 1], [x, y, -32]]));
    moves.push(mv([[x, y, -32], [x, y, 3]], true));
    prev = [x, y];
  }
  moves.push(mv([[prev[0], prev[1], 3], [prev[0], prev[1], 25]], true));
  return plate({ moves, tool: { r: 4.25, type: 'drill' }, note: 'Ø8.5 drill, peck cycle, in the order you clicked the holes.' });
};

const bore = (kind) => () => {
  const cx = 310, cy = 165, R = kind === 'thread-mill' ? 7 : 8, rr0 = 22 - R, moves = [];
  moves.push(mv([[cx, cy, 25], [cx, cy, 2]], true));
  if (kind === 'circle-mill') {
    for (const z of [-5, -10, -15]) {
      moves.push(mv([[cx, cy, z + 5], [cx, cy, z], ...ring(cx, cy, rr0 * 0.5, z, 24, Math.PI).slice(0, 13), ...ring(cx, cy, rr0, z, 64), [cx, cy, z]]));
    }
  } else if (kind === 'helix-bore') {
    moves.push(mv([[cx, cy, 2], [cx, cy - rr0, 2], ...helix(cx, cy, rr0, 0, -15, 2.5), ...ring(cx, cy, rr0, -15, 64), [cx, cy, -15]]));
  } else {
    moves.push(mv([[cx, cy, 2], [cx, cy, -15]], true));
    moves.push(mv([[cx, cy, -15], ...ring(cx, cy, rr0 / 2, -15, 24, Math.PI).slice(0, 13), ...helix(cx, cy, rr0, -15, -1, 2, -Math.PI / 2), [cx, cy, -1]]));
  }
  moves.push(mv([[cx, cy, moves.at(-1).p3.at(-1)[2]], [cx, cy, 25]], true));
  const note = { 'circle-mill': 'Ø16 end mill: arc in from the centre, full circle, three depths.', 'helix-bore': 'Ø16 end mill: helix down the bore, one clean-up circle at the bottom.', 'thread-mill': 'Ø14 thread mill: down to the bottom, arc in, one helix up per thread pitch (climb).' }[kind];
  return plate({ moves, tool: { r: R, type: 'flat' }, note });
};
G['circle-mill'] = bore('circle-mill');
G['helix-bore'] = bore('helix-bore');
G['thread-mill'] = bore('thread-mill');

G['model-chamfer'] = (sc, picks) => {
  const moves = [];
  const ids = Object.entries(picks).sort((a, b) => a[1].order - b[1].order).map(([id]) => id);
  for (const id of ids) {
    const e = sc.ents[id];
    const inward = id === 'pocketEdge';
    const loop = closeLoop(offsetLoop(orient(e, picks[id]), inward ? -1.5 : 1.5));
    const z = id === 'bossEdge' ? 8.5 : -1.5;
    moves.push(mv([[loop[0][0], loop[0][1], 25], [loop[0][0], loop[0][1], z + 3]], true));
    moves.push(mv(top(loop, z)));
    moves.push(mv([[loop.at(-1)[0], loop.at(-1)[1], z], [loop.at(-1)[0], loop.at(-1)[1], 25]], true));
  }
  return { solid: CHAMFER, moves, tool: { r: 3, type: 'chamfer' }, note: 'Ø6 90° chamfer mill along each edge you picked, tip 1.5 below the edge.' };
};

G['peel-mill'] = (sc) => {
  const A = sc.ents.wallA.pts, B = sc.ents.wallB.pts;
  const mid = A.map((p, i) => [(p[0] + B[i][0]) / 2, (p[1] + B[i][1]) / 2]);
  const t = troch(mid, 12, 8), moves = [];
  moves.push(mv([[t[0][0] - 20, t[0][1], 25], [t[0][0] - 20, t[0][1], -12]], true));
  moves.push(mv(top([[t[0][0] - 20, t[0][1]], ...t], -12)));
  const e = t.at(-1); moves.push(mv([[e[0], e[1], -12], [e[0], e[1], 25]], true));
  const chan = [...A, ...B.slice().reverse()];
  return { solid: { kind: 'layers', layers: [{ z0: -30, z1: -12, outer: [[20, 40], [400, 40], [400, 220], [20, 220]], holes: [] }, { z0: -12, z1: 0, outer: [[20, 40], [400, 40], [400, 220], [20, 220]], holes: [chan] }] }, moves, tool: { r: 8, type: 'flat' }, note: 'Ø16 end mill: trochoidal peel between the two walls, coming in from the open end.' };
};


// ---------------------------------------------------------------- hole recipes and the rest of the gallery
const holeIds = (picks) => Object.entries(picks).sort((a, b) => a[1].order - b[1].order).map(([id]) => id);
const visit = (sc, ids, down) => {
  const moves = []; let prev = null;
  for (const id of ids) {
    const [x, y] = sc.ents[id].center;
    moves.push(mv(prev ? [[prev[0], prev[1], 3], [x, y, 3]] : [[x, y, 25], [x, y, 3]], true));
    down(moves, x, y, id);
    prev = [x, y];
  }
  if (prev) moves.push(mv([[prev[0], prev[1], 3], [prev[0], prev[1], 25]], true));
  return moves;
};
G['chamfer-drill'] = (sc, picks) => {
  const moves = visit(sc, holeIds(picks), (m, x, y, id) => { const z = -(id === 'bore' ? 23 : 7); m.push(mv([[x, y, 3], [x, y, z]])); m.push(mv([[x, y, z], [x, y, 3]], true)); });
  return plate({ moves, tool: { r: 12, type: 'chamfer' }, note: 'Ø25 90° spot drill: 1 mm chamfer on every hole, deeper on the big bore because it is bigger.' });
};
G['advanced-drill'] = (sc, picks) => {
  const moves = visit(sc, holeIds(picks), (m, x, y) => {
    m.push(mv([[x, y, 3], [x, y, -6]]));
    for (const z of [-14, -22]) { m.push(mv([[x, y, z + 8], [x, y, 1], [x, y, z + 7]], true)); m.push(mv([[x, y, z + 7], [x, y, z]])); }
    m.push(mv([[x, y, -22], [x, y, 1], [x, y, -21]], true)); m.push(mv([[x, y, -21], [x, y, -32]]));
    m.push(mv([[x, y, -32], [x, y, 3]], true));
  });
  return plate({ moves, tool: { r: 4.25, type: 'drill' }, note: 'Ø8.5 drill: slow entry segment, two pecked segments, slow break-out segment.' });
};
const recipe = (sc, ids, note) => {
  const spot = visit(sc, ids, (m, x, y) => { m.push(mv([[x, y, 3], [x, y, -5]])); m.push(mv([[x, y, -5], [x, y, 3]], true)); });
  const drillM = visit(sc, ids, (m, x, y) => { m.push(mv([[x, y, 3], [x, y, -32]])); m.push(mv([[x, y, -32], [x, y, 3]], true)); });
  return plate({ moves: [...spot, ...drillM], tool: { r: 4.25, type: 'drill' }, note });
};
G['process-hole'] = (sc, picks) => recipe(sc, holeIds(picks), 'From the process: spot drill on all four, then Ø8.5 drill through, in the library order.');
G['fbm-drill'] = (sc, picks) => recipe(sc, holeIds(picks), 'FBM wrote two operations: spot drill, then Ø8.5 drill (Chip Break), tools from your library.');
G['fbm-mill'] = (sc) => {
  // Same clearing as Pocket on the pocket (round the island), then the slot: what FBM writes for these features.
  const pocket = G.pocket ? G.pocket(sc, { pocket: { order: 1, role: 'a', start: 0 }, island: { order: 2, role: 'a', start: 0 } }) : { moves: [] };
  const R = 5, sl = offsetLoop(sc.ents.slot.pts, -R), slot = closeLoop(sl);
  const moves = [...pocket.moves];
  const last = moves.at(-1)?.p3.at(-1) || [sl[0][0], -sl[0][1], 25];
  moves.push(mv([[last[0], -last[1], 25], [slot[0][0], slot[0][1], 25], [slot[0][0], slot[0][1], -10]], true));
  moves.push(mv(top(slot, -10)));
  moves.push(mv([[slot.at(-1)[0], slot.at(-1)[1], -10], [slot.at(-1)[0], slot.at(-1)[1], 25]], true));
  return plate({ moves, tool: pocket.tool || { r: R, type: 'flat' }, note: 'FBM roughs the pocket round the island and finishes it, then the slot. Tools from your library.' });
};
const ENGRAVE = { kind: 'layers', layers: [{ z0: -20, z1: 0, outer: rr(20, 20, 400, 240, 6), holes: [] }] };
G.engrave = (sc, picks) => {
  const moves = [];
  for (const id of holeIds(picks)) {
    if (id === 'edge') continue;
    const loop = closeLoop(sc.ents[id].pts);
    moves.push(mv([[loop[0][0], loop[0][1], 25], [loop[0][0], loop[0][1], -0.3]], true));
    moves.push(mv(top(loop, -0.3)));
    moves.push(mv([[loop.at(-1)[0], loop.at(-1)[1], -0.3], [loop.at(-1)[0], loop.at(-1)[1], 25]], true));
  }
  return { solid: ENGRAVE, moves, tool: { r: 3, type: 'chamfer' }, note: '60° engraver, 0.3 deep, round each letter in the order of the window sort.' };
};
G['blend-mill'] = (sc, picks) => {
  const A = sc.ents.wallA.pts, B = sc.ents.wallB.pts, R = 6, n = 5, moves = [];
  const rows = [];
  for (let k = 0; k <= n; k++) { const t = k / n; const row = A.map((p, i) => [p[0], lerp(p[1] + R, B[i][1] - R, t)]); rows.push(k % 2 ? row.reverse() : row); }
  moves.push(mv([[rows[0][0][0] - 20, rows[0][0][1], 25], [rows[0][0][0] - 20, rows[0][0][1], -12]], true));
  moves.push(mv(top([[rows[0][0][0] - 20, rows[0][0][1]], ...rows.flat()], -12)));
  const e = rows.at(-1).at(-1); moves.push(mv([[e[0], e[1], -12], [e[0], e[1], 25]], true));
  const peelSolid = G['peel-mill'](sc, picks).solid;
  return { solid: peelSolid, moves, tool: { r: R, type: 'flat' }, note: 'Ø12 end mill: zigzag passes that change shape from wall 1 to wall 2.' };
};

// ---------------------------------------------------------------- wireframe toolpaths: rows of a surface
const rowsMoves = (rows, zigzag = true, proj = null) => {
  const moves = [];
  rows.forEach((row, i) => {
    const r = zigzag && i % 2 ? row.slice().reverse() : row;
    const m = { p3: r.map(([x, y, z]) => [x, y, z]), p2: r.map((p) => (proj ? proj(...p) : [p[0], -p[1]])), rapid: false };
    if (i) { const a = moves.at(-1).p3.at(-1), b = m.p3[0]; moves.push({ p3: [a, b], p2: [moves.at(-1).p2.at(-1), m.p2[0]], rapid: false }); }
    moves.push(m);
  });
  return moves;
};
const surf = (rows) => ({ kind: 'rows', rows });

G['swept-2d'] = () => {
  const r = 22, n = 12, rows = [];
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * (Math.PI / 2), inset = r * (1 - Math.sin(a)), z = -r * (1 - Math.cos(a));
    rows.push(resampleN(rr(170 + inset, 50 + inset, 400 - inset, 230 - inset, Math.max(1, 28 - inset), 8), 160).map(([x, y]) => [x, -y, z]));
  }
  const moves = rowsMoves(rows, false);
  const wall = [rows.at(-1), rows.at(-1).map(([x, y]) => [x, y, -40])];
  return { solid: { kind: 'rows', rows: [...rows, ...wall.slice(1)], cap: rows[0] }, moves, tool: { r: 4, type: 'ball' }, note: 'Ø8 ball: one flat loop round the outline for each step down the profile.' };
};

G['swept-3d'] = (sc) => {
  const A = sc.ents.along.pts, rg = 18, rows = [];
  const zb = (t) => -rg - 6 + 10 * t;
  for (let k = -6; k <= 6; k++) {
    const ph = (k / 6) * (Math.PI * 0.42), row = [];
    A.forEach((p, i) => {
      const q = A[Math.min(i + 1, A.length - 1)], o = A[Math.max(i - 1, 0)], tx = q[0] - o[0], ty = q[1] - o[1], l = Math.hypot(tx, ty) || 1;
      const nx = -ty / l, ny = tx / l, t = i / (A.length - 1);
      row.push([p[0] + nx * rg * Math.sin(ph), -(p[1] + ny * rg * Math.sin(ph)), zb(t) + rg * (1 - Math.cos(ph))]);
    });
    rows.push(row);
  }
  return { solid: surf(rows), moves: rowsMoves(rows), tool: { r: 5, type: 'ball' }, note: 'Ø10 ball: passes along the path, stepping across the groove profile; the groove climbs 10 mm.' };
};

G.revolved = (sc) => {
  const P = sc.ents.profile.pts, rows = [];
  const side = (x, y, z) => [x, 140 - z];             // side view: X along, height on screen
  for (let k = 0; k <= 12; k++) {
    const ph = Math.PI * (0.08 + 0.84 * (k / 12)), row = [];
    for (const [x, y] of P) { const r = 140 - y; row.push([x, r * Math.cos(ph), r * Math.sin(ph)]); }
    rows.push(row);
  }
  // cut around the axis: one arc per X station
  const across = P.filter((_, i) => i % 2 === 0).map(([x, y]) => { const r = 140 - y, arc = []; for (let k = 0; k <= 24; k++) { const ph = Math.PI * (0.08 + 0.84 * (k / 24)); arc.push([x, r * Math.cos(ph), r * Math.sin(ph)]); } return arc; });
  const moves = rowsMoves(across, true, side);
  return { solid: surf(rows), moves, tool: { r: 5, type: 'ball' }, note: 'Ø10 ball: arcs over the top round the axis, stepping along it. Seen from the side each arc is a vertical line.' };
};

G.lofted = () => {
  const rows = [];
  // height through the three sections (Lagrange through X = 0, 120, 240)
  const h = (X) => { const u = X / 120; return loftH[0] * ((u - 1) * (u - 2)) / 2 - loftH[1] * u * (u - 2) + loftH[2] * (u * (u - 1)) / 2; };
  for (let j = 0; j <= 14; j++) {
    const t = j / 14, row = [];
    for (let i = 0; i <= 40; i++) { const X = (i / 40) * 240; row.push([X, 70 * t, h(X) * Math.sin(t * Math.PI)]); }
    rows.push(row);
  }
  const moves = rowsMoves(rows, true, (X, Y, Z) => loftProj(X, Y, Z));
  return { solid: surf(rows), moves, tool: { r: 4, type: 'ball' }, note: 'Ø8 ball: passes from section 1 to section 3, the shape blending smoothly between them.', view: 'oblique' };
};

G.ruled = (sc) => {
  const A = sc.ents.c1.pts, B = sc.ents.c2.pts, rows = [];
  for (let i = 0; i < A.length; i++) {
    const row = []; for (let k = 0; k <= 12; k++) { const t = k / 12; row.push([lerp(A[i][0], B[i][0], t), -lerp(A[i][1], B[i][1], t), lerp(0, 40, t)]); }
    rows.push(row);
  }
  return { solid: surf(rows), moves: rowsMoves(rows), tool: { r: 4, type: 'ball' }, note: 'Ø8 ball: straight passes from chain 1 (Z0) up to chain 2 (Z40), matching point to point.' };
};

G.coons = (sc) => {
  const a1 = sc.ents.a1.pts, a2 = sc.ents.a2.pts, c1 = sc.ents.c1.pts, c2 = sc.ents.c2.pts;
  const at = (pts, t) => { const f = t * (pts.length - 1), i = Math.min(pts.length - 2, Math.floor(f)), u = f - i; return [lerp(pts[i][0], pts[i + 1][0], u), lerp(pts[i][1], pts[i + 1][1], u)]; };
  const zA1 = (u) => 30 + 10 * Math.sin(u * Math.PI), zA2 = (u) => 5 * Math.sin(u * Math.PI), zC1 = (v) => lerp(30, 0, v) + 8 * Math.sin(v * Math.PI), zC2 = (v) => lerp(30, 0, v) - 6 * Math.sin(v * Math.PI);
  const P = (u, v) => {
    const A1 = at(a1, u), A2 = at(a2, u), C1 = at(c1, v), C2 = at(c2, v);
    const p00 = a1[0], p10 = a1.at(-1), p01 = a2[0], p11 = a2.at(-1);
    const xy = [0, 1].map((k) => (1 - v) * A1[k] + v * A2[k] + (1 - u) * C1[k] + u * C2[k] - ((1 - u) * (1 - v) * p00[k] + u * (1 - v) * p10[k] + (1 - u) * v * p01[k] + u * v * p11[k]));
    const z = (1 - v) * zA1(u) + v * zA2(u) + (1 - u) * zC1(v) + u * zC2(v) - ((1 - u) * (1 - v) * 30 + u * (1 - v) * 30 + 0 + 0);
    return [xy[0], -xy[1], z];
  };
  const rows = []; for (let j = 0; j <= 14; j++) { const row = []; for (let i = 0; i <= 30; i++) row.push(P(i / 30, j / 14)); rows.push(row); }
  return { solid: surf(rows), moves: rowsMoves(rows), tool: { r: 4, type: 'ball' }, note: 'Ø8 ball: passes along the patch, stepping across, the shape blended from the four edges.' };
};

// ---------------------------------------------------------------- 3D Mill: toolpaths on the core and the dome
// The part as a height field (drawing units = mm, Z0 = floor), with a skirt down to -20 so it reads as a block.
function hfSolid(h, step = 4) {
  const rows = [], [x0, y0, x1, y1] = CORE.stock;
  const xs = []; for (let x = x0; x <= x1 + 0.01; x += step) xs.push(Math.min(x, x1));
  const ys = []; for (let y = y0; y <= y1 + 0.01; y += step) ys.push(Math.min(y, y1));
  const row = (y, z) => [[x0, -y, -20], ...xs.map((x) => [x, -y, z == null ? h(x, y) : z]), [x1, -y, -20]];
  rows.push(row(y0, -20));
  ys.forEach((y) => rows.push(row(y)));
  rows.push(row(y1, -20));
  return { kind: 'rows', rows };
}
const CORE_SOLID = hfSolid(coreH, 3), DOME_SOLID = hfSolid(domeH, 3);
// Z of the tool tip for a ball of radius r touching the surface h at (x, y) (flat tool: ball = false)
function tipZ(h, x, y, r, ball = true) {
  let z = -1e9;
  const st = Math.max(1.5, r / 3);
  for (let dx = -r; dx <= r + 0.01; dx += st) for (let dy = -r; dy <= r + 0.01; dy += st) {
    const d = Math.hypot(dx, dy); if (d > r) continue;
    const hz = h(x + dx, y + dy) + (ball ? Math.sqrt(r * r - d * d) - r : 0);
    if (hz > z) z = hz;
  }
  return z;
}
// a top-view polyline dropped onto the surface (tip Z), cut where keep() says no
const drop = (h, pts, r, ball, keep = () => true) => clip(resample(pts, 3), keep).map((seg) => seg.map(([x, y]) => [x, y, tipZ(h, x, y, r, ball)]));
const rectLoop = (x0, y0, x1, y1) => closeLoop([[x0, y0], [x1, y0], [x1, y1], [x0, y1]]);
const SAFE = 60;
// passes joined: up to the safe height and over when they are far apart, else a feed link in the cut
function link(passes, { safe = SAFE, gap = 14 } = {}) {
  const moves = [];
  passes.filter((p) => p.length > 1).forEach((p, i, all) => {
    const a = p[0];
    if (!i) moves.push(mv([[a[0], a[1], safe], [a[0], a[1], a[2] + 3]], true), mv([[a[0], a[1], a[2] + 3], a]));
    else {
      const b = all[i - 1].at(-1);
      if (Math.hypot(a[0] - b[0], a[1] - b[1]) > gap) moves.push(mv([b, [b[0], b[1], safe]], true), mv([[b[0], b[1], safe], [a[0], a[1], safe]], true), mv([[a[0], a[1], safe], [a[0], a[1], a[2] + 3]], true), mv([[a[0], a[1], a[2] + 3], a]));
      else moves.push(mv([b, a]));
    }
    moves.push(mv(p));
  });
  const e = passes.filter((p) => p.length > 1).at(-1)?.at(-1);
  if (e) moves.push(mv([e, [e[0], e[1], safe]], true));
  return moves;
}
const inPad = (r) => ([x, y]) => !(x > CORE.pad[0] - r && x < CORE.pad[2] + r && y > CORE.pad[1] - r && y < CORE.pad[3] + r);
// core section at height z (the draft walls lean in going up), grown by d
const section = (z, d = 0) => { const t = Math.min(1, Math.max(0, z / CORE.h)); return [120 + 30 * t - d, 60 + 25 * t - d, 300 - 30 * t + d, 200 - 25 * t + d]; };
const core3d = (o) => ({ solid: CORE_SOLID, view: '', ...o });

// roughing: Z levels, offsets from the stock outline in to the core section (and round the pad below Z10)
// dynamic: smooth (rounded) offsets, the corners kept round so the tool never stops; then step-ups climb the walls
function roughLevels(R, dz, step, dynamic) {
  const passes = [];
  const loop = (x0, y0, x1, y1) => (dynamic ? closeLoop(rr(x0, y0, x1, y1, Math.min(R * 1.6, (x1 - x0) / 2 - 1, (y1 - y0) / 2 - 1), 6)) : rectLoop(x0, y0, x1, y1));
  for (let z = CORE.h - dz + (dynamic ? 0 : dz); z >= 0.5; z -= dz) {
    const [a0, b0, a1, b1] = section(z, R + 0.5);
    for (let d = 0; ; d += step) {
      const x0 = 20 - R * 0.4 + d, y0 = 20 - R * 0.4 + d, x1 = 400 + R * 0.4 - d, y1 = 240 + R * 0.4 - d;
      if (x0 > a0 - 1 || y0 > b0 - 1 || x1 < a1 + 1 || y1 < b1 + 1) break;
      for (const seg of clip(resample(loop(x0, y0, x1, y1), 3), z < CORE.padH ? inPad(R) : () => true)) passes.push(seg.map(([x, y]) => [x, y, z]));
    }
    passes.push(loop(a0, b0, a1, b1).map(([x, y]) => [x, y, z]));
  }
  if (dynamic) for (let z = CORE.h - dz / 2; z > 0; z -= dz) { const [a0, b0, a1, b1] = section(z, R + 0.5); passes.push(loop(a0, b0, a1, b1).map(([x, y]) => [x, y, z])); }
  return link(passes, { gap: 30 });
}
G.optirough = () => core3d({ moves: roughLevels(8, 13, 12, true), tool: { r: 8, type: 'flat' }, note: 'Ø16 bull nose: three deep levels of smooth offsets from the outside in, then step-ups halfway between them clean the steps on the walls.' });
G['area-roughing'] = () => core3d({ moves: roughLevels(8, 5, 10, false), tool: { r: 8, type: 'flat' }, note: 'Ø16 bull nose: one Z level at a time, offsets from the stock outline in to the core.' });
G['surf-rough-pocket'] = () => ({ ...G['area-roughing'](), note: 'Ø16 end mill: pocket-style offsets at each Z, from the stock outline in to the core.' });
G['multisurface-pocket'] = G['surf-rough-pocket'];
G['surf-rough-parallel'] = () => {
  const R = 8, passes = [];
  for (let z = CORE.h; z >= 0.5; z -= 6) {
    const [a0, b0, a1, b1] = section(z, R + 0.5);
    for (let y = 24, i = 0; y <= 236; y += 12, i++) {
      const row = i % 2 ? [[404, y], [16, y]] : [[16, y], [404, y]];
      for (const seg of clip(resample(row, 3), ([x, yy]) => !(x > a0 && x < a1 && yy > b0 && yy < b1) && (z >= CORE.padH || inPad(R)([x, yy])))) passes.push(seg.map(([x]) => [x, y, z]));
    }
  }
  return core3d({ moves: link(passes, { gap: 16 }), tool: { r: 8, type: 'flat' }, note: 'Ø16 end mill: parallel passes at each Z, stopping at the core.' });
};
G['surf-rough-plunge'] = () => {
  const R = 8, moves = [];
  for (let y = 28; y <= 232; y += 14) for (let x = 28; x <= 392; x += 14) {
    const z = Math.max(0, tipZ(coreH, x, y, R, false));
    moves.push(mv([[x, y, CORE.h + 6], [x, y, z + 3]], true), mv([[x, y, z + 3], [x, y, z]]), mv([[x, y, z], [x, y, CORE.h + 6]], true));
  }
  return core3d({ moves, tool: { r: 8, type: 'drill' }, note: 'Ø16 plunge mill: straight down on a grid to the surface, straight up.' });
};
G['surf-rough-project'] = (sc) => {
  const C = sc.ents.curve.pts, passes = [];
  for (let k = 0; k <= 4; k++) passes.push(resample(C, 3).map(([x, y]) => [x, y, tipZ(coreH, x, y, 1.5) + 2 - k]));
  return core3d({ moves: link(passes, { gap: 8 }), tool: { r: 1.5, type: 'ball' }, note: 'Ø3 ball: the curve dropped onto the top in five steps, ending 2 deep.' });
};

const ballR = 5;
G.waterline = () => {
  const passes = [];
  for (let z = CORE.h - 0.5; z >= 0.5; z -= 3) { const [a0, b0, a1, b1] = section(z, ballR * 0.8); passes.push(rectLoop(a0, b0, a1, b1).map(([x, y]) => [x, y, z])); }
  return core3d({ moves: link(passes), tool: { r: ballR, type: 'ball' }, note: 'Ø10 ball: a loop round the walls every 3 mm in Z, walls only.' });
};
G['surf-finish-contour'] = () => ({ ...G.waterline(), note: 'Ø10 ball: constant-Z loops round the walls, keeping off the pad.' });
const inBound = ([x, y]) => x > 96 && x < 324 && y > 36 && y < 224;
function offsetsIn(x0, y0, x1, y1, step, h, r, keep = () => true) {
  const passes = [];
  for (let d = 0; x0 + d < x1 - d && y0 + d < y1 - d; d += step) passes.push(...drop(h, rectLoop(x0 + d, y0 + d, x1 - d, y1 - d), r, true, keep));
  return passes;
}
G.scallop = () => core3d({ moves: link(offsetsIn(100, 40, 320, 220, 7, coreH, ballR)), tool: { r: ballR, type: 'ball' }, note: 'Ø10 ball: offsets stepping in from the boundary, dropped over the walls and the top.' });
G['equal-scallop'] = () => ({ ...G.scallop(), note: 'Ø10 ball: passes offset from the boundary, kept at an equal scallop over the slopes and the flats.' });
G['horizontal-area'] = () => {
  const R = 6, passes = [];
  for (let d = R; 150 + d < 270 - d && 85 + d < 175 - d; d += 9) passes.push(rectLoop(150 + d, 85 + d, 270 - d, 175 - d).map(([x, y]) => [x, y, CORE.h]));
  for (let d = R + 1; 120 - d > 96 + R; d += 9) passes.push(rectLoop(120 - d, 60 - d, 300 + d, 200 + d).map(([x, y]) => [x, y, 0]));
  return core3d({ moves: link(passes), tool: { r: R, type: 'flat' }, note: 'Ø12 bull nose: offsets on the flats only, the core top at Z40 and the floor at Z0.' });
};
G.raster = () => {
  const passes = [];
  for (let y = 24, i = 0; y <= 236; y += 6, i++) { const row = i % 2 ? [[400, y], [20, y]] : [[20, y], [400, y]]; passes.push(...drop(coreH, row, ballR, true, inPad(ballR + 3))); }
  return core3d({ moves: link(passes, { gap: 10 }), tool: { r: ballR, type: 'ball' }, note: 'Ø10 ball: parallel passes over everything, lifting over the pad (avoidance).' });
};
G.pencil = () => {
  const r = 3, passes = drop(coreH, rectLoop(120 - r * 0.4, 60 - r * 0.4, 300 + r * 0.4, 200 + r * 0.4), r, true);
  return core3d({ moves: link(passes), tool: { r, type: 'ball' }, note: 'Ø6 ball: one pass in the corner where the walls meet the floor.' });
};
G.hybrid = () => {
  const passes = [];
  for (let z = CORE.h - 2; z >= 1; z -= 3) { const [a0, b0, a1, b1] = section(z, ballR * 0.8); passes.push(rectLoop(a0, b0, a1, b1).map(([x, y]) => [x, y, z])); }
  passes.push(...offsetsIn(150, 85, 270, 175, 7, coreH, ballR));
  for (let d = 8; 120 - d > 100; d += 7) passes.push(...drop(coreH, rectLoop(120 - d, 60 - d, 300 + d, 200 + d), ballR, true, inBound));
  return core3d({ moves: link(passes), tool: { r: ballR, type: 'ball' }, note: 'Ø10 ball: Z levels on the steep walls, 3D offsets on the top and the floor.' });
};
G['project-3d'] = (sc) => {
  const passes = drop(coreH, sc.ents.curve.pts, 1.5, true).map((p) => p.map(([x, y, z]) => [x, y, z - 0.5]));
  return core3d({ moves: link(passes), tool: { r: 1.5, type: 'ball' }, note: 'Ø3 ball: the curve dropped onto the core top, 0.5 deep.' });
};
G['blend-3d'] = (sc, picks) => {
  let A = sc.ents.rail1.pts, B = sc.ents.rail2.pts;
  if (picks.rail1?.rev) A = A.slice().reverse();
  if (picks.rail2?.rev) B = B.slice().reverse();
  const passes = [];
  for (let k = 0; k < A.length; k++) { const a = A[k], b = B[k]; passes.push(...drop(coreH, k % 2 ? [b, a] : [a, b], ballR, true, inPad(ballR + 3))); }
  return core3d({ moves: link(passes, { gap: 20 }), tool: { r: ballR, type: 'ball' }, note: 'Ø10 ball: passes running from chain 1 to chain 2, dropped over the core.' });
};
G['surf-flowline'] = () => {
  const passes = [];
  for (let i = 0; i <= 10; i++) {
    const t = i / 10, y = 60 + 25 * t, z = CORE.h * t, row = [[120 + 30 * t, y], [300 - 30 * t, y]];
    passes.push((i % 2 ? row.reverse() : row).map(([x, yy]) => [x, yy - ballR * 0.6, z + ballR * 0.2]));
  }
  return core3d({ moves: link(passes, { gap: 20 }), tool: { r: ballR, type: 'ball' }, note: 'Ø10 ball: passes along the wall, stepping up its flow from the foot to the top.' });
};
const dome3d = (o) => ({ solid: DOME_SOLID, ...o });
G.spiral = () => {
  const [cx, cy] = DOME.c, pts = [];
  for (let a = 0, r = 0; r <= DOME.R + 4; a += 0.12) { r = (a / (Math.PI * 2)) * 7; pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); }
  return dome3d({ moves: link(drop(domeH, pts, ballR, true)), tool: { r: ballR, type: 'ball' }, note: 'Ø10 ball: one spiral from the centre out, 7 mm apart, riding the dome.' });
};
G.radial = () => {
  const [cx, cy] = DOME.c, passes = [];
  for (let k = 0; k < 24; k++) { const a = (k / 24) * Math.PI * 2, e = [cx + (DOME.R + 4) * Math.cos(a), cy + (DOME.R + 4) * Math.sin(a)]; passes.push(...drop(domeH, k % 2 ? [e, [cx, cy]] : [[cx, cy], e], ballR, true)); }
  return dome3d({ moves: link(passes, { gap: 30 }), tool: { r: ballR, type: 'ball' }, note: 'Ø10 ball: 24 spokes from the centre out over the dome.' });
};

export function buildResult(opId, scene, picks) {
  const g = G[opId];
  return g ? g(scene, picks) : null;
}

// The part alone, before anything is picked (3D view from the first step).
export function solidFor(opId, scene, sceneId) {
  if (sceneId === 'plate') return PLATE;
  if (sceneId === 'chamfer') return CHAMFER;
  if (sceneId === 'engrave') return ENGRAVE;
  if (sceneId === 'core') return CORE_SOLID;
  if (sceneId === 'dome') return DOME_SOLID;
  try { return G[opId](scene, {}).solid; } catch { return PLATE; }
}

// Where each pickable entity of a drawing sits in 3D (same points, same order as in 2D), so the
// geometry can be picked in the 3D view too. Top views: [x, -y, z]; Revolved and Lofted have
// their own mapping.
export function ents3d(sceneId, scene) {
  const out = {}, E = scene.ents;
  const flat = (id, z) => { out[id] = E[id].pts.map(([x, y]) => [x, -y, z]); };
  if (sceneId === 'plate') Object.keys(E).forEach((id) => flat(id, 0.05));
  else if (sceneId === 'chamfer') { flat('outerEdge', 0.05); flat('pocketEdge', 0.05); flat('bossEdge', 10.05); flat('pocketFloor', -14.95); }
  else if (sceneId === 'peel' || sceneId === 'engrave') Object.keys(E).forEach((id) => flat(id, 0.05));
  else if (sceneId === 'sweep2d') {
    const r = 22, n = E.across.pts.length - 1;
    out.along = E.along.pts.map(([x, y]) => [x, -y, -r]);
    out.across = E.across.pts.map((_, i) => { const a = (i / n) * (Math.PI / 2); return [285, -(50 + r * (1 - Math.sin(a))), -r * (1 - Math.cos(a))]; });
  } else if (sceneId === 'sweep3d') {
    const A = E.along.pts, rg = 18, zb = (t) => -rg - 6 + 10 * t;
    out.along = A.map(([x, y], i) => [x, -y, zb(i / (A.length - 1))]);
    const [p0, p1] = A, l = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]), nx = -(p1[1] - p0[1]) / l, ny = (p1[0] - p0[0]) / l, n = E.across.pts.length - 1;
    out.across = E.across.pts.map((_, i) => { const ph = -Math.PI / 2 + (i / n) * Math.PI; return [p0[0] + nx * rg * Math.sin(ph), -(p0[1] + ny * rg * Math.sin(ph)), zb(0) + rg * (1 - Math.cos(ph))]; });
  } else if (sceneId === 'revolve') {
    out.profile = E.profile.pts.map(([x, y]) => [x, 0, 140 - y]);
    out.axis = E.axis.pts.map(([x]) => [x, 0, 0]);
  } else if (sceneId === 'loft') {
    [1, 2, 3].forEach((i) => { const n = E[`s${i}`].pts.length - 1; out[`s${i}`] = E[`s${i}`].pts.map((_, k) => loftSec(i, k / n)); });
  } else if (sceneId === 'ruled') { flat('c1', 0); flat('c2', 40); }
  else if (sceneId === 'core' || sceneId === 'dome') {
    const h = sceneId === 'core' ? coreH : domeH;
    for (const [id, e] of Object.entries(E)) if (!e.face) out[id] = e.pts.map(([x, y]) => [x, -y, (id === 'centre' || id === 'curve' ? h(x, y) : 0) + 0.3]);
  }
  else if (sceneId === 'coons') {
    const n = (id) => E[id].pts.length - 1;
    out.a1 = E.a1.pts.map(([x, y], i) => [x, -y, 30 + 10 * Math.sin((i / n('a1')) * Math.PI)]);
    out.a2 = E.a2.pts.map(([x, y], i) => [x, -y, 5 * Math.sin((i / n('a2')) * Math.PI)]);
    out.c1 = E.c1.pts.map(([x, y], i) => { const v = i / n('c1'); return [x, -y, lerp(30, 0, v) + 8 * Math.sin(v * Math.PI)]; });
    out.c2 = E.c2.pts.map(([x, y], i) => { const v = i / n('c2'); return [x, -y, lerp(30, 0, v) - 6 * Math.sin(v * Math.PI)]; });
  }
  return out;
}

// The faces of a 3D scene in 3D (outer loop and holes, [x, -y, z]), for picking faces in the 3D view.
export function faces3d(sceneId, scene) {
  if (sceneId !== 'core' && sceneId !== 'dome') return {};
  const h = sceneId === 'core' ? coreH : domeH, out = {};
  const lift = (pts, zf) => pts.map(([x, y]) => [x, -y, zf(x, y)]);
  for (const [id, e] of Object.entries(scene.ents)) {
    if (!e.face) continue;
    const zf = id === 'floor' ? () => 0 : id === 'top' ? () => CORE.h : id === 'pad' ? () => CORE.padH
      : /^w[NESW]$/.test(id) ? (x, y) => (x >= 150 && x <= 270 && y >= 85 && y <= 175 ? CORE.h : 0) : h;
    out[id] = { outer: lift(e.pts, zf), holes: (e.holes || []).map((hp) => lift(hp, zf)), curved: id === 'dome', z: id === 'dome' ? h : null };
  }
  return out;
}
