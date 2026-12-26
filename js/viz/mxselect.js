// "How to select" for the Multiaxis toolpaths: a Mastercam-like panel on the left and the part in 3D on the right.
// You click faces and chains in the order the window wants; a wrong pick says why; after OK the toolpath runs.
import { createStage, reducedMotion } from './stage3d.js';
import { mxScene, solid, gridGeo, mountMx } from './mx3d.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const COL = { a: 0xf07b00, b: 0xc2185b }, CSS = { a: '#f07b00', b: '#c2185b' };

export function mountMxSelect(el, g, { opId }) {
  let k = 0, msg = '', done = false, st = null, film = null, gone = false, build = 0; const picked = new Map();
  el.classList.add('ss', 'mc');
  el.innerHTML = `<div class="mc-panel"><div class="mc-ptitle"><span>${esc(g.dialog)}</span></div><div class="mc-pbody"></div><div class="mc-say" aria-live="polite"></div><div class="mc-pbtns"></div><ol class="ss-steps"></ol></div>
    <div class="mc-gfx mx-gfx"><div class="mc-3d"></div><div class="mc-hint3d">Click a face or a chain to select it. Drag to turn the part.</div><div class="mc-status"><span>CPLANE: Top</span><span>TPLANE: Top</span><span class="mc-sel">SELECTED ENTITIES: 0</span></div></div>`;
  const $ = (s) => el.querySelector(s), box = $('.mc-3d'), hint = $('.mc-hint3d');
  let recolor = () => {};

  async function open() {
    const my = ++build, sc = mxScene(opId), [bx, by, bz] = sc.box;
    let T; const s = await createStage(box, { fit: () => new T.Box3(new T.Vector3(-bx / 2, -by / 2, 0), new T.Vector3(bx / 2, by / 2, bz)), exposure: 1 });
    if (gone || my !== build) { s.dispose(); return; }
    T = s.T; st = s;
    const { scene, camera, controls } = s, part = new T.Group(); scene.add(part);
    const mat = () => s.materials.metal(0xc5ccd4, { roughness: 0.38, side: T.DoubleSide }), of = {}, meshes = [], lines = [];
    const reg = (id, o) => o.traverse((m) => { if (m.isMesh) { m.material = mat(); m.userData.id = id; meshes.push(m); (of[id] ||= []).push(m); } });
    sc.faces.forEach((f, i) => { const o = new T.Mesh(gridGeo(T, f.at[f.at.length - 1], f.nu, f.nv)); part.add(o); reg(`f${i}`, o); });
    sc.solids.forEach((q, i) => { const o = solid(T, q, mat(), mat()); part.add(o); reg(`s${i}`, o); });
    // a grid with regions is coloured by vertex
    const zones = Object.entries(sc.regions || {}).map(([id, fn]) => {
      const m = of[id][0], f = sc.faces[+id.slice(1)], z = []; for (let j = 0; j <= f.nv; j++) for (let i = 0; i <= f.nu; i++) z.push(fn(i / f.nu, j / f.nv));
      m.geometry.setAttribute('color', new T.Float32BufferAttribute(new Float32Array(z.length * 3).fill(1), 3)); m.material.vertexColors = true; return { id, m, z };
    });
    const entOfMesh = {}; for (const [id, e] of Object.entries(g.ents)) for (const m of e.mesh || []) entOfMesh[m] = id;
    for (const [id, e] of Object.entries(g.ents)) if (e.chain) {
      const f = sc.chains[e.chain], seg = [], pts = []; for (let i = 0; i <= 90; i++) pts.push(f(i / 90)); for (let i = 1; i < pts.length; i++) seg.push(...pts[i - 1], ...pts[i]);
      const l = s.fatLines(seg, { width: 3, depthTest: false }); l.renderOrder = 5; part.add(l); lines.push({ id, l, pts: pts.map((p) => new T.Vector3(...p)) });
    }
    const shadow = s.contactShadow(new T.Box3().setFromObject(part), { spread: 1.35, from: part, opacity: 0.45 }); scene.add(shadow);
    const d = sc.dir || [0.56, -0.72, 0.6], n = Math.hypot(...d), r = Math.hypot(bx, by, bz) * 2.05; controls.target.set(0, 0, bz * 0.45); camera.position.set((d[0] / n) * r, (d[1] / n) * r, bz * 0.45 + (d[2] / n) * r); controls.update();

    let over = null;
    const want = () => (msg && g.steps[k]?.pick ? new Set(g.steps[k].pick.filter((i) => !picked.has(i))) : new Set());
    const tint = (id) => (picked.has(id) ? COL[picked.get(id)] : over === id ? 0x7db8ff : want().has(id) ? 0xffd9a8 : null);
    recolor = () => {
      for (const [mid, ms] of Object.entries(of)) { if (zones.some((z) => z.id === mid)) continue; const c = tint(entOfMesh[mid]); ms.forEach((m) => { m.material.color.set(c ?? 0xc5ccd4); m.material.metalness = c != null ? 0.15 : 0.62; }); }
      const c = new T.Color(), base = new T.Color(0xffffff);
      zones.forEach(({ m, z, id }) => { const cols = {}; for (const [eid, e] of Object.entries(g.ents)) if (e.region?.[0] === id) { const t = tint(eid); cols[e.region[1]] = t != null ? c.set(t).clone().multiplyScalar(1.25) : base; } const a = m.geometry.attributes.color; z.forEach((q, i) => { const w = cols[q] || base; a.setXYZ(i, w.r, w.g, w.b); }); a.needsUpdate = true; });
      lines.forEach(({ id, l }) => { const t = tint(id); l.material.color.set(t ?? 0x0a84ff); l.material.linewidth = t != null ? 5 : 3; });
      s.invalidate();
    };
    const ray = new T.Raycaster(), v = new T.Vector2(), cv = s.renderer.domElement;
    const hit = (e) => {
      const b = cv.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top, tol = e.pointerType === 'touch' ? 20 : 9;
      let best = null, bd = tol; const q = new T.Vector3(); // chains first: near the pointer on screen
      const [w, h] = [b.width, b.height];
      lines.forEach(({ id, pts }) => { let p0 = null; pts.forEach((p) => { q.copy(p).project(camera); const p1 = [(q.x * 0.5 + 0.5) * w, (0.5 - q.y * 0.5) * h]; if (p0) { const dx = p1[0] - p0[0], dy = p1[1] - p0[1], t = Math.max(0, Math.min(1, ((x - p0[0]) * dx + (y - p0[1]) * dy) / (dx * dx + dy * dy || 1))), dd = Math.hypot(x - p0[0] - t * dx, y - p0[1] - t * dy); if (dd < bd) { bd = dd; best = id; } } p0 = p1; }); });
      if (best) return best;
      v.set((x / b.width) * 2 - 1, 1 - (y / b.height) * 2); ray.setFromCamera(v, camera); const o = ray.intersectObjects(meshes, false)[0]; if (!o) return null;
      const z = zones.find((c) => c.id === o.object.userData.id); if (z) { const r2 = z.z[o.face.a]; return Object.entries(g.ents).find(([, e]) => e.region?.[0] === z.id && e.region[1] === r2)?.[0] || null; }
      return entOfMesh[o.object.userData.id] || null;
    };
    let down = null;
    cv.addEventListener('pointerdown', (e) => { down = [e.clientX, e.clientY]; });
    cv.addEventListener('pointerup', (e) => { if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6 || e.button) return; down = null; click(hit(e)); });
    cv.addEventListener('pointermove', (e) => { if (e.pointerType === 'touch' || e.buttons || done) return; const id = hit(e); if (id === over) return; over = id; cv.style.cursor = id ? 'pointer' : ''; hint.textContent = id ? `${g.ents[id].label}: click to select` : 'Click a face or a chain to select it. Drag to turn the part.'; recolor(); });
    recolor();
  }
  const close = () => { build++; st?.dispose(); st = null; film?.(); film = null; recolor = () => {}; box.innerHTML = ''; };

  function draw() {
    const cur = g.steps[k], rows = Object.entries(g.roles);
    $('.mc-pbody').innerHTML = `<div class="mc-regions">${rows.map(([r, t]) => { const n = [...picked.entries()].filter(([, q]) => q === r).length; return `<div class="mc-reg ${!done && cur?.pick && (cur.role || 'a') === r ? 'on' : ''}"><span class="mc-arrow" aria-hidden="true">➤</span><span>${esc(t)}</span><b>${n}</b></div>`; }).join('')}</div>
      <div class="mc-list"><div class="mc-lh">Selected</div>${[...picked.entries()].map(([id, r]) => `<div class="mc-li"><i style="background:${CSS[r]}"></i>${esc(g.ents[id].label)}</div>`).join('') || '<div class="mc-li mc-none">Nothing yet</div>'}</div>${done ? `<div class="mc-result"><b>Toolpath generated</b><span>${esc(g.finish)}</span></div>` : ''}`;
    const say = $('.mc-say'); say.textContent = msg || (done ? 'Press Play to see it again, or start over.' : cur.say); say.className = 'mc-say' + (msg ? ' bad' : done ? ' ok' : '');
    $('.mc-pbtns').innerHTML = done ? '<button type="button" class="mc-btn" data-ss="reset">Start over</button>'
      : `${cur.btn && cur.btn !== 'OK' ? `<button type="button" class="mc-btn ok" data-ss="${esc(cur.btn)}">${esc(cur.btn)}</button>` : ''}<button type="button" class="mc-btn ok" data-ss="OK">✓ OK</button><button type="button" class="mc-btn x" data-ss="reset" title="Cancel and start over" aria-label="Cancel and start over">✗</button>`;
    $('.ss-steps').innerHTML = g.steps.map((s, i) => `<li class="${i < k || done ? 'done' : i === k ? 'cur' : ''}">${esc(s.short)}</li>`).join('');
    $('.mc-sel').textContent = `SELECTED ENTITIES: ${picked.size}`; recolor();
  }
  async function next() {
    k++; msg = '';
    if (k < g.steps.length) { draw(); return; }
    done = true; hint.hidden = true; draw(); close(); const my = ++build;
    const f = await mountMx(box, opId, { autoRotate: !reducedMotion() }); if (gone || my !== build) f(); else film = f;
  }
  function click(id) {
    const cur = g.steps[k]; if (done || !cur) return;
    if (!cur.pick) { msg = `All picked: press ${cur.btn}.`; draw(); return; }
    if (!id) { msg = `Nothing there. ${cur.say}`; draw(); return; }
    if (picked.has(id)) { msg = `Already selected. ${cur.say}`; draw(); return; }
    if (!cur.pick.includes(id)) { msg = cur.wrong?.[id] || `${g.ents[id].why || 'Not this one.'} ${cur.short}.`; draw(); return; }
    picked.set(id, cur.role || 'a'); msg = ''; if (cur.pick.every((i) => picked.has(i))) next(); else draw();
  }
  const onBtn = (e) => {
    const b = e.target.closest('[data-ss]'); if (!b) return; const a = b.dataset.ss, cur = g.steps[k];
    if (a === 'reset') { close(); k = 0; msg = ''; done = false; picked.clear(); hint.hidden = false; draw(); open(); return; }
    if (done) return;
    if (cur.btn === a) { next(); return; }
    msg = `Not yet: ${cur.short}.`; draw();
  };
  el.addEventListener('click', onBtn); draw(); open().catch(() => { box.innerHTML = '<p class="mc-no3d">3D needs WebGL.</p>'; });
  el.mxPick = click; // for the checks
  return () => { gone = true; close(); el.removeEventListener('click', onBtn); el.innerHTML = ''; el.classList.remove('mc'); };
}
