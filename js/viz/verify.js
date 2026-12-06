// Live material removal for the backplots, like a light Verify / Vericut: the stock is a height field
// that the tool cuts as it runs the path. Raw stock stays a dull mill-finish grey, machined faces turn
// bright; chips fly off the cutter; the tool sits in a collet chuck.
//
//   const v = createVerify(T, { sx: 100, sy: 70, top: 25 });
//   scene.add(v.mesh); v.cut(x, y, z, R, 'flat'); v.flush(); v.reset();



export function createVerify(T, { x0 = 0, y0 = 0, sx, sy, top, bottom = 0, cell = 0.5 }) {
  const RAW = [0.6, 0.62, 0.65], CUT = [0.93, 0.95, 0.97];
  const nx = Math.round(sx / cell), ny = Math.round(sy / cell);
  const cx = sx / nx, cy = sy / ny, W = nx + 1, N = W * (ny + 1);
  const h = new Float32Array(N).fill(top);
  const done = new Uint8Array(N);

  // top grid
  const pos = new Float32Array(N * 3), nor = new Float32Array(N * 3), col = new Float32Array(N * 3);
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
    const k = j * W + i;
    pos[k * 3] = x0 + i * cx; pos[k * 3 + 1] = y0 + j * cy; pos[k * 3 + 2] = top;
    nor[k * 3 + 2] = 1;
    col.set(RAW, k * 3);
  }
  const idx = new Uint32Array(nx * ny * 6);
  let q = 0;
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const a = j * W + i, b = a + 1, c = a + W, d = c + 1;
    idx[q++] = a; idx[q++] = b; idx[q++] = d; idx[q++] = a; idx[q++] = d; idx[q++] = c;
  }
  const g = new T.BufferGeometry();
  const pA = new T.BufferAttribute(pos, 3), nA = new T.BufferAttribute(nor, 3), cA = new T.BufferAttribute(col, 3);
  [pA, nA, cA].forEach((a) => a.setUsage(T.DynamicDrawUsage));
  g.setAttribute('position', pA); g.setAttribute('normal', nA); g.setAttribute('color', cA);
  g.setIndex(new T.BufferAttribute(idx, 1));
  g.boundingBox = new T.Box3(new T.Vector3(x0, y0, bottom), new T.Vector3(x0 + sx, y0 + sy, top));
  g.boundingSphere = g.boundingBox.getBoundingSphere(new T.Sphere());

  // side walls: the border of the height field down to the bottom, outward normals
  const ring = [];
  for (let i = 0; i <= nx; i++) ring.push([i, 0, 0, -1]);
  for (let j = 1; j <= ny; j++) ring.push([nx, j, 1, 0]);
  for (let i = nx - 1; i >= 0; i--) ring.push([i, ny, 0, 1]);
  for (let j = ny - 1; j >= 1; j--) ring.push([0, j, -1, 0]);
  const sp = [], sn = [], si = [];
  // one strip per side so corners keep sharp normals
  const sides = [[0, nx + 1], [nx + 1, nx + 1 + ny], [nx + 1 + ny, nx + 1 + ny + nx], [nx + 1 + ny + nx, ring.length]];
  const skirtTop = []; // [vertexIndex, gridIndex]
  sides.forEach(([s0, s1], si0) => {
    const list = ring.slice(s0, s1);
    if (si0 === 3) list.push(ring[0]); else list.push(ring[s1 % ring.length]);
    if (si0 > 0) list.unshift(ring[s0 - 1]);
    const base = sp.length / 3;
    list.forEach(([i, j, nx2, ny2], n) => {
      const k = j * W + i;
      sp.push(x0 + i * cx, y0 + j * cy, top, x0 + i * cx, y0 + j * cy, bottom);
      sn.push(nx2, ny2, 0, nx2, ny2, 0);
      skirtTop.push([base + n * 2, k]);
      if (n > 0) { const a = base + (n - 1) * 2, b = base + n * 2; si.push(a, a + 1, b, b, a + 1, b + 1); }
    });
  });
  const sg = new T.BufferGeometry();
  const spA = new T.Float32BufferAttribute(sp, 3); spA.setUsage(T.DynamicDrawUsage);
  sg.setAttribute('position', spA); sg.setAttribute('normal', new T.Float32BufferAttribute(sn, 3));
  const scol = new Float32Array(sp.length); for (let i = 0; i < scol.length; i += 3) scol.set(RAW, i);
  sg.setAttribute('color', new T.BufferAttribute(scol, 3));
  sg.setIndex(si);
  // flat bottom
  const bg = new T.PlaneGeometry(sx, sy); bg.rotateX(Math.PI); bg.translate(x0 + sx / 2, y0 + sy / 2, bottom);

  const mat = new T.MeshStandardMaterial({ vertexColors: true, metalness: 0.55, roughness: 0.38 });
  const mesh = new T.Group();
  const topMesh = new T.Mesh(g, mat), skirt = new T.Mesh(sg, mat), base = new T.Mesh(bg, mat);
  mesh.add(topMesh, skirt, base);

  // dirty rows
  let d0 = Infinity, d1 = -1;
  const mark = (j) => { if (j < d0) d0 = j; if (j > d1) d1 = j; };

  // cutter profile: height of the cutting edge above the tip at radius r
  const prof = (kind, R, r) => {
    if (kind === 'ball') return R - Math.sqrt(Math.max(0, R * R - r * r));
    if (kind === 'chamfer') return Math.max(0, r - R * 0.12); // 90° with a small flat
    if (kind === 'drill') return r * 0.36; // 140° point
    if (kind === 'bull') { const rc = R * 0.2, d = r - (R - rc); return d > 0 ? rc - Math.sqrt(Math.max(0, rc * rc - d * d)) : 0; } // corner radius 20 % of R
    return 0;
  };
  let removed = 0;
  function cut(px, py, pz, R, kind = 'flat') {
    const i0 = Math.max(0, Math.floor((px - R - x0) / cx)), i1 = Math.min(nx, Math.ceil((px + R - x0) / cx));
    const j0 = Math.max(0, Math.floor((py - R - y0) / cy)), j1 = Math.min(ny, Math.ceil((py + R - y0) / cy));
    if (i0 > i1 || j0 > j1) return 0;
    const R2 = R * R;
    let got = 0;
    for (let j = j0; j <= j1; j++) {
      const dy = y0 + j * cy - py, dy2 = dy * dy;
      if (dy2 > R2) continue;
      let any = false;
      for (let i = i0; i <= i1; i++) {
        const dx = x0 + i * cx - px, r2 = dx * dx + dy2;
        if (r2 > R2) continue;
        const z = Math.max(bottom, pz + (kind === 'flat' ? 0 : prof(kind, R, Math.sqrt(r2))));
        const k = j * W + i;
        if (z < h[k] - 1e-3) { got += h[k] - z; h[k] = z; if (!done[k]) { done[k] = 1; col.set(CUT, k * 3); } any = true; }
      }
      if (any) mark(j);
    }
    removed += got;
    return got;
  }

  const ensureRange = (a, offset, count) => { if (a.addUpdateRange) a.addUpdateRange(offset, count); };
  function flush() {
    if (d1 < 0) return false;
    const r0 = Math.max(0, d0 - 1), r1 = Math.min(ny, d1 + 1);
    for (let j = r0; j <= r1; j++) for (let i = 0; i <= nx; i++) {
      const k = j * W + i;
      pos[k * 3 + 2] = h[k];
      const hl = h[j * W + Math.max(0, i - 1)], hr = h[j * W + Math.min(nx, i + 1)];
      const hd = h[Math.max(0, j - 1) * W + i], hu = h[Math.min(ny, j + 1) * W + i];
      let x = -(hr - hl) / (2 * cx), y = -(hu - hd) / (2 * cy), z = 1;
      const l = 1 / Math.hypot(x, y, z);
      nor[k * 3] = x * l; nor[k * 3 + 1] = y * l; nor[k * 3 + 2] = z * l;
    }
    const off = r0 * W * 3, cnt = (r1 - r0 + 1) * W * 3;
    [pA, nA, cA].forEach((a) => { a.clearUpdateRanges?.(); ensureRange(a, off, cnt); a.needsUpdate = true; });
    // skirt top edge follows the border heights
    if (r0 === 0 || r1 === ny || true) {
      for (const [v, k] of skirtTop) { spA.array[v * 3 + 2] = h[k]; const c = done[k] ? CUT : RAW; scol[v * 3] = c[0]; scol[v * 3 + 1] = c[1]; scol[v * 3 + 2] = c[2]; }
      spA.needsUpdate = true; sg.attributes.color.needsUpdate = true;
    }
    d0 = Infinity; d1 = -1;
    return true;
  }
  let start = null;
  function reset() {
    for (let k = 0; k < N; k++) {
      const z = start ? Math.min(top, start[k]) : top;
      h[k] = z; done[k] = z < top - 0.01 ? 1 : 0;
      col.set(done[k] ? CUT : RAW, k * 3);
    }
    d0 = 0; d1 = ny;
    [pA, nA, cA].forEach((a) => { a.clearUpdateRanges?.(); });
    removed = 0;
    flush();
    [pA, nA, cA].forEach((a) => { a.clearUpdateRanges?.(); a.needsUpdate = true; });
  }
  function setStart(arr) { start = arr; reset(); }
  return { mesh, material: mat, cut, flush, reset, setStart, nx, ny, cell: cx, removed: () => removed, volume: () => removed * cx * cy,
    setColors(raw, fin) {
      RAW.splice(0, 3, ...raw); CUT.splice(0, 3, ...fin);
      for (let k = 0; k < N; k++) col.set(done[k] ? CUT : RAW, k * 3);
      for (const [v, k] of skirtTop) scol.set(done[k] ? CUT : RAW, v * 3);
      for (let i = 0; i < scol.length; i += 6) scol.set(RAW, i + 3);
      cA.clearUpdateRanges?.(); cA.needsUpdate = true; sg.attributes.color.needsUpdate = true;
    } };
}

// Chips: small bright flakes thrown off the cutter while it is in the material.
export function createChips(T, { max = 90, size = 0.9 } = {}) {
  const P = new Float32Array(max * 3), V = new Float32Array(max * 3), L = new Float32Array(max);
  const g = new T.BufferGeometry();
  const pA = new T.BufferAttribute(P, 3); pA.setUsage(T.DynamicDrawUsage);
  g.setAttribute('position', pA);
  g.setDrawRange(0, max);
  const c = document.createElement('canvas'); c.width = c.height = 32;
  const x = c.getContext('2d'), gr = x.createRadialGradient(16, 16, 1, 16, 16, 15);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.5, 'rgba(225,232,240,.9)'); gr.addColorStop(1, 'rgba(200,210,220,0)');
  x.fillStyle = gr; x.beginPath(); x.ellipse(16, 16, 15, 7, 0.6, 0, Math.PI * 2); x.fill();
  const tex = new T.CanvasTexture(c);
  const m = new T.PointsMaterial({ size, map: tex, transparent: true, depthWrite: false, sizeAttenuation: true, color: 0xe8edf2 });
  const pts = new T.Points(g, m);
  pts.frustumCulled = false;
  for (let i = 0; i < max; i++) { P[i * 3 + 2] = -1e4; L[i] = 0; }
  let next = 0;
  return {
    points: pts,
    emit(px, py, pz, R, n, spinDir = -1) {
      for (let e = 0; e < n; e++) {
        const i = next; next = (next + 1) % max;
        const a = Math.random() * Math.PI * 2;
        P[i * 3] = px + R * Math.cos(a); P[i * 3 + 1] = py + R * Math.sin(a); P[i * 3 + 2] = pz + Math.random() * 2;
        // thrown tangentially (the spindle turns), a bit up and out
        const sp = 30 + Math.random() * 40;
        V[i * 3] = (-Math.sin(a) * spinDir * 0.8 + Math.cos(a) * 0.4) * sp;
        V[i * 3 + 1] = (Math.cos(a) * spinDir * 0.8 + Math.sin(a) * 0.4) * sp;
        V[i * 3 + 2] = 15 + Math.random() * 30;
        L[i] = 0.5 + Math.random() * 0.5;
      }
    },
    step(dt) {
      let live = false;
      for (let i = 0; i < max; i++) {
        if (L[i] <= 0) continue;
        L[i] -= dt;
        V[i * 3 + 2] -= 260 * dt;
        P[i * 3] += V[i * 3] * dt; P[i * 3 + 1] += V[i * 3 + 1] * dt; P[i * 3 + 2] += V[i * 3 + 2] * dt;
        if (L[i] <= 0) P[i * 3 + 2] = -1e4; else live = true;
      }
      pA.needsUpdate = true;
      return live;
    },
    clear() { for (let i = 0; i < max; i++) { L[i] = 0; P[i * 3 + 2] = -1e4; } pA.needsUpdate = true; },
    dispose() { tex.dispose(); },
  };
}

// An ER collet chuck: knurled nut, collet face, holder body tapering up to the flange.
export function colletChuck(T, { bore = 5, at = 40, scale = 1 } = {}) {
  const g = new T.Group();
  const chrome = new T.MeshStandardMaterial({ color: 0xd8dde3, metalness: 1, roughness: 0.16 });
  const dark = new T.MeshStandardMaterial({ color: 0x3a3f46, metalness: 0.85, roughness: 0.35 });
  const s = scale;
  const nutR = (bore * 1.5 + 3.5) * s, nutH = 9 * s;
  // nut with chamfered edges (lathe profile) + spanner flats as darker bands
  const nut = new T.LatheGeometry([
    new T.Vector2(bore * 1.05, 0), new T.Vector2(nutR - 1.6 * s, 0), new T.Vector2(nutR, 1.6 * s),
    new T.Vector2(nutR, nutH - 1.6 * s), new T.Vector2(nutR - 1.6 * s, nutH), new T.Vector2(bore * 1.4, nutH),
  ], 64);
  nut.rotateX(Math.PI / 2);
  g.add(new T.Mesh(nut, chrome));
  for (let k = 0; k < 4; k++) {
    const flat = new T.BoxGeometry(nutR * 0.5, 0.6 * s, nutH * 0.55);
    const m = new T.Mesh(flat, dark);
    const a = (k * Math.PI) / 2;
    m.position.set(Math.cos(a) * (nutR - 0.15 * s), Math.sin(a) * (nutR - 0.15 * s), nutH / 2);
    m.rotation.z = a + Math.PI / 2;
    g.add(m);
  }
  // body
  const body = new T.LatheGeometry([
    new T.Vector2(nutR * 0.92, nutH), new T.Vector2(nutR * 0.92, nutH + 3 * s), new T.Vector2(nutR * 1.25, nutH + 16 * s),
    new T.Vector2(nutR * 1.25, nutH + 20 * s), new T.Vector2(nutR * 1.7, nutH + 20 * s), new T.Vector2(nutR * 1.7, nutH + 28 * s), new T.Vector2(0, nutH + 28 * s),
  ], 64);
  body.rotateX(Math.PI / 2);
  g.add(new T.Mesh(body, dark));
  g.position.z = at;
  return g;
}

// Height map of a finished part, rendered from above in one pass (float target): used to start the
// simulation from an already-machined state (chamfering existing holes, finishing a pre-roughed surface).
export function heightsFromObject(T, renderer, obj, { x0 = 0, y0 = 0, sx, sy, cell = 0.5, bottom = 0 }) {
  const nx = Math.round(sx / cell), ny = Math.round(sy / cell), cx = sx / nx, cy = sy / ny;
  const W = nx + 1, H = ny + 1;
  try {
    const rt = new T.WebGLRenderTarget(W, H, { type: T.FloatType, format: T.RGBAFormat, depthBuffer: true });
    const cam = new T.OrthographicCamera(x0 - cx / 2, x0 + sx + cx / 2, y0 + sy + cy / 2, y0 - cy / 2, 0.1, 5000);
    cam.position.set(0, 0, 2000); cam.lookAt(0, 0, 0); cam.up.set(0, 1, 0);
    cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    const sc = new T.Scene();
    const mat = new T.ShaderMaterial({
      side: T.DoubleSide,
      vertexShader: 'varying float vz; void main(){ vec4 w = modelMatrix * vec4(position,1.0); vz = w.z; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: 'varying float vz; void main(){ gl_FragColor = vec4(vz, 0.0, 0.0, 1.0); }',
    });
    sc.overrideMaterial = mat;
    const parent = obj.parent; sc.add(obj);
    obj.updateMatrixWorld(true);
    const prevRT = renderer.getRenderTarget(), prevClear = renderer.getClearColor(new T.Color()), prevAlpha = renderer.getClearAlpha();
    const tm = renderer.toneMapping; renderer.toneMapping = T.NoToneMapping;
    renderer.setRenderTarget(rt); renderer.setClearColor(new T.Color(bottom - 1000, 0, 0), 1); renderer.clear();
    renderer.render(sc, cam);
    const buf = new Float32Array(W * H * 4);
    renderer.readRenderTargetPixels(rt, 0, 0, W, H, buf);
    renderer.setRenderTarget(prevRT); renderer.setClearColor(prevClear, prevAlpha); renderer.toneMapping = tm;
    sc.remove(obj); if (parent) parent.add(obj);
    rt.dispose(); mat.dispose();
    const out = new Float32Array(W * H);
    let any = false;
    for (let k = 0; k < W * H; k++) { const z = buf[k * 4]; out[k] = z < bottom - 500 ? bottom : z; if (z > bottom - 500) any = true; }
    return any ? out : null;
  } catch (e) { return null; }
}

// Grow the raised areas of a height map by d mm (a finishing pass then has a skin to take off).
export function dilate(hs, { sx, sy, cell = 0.5 }, d) {
  const nx = Math.round(sx / cell), ny = Math.round(sy / cell), W = nx + 1, r = Math.ceil(d / cell);
  const off = [];
  for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if ((i * i + j * j) * cell * cell <= d * d) off.push([i, j]);
  const out = new Float32Array(hs.length);
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
    let m = hs[j * W + i];
    for (const [a, b] of off) { const ii = i + a, jj = j + b; if (ii < 0 || jj < 0 || ii > nx || jj > ny) continue; const v = hs[jj * W + ii]; if (v > m) m = v; }
    out[j * W + i] = m;
  }
  return out;
}
