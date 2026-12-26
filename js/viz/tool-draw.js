// Tool drawings for "All things tools": a side view of each tool type built from its numbers,
// dimensioned with the same symbols as the Mastercam fields; plus the holder assembly, insert
// shapes, a thread profile, screw-hole sections, ISO fit bands and a deflection chart.
// Every function returns an SVG string. Colours come from the CSS tokens.

const f = (n) => String(+(+n).toFixed(2));
const rad = (d) => (d * Math.PI) / 180;
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

// ---------------------------------------------------------------------------
// Half profile of a tool: [r, z] points from the tip (z = 0) to the top (z = L), r ≥ 0.
// Also returns zc (top of the cutting part) and extra marks (teeth, inserts, arcs).
function arc(cx, cz, r, a0, a1, n = 14) {
  const out = [];
  for (let i = 0; i <= n; i++) { const a = rad(a0 + ((a1 - a0) * i) / n); out.push([cx + r * Math.cos(a), cz + r * Math.sin(a)]); }
  return out;
}
// from (r, z) up to the shank: shoulder (neck) then a 45° step to the shank, then to L
function body(pts, r, z, v, neckTo) {
  const L = +v.L, rk = +v.Dk / 2;
  const rs = v.Dsh != null && +v.Dsh > 0 ? Math.min(+v.Dsh / 2, Math.max(r, rk)) : r;
  if (Math.abs(rs - r) > 1e-6) pts.push([rs, z]);
  let zz = Math.max(z, neckTo != null ? neckTo : +v.Ls || z);
  zz = Math.min(zz, L - 2);
  if (zz > z) pts.push([rs, zz]);
  const step = Math.abs(rk - rs);
  const zk = Math.min(zz + step, L - 1);
  if (step > 1e-6) pts.push([rk, zk]);
  pts.push([rk, L]);
  return pts;
}

export function profile(draw, v) {
  const D = +v.D || 10, R = D / 2, L = +v.L || 60, Lc = Math.max(0.5, +v.Lc || 0);
  let pts = [], zc = Lc, marks = {};
  switch (draw) {
    case 'flat': pts = [[0, 0], [R, 0], [R, Lc]]; body(pts, R, Lc, v); break;
    case 'bull': {
      const rc = Math.min(+v.rc || 0, R);
      pts = [[0, 0], [R - rc, 0], ...arc(R - rc, rc, rc, -90, 0).slice(1), [R, Lc]]; body(pts, R, Lc, v); break;
    }
    case 'ball': pts = [...arc(0, R, R, -90, 0), [R, Math.max(Lc, R)]]; body(pts, R, Math.max(Lc, R), v); zc = Math.max(Lc, R); break;
    case 'chamfer': case 'csink': case 'engrave': {
      const a = rad((+v.ca || 90) / 2), r0 = Math.min((+v.d0 || 0) / 2, R * 0.9);
      const zh = (R - r0) / Math.tan(a);
      zc = Math.max(zh, draw === 'engrave' ? zh : Lc);
      pts = [[0, 0], [r0, 0], [R, zh]];
      if (zc > zh) pts.push([R, zc]);
      body(pts, R, zc, { ...v, Dsh: null, Ls: zc });
      marks.angle = { a: +v.ca || 90, z: zh / 2, r: (R + r0) / 2 };
      break;
    }
    case 'spot': case 'drill': {
      const a = rad((+v.pt || 118) / 2), zh = R / Math.tan(a);
      zc = Math.max(Lc, zh);
      pts = [[0, 0], [R, zh], [R, zc]]; body(pts, R, zc, { ...v, Dsh: null, Ls: zc });
      marks.angle = { a: +v.pt || 118, z: zh / 2, r: R / 2 };
      break;
    }
    case 'center': {
      const rp = (+v.pd || 2.5) / 2, pl = +v.pl || 3, a = rad((+v.pt || 60) / 2);
      const tip = rp * 0.6;
      const zh = pl + (R - rp) / Math.tan(a);
      pts = [[0, 0], [rp, tip], [rp, pl], [R, zh], [R, L]];
      zc = zh;
      marks.angle = { a: +v.pt || 60, z: (pl + zh) / 2, r: (rp + R) / 2 };
      break;
    }
    case 'tap': {
      const P = +v.P || 1, r1 = R - 0.54 * P;
      pts = [[0, 0], [r1, 0], [R, 2.5 * P], [R, Lc]]; body(pts, R, Lc, { ...v, Dsh: null, Ls: Lc + 2 });
      marks.teeth = { z0: 0.5 * P, z1: Lc, P, r: R, depth: 0.54 * P };
      break;
    }
    case 'reamer': {
      const c = Math.max(0.15, 0.04 * D);
      pts = [[0, 0], [R - c, 0], [R, c], [R, Lc]]; body(pts, R, Lc, { ...v, Dsh: null, Ls: Lc + 2 });
      marks.straight = true;
      break;
    }
    case 'cbore': {
      const rp = (+v.pd || 6) / 2, pl = +v.pl || 5;
      pts = [[0, 0], [rp, 0], [rp, pl], [R, pl], [R, pl + Lc]]; body(pts, R, pl + Lc, { ...v, Dsh: null, Ls: pl + Lc + 2 });
      zc = pl + Lc;
      break;
    }
    case 'face': {
      const lead90 = Lc >= 10, bodyR = R - (lead90 ? 1.5 : Lc), zb = Lc + 4, ark = (+v.Dk || 22) / 2 + 4;
      pts = lead90 ? [[0, 1], [R, 1], [R, Lc]] : [[0, 1], [R - Lc, 1], [R, Lc + 1]];
      pts.push([bodyR, zb], [bodyR, L * 0.62], [ark, L * 0.62], [ark, L]);
      zc = Lc + 1;
      marks.inserts = { lead90, R, Lc };
      break;
    }
    case 'disc': {
      const w = +v.w || 3;
      pts = [[0, 0], [R, 0], [R, w]]; body(pts, R, w, v);
      zc = w;
      break;
    }
    case 'dovetail': {
      const a = rad(+v.ta || 30), rs = Math.min((+v.Dsh || 6) / 2, R), rTop = Math.max(rs, R - Lc * Math.tan(a));
      const zh = (R - rTop) / Math.tan(a);
      pts = [[0, 0], [R, 0], [rTop, zh]];
      if (rTop > rs) pts.push([rs, zh]);
      body(pts, rs, zh, { ...v, Dsh: null }, zh + Math.max(6, D * 0.7));
      zc = zh;
      marks.angle = { a: +v.ta || 30, z: zh / 2, r: R - zh * Math.tan(a) / 2, perSide: true, down: true };
      break;
    }
    case 'lollipop': {
      const rs = Math.min((+v.Dsh || R) / 2, R * 0.95), zt = R + Math.sqrt(R * R - rs * rs);
      const top = (Math.atan2(zt - R, rs) * 180) / Math.PI;
      pts = [...arc(0, R, R, -90, top, 24)];
      body(pts, rs, zt, { ...v, Dsh: rs * 2 });
      zc = zt;
      break;
    }
    case 'oval': { // a tip ball, then the side as an arc of the profile radius, square to the shank at the top
      const pr = Math.max(+v.pr || 80, R + 1), rc = Math.min(+v.rc || 2, R - 0.2), up = Math.sqrt(Math.max(1, (pr - rc) ** 2 - (pr - R) ** 2)), z1 = rc + up, k = 1 / (pr - rc);
      const a1 = (Math.atan2(-up * k, (pr - R) * k) * 180) / Math.PI;
      pts = arc(0, rc, rc, -90, a1, 12);
      for (let i = 1; i <= 24; i++) { const a = rad(a1 * (1 - i / 24)); pts.push([R - pr + pr * Math.cos(a), z1 + pr * Math.sin(a)]); }
      zc = z1; body(pts, R, z1, { ...v, Dsh: null, Ls: z1 }); break;
    }
    case 'lens': { // the end is an arc of the profile radius, blended into the side by the corner radius
      const rc = Math.min(+v.rc || 1, R - 0.5), pr = Math.max(+v.pr || 25, R), zk = pr - Math.sqrt(Math.max(0, (pr - rc) ** 2 - (R - rc) ** 2)), a1 = (Math.atan2(zk - pr, R - rc) * 180) / Math.PI;
      pts = [...arc(0, pr, pr, -90, a1, 16), ...arc(R - rc, zk, rc, a1, 0, 8).slice(1), [R, Math.max(Lc, zk + 1)]];
      zc = Math.max(Lc, zk + 1); body(pts, R, zc, { ...v, Dsh: null, Ls: zc }); break;
    }
    case 'taper': {
      const a = rad(+v.ta || 3), rc = +v.rc || 0, r0 = Math.max((+v.d0 || 4) / 2, rc);
      const rT = r0 + Lc * Math.tan(a);
      pts = rc > 0 ? [...arc(0, rc, rc, -90, 0), [r0, rc]] : [[0, 0], [r0, 0]];
      pts.push([rT, Lc]);
      body(pts, rT, Lc, { ...v, Dsh: null, Ls: Lc + 1 });
      marks.angle = { a: +v.ta || 3, z: Lc / 2, r: (r0 + rT) / 2, perSide: true };
      break;
    }
    case 'thread': {
      const P = +v.P || 1.25;
      pts = [[0, 0], [R, 0], [R, Lc]]; body(pts, R, Lc, { ...v, Ls: Lc + Math.max(2, D * 0.8) });
      marks.teeth = { z0: 0.4 * P, z1: Lc, P, r: R, depth: 0.54 * P };
      break;
    }
    case 'radius': {
      const r0 = Math.min((+v.d0 || 6) / 2, R), rr = Math.min(+v.rr || 2, R - r0);
      pts = [[0, 0], [r0, 0], ...arc(r0 + rr, 0, rr, 180, 90).slice(1)];
      if (R > r0 + rr) pts.push([R, rr]);
      pts.push([R, Math.max(Lc, rr + 0.5)]);
      body(pts, R, Math.max(Lc, rr + 0.5), { ...v, Dsh: null, Ls: Math.max(Lc, rr + 0.5) + 1 });
      zc = Math.max(Lc, rr + 0.5);
      break;
    }
    case 'bore': {
      const rb = Math.min((+v.bar || D * 0.75) / 2, R * 0.95);
      pts = [[0, 0], [rb, 0], [rb, Lc]]; body(pts, rb, Lc, { ...v, Dsh: null, Ls: Lc + 1 });
      marks.boreInsert = { R, rb };
      zc = Lc;
      break;
    }
    default: pts = [[0, 0], [R, 0], [R, Lc]]; body(pts, R, Lc, v);
  }
  return { pts, zc, marks, L };
}

// ---------------------------------------------------------------------------
// The dimensioned side view. hl: field key to highlight. W×H in px of the viewBox.
export function toolSvg(type, v, { dims = true, hl = null, W = 380, H = 460, title = '' } = {}) {
  const { pts, zc, marks, L } = profile(type.draw, v);
  const maxR = Math.max(...pts.map((p) => p[0]), marks.boreInsert ? marks.boreInsert.R : 0);
  const mL = dims ? 92 : 8, mR = dims ? 92 : 8, mT = dims ? 34 : 6, mB = dims ? 58 : 6;
  // long plain shank: break it (like a drawing does) so the cutting end can be drawn bigger
  const last = pts[pts.length - 1], prev = pts[pts.length - 2];
  const Dk = 2 * last[0], zk = prev && Math.abs(prev[0] - last[0]) < 1e-6 ? prev[1] : L;
  const b0 = zk + 0.5 * Dk, b1 = L - 1.2 * Dk, gap = Math.max(0.6 * Dk, 3);
  const brk = dims && b1 - b0 > 2.5 * Dk && L > 5 * 2 * maxR;
  const zm = (z) => (!brk || z <= b0 ? z : z >= b1 ? z - (b1 - b0) + gap : b0 + ((z - b0) / (b1 - b0)) * gap);
  const Lm = zm(L);
  const s = Math.min((H - mT - mB) / Lm, (W - mL - mR) / (2 * maxR));
  if (dims) H = Math.max(260, Math.round(mT + mB + Lm * s));
  const cx = mL + (W - mL - mR) / 2, base = H - mB;
  const X = (r) => cx + r * s, Y = (z) => base - zm(z) * s;
  const right = pts.map(([r, z]) => [X(r), Y(z)]);
  const left = pts.slice().reverse().map(([r, z]) => [X(-r), Y(z)]);
  const outline = [...right, ...left].map((p) => p.map(f).join(',')).join(' ');
  const idc = 'tc' + Math.random().toString(36).slice(2, 8);
  const out = [];
  out.push(`<svg class="tool-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(title || type.name)}">`);
  out.push(`<defs><clipPath id="${idc}"><polygon points="${outline}"/></clipPath><clipPath id="${idc}c"><rect x="0" y="${f(Y(zc))}" width="${W}" height="${f(base - Y(zc) + 2)}"/></clipPath>
    <linearGradient id="${idc}g" x1="0" x2="1"><stop offset="0" stop-color="var(--stock)" stop-opacity=".55"/><stop offset=".45" stop-color="var(--stock)" stop-opacity=".18"/><stop offset="1" stop-color="var(--stock)" stop-opacity=".7"/></linearGradient></defs>`);
  // centre line
  out.push(`<line class="td-axis" x1="${f(cx)}" y1="${f(Y(L) - 10)}" x2="${f(cx)}" y2="${f(base + 10)}"/>`);
  // body (shank colour), then the cutting part tinted feed-blue
  out.push(`<polygon class="td-body" points="${outline}" fill="url(#${idc}g)"/>`);
  out.push(`<g clip-path="url(#${idc})"><rect class="td-cut" x="0" y="${f(Y(zc))}" width="${W}" height="${f(base - Y(zc) + 2)}"/><g clip-path="url(#${idc}c)">`);
  // flutes: helix lines (straight for reamers), none on face mills and bore bars
  if (!marks.inserts && !marks.boreInsert && type.draw !== 'disc') {
    const gap = Math.max(5, Math.min(14, maxR * s * 0.55));
    const slope = marks.straight ? 0 : 0.55;
    for (let y = Y(zc) - maxR * s * 2; y < base + maxR * s * 2; y += gap) out.push(`<line class="td-flute" x1="${f(cx - maxR * s)}" y1="${f(y + maxR * s * slope)}" x2="${f(cx + maxR * s)}" y2="${f(y - maxR * s * slope)}"/>`);
  }
  out.push('</g></g>');
  out.push(`<polygon class="td-edge" points="${outline}"/>`);
  if (brk) {
    const ya = Y(b0) - (Y(b0) - Y(b1)) * 0.2, yb = Y(b1) + (Y(b0) - Y(b1)) * 0.2, x0 = X(-Dk / 2) - 6, x1 = X(Dk / 2) + 6, w = x1 - x0;
    const wave = (y, dir) => `M${f(x0)},${f(y)} C${f(x0 + w * 0.3)},${f(y - 7 * dir)} ${f(x0 + w * 0.7)},${f(y + 7 * dir)} ${f(x1)},${f(y)}`;
    const back = `C${f(x0 + w * 0.7)},${f(yb + 7)} ${f(x0 + w * 0.3)},${f(yb - 7)} ${f(x0)},${f(yb)}`;
    out.push(`<path class="td-break" d="${wave(ya, 1)} L${f(x1)},${f(yb)} ${back} Z"/>`);
    out.push(`<path class="td-breakline" d="${wave(ya, 1)} ${wave(yb, 1)}"/>`);
  }
  // thread teeth
  if (marks.teeth) {
    const { z0, z1, P, r, depth } = marks.teeth;
    for (const sg of [1, -1]) {
      let d = '';
      for (let z = z0; z + P <= z1 + 1e-6; z += P) d += `M${f(X(sg * r))},${f(Y(z))} L${f(X(sg * (r - depth)))},${f(Y(z + P / 2))} L${f(X(sg * r))},${f(Y(z + P))} `;
      out.push(`<path class="td-teeth" d="${d}"/>`);
    }
  }
  // face mill inserts
  if (marks.inserts) {
    const { lead90, R, Lc } = marks.inserts;
    for (const sg of [1, -1]) {
      const p = lead90 ? [[R, 1], [R - 4, 1], [R - 4, Lc + 1], [R, Lc + 1]] : [[R - Lc, 1], [R - Lc + 3.5, 1], [R, Lc + 1 - 3.5], [R, Lc + 1]];
      out.push(`<polygon class="td-insert" points="${p.map(([r, z]) => `${f(X(sg * r))},${f(Y(z))}`).join(' ')}"/>`);
    }
  }
  // boring insert sticking out to the cutting radius
  if (marks.boreInsert) {
    const { R, rb } = marks.boreInsert;
    const h = Math.max(R * 0.35, (R - rb) * 2);
    out.push(`<polygon class="td-insert" points="${[[rb * 0.55, 0], [R, 0], [R - h * 0.35, h * 0.55], [rb * 0.55, h]].map(([r, z]) => `${f(X(r))},${f(Y(z))}`).join(' ')}"/>`);
  }
  if (dims) out.push(dimensions(type, v, { X, Y, cx, base, s, L, zc, maxR, pts, marks, hl, W }));
  out.push('</svg>');
  return out.join('');
}

// width of the profile at height z (outermost r)
const rAt = (pts, z) => {
  let best = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const [r0, z0] = pts[i], [r1, z1] = pts[i + 1];
    if ((z >= Math.min(z0, z1) - 1e-6) && (z <= Math.max(z0, z1) + 1e-6)) {
      const r = Math.abs(z1 - z0) < 1e-9 ? Math.max(r0, r1) : r0 + ((r1 - r0) * (z - z0)) / (z1 - z0);
      best = Math.max(best, r);
    }
  }
  return best;
};

function dimensions(type, v, g) {
  const { X, Y, cx, base, L, zc, maxR, pts, marks, hl, W } = g;
  const o = [];
  const cls = (k) => `td-dim${hl === k ? ' hl' : ''}`;
  const arrow = (x, y, ang) => { const a = rad(ang), l = 6, w = 2.4; return `M${f(x)},${f(y)} l${f(-l * Math.cos(a) + w * Math.sin(a))},${f(-l * Math.sin(a) - w * Math.cos(a))} M${f(x)},${f(y)} l${f(-l * Math.cos(a) - w * Math.sin(a))},${f(-l * Math.sin(a) + w * Math.cos(a))}`; };
  const vdim = (k, x, z0, z1, side, label) => {
    const y0 = Y(z0), y1 = Y(z1), xr = side < 0 ? X(-rAt(pts, (z0 + z1) / 2)) : X(rAt(pts, (z0 + z1) / 2));
    o.push(`<g class="${cls(k)}" data-dim="${k}"><path d="M${f(X(side * rAt(pts, z0)) + side * 2)},${f(y0)} H${f(x + side * 4)} M${f(X(side * rAt(pts, z1)) + side * 2)},${f(y1)} H${f(x + side * 4)} M${f(x)},${f(y0)} V${f(y1)} ${arrow(x, y1, -90)} ${arrow(x, y0, 90)}"/>`);
    void xr;
    const ty = (y0 + y1) / 2;
    o.push(`<text x="${f(x + side * 6)}" y="${f(ty)}" text-anchor="${side < 0 ? 'end' : 'start'}" dominant-baseline="middle">${label}</text></g>`);
  };
  const hdim = (k, r, y, zRef, label, up = false) => {
    const x0 = X(-r), x1 = X(r), yr = Y(zRef);
    o.push(`<g class="${cls(k)}" data-dim="${k}"><path d="M${f(x0)},${f(yr + (up ? -2 : 2))} V${f(y + (up ? -4 : 4))} M${f(x1)},${f(yr + (up ? -2 : 2))} V${f(y + (up ? -4 : 4))} M${f(x0)},${f(y)} H${f(x1)} ${arrow(x1, y, 0)} ${arrow(x0, y, 180)}"/>`);
    o.push(`<text x="${f(cx)}" y="${f(y + (up ? -7 : 14))}" text-anchor="middle">${label}</text></g>`);
  };
  const lab = (k, sym, val, unit = '') => `${FIELD_SYM[k] || sym} ${f(val)}${unit}`;
  const fl = type.fields;
  const leftX = X(-maxR) - 18, leftX2 = X(-maxR) - 52, rightX = X(maxR) + 18;
  const D = +v.D;
  // D at the tip (or where the tool is widest at the bottom)
  if (fl.includes('D')) {
    let zD = 0;
    if (['chamfer', 'csink', 'engrave'].includes(type.draw)) zD = Math.min(zc, (D / 2 - (+v.d0 || 0) / 2) / Math.tan(rad((+v.ca || 90) / 2)));
    else if (['spot', 'drill'].includes(type.draw)) zD = Math.min(zc, (D / 2) / Math.tan(rad((+v.pt || 118) / 2)));
    else if (type.draw === 'center') zD = zc;
    else if (type.draw === 'cbore') zD = +v.pl || 0;
    else if (type.draw === 'ball' || type.draw === 'lollipop') zD = D / 2;
    else if (type.draw === 'radius') zD = +v.rr || 0;
    else if (type.draw === 'face') zD = (+v.Lc || 0) + 1;
    hdim('D', marks.boreInsert ? marks.boreInsert.R : D / 2, base + 30, zD, lab('D', 'D', D));
  }
  if (fl.includes('d0')) {
    const r0 = (type.draw === 'taper' ? Math.max(+v.d0 || 0, 2 * (+v.rc || 0)) : +v.d0 || 0) / 2;
    if (r0 > 0) o.push(`<g class="${cls('d0')}" data-dim="d0"><path d="M${f(X(r0))},${f(base + 2)} L${f(X(r0) + 26)},${f(base + 14)} H${f(X(r0) + 34)}"/><text x="${f(X(r0) + 36)}" y="${f(base + 14)}" dominant-baseline="middle">${lab('d0', 'd', +v.d0)}</text></g>`);
  }
  if (fl.includes('Lc') && type.draw !== 'engrave') {
    if (type.draw === 'cbore') vdim('Lc', leftX, +v.pl || 0, (+v.pl || 0) + (+v.Lc || 0), -1, lab('Lc', 'Lc', +v.Lc));
    else if (type.draw === 'face') vdim('Lc', leftX, 1, (+v.Lc || 0) + 1, -1, lab('Lc', 'ap max', +v.Lc));
    else vdim('Lc', leftX, 0, Math.max(+v.Lc || 0, 0.5), -1, lab('Lc', 'Lc', +v.Lc));
  }
  if (fl.includes('w')) vdim('w', leftX, 0, +v.w || 0, -1, lab('w', 'w', +v.w));
  if (fl.includes('Ls') && +v.Ls > (+v.Lc || +v.w || 0) + 0.4) vdim('Ls', leftX2, 0, +v.Ls, -1, lab('Ls', 'Ls', +v.Ls));
  if (fl.includes('L')) vdim('L', rightX + 34, 0, L, 1, lab('L', 'L', L));
  if (fl.includes('pl')) vdim('pl', rightX, 0, +v.pl || 0, 1, lab('pl', 'lp', +v.pl));
  if (fl.includes('pd')) {
    const rp = (+v.pd || 0) / 2, zp = type.draw === 'center' ? (+v.pl || 0) * 0.6 : (+v.pl || 0) * 0.5;
    o.push(`<g class="${cls('pd')}" data-dim="pd"><path d="M${f(X(-rp))},${f(Y(zp))} H${f(X(rp))} ${arrow(X(rp), Y(zp), 0)} ${arrow(X(-rp), Y(zp), 180)} M${f(X(-rp))},${f(Y(zp))} L${f(X(-maxR) - 10)},${f(Y(zp) + 14)}"/><text x="${f(X(-maxR) - 12)}" y="${f(Y(zp) + 18)}" text-anchor="end">${lab('pd', 'dp', +v.pd)}</text></g>`);
  }
  if (fl.includes('Dk')) {
    const rk = (+v.Dk || 0) / 2;
    hdim('Dk', rk, Y(L) - 14, L, lab('Dk', 'Dk', +v.Dk), true);
  }
  const rsh = (+v.Dsh || 0) / 2;
  if (fl.includes('Dsh') && rsh > 0 && rsh < maxR - 0.05 && type.draw !== 'face') {
    const zn = type.draw === 'disc' ? (+v.w || 0) + ((+v.Ls || 0) - (+v.w || 0)) * 0.6 : type.draw === 'lollipop' ? D + ((+v.Ls || D) - D) * 0.6 : type.draw === 'dovetail' ? zc + 3 : (zc + (+v.Ls || zc)) / 2;
    o.push(`<g class="${cls('Dsh')}" data-dim="Dsh"><path d="M${f(X(-rsh))},${f(Y(zn))} H${f(X(rsh))} ${arrow(X(rsh), Y(zn), 0)} ${arrow(X(-rsh), Y(zn), 180)} M${f(X(rsh))},${f(Y(zn))} L${f(rightX)},${f(Y(zn) - 10)}"/><text x="${f(rightX + 2)}" y="${f(Y(zn) - 12)}">${lab('Dsh', 'Ds', +v.Dsh)}</text></g>`);
  }
  if (fl.includes('bar')) {
    const rb = Math.min((+v.bar || 0) / 2, D / 2), zn = (+v.Lc || 0) * 0.55;
    o.push(`<g class="${cls('bar')}" data-dim="bar"><path d="M${f(X(-rb))},${f(Y(zn))} H${f(X(rb))} ${arrow(X(rb), Y(zn), 0)} ${arrow(X(-rb), Y(zn), 180)} M${f(X(rb))},${f(Y(zn))} L${f(rightX)},${f(Y(zn) - 10)}"/><text x="${f(rightX + 2)}" y="${f(Y(zn) - 12)}">${lab('bar', 'Db', +v.bar)}</text></g>`);
  }
  if (fl.includes('rc') && +v.rc > 0) {
    const rc = +v.rc, R = D / 2;
    const px = type.draw === 'taper' ? X(-rc * 0.7) : X(-(R - rc + rc * 0.707)), py = Y(rc - rc * 0.707);
    o.push(`<g class="${cls('rc')}" data-dim="rc"><path d="M${f(px)},${f(py)} L${f(px - 30)},${f(py + 22)} H${f(px - 40)}"/><text x="${f(px - 42)}" y="${f(py + 22)}" text-anchor="end" dominant-baseline="middle">${lab('rc', 'r', rc)}</text></g>`);
  }
  if (fl.includes('rr')) {
    const r0 = (+v.d0 || 0) / 2, rr = +v.rr || 0, px = X(-(r0 + rr - rr * 0.707)), py = Y(rr * 0.707);
    o.push(`<g class="${cls('rr')}" data-dim="rr"><path d="M${f(px)},${f(py)} L${f(px - 34)},${f(py + 26)} H${f(px - 44)}"/><text x="${f(px - 46)}" y="${f(py + 26)}" text-anchor="end" dominant-baseline="middle">${lab('rr', 'R', rr)}</text></g>`);
  }
  const angKey = fl.find((k) => k === 'pt' || k === 'ca' || k === 'ta');
  if (angKey && marks.angle) {
    const { a, z, r, perSide } = marks.angle;
    const px = X(r), py = Y(z);
    o.push(`<g class="${cls(angKey)}" data-dim="${angKey}"><path d="M${f(px)},${f(py)} L${f(rightX)},${f(py + 16)} H${f(rightX + 8)}"/><text x="${f(rightX + 10)}" y="${f(py + 16)}" dominant-baseline="middle">${FIELD_SYM[angKey]} ${f(a)}°${perSide ? ' / side' : ''}</text></g>`);
  }
  if (fl.includes('P') && marks.teeth) {
    const { z0, P, r } = marks.teeth, zz = Math.min(z0 + P * 2, (+v.Lc || 0) - P);
    o.push(`<g class="${cls('P')}" data-dim="P"><path d="M${f(X(r))},${f(Y(zz))} V${f(Y(zz + P))} M${f(X(r))},${f(Y(zz))} L${f(rightX)},${f(Y(zz) + 4)} H${f(rightX + 8)}"/><text x="${f(rightX + 10)}" y="${f(Y(zz) + 4)}" dominant-baseline="middle">P ${f(P)}</text></g>`);
  }
  if (fl.includes('ins') && marks.inserts) {
    o.push(`<g class="${cls('ins')}" data-dim="ins"><text x="${f(cx)}" y="${f(Y(L * 0.35))}" text-anchor="middle">z ${f(+v.ins || 0)} inserts</text></g>`);
  }
  void W;
  return o.join('');
}
const FIELD_SYM = { D: 'D', Lc: 'Lc', Ls: 'Ls', Dsh: 'Ds', Dk: 'Dk', L: 'L', rc: 'r', pt: 'α', ca: 'α', ta: 'α', d0: 'd', P: 'P', pd: 'dp', pl: 'lp', rr: 'R', w: 'w', bar: 'Db', ins: 'z' };

// small silhouette for the cards (no dimensions, neat proportions)
export function toolIcon(type) {
  const v = { ...type.def };
  // shorten long tools so the cutting end reads at card size
  const D = +v.D || 10;
  if (type.draw !== 'face' && +v.L > D * 5) {
    const k = (D * 5) / +v.L;
    for (const key of ['L', 'Lc', 'Ls', 'pl']) if (v[key] != null) v[key] = +v[key] * (key === 'L' ? k : Math.max(k, 0.55));
    v.L = Math.max(v.L, (v.Ls || v.Lc || 0) + D * 0.8);
  }
  return toolSvg(type, v, { dims: false, W: 120, H: 120, title: type.name });
}

// ---------------------------------------------------------------------------
// Holder assembly: spindle nose, taper, holder, tool. Shows gauge length and stick-out.
export function assemblySvg({ taper = 'BT40', holder = 'ER32 collet chuck', D = 10, L = 72, stick = 35, gauge = 100, Lc = 22, label = true } = {}) {
  const W = 420, cx = 190;
  const s = Math.min(2.6, 330 / (gauge + 40));
  const gy = 90; // gauge line (spindle face) in px
  const tipY = gy + gauge * s;
  const holdEnd = tipY - stick * s;
  const R = (D / 2) * s, nose = Math.max(R + 6, 15 * s), H = Math.round(tipY + 44);
  const o = [];
  o.push(`<svg class="tool-svg asm-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Tool, holder and spindle: gauge length and stick-out">`);
  // spindle
  o.push(`<rect class="as-spindle" x="${cx - 90}" y="0" width="180" height="${gy}" rx="4"/>`);
  o.push(`<text class="as-lab" x="${cx - 82}" y="22">Spindle</text><text class="as-lab" x="${cx + 82}" y="22" text-anchor="end">${esc(taper)}</text>`);
  // taper inside spindle (dashed)
  o.push(`<path class="as-taper" d="M${cx - 34},${gy} L${cx - 18},${gy - 62} H${cx + 18} L${cx + 34},${gy} Z"/>`);
  o.push(`<rect class="as-stud" x="${cx - 7}" y="${gy - 80}" width="14" height="20" rx="2"/>`);
  // flange
  o.push(`<rect class="as-holder" x="${cx - 50}" y="${gy}" width="100" height="18" rx="2"/>`);
  // holder body down to holdEnd
  o.push(`<path class="as-holder" d="M${cx - 34},${gy + 18} L${cx - 34},${gy + 50} L${f(cx - nose)},${f(holdEnd - 10)} L${f(cx - nose)},${f(holdEnd)} H${f(cx + nose)} L${f(cx + nose)},${f(holdEnd - 10)} L${cx + 34},${gy + 50} L${cx + 34},${gy + 18} Z"/>`);
  o.push(`<text class="as-lab" x="${cx + 44}" y="${gy + 60}">${esc(holder)}</text>`);
  // tool: shank inside (dashed) and out
  const inside = Math.max(0, (L - stick)) * s;
  o.push(`<rect class="as-shank-in" x="${f(cx - R)}" y="${f(holdEnd - inside)}" width="${f(2 * R)}" height="${f(inside)}"/>`);
  o.push(`<rect class="as-shank" x="${f(cx - R)}" y="${f(holdEnd)}" width="${f(2 * R)}" height="${f(stick * s - Lc * s)}"/>`);
  o.push(`<rect class="as-cut" x="${f(cx - R)}" y="${f(tipY - Lc * s)}" width="${f(2 * R)}" height="${f(Lc * s)}"/>`);
  // gauge line
  o.push(`<line class="as-gauge" x1="${cx - 140}" y1="${gy}" x2="${cx + 150}" y2="${gy}"/>`);
  if (label) {
    o.push(`<text class="as-lab hl" x="${cx - 142}" y="${gy - 6}">Gauge line</text>`);
    const dim = (x, y0, y1, t, c = '') => o.push(`<g class="td-dim ${c}"><path d="M${x},${f(y0)} V${f(y1)} M${x - 6},${f(y0)} h12 M${x - 6},${f(y1)} h12"/><text x="${x + 8}" y="${f((y0 + y1) / 2)}" dominant-baseline="middle">${t}</text></g>`);
    dim(cx + 120, gy, tipY, `Gauge length ${f(gauge)}`, 'hl');
    dim(cx - 120, holdEnd, tipY, `Stick-out ${f(stick)}`);
    o.push(`<text class="as-lab" x="${cx - 128}" y="${f(tipY + 26)}">Tool Ø${f(D)} × ${f(L)}, flutes ${f(Lc)}</text>`);
  }
  o.push('</svg>');
  return o.join('');
}

// ---------------------------------------------------------------------------
// Insert shapes (ISO 1832 position 1)
const SHAPES = { A: [85, 'par'], B: [82, 'par'], C: [80, 'rh'], D: [55, 'rh'], E: [75, 'rh'], H: [120, 'poly6'], K: [55, 'par'], L: [90, 'rect'], M: [86, 'rh'], O: [135, 'poly8'], P: [108, 'poly5'], R: [0, 'round'], S: [90, 'sq'], T: [60, 'poly3'], V: [35, 'rh'], W: [80, 'trigon'] };
export function insertSvg(letter, size = 120, hole = true) {
  const sh = SHAPES[letter] || SHAPES.S;
  const c = size / 2, r = size * 0.36;
  let shape = '';
  const poly = (n, rot = -90) => Array.from({ length: n }, (_, i) => { const a = rad(rot + (360 * i) / n); return `${f(c + r * Math.cos(a))},${f(c + r * Math.sin(a))}`; }).join(' ');
  const [ang, kind] = sh;
  if (kind === 'round') shape = `<circle class="ins-body" cx="${c}" cy="${c}" r="${r}"/>`;
  else if (kind === 'sq') shape = `<polygon class="ins-body" points="${poly(4, -45)}"/>`;
  else if (kind === 'poly3') shape = `<polygon class="ins-body" points="${poly(3)}"/>`;
  else if (kind === 'poly5') shape = `<polygon class="ins-body" points="${poly(5)}"/>`;
  else if (kind === 'poly6') shape = `<polygon class="ins-body" points="${poly(6, 0)}"/>`;
  else if (kind === 'poly8') shape = `<polygon class="ins-body" points="${poly(8, 22.5)}"/>`;
  else if (kind === 'rect') shape = `<rect class="ins-body" x="${c - r * 1.15}" y="${c - r * 0.55}" width="${r * 2.3}" height="${r * 1.1}" rx="2"/>`;
  else if (kind === 'trigon') {
    const pts = [];
    for (let i = 0; i < 3; i++) {
      const a0 = rad(-90 + i * 120), a1 = rad(-90 + i * 120 + 60);
      pts.push([c + r * Math.cos(a0), c + r * Math.sin(a0)], [c + r * 0.82 * Math.cos(a1), c + r * 0.82 * Math.sin(a1)]);
    }
    shape = `<polygon class="ins-body" points="${pts.map((p) => p.map(f).join(',')).join(' ')}"/>`;
  } else {
    // rhombic / parallelogram with acute angle ang
    const a = rad(ang), side = r * 1.25;
    const dx = side * Math.cos(a), dy = side * Math.sin(a);
    const pts = kind === 'rh'
      ? [[c - side / 2 - dx / 2, c + dy / 2], [c + side / 2 - dx / 2, c + dy / 2], [c + side / 2 + dx / 2, c - dy / 2], [c - side / 2 + dx / 2, c - dy / 2]]
      : [[c - side * 0.75 - dx / 2, c + dy / 2], [c + side * 0.75 - dx / 2, c + dy / 2], [c + side * 0.75 + dx / 2, c - dy / 2], [c - side * 0.75 + dx / 2, c - dy / 2]];
    shape = `<polygon class="ins-body" points="${pts.map((p) => p.map(f).join(',')).join(' ')}"/>`;
  }
  const h = hole ? `<circle class="ins-hole" cx="${c}" cy="${c}" r="${f(size * 0.07)}"/>` : '';
  const lab = ang ? `<text class="ins-ang" x="${c}" y="${size - 4}" text-anchor="middle">${kind === 'round' ? 'round' : ang + '°'}</text>` : `<text class="ins-ang" x="${c}" y="${size - 4}" text-anchor="middle">round</text>`;
  return `<svg class="ins-svg" viewBox="0 0 ${size} ${size}" role="img" aria-label="Insert shape ${letter}">${shape}${h}${lab}</svg>`;
}

// ---------------------------------------------------------------------------
// ISO metric thread profile with the tap drill (hole) shown.
export function threadSvg(d, P, drill) {
  const W = 520, H = 230, n = 4;
  const d1 = d - 1.0825 * P;
  const s = (W - 230) / (n * P);
  const x0 = 110, yMaj = 70, yMin = yMaj + ((d - d1) / 2) * s, yDr = yMaj + ((d - drill) / 2) * s;
  const pct = Math.max(0, Math.min(100, ((d - drill) / (1.299 * P)) * 100));
  const o = [`<svg class="tool-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Thread profile M${f(d)} × ${f(P)}">`];
  let d2 = `M${x0},${yMaj - 34} `;
  for (let i = 0; i < n; i++) {
    const xa = x0 + i * P * s;
    d2 += `L${f(xa)},${f(yMaj)} L${f(xa + P * s / 8)},${f(yMaj)} L${f(xa + P * s / 2 - P * s / 8)},${f(yMin)} L${f(xa + P * s / 2 + P * s / 8)},${f(yMin)} L${f(xa + P * s - P * s / 8)},${f(yMaj)} `;
  }
  d2 += `L${f(x0 + n * P * s)},${f(yMaj)} L${f(x0 + n * P * s)},${yMaj - 34} Z`;
  o.push(`<path class="th-nut" d="${d2}"/>`);
  o.push(`<text class="th-lab" x="${f(x0 + (n * P * s) / 2)}" y="${yMaj - 14}" text-anchor="middle">part (nut thread)</text>`);
  const xe = x0 + n * P * s;
  o.push(`<line class="th-ref" x1="${x0 - 10}" y1="${f(yMaj)}" x2="${f(xe + 10)}" y2="${f(yMaj)}"/>`);
  o.push(`<line class="th-ref" x1="${x0 - 10}" y1="${f(yMin)}" x2="${f(xe + 10)}" y2="${f(yMin)}"/>`);
  o.push(`<line class="th-drill" x1="${x0 - 90}" y1="${f(yDr)}" x2="${f(xe + 10)}" y2="${f(yDr)}"/>`);
  o.push(`<text class="th-lab" x="${f(xe + 16)}" y="${f(yMaj)}" dominant-baseline="middle">Major Ø${f(d)}</text>`);
  o.push(`<text class="th-lab" x="${f(xe + 16)}" y="${f(yMin + 4)}" dominant-baseline="hanging">Minor Ø${f(d1)}</text>`);
  o.push(`<text class="th-lab hl" x="${x0 - 90}" y="${f(yDr - 8)}">Drill Ø${f(drill)}</text>`);
  const yP = yMin + 46;
  o.push(`<g class="td-dim"><path d="M${f(x0 + P * s / 8)},${f(yP)} H${f(x0 + P * s * 1.125)} M${f(x0 + P * s / 8)},${f(yP - 5)} v10 M${f(x0 + P * s * 1.125)},${f(yP - 5)} v10"/><text x="${f(x0 + P * s * 0.62)}" y="${f(yP + 16)}" text-anchor="middle">P ${f(P)}</text></g>`);
  o.push(`<text class="th-lab" x="${x0 - 90}" y="${H - 12}">60° flanks · this drill gives about ${Math.round(pct)}% thread (75% is the usual aim)</text>`);
  o.push('</svg>');
  return o.join('');
}

// ---------------------------------------------------------------------------
// Screw-hole sections: clearance, counterbored (ISO 4762) and countersunk (ISO 10642), same screw.
export function screwSvg(h, fit = 'med') {
  const W = 540, s = Math.min(150 / (h.cb * 1.1 + 10), 6.5);
  const cols = [90, 270, 450];
  const plate = Math.max(h.k * 1.8, 12), top = 44 + h.k * s, H = Math.round(top + plate * s + 64);
  const o = [`<svg class="tool-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Screw hole sections for ${h.s}">`];
  const clear = h[fit];
  cols.forEach((cx, i) => {
    const hw = (clear / 2) * s, pw = 70, bot = top + plate * s;
    let d;
    if (i === 0) d = `M${cx - pw},${top} H${f(cx - hw)} V${f(bot)} H${cx - pw} Z M${cx + pw},${top} H${f(cx + hw)} V${f(bot)} H${cx + pw} Z`;
    if (i === 1) { const cw = (h.cb / 2) * s, cd = (h.k + 0.4) * s; d = `M${cx - pw},${top} H${f(cx - cw)} V${f(top + cd)} H${f(cx - hw)} V${f(bot)} H${cx - pw} Z M${cx + pw},${top} H${f(cx + cw)} V${f(top + cd)} H${f(cx + hw)} V${f(bot)} H${cx + pw} Z`; }
    if (i === 2) { const cw = (h.csk / 2) * s, cd = (h.csk / 2 - clear / 2) * s; d = `M${cx - pw},${top} H${f(cx - cw)} L${f(cx - hw)},${f(top + cd)} V${f(bot)} H${cx - pw} Z M${cx + pw},${top} H${f(cx + cw)} L${f(cx + hw)},${f(top + cd)} V${f(bot)} H${cx + pw} Z`; }
    o.push(`<path class="sh-plate" d="${d}"/>`);
    // screw
    const sw = (h.d / 2) * s;
    if (i === 1) { const hw2 = (h.dk / 2) * s; o.push(`<rect class="sh-screw" x="${f(cx - hw2)}" y="${f(top + 0.4 * s)}" width="${f(2 * hw2)}" height="${f(h.k * s)}" rx="2"/>`); }
    if (i === 2) { const hw2 = (h.csk / 2 - 0.3) * s, hd = (h.csk / 2 - h.d / 2) * s; o.push(`<path class="sh-screw" d="M${f(cx - hw2)},${f(top + 0.3)} H${f(cx + hw2)} L${f(cx + sw)},${f(top + hd)} H${f(cx - sw)} Z"/>`); }
    if (i === 0) { const hw2 = (h.dk / 2) * s; o.push(`<rect class="sh-screw" x="${f(cx - hw2)}" y="${f(top - h.k * s)}" width="${f(2 * hw2)}" height="${f(h.k * s)}" rx="2"/>`); }
    o.push(`<rect class="sh-screw" x="${f(cx - sw)}" y="${f(i === 0 ? top : i === 1 ? top + (h.k + 0.4) * s : top + (h.csk / 2 - h.d / 2) * s)}" width="${f(2 * sw)}" height="${f(plate * s + 18)}"/>`);
    o.push(`<line class="td-axis" x1="${cx}" y1="${top - 30}" x2="${cx}" y2="${top + plate * s + 26}"/>`);
    const t = ['Clearance hole', 'Counterbore (ISO 4762)', 'Countersink 90° (ISO 10642)'][i];
    const v = [`Ø${f(clear)}`, `Ø${f(h.cb)} × ${f(h.k + 0.4)} deep, Ø${f(clear)} through`, `Ø${f(h.csk)} × 90°, Ø${f(clear)} through`][i];
    o.push(`<text class="sh-t" x="${cx}" y="20" text-anchor="middle">${t}</text><text class="sh-v" x="${cx}" y="${H - 12}" text-anchor="middle">${v}</text>`);
  });
  o.push('</svg>');
  return o.join('');
}

// ---------------------------------------------------------------------------
// ISO fit bands around the nominal size (zero line), in µm.
export function fitsSvg(rows) {
  // rows: [{ name, kind, lo, hi }]
  const W = 520, H = 250, zero = 140, all = rows.flatMap((r) => [r.lo, r.hi, 0]);
  const max = Math.max(...all.map(Math.abs), 10), s = 100 / max;
  const o = [`<svg class="tool-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Tolerance bands">`];
  o.push(`<line class="fit-zero" x1="30" y1="${zero}" x2="${W - 10}" y2="${zero}"/><text class="fit-lab" x="32" y="${zero - 6}">nominal</text>`);
  const bw = Math.min(70, (W - 120) / rows.length - 14);
  rows.forEach((r, i) => {
    const x = 110 + i * (bw + 14), y0 = zero - r.hi * s, y1 = zero - r.lo * s;
    o.push(`<rect class="fit-band ${r.kind}" x="${x}" y="${f(Math.min(y0, y1))}" width="${bw}" height="${f(Math.max(2, Math.abs(y1 - y0)))}" rx="2"/>`);
    o.push(`<text class="fit-name" x="${x + bw / 2}" y="${H - 12}" text-anchor="middle">${esc(r.name)}</text>`);
    o.push(`<text class="fit-lab" x="${x + bw / 2}" y="${f(Math.min(y0, y1) - 5)}" text-anchor="middle">${r.hi > 0 ? '+' : ''}${r.hi}</text>`);
    o.push(`<text class="fit-lab" x="${x + bw / 2}" y="${f(Math.max(y0, y1) + 13)}" text-anchor="middle">${r.lo > 0 ? '+' : ''}${r.lo}</text>`);
  });
  o.push(`<text class="fit-lab" x="${W - 12}" y="18" text-anchor="end">µm</text>`);
  o.push('</svg>');
  return o.join('');
}

// ---------------------------------------------------------------------------
// Relative deflection of an end mill vs stick-out, for a given diameter (cantilever: L³ / D⁴).
export function deflectionSvg(D, stick) {
  const W = 520, H = 220, x0 = 46, y0 = 180, xs = (W - x0 - 20) / 8, maxY = 20;
  const rel = (L) => Math.pow(L / D / 3, 3);
  const ys = (v) => y0 - Math.min(v, maxY) / maxY * (y0 - 20);
  let d = '';
  for (let k = 1; k <= 8.001; k += 0.1) d += `${k === 1 ? 'M' : 'L'}${f(x0 + (k - 1) * xs * 8 / 7)},${f(ys(rel(k * D)))} `;
  const k = stick / D, cur = rel(stick);
  const o = [`<svg class="tool-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Deflection against stick-out">`];
  o.push(`<path class="df-axis" d="M${x0},20 V${y0} H${W - 10}"/>`);
  for (let i = 1; i <= 8; i++) o.push(`<text class="fit-lab" x="${f(x0 + (i - 1) * xs * 8 / 7)}" y="${y0 + 16}" text-anchor="middle">${i}×D</text>`);
  [1, 5, 10, 20].forEach((v) => o.push(`<text class="fit-lab" x="${x0 - 6}" y="${f(ys(v))}" text-anchor="end" dominant-baseline="middle">${v}×</text><line class="df-grid" x1="${x0}" x2="${W - 10}" y1="${f(ys(v))}" y2="${f(ys(v))}"/>`));
  o.push(`<rect class="df-ok" x="${x0}" y="20" width="${f(xs * 8 / 7 * 2)}" height="${y0 - 20}"/><text class="fit-lab" x="${x0 + 6}" y="32">sweet spot ≤ 3×D</text>`);
  o.push(`<path class="df-line" d="${d}"/>`);
  if (k >= 1 && k <= 8) {
    const px = x0 + (k - 1) * xs * 8 / 7, py = ys(cur);
    o.push(`<circle class="df-pt" cx="${f(px)}" cy="${f(py)}" r="6"/><text class="fit-name" x="${f(Math.min(px + 10, W - 120))}" y="${f(py - 10)}">${f(cur)}× the bend at 3×D</text>`);
  }
  o.push('</svg>');
  return o.join('');
}
