import contour from './ops/contour.js';
import pocket from './ops/pocket.js';
import { facing, slot } from './ops/facing-slot.js';
import { dynamicMill, dynamicContour, peelMill, areaMill } from './ops/dynamic.js';
import { drill, circleMill, helixBore, threadMill } from './ops/holes.js';
import { wireframeOps } from './ops/wireframe.js';
import { chamferDrill, advancedDrill, processHole, fbmDrill, fbmMill, engrave, blendMill } from './ops/more.js';
import { addFields, sharedPages } from './fields.js';
import { mill3dOps, LEGACY_3D } from './ops/mill3d.js';

// Content is written against Mastercam 2025. Differences in 2018–2026 live in versions.js
// and are shown on each page when another version is picked.
import { versionList, opInVersion } from './versions.js';
export const versions = versionList.map((v) => ({ id: v.id, name: 'Mastercam ' + v.id, status: 'content' }));

export const products = [
  { id: 'mill-2d', name: '2D Mill', status: 'content' },
  { id: 'mill-3d', name: '3D Mill', status: 'content' },
  { id: 'multiaxis', name: 'Multiaxis', status: 'planned' },
  { id: 'lathe', name: 'Lathe', status: 'planned' },
];

export const groups = [
  { id: 'standard', product: 'mill-2d', name: 'Standard 2D', fr: '2D standard', blurb: 'The everyday ones: faces, walls, pockets and slots.' },
  { id: 'dynamic', product: 'mill-2d', name: 'Dynamic (high-speed)', fr: 'Dynamique (UGV)', blurb: 'Light stepover, full flute, constant load. Rough fast without breaking tools.' },
  { id: 'holes', product: 'mill-2d', name: 'Holes & threads', fr: 'Trous et filetages', blurb: 'Drill it, mill it, thread it: every way to make a hole.' },
  { id: 'surface', product: 'mill-2d', name: '3D shapes from the 2D tab', fr: 'Formes 3D depuis l’onglet 2D', blurb: 'Rounds, coves, domes and freeform faces from the 2D tab: a ball or a chamfer mill, no surfaces needed.' },
  { id: '3d-rough', product: 'mill-3d', name: '3D roughing', fr: 'Ébauche 3D', blurb: 'Take the block down to a 3D shape, leaving an even skin for the finishers.' },
  { id: '3d-finish', product: 'mill-3d', name: '3D finishing', fr: 'Finition 3D', blurb: 'The 3D High Speed finishers: walls, flats, corners and round shapes, each with its own pass pattern.' },
  { id: '3d-classic', product: 'mill-3d', name: 'Classic surface toolpaths', fr: 'Parcours surfaces classiques', blurb: 'The older Surface Rough / Finish windows that still sit in the 3D gallery. You will meet them in old programs.' },
];
export const productOf = (o) => groups.find((g) => g.id === o?.group)?.product || 'mill-2d';

export const operations = [facing, contour, pocket, slot, engrave, blendMill, fbmMill, dynamicMill, dynamicContour, areaMill, peelMill, drill, chamferDrill, advancedDrill, processHole, fbmDrill, circleMill, helixBore, threadMill, ...wireframeOps, ...mill3dOps];

// Merge the dialog-audit fields (fields.js): extra params onto their page (a shared page is extended
// once, so every op using it gets the field), and the pages every toolpath has into each op with a Tool page.
export const fieldsMissing = [];
for (const [key, list] of Object.entries(addFields)) {
  const [oid, pid] = key.split('/');
  const pg = operations.find((o) => o.id === oid)?.pages.find((p) => p.id === pid);
  if (!pg) { fieldsMissing.push(key); continue; }
  for (const f of list) if (!pg.params.some((q) => q.id === f.id)) pg.params.push(f);
}
for (const op of operations) {
  if (!op.pages.some((p) => p.id === 'tool')) continue;
  for (const { after, before, page } of sharedPages) {
    if (op.pages.some((p) => p.id === page.id) || op.noShared?.includes(page.id)) continue;
    const i = op.pages.findIndex((p) => p.id === (after || before));
    if (i < 0) op.pages.push(page);
    else op.pages.splice(after ? i + 1 : i, 0, page);
  }
}

// Engrave and the wireframe toolpaths still use the old tabbed window: no Holder page, and Home, Planes,
// Coolant, Canned text, Misc values and Rotary axis are buttons on the Toolpath parameters tab that open a small window.
export const TABBED = ['engrave', 'swept-2d', 'swept-3d', 'revolved', 'lofted', 'ruled', ...LEGACY_3D];
const BUTTON = { home: 'Home pos…', planes: 'Planes…', coolant: 'Coolant…', 'canned-text': 'Canned text…', 'misc-values': 'Misc values…', 'axis-control': 'Rotary axis…' };
for (const op of operations) {
  if (!TABBED.includes(op.id)) continue;
  op.pages = op.pages.filter((p) => p.id !== 'holder').map((p) => (p.id === 'tool' ? { ...p, name: 'Toolpath parameters', intro: `The first tab of the ${op.name} window: the tool list, feeds and speeds, and the buttons for the small windows (Coolant, Planes, Home pos…). ${p.intro || ''}`.trim() }
    : p.id === 'linking' ? { ...p, name: 'Heights', intro: `${op.name} has no Linking Parameters page: Clearance, Retract, Feed plane, Top of stock and Depth sit on its parameters tab (${op.id === 'engrave' ? 'Engraving parameters' : op.name + ' parameters'}). They work the same as here.` }
    : BUTTON[p.id]
    ? { ...p, name: `${BUTTON[p.id]} button`, button: BUTTON[p.id],
      intro: `In ${op.name} this is not a page: it is the ${BUTTON[p.id]} button at the bottom of the Toolpath parameters tab. It opens a small window with the same settings.${p.id === 'axis-control' ? ' Tick the box next to it first, or the button stays grey.' : ''} ${p.intro || ''}`.trim() }
    : p));
}

// Toolpaths that exist in Mastercam version V (from the 'added' / 'removed' entries in versions.js)
export const opsIn = (V) => operations.filter((o) => opInVersion(o.id, V));

export const opById = Object.fromEntries(operations.map((o) => [o.id, o]));
// The page an operation opens on: its main parameters page, not the Tool page.
export const defaultPageIndex = (o) => Math.max(0, o.pages.findIndex((p) => p.id === 'cut' || p.id === 'cycle'));

// What changed in 2025 for the 2D mill product (source: Mastercam's own 2025 milling enhancements blog).
export const whatsNew = {
  '2025': {
    source: 'https://www.mastercam.com/community/blog/explore-the-latest-milling-enhancements-in-mastercam-2025/',
    items: [
      { op: 'dynamic-mill', page: 'finish-passes', text: 'Finish Passes page on 2D Dynamic Mill and Area Mill: high-speed finish passes along the boundaries, with feed/speed overrides, spacing and their own Lead In/Out.' },
      { op: 'area-mill', page: 'finish-passes', text: 'Same Finish Passes page on Area Mill.' },
      { op: 'thread-mill', page: 'cut', text: 'Thread Mill: Plunge after first move / Retract before last move, Cutting and Spindle direction on the parameters page, manufacturer-style helical Lead In/Out, entry feed/speed overrides, and a Tool Edge feed rate option.' },
      { op: 'drill', page: 'cycle', text: 'Hole Making / Process Hole: simpler solid hole selection, several hole types in one toolpath, holes split across bodies joined as one feature.' },
      { op: null, text: 'Mastercam Deburr add-on for automated edge finishing (2D/3D mill, router, mill-turn).' },
    ],
  },
};

export const roadmap = [
  { v: '1.x', text: 'Report-a-mistake button on every parameter; French interface and explanations' },
  { v: '2.0', text: 'STEP part viewer with hole/pocket recognition and machining tips' },
  { v: '2.x', text: 'Multiaxis and Lathe toolpaths, and Mastercam 2026 differences' },
  { v: '3.0', text: 'Arabic interface, Android/iOS app from the same code (PWA → store)' },
  { v: 'Later', text: 'Other software: Vericut, CATIA V5 Machining, TopSolid' },
];
