// The one 3D stage every view in CADteach is built on (hero backplot, practice parts, assemblies,
// how-to-select, 3D CAD panels). It gives them the same look and keeps them light:
//
//   • studio lighting: a soft room environment (image-based light) + ACES tone mapping, so metal reads as metal
//   • drawing on demand: a frame is drawn only when something changed (camera, highlight, theme) or while an
//     animation is running; nothing is drawn while the view is off-screen or the tab is hidden
//   • pixel ratio capped (1.75 desktop, 2 phone), so big retina screens don't melt the GPU
//   • helpers: fat toolpath lines, a soft contact shadow, a fluted end mill, spring camera moves for view changes
//
//   const st = await createStage(el, { fit: () => box3 });
//   st.scene.add(...); st.invalidate(); st.animate((now, dt) => keepGoing); st.dispose();

import { McControls, mcViewBar } from './mcnav.js';

let T = null, Lines = null, Room = null;
export async function three() {
  if (!T) {
    const [t, ls, lm, lg, room] = await Promise.all([
      import('three'),
      import('three/addons/lines/LineSegments2.js'),
      import('three/addons/lines/LineMaterial.js'),
      import('three/addons/lines/LineSegmentsGeometry.js'),
      import('three/addons/environments/RoomEnvironment.js'),
    ]);
    T = t; Lines = { LineSegments2: ls.LineSegments2, LineMaterial: lm.LineMaterial, LineSegmentsGeometry: lg.LineSegmentsGeometry }; Room = room.RoomEnvironment;
  }
  return T;
}

export const cssVar = (n, el = document.documentElement) => getComputedStyle(el).getPropertyValue(n).trim() || '#888';
export const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export const isDarkTheme = () => {
  const th = document.documentElement.dataset.theme;
  return th === 'dark' || (th !== 'light' && matchMedia('(prefers-color-scheme: dark)').matches);
};

// one metal per material, the same everywhere: the pictures of the parts and the live 3D look alike
const METAL = { brass: 0xd9b25c, copper: 0xd98a63, ti: 0xb5aca4, 'ti-sta': 0xb5aca4, inconel: 0xb8b0a4, invar: 0xbdb8b0, 'tool-steel': 0xaeb4bd, 'hard-45': 0x9aa1ab, 'hard-55': 0x8f96a1, 'steel-alloy': 0xa9afb7, 'steel-low': 0xb0b6bd, steel: 0xb0b6bd, stainless: 0xc4c4c4, plastic: 0xe6e6e2 };
export const metalOf = (id) => METAL[id] || 0xd3d7dc;
// where the pictures were taken from: long side to the front left. Camera direction for a part of that size
export const heroDir = (x, y, el = 40) => { const a = ((x >= y * 0.9 ? -58 : -32) * Math.PI) / 180, e = (el * Math.PI) / 180; return [Math.cos(e) * Math.cos(a), Math.cos(e) * Math.sin(a), Math.sin(e)]; };

// critically damped spring, like iOS (damping 1, response ~0.45 s): position at time t (0..1 of the way)
const springAt = (t, response = 0.45) => { const w = (2 * Math.PI) / response; return 1 - (1 + w * t) * Math.exp(-w * t); };

// one page-wide flag: true while the page is scrolling (animations then draw less often)
let scrolling = false, scrollT = 0;
if (typeof window !== 'undefined') addEventListener('scroll', () => { scrolling = true; clearTimeout(scrollT); scrollT = setTimeout(() => { scrolling = false; }, 140); }, { passive: true, capture: true });

export async function createStage(el, opts = {}) {
  await three();
  const coarse = matchMedia('(pointer: coarse)').matches;
  const renderer = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  const maxPR = Math.min(window.devicePixelRatio || 1, coarse ? 2 : 1.75);
  let pr = maxPR;
  renderer.setPixelRatio(pr);
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = opts.exposure ?? 1.05;
  if (opts.clipping) renderer.localClippingEnabled = true;
  el.append(renderer.domElement);
  renderer.domElement.style.cssText = 'display:block;width:100%;height:100%;touch-action:pan-y;user-select:none;-webkit-user-select:none;outline:none';
  renderer.domElement.classList.add('stage3d-canvas');

  const scene = new T.Scene();
  // studio light: a room environment for reflections, plus a key light for shape
  const pmrem = new T.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new Room(), 0.035).texture;
  pmrem.dispose();
  scene.environment = envTex;
  scene.environmentIntensity = opts.envIntensity ?? 0.85;
  const key = new T.DirectionalLight(0xffffff, opts.keyLight ?? 1.6);
  key.position.set(-1, -1.6, 2.4);
  scene.add(key);
  const rim = new T.DirectionalLight(0xbfd6ff, 0.45);
  rim.position.set(1.4, 1.2, 0.6);
  scene.add(rim);

  const camera = new T.PerspectiveCamera(opts.fov ?? 30, 1, opts.near ?? 1, opts.far ?? 20000);
  camera.up.set(0, 0, 1);

  // ---- drawing on demand
  let alive = true, dirty = true, raf = 0, visible = true, last = 0;
  const anims = new Set();
  const lineMats = new Set();
  const kick = () => { if (!raf && alive && visible && !document.hidden) raf = requestAnimationFrame(tick); };
  const invalidate = () => { dirty = true; kick(); };
  function tick(now) {
    raf = 0;
    if (!alive) return;
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
    last = now;
    let more = false;
    for (const fn of [...anims]) { if (fn(now, dt)) more = true; else anims.delete(fn); }
    // while the page scrolls, a running animation draws at ~15 fps: the scroll keeps the frames
    if (more && !dirty && scrolling && now - lastDraw < 66) { kick(); return; }
    const rendered = dirty || more;
    streak = rendered && now - lastDraw < 40 ? streak + 1 : 0;
    if (rendered) lastDraw = now;
    if (dirty || more) {
      opts.beforeRender?.();
      renderer.render(scene, camera);
      dirty = false;
      opts.afterRender?.();
    }
    // governor: while frames come back to back (an animation, or the user turning the view), watch the
    // frame time; on a slow GPU drop the resolution a step
    if (rendered) busy = true;
    if (more || (rendered && streak > 2)) {
      slow.push(dt); if (slow.length > 40) slow.shift();
      if (slow.length === 40) {
        const avg = slow.reduce((a, b) => a + b, 0) / 40;
        const floor = 0.75;
        if (avg > 0.024 && pr > floor) { pr = Math.max(floor, pr - 0.25); renderer.setPixelRatio(budgetPR()); renderer.setSize(W, H, false); slow.length = 0; }
      }
      if (more) kick();
    } else { last = 0; slow.length = 0; }
  }
  const slow = []; let streak = 0, lastDraw = 0, busy = false;
  const animate = (fn) => { anims.add(fn); kick(); return () => anims.delete(fn); };

  // ---- size
  let W = 1, H = 1;
  // pixel budget: big views on 4K / wide screens would otherwise push 5-10 megapixels per frame
  const budgetPR = () => Math.max(0.75, Math.min(pr, Math.sqrt((coarse ? 1.6e6 : 2.4e6) / Math.max(1, W * H))));
  const resize = () => {
    W = el.clientWidth || 400; H = el.clientHeight || 300;
    renderer.setPixelRatio(budgetPR());
    renderer.setSize(W, H, false);
    camera.aspect = W / H;
    if (opts.viewBar !== false) camera.setViewOffset(W, H, 0, 20, W, H); // the picture sits a little high: the pill is below it
    camera.updateProjectionMatrix();
    for (const m of lineMats) m.resolution.set(W, H);
    opts.onResize?.(W, H);
    invalidate();
  };
  const ro = new ResizeObserver(resize); ro.observe(el);

  // ---- pause off-screen / hidden tab
  const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) invalidate(); }, { rootMargin: '100px' });
  io.observe(el);
  const onVis = () => { if (!document.hidden) invalidate(); };
  document.addEventListener('visibilitychange', onVis);

  // ---- navigation (Mastercam mouse) with spring-animated view changes
  const controls = new McControls(T, camera, renderer.domElement, { touchScroll: opts.touchScroll ?? true, fit: opts.fit, onShading: opts.onShading, pill: opts.viewBar !== false, margin: opts.margin });
  controls.addEventListener('change', invalidate);
  const fly = (fn) => {
    const p0 = camera.position.clone(), t0 = controls.target.clone();
    fn();
    const p1 = camera.position.clone(), t1 = controls.target.clone();
    if (reducedMotion() || p0.distanceToSquared(p1) < 1e-6) { invalidate(); return; }
    // move along the sphere around the target, not through the part
    const o0 = p0.clone().sub(t0), o1 = p1.clone().sub(t1), r0 = o0.length(), r1 = o1.length();
    const q0 = new T.Quaternion(), q = new T.Quaternion().setFromUnitVectors(o0.clone().normalize(), o1.clone().normalize());
    camera.position.copy(p0); controls.target.copy(t0); controls.update();
    const start = performance.now();
    animate((now) => {
      const t = (now - start) / 1000, k = Math.min(1, t / 0.75), e = k >= 1 ? 1 : springAt(t);
      const qq = q0.clone().slerp(q, e);
      const off = o0.clone().normalize().applyQuaternion(qq).multiplyScalar(r0 + (r1 - r0) * e);
      controls.target.lerpVectors(t0, t1, e);
      camera.position.copy(controls.target).add(off);
      controls.update();
      return k < 1;
    });
  };
  const rawSetView = controls.setView.bind(controls), rawFit = controls.fit.bind(controls);
  controls.setView = (name) => fly(() => rawSetView(name));
  controls.fit = (keepDir) => (keepDir === true ? rawFit(true) : fly(() => rawFit(false)));
  controls.flyTo = (fn) => fly(fn);
  controls.setViewNow = (name) => { rawSetView(name); invalidate(); };
  controls.fitNow = () => { rawFit(false); invalidate(); };
  const bar = opts.viewBar === false ? null : mcViewBar(T, el, controls, { shading: !!opts.shadingButton });

  // ---- theme
  const themeEnv = () => { scene.environmentIntensity = (opts.envIntensity ?? 0.75) * (isDarkTheme() ? 0.85 : 1); };
  themeEnv();
  const onTheme = () => { themeEnv(); opts.onTheme?.(); invalidate(); };
  window.addEventListener('cadteach:theme', onTheme);
  const mq = matchMedia('(prefers-color-scheme: dark)');
  mq.addEventListener?.('change', onTheme);

  // ---- helpers
  // fat lines: segments [x0,y0,z0,x1,y1,z1,...], width in px
  const fatLines = (segs, { color = 0x0071e3, width = 2, opacity = 1, dashed = false, dash = 3, gap = 2, depthTest = true } = {}) => {
    const g = new Lines.LineSegmentsGeometry();
    g.setPositions(segs.length ? segs : [0, 0, 0, 0, 0, 0]);
    const m = new Lines.LineMaterial({ color, linewidth: width, transparent: opacity < 1, opacity, dashed, dashSize: dash, gapSize: gap, depthTest, worldUnits: false });
    m.resolution.set(W, H);
    lineMats.add(m);
    const l = new Lines.LineSegments2(g, m);
    if (dashed) l.computeLineDistances();
    return l;
  };
  // soft shadow on the floor, in the shape of the thing that stands on it: the objects are drawn once from
  // above into a small mask, the mask is blurred and laid under them (no shadow maps, nothing per frame)
  const shadowTex = [];
  const contactShadow = (box, { opacity = 0.5, spread = 1.5, from = null } = {}) => {
    const N = 96, s = box.getSize(new T.Vector3()), c = box.getCenter(new T.Vector3());
    const pad = (Math.max(s.x, s.y) * (spread - 1)) / 2, w = s.x + 2 * pad, h = s.y + 2 * pad;
    let m = new Float32Array(N * N);
    if (from) {
      const cam = new T.OrthographicCamera(-w / 2, w / 2, h / 2, -h / 2, 0.1, s.z * 3 + 20), tmp = new T.Scene();
      cam.position.set(c.x, c.y, box.max.z + s.z + 10); cam.up.set(0, 1, 0); cam.lookAt(c.x, c.y, box.min.z);
      const white = new T.MeshBasicMaterial({ color: 0xffffff, side: T.DoubleSide });
      [].concat(from).forEach((o) => { const k = o.clone(); k.visible = true; tmp.add(k); });
      tmp.overrideMaterial = white;
      const rt = new T.WebGLRenderTarget(N, N), px = new Uint8Array(N * N * 4), was = renderer.getRenderTarget(), ca = renderer.getClearAlpha();
      renderer.setRenderTarget(rt); renderer.setClearAlpha(0); renderer.clear(); renderer.render(tmp, cam);
      renderer.readRenderTargetPixels(rt, 0, 0, N, N, px);
      renderer.setRenderTarget(was); renderer.setClearAlpha(ca); rt.dispose(); white.dispose();
      for (let i = 0; i < N * N; i++) m[i] = px[i * 4 + 3] / 255;
    } else {
      const ix = Math.round((N * pad) / w), iy = Math.round((N * pad) / h);
      for (let y = iy; y < N - iy; y++) for (let x = ix; x < N - ix; x++) m[y * N + x] = 1;
    }
    const blur = (src, r) => { // box blur along x, then transposed: twice = both directions
      const out = new Float32Array(N * N);
      for (let y = 0; y < N; y++) { let sum = 0; for (let x = -r; x < N; x++) { if (x + r < N) sum += src[y * N + x + r]; if (x - r - 1 >= 0) sum -= src[y * N + x - r - 1]; if (x >= 0) out[x * N + y] = sum / (2 * r + 1); } }
      return out;
    };
    // a tight dark core under the part and a wide soft one round it
    let near = m, wide = m;
    for (let i = 0; i < 4; i++) near = blur(near, 2);
    for (let i = 0; i < 6; i++) wide = blur(wide, 7);
    const data = new Uint8Array(N * N * 4);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const i = y * N + x, e = Math.min(1, Math.min(x, y, N - 1 - x, N - 1 - y) / 12);
      data[i * 4 + 3] = 255 * Math.min(1, 0.45 * near[i] + 0.6 * wide[i]) * e * e * (3 - 2 * e);
    }
    const tex = new T.DataTexture(data, N, N, T.RGBAFormat); tex.magFilter = tex.minFilter = T.LinearFilter; tex.needsUpdate = true; shadowTex.push(tex);
    const mesh = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: tex, transparent: true, opacity, depthWrite: false, toneMapped: false }));
    mesh.position.set(c.x, c.y - s.y * 0.02, box.min.z - Math.max(0.05, s.z * 0.004));
    mesh.renderOrder = -1;
    return mesh;
  };
  // machined metal and other materials, theme-aware
  const materials = {
    metal: (color, extra = {}) => new T.MeshStandardMaterial({ color, metalness: 0.62, roughness: 0.34, ...extra }),
    satin: (color, extra = {}) => new T.MeshStandardMaterial({ color, metalness: 0.25, roughness: 0.55, ...extra }),
    glass: (color, extra = {}) => new T.MeshStandardMaterial({ color, metalness: 0, roughness: 0.15, transparent: true, opacity: 0.08, depthWrite: false, side: T.DoubleSide, ...extra }),
  };

  resize();

  return {
    T, renderer, scene, camera, controls, bar, el, invalidate, animate, fatLines, contactShadow, materials,
    size: () => [W, H],
    dispose() {
      alive = false; cancelAnimationFrame(raf); anims.clear();
      ro.disconnect(); io.disconnect(); document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('cadteach:theme', onTheme); mq.removeEventListener?.('change', onTheme);
      controls.dispose(); bar?.dispose();
      scene.traverse((o) => { o.geometry?.dispose?.(); const m = o.material; (Array.isArray(m) ? m : m ? [m] : []).forEach((x) => { x.map?.dispose?.(); x.dispose?.(); }); });
      envTex.dispose(); shadowTex.forEach((x) => x.dispose());
      renderer.dispose(); renderer.domElement.remove();
    },
  };
}

// A carbide end mill you would recognise: chrome shank, coated flutes with a real helix, the tip at z = 0.
// kind: 'flat' | 'ball' | 'chamfer' | 'drill'. Returns a Group.
export function endMill(T, { R = 5, L = 60, flute = 22, kind = 'flat', z = 3, pitch = 0, coat = 0x3a3d4a, shank = 0xd5dbe1 } = {}) {
  const g = new T.Group();
  const shankMat = new T.MeshStandardMaterial({ color: shank, metalness: 0.95, roughness: 0.18 });
  const coatMat = new T.MeshStandardMaterial({ color: coat, metalness: 0.7, roughness: 0.32 });
  if (kind === 'face') {
    // shell mill: a short body with insert pockets round the rim, a gold-coated insert in each, arbor on top
    const bodyMat = new T.MeshStandardMaterial({ color: 0x4a5058, metalness: 0.8, roughness: 0.35 });
    const insMat = new T.MeshStandardMaterial({ color: 0xc9a227, metalness: 0.85, roughness: 0.28 });
    const H = Math.max(10, R * 0.45);
    const body = new T.LatheGeometry([new T.Vector2(0, 1.2), new T.Vector2(R * 0.82, 1.2), new T.Vector2(R * 0.96, 3), new T.Vector2(R * 0.96, H), new T.Vector2(R * 0.55, H + 2), new T.Vector2(R * 0.42, H + 2), new T.Vector2(R * 0.42, H + 22), new T.Vector2(0, H + 22)], 72);
    body.rotateX(Math.PI / 2); g.add(new T.Mesh(body, bodyMat));
    const n = Math.max(4, Math.round(R / 5));
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2;
      const ins = new T.Mesh(new T.BoxGeometry(R * 0.2, 1.6, 6), insMat);
      ins.position.set(Math.cos(a) * (R - R * 0.1), Math.sin(a) * (R - R * 0.1), 3.4);
      ins.rotation.z = a; ins.rotation.y = 0.18;
      g.add(ins);
      const pocket = new T.Mesh(new T.BoxGeometry(R * 0.26, R * 0.18, H - 2), bodyMat);
      pocket.position.set(Math.cos(a + 0.18) * R * 0.9, Math.sin(a + 0.18) * R * 0.9, H / 2 + 1);
      pocket.rotation.z = a + 0.18; pocket.scale.setScalar(0.98);
    }
    return g;
  }
  if (kind === 'thread') {
    // single-profile thread mill: one 60° tooth at the tip, a slim neck so it clears the thread it
    // has cut, then the shank; three gashes through the tooth so it reads as a cutter
    const p = pitch || 2.5, toothH = p * 0.95, nR = R * 0.58, Rs = Math.min(R, 8), neckL = Math.max(14, L * 0.5);
    const lathe = (pts, mat) => { const geo = new T.LatheGeometry(pts.map(([r, z]) => new T.Vector2(r, z)), 64); geo.rotateX(Math.PI / 2); g.add(new T.Mesh(geo, mat)); };
    lathe([[0, 0], [R * 0.62, 0], [R, toothH * 0.5], [R * 0.62, toothH], [nR, toothH + 0.5], [nR, neckL], [Rs * 0.98, neckL + Math.max(1, Rs - nR)]], coatMat);
    lathe([[Rs * 0.98, neckL + Math.max(1, Rs - nR)], [Rs, neckL + Math.max(1, Rs - nR) + 0.3], [Rs, L], [0, L]], shankMat);
    const gashMat = new T.MeshStandardMaterial({ color: 0x15171a, metalness: 0.4, roughness: 0.6 });
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * Math.PI * 2, gash = new T.Mesh(new T.BoxGeometry(R * 0.5, 0.7, toothH + 0.2), gashMat);
      gash.position.set(Math.cos(a) * R * 0.8, Math.sin(a) * R * 0.8, toothH / 2); gash.rotation.z = a;
      g.add(gash);
    }
    return g;
  }
  // fluted body: radius dips into z grooves that twist up the tool (30° helix)
  const rings = 40, segs = 72, helix = Math.tan((30 * Math.PI) / 180) / R;
  const tipLen = kind === 'ball' ? R : kind === 'chamfer' ? R : kind === 'drill' ? R / Math.tan((70 * Math.PI) / 180) : 0;
  const bodyLen = Math.max(0.5, flute - tipLen);
  const pos = [], idx = [];
  for (let i = 0; i <= rings; i++) {
    const h = tipLen + (bodyLen * i) / rings;
    for (let j = 0; j <= segs; j++) {
      const a = (j / segs) * Math.PI * 2;
      const ph = (a * z) - h * helix * z;
      const groove = Math.pow(Math.max(0, Math.cos(ph)), 6);
      const r = R * (1 - 0.2 * groove);
      pos.push(r * Math.cos(a), r * Math.sin(a), h);
    }
  }
  for (let i = 0; i < rings; i++) for (let j = 0; j < segs; j++) {
    const a = i * (segs + 1) + j, b = a + segs + 1;
    idx.push(a, a + 1, b, b, a + 1, b + 1);
  }
  const body = new T.BufferGeometry();
  body.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  body.setIndex(idx); body.computeVertexNormals();
  g.add(new T.Mesh(body, coatMat));
  // tip
  if (kind === 'ball') { const s = new T.SphereGeometry(R * 0.985, 48, 24, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2); s.rotateX(Math.PI / 2); s.translate(0, 0, R); g.add(new T.Mesh(s, coatMat)); }
  else if (kind === 'chamfer' || kind === 'drill') { const c = new T.ConeGeometry(R * 0.985, tipLen, 48, 1, true); c.rotateX(-Math.PI / 2); c.translate(0, 0, tipLen / 2); g.add(new T.Mesh(c, coatMat)); }
  else { const c = new T.CircleGeometry(R * 0.98, 48); c.rotateX(Math.PI); g.add(new T.Mesh(c, coatMat)); }
  // neck chamfer + shank
  const neck = new T.CylinderGeometry(R * 0.96, R * 0.82, R * 0.35, 48, 1, true); neck.rotateX(Math.PI / 2); neck.translate(0, 0, flute + R * 0.175);
  g.add(new T.Mesh(neck, shankMat));
  const sh = new T.CylinderGeometry(R, R, Math.max(1, L - flute - R * 0.35), 48); sh.rotateX(Math.PI / 2); sh.translate(0, 0, flute + R * 0.35 + (L - flute - R * 0.35) / 2);
  g.add(new T.Mesh(sh, shankMat));
  return g;
}
