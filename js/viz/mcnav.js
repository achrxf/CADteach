// Mastercam-style 3D navigation, shared by every 3D view in CADteach.
//
// Mouse (as in Mastercam):  hold the wheel and drag = rotate · Shift + wheel-drag = pan ·
//   spin the wheel = zoom at the cursor. Also, for trackpads: left-drag = rotate, right-drag
//   or Shift + left-drag = pan (a click without dragging still picks).
// Touch: one finger rotates, two fingers pan and pinch-zoom.
// Keyboard (pointer over the view, or the view focused):
//   arrows = pan · Alt + arrows = rotate · Page Up / Page Down = zoom in / out
//   Alt+1 Top · Alt+2 Front · Alt+5 Right · Alt+7 Isometric · Alt+F1 Fit · F2 unzoom 50% ·
//   Alt+F2 unzoom 80% · Alt+S shading on/off
//
// The controls keep no state of their own: they read camera.position and .target each time, so
// code that moves the camera itself keeps working (same API subset as three's OrbitControls:
// target, update(), dispose(), addEventListener('start' | 'change' | 'end')).
//
//   const nav = new McControls(T, camera, renderer.domElement, { fit: () => box3, onShading });
//   mcViewBar(T, containerEl, nav, { shading: true })   // Mastercam-like toolbar, gnomon, view name

const DIRS = { top: [0, -0.0001, 1], front: [0, -1, 0.0001], right: [1, 0, 0.0001], iso: [1, -1, 1] };
const NAMES = { top: 'Top', front: 'Front', right: 'Right', iso: 'Isometric' };

export class McControls {
  constructor(T, camera, dom, opts = {}) {
    this.T = T; this.camera = camera; this.dom = dom; this.opts = opts;
    this.target = new T.Vector3();
    this.enabled = true; this.enableDamping = false; this.view = 'iso';
    this._ls = {};
    camera.up.set(0, 0, 1);
    const on = (el, ev, fn, o) => { el.addEventListener(ev, fn, o); (this._off ||= []).push(() => el.removeEventListener(ev, fn, o)); };
    let drag = null; const touches = new Map(); let pinch = null;
    const scroll = !!opts.touchScroll;
    dom.style.touchAction = scroll ? 'pan-y' : 'none';
    on(dom, 'contextmenu', (e) => e.preventDefault());
    on(dom, 'pointerdown', (e) => {
      if (!this.enabled) return;
      if (e.pointerType === 'touch') { touches.set(e.pointerId, [e.clientX, e.clientY]); if (touches.size === 2) pinch = this._pinchState(touches); if (scroll && touches.size < 2) return; }
      const pan = e.button === 2 || (e.shiftKey && (e.button === 1 || e.button === 0));
      if (e.button === 1) e.preventDefault(); // no auto-scroll on wheel press
      drag = { x: e.clientX, y: e.clientY, mode: pan ? 'pan' : 'rotate', moved: false, id: e.pointerId };
      dom.setPointerCapture?.(e.pointerId);
    });
    on(dom, 'pointermove', (e) => {
      if (e.pointerType === 'touch' && touches.has(e.pointerId)) {
        touches.set(e.pointerId, [e.clientX, e.clientY]);
        if (touches.size >= 2 && pinch) {
          const now = this._pinchState(touches); this._zoomAt(pinch.d / now.d, now.cx, now.cy);
          if (scroll) { this.rotate(-(now.cx - pinch.cx) * 0.008, -(now.cy - pinch.cy) * 0.008); this.view = ''; } else this._panPx(now.cx - pinch.cx, now.cy - pinch.cy);
          pinch = now; drag = null; this._emit('change'); return;
        }
      }
      if (!drag || drag.id !== e.pointerId) return;
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (!drag.moved && Math.hypot(dx, dy) < 4) return;
      if (!drag.moved) { drag.moved = true; this._emit('start'); }
      drag.x = e.clientX; drag.y = e.clientY;
            // mouse, as in Mastercam: the model follows the mouse left/right; up/down tilts it the Mastercam way
      const mouse = e.pointerType === 'mouse';
      if (drag.mode === 'pan') this._panPx(dx, dy); else this.rotate(-dx * 0.008, (mouse ? dy : -dy) * 0.008);
      this.view = ''; this._emit('change');
    });
    const up = (e) => {
      touches.delete(e.pointerId); if (touches.size < 2) pinch = null;
      if (drag && drag.id === e.pointerId) { if (drag.moved) this._emit('end'); drag = null; }
    };
    on(dom, 'pointerup', up); on(dom, 'pointercancel', up);
    on(dom, 'wheel', (e) => {
      if (!this.enabled) return;
      e.preventDefault();
      this._zoomAt(Math.exp(e.deltaY * 0.0012), e.clientX, e.clientY);
      this._emit('change');
    }, { passive: false });
    // keyboard: active while the pointer is over the view or it has focus
    let hover = false;
    if (!dom.hasAttribute('tabindex')) dom.tabIndex = 0;
    on(dom, 'pointerenter', () => { hover = true; });
    on(dom, 'pointerleave', () => { hover = false; });
    on(window, 'keydown', (e) => {
      if (!this.enabled || !(hover || document.activeElement === dom)) return;
      if (/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName)) return;
      const r = this.camera.position.distanceTo(this.target);
      const k = e.key;
      let done = true;
      if (e.altKey && k === '1') this.setView('top');
      else if (e.altKey && k === '2') this.setView('front');
      else if (e.altKey && k === '5') this.setView('right');
      else if (e.altKey && k === '7') this.setView('iso');
      else if (e.altKey && k === 'F1') this.fit();
      else if (e.altKey && k === 'F2') this.zoom(1.25);
      else if (k === 'F2') this.zoom(2);
      else if (e.altKey && (k === 's' || k === 'S')) this.opts.onShading?.();
      else if (k === 'PageUp') this.zoom(0.8);
      else if (k === 'PageDown') this.zoom(1.25);
      else if (k.startsWith('Arrow')) {
        const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[k];
        if (e.altKey) { this.rotate(-d[0] * Math.PI / 12, -d[1] * Math.PI / 12); this.view = ''; } else this._panWorld(-d[0] * r * 0.06, d[1] * r * 0.06);
      } else done = false;
      if (done) { e.preventDefault(); this._emit('change'); }
    });
    this.update();
  }

  addEventListener(t, fn) { (this._ls[t] ||= []).push(fn); }
  removeEventListener(t, fn) { this._ls[t] = (this._ls[t] || []).filter((f) => f !== fn); }
  _emit(t) { (this._ls[t] || []).forEach((f) => f({ type: t })); }
  update() { this.camera.lookAt(this.target); return false; }
  dispose() { (this._off || []).forEach((f) => f()); this._off = []; }

  // turntable about Z (like a part on the table), then tilt about the screen's horizontal axis
  rotate(dTheta, dPhi) {
    const T = this.T, off = this.camera.position.clone().sub(this.target);
    off.applyAxisAngle(new T.Vector3(0, 0, 1), dTheta);
    const right = new T.Vector3().crossVectors(off, new T.Vector3(0, 0, 1)).normalize();
    if (right.lengthSq() > 1e-9) {
      const tilted = off.clone().applyAxisAngle(right, dPhi);
      const phi = Math.acos(Math.max(-1, Math.min(1, tilted.z / tilted.length())));
      if (phi > 0.01 && phi < Math.PI - 0.01) off.copy(tilted);
    }
    this.camera.position.copy(this.target).add(off); this.update();
  }
  zoom(f) { const off = this.camera.position.clone().sub(this.target).multiplyScalar(f); this.camera.position.copy(this.target).add(off); this.update(); this._emit('change'); }
  _zoomAt(f, cx, cy) {
    // keep the point under the cursor where it is (zoom about the cursor, as in Mastercam)
    const p = this._screenToPlane(cx, cy);
    const off = this.camera.position.clone().sub(this.target).multiplyScalar(f);
    if (p) this.target.add(p.sub(this.target).multiplyScalar(1 - f));
    this.camera.position.copy(this.target).add(off); this.update();
  }
  _screenToPlane(cx, cy) {
    const T = this.T, r = this.dom.getBoundingClientRect();
    const ndc = new T.Vector2(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
    const ray = new T.Raycaster(); ray.setFromCamera(ndc, this.camera);
    const n = this.camera.getWorldDirection(new T.Vector3());
    const plane = new T.Plane().setFromNormalAndCoplanarPoint(n, this.target);
    return ray.ray.intersectPlane(plane, new T.Vector3());
  }
  _panPx(dx, dy) {
    const r = this.dom.getBoundingClientRect(), dist = this.camera.position.distanceTo(this.target);
    const h = 2 * dist * Math.tan((this.camera.fov * Math.PI) / 360);
    this._panWorld((-dx * h) / r.height, (dy * h) / r.height);
  }
  _panWorld(x, y) {
    const T = this.T, q = this.camera.quaternion;
    const right = new T.Vector3(1, 0, 0).applyQuaternion(q), upv = new T.Vector3(0, 1, 0).applyQuaternion(q);
    const d = right.multiplyScalar(x).add(upv.multiplyScalar(y));
    this.camera.position.add(d); this.target.add(d); this.update();
  }
  _pinchState(m) { const [a, b] = [...m.values()]; return { d: Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, cx: (a[0] + b[0]) / 2, cy: (a[1] + b[1]) / 2 }; }

  _box() { const b = this.opts.fit?.(); return b && !b.isEmpty() ? b : null; }
  setView(name) {
    const T = this.T, b = this._box();
    const c = b ? b.getCenter(new T.Vector3()) : this.target.clone();
    const dist = Math.max(1, this.camera.position.distanceTo(this.target));
    const d = new T.Vector3(...DIRS[name]).normalize();
    this.target.copy(c); this.camera.position.copy(c).add(d.multiplyScalar(dist)); this.update();
    this.view = name; this.fit(true); this._emit('change');
  }
  fit(keepDir = false) {
    const T = this.T, b = this._box(); if (!b) return;
    const c = b.getCenter(new T.Vector3()), rad = b.getSize(new T.Vector3()).length() / 2;
    const vf = (this.camera.fov * Math.PI) / 360, hf = Math.atan(Math.tan(vf) * this.camera.aspect);
    const dist = (rad / Math.sin(Math.min(vf, hf))) * 1.02;
    const dir = this.camera.position.clone().sub(this.target);
    if (dir.lengthSq() < 1e-9) dir.set(...DIRS.iso);
    dir.normalize();
    this.target.copy(c); this.camera.position.copy(c).add(dir.multiplyScalar(dist)); this.update();
    if (!keepDir) this._emit('change');
  }
}

// ---------------------------------------------------------------- toolbar, gnomon, view name
const ICON = {
  fit: '<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/><rect x="8" y="8" width="8" height="8" rx="1"/>',
  unzoom: '<circle cx="11" cy="11" r="6"/><path d="M8 11h6M20 20l-4.5-4.5"/>',
  top: '<path d="M4 8l8-4 8 4-8 4z" fill="currentColor" fill-opacity=".35"/><path d="M4 8v8l8 4 8-4V8"/>',
  front: '<path d="M4 8l8-4 8 4v8l-8 4-8-4z"/><path d="M4 16l8 4V12L4 8z" fill="currentColor" fill-opacity=".35"/>',
  right: '<path d="M4 8l8-4 8 4v8l-8 4-8-4z"/><path d="M20 8v8l-8 4V12z" fill="currentColor" fill-opacity=".35"/>',
  iso: '<path d="M4 8l8-4 8 4v8l-8 4-8-4z"/><path d="M4 8l8 4 8-4M12 12v8"/>',
  shade: '<path d="M4 8l8-4 8 4v8l-8 4-8-4z" fill="currentColor" fill-opacity=".45"/><path d="M4 8l8 4 8-4M12 12v8"/>',
  help: '<circle cx="12" cy="12" r="8"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .8-1 1.5v.5M12 17h.01"/>',
};
const svgI = (k) => `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${ICON[k]}</svg>`;

let cssDone = false;
function css() {
  if (cssDone || typeof document === 'undefined') return; cssDone = true;
  const s = document.createElement('style');
  s.textContent = `
.mcv-bar{position:absolute;right:8px;top:50%;transform:translateY(-50%);display:flex;flex-direction:column;gap:2px;padding:4px;z-index:4;border-radius:12px;
  background:color-mix(in srgb,var(--surface,#fff) 94%,transparent);
  border:1px solid var(--hair,rgba(0,0,0,.08));box-shadow:0 6px 20px -8px rgba(0,0,0,.25)}
.mcv-bar button{width:30px;height:30px;display:grid;place-items:center;border:0;border-radius:8px;background:transparent;color:var(--ink-2,#424245);cursor:pointer;padding:0;transition:background-color .15s,color .15s,transform .3s cubic-bezier(.2,.9,.25,1)}
.mcv-bar button:hover{background:color-mix(in srgb,var(--feed,#0071e3) 12%,transparent);color:var(--feed,#0071e3)}
.mcv-bar button:active{transform:scale(.92);transition-duration:.06s}
.mcv-bar button[aria-pressed=true]{background:color-mix(in srgb,var(--feed,#0071e3) 16%,transparent);color:var(--feed,#0071e3)}
.mcv-bar hr{border:0;border-top:1px solid var(--line,#d2d2d7);margin:2px 4px}
.mcv-gn{position:absolute;left:10px;bottom:10px;pointer-events:none;z-index:3;display:flex;align-items:flex-end;gap:6px}
.mcv-gn svg{overflow:visible}
.mcv-gn b{font:600 11px/1 "Barlow",system-ui,sans-serif;color:var(--ink-2,#424245);background:color-mix(in srgb,var(--surface,#fff) 92%,transparent);border:1px solid var(--hair,rgba(0,0,0,.08));border-radius:999px;padding:4px 8px;letter-spacing:.01em}
.mcv-gn b:empty{display:none}
.mcv-help{position:absolute;right:50px;top:50%;transform:translateY(-50%);background:var(--surface,#fff);border:1px solid var(--hair,rgba(0,0,0,.08));border-radius:12px;padding:10px 12px;font:12px/1.55 "Barlow",system-ui,sans-serif;color:var(--ink,#1d1d1f);z-index:5;width:260px;box-shadow:0 18px 40px -16px rgba(0,0,0,.35);animation:mcv-in .35s cubic-bezier(.2,.9,.25,1)}
@keyframes mcv-in{from{opacity:0;transform:translateY(-50%) scale(.96)}}
.mcv-help b{display:block;margin-bottom:3px}
.mcv-help kbd{font:11px ui-monospace,monospace;background:var(--sunken,#f2f2f5);border:1px solid var(--line,#d2d2d7);border-radius:4px;padding:0 4px}
@media (max-width:600px){.mcv-bar{top:auto;bottom:8px;transform:none;flex-direction:row;padding:3px}.mcv-bar button{width:28px;height:28px}.mcv-bar button svg{width:16px;height:16px}.mcv-bar hr{border-top:0;border-left:1px solid var(--line,#d2d2d7);margin:4px 2px}.mcv-gn{bottom:46px}.mcv-help{right:8px;bottom:46px;top:auto;transform:none;width:min(250px,calc(100% - 16px));animation:none}}
@media (prefers-reduced-transparency:reduce){.mcv-bar,.mcv-gn b,.mcv-help{-webkit-backdrop-filter:none;backdrop-filter:none;background:var(--surface,#fff)}}`;
  document.head.append(s);
}

export function mcViewBar(T, host, nav, opts = {}) {
  css();
  if (getComputedStyle(host).position === 'static') host.style.position = 'relative';
  const bar = document.createElement('div'); bar.className = 'mcv-bar'; bar.setAttribute('role', 'toolbar'); bar.setAttribute('aria-label', '3D view');
  const btn = (k, title, fn) => { const b = document.createElement('button'); b.type = 'button'; b.title = title; b.setAttribute('aria-label', title); b.innerHTML = svgI(k); b.addEventListener('click', (e) => { e.stopPropagation(); fn(b); }); bar.append(b); return b; };
  btn('fit', 'Fit (Alt+F1)', () => nav.fit());
  btn('unzoom', 'Unzoom 80% (Alt+F2)', () => nav.zoom(1.25));
  bar.append(document.createElement('hr'));
  const vb = {};
  vb.top = btn('top', 'Top view (Alt+1)', () => nav.setView('top'));
  vb.front = btn('front', 'Front view (Alt+2)', () => nav.setView('front'));
  vb.right = btn('right', 'Right view (Alt+5)', () => nav.setView('right'));
  vb.iso = btn('iso', 'Isometric view (Alt+7)', () => nav.setView('iso'));
  let shadeBtn = null;
  if (opts.shading) { bar.append(document.createElement('hr')); shadeBtn = btn('shade', 'Shading on/off (Alt+S)', () => nav.opts.onShading?.()); shadeBtn.setAttribute('aria-pressed', 'true'); }
  bar.append(document.createElement('hr'));
  let help = null;
  btn('help', 'Mouse and keys', () => {
    if (help) { help.remove(); help = null; return; }
    help = document.createElement('div'); help.className = 'mcv-help';
    help.innerHTML = `<b>Move like in Mastercam</b>Hold the <kbd>wheel</kbd> and drag: rotate<br><kbd>Shift</kbd> + wheel-drag: pan<br>Spin the <kbd>wheel</kbd>: zoom at the cursor<br>Trackpad: drag to rotate, right-drag to pan<br><kbd>Alt+1</kbd> Top · <kbd>Alt+2</kbd> Front · <kbd>Alt+5</kbd> Right · <kbd>Alt+7</kbd> Iso<br><kbd>Alt+F1</kbd> Fit · <kbd>F2</kbd> / <kbd>Alt+F2</kbd> Unzoom<br>Arrows: pan · <kbd>Alt</kbd>+arrows: rotate<br><kbd>PgUp</kbd>/<kbd>PgDn</kbd>: zoom${opts.shading ? ' · <kbd>Alt+S</kbd>: shading' : ''}`;
    host.append(help);
  });
  host.append(bar);

  const gn = document.createElement('div'); gn.className = 'mcv-gn';
  const AX = [[1, 0, 0, '#ff3b30', 'X'], [0, 1, 0, '#34c759', 'Y'], [0, 0, 1, '#0a84ff', 'Z']];
  gn.innerHTML = `<svg width="52" height="52" viewBox="-26 -26 52 52">${AX.map(([, , , c, l]) => `<line x1="0" y1="0" stroke="${c}" stroke-width="2.2" stroke-linecap="round"/><text font-size="9" font-weight="700" fill="${c}" text-anchor="middle" font-family="ui-monospace,monospace">${l}</text>`).join('')}</svg><b></b>`;
  host.append(gn);
  const gname = gn.querySelector('b'), lines = gn.querySelectorAll('line'), texts = gn.querySelectorAll('text');
  const q = new T.Quaternion(), v = new T.Vector3();
  let gRaf = 0, lastName = null;
  // the gnomon follows the camera at most once per frame, by moving its existing lines (no re-parsing)
  const paintGnomon = () => {
    gRaf = 0;
    q.copy(nav.camera.quaternion).invert();
    AX.forEach(([x, y, z], i) => {
      v.set(x, y, z).applyQuaternion(q);
      const ex = v.x * 18, ey = -v.y * 18;
      lines[i].setAttribute('x2', ex.toFixed(1)); lines[i].setAttribute('y2', ey.toFixed(1));
      texts[i].setAttribute('x', (ex * 1.28).toFixed(1)); texts[i].setAttribute('y', (ey * 1.28 + 3.5).toFixed(1));
    });
    const nm = NAMES[nav.view] || '';
    if (nm !== lastName) { lastName = nm; gname.textContent = nm; Object.entries(vb).forEach(([k, b]) => b.setAttribute('aria-pressed', String(nav.view === k))); }
  };
  const drawGnomon = () => { if (!gRaf) gRaf = requestAnimationFrame(paintGnomon); };
  nav.addEventListener('change', drawGnomon);
  drawGnomon();
  return {
    refresh: drawGnomon,
    setShading(on) { shadeBtn?.setAttribute('aria-pressed', String(on)); },
    dispose() { cancelAnimationFrame(gRaf); bar.remove(); gn.remove(); help?.remove(); },
  };
}
