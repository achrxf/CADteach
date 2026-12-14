// Speeds & feeds page: the "how to choose" guide, the fix table and the tips for each ISO group.
// Our own words, for a programmer at the machine. Numbers here match the rules in js/data/cutting.js.

// What each knob does to cycle time, surface and tool life. +: better, −: worse, 0: hardly changes.
export const KNOBS = [
  { k: 'Vc (spindle speed)', time: '+', surf: '+', life: '−−', line: 'More speed shortens the cut a little and often cleans up the surface, but it is what wears the tool: 10 % more Vc costs about a third of the tool life.' },
  { k: 'fz (chip per tooth)', time: '++', surf: '−', life: '0', line: 'The cheapest way to go faster: the tool hardly cares until the edge chips. Too thin a chip rubs and wears the tool faster than a thick one.' },
  { k: 'ae (stepover)', time: '+', surf: '−', life: '−', line: 'Wider passes remove more, but the edge stays in the cut longer and gets hotter, and the tool bends more.' },
  { k: 'ap (depth)', time: '++', surf: '0', life: '+', line: 'Deep and thin is how dynamic toolpaths win: more flute working, wear spread along it.' },
  { k: 'Stick-out', time: '−', surf: '−−', life: '−', line: 'Every extra millimetre out of the holder makes the tool bend more (bend grows with length³). Shortest tool that reaches, always.' },
  { k: 'Spring pass', time: '−', surf: '++', life: '0', line: 'A second finish pass with no stock: takes off what the tool bent away from the first time. Costs one more lap.' },
];

// The guide, in reading order. Each: title, then paragraphs (strings) or a list.
export const GUIDE = [
  {
    id: 'stages',
    title: 'Roughing, semi-finishing, finishing',
    p: [
      'Roughing is there to take the metal away, nothing else. Every second you save on a job is in the roughing, so that is where you push: dynamic toolpaths, the full flute, the chip the tool maker allows. It leaves stock on the walls and floors (0.3 mm in aluminium and steel, 0.5 mm in titanium) because a roughing tool bends and wears and the surface it leaves is not one you sell.',
      'Semi-finishing is the step people skip and then wonder why the finish pass chatters. Classic roughing leaves stairs on the walls; dynamic roughing leaves an even skin but corners full of stock. One semi pass brings everything down to the same small amount (0.1–0.15 mm), so the finisher sees the same load from top to bottom.',
      'Finishing makes the size and the surface. Light stepover, thin even chip, fresh or near-fresh edge, the full wall in one go if the flute allows. Here you do not chase time: a finish pass is a few percent of the cycle, a scrapped part is all of it.',
    ],
  },
  {
    id: 'fast-or-finish',
    title: 'Fast or a good surface: what actually decides it',
    p: [
      'Speed (Vc) is tool life. Chip (fz) is productivity. Stepover and stick-out are the finish. If you remember one thing, it is that: when the tool wears too fast, lower the speed before you touch the feed; when you want the job faster, raise the chip and the depth before you raise the speed.',
      'The surface you get on a wall is set mostly by how much the tool bends and how much it runs out, not by the feed marks — at 0.05 mm per tooth on a Ø10 the marks are well under a micron deep. So a good wall comes from a light radial cut, a short tool in a good holder (shrink or hydraulic, runout under 0.005 mm) and a spring pass, more than from a slow feed.',
      'On floors and 3D shapes the feed marks and the scallop do show. There the chip and the stepover are the finish: halve the stepover of a ball mill and the scallop gets four times smaller.',
      'The planner’s three choices move all of this at once. Cycle time pushes Vc, chip, stepover and depth up; Finish & tool life roughs a little slower so the tool arrives sharp, then finishes with a thin chip and a small scallop. Balanced is where to start on a job you have not run before.',
    ],
  },
  {
    id: 'linking',
    title: 'Plunge rate, ramp, helix, retract: the feeds besides Feed rate',
    p: [
      'Feed rate is the cutting feed in XY. Plunge rate is used for every feed move straight down in Z: from the feed plane down to the cut, and in an entry set to plunge. Retract rate is the way back up; tick Rapid retract and it goes up in G0 instead, which is what you want unless a boring bar must not mark the bore on the way out.',
      'Never plunge an end mill straight into solid material if you can avoid it, and never in titanium, stainless, Inconel or hardened steel: the centre of the tool has no cutting speed, it pushes instead of cutting, and that is where tools break. Ramp or helix in.', 'Which feed the entry uses depends on the toolpath. In Pocket the helix or ramp runs at the Plunge rate or the Feed rate — you pick it on the Entry page — so the planner sets Plunge rate to the entry feed and you pick Plunge rate there. Dynamic toolpaths give the ramp its own feed and spindle speed (Entry feeds / speeds), so there Plunge rate only covers moves in air and a short drop onto the stock: about half the feed in aluminium, a third in steel, a fifth in titanium.',
      'Helix and ramp angle: 3–5° in aluminium and plastics, 2° in steel, 1–1.5° in stainless, titanium and superalloys. Keep the hole the helix leaves at 1.3–2 × the tool Ø so the chips get out and no core is left under a tool that does not cut at the centre. The entry feed is lower than the cutting feed because the tool is cutting on its end and its side at once: 75 % of F in aluminium, about half in titanium. Dynamic toolpaths have their own ramp feed and ramp spindle speed for this (Entry feeds / speeds).',
    ],
  },
  {
    id: 'corners',
    title: 'Inside corners: why the tool screams there',
    p: [
      'In an inside corner the tool wraps round more of its diameter, so the engagement jumps — at a corner the same radius as the tool it goes to 180°, a full slot, for a moment. And the edge travels faster than the centre of the tool: with a corner of radius Rc and a tool of radius r, the edge runs at F × Rc ÷ (Rc − r). A Ø10 in an R6 corner: the edge feed is six times the programmed feed.',
      'Two fixes, both in Mastercam: draw (or ask for) corner radii at least 1.2–1.5 × the tool radius, so the tool never wraps 180°; and let the toolpath slow down in corners (feed reduction for arcs, or a smaller finishing tool for tight corners after the big one). Dynamic toolpaths handle the engagement for you by looping in; contour and pocket finishes do not.',
    ],
  },
];

// At the machine: what you see or hear, what is going on, what to change first.
export const FIXES = [
  ['Chatter (a loud, steady whine, wavy marks)', 'The tool or the part is vibrating at its own frequency.', 'Shorten the stick-out. Cut ap or ae, not the feed. Try the rpm 10–15 % up or down to get out of the frequency. Variable-pitch tools help. A lighter chip makes it worse.'],
  ['Bad wall finish, but no chatter', 'The tool bends, runs out, or the edge is worn.', 'Smaller finish stepover and a spring pass. Check runout (under 0.005 mm). Fresh tool for the finish. Climb, not conventional.'],
  ['Wall out of square / taper', 'The tool bends more at the tip than at the holder.', 'Lighter finish pass, shorter tool, spring pass. Finish in one full-depth pass instead of steps, so any taper is even and you can see it.'],
  ['Edge chipping', 'The chip is too thick, or the tool hits the material hard at the entry.', 'Lower fz. Arc in (lead in) instead of a straight line. Check the corner feed. Re-cut chips: get them out with coolant or air.'],
  ['Flank wear fast, tool turns blue / burns', 'Too much heat at the edge: Vc too high for this material.', 'Lower Vc 10–20 %, keep the chip. More coolant on the cut (titanium, Inconel: high pressure, never air).'],
  ['Built-up edge (material welded on the edge)', 'Too slow or too dry for a sticky material (aluminium, stainless, copper).', 'Raise Vc, use coolant or a lubricant mist, a polished or DLC tool in aluminium.'],
  ['Glazed, hard surface, tool squeals (stainless, titanium, Inconel)', 'The tool rubs instead of cutting: the material work-hardens under it.', 'Raise fz, never dwell, never let the tool idle in the cut. Do not reduce the feed to “be safe”: it makes it worse.'],
  ['Chips pack in the flutes / pocket', 'The chips have nowhere to go.', 'Fewer flutes or a bigger stepover in aluminium; coolant or air blast aimed at the cut; a dynamic toolpath; peck in holes.'],
  ['Tool pulls down into the cut', 'Helix pulls the tool out of the holder under a heavy cut.', 'Shrink fit or hydraulic holder, or an end mill with a Weldon flat / Safe-Lock. Lower ap.'],
];

// Tips for each ISO group, shown for the chosen material.
export const GROUP_TIPS = {
  N: ['Usually limited by the spindle, not the tool: run the max rpm and get the speed back with the chip.', '2–3 flutes, polished, high helix. 4–5 flutes only for finishing or in a dynamic toolpath where chips get out.', 'Thin walls move once the stock is gone: leave them for last and finish in steps that keep material behind the wall.'],
  P: ['AlTiN or TiAlN coated carbide, 4–5 flutes. Flood or air: both work, just do not switch between them on a hot tool.', 'Dynamic roughing pays back here: 2–3 × the metal per minute of a classic pocket, with the same tool.'],
  M: ['Work-hardens: if the tool rubs once, the next pass meets a harder skin. Keep the chip load up and never dwell.', 'Sharp edges, 4–5 flutes, flood coolant. A dull tool in stainless gets worse fast — change it earlier than in steel.'],
  K: ['Short chips and abrasive dust: often run dry with air, flood turns the dust into paste.', 'Chamfer or break the exit edges before you finish: cast iron breaks out at the edge.'],
  S: ['The heat goes into the tool, not the chip: Vc decides tool life. If tools wear, lower the speed, not the feed.', 'Thin chip, small stepover, full flute: dynamic toolpaths are the way to rough titanium and Inconel.', 'Coolant on the cut, as much as you have — high pressure or through-tool. Never dry, never air in titanium (fire risk with fine chips, and the tool burns).', 'Climb only, arc in, no rubbing, no dwell. Sharp coated tools, 5–7 flutes for finishing, variable pitch against chatter.', 'TA6V STA is harder than annealed: about 15 % slower and a slightly lighter chip.'],
  H: ['Hard milling: small stepover, light depth, high speed. The tool must never stop in the cut.', 'Air blast rather than flood: hot carbide plus cold coolant cracks.'],
  O: ['Heat is the enemy: sharp 1–2 flute tools, big chip, air blast. A melted chip welds back on.', 'Plastics spring back: a light last pass for size, and measure after the part has cooled.'],
};
