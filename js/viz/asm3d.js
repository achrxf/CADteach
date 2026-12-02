// "Where it goes": the practice part in its assembly. The part (viewer/models/partN.json) is drawn in the
// feed blue, the mating parts in steel and the fasteners darker (viewer/models/partN_asm.json, binary
// STL in base64, all in the part's frame: centre of the part, Z0 on its top).
//
//   const v = await mountAsm(el, n, { onReady(bodies) {} });
//   v.explode(0..1) · v.show(index, on) · v.dispose()

import { McControls, mcViewBar } from './mcnav.js';
let T = null;
const css = (n, el) => getComputedStyle(el).getPropertyValue(n).trim() || '#888';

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
  if (!T) T = await import('three');
  const [main, asm] = await Promise.all([
    fetch(`viewer/models/part${n}.json`).then((r) => r.json()),
    fetch(`viewer/models/part${n}_asm.json`).then((r) => r.json()),
  ]);
  const renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  el.append(renderer.domElement);
  renderer.domElement.style.cssText = 'display:block;width:100%;height:100%;touch-action:pan-y;user-select:none';
  const scene = new T.Scene();
  scene.add(new T.HemisphereLight(0xe4edf5, 0x26313b, 1.6));
  const sun = new T.DirectionalLight(0xffffff, 1.4); sun.position.set(-200, -300, 500); scene.add(sun);
  const fill = new T.DirectionalLight(0xffffff, 0.5); fill.position.set(300, 200, 100); scene.add(fill);

  const mk = (color, extra = {}) => new T.MeshStandardMaterial({ color, metalness: 0.35, roughness: 0.5, side: T.DoubleSide, ...extra });
  const partMat = mk(css('--feed', el), { emissive: css('--feed', el), emissiveIntensity: 0.18 });
  const mateMat = mk(0xb9c4cd, { transparent: true, opacity: 0.55, depthWrite: false });
  const fastMat = mk(0x4a5560);
  const part = new T.Mesh(stlGeometry(main.b64), partMat);
  scene.add(part);
  const pb = new T.Box3().setFromObject(part), pc = pb.getCenter(new T.Vector3());
  const bodies = asm.bodies.map((b) => {
    const m = new T.Mesh(stlGeometry(b.b64), b.kind === 'fastener' ? fastMat : mateMat.clone());
    m.renderOrder = b.kind === 'fastener' ? 0 : 1;
    const c = new T.Box3().setFromObject(m).getCenter(new T.Vector3());
    // explode straight out along Z from the part (things under it go down, things on top go up)
    const dz = c.z - pc.z;
    m.userData.dir = new T.Vector3(0, 0, Math.sign(dz || 1) * (b.kind === 'fastener' ? 1.2 : 1));
    scene.add(m);
    return { ...b, mesh: m };
  });
  const edges = new T.LineSegments(new T.EdgesGeometry(part.geometry, 30), new T.LineBasicMaterial({ color: 0x0b1319, transparent: true, opacity: 0.45 }));
  scene.add(edges);

  const camera = new T.PerspectiveCamera(32, 1, 1, 50000);
  camera.up.set(0, 0, 1);
  const all = () => new T.Box3().setFromObject(scene);
  const controls = new McControls(T, camera, renderer.domElement, { touchScroll: true, fit: all, onShading: () => {} });
  const bar = mcViewBar(T, el, controls, { shading: false });
  const size = () => {
    const w = el.clientWidth || 400, h = el.clientHeight || 300;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
    if (!moved) controls.setView('iso');
  };
  let moved = false;
  controls.addEventListener('start', () => { moved = true; });
  const ro = new ResizeObserver(size); ro.observe(el);
  controls.target.copy(all().getCenter(new T.Vector3()));
  camera.position.copy(controls.target).add(new T.Vector3(1, -1.3, 1).multiplyScalar(400));
  size(); controls.fit();

  let raf = 0, alive = true, ex = 0, exGoal = 0;
  const span = Math.max(pb.max.z - pb.min.z, 30) * 2.2;
  const loop = () => {
    if (!alive) return;
    if (Math.abs(ex - exGoal) > 0.002) {
      ex += (exGoal - ex) * 0.15;
      bodies.forEach((b) => b.mesh.position.copy(b.mesh.userData.dir).multiplyScalar(ex * span));
    }
    controls.update(); renderer.render(scene, camera); raf = requestAnimationFrame(loop);
  };
  loop();
  opts.onReady?.(bodies.map(({ name, kind }) => ({ name, kind })));
  return {
    explode(k) { exGoal = k; },
    show(i, on) { if (bodies[i]) bodies[i].mesh.visible = on; },
    dispose() {
      alive = false; cancelAnimationFrame(raf); ro.disconnect(); controls.dispose(); bar.dispose();
      [part, edges, ...bodies.map((b) => b.mesh)].forEach((m) => { m.geometry.dispose(); });
      [partMat, mateMat, fastMat].forEach((m) => m.dispose());
      renderer.dispose(); renderer.domElement.remove();
    },
  };
}
