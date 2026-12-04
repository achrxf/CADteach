// "Where it goes": the practice part in its assembly. The part (viewer/models/partN.json) is drawn in the
// feed blue, the mating parts in steel and the fasteners darker (viewer/models/partN_asm.json, binary
// STL in base64, all in the part's frame: centre of the part, Z0 on its top).
//
//   const v = await mountAsm(el, n, { onReady(bodies) {} });
//   v.explode(0..1) · v.show(index, on) · v.dispose()

import { createStage, cssVar, isDarkTheme, three } from './stage3d.js';
let T = null;

function stlGeometry(b64) {
  const bin = atob(b64), u8 = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
  const dv = new DataView(u8.buffer), n = dv.getUint32(80, true);
  const pos = new Float32Array(n * 9);
  for (let t = 0; t < n; t++) {
    const o = 84 + t * 50 + 12;
    for (let k = 0; k < 9; k++) pos[t * 9 + k] = dv.getFloat32(o + k * 4, true);
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

export async function mountAsm(el, n, opts = {}) {
  T = await three();
  const [main, asm] = await Promise.all([
    fetch(`viewer/models/part${n}.json`).then((r) => r.json()),
    fetch(`viewer/models/part${n}_asm.json`).then((r) => r.json()),
  ]);
  let all = null;
  const st = await createStage(el, { fit: () => all(), onTheme: () => applyColors() });
  const { scene, camera, controls } = st;
  // the practice part in feed blue, mating parts in frosted steel, fasteners in dark black-oxide
  const partMat = st.materials.satin(0x0071e3, { emissive: 0x0071e3, emissiveIntensity: 0.12, roughness: 0.4, metalness: 0.35, side: T.DoubleSide });
  const mateMat = st.materials.metal(0xc3cbd3, { transparent: true, opacity: 0.5, depthWrite: false, side: T.DoubleSide });
  const fastMat = st.materials.metal(0x2c2f36, { roughness: 0.45 });
  const part = new T.Mesh(stlGeometry(main.b64), partMat);
  scene.add(part);
  const pb = new T.Box3().setFromObject(part), pc = pb.getCenter(new T.Vector3());
  const bodies = asm.bodies.map((b) => {
    const m = new T.Mesh(stlGeometry(b.b64), b.kind === 'fastener' ? fastMat : mateMat);
    m.renderOrder = b.kind === 'fastener' ? 0 : 1;
    const c = new T.Box3().setFromObject(m).getCenter(new T.Vector3());
    const dz = c.z - pc.z;
    m.userData.dir = new T.Vector3(0, 0, Math.sign(dz || 1) * (b.kind === 'fastener' ? 1.2 : 1));
    scene.add(m);
    return { ...b, mesh: m };
  });
  const edgeMat = new T.LineBasicMaterial({ transparent: true, opacity: 0.4 });
  scene.add(new T.LineSegments(new T.EdgesGeometry(part.geometry, 30), edgeMat));
  const box0 = new T.Box3(); [part, ...bodies.map((b) => b.mesh)].forEach((m) => box0.expandByObject(m));
  scene.add(st.contactShadow(box0, { opacity: 0.25, spread: 1.3 }));
  all = () => { const b = new T.Box3(); [part, ...bodies.map((x) => x.mesh)].forEach((m) => { if (m.visible) b.expandByObject(m); }); return b; };

  const applyColors = () => {
    const dark = isDarkTheme(), feed = cssVar('--feed', el);
    partMat.color.set(feed); partMat.emissive.set(feed);
    mateMat.color.set(dark ? 0x8e98a3 : 0xc3cbd3); mateMat.opacity = dark ? 0.42 : 0.5;
    edgeMat.color.set(dark ? 0xffffff : 0x0b1319); edgeMat.opacity = dark ? 0.25 : 0.4;
    st.invalidate();
  };
  applyColors();

  let moved = false;
  controls.addEventListener('start', () => { moved = true; });
  const ro = new ResizeObserver(() => { if (!moved) controls.setViewNow('iso'); });
  controls.target.copy(all().getCenter(new T.Vector3()));
  camera.position.copy(controls.target).add(new T.Vector3(1, -1.3, 1).multiplyScalar(400));
  controls.update();
  ro.observe(el);

  // explode: a spring towards the goal, drawn only while it moves
  let ex = 0, exV = 0, exGoal = 0, running = false;
  const span = Math.max(pb.max.z - pb.min.z, 30) * 2.2;
  const step = (now, dt) => {
    const w = (2 * Math.PI) / 0.5; // response 0.5 s, critically damped
    const a = w * w * (exGoal - ex) - 2 * w * exV;
    exV += a * dt; ex += exV * dt;
    bodies.forEach((b) => b.mesh.position.copy(b.mesh.userData.dir).multiplyScalar(ex * span));
    const settled = Math.abs(exGoal - ex) < 0.001 && Math.abs(exV) < 0.001;
    if (settled) { ex = exGoal; exV = 0; running = false; }
    return !settled;
  };
  opts.onReady?.(bodies.map(({ name, kind }) => ({ name, kind })));
  return {
    explode(k) { exGoal = k; if (!running) { running = true; st.animate(step); } },
    show(i, on) { if (bodies[i]) { bodies[i].mesh.visible = on; st.invalidate(); } },
    dispose() { ro.disconnect(); st.dispose(); },
  };
}
