// stills of every toolpath backplot, transparent, for the library tiles
const { chromium } = require('playwright'); const fs = require('fs');
(async () => {
  const only = process.argv[2] ? process.argv[2].split(',') : null;
  fs.mkdirSync('/home/claude/cadteach/img/ops', { recursive: true });
  const { ops } = await import('/home/claude/cadteach/js/data/lite.js');
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
  const p = await (await b.newContext({ viewport: { width: 720, height: 480 }, deviceScaleFactor: 1, serviceWorkers: 'block' })).newPage();
  p.on('pageerror', (e) => console.log('ERR', e.message));
  await p.goto('http://localhost:8765/#/about', { waitUntil: 'load' });
  for (const o of ops) {
    const f = `/home/claude/cadteach/img/ops/${o.id}.webp`;
    if (only ? !only.includes(o.id) : false) continue;
    const t0 = Date.now();
    const url = await p.evaluate(async ([kind]) => {
      document.body.innerHTML = '<div id="s" style="width:720px;height:480px;position:relative"></div>';
      const mx = kind.startsWith('mx-'), m = await import(mx ? './js/viz/mx3d.js' : './js/viz/preview3d.js'); const el = document.getElementById('s');
      const orig = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (t, a) { return orig.call(this, t, t.startsWith('webgl') ? { ...a, preserveDrawingBuffer: true, alpha: true } : a); };
      const d = await (mx ? m.mountMx : m.mountPreview)(el, kind, { autoRotate: false, clean: true });
      HTMLCanvasElement.prototype.getContext = orig;
      d.still?.({ 'mx-port-expert': 0.42, 'mx-swarf': 0.8, 'mx-swarf-milling': 0.72, 'mx-auto32': 0.42, 'mx-curve': 0.7 }[kind] ?? 0.62);
      await new Promise((r) => setTimeout(r, 900));
      const cv = el.querySelector('canvas'); const u = cv.toDataURL('image/png'); d(); return u;
    }, [o.preview]);
    fs.writeFileSync('/tmp/o.png', Buffer.from(url.split(',')[1], 'base64'));
    require('child_process').execFileSync('python3', ['-c', `import cv2;im=cv2.imread('/tmp/o.png',-1);cv2.imwrite('${f}',cv2.resize(im,(720,480),interpolation=cv2.INTER_AREA),[cv2.IMWRITE_WEBP_QUALITY,82])`]);
    console.log(o.id, Date.now() - t0);
  }
  await b.close();
})();
