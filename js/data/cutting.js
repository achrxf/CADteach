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
