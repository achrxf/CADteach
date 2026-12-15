// Starting cutting data for the practice parts' tool lists: one place that turns a tool string
// ("Ø10 end mill", "Ø50 face mill, 5 inserts", "Ø8.5 drill"…) plus what it is doing (the toolpath)
// and the material (an id from reference.js) into Vc, rpm, fz, feed, ap and ae.
// Same maths as the Speeds & feeds calculator (js/views/tools.js), so its link opens on the same numbers.
import { materials } from './reference.js';

// Chip load grows with tool diameter; the materials table gives fz for Ø10.
export const suggestedFz = (m, dMm) => m.fz * Math.pow(Math.min(Math.max((dMm || 10) / 10, 0.2), 2.5), 0.8);
// Radial chip thinning: below 50% of the diameter the chip gets thinner than fz, so you program more.
export const thinning = (aeRatio) => { const r = Math.min(Math.max(aeRatio, 0.0001), 1); return r >= 0.5 ? 1 : 1 / Math.sqrt(1 - Math.pow(1 - 2 * r, 2)); };

const COARSE = { 2: 0.4, 2.5: 0.45, 3: 0.5, 4: 0.7, 5: 0.8, 6: 1, 8: 1.25, 10: 1.5, 12: 1.75, 16: 2, 20: 2.5 };

// What kind of tool a string describes.
export function parseTool(s) {
  const M = s.match(/\bM(\d+(?:\.\d+)?)(?:\s*×\s*([\d.]+))?/);
  const D = parseFloat((s.match(/Ø\s*([\d.]+)/) || [])[1]) || (M ? +M[1] : 10);
  const pitch = M ? +(M[2] || COARSE[M[1]] || 0) : 0;
  const fl = +(s.match(/(\d+)[- ]flute/) || [])[1] || 0;
  const ins = +(s.match(/(\d+) inserts?/) || [])[1] || 0;
  const kind = /face mill/i.test(s) ? 'face'
    : /\btap\b/i.test(s) && !/drill/i.test(s) ? 'tap'
    : /reamer/i.test(s) && !/drill/i.test(s) ? 'reamer'
    : /boring bar/i.test(s) ? 'bore'
    : /counterbore/i.test(s) ? 'counterbore'
    : /countersink/i.test(s) ? 'chamfer'
    : /spot/i.test(s) ? 'spot'
    : /thread mill/i.test(s) ? 'thread'
    : /engrav/i.test(s) ? 'engrave'
    : /chamfer/i.test(s) ? 'chamfer'
    : /corner-rounding/i.test(s) && !/ball/i.test(s) ? 'round'
    : /ball/i.test(s) ? 'ball'
    : /drill/i.test(s) ? 'drill'
    : 'endmill';
  return { D, kind, flutes: ins || fl, hem: /HEM/.test(s), pitch };
}

const LABEL = { bore: 'Boring bar', counterbore: 'Counterbore', center: 'Centre drill', disc: 'Slot mill (disc)', dovetail: 'Dovetail mill', lollipop: 'Lollipop mill', taper: 'Tapered mill', tap: 'Machine tap', reamer: 'Reamer', face: 'Face mill', spot: 'Spot drill', thread: 'Thread mill', engrave: 'Engraving tool', chamfer: 'Chamfer mill', round: 'Corner-rounding tool', ball: 'Ball mill', drill: 'Drill', endmill: 'End mill' };
const soft = (m) => m.iso === 'N' || m.iso === 'O';

// The job a tool does in one step, from the toolpath and the step text.
export function strategy(op, what = '', kind = 'endmill') {
  if (kind === 'face') return 'face';
  if (kind === 'tap' || kind === 'reamer' || kind === 'drill' || kind === 'spot' || kind === 'engrave' || kind === 'chamfer' || kind === 'thread' || kind === 'round' || kind === 'bore' || kind === 'counterbore') return kind;
  if (kind === 'ball') return 'ball';
  if (/^(dynamic|peel|area-mill|opti|blend)/.test(op)) return 'dynamic';
  if (/finish/i.test(what)) return 'finish';
  // 3D finishing with a flat or bull nose (Horizontal Area flats, Waterline walls): light finishing passes
  if (/^(horizontal-area|waterline|hybrid|scallop|equal-scallop|raster|pencil|spiral|radial|project-3d|blend-3d|surf-finish|surf-flowline)/.test(op)) return 'finish';
  if (op === 'slot-mill') return 'slot';
  if (op === 'helix-bore' || op === 'circle-mill') return 'helix';
  if (op === 'pocket') return 'pocket';
  if (op === 'contour' && /outside|profile/i.test(what)) return 'profile';
  return 'pocket';
}

const STRAT = {
  bore: 'Boring', counterbore: 'Counterboring', center: 'Centre drilling', disc: 'Side slotting', dovetail: 'Dovetail / undercut', lollipop: 'Undercut finishing', taper: 'Taper wall finish',
  tap: 'Rigid tapping', reamer: 'Reaming', face: 'Facing', dynamic: 'Dynamic roughing', finish: 'Wall finish', slot: 'Slotting', helix: 'Helical interpolation', pocket: 'Pocket roughing',
  profile: 'Profile in depth cuts', ball: '3D finishing', drill: 'Drilling', spot: 'Spot / centre', engrave: 'Engraving', chamfer: 'Chamfering', thread: 'Thread milling', round: 'Edge rounding',
};

// Tool material: the numbers above are for solid carbide; HSS runs much slower.
export const TOOL_MATS = { carbide: { name: 'Solid carbide', vc: 1, fz: 1 }, hssco: { name: 'HSS-Co (M42 / HSS-E)', vc: 0.4, fz: 0.85 }, hss: { name: 'HSS', vc: 0.3, fz: 0.8 } };

// Cutting data for one tool doing one job in one material. maxRpm caps the spindle.
// toolStr is a tool string, or an object { D, kind, flutes, pitch } (the tool pages).
// opts: { st } forces the job, { toolMat } is a TOOL_MATS key (carbide by default).
// Returns metric numbers: vc m/min (the one you get after the cap), n rpm, fz mm (to program, with thinning),
// F mm/min, ap and ae mm, aeP % of Ø, and for drills fr mm/rev.
export function cutData(toolStr, op, what, matId, maxRpm = 12000, opts = {}) {
  const m = materials.find((x) => x.id === matId) || materials[0];
  const t = typeof toolStr === 'string' ? parseTool(toolStr) : { D: 10, kind: 'endmill', flutes: 0, hem: false, pitch: 0, ...toolStr };
  const st = opts.st || strategy(op, what, t.kind);
  const tm = TOOL_MATS[opts.toolMat] || TOOL_MATS.carbide;
  // Milling jobs the job planner knows: same numbers as the Speeds & feeds page.
  const PLAN = { dynamic: 'hem', slot: 'slot', pocket: 'rough', profile: 'rough', finish: 'wall', ball: 'fin3d', face: 'face' };
  const ptype = t.kind === 'face' ? 'face' : t.kind === 'ball' ? 'ball' : t.kind === 'endmill' ? 'endmill' : '';
  if (PLAN[st] && ptype && (ptype === 'ball') === (st === 'ball') && (ptype === 'face') === (st === 'face')) {
    const z0 = t.flutes || (ptype === 'face' ? Math.max(3, Math.round(t.D / 10)) : ptype === 'ball' ? 2 : soft(m) ? 3 : 4);
    const c = cutOp({ mat: m.id, type: ptype, op: PLAN[st], D: t.D, z: z0, loc: 2.5 * t.D, stick: 3 * t.D, toolMat: opts.toolMat, max: maxRpm, prio: 'bal', rig: 'normal' });
    const NOTE = { hem: 'Full flute length, thin chip, keep the tool loaded', slot: 'Full width: shallow steps, chips out', rough: 'Depth cuts, leave stock for the finish pass', wall: 'One spring pass if the wall is tall', fin3d: 'ae is the stepover between passes', face: 'Insert cutter, one pass over the top' };
    return {
      tool: t, label: LABEL[t.kind], st, job: STRAT[st], z: z0, vc: c.vc, vcSet: (c.nWant * Math.PI * c.Deff) / 1000, n: c.n, capped: c.flags.some((f) => f[0] === 'rpm'), fz: c.fz, fzBase: c.hex, F: c.F,
      ap: c.ap, ae: c.ae, aeP: c.aeR * 100, fr: 0, note: NOTE[PLAN[st]], mat: m,
      calc: opts.toolMat && opts.toolMat !== 'carbide' ? '' : `#/tools/feeds/${m.id}/${+t.D.toFixed(2)}/${z0}/${+((c.sugg.ae / t.D) * 100).toFixed(1)}/${+c.sugg.ap.toFixed(2)}/${Math.round(c.sugg.vc)}/${+c.sugg.hex.toFixed(4)}/${PLAN[st]}/${ptype}/${maxRpm || 0}`,
    };
  }
  const D = t.D, mid = (m.vc[0] + m.vc[1]) / 2;
  let z = t.flutes || (t.kind === 'face' ? Math.max(3, Math.round(D / 10)) : t.kind === 'tap' ? 1 : t.kind === 'reamer' ? 6 : t.kind === 'bore' ? 1 : t.kind === 'disc' ? Math.max(6, Math.round(D / 5)) : t.kind === 'counterbore' || t.kind === 'center' ? (t.kind === 'center' ? 2 : 3) : t.kind === 'dovetail' || t.kind === 'taper' ? 4 : t.kind === 'lollipop' ? 2 : t.kind === 'ball' || t.kind === 'drill' || t.kind === 'spot' || t.kind === 'engrave' ? 2 : t.kind === 'thread' || t.kind === 'chamfer' || t.kind === 'round' ? 3 : soft(m) ? 3 : 4);
  let vc = mid, fz = suggestedFz(m, D), aeP = 50, ap = 0.5 * D, fr = 0, note = '';
  switch (st) {
    case 'face': fz = Math.min(0.2, 2 * m.fz); aeP = 70; ap = 1; note = 'Insert cutter, one pass over the top'; break;
    case 'dynamic': vc = Math.min(m.vc[1], mid * 1.15); aeP = soft(m) ? 15 : 10; ap = 2 * D; note = 'Full flute length, thin chip, keep the tool loaded'; break;
    case 'finish': vc = Math.min(m.vc[1], mid * 1.1); aeP = Math.max(0.3, 0.05 * D) / D * 100; ap = 1.5 * D; fz *= 0.8; note = 'One spring pass if the wall is tall'; break;
    case 'slot': aeP = 100; ap = 0.5 * D; fz *= 0.8; note = 'Full width: shallow steps, chips out'; break;
    case 'helix': aeP = 30; ap = 0.1 * D; note = 'ap is the drop per turn of the helix'; break;
    case 'pocket': aeP = 50; ap = 0.5 * D; break;
    case 'profile': aeP = 30; ap = D; note = 'Depth cuts down the wall, finish pass last'; break;
    case 'ball': vc = Math.min(m.vc[1], mid * 1.1); fz *= 0.8; aeP = 10; ap = 0.2 * D; note = 'ae is the stepover between passes'; break;
    case 'chamfer': case 'round': fz *= 0.5; aeP = 10; ap = 0.1 * D; note = 'Light pass, tool tip below the edge'; break;
    case 'engrave': fz = Math.max(0.005, m.fz * 0.25); aeP = 100; ap = 0.2; note = 'Tip is tiny: the spindle runs at max'; break;
    case 'thread': vc = mid * 0.7; fz *= 0.5; aeP = 10; ap = 0; note = 'Radial passes, climb, from the bottom up'; break;
    case 'bore': vc = mid * 0.9; fr = 0.08; fz = fr; aeP = 100; ap = 0.25; note = 'ap is the radial stock per side; last pass 0.1–0.2 for size'; break;
    case 'counterbore': vc = mid * 0.4; fr = Math.min(0.25, 0.01 * D); fz = fr / z; aeP = 100; ap = 0; note = 'Pilot in the clearance hole, dwell at the bottom for a clean floor'; break;
    case 'center': vc = Math.min(m.vc[1], mid * 0.4); fr = Math.min(0.12, 0.015 * D); fz = fr / 2; aeP = 100; ap = 0; note = 'Only the 60° cone goes in: the pilot is fragile'; break;
    case 'disc': fz *= 0.6; aeP = Math.min(100, (0.2 * D) / D * 100); ap = 0; note = 'ae = slot depth into the wall; ap = disc thickness, one pass'; break;
    case 'dovetail': fz *= 0.5; aeP = 8; ap = 0; note = 'Rough the slot first with an end mill, then light side passes'; break;
    case 'lollipop': vc = Math.min(m.vc[1], mid * 1.1); fz *= 0.5; aeP = 5; ap = 0.05 * D; note = 'Thin neck: light stepover, no plunging'; break;
    case 'taper': vc = Math.min(m.vc[1], mid * 1.05); fz *= 0.7; aeP = 5; ap = 2 * D; note = 'Finish the draft wall in one go, ae is the stock left'; break;
    case 'tap':
      vc = { N: 20, P: 12, M: 8, K: 12, S: 5, H: 4, O: 15 }[m.iso] || 10;
      fr = t.pitch || 1; fz = fr; aeP = 100; ap = 0; note = `Rigid tap: feed = rpm × pitch ${t.pitch || '(check it)'}`; break;
    case 'reamer': {
      vc = ({ N: 60, P: 30, M: 20, K: 40, S: 12, H: 10, O: 40 }[m.iso] || 25);
      fr = Math.min(0.4, 0.03 * D); fz = fr / z; aeP = 100; ap = 0; note = 'Leave 0.2 mm in the hole, one straight pass in and out';
      break;
    }
    case 'drill': case 'spot': {
      const dVc = { N: 120, P: 90, M: 60, K: 90, S: Math.min(40, mid * 0.6), H: mid * 0.6, O: 100 }[m.iso] || 80;
      const fk = { N: 0.02, P: 0.015, M: 0.012, K: 0.018, S: 0.01, H: 0.008, O: 0.02 }[m.iso] || 0.015;
      vc = Math.min(dVc, m.vc[1]);
      fr = Math.min(0.35, fk * D) * (st === 'spot' ? 0.5 : 1);
      fz = fr / 2; aeP = 100; ap = 0;
      note = st === 'spot' ? 'Just deep enough for the chamfer or a 90° start' : 'Carbide drill, through coolant if you have it';
      break;
    }
  }
  vc *= tm.vc;
  if (st !== 'tap') { fz *= tm.fz; fr *= tm.fz; }
  let n = (vc * 1000) / (Math.PI * D);
  const capped = maxRpm > 0 && n > maxRpm;
  if (capped) n = maxRpm;
  const vcReal = (Math.PI * D * n) / 1000;
  const fzBase = fz;
  const perRev = ['drill', 'spot', 'tap', 'reamer', 'bore', 'counterbore', 'center'].includes(st);
  const fzProg = perRev ? fz : fz * thinning(aeP / 100);
  const F = perRev ? n * fr : n * z * fzProg;
  return {
    tool: t, label: LABEL[t.kind], st, job: STRAT[st], z, vc: vcReal, vcSet: vc, n, capped, fz: fzProg, fzBase, F,
    ap, ae: (aeP / 100) * D, aeP, fr, note, mat: m,
    calc: perRev || t.kind === 'engrave' || opts.toolMat && opts.toolMat !== 'carbide' ? '' : `#/tools/feeds/${m.id}/${+D.toFixed(2)}/${z}/${+aeP.toFixed(1)}/${+ap.toFixed(2)}/${Math.round(vc)}/${+fzBase.toFixed(4)}`,
  };
}

// ============================================================================================
// Job planner: every stage of a job for one tool in one material (Speeds & feeds page).
// The materials table gives Vc for ordinary side milling (ae 30–50 %) with solid carbide and the
// chip (fz) for a Ø10 tool. Each stage moves from there with the factors below, per ISO group,
// because what a material forgives is different: aluminium takes a full-depth slot, titanium
// wants a thin, cool chip and pays back a much higher Vc when the stepover is small.
// ============================================================================================

// Per ISO group. slot / rough: ap as × Ø. aeR: classic roughing stepover (× Ø). hemAe / hemAp: dynamic stepover
// and depth (× Ø). hemVc: Vc gain at small stepover (the edge cools for most of the turn). plunge: straight
// plunge feed as × F. entry: ramp / helix feed as × F. ramp: ramp / helix angle (°). stock: [after roughing,
// after semi-finish] on walls (mm). floor: floor finishing depth (mm). mc: how fast kc grows as the chip thins.
// faceAp / faceHex: face mill depth (mm) and chip (mm). tip: what to keep in mind in that group.
export const GROUP = {
  N: { slot: 1, rough: 1, aeR: 0.5, hemAe: 0.15, hemAp: 3, hemVc: 1, plunge: 0.5, entry: 0.75, ramp: 3, stock: [0.3, 0.1], floor: 0.2, mc: 0.25, kc: 750, faceAp: 3, faceHex: 0.12 },
  P: { slot: 0.5, rough: 1, aeR: 0.4, hemAe: 0.1, hemAp: 2.5, hemVc: 1.3, plunge: 0.3, entry: 0.6, ramp: 2, stock: [0.3, 0.1], floor: 0.15, mc: 0.25, kc: 1700, faceAp: 2, faceHex: 0.12 },
  M: { slot: 0.4, rough: 0.75, aeR: 0.3, hemAe: 0.08, hemAp: 2.5, hemVc: 1.3, plunge: 0.25, entry: 0.5, ramp: 1.5, stock: [0.4, 0.12], floor: 0.15, mc: 0.21, kc: 2300, faceAp: 1.5, faceHex: 0.1 },
  K: { slot: 0.5, rough: 1, aeR: 0.4, hemAe: 0.12, hemAp: 2.5, hemVc: 1.2, plunge: 0.3, entry: 0.6, ramp: 2, stock: [0.3, 0.1], floor: 0.15, mc: 0.28, kc: 1150, faceAp: 2.5, faceHex: 0.15 },
  S: { slot: 0.3, rough: 0.5, aeR: 0.25, hemAe: 0.08, hemAp: 2.5, hemVc: 1.6, plunge: 0.2, entry: 0.5, ramp: 1.5, stock: [0.5, 0.15], floor: 0.15, mc: 0.23, kc: 1500, faceAp: 1, faceHex: 0.08 },
  H: { slot: 0.1, rough: 0.25, aeR: 0.1, hemAe: 0.05, hemAp: 2, hemVc: 1.4, plunge: 0.1, entry: 0.4, ramp: 1, stock: [0.2, 0.08], floor: 0.1, mc: 0.25, kc: 3500, faceAp: 0.3, faceHex: 0.06 },
  O: { slot: 1, rough: 1.5, aeR: 0.5, hemAe: 0.2, hemAp: 3, hemVc: 1, plunge: 0.5, entry: 0.75, ramp: 5, stock: [0.3, 0.1], floor: 0.2, mc: 0.25, kc: 300, faceAp: 3, faceHex: 0.12 },
};

// What you are after. Roughing: vc, hex (chip), ae, ap. Finishing: finVc, finHex (chip as × the roughing chip), scallop (mm, ball).
// bars: [cycle time, surface, tool life] out of 5, for the picker.
export const PRIOS = {
  fast: { name: 'Cycle time', short: 'Fast', vc: 1.12, hex: 1.12, ae: 1.15, ap: 1.1, finVc: 1.05, finHex: 0.8, scallop: 0.008, bars: [5, 2, 2],
    line: 'Top of the speed range, a fatter chip and bigger steps. The part comes off sooner; the tool wears out sooner and the finish is only “good enough”.' },
  bal: { name: 'Balanced', short: 'Balanced', vc: 1, hex: 1, ae: 1, ap: 1, finVc: 1, finHex: 0.6, scallop: 0.004, bars: [3, 3, 3],
    line: 'Middle of the range everywhere. Where to start on a new job, then push from what you see and hear.' },
  fin: { name: 'Finish & tool life', short: 'Finish', vc: 0.88, hex: 0.95, ae: 0.9, ap: 0.9, finVc: 1, finHex: 0.45, scallop: 0.002, bars: [2, 5, 4],
    line: 'Roughing a little slower so the tool lasts and arrives sharp at the finish pass; finishing with a thin chip, a small scallop and a spring pass.' },
};

// How solid the setup is: scales roughing steps and chip.
export const RIGS = {
  light: { name: 'Light', k: 0.75, line: 'BT30 / ISO30, thin or tall part, small vice, long reach' },
  normal: { name: 'Normal', k: 1, line: 'BT40 machine, part well held' },
  rigid: { name: 'Rigid', k: 1.15, line: 'BT40 / BT50 heavy machine, short tool in a shrink or hydraulic holder, solid fixture' },
};

// Tool types and the stages each one does, in the order you would run them.
export const TOOL_TYPES = {
  endmill: { name: 'End mill', ops: ['slot', 'rough', 'hem', 'semi', 'wall', 'floor'], z: { N: 3, O: 2 }, zDef: 4, D: 10 },
  bull: { name: 'Bull nose', ops: ['hem', 'rough3d', 'semi', 'wall', 'floor'], z: { N: 3, O: 2 }, zDef: 4, D: 10, r: 1 },
  ball: { name: 'Ball mill', ops: ['semi3d', 'fin3d', 'steep3d'], z: { N: 2, O: 2 }, zDef: 2, D: 6 },
  face: { name: 'Face mill', ops: ['face', 'faceFin'], zDef: 5, D: 50 },
  drill: { name: 'Drill', ops: ['spot', 'drill', 'peck'], zDef: 2, D: 8.5 },
  tap: { name: 'Tap', ops: ['tap'], zDef: 1, D: 10 },
};

// Each stage: what it is, which Mastercam toolpaths do it (links), and whether the priority treats it as roughing.
export const OPS = {
  slot: { name: 'Slotting', sub: 'Full width, the tool buried both sides', cls: 'rough', ops: ['slot-mill', 'contour'] },
  rough: { name: 'Classic roughing', sub: 'Pocket / Contour in depth cuts, ~⅓–½ Ø stepover', cls: 'rough', ops: ['pocket', 'contour'] },
  hem: { name: 'Dynamic roughing', sub: 'Dynamic Mill, Area, Peel, OptiRough — thin stepover, full flute', cls: 'rough', ops: ['dynamic-mill', 'area-mill', 'peel-mill', 'optirough'] },
  rough3d: { name: '3D roughing, small step-down', sub: 'Area Roughing / OptiRough levels under the corner radius', cls: 'rough', ops: ['area-roughing', 'optirough'] },
  semi: { name: 'Semi-finish the walls', sub: 'One pass to leave even stock for the finisher', cls: 'semi', ops: ['contour', 'dynamic-contour'] },
  wall: { name: 'Finish the walls', sub: 'Contour finish pass, full depth if the flute allows', cls: 'fin', ops: ['contour'] },
  floor: { name: 'Finish the floors', sub: 'Pocket / Facing finish, light depth, wide stepover', cls: 'fin', ops: ['pocket', 'facing'] },
  semi3d: { name: '3D semi-finish', sub: 'Raster / Scallop over the roughed shape', cls: 'semi', ops: ['raster', 'scallop', 'hybrid'] },
  fin3d: { name: '3D finish, shallow areas', sub: 'Raster / Scallop / Spiral, stepover from the scallop you want', cls: 'fin', ops: ['scallop', 'raster', 'spiral', 'equal-scallop'] },
  steep3d: { name: '3D finish, steep walls', sub: 'Waterline: Z steps on walls steeper than ~45°', cls: 'fin', ops: ['waterline', 'hybrid'] },
  face: { name: 'Facing, roughing', sub: 'Take the top down, insert face mill', cls: 'rough', ops: ['facing'] },
  faceFin: { name: 'Facing, finish pass', sub: 'Last skim, one direction, light depth', cls: 'fin', ops: ['facing'] },
  spot: { name: 'Spot drill', sub: '90° spot, deep enough for the chamfer', cls: 'hole', ops: ['drill', 'chamfer-drill'] },
  drill: { name: 'Drill, one go (G81)', sub: 'Holes up to ~3 × Ø with through coolant, ~2 × Ø without', cls: 'hole', ops: ['drill'] },
  peck: { name: 'Deep drill, pecking (G83 / G73)', sub: 'Deeper holes, or gummy chips that will not break', cls: 'hole', ops: ['drill', 'advanced-drill'] },
  tap: { name: 'Rigid tapping (G84)', sub: 'Spindle and Z locked: feed = rpm × pitch', cls: 'hole', ops: ['drill'] },
};

// Average chip thickness and the max chip for a radial engagement ae/D.
const engage = (aeRatio) => Math.acos(1 - 2 * Math.min(Math.max(aeRatio, 1e-4), 1));
const hmOf = (fz, aeRatio) => { const p = engage(aeRatio); return (fz * (1 - Math.cos(p))) / p; };
// Effective cutting Ø of a ball mill at axial depth ap.
const ballDeff = (D, ap) => (ap >= D / 2 ? D : 2 * Math.sqrt(ap * (D - ap)));
// Stepover that leaves a scallop h with radius R.
const scallopAe = (R, h) => 2 * Math.sqrt(Math.max(0, 2 * R * h - h * h));
const DRILL_VC = { N: 120, P: 90, M: 60, K: 90, S: 35, H: 40, O: 100 };
const DRILL_FK = { N: 0.02, P: 0.016, M: 0.012, K: 0.018, S: 0.01, H: 0.008, O: 0.02 };
const TAP_VC = { N: 20, P: 12, M: 8, K: 12, S: 5, H: 4, O: 15 };

// Defaults for a tool type in a material: flutes, Ø, flute length, stick-out.
export function toolDefaults(type, iso, dia) {
  const T = TOOL_TYPES[type] || TOOL_TYPES.endmill;
  const D = dia > 0 ? dia : T.D, z = (T.z && T.z[iso]) || T.zDef;
  return { D, z, loc: type === 'face' ? 6 : type === 'drill' ? 5 * D : +(2.5 * D).toFixed(1), stick: type === 'face' ? 40 : type === 'drill' ? 6 * D : 3 * D, r: T.r ? Math.min(T.r, D / 4) : 0 };
}

// One stage. cfg: { mat (id), type, op, D, z, r, loc, stick, toolMat, max, fmax, kw, rig, prio, hole (depth for drills) }.
// over: { vc, hex, ae, ap } typed in by the user (metric), each replaces the suggestion.
export function cutOp(cfg, over = {}) {
  const m = materials.find((x) => x.id === cfg.mat) || materials[0];
  const g = GROUP[m.iso] || GROUP.P;
  const P = PRIOS[cfg.prio] || PRIOS.bal;
  const op = cfg.op, O = OPS[op];
  const tm = TOOL_MATS[cfg.toolMat] || TOOL_MATS.carbide;
  const rig = (RIGS[cfg.rig] || RIGS.normal).k;
  const D = Math.max(0.1, +cfg.D || 10), z = Math.max(1, Math.round(+cfg.z || 4));
  const loc = +cfg.loc > 0 ? +cfg.loc : 2.5 * D, stick = +cfg.stick > 0 ? +cfg.stick : 3 * D, r = Math.min(+cfg.r || 0, D / 2);
  const mid = (m.vc[0] + m.vc[1]) / 2, fzb = suggestedFz(m, D);
  const LD = stick / D;
  const kStick = LD <= 3 ? 1 : Math.max(0.35, 1 - 0.2 * (LD - 3)); // long tools: lighter steps and chip
  const vcStick = LD > 4 ? 0.9 : 1;
  const rough = O.cls === 'rough', fin = O.cls === 'fin' || O.cls === 'semi', hole = O.cls === 'hole';
  const kr = rough ? rig : 1;
  const why = [], flags = [];
  const f1 = (x) => +x.toFixed(x < 1 ? 2 : 1);
  let spotD = 0, vc = mid, hex = fzb, aeR = 0.5, ap = D, Deff = D, thinCap = 99, lead = 1, fr = 0, perRev = false, leave = [0, 0], q = 0, pitch = 0, scallop = 0, cycle = '';
  const vcRange = `${m.vc[0]}–${m.vc[1]} m/min`;
  switch (op) {
    case 'slot':
      aeR = 1; ap = g.slot * D * P.ap * kr * kStick; vc = mid * (m.iso === 'S' || m.iso === 'H' ? 0.8 : 0.9) * P.vc; hex = fzb * 0.8 * P.hex; leave = [g.stock[0], 0.2];
      why.push(`Vc ${m.iso === 'S' || m.iso === 'H' ? '−20' : '−10'} % from the middle of ${vcRange}: in a slot the edge is in the cut for half of every turn and gets no time to cool.`);
      why.push(`ap ${f1(g.slot)} × Ø: a full-width cut loads the tool from both sides, so the depth is what you give up.`);
      break;
    case 'rough':
      aeR = Math.min(0.6, g.aeR * P.ae * kr * kStick); ap = Math.min(loc, g.rough * D * P.ap * kr); vc = mid * P.vc; hex = fzb * P.hex; leave = [g.stock[0], 0.2];
      why.push(`Vc in the middle of ${vcRange}: the table speed is for this kind of cut.`);
      why.push(`Stepover ${Math.round(aeR * 100)} % and ap ${f1(ap / D)} × Ø: what ${m.iso === 'N' || m.iso === 'O' ? 'a soft material' : 'this material'} takes in a classic pocket without loading the tool sideways too much.`);
      break;
    case 'hem':
      aeR = Math.min(0.3, g.hemAe * P.ae * kr * kStick); ap = Math.min(loc - 0.5, g.hemAp * D * Math.min(1, P.ap)); vc = Math.min(mid * g.hemVc, m.vc[1] * g.hemVc) * P.vc; hex = fzb * P.hex; leave = [g.stock[0], 0.2];
      if (g.hemVc > 1) why.push(`Vc ×${g.hemVc} over the middle of ${vcRange}: at ${Math.round(aeR * 100)} % stepover each edge is in the cut for only ${Math.round((engage(aeR) * 180) / Math.PI)}° of the turn and cools the rest of the way, so it takes more speed.`);
      else why.push(`Vc in the middle of ${vcRange}: in ${m.iso === 'N' ? 'aluminium' : 'plastics'} the spindle usually runs out before the tool does.`);
      why.push(`ap ${f1(ap)} mm: the whole flute works, so the wear spreads along it instead of sitting at the tip.`);
      break;
    case 'rough3d': {
      aeR = Math.min(0.6, 0.5 * P.ae * kr * kStick); ap = Math.max(0.1, Math.min(r > 0 ? 0.7 * r : 0.1 * D, 0.15 * D)) * P.ap; vc = mid * 1.05 * P.vc; hex = fzb * P.hex; leave = [g.stock[0], g.stock[0]];
      if (r > 0 && ap < r) { lead = Math.sin(Math.acos((r - ap) / r)); why.push(`Step-down ${f1(ap)} mm is under the R${r} corner: the edge meets the material at an angle, so the chip is ${lead.toFixed(2)} × fz and the feed goes up to make up for it.`); }
      why.push('Small step-down, wide stepover: the stairs left on curved walls stay small for the finisher.');
      break;
    }
    case 'semi':
      aeR = Math.min(0.15, Math.max(g.stock[0] + 0.1, 0.05 * D) / D); ap = Math.min(loc - 0.5, 2 * D); vc = mid * 1.1 * P.finVc; hex = fzb * 0.85 * P.hex; leave = [g.stock[1], 0];
      why.push(`One pass that takes the uneven roughing stock (${g.stock[0]} mm plus the steps) down to an even ${g.stock[1]} mm, so the finish pass sees the same load all the way down.`);
      break;
    case 'wall':
      aeR = g.stock[1] / D; ap = Math.min(loc - 0.5, 2.5 * D); vc = Math.min(mid * 1.15, m.vc[1] * 1.15) * P.finVc; hex = fzb * P.finHex; thinCap = 2; leave = [0, 0];
      why.push(`Vc +15 %: a light cut makes little heat, and a sharp edge at speed leaves a cleaner wall than a slow one.`);
      why.push(`Chip ${Math.round(P.finHex * 100)} % of the roughing chip: the finish comes from a light, even load — the tool bends less, so the wall is straight.`);
      why.push(`Chip thinning is applied only up to ×2 on a finish pass: past that the feed marks and the bending set the finish, not the chip.`);
      break;
    case 'floor':
      aeR = r > 0 ? Math.min(0.75, (D - r) / D) : 0.65; ap = g.floor; vc = mid * 1.1 * P.finVc; hex = fzb * P.finHex * 1.1; leave = [0, 0];
      why.push(`Stepover ${Math.round(aeR * 100)} %: the passes overlap so the corner of the tool never leaves a ridge.`);
      why.push(`ap ${g.floor} mm: the floor stock left by roughing.`);
      break;
    case 'semi3d': case 'fin3d': case 'steep3d': {
      const R = D / 2;
      scallop = op === 'semi3d' ? 0.02 : P.scallop;
      if (op === 'steep3d') { ap = scallopAe(R, scallop); aeR = g.stock[1] / D; Deff = D; thinCap = 2; hex = fzb * P.finHex; leave = [0, 0]; }
      else {
        const stock = op === 'semi3d' ? g.stock[0] : g.stock[1];
        ap = stock; Deff = ballDeff(D, ap); aeR = scallopAe(R, scallop) / D; thinCap = 1; hex = fzb * (op === 'semi3d' ? 0.85 * P.hex : P.finHex); leave = op === 'semi3d' ? [g.stock[1], g.stock[1]] : [0, 0];
        lead = Deff / D;
        why.push(`On a flat area the ball cuts with its tip: at ${f1(ap)} mm deep the edge in the cut is only Ø${f1(Deff)}, so the rpm is worked out on Ø${f1(Deff)}, not Ø${D}.`);
        why.push(1 / lead > 2.5 ? `The chip at that depth is only ${lead.toFixed(2)} × fz. Making it all up would mean ×${(1 / lead).toFixed(1)} on the feed; the feed goes up ×2.5 and no more, because the tip of a ball is weak and the finish suffers past that.` : `The chip at that depth is ${lead.toFixed(2)} × fz, so the feed goes up ×${(1 / lead).toFixed(2)} to keep it.`);
      }
      vc = mid * 1.1 * P.finVc;
      why.push(`Stepover ${f1(op === 'steep3d' ? ap : aeR * D)} mm leaves a ${scallop * 1000} µm scallop with a Ø${D} ball (about Ra ${(scallop * 250).toFixed(1)} µm on a good machine).`);
      break;
    }
    case 'face': {
      aeR = 0.7; ap = g.faceAp * P.ap * kr; vc = mid * (m.iso === 'N' ? 1.5 : m.iso === 'O' ? 1.2 : 1.05) * P.vc; hex = g.faceHex * P.hex; lead = Math.SQRT1_2; leave = [0, 0.3];
      why.push(`Inserts with a 45° lead: the chip is 0.71 × the feed per tooth, so fz is programmed at ${(1 / Math.SQRT1_2).toFixed(2)} × the chip. With a 90° shoulder cutter use about 0.7 × this feed.`);
      why.push(`Stepover 70 % of Ø, tool off centre: the insert enters the cut with a thick chip, which is what carbide inserts want.`);
      break;
    }
    case 'faceFin':
      aeR = 0.7; ap = m.iso === 'N' || m.iso === 'O' ? 0.5 : 0.3; vc = mid * (m.iso === 'N' ? 1.6 : m.iso === 'O' ? 1.3 : 1.15) * P.finVc; hex = g.faceHex * P.finHex * 1.3; lead = Math.SQRT1_2;
      why.push('Light skim, faster Vc and a smaller chip; one direction so every pass leaves the same pattern. A wiper insert doubles the feed for the same finish.');
      break;
    case 'spot': case 'drill': case 'peck': {
      perRev = true; aeR = 1; ap = 0;
      vc = Math.min(DRILL_VC[m.iso] || 80, m.vc[1]) * (cfg.prio === 'fast' ? 1.08 : cfg.prio === 'fin' ? 0.88 : 1);
      fr = Math.min(0.35, (DRILL_FK[m.iso] || 0.015) * D) * (cfg.prio === 'fast' ? 1.08 : 1);
      const depth = +cfg.hole > 0 ? +cfg.hole : 3 * D;
      const vcLine = `Vc ${Math.round(vc)} m/min for a carbide drill in ${m.iso === 'S' ? 'titanium and superalloys' : 'this group'}; feed per rev grows with the Ø (${(DRILL_FK[m.iso] || 0.015)} × Ø, max 0.35).`;
      if (op === 'spot') {
        // the spot drill is its own tool: the next standard size at or over the hole
        spotD = [6, 8, 10, 12, 16, 20].find((x) => x >= D) || 20; Deff = spotD;
        fr = Math.min(0.35, (DRILL_FK[m.iso] || 0.015) * spotD) * 0.5; vc *= 0.8; cycle = 'Drill/Counterbore (G81) or G82 with a short dwell';
        why.push(`A Ø${spotD} 90° spot drill (the next size at or over the Ø${D} hole), at half the drill feed: only the point cuts, and it sets where the drill starts.`);
      }
      else if (op === 'drill') { cycle = 'Drill/Counterbore (G81)'; why.push(vcLine); if (depth > 3 * D) flags.push(['deep', `${f1(depth / D)} × Ø deep: peck, or use a through-coolant drill`]); }
      else {
        q = D * ({ N: 2, O: 2, P: 1, K: 1.5, M: 0.75, S: 0.5, H: 0.5 }[m.iso] || 1);
        cycle = m.iso === 'S' || m.iso === 'M' ? 'Chip break (G73), full retract (G83) every few pecks if chips pack' : 'Peck drill full retract (G83)';
        vc *= 0.9; fr *= 0.9;
        why.push(vcLine + ' Pecking: 10 % lower on both, the drill goes in and out of a hot hole.');
        why.push(`Peck ${f1(q)} mm (${f1(q / D)} × Ø): ${m.iso === 'S' || m.iso === 'M' ? 'short pecks break the gummy chip before it wraps round the drill' : 'pull the chips out before the flutes pack'}.`);
      }
      break;
    }
    case 'tap': {
      perRev = true; aeR = 1; ap = 0;
      pitch = +cfg.pitch > 0 ? +cfg.pitch : COARSE[String(D)] || COARSE[Math.round(D)] || 1;
      vc = (TAP_VC[m.iso] || 10) * (cfg.prio === 'fin' ? 0.85 : 1); fr = pitch; cycle = 'Tap (G84), rigid';
      why.push(`Feed = rpm × pitch ${pitch} mm: anything else strips the thread or snaps the tap. Rigid tapping keeps them locked; on a floating holder use 95–98 % of it.`);
      why.push(`Vc ${Math.round(vc)} m/min is a starting value for a HSS-E tap; a carbide or coated tap can go faster — check the tap maker.`);
      break;
    }
  }
  // what the user typed wins
  const sugg = { vc, hex, ae: aeR * D, ap, fr, q };
  if (over.vc > 0) vc = +over.vc;
  if (over.hex > 0) hex = +over.hex;
  if (over.ae > 0) aeR = Math.min(1, +over.ae / D);
  if (over.ap > 0) ap = +over.ap;
  if (perRev && over.fr > 0) fr = +over.fr;
  if (perRev && over.q > 0) q = +over.q;
  if (!perRev) { vc *= tm.vc * vcStick; hex *= tm.fz * (kStick < 1 && !(over.hex > 0) ? Math.sqrt(kStick) : 1); }
  else { vc *= tm.vc; if (op !== 'tap') fr *= tm.fz; }
  if (LD > 3 && !perRev && op !== 'face' && op !== 'faceFin') flags.push(['long', `Stick-out ${f1(LD)} × Ø: steps ×${kStick.toFixed(2)} and chip ×${Math.sqrt(kStick).toFixed(2)}${vcStick < 1 ? ', Vc −10 %' : ''}`]);
  // spindle and feed
  let n = (vc * 1000) / (Math.PI * Deff);
  const nWant = n;
  if (cfg.max > 0 && n > cfg.max) { n = +cfg.max; flags.push(['rpm', `Spindle at its max ${Math.round(cfg.max).toLocaleString('en-US')} rpm (the material wants ${Math.round(nWant).toLocaleString('en-US')})`]); }
  const thin = perRev ? 1 : Math.min(thinning(aeR), thinCap) / lead;
  const fzLimit = op === 'fin3d' || op === 'semi3d' ? 2.5 : 99;
  let fz = perRev ? fr / z : hex * Math.min(thin, fzLimit);
  let F = perRev ? n * fr : n * z * fz;
  if (cfg.fmax > 0 && F > cfg.fmax) {
    const n2 = cfg.fmax / (perRev ? fr : z * fz);
    flags.push(['feed', `Feed limited to the machine max ${Math.round(cfg.fmax).toLocaleString('en-US')} mm/min: rpm lowered to ${Math.round(n2).toLocaleString('en-US')} to keep the chip (a thin chip rubs)`]);
    n = n2; F = cfg.fmax;
  }
  const vcReal = (Math.PI * Deff * n) / 1000;
  const ae = aeR * D;
  // power: Sandvik's kc grows as the chip gets thinner
  let kw = 0, apPower = 0;
  const kc1 = m.kc || g.kc;
  const hm = perRev ? fr / 2 : Math.max(0.005, hmOf(fz, aeR) * lead);
  const kc = kc1 * Math.pow(hm, -g.mc);
  if (perRev) kw = (kc * (fr / 2) * (D / 2) * vcReal) / 60000 / 0.85 * (op === 'tap' ? 0.4 : 1);
  else kw = (ap * ae * F * kc) / 60e6 / 0.85;
  if (cfg.kw > 0 && rough && !(over.ap > 0) && kw > 0.8 * cfg.kw) {
    const k = (0.8 * cfg.kw) / kw; apPower = ap; ap *= k; kw *= k;
    flags.push(['power', `Spindle power: ap cut from ${f1(apPower)} to ${f1(ap)} mm to stay under 80 % of ${cfg.kw} kW`]);
  }
  // tool bending at the tip (end mills), from the average radial force
  let defl = 0;
  if (!perRev && (cfg.type === 'endmill' || cfg.type === 'bull' || cfg.type === 'ball') && vcReal > 0) {
    // average tangential force from the power; radial ≈ 0.7 × that on a thin cut, 0.45 × on a wide one.
    // The force sits in the middle of the cut (a from the holder), carbide E = 600 GPa, core ≈ 0.8 × Ø.
    const Ft = (kw * 0.85 * 1000 * 60) / vcReal, Fr = Ft * (aeR < 0.15 ? 0.7 : 0.45), De = 0.8 * D;
    const L = stick, a = Math.max(0.1 * L, L - Math.min(ap, L) / 2), I = (Math.PI * Math.pow(De, 4)) / 64;
    defl = (Fr * a * a * (3 * L - a)) / (6 * 600000 * I);
  }
  const mrr = perRev ? (op === 'spot' ? 0 : (Math.PI * D * D / 4) * F / 1000) : (ae * ap * F) / 1000;
  // linking feeds
  // Pocket and Contour run their helix / ramp at the Plunge rate (or the Feed rate, picked on the Entry page),
  // so there Plunge rate = the entry feed. Dynamic and 3D toolpaths have their own ramp feed: Plunge rate then
  // only covers Z moves in air and a short drop onto the stock.
  const entry = perRev ? 0 : Math.round(F * g.entry);
  const ownRamp = op === 'hem' || op === 'rough3d' || O.cls === 'fin' && op !== 'wall' && op !== 'floor' || op === 'semi3d' || op === 'face' || op === 'faceFin';
  const plunge = perRev ? Math.round(F) : ownRamp ? Math.round(F * g.plunge) : entry;
  const ramp = perRev ? 0 : g.ramp;
  const life = (O.cls === 'rough' ? Math.pow(1 / P.vc, 4) : Math.pow(1 / P.finVc, 4));
  return {
    op, name: O.name, sub: O.sub, cls: O.cls, links: O.ops, mat: m, group: g, D, z, Deff, n, nWant, vc: vcReal, fz, hex: perRev ? fr : hex, thin, F, fr, perRev,
    ae, aeR, ap, apPower, engageDeg: (engage(aeR) * 180) / Math.PI, mrr, kw, kc, hm, defl, plunge, entry, ownRamp, ramp, leave, q, pitch, scallop, cycle, life, lead, cr: r, spotD, kStick, LD, depth: +cfg.hole > 0 ? +cfg.hole : 3 * D,
    flags, why, sugg, over,
  };
}

// Every stage for this tool: the job sheet.
export function planJob(cfg) {
  const T = TOOL_TYPES[cfg.type] || TOOL_TYPES.endmill;
  return T.ops.map((op) => cutOp({ ...cfg, op }));
}
