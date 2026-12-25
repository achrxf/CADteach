// Drops CSS rules whose classes no longer appear anywhere in the code.  node scripts/prune-css.mjs [--write]
import { readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs';
const root = new URL('..', import.meta.url).pathname;
const walk = (d) => readdirSync(d).flatMap((f) => { const p = d + '/' + f; return statSync(p).isDirectory() ? walk(p) : p; });
const code = [root + 'index.html', ...walk(root + 'js').filter((f) => /\.js$/.test(f) && !/data\/(live\/gen|step-parts|practice3d-gen)/.test(f))].map((f) => readFileSync(f, 'utf8')).join('\n');
const words = new Set(code.match(/[A-Za-z_][\w-]*/g));
// class names glued together at run time: `vc-${type}` leaves the stem in the code
const stems = [...new Set([...code.matchAll(/([A-Za-z][\w-]*-)\$\{/g)].map((m) => m[1]))];
const used = (c) => words.has(c) || stems.some((s) => c.startsWith(s));
const alive = (sel) => (sel.replace(/:not\([^)]*\)/g, '').match(/\.(-?[_a-zA-Z][\w-]*)/g) || []).every((c) => used(c.slice(1)));
const split = (s) => { const out = []; let d = 0, k = 0; for (let i = 0; i < s.length; i++) { if (s[i] === '(') d++; if (s[i] === ')') d--; if (s[i] === ',' && !d) { out.push(s.slice(k, i)); k = i + 1; } } out.push(s.slice(k)); return out; };
function prune(css) {
  let out = '', i = 0, dropped = 0;
  while (i < css.length) {
    const c = css.slice(i).match(/^(\s|\/\*[\s\S]*?\*\/)+/); if (c) { out += c[0]; i += c[0].length; continue; }
    const b = css.indexOf('{', i); if (b < 0) { out += css.slice(i); break; }
    const semi = css.indexOf(';', i); if (css[i] === '@' && semi > 0 && semi < b) { out += css.slice(i, semi + 1); i = semi + 1; continue; }
    let d = 1, e = b + 1; while (d && e < css.length) { if (css[e] === '{') d++; if (css[e] === '}') d--; e++; }
    const head = css.slice(i, b), body = css.slice(b + 1, e - 1);
    if (/^@(media|supports|container)/.test(head)) { const [r, n] = prune(body); dropped += n; if (r.replace(/\/\*[\s\S]*?\*\//g, '').trim()) out += head + '{' + r + '}'; }
    else if (head[0] === '@') out += css.slice(i, e);
    else { const keep = split(head).filter(alive); if (keep.length) { out += keep.length === split(head).length ? css.slice(i, e) : keep.map((x) => x.trim()).join(', ') + ' {' + body + '}'; if (keep.length !== split(head).length) dropped++; } else dropped++; }
    i = e;
  }
  return [out, dropped];
}
for (const f of ['app.css', 'premium.css', 'site.css']) {
  const p = root + 'css/' + f, css = readFileSync(p, 'utf8'), [out, n] = prune(css), t = out.replace(/\n{3,}/g, '\n\n');
  console.log(f, n, 'rules', (css.length / 1024).toFixed(0), '→', (t.length / 1024).toFixed(0), 'KB');
  if (process.argv[2] === '--write') writeFileSync(p, t);
}
