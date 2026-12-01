// 3D view for "How to select": the part, the chains you picked, and the toolpath drawing itself in
// with the tool on it. Shares its timeline with the 2D drawing (setProgress 0..1).
//   const v = await mount3d(el, { solid, moves, tool, chains }); v.setProgress(t); v.setChains(list); v.dispose();

let T = null, Orbit = null;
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
  if (!T) { T = await import('three'); ({ OrbitControls: Orbit } = await import('three/addons/OrbitControls.js')); }
  const renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  el.append(renderer.domElement);
  renderer.domElement.style.cssText = 'display:block;width:100%;height:100%;touch-action:none';
  const scene = new T.Scene();
  scene.add(new T.HemisphereLight(0xffffff, 0x6b7785, 1.6));
  const sun = new T.DirectionalLight(0xffffff, 1.4); sun.position.set(-200, -300, 500); scene.add(sun);
  const solid = buildSolid(data.solid, T); scene.add(solid);

  const box = new T.Box3().setFromObject(solid);
  const c = box.getCenter(new T.Vector3()), size = box.getSize(new T.Vector3()).length();
  const camera = new T.PerspectiveCamera(32, 1, 1, 20000); camera.up.set(0, 0, 1);
  const controls = new Orbit(camera, renderer.domElement); controls.enableDamping = true;
  const dir = new T.Vector3(...(data.view === 'oblique' ? [0.35, -1, 0.75] : [-0.55, -0.95, 0.9])).normalize();
  camera.position.copy(c).add(dir.multiplyScalar(size * 1.75)); controls.target.copy(c); controls.update();

  // chains picked so far
  const chainGroup = new T.Group(); scene.add(chainGroup);
  const setChains = (list) => {
    chainGroup.clear();
    for (const ch of list) {
      const geo = new T.BufferGeometry().setFromPoints(ch.p3.map((p) => new T.Vector3(...p)));
      chainGroup.add(new T.Line(geo, new T.LineBasicMaterial({ color: ch.color, depthTest: false, transparent: true })));
    }
  };
  setChains(data.chains || []);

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
  let raf = 0, alive = true;
  const loop = () => { if (!alive) return; controls.update(); renderer.render(scene, camera); raf = requestAnimationFrame(loop); };
  loop();
  return {
    setProgress, setChains,
    dispose() { alive = false; cancelAnimationFrame(raf); ro.disconnect(); controls.dispose(); scene.traverse((o) => { o.geometry?.dispose(); [].concat(o.material || []).forEach((m) => m.dispose()); }); renderer.dispose(); renderer.domElement.remove(); },
  };
}
