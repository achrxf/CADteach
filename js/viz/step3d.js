// 3D viewer for the user's own STEP parts. The mesh comes pre-tessellated (parts/user/<id>.mesh.txt, base64 of:
// Float32 positions, then Uint16/Uint32 indices), with triangles ordered face by face so a
// feature can be lit up by switching the material of its faces.
//
//   const v = await mountStep(el, part, { onPick(featureIndex) {} });
//   v.highlight(i) · v.hover(i) · v.view('iso'|'top'|'front') · v.section(depth|null) · v.stock(on) · v.dispose()

import { createStage, cssVar, isDarkTheme, three } from './stage3d.js';
let T = null;
const css = cssVar;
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

// the part in the colour of its own metal
const METAL = { brass: 0xd9b25c, copper: 0xd98a63, ti: 0xb5aca4, 'ti-sta': 0xb5aca4, inconel: 0xb8b0a4, invar: 0xbdb8b0, 'tool-steel': 0xaeb4bd, 'hard-45': 0x9aa1ab, 'hard-55': 0x8f96a1, 'steel-alloy': 0xa9afb7, plastic: 0xe6e6e2 };
export async function mountStep(el, part, opts = {}) {
  T = await three();
  const { pos, idx } = await loadMesh(part);
  const [X, Y, H] = part.size;

  let shaded = true, mesh = null;
  const st = await createStage(el, {
    clipping: true, shadingButton: true,
    fit: () => new T.Box3().setFromObject(mesh),
    onShading: () => { shaded = !shaded; mats.forEach((m) => { m.wireframe = !shaded; }); st.bar.setShading(shaded); st.invalidate(); },
    onTheme: () => applyColors(),
  });
  const { scene, camera, controls, renderer } = st;

  const clip = new T.Plane(new T.Vector3(0, 0, -1), 1e6);
  const base = { side: T.DoubleSide, clippingPlanes: [clip], polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 };
  // part: machined metal; selected faces: feed blue; hovered: amber (both glow a little)
  const mats = [st.materials.metal(METAL[opts.mat] || 0xc9d0d8, base), st.materials.satin(0x0071e3, { ...base, emissive: 0x0071e3, emissiveIntensity: 0.35 }), st.materials.satin(0xff9f0a, { ...base, emissive: 0xff9f0a, emissiveIntensity: 0.3 })];

  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.BufferAttribute(pos, 3));
  geo.setIndex(new T.BufferAttribute(idx, 1));
  geo.computeVertexNormals();
  const R = part.ranges; // [start, count] per face, in triangles
  // faces with the same look are drawn together: a few draw calls instead of one per face
  const faceMat = new Uint8Array(R.length);
  const regroup = () => {
    geo.clearGroups();
    let start = 0, cur = faceMat[0];
    for (let i = 1; i <= R.length; i++) {
      if (i === R.length || faceMat[i] !== cur || R[i][0] !== R[i - 1][0] + R[i - 1][1]) {
        const s0 = R[start][0], e = R[i - 1][0] + R[i - 1][1];
        geo.addGroup(s0 * 3, (e - s0) * 3, cur);
        if (i < R.length) { start = i; cur = faceMat[i]; }
      }
    }
  };
  regroup();
  mesh = new T.Mesh(geo, mats);
  scene.add(mesh);
  const edgeMat = new T.LineBasicMaterial({ transparent: true, opacity: 0.32, clippingPlanes: [clip] });
  const edges = new T.LineSegments(new T.EdgesGeometry(geo, 28), edgeMat);
  scene.add(edges);
  scene.add(st.contactShadow(new T.Box3().setFromObject(mesh), { opacity: 0.28, spread: 1.4 }));

  // stock: the part's box plus 1 mm on the top and 2 mm round the sides; work zero at the centre of the top face
  const sg = new T.BoxGeometry(X + 4, Y + 4, H + 1); sg.translate(0, 0, -H / 2 + 0.5);
  const stockMat = new T.LineBasicMaterial({ transparent: true, opacity: 0.8 });
  const stock = new T.Group();
  stock.add(new T.LineSegments(new T.EdgesGeometry(sg), stockMat), new T.Mesh(sg, st.materials.glass(0xff9f0a, { opacity: 0.06 })));
  stock.visible = false; scene.add(stock);
  // work zero triad
  const triad = new T.Group();
  const L0 = Math.max(X, Y) * 0.14;
  for (const [d, c] of [[[1, 0, 0], 0xff3b30], [[0, 1, 0], 0x34c759], [[0, 0, 1], 0x0a84ff]]) {
    const l = st.fatLines([0, 0, 0.2, d[0] * L0, d[1] * L0, d[2] * L0 + 0.2], { color: c, width: 2.5, depthTest: false });
    l.renderOrder = 5; triad.add(l);
  }
  const dot = new T.Mesh(new T.SphereGeometry(Math.max(X, Y) * 0.012, 16, 8), new T.MeshBasicMaterial({ color: 0xffffff, depthTest: false }));
  dot.renderOrder = 6; triad.add(dot);
  scene.add(triad);

  const applyColors = () => {
    const dark = isDarkTheme();
    mats[0].color.set(dark ? 0xaab4be : 0xc9d0d8);
    edgeMat.color.set(dark ? 0xeaf0f6 : 0x1d1d1f); edgeMat.opacity = dark ? 0.2 : 0.3;
    stockMat.color.set(css('--rapid', el));
    st.invalidate();
  };
  applyColors();

  // face index -> feature index
  const faceFeat = new Int32Array(R.length).fill(-1);
  part.features.forEach((f, k) => f.faces.forEach((i) => { faceFeat[i] = k; }));
  const triFace = (t) => { let lo = 0, hi = R.length - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (R[m][0] <= t) lo = m; else hi = m - 1; } return lo; };

  controls.target.set(0, 0, -H / 2);
  const rad = 0.5 * Math.hypot(X, Y, H);
  const dirs = { iso: [-0.55, -0.75, 0.62], top: [0, -0.0001, 1], front: [0, -1, 0.0001], right: [1, 0, 0.0001] };
  const place = (v) => {
    const vf = (camera.fov * Math.PI) / 360, hf = Math.atan(Math.tan(vf) * camera.aspect);
    const d = (rad / Math.sin(Math.min(vf, hf))) * 0.92;
    const [a, b, c] = dirs[v], l = Math.hypot(a, b, c);
    controls.target.set(0, 0, -H / 2);
    camera.position.set((a / l) * d, (b / l) * d, -H / 2 + (c / l) * d);
    controls.update();
  };
  let curView = 'iso', moved = false;
  controls.addEventListener('start', () => { moved = true; });
  const ro = new ResizeObserver(() => { if (!moved) { place(curView); st.invalidate(); } });
  ro.observe(el);
  place(curView);

  let sel = new Set(), hov = -1;
  const paint = () => {
    for (let i = 0; i < R.length; i++) {
      const f = faceFeat[i];
      faceMat[i] = f >= 0 && sel.has(f) ? 1 : f >= 0 && f === hov ? 2 : 0;
    }
    regroup();
    st.invalidate();
  };

  // picking: a tap without a drag picks the feature under the pointer; hover is checked once per frame at most
  const ray = new T.Raycaster(), ndc = new T.Vector2();
  let down = null, pending = null, hoverRaf = 0;
  const pick = (e) => {
    const r = renderer.domElement.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hit = ray.intersectObject(mesh).find((h) => clip.distanceToPoint(h.point) >= 0);
    return hit ? faceFeat[triFace(hit.faceIndex)] : -1;
  };
  const onDown = (e) => { down = [e.clientX, e.clientY]; };
  const onUp = (e) => { if (down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 5) opts.onPick?.(pick(e)); down = null; };
  const onMove = (e) => {
    if (e.pointerType !== 'mouse' || e.buttons) return;
    pending = { clientX: e.clientX, clientY: e.clientY };
    clearTimeout(hoverRaf);
    hoverRaf = setTimeout(() => {
      hoverRaf = 0;
      const f = pick(pending);
      if (f !== hov) { hov = f; paint(); opts.onHover?.(f); renderer.domElement.style.cursor = f >= 0 ? 'pointer' : ''; }
    }, 40);
  };
  const onLeave = () => { if (hov !== -1) { hov = -1; paint(); opts.onHover?.(-1); } };
  renderer.domElement.addEventListener('pointerdown', onDown);
  renderer.domElement.addEventListener('pointerup', onUp);
  renderer.domElement.addEventListener('pointermove', onMove);
  renderer.domElement.addEventListener('pointerleave', onLeave);

  return {
    highlight(i) { sel = new Set([].concat(i).filter((x) => x >= 0)); paint(); },
    hover(i) { hov = i; paint(); },
    view(v) { curView = v; moved = false; controls.flyTo(() => place(v)); },
    section(d) { clip.constant = d == null ? 1e6 : -d; st.invalidate(); },
    stock(on) { stock.visible = on; st.invalidate(); },
    dispose() { clearTimeout(hoverRaf); ro.disconnect(); st.dispose(); },
  };
}
