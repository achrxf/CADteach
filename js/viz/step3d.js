// 3D viewer for the user's own STEP parts. The mesh comes pre-tessellated (parts/user/<id>.mesh.txt, base64 of:
// Float32 positions, then Uint16/Uint32 indices), with triangles ordered face by face so a
// feature can be lit up by switching the material of its faces.
//
//   const v = await mountStep(el, part, { onPick(featureIndex) {} });
//   v.highlight(i) · v.hover(i) · v.view('iso'|'top'|'front') · v.section(depth|null) · v.stock(on) · v.dispose()

import { McControls, mcViewBar } from './mcnav.js';
let T = null;
const css = (n, el) => getComputedStyle(el).getPropertyValue(n).trim() || '#888';
const cache = new Map();

async function loadMesh(part) {
  if (cache.has(part.id)) return cache.get(part.id);
  // base64 text, so every static host (and the published artifact) serves it
  const p = fetch(`parts/user/${part.id}.mesh.txt`).then((r) => { if (!r.ok) throw new Error('mesh ' + r.status); return r.text(); }).then((b64) => {
    const bin = atob(b64.trim()), u8 = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
    const buf = u8.buffer;
    const pos = new Float32Array(buf, 0, part.nv * 3);
    const idx = part.idx32 ? new Uint32Array(buf, part.nv * 12, part.nt * 3) : new Uint16Array(buf, part.nv * 12, part.nt * 3);
    return { pos, idx };
  });
  cache.set(part.id, p);
  return p;
}

export async function mountStep(el, part, opts = {}) {
  if (!T) T = await import('three');
  const { pos, idx } = await loadMesh(part);
  const [X, Y, H] = part.size;

  const renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.localClippingEnabled = true;
  el.append(renderer.domElement);
  renderer.domElement.style.cssText = 'display:block;width:100%;height:100%;touch-action:pan-y;user-select:none';
  const scene = new T.Scene();
  scene.add(new T.HemisphereLight(0xe4edf5, 0x26313b, 1.7));
  const sun = new T.DirectionalLight(0xffffff, 1.5); sun.position.set(-X, -Y * 2, H * 8 + 200); scene.add(sun);
  const fill = new T.DirectionalLight(0xffffff, 0.55); fill.position.set(X * 2, Y, 80); scene.add(fill);

  const clip = new T.Plane(new T.Vector3(0, 0, -1), 1e6);
  const mk = (color, extra = {}) => new T.MeshStandardMaterial({ color, metalness: 0.4, roughness: 0.45, side: T.DoubleSide, clippingPlanes: [clip], polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1, ...extra });
  const mats = [mk(css('--part', el)), mk(css('--feed', el), { emissive: css('--feed', el), emissiveIntensity: 0.25 }), mk(css('--rapid', el), { emissive: css('--rapid', el), emissiveIntensity: 0.2 })];

  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.BufferAttribute(pos, 3));
  geo.setIndex(new T.BufferAttribute(idx, 1));
  geo.computeVertexNormals();
  const R = part.ranges; // [start, count] per face, in triangles
  R.forEach(([s, c]) => geo.addGroup(s * 3, c * 3, 0));
  const mesh = new T.Mesh(geo, mats);
  scene.add(mesh);
  const edges = new T.LineSegments(new T.EdgesGeometry(geo, 28), new T.LineBasicMaterial({ color: 0x0b1319, transparent: true, opacity: 0.5, clippingPlanes: [clip] }));
  scene.add(edges);

  // stock: the part's box plus 1 mm on the top and 2 mm round the sides, work zero at the top-left corner
  const st = new T.BoxGeometry(X + 4, Y + 4, H + 1); st.translate(X / 2, Y / 2, -H / 2 + 0.5);
  const stock = new T.LineSegments(new T.EdgesGeometry(st), new T.LineBasicMaterial({ color: css('--rapid', el), transparent: true, opacity: 0.75 }));
  stock.visible = false; scene.add(stock);
  const triad = new T.Group();
  for (const [d, c] of [[[1, 0, 0], 0xff6b5b], [[0, 1, 0], 0x5fd39a], [[0, 0, 1], 0x74a6ff]]) {
    const L = Math.max(X, Y) * 0.14;
    triad.add(new T.Line(new T.BufferGeometry().setFromPoints([new T.Vector3(0, 0, 0.2), new T.Vector3(d[0] * L, d[1] * L, d[2] * L + 0.2)]), new T.LineBasicMaterial({ color: c, depthTest: false })));
  }
  scene.add(triad);

  // face index -> feature index
  const faceFeat = new Int32Array(R.length).fill(-1);
  part.features.forEach((f, k) => f.faces.forEach((i) => { faceFeat[i] = k; }));
  const triFace = (t) => { let lo = 0, hi = R.length - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (R[m][0] <= t) lo = m; else hi = m - 1; } return lo; };

  const camera = new T.PerspectiveCamera(32, 1, 1, 20000);
  camera.up.set(0, 0, 1);
  let shaded = true;
  const controls = new McControls(T, camera, renderer.domElement, {
    touchScroll: true,
    fit: () => new T.Box3().setFromObject(mesh),
    onShading: () => { shaded = !shaded; mats.forEach((m) => { m.wireframe = !shaded; }); bar.setShading(shaded); },
  });
  const bar = mcViewBar(T, el, controls, { shading: true });
  controls.target.set(X / 2, Y / 2, -H / 2);
  const rad = 0.5 * Math.hypot(X, Y, H);
  const dirs = { iso: [-0.55, -0.75, 0.62], top: [0, -0.0001, 1], front: [0, -1, 0.0001], right: [1, 0, 0.0001] };
  const setView = (v) => {
    const vf = (camera.fov * Math.PI) / 360, hf = Math.atan(Math.tan(vf) * camera.aspect);
    const d = (rad / Math.sin(Math.min(vf, hf))) * 0.9;
    const [a, b, c] = dirs[v], l = Math.hypot(a, b, c);
    controls.target.set(X / 2, Y / 2, -H / 2);
    camera.position.set(X / 2 + (a / l) * d, Y / 2 + (b / l) * d, -H / 2 + (c / l) * d);
    controls.update();
  };
  let curView = 'iso';


  let sel = new Set(), hov = -1;
  const paint = () => {
    for (let i = 0; i < R.length; i++) {
      const f = faceFeat[i];
      geo.groups[i].materialIndex = f >= 0 && sel.has(f) ? 1 : f >= 0 && f === hov ? 2 : 0;
    }
  };

  const size = () => {
    const w = el.clientWidth || 400, h = el.clientHeight || 300;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
    if (!moved) setView(curView);
  };
  let moved = false;
  controls.addEventListener('start', () => { moved = true; });
  const ro = new ResizeObserver(size); ro.observe(el); size();

  // picking: a tap without a drag picks the feature under the pointer
  const ray = new T.Raycaster(), ndc = new T.Vector2();
  let down = null;
  const pick = (e) => {
    const r = renderer.domElement.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hit = ray.intersectObject(mesh).find((h) => clip.distanceToPoint(h.point) >= 0);
    return hit ? faceFeat[triFace(hit.faceIndex)] : -1;
  };
  const onDown = (e) => { down = [e.clientX, e.clientY]; };
  const onUp = (e) => { if (down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 5) opts.onPick?.(pick(e)); down = null; };
  const onMove = (e) => { if (e.pointerType !== 'mouse' || e.buttons) return; const f = pick(e); if (f !== hov) { hov = f; paint(); opts.onHover?.(f); renderer.domElement.style.cursor = f >= 0 ? 'pointer' : ''; } };
  const onLeave = () => { if (hov !== -1) { hov = -1; paint(); opts.onHover?.(-1); } };
  renderer.domElement.addEventListener('pointerdown', onDown);
  renderer.domElement.addEventListener('pointerup', onUp);
  renderer.domElement.addEventListener('pointermove', onMove);
  renderer.domElement.addEventListener('pointerleave', onLeave);

  let raf = 0, alive = true;
  const loop = () => { if (!alive) return; controls.update(); renderer.render(scene, camera); raf = requestAnimationFrame(loop); };
  loop();

  return {
    highlight(i) { sel = new Set([].concat(i).filter((x) => x >= 0)); paint(); },
    hover(i) { hov = i; paint(); },
    view(v) { curView = v; moved = false; setView(v); },
    section(d) { clip.constant = d == null ? 1e6 : -d; },
    stock(on) { stock.visible = on; },
    dispose() {
      alive = false; cancelAnimationFrame(raf); ro.disconnect(); controls.dispose(); bar.dispose();
      geo.dispose(); edges.geometry.dispose(); st.dispose(); mats.forEach((m) => m.dispose());
      renderer.dispose(); renderer.domElement.remove();
    },
  };
}
