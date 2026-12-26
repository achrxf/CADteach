// The table-table 5 axis demo: a cradle that tilts, a platter that turns, a part and a tool. Turn the two axes and
// see what tool centre point control does: with it the tip stays on its spot of the part, without it the part leaves.
import { createStage, cssVar, isDarkTheme, endMill } from './stage3d.js';
import { colletChuck } from './verify.js';

const D = Math.PI / 180;
export const PART = { w: 70, d: 46, h: 34, x: 14, y: 0, z: -26 }; // mm, from the point where the two axes cross; z = platter top

export async function mountTable(el, { tilt = 'x' } = {}) {
  let T; const st = await createStage(el, { fit: () => new T.Box3(new T.Vector3(-110, -80, -70), new T.Vector3(110, 80, 90)), exposure: 1 });
  T = st.T;
  const { scene, camera, controls } = st;
  const cast = st.materials.satin(0x6b7480, { roughness: 0.6 }), dark = st.materials.metal(0x4a5059, { roughness: 0.45 }), steel = st.materials.metal(0xb9c0c8), alu = st.materials.metal(0xe3e8ed, { roughness: 0.3 });
  const bx = (w, d, h, x, y, z, m, g) => { const b = new T.Mesh(new T.BoxGeometry(w, d, h), m); b.position.set(x, y, z); g.add(b); return b; };
  const cyl = (r, h, m, g, r2 = r) => { const c = new T.Mesh(new T.CylinderGeometry(r2, r, h, 72), m); c.rotation.x = Math.PI / 2; g.add(c); return c; };
  // everything is built for a tilt round X; a tilt round Y (Haas UMC) is the same machine turned a quarter
  const mach = new T.Group(); scene.add(mach);
  [-96, 96].forEach((x) => { bx(20, 60, 70, x, 0, -45, cast, mach); const c = new T.Mesh(new T.CylinderGeometry(24, 24, 22, 56), cast); c.rotation.z = Math.PI / 2; c.position.set(x, 0, -4); mach.add(c); });
  bx(212, 84, 10, 0, 0, -84, cast, mach);
  const cradle = new T.Group(); mach.add(cradle);
  [-78, 78].forEach((x) => { bx(12, 44, 58, x, 0, -24, dark, cradle); const c = new T.Mesh(new T.CylinderGeometry(15, 15, 14, 48), steel); c.rotation.z = Math.PI / 2; c.position.set(x * 1.07, 0, -4); cradle.add(c); });
  bx(168, 60, 14, 0, 0, -51, dark, cradle);
  const platter = new T.Group(); cradle.add(platter);
  const pl = cyl(56, 12, steel, platter); pl.position.z = PART.z - 6 - 6;
  const top = cyl(56, 1, dark, platter); top.position.z = PART.z - 6 - 0.4;
  for (let i = 0; i < 4; i++) { const s = bx(100, 4, 0.6, 0, 0, PART.z - 5.7, st.materials.satin(0x23272c), platter); s.rotation.z = (i * Math.PI) / 4; }
  // part, on a small riser, with a tilted face and a hole to touch
  const part = new T.Group(); platter.add(part);
  bx(PART.w + 16, PART.d - 14, 6, PART.x, PART.y, PART.z - 3, dark, part);
  const sh = new T.Shape(); sh.moveTo(-PART.w / 2, 0); sh.lineTo(PART.w / 2, 0); sh.lineTo(PART.w / 2, PART.h * 0.42); sh.lineTo(PART.w / 2 - 22, PART.h); sh.lineTo(-PART.w / 2, PART.h); sh.closePath();
  const g = new T.ExtrudeGeometry(sh, { depth: PART.d, bevelEnabled: false }); g.rotateX(Math.PI / 2); g.translate(PART.x, PART.y + PART.d / 2, PART.z);
  part.add(new T.Mesh(g, alu));
  // the spot the tool works on: on the slanted face
  const nx = PART.h * 0.58, nz = 22, nl = Math.hypot(nx, nz), spot = new T.Vector3(PART.x + PART.w / 2 - 11, 0, PART.z + PART.h * 0.71), n = new T.Vector3(nx / nl, 0, nz / nl);
  const dot = new T.Mesh(new T.SphereGeometry(1.9, 24, 16), new T.MeshBasicMaterial({ color: 0xff9500, depthTest: false, toneMapped: false })); dot.position.copy(spot); dot.renderOrder = 9; part.add(dot);
  const tool = endMill(T, { R: 4, L: 46, flute: 20, kind: 'ball' }); tool.add(colletChuck(T, { bore: 4, at: 46, scale: 0.9 })); mach.add(tool);
  const lines = {}; const cl = new T.Mesh(new T.PlaneGeometry(190, 120), new T.MeshBasicMaterial({ color: 0xff9500, transparent: true, opacity: 0.13, side: T.DoubleSide, depthWrite: false })); mach.add(cl);
  mach.rotation.z = tilt === 'y' ? Math.PI / 2 : 0;
  controls.target.set(0, 0, -6); camera.position.set(210, -330, 210); controls.update();
  const colors = () => { cl.material.color.set(cssVar('--rapid', el)); st.invalidate(); }; colors(); window.addEventListener('cadteach:theme', colors);

  const m = new T.Matrix4(), v = new T.Vector3();
  let start = null;
  // state: a (tilt °), c (turn °), tcp (bool), plane (clearance height above the flat part, mm)
  const set = ({ a, c, tcp, plane }) => {
    cradle.rotation.x = a * D; platter.rotation.z = c * D; cradle.updateMatrix(); platter.updateMatrix();
    m.copy(cradle.matrix).multiply(platter.matrix);
    const at = v.copy(spot).applyMatrix4(m).clone(); start ||= at.clone();
    if (!start.flat) { const f = spot.clone(); start.flat = f; }
    tool.position.copy(tcp ? at : start.flat);
    const top0 = PART.z + PART.h; cl.position.z = top0 + plane;
    // the highest corner of the part and its riser once tilted
    let hi = -1e9; for (const x of [-PART.w / 2, PART.w / 2 - 22, PART.w / 2]) for (const y of [-PART.d / 2, PART.d / 2]) { const z = x === PART.w / 2 ? PART.h * 0.42 : PART.h; hi = Math.max(hi, v.set(PART.x + x, PART.y + y, PART.z + z).applyMatrix4(m).z); }
    const off = at.distanceTo(start.flat), nw = n.clone().transformDirection(m), lean = Math.acos(Math.min(1, nw.z)) / D;
    st.invalidate();
    return { off: tcp ? 0 : off, over: top0 + plane - hi, lean };
  };
  void lines; void isDarkTheme;
  return { set, turn(axis) { mach.rotation.z = axis === 'y' ? Math.PI / 2 : 0; st.invalidate(); }, dispose() { window.removeEventListener('cadteach:theme', colors); st.dispose(); } };
}
