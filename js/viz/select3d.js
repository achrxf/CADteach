// 3D view for "How to select": the part, the chains you picked, and the toolpath drawing itself in
// with the tool on it. Shares its timeline with the 2D drawing (setProgress 0..1).
//   const v = await mount3d(el, { solid, moves, tool, chains }); v.setProgress(t); v.setChains(list); v.dispose();

import { McControls, mcViewBar } from './mcnav.js';
let T = null;
const FEED = 0x1f5fd6, RAPID = 0xe0a800;

function shapeFrom(pts, T) {
  const s = new T.Shape(); pts.forEach(([x, y], i) => (i ? s.lineTo(x, -y) : s.moveTo(x, -y))); s.closePath(); return s;
}

function buildSolid(solid, T) {
  const g = new T.Group();
  const mat = new T.MeshStandardMaterial({ color: 0xc3c8ce, metalness: 0.25, roughness: 0.55, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
  const edgeMat = new T.LineBasicMaterial({ color: 0x20262d });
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
  const g = new T.Group(), mat = new T.MeshStandardMaterial({ color: 0xe6e9ec, metalness: 0.7, roughness: 0.3, transparent: true, opacity: 0.9 });
  const r = tool.r, H = Math.max(40, r * 6);
  const cyl = (rad, h, z0) => { const c = new T.CylinderGeometry(rad, rad, h, 32); c.rotateX(Math.PI / 2); c.translate(0, 0, z0 + h / 2); return new T.Mesh(c, mat); };
  if (tool.type === 'ball') { const s = new T.SphereGeometry(r, 24, 12); s.translate(0, 0, r); g.add(new T.Mesh(s, mat), cyl(r, H - r, r)); }
  else if (tool.type === 'chamfer') { const c = new T.ConeGeometry(r, r, 32); c.rotateX(-Math.PI / 2); c.translate(0, 0, r / 2); g.add(new T.Mesh(c, mat), cyl(r, H - r, r)); }
  else if (tool.type === 'drill') { const c = new T.ConeGeometry(r, r * 0.6, 32); c.rotateX(-Math.PI / 2); c.translate(0, 0, r * 0.3); g.add(new T.Mesh(c, mat), cyl(r, H, r * 0.6)); }
  else g.add(cyl(r, tool.type === 'face' ? 14 : H, 0));
  if (tool.type === 'face') g.add(cyl(r * 0.4, 50, 14));
  return g;
}

export async function mount3d(el, data) {
  if (!T) T = await import('three');
  const renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  el.append(renderer.domElement);
  renderer.domElement.style.cssText = 'display:block;width:100%;height:100%;touch-action:none;user-select:none';
  const scene = new T.Scene();
  scene.add(new T.HemisphereLight(0xffffff, 0x6b7785, 1.6));
  const sun = new T.DirectionalLight(0xffffff, 1.4); sun.position.set(-200, -300, 500); scene.add(sun);
  const solid = buildSolid(data.solid, T); scene.add(solid);

  const box = new T.Box3().setFromObject(solid);
  const c = box.getCenter(new T.Vector3()), size = box.getSize(new T.Vector3()).length();
  const camera = new T.PerspectiveCamera(32, 1, 1, 20000); camera.up.set(0, 0, 1);
  let shaded = true;
  const controls = new McControls(T, camera, renderer.domElement, {
    fit: () => new T.Box3().setFromObject(solid),
    onShading: () => { shaded = !shaded; solid.traverse((o) => { if (o.isMesh) o.material.wireframe = !shaded; }); bar.setShading(shaded); },
  });
  const bar = mcViewBar(T, el, controls, { shading: true });
  const dir = new T.Vector3(...(data.view === 'oblique' ? [0.35, -1, 0.75] : [-0.55, -0.95, 0.9])).normalize();
  camera.position.copy(c).add(dir.multiplyScalar(size * 1.35)); controls.target.copy(c); controls.update();

  // Pickable geometry: every entity of the drawing at its real 3D position. Hover lights it up,
  // a click picks it (onPick), picked chains are drawn thick in their role colour with the start
  // point and the direction arrow, as in the 2D drawing.
  const ents = data.ents3 || {}, objs = {};
  const entGroup = new T.Group(), deco = new T.Group(); scene.add(entGroup, deco);
  for (const [id, pts] of Object.entries(ents)) {
    const v = pts.map((p) => new T.Vector3(...p)); if (data.closed?.[id]) v.push(v[0].clone());
    const line = new T.Line(new T.BufferGeometry().setFromPoints(v), new T.LineBasicMaterial({ color: 0x19222c, transparent: true, depthTest: false }));
    line.renderOrder = 3; line.userData.id = id; entGroup.add(line);
    objs[id] = { line, v };
  }
  const tubeR = size * 0.004;
  let state = { picked: new Map(), hint: new Set(), done: false, hover: null };
  const Y = new T.Vector3(0, 1, 0);
  const basic = (col, op = 1) => new T.MeshBasicMaterial({ color: col, transparent: true, opacity: op, depthTest: false });
  function redraw() {
    deco.traverse((o) => { o.geometry?.dispose(); o.material?.dispose?.(); }); deco.clear();
    for (const [id, o] of Object.entries(objs)) {
      const p = state.picked.get(id);
      const col = state.done ? 0x5b6570 : p ? data.roleCols[p.role] : state.hint.has(id) ? 0x1e9e5a : id === state.hover ? 0xf2a300 : 0x19222c;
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
    const h = ray.intersectObjects(entGroup.children, false).find((x) => x.distance <= lim);
    if (!h) return null;
    const id = h.object.userData.id, n = ents[id].length;
    return { id, idx: Math.min(n - 1, h.index ?? 0) };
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
  el2.addEventListener('pointermove', (e) => {
    if (e.buttons || state.done) return;
    const h = pickAt(e), id = h ? h.id : null;
    el2.style.cursor = id ? 'pointer' : '';
    if (id !== state.hover) { state.hover = id; redraw(); data.onHover?.(id); }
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
  const pathGeo = new T.BufferGeometry();
  pathGeo.setAttribute('position', new T.Float32BufferAttribute(segs, 3));
  pathGeo.setAttribute('color', new T.Float32BufferAttribute(cols, 3));
  const path = new T.LineSegments(pathGeo, new T.LineBasicMaterial({ vertexColors: true, depthTest: false, transparent: true, opacity: 0.95 }));
  path.renderOrder = 2; // toolpaths show through the part, as in a backplot
  scene.add(path);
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
    }
  };
  setProgress(data.moves && data.moves.length ? 0 : 0);
  pathGeo.setDrawRange(0, data.moves && data.moves.length ? 0 : 0);

  const sizeIt = () => { const w = el.clientWidth || 400, h = el.clientHeight || 260; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); };
  const ro = new ResizeObserver(sizeIt); ro.observe(el); sizeIt();
  if (data.view !== 'oblique') controls.setView('iso'); else controls.fit();
  let raf = 0, alive = true;
  const loop = () => { if (!alive) return; controls.update(); renderer.render(scene, camera); raf = requestAnimationFrame(loop); };
  loop();
  return {
    setProgress,
    setState(st) { state = { ...state, ...st }; redraw(); },
    view(v) { controls.setView(v); },
    dispose() { alive = false; cancelAnimationFrame(raf); ro.disconnect(); controls.dispose(); bar.dispose(); scene.traverse((o) => { o.geometry?.dispose(); [].concat(o.material || []).forEach((m) => m.dispose()); }); renderer.dispose(); renderer.domElement.remove(); },
  };
}
