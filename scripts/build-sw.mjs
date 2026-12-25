// Writes the file list (path → [hash, size, core]) and the version into sw.js.
// Run after any change to the site's files:  node scripts/build-sw.mjs
import { readdirSync, statSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { createHash } from 'node:crypto';

const root = new URL('..', import.meta.url).pathname;
const include = ['index.html', 'manifest.webmanifest', 'css', 'js', 'fonts', 'icons', 'vendor', 'img', 'parts'];
const files = [];
const walk = (p) => (statSync(p).isDirectory() ? readdirSync(p).forEach((f) => walk(join(p, f))) : files.push(p));
include.forEach((p) => walk(join(root, p)));
// core = what the app needs to run: fetched on install, only when it changed. The rest is kept when used.
const isCore = (p) => p === 'index.html' || /^(css|fonts|vendor)\//.test(p) || (/^js\//.test(p) && !/^js\/data\/tops\//.test(p)) || p === 'manifest.webmanifest' || p === 'icons/favicon.svg';
const map = {}, all = createHash('sha1');
let core = 0, total = 0;
for (const f of files.sort()) {
  if (/\.(step|zip|txt)$/.test(f)) continue;
  const buf = readFileSync(f), p = relative(root, f).split('\\').join('/'), h = createHash('sha1').update(buf).digest('hex').slice(0, 8);
  map[p] = isCore(p) ? [h, buf.length, 1] : [h, buf.length];
  all.update(p + h); total += buf.length; if (isCore(p)) core += buf.length;
}
const version = all.digest('hex').slice(0, 10);
const list = '{\n' + Object.entries(map).map(([p, v]) => ` ${JSON.stringify(p)}:${JSON.stringify(v)}`).join(',\n') + '\n}';
const sw = readFileSync(join(root, 'sw.js'), 'utf8')
  .replace(/const VERSION = '[^']*';/, () => `const VERSION = '${version}';`)
  .replace(/const FILES = \{[\s\S]*?\n?\};/, () => `const FILES = ${list};`);
writeFileSync(join(root, 'sw.js'), sw);
console.log(`sw.js: ${Object.keys(map).length} files (${(total / 1e6).toFixed(0)} MB), core ${(core / 1e6).toFixed(1)} MB, version ${version}`);
