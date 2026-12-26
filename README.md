# CADteach

Mastercam explained parameter by parameter — for programmers and machinists.

**Version 4 covers Mastercam 2025 and 2022: 2D Mill, 3D Mill and Multiaxis, 62 toolpaths.** Every toolpath has its Mastercam window with live fields, a 3D backplot, a click-along selection guide, practice parts and a quiz. Every field says what it does, when to change it and what goes wrong. See `CHANGELOG.md` for what each release added.

## What's in v1.4

- **Practice parts** (`#/practice`): the 12 standard toolpaths also have DXF/STEP single parts with a 3D setup preview and target cycle time (`parts/`, built by `node scripts/build-parts.mjs`)
- **Design (CAD)** (`#/cad`): every Mastercam 2025 ribbon tab, 107 functions, panel screenshots (`img/mc2025/cad/`) and 18 CAD visuals (`js/viz/specs-cad.js`)
- **Machine-screen look** with a live DRO, quizzes per toolpath (`#/quiz`), progress on tiles

## What was in v1.0

- **How to select:** a click-along drawing for every toolpath (chains, direction, islands, regions, holes, solid edges)
- **Practice parts:** 40 shop jobs (10 per level, Beginner to Expert) and a small part for every toolpath, each a STEP model with a top-view drawing, lettered features, a 3D viewer (section, edit model) and a suggested program
- **26 toolpaths:** Facing, Contour, Pocket, Slot Mill, Engrave, Blend Mill, FBM Mill, Dynamic Mill, Dynamic Contour, Area Mill, Peel Mill, Drill, Chamfer Drill, Advanced Drill, Process Hole, FBM Drill, Circle Mill, Helix Bore, Thread Mill, and the 3D shapes from the 2D tab: Model Chamfer, Swept 2D, Swept 3D, Revolved, Lofted, Ruled, Coons
- **33 interactive visuals**, shown next to each parameter, plus real Mastercam 2025 dialog screenshots (`img/mc2025/`). The first 19: compensation side and type, stock to leave, depth cuts, the five linking heights (animated), lead in/out, multi passes, tabs, stepover, engagement and chip thinning, roll around corners, facing overlaps, drill cycles, helix entry, thread milling direction, drill tip comp, chamfer tip offset, ramping, break through
- **3D previews** of each toolpath (three.js) — drag to rotate
- **Fix a problem:** 16 shop-floor symptoms traced to the parameters that cause them
- **Speeds & feeds** calculator with chip thinning, metric and inch
- **G-code explainer** for Fanuc/Haas style programs, with warnings for risky blocks
- **Search** everything with `/` or `Ctrl+K` — English or French names
- Dark mode, bookmarks and personal notes (export/import)
- **"Checked in my Mastercam"** marker per page, to track which pages you verified on a real 2025 install
- Works offline once loaded (installable as an app — PWA)

## Run it

No build step. Serve the folder with any static server:

```bash
python3 -m http.server 8000
# open http://localhost:8000
```

Opening `index.html` directly from disk won't work (browsers block ES modules on `file://`).

### GitHub Pages

Settings → Pages → Source: *Deploy from a branch* → `main` / root. The site is then at `https://achrxf.github.io/CADteach/`.

## Project layout

```
index.html              app shell, import map for three.js
css/app.css             design tokens + all styles
js/app.js               router, shell, theme, language
js/views/               one file per screen (home, op, fix, tools, misc, palette)
js/viz/param-viz.js     interactive SVG visuals (one spec per visual)
js/viz/preview3d.js     3D toolpath previews (three.js, loaded lazily)
js/data/common.js       parameter pages shared by many toolpaths (Linking, Depth Cuts…)
js/data/ops/*.js        one file per toolpath family
js/data/reference.js    troubleshooting, glossary, materials, G/M codes
js/data/index.js        versions, products, operation list, what's new, roadmap
scripts/check-data.mjs  content checks (ids, links, visuals)
scripts/build-sw.mjs    regenerates the offline file list in sw.js
vendor/                 three.js (r170)
fonts/                  Inter, JetBrains Mono, Selawik (OFL)
```

## Adding content

Each parameter is a plain object:

```js
{
  id: 'stock-walls',
  name: 'Stock to leave on walls',      // as in Mastercam
  fr: 'Surépaisseur sur les parois',    // French UI name
  what: 'Material left on the walls…',
  when: 'Roughing operations leave stock…',
  values: { al: '0.2–0.5 mm', steel: '0.2–0.3 mm', ti: '0.15–0.3 mm' }, // or typical: '…'
  mistakes: ['Finishing op still has stock to leave from a copied roughing op…'],
  viz: 'stock',                          // optional, id from param-viz.js
  isNew: '2025',                         // optional, shows a "New in 2025" badge
}
```

After editing content:

```bash
node scripts/check-data.mjs   # must pass
node scripts/build-sw.mjs     # refresh offline cache list
```

### Versions

`js/data/index.js` lists the Mastercam versions. To add 2026, set its status to `content` and add differences on the parameters that changed (planned format: a `versions: { '2026': { …overrides } }` block on the param or page).

## Accuracy

The explanations are written from Mastercam knowledge and shop practice, not copied from the Mastercam help. Field names can differ slightly between versions. Each page has a **Mark as checked** button: verify the page against your 2025 install and mark it. Typical values are starting points for carbide in a rigid setup — the tool maker's data always wins.

Mastercam is a trademark of CNC Software, LLC. CADteach is an independent learning resource, not affiliated with or endorsed by CNC Software.
