// 3D view for "How to select": the part, the chains you picked, and the toolpath drawing itself in
// with the tool on it. Shares its timeline with the 2D drawing (setProgress 0..1).
//   const v = await mount3d(el, { solid, moves, tool, chains }); v.setProgress(t); v.setChains(list); v.dispose();

import { createStage, cssVar, isDarkTheme, three, endMill } from './stage3d.js';
let T = null;
const FEED = 0x0071e3, RAPID = 0xe08a00;

function shapeFrom(pts, T) {
  const s = new T.Shape(); pts.forEach(([x, y], i) => (i ? s.lineTo(x, -y) : s.moveTo(x, -y))); s.closePath(); return s;
}

function buildSolid(solid, T) {
  const g = new T.Group();
  const mat = new T.MeshStandardMaterial({ color: 0xc9d0d8, metalness: 0.55, roughness: 0.36, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
  const edgeMat = new T.LineBasicMaterial({ color: 0x20262d, transparent: true, opacity: 0.45 });
  g.userData.mat = mat; g.userData.edgeMat = edgeMat;
  const add = (geo) => { g.add(new T.Mesh(geo, mat)); g.add(new T.LineSegments(new T.EdgesGeometry(geo, 30), edgeMat)); };
  if (solid.kind === 'layers') {
    for (const L of solid.layers) {
      const sh = shapeFrom(L.outer, T);
      L.holes.forEach((h) => { const p = new T.Path(); h.forEach(([x, y], i) => (i ? p.lineTo(x, -y) : p.moveTo(x, -y))); p.closePath(); sh.holes.push(p); });
      const geo = new T.ExtrudeGeometry(sh, { depth: L.z1 - L.z0, bevelEnabled: false, curveSegments: 4 });
      geo.translate(0, 0, L.z0);
      add(geo);
    }
  } else {
    const R = solid.rows, n = R.length, m = R[0].length, pos = [], idx = [];
    R.forEach((row) => row.forEach((p) => pos.push(...p)));
    for (let i = 0; i < n - 1; i++) for (let j = 0; j < m - 1; j++) { const a = i * m + j, b = a + 1, c = a + m, d = c + 1; idx.push(a, c, b, b, c, d); }
    const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals();
    g.add(new T.Mesh(geo, mat));
    if (solid.cap) {
      const cap = new T.ShapeGeometry(shapeFrom(solid.cap.map(([x, y]) => [x, -y]), T)); cap.translate(0, 0, solid.cap[0][2]);
      g.add(new T.Mesh(cap, mat));
    }
  }
  return g;
}

function toolMesh(tool, T) {
  const r = tool.r, H = Math.max(40, r * 6);
  const kind = tool.type === 'ball' ? 'ball' : tool.type === 'chamfer' ? 'chamfer' : tool.type === 'drill' ? 'drill' : 'flat';
  const g = endMill(T, { R: r, L: tool.type === 'face' ? 18 : H, flute: tool.type === 'face' ? 8 : Math.min(H * 0.5, r * 4.5), kind, z: tool.type === 'drill' ? 2 : 3 });
  g.traverse((o) => { if (o.isMesh) { o.material.transparent = true; o.material.opacity = 0.92; } });
  return g;
}

export async function mount3d(el, data) {
  T = await three();
  let shaded = true, solid = null;
  const st = await createStage(el, {
    touchScroll: false, shadingButton: true,
    fit: () => new T.Box3().setFromObject(solid),
    onShading: () => { shaded = !shaded; solid.traverse((o) => { if (o.isMesh) o.material.wireframe = !shaded; }); st.bar.setShading(shaded); st.invalidate(); },
    onTheme: () => { themeCols(); redraw(); },
  });
  const { scene, camera, controls, renderer } = st;
  const bar = st.bar;
  solid = buildSolid(data.solid, T); scene.add(solid);

  const box = new T.Box3().setFromObject(solid);
  scene.add(st.contactShadow(box, { opacity: 0.26, spread: 1.4 }));
  let INK = 0x19222c;
  const themeCols = () => {
    const dark = false; // this window copies Mastercam's light graphics window in both themes
    INK = 0x19222c;
    solid.userData.mat.color.set(dark ? 0xaab4be : 0xc9d0d8);
    solid.userData.edgeMat.color.set(dark ? 0xffffff : 0x20262d); solid.userData.edgeMat.opacity = dark ? 0.25 : 0.45;
  };
  themeCols();
  const c = box.getCenter(new T.Vector3()), size = box.getSize(new T.Vector3()).length();
  const dir = new T.Vector3(...(data.view === 'oblique' ? [0.35, -1, 0.75] : [-0.55, -0.95, 0.9])).normalize();
  camera.position.copy(c).add(dir.multiplyScalar(size * 1.35)); controls.target.copy(c); controls.update();

  // Pickable geometry: every entity of the drawing at its real 3D position. Hover lights it up,
  // a click picks it (onPick), picked chains are drawn thick in their role colour with the start
  // point and the direction arrow, as in the 2D drawing.
  const ents = data.ents3 || {}, objs = {};
  const entGroup = new T.Group(), deco = new T.Group(); scene.add(entGroup, deco);
  for (const [id, pts] of Object.entries(ents)) {
    const v = pts.map((p) => new T.Vector3(...p)); if (data.closed?.[id]) v.push(v[0].clone());
    const line = new T.Line(new T.BufferGeometry().setFromPoints(v), new T.LineBasicMaterial({ color: INK, transparent: true, depthTest: false }));
    line.renderOrder = 3; line.userData.id = id; entGroup.add(line);
    objs[id] = { line, v };
  }
  // faces (3D High Speed scenes): picked by clicking inside them; lit on hover, tinted in the role colour when picked
  const faceObjs = {};
  for (const [id, f] of Object.entries(data.faces3 || {})) {
    const flat = (pts) => pts.map(([x, y]) => new T.Vector2(x, y));
    const outer = flat(f.outer), holes = f.holes.map(flat);
    if (T.ShapeUtils.isClockWise(outer)) outer.reverse();
    holes.forEach((h) => { if (!T.ShapeUtils.isClockWise(h)) h.reverse(); });
    const tris = T.ShapeUtils.triangulateShape(outer, holes);
    const all = [...f.outer, ...f.holes.flat()].map((p) => (f.curved ? [p[0], p[1], 0] : p));
    let pos = [];
    if (f.curved) {
      // a curved face (the dome): reuse the part's own surface under its outline for the pick mesh
      const n = 28, c = f.outer.reduce((a, p) => [a[0] + p[0] / f.outer.length, a[1] + p[1] / f.outer.length], [0, 0]);
      const R = Math.max(...f.outer.map((p) => Math.hypot(p[0] - c[0], p[1] - c[1])));
      const zAt = f.z || (() => 0);
      for (let i = 0; i < n; i++) for (let k = 0; k < 48; k++) {
        const q = (ri, ak) => { const r = (ri / n) * R, a = (ak / 48) * Math.PI * 2, x = c[0] + r * Math.cos(a), y = c[1] + r * Math.sin(a); return [x, y, zAt(x, -y) + 0.25]; };
        pos.push(...q(i, k), ...q(i + 1, k), ...q(i + 1, k + 1), ...q(i, k), ...q(i + 1, k + 1), ...q(i, k + 1));
      }
    } else for (const [a, b, c] of tris) for (const v of [a, b, c]) pos.push(all[v][0], all[v][1], all[v][2] + 0.15);
    const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); geo.computeVertexNormals();
    const mat = new T.MeshBasicMaterial({ color: 0xf2a300, transparent: true, opacity: 0, side: T.DoubleSide, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    const mesh = new T.Mesh(geo, mat); mesh.userData.id = id; mesh.renderOrder = 1; entGroup.add(mesh);
    faceObjs[id] = mesh;
  }
  const tubeR = size * 0.004;
  let state = { picked: new Map(), hint: new Set(), done: false, hover: null };
  const Y = new T.Vector3(0, 1, 0);
  const basic = (col, op = 1) => new T.MeshBasicMaterial({ color: col, transparent: true, opacity: op, depthTest: false });
  function redraw() {
    deco.traverse((o) => { o.geometry?.dispose(); o.material?.dispose?.(); }); deco.clear();
    for (const [id, m] of Object.entries(faceObjs)) {
      const p = state.picked.get(id);
      const col = p ? data.roleCols[p.role] : state.hint.has(id) ? 0x1e9e5a : 0xf2a300;
      m.material.color.set(col);
      m.material.opacity = state.done ? 0 : p ? 0.5 : state.hint.has(id) ? 0.35 : id === state.hover ? 0.3 : 0;
    }
    for (const [id, o] of Object.entries(objs)) {
      const p = state.picked.get(id);
      const col = state.done ? 0x8e98a3 : p ? data.roleCols[p.role] : state.hint.has(id) ? 0x1e9e5a : id === state.hover ? 0xf2a300 : INK;
      o.line.material.color.set(col); o.line.material.opacity = state.done ? 0.45 : 1;
      if (state.done || !(p || id === state.hover || state.hint.has(id))) continue;
      const path = new T.CurvePath();
      for (let i = 1; i < o.v.length; i++) if (o.v[i].distanceTo(o.v[i - 1]) > 1e-6) path.add(new T.LineCurve3(o.v[i - 1], o.v[i]));
      if (!path.curves.length) continue;
      const tube = new T.Mesh(new T.TubeGeometry(path, Math.min(400, o.v.length * 3), p ? tubeR : tubeR * 0.75, 6, false), basic(col, p ? 1 : 0.8));
      tube.renderOrder = 4; deco.add(tube);
      if (p && !data.noArrow?.[id]) {
        let pts = ents[id].map((q) => new T.Vector3(...q));
        if (data.closed?.[id]) pts = [...pts.slice(p.start), ...pts.slice(0, p.start + 1)];
        if (p.rev) pts.reverse();
        const a = pts[0], d = pts[Math.min(3, pts.length - 1)].clone().sub(a).normalize(), h = tubeR * 16;
        const dot = new T.Mesh(new T.SphereGeometry(tubeR * 3.4, 16, 8), basic(0x1e9e5a)); dot.position.copy(a); dot.renderOrder = 5; deco.add(dot);
        const cone = new T.Mesh(new T.ConeGeometry(tubeR * 4.2, h, 16), basic(data.roleCols[p.role]));
        cone.quaternion.setFromUnitVectors(Y, d); cone.position.copy(a).addScaledVector(d, h * 1.1); cone.renderOrder = 5; deco.add(cone);
      }
    }
    st.invalidate();
  }
  redraw();

  // picking: lines are picked if they are not hidden behind the part
  const ray = new T.Raycaster(); ray.params.Line.threshold = size * 0.011;
  const ndc = new T.Vector2();
  const pickAt = (e) => {
    const r = renderer.domElement.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const wall = ray.intersectObject(solid, true).find((h) => h.object.isMesh);
    const lim = wall ? wall.distance + size * 0.03 : Infinity;
    const hits = ray.intersectObjects(entGroup.children, false).filter((x) => x.distance <= lim);
    // a chain lying on a face wins over the face under it
    const h = hits.find((x) => !x.object.isMesh) || hits[0];
    if (!h) return null;
    const id = h.object.userData.id;
    if (h.object.isMesh) return { id, idx: 0, face: true };
    return { id, idx: Math.min(ents[id].length - 1, h.index ?? 0) };
  };
  // where a 3D point is on screen (used by the tests)
  el.__proj = (x, y, z) => { const v = new T.Vector3(x, y, z).project(camera), r = renderer.domElement.getBoundingClientRect(); return [r.left + ((v.x + 1) / 2) * r.width, r.top + ((1 - v.y) / 2) * r.height]; };
  let down = null;
  const el2 = renderer.domElement;
  el2.addEventListener('pointerdown', (e) => { down = [e.clientX, e.clientY]; });
  el2.addEventListener('pointerup', (e) => {
    if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 5 || state.done) { down = null; return; }
    down = null; data.onPick?.(pickAt(e));
  });
  let hovRaf = 0, hovEv = null;
  el2.addEventListener('pointermove', (e) => {
    if (e.buttons || state.done) return;
    hovEv = { clientX: e.clientX, clientY: e.clientY };
    if (hovRaf) return;
    hovRaf = requestAnimationFrame(() => {
      hovRaf = 0;
      const h = pickAt(hovEv), id = h ? h.id : null;
      el2.style.cursor = id ? 'pointer' : '';
      if (id !== state.hover) { state.hover = id; redraw(); data.onHover?.(id); }
    });
  });

  // toolpath: one line-segment list, coloured per move, revealed with drawRange
  const segs = [], cols = [], cum = [0];
  const cf = new T.Color(FEED), cr = new T.Color(RAPID);
  for (const m of data.moves || []) {
    for (let i = 1; i < m.p3.length; i++) {
      const a = m.p3[i - 1], b = m.p3[i];
      segs.push(...a, ...b);
      const col = m.rapid ? cr : cf; cols.push(col.r, col.g, col.b, col.r, col.g, col.b);
      cum.push(cum.at(-1) + Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / (m.rapid ? 4 : 1));
    }
  }
  const path = st.fatLines(segs, { width: 2.4, depthTest: false, opacity: 0.98 });
  if (cols.length) { path.geometry.setColors(cols); path.material.vertexColors = true; path.material.color.set(0xffffff); path.material.needsUpdate = true; }
  path.renderOrder = 2; // toolpaths show through the part, as in a backplot
  scene.add(path);
  const pathGeo = { setDrawRange: (_a, n) => { path.geometry.instanceCount = Math.floor(n / 2); } };
  const tool = data.tool ? toolMesh(data.tool, T) : null;
  if (tool) { tool.visible = false; scene.add(tool); }
  const total = cum.at(-1) || 1;

  const setProgress = (t) => {
    const L = t * total; let i = 0;
    while (i < cum.length - 1 && cum[i + 1] <= L) i++;
    pathGeo.setDrawRange(0, Math.min(segs.length / 3, i * 2 + 2));
    if (tool) {
      tool.visible = t > 0 && segs.length > 0;
      const k = Math.min(i, cum.length - 2), u = Math.min(1, (L - cum[k]) / ((cum[k + 1] - cum[k]) || 1));
      const a = segs.slice(k * 6, k * 6 + 3), b = segs.slice(k * 6 + 3, k * 6 + 6);
      if (a.length === 3) tool.position.set(a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u);
      tool.rotation.z = -t * 120;
    }
    st.invalidate();
  };
  setProgress(data.moves && data.moves.length ? 0 : 0);
  pathGeo.setDrawRange(0, data.moves && data.moves.length ? 0 : 0);

  if (data.view !== 'oblique') controls.setViewNow('iso'); else controls.fitNow();
  return {
    setProgress,
    setState(st) { state = { ...state, ...st }; redraw(); },
    view(v) { controls.setView(v); },
    dispose() { cancelAnimationFrame(hovRaf); deco.clear(); st.dispose(); },
  };
}
