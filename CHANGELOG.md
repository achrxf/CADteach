# Changelog

Versions follow `MAJOR.MINOR.PATCH`: a new product area or app platform is a major version, new toolpaths or tools are minor, fixes and content corrections are patches.

## 4.0.0 — 2026-12-26

**Multiaxis**
- All 16 multiaxis toolpaths of Mastercam 2025: Curve, Deburr, Swarf Milling, Swarf, Unified, Flow, Multisurface, Triangular Mesh, 3+2 Automatic Roughing, Pocketing, Rotary, Rotary Advanced, Port, Port Expert, Blade Expert, Convert to 5 axis.
- Their windows are the real captures, with every control live: point at it to read it, open its real list, tick it. Where a choice changes the page, the picture changes with it (262 captures).
- A 3D backplot for each, with the tool axis moving, A and C on the readout, and a Table turns button that shows the same cut on a table-table machine.
- How to select for each, 5 axis drawings, quizzes and search.
- 5 axis basics: a trunnion table you turn yourself, 3+2 against 5 axis, and the codes for Fanuc, Haas, Heidenhain and Siemens.
- 24 practice parts: one per toolpath, and 8 shop jobs from a tilted pen block to a titanium blisk.
- Fix a problem has a 5 axis group: table flips, facets, gouged swarf cuts, a zero that moves when the table tilts, holder hits.

**Mastercam 2022**
- Pick 2022 (or older) at the top and 45 toolpaths open the 2022 window: 115 captures, page trees as they were, their own field names. A page we did not capture shows the 2025 picture and says so. Show 2025 / Show Mastercam 2022 sits under every window.

**Checked against Mastercam**
- Every “(to check)” note is gone. Lists, options and field names come from the 2025 and 2022 screens; claims a screen could not back were reworded.
- Cutting tools use the names and boxes of the Define Tool wizard, tool by tool (the chamfer mill angle is per side, the countersink one is not). New: barrel cutter and lens cutter.
- Versions: the 2023 changes to multiaxis, Override arc feed rate on Pocket moved to 2025.
- Wireframe toolpaths point to the right gallery. Coons is not in the 2D gallery of 2022 or 2025, and its page says what to do instead.

**Fixes**
- Fix a problem: the list uses the full width on phones.

## 3.1.0 — 2026-12-25

- The page no longer reloads by itself. A new release waits for the Update button (or for the last tab to close); a second open tab catches up when you go to another page.
- Toolpath pages and jobs open on a picture. The 3D starts when you press Play the backplot, Turn it in 3D or Take it apart in 3D, so nothing swaps under you and the pages open at once.
- Every shop job shows a rendered picture of the part in its assembly.
- 20 tool pictures in Cutting tools, on the shelf and on each tool's page. The tool page has a new layout for what to type.
- Mastercam window: the window and its explanation fit on one screen. On phones the page picker and the view switch take two rows, not four.
- Speeds & feeds: what you set on the left, the results beside it.
- Toolpath overview: every page of the window has a line saying what it is for.
- Mastercam windows is a plain list, Versions has one picker, job tables and tool lists lost their grey boxes.
- 3D: every viewer has the same look. The stage is the page's own tile, the controls sit in one pill, the shadow has the shape of the part, metals match the pictures, and it all works in dark mode. The backplot readout is calmer.
- Assemblies in 3D use the colours of their picture: your part in metal, the mating parts in blue, see-through where they cover it.
- The 3D viewer page (section, edit model) is rebuilt in the site's design, with dark mode, and draws only when something moves.
- How to select: the panel and the graphics area follow the site's design in both themes.
- Screenshots: all 289 redone at twice the resolution, cleaned and sharpened. The CAD ribbons are no longer grey. A user name in one title bar was removed.
- Classic windows (engrave, FBM, wireframe, classic surface): pages on the left, window in the middle, explanation on the right. Fields light up as you point, and "Mark every field" shows them all.
- 24 drawing jobs got their picture.

## 3.0.0 — 2026-12-24

A new site around the same guide.

**Look**
- One typeface, one blue, white tiles on light grey (black in dark mode). The coloured trims, lamps, dot grid, outlines, cursor spotlights and count-ups are gone.
- Every practice part has a photo-like picture in its own metal (aluminium, tool steel, titanium, brass, copper…) instead of a line drawing. The 3D view on the job page uses the metal's colour too.
- Every toolpath has a picture: a frame of its own backplot.
- New home page: one machining sequence, from raw block to finished part, that you drive by scrolling. Each step links to the toolpath doing the cut.

**Finding things**
- The side menu is gone. A slim top bar has Toolpaths, Practice, Speeds & feeds, Cutting tools, Fix a problem and More. Toolpaths opens one panel with all 46 by name, 2D and 3D side by side, plus the ones you opened last.
- New Toolpaths page: pictures, a name filter, and "What are you cutting?", which names the toolpath to start with, the alternatives, and why.
- Every toolpath has the same four places in a bar that stays on screen: Overview, How to select, Mastercam window, Quiz.
- New overview: the backplot, when to use it, when not to, what to pick, every page of the window, parts to practise on, and the shop problems it can cause.
- Practice parts: Shop jobs or One toolpath at a time, 2D or 3D, and "parts that use this toolpath".
- Phone: Toolpaths, Practice, Search, Fix and More at the bottom. More is one short list.

**Speed**
- Pages open from this device's copy. A release now downloads only the files that changed (it used to fetch all 1,495 again), then offers an Update button instead of reloading under you.
- Home, the toolpath list and the overviews read a small index (79 KB) instead of the whole guide. The home page has no 3D at all.
- A job page loads its own drawing, not all 129.
- About → Keep everything on this device: the whole site offline.

**Removed**
- The Product picker (both products are always in the menu), the page meter, the coloured problem buttons, the Tools page (its links are under More), the version list and old roadmap on About, seven font files and about 340 unused style rules.

## 2.7.0 — 2026-12-15

- **Faster everywhere.** Pages now load only what they show: the home page went from about 4 MB to 1.7 MB, Fix a problem, Glossary, Quiz and the tool pages to about 1 MB. The search index loads the first time you search. The 3D hero and the backplots start once the page has painted, and only when they are on screen.
- **Smoother scrolling.** The page background no longer repaints on every scroll, and the sticky bars (page tabs, phone top bar and tab bar) are solid instead of live-blurred. While you scroll, a running 3D animation draws less often so the page keeps up.
- **Backplots run once and stop on the finished part** (Play runs them again) instead of looping forever and keeping the graphics card busy while you read. The Linking drawing only animates while it is on screen. Page and card entrances are quicker.
- **28 new 3D shop jobs: ten per level now.** Beginner: coaster mould, mouse core, earbud case core, spoon coining die, bracket forming punch, cable clip mould, badge stamp. Intermediate: headlamp reflector core, access panel doubler die, bottle blow mould, connector housing cavity, bike saddle core, bellmouth punch, wing-tip light housing core. Advanced: guide vane forging die, duct elbow mandrel, tank end-cap die, radome and winglet layup tools, two-cavity knob mould with its runner, wheel-well fairing die. Expert: fan blade forging die with its flash land, pitot probe mould, vane cluster EDM electrode in copper, lug forging die, spinner half-mould, joggled rib layup tool, titanium fin root fairing. Each one checked for tool reach and undercuts, with where it goes, its real material and our plan.
- Fixes: a part using Equal Scallop no longer also lists Scallop; the home page says 2D & 3D Mill.

## 2.6.0 — 2026-12-14

- **The 3D High Speed toolpaths now teach in their live Mastercam window, like 2D.** Dynamic OptiRough, Area Roughing, Waterline, Scallop, Horizontal Area, Raster, Pencil, Spiral, Radial, Hybrid, Project, Equal Scallop and Blend each open on their real 2025 window with the whole tree: Toolpath Type, Model Geometry, Toolpath Control, Stock, Cut Parameters, Steep / Shallow, Linking, Entry Motion or First/Last Leads, Arc Filter / Tolerance and Toolpath Fillet. The classic Surface toolpaths keep their screenshot windows.
- Every control has its own line (about 220 new ones) and every drop-down and option group lists its choices: Contain (tool tip / contact point), Compensate to, Strategy, closed / trimmed offsets, the lead types, Tolerance Distribution, line/arc filtering, smoothing, fillets, first/last leads, rest material sources, flat detection, projection type… Each setting opens the guide card that goes with it.
- They behave like Mastercam: "Same lead in and out" greys the Lead Out column, the Feed rate box follows its tick, picture drop-downs (Tip compensation, retract and transition type, fitting) explain themselves when clicked.
- **How to select, for every 3D toolpath.** Pick faces on a drafted core (or a dome), then the boundary, curves, avoidance faces or centre point the toolpath asks for, in the order Mastercam wants — Model Geometry for 3D High Speed, the Toolpath/surface selection window for the classic ones. Wrong picks say why (no flats for Waterline, the finished pad goes in Avoidance). After OK you see the toolpath it gives, in 2D or 3D: deep OptiRough levels and step-ups, Waterline loops, Raster lifting over the pad, Pencil in the corner, a spiral and spokes on the dome, Blend between two chains…
- **3D practice parts.** Twelve 3D shop jobs from beginner to expert — soap mould core, door-knob punch, ice-tray mould, reflector cavity in P20, a stretch-form punch, a turbine-blade soft jaw, a titanium compressor blade, an Invar layup tool, a nozzle mandrel, a hardened lip die, a curved wing skin — each with where it goes, its real material and our plan with ball and bull-nose tools. Plus a test piece for each 3D toolpath (33 more). The practice list has a 2D / 3D switch that follows the sidebar Product.
- Fixes: Area Mill's trochoidal page showed "%" where Mastercam has "="; the tool-reach check no longer trips on a mesh seam.

## 2.5.0 — 2026-12-14

- **Speeds & feeds is now a job planner.** Pick the material, the tool (end mill, bull nose, ball, face mill, drill, tap: Ø, flutes, corner R, flute length, stick-out, carbide or HSS) and the machine (max rpm, max feed, spindle power, how rigid the setup is), then say what matters: **Cycle time**, **Balanced** or **Finish & tool life**. You get every stage of the job for that tool — slotting, classic roughing, dynamic roughing, semi-finish, wall and floor finish, 3D semi / shallow / steep finishing, facing rough and finish, spot, drill, peck, rigid tap — with ae, ap, Vc, rpm, fz, feed, plunge and entry feeds, stock to leave, removal rate and spindle power.
- Open a stage to change any number (the rest follows), see the cut drawn (engagement, ball scallop, bull-nose corner, drill pecks, tap), the spindle against the machine max, **the Mastercam fields to type** (Tool page, Stepover, Maximum rough step, Plunge angle, Ramp feed rate, Stock to leave, Scallop height, Peck…), and **why each number is what it is**. It also estimates how much the tool bends, tool life against Balanced, and the feed for an inside corner.
- The rules behind it, per material group: dynamic roughing gets more Vc in titanium, stainless and Inconel (the edge cools between cuts); the chip-thinning boost is limited on finish passes; a ball mill's rpm comes from the Ø actually cutting; when the machine hits its max feed, the rpm comes down to keep the chip; when spindle power runs out, the depth comes down.
- **Titanium TA6V**: annealed and solution treated + aged (STA) are now separate materials, plus treated high-strength steel (35NCD16, 4340, 300M). Search by the names used in the shop: TA6V, Ti64, A-U4G1, A-Z5GU, 35NCD16, Z2CN18-10, Z6CNU17-04, NC19FeNb, AMS numbers…
- A “How to choose” guide under the planner: roughing → semi → finish, fast vs a good surface (what Vc, fz, ae, ap, stick-out and a spring pass each cost), plunge / ramp / helix / retract feeds, inside corners, a table of what to change at the machine (chatter, bad finish, chipping, burning, built-up edge, rubbing…), and tips for the chosen material group.
- Practice-part tool lists use the same rules, and their “Tweak ›” links open the planner on that stage with the job's machine.

## 2.4.1 — 2026-12-11

- **Every 2D Mill window checked control by control against the Mastercam 2025 captures.** Greyed drop-downs, read-only boxes, greyed tick boxes and the Plane Display column now look and behave like Mastercam; text the screen reader got wrong is fixed ("Cyde", "Roughing Too!", "0)"…); stray boxes and icon scraps are gone; Pocket type is now rebuilt live too.
- Pages that change with a drop-down only pair labels with the controls you can see, so each setting lights up on its own after a switch. Option buttons always take their own group's explanation (the Feed rate button of Thread Mill's Multi Pass linking was showing the override text).
- Drop-downs with no list of their own find theirs by their words, so every one of them explains its choices.
- Corrections: CW / CCW helix (CCW = climb with M3 inside a pocket), Blend Mill stepover, the plunge zag angle, Helix Bore finish direction, and per-cycle custom drill parameters.
- A link to a guide page that does not exist any more opens the window instead of an old page. The page meter no longer pushes the hero text off a phone screen when a toolpath has many pages.
- **Practice jobs: the plan, the tool list and the drawing table now agree.** The plan used to be guessed from the analysed model, so it could miss the star pocket on the coaster or call a groove a Ø82 bore. It is now built from the lettered features (each “a + b” is one operation): the right drill for each tap and thread, clearance drills for counterbored screws, a boring bar for fine bores, a chamfer mill for 2D chamfers, and the real stock on the top face. The Operations counter counts those steps.
- Tool cards: values no longer spill out of their boxes (“12,000 rpm max”, “1.65 × 1.65”); boring bars and counterbores get boring and counterboring data.
- Practice shop jobs are listed easiest first in each level, with the no-hint tests last. The About page, home and Mastercam windows texts say what the app covers today (2D and 3D Mill, live windows); the roadmap drops what is done.

## 2.4.0 — 2026-12-11

- **The whole 2D Mill menu now teaches in its live Mastercam window, like Contour.** Facing, Pocket, Slot Mill, Blend Mill, Dynamic Mill, Dynamic Contour, Area Mill, Peel Mill, Model Chamfer, Drill, Chamfer Drill, Advanced Drill, Circle Mill, Helix Bore and Thread Mill each open on their real 2025 window, page tree and all. Their guide pages and setting links open the window on that page with the setting picked.
- Pages whose content changes with a choice change here too: Pocket type (Standard, Facing, Island facing, Remachining, Open), the Facing cutting methods, the Pocket entry (Off / Ramp / Helix) and the Drill cycles each show their own fields. Tick boxes switch their fields on and off. A page that is off gets the red mark in the tree.
- Every control has its own line (about 200 new ones): stepovers, entry helix and ramp, trochoidal loops, micro lift, corner pretreatment, rest material, thin walls, tip comp on drills, thread hand and direction, and the rest.
- Every drop-down and group of option buttons lists its choices with a line each, the same way as Contour: compensation, Tip / Center, roll corners, Stay inside / From outside, By region / By depth, the eight drill cycles, the seven dynamic entry methods, Absolute / Incremental heights, ID / OD threads…
- Still on the old layout: Engrave, the wireframe toolpaths (Swept, Revolved, Lofted, Ruled) and FBM Mill / FBM Drill.

## 2.3.1 — 2026-12-10

- **One thing at a time in the Contour window.** Pointing at or clicking a control used to light up every box that shared its explanation (all the Lead In/Out fields at once, say) and show the whole group's text. Now each control is paired with its own label — "Length 100.0 % 20.0" is one setting, a tick box goes with its words, a box under a label goes with it — and only that lights up.
- The card is about that one control: its own name as the title, its own one-line explanation, and the group it belongs to underneath for context. 120+ new one-liners so every box on every page says what it does (Lead In/Out, Depth Cuts, Multi Passes, Tabs, Arc Filter, Coolant, Canned Text, Misc Values, Holder, Rotary…).
- Fixed: picking a contour type that turns the drawing could close the drop-down you had just opened.

## 2.3.0 — 2026-12-10

- **Every choice explained, as you pick it.** Each drop-down and group of option buttons in the Contour window now lists its choices in the card, each with one line — Computer, Control, Wear, Reverse wear and Off for compensation; Left / Right; Tip / Center; the five contour types; By contour / By depth; Stepdown / Stepup; Perpendicular / Tangent leads; Absolute / Incremental / Associative heights; tabs, cutoff, coolant, rotary and the rest (80+ choices).
- Point at a choice in an open drop-down (or in the card) and the card previews it: the highlight slides to it and "If you pick…" explains what it does at the machine. Pick it — in the window or straight from the card — and the window follows, the drawing switches to it, and the picked control rings once.
- The card says what a change did: "Switched on: Maximum rough step, Finish…" when you tick Depth cuts, "Greyed out…" or "Now showing…" when a contour type changes the page. Fields that wake up glow green for a moment; greying out is eased.
- All motion is off with reduced motion.

## 2.2.0 — 2026-12-07

- **Contour is now taught in one place: its Mastercam window.** The guide pages (Tool, Cut Parameters, Depth Cuts, Lead In/Out…) are merged into the live window; links to them, bookmarks and search results open the window on that page with the setting picked. The old layout stays at `?guide=1`.
- Every page of the Contour tree is now rebuilt live — Toolpath Type, Tool, Holder, Home / Ref. Points, Arc Filter / Tolerance, Planes, Coolant, Canned Text, Misc Values, Axis Combination and Rotary Axis Control join the pages done in 2.1. Boxes, option buttons and drop-downs switch their fields on and off like in Mastercam (e.g. Rapid retract greys Retract rate, Misc Values stay grey while "Automatically set to post values" is ticked, Rotary axis options wake up when you pick a rotation type).
- On the Tool page, speeds and feeds stay linked: change spindle speed and CS and feed follow, change feed and FPT follows (4 flutes assumed for the default flat end mill — to check).
- The card on the right now holds everything: the window's text, what the guide says, when to change it, starting values for aluminium / steel / titanium, what to do at the machine, the rule of thumb, G-code, every classic mistake, notes for other Mastercam versions and the drawing. Save it, write your own note, or copy a link to it.
- With nothing picked, the card is the page itself: what the page is for, every field on it (tap to jump), anything the guide says that has no control, and "Mark as checked in my Mastercam". On phones, "About this page" opens it.
- Filled gaps: Keep tool down (Multi Passes), Use feed plane for full height tabs, Cut tabs with first finish pass, Ramp angle on the lead line, 2D / 3D, finish passes, overrides and the Extend / Shorten and copy buttons now all lead to their guide entry.

## 2.1.1 — 2026-12-07

- Live Contour window: the explanation is back in a fixed column on the right of the window (it no longer pops up next to the control). It shows a short hint until you point at something, and keeps the field you clicked until you close it. On tablets and phones it stays the sheet at the bottom.
- Smoother: the page is built once and only its state changes after that — ticking a box or changing a drop-down no longer redraws the window, so typing in a field is kept and nothing flickers. The card changes after a short rest so sweeping the mouse across the window does not flash it; drop-downs open with a short slide, page changes and hidden fields fade in, the hover outline eases in (all off with reduced motion). Arrow keys and Enter work in an open drop-down.

## 2.1.0 — 2026-12-07

- Experiment: the **Contour window is rebuilt live** instead of shown as screenshots (Contour › Mastercam window). Same layout, positions and colours as Mastercam 2025, control by control:
  - the drop-downs open (Compensation type, direction, tip, roll, Contour type, lead line type, Finish passes, height modes…)
  - change Contour type and the right side switches to 2D chamfer, Ramp, Remachining or Oscillate on the same page
  - tick Depth cuts, Multi Passes, Tabs or Lead In/Out and the page wakes up and the red mark in the tree goes away; option buttons and boxes switch their fields on and off like in Mastercam
  - point at any control to read it (click to keep it, Esc or × to close); on a phone, tap it
  - Window / Page only / 100 % views; Page only puts the page tree in a drop-down for phones
  - Rebuilt pages: Cut Parameters (all five contour types), Depth Cuts, Lead In/Out, Multi Passes, Tabs, Tab Cutoff, Linking Parameters. The other pages still show their capture inside the same frame. "Show the screenshots instead" keeps the old view
- 3D Mill windows say which pages share a capture with another toolpath (Toolpath Control "as on Raster", Multisurface rough tab "as on Rough Pocket")
- Tidy-ups: stepups drawing reads "widest step left on the wall"

## 2.0.0 — 2026-12-06

- New product: **3D Mill**. Pick it in the Product menu of the sidebar (opening a 3D toolpath switches it for you). 20 toolpaths in three groups:
  - 3D roughing: OptiRough and Area Roughing
  - 3D finishing: Waterline, Scallop, Horizontal Area, Raster, Pencil, Spiral, Radial, Hybrid, Project, Equal Scallop and Blend
  - Classic surface toolpaths: Pocket, Parallel, Project and Plunge roughing, Multisurface Pocket, Contour and Flowline finishing (the old tabbed windows you still meet in old programs)
- Every 3D toolpath has its guide (Model Geometry, Toolpath Control, Stock / rest material, Cut Parameters, Steep / Shallow, Linking, Entry Motion or First/Last Leads, Arc Filter / Tolerance, Toolpath Fillet…) and its real Mastercam 2025 window, captured from the software: 60 new pages, every field clickable
- Backplots that cut a mould core or a dome live: deep stepdowns and stepups, Z levels on the steep walls only, constant-scallop rings, raster, spiral, radial spokes, pencil passes in the corners, plunge roughing
- Four new interactive drawings: which slopes a Steep / Shallow range cuts, 3D stepover vs flat stepover on a slope (with the cusp height), stepdowns and stepups on a curved wall, and where the tool stops on a containment boundary

## 1.23.0 — 2026-12-06

- The Mastercam windows now live inside each toolpath: a "Mastercam window" tab with the whole page tree, and on every guide page the window of that page, right under the intro. Click a field: its explanation, its drawing from the guide (when there is one) and a link to its card. The other windows (Auto Drill, Start Hole, Manual Entry, Point) sit under "Other windows" in the menu
- The version picker opens a panel: 2018 to 2026 on one line, what each version changed, and the full comparison one click away (the separate Versions menu entry is gone)
- Toolpath groups in the menu fold away, and stay folded
- Checked against Mastercam 2025 on a seat:
  - Engrave and the wireframe toolpaths use the old tabbed window: no Holder page, and Home, Planes, Coolant, Canned text, Misc values and Rotary axis are buttons that open small windows (now captured, every field clickable)
  - Engrave pages rewritten from the window: Engraving parameters and a new Roughing/Finishing page (patterns, sorting, cut geometry on top / at depth, Enter On)
  - Wireframe toolpaths rewritten: their real fields (along / across cut distance, rapid depth, sync option…), no Clearance/Retract except on Revolved
  - Advanced Drill: no Coolant or Canned Text page in Mastercam; Cut Parameters is the segment table (peck types None / Full Segment / Chip Break / Top of Stock) and Hole Segments is its own page
  - Real names for Tool Projection (Holder), Blend Mill stepover, Chamfer Drill settings, Model Chamfer offsets, FBM pages; dropdown values for cut order, micro lift retract, sync option, sorting
  - FBM Mill's Helix Bore page captured; group nodes in the FBM tree open their first page like in Mastercam
- Backplots: Advanced Drill, Process Hole, FBM Drill and FBM Mill have their own jobs; Facing, Pocket, Contour and Drill let you switch the backplot between options (Zigzag, island, 2D chamfer, Ramp, Chip break G73, Drill G81, thread mill Top to bottom, helix bore finish up)

## 1.22.0 — 2026-12-05

- New: Mastercam dialogs (#/dialogs). Every 2D toolpath window from Mastercam 2025 (28 toolpaths, 153 pages), captured from the real software, page by page with Mastercam's own page tree
- Every field on those pictures is clickable: point at it (tap on a phone) and a panel says what it does, what to do at the machine, the typical value and the classic mistake — 2,000+ boxes, 317 explanations
- Pages with several modes have a switch above the picture, exactly as Mastercam changes the page: Pocket type, Contour type, Facing method, Entry (off / ramp / helix), Drill cycle, Engrave rough / finish
- Fields that share one box now have their own line too (each peck, chip-break, circle-mill, helix-bore, thread-mill, wireframe and lead sub-field), with the group text under it
- Search finds every field of every window by the words on your screen: "island facing overlap" opens Pocket › Cut Parameters › Island facing with Overlap lit up
- Every guide page has a "The Mastercam window" button that opens the same page of the real dialog
- Works offline (the captures are precached), phone to desktop, light and dark

## 1.21.0 — 2026-12-04

- Dialog audit: every field visible in the Mastercam 2025 screenshots that had no explanation now has one (js/data/fields.js, merged by index.js) — 103 new fields plus 6 new pages
- Pocket type sub-fields: Facing (Overlap, Approach / Exit distance), Island facing (Overlap, Stock above islands), Remachining (remaining stock, clearance, tolerance, display stock), Open (Overlap, open pocket method); plus Tip comp, Roll cutter, Linearization tolerance, Maintain sharp corners, the entry Tolerance / Center on entry point / Follow boundary / Save skipped boundary / Ramp fields, and the finishing extras (Start at closest entity, Keep tool down, Override Feed Speed, Thin wall details)
- Contour: Infinite look ahead, Maximum depth variance, 2D / 3D, Linearize helixes, remachining and oscillate fields, Linking extras (Only at start and end, associative heights, Arc fit maximum radius, Output feed move), Undercut, Lead In/Out entry/exit points and feed overrides, Multi Passes and Tabs extras
- Tool page (Tool name, Head #, Force tool change, Comment / To batch), Arc Filter (filtering and Smoothing settings), Facing (Tip comp, General start location, Roll in…), Dynamic family (Conventional feed rate, Cut order optimization, Micro lift retract, Chain Options, Corner pretreatment, entry and depth extras), Drill (custom drill parameters, depth filters, depth calculator, check collisions…), Circle Mill, Helix Bore and Thread Mill extras
- New pages on every toolpath, in Mastercam's order: Holder, Home / Ref. Points, Planes, Canned Text, Misc Values, Axis Control
- Search finds all of them, in English and French (try "island facing overlap")

## 1.20.0 — 2026-12-04

- Backplots show the work zero: G54 with X red, Y green, Z blue on the top centre of the block, and the raw block as a thin outline
- A small player on every backplot: play / pause, restart, speed (1×, 2×, 4×, ½×); press and drag the DRO cycle bar to scrub. Reduced motion opens on the finished part, paused
- The tool drawn, the tool in the DRO and the cycle time now come from one table (js/data/backplots.js); the cycle time is estimated at the programmed feed with rapids at 15 m/min. A line under the readout says what the job is
- Toolpaths rebuilt where they were wrong: Dynamic Mill (open channel, trochoidal loops that stop on the walls, entered from outside), Area Mill (helix then morph spiral), Peel Mill (trochoidal open slot), Dynamic Contour (2 mm slices at full depth), Helix Bore (Ø16 in Ø24 through, no core left), Thread Mill (M20 × 2.5 with a real thread-mill shape, the thread appears on the wall), Circle Mill (tangent arc onto the finish pass), Model Chamfer and Chamfer Drill (start sharp, the chamfer is cut), Engrave (0.8 deep so it shows)

## 1.19.0 — 2026-12-04

- Live material removal in every toolpath backplot (js/viz/verify.js): the stock is cut by the tool as it runs, raw stock stays dull, machined faces go bright; ball, chamfer and drill points cut their real shape. Chamfer and thread jobs start from the already-machined part, 3D finishing starts from a pre-roughed surface (so you see the scallops), Contour takes off a 4 mm skin
- Chips fly off the cutter, the end mill sits in an ER collet chuck that turns with it, the face mill is a real shell mill with gold inserts
- The DRO now shows cycle progress and time, material removed (cm³) and a spindle load meter
- Practice parts: much less lag. Faces with the same look are drawn in one go (a few draw calls instead of hundreds), hover picking waits until the mouse rests, the axis marker updates once per frame without rebuilding, there's no blur layered over the 3D views or behind the sidebar, the drawing thumbnails lost their glow filters, each 3D view keeps a pixel budget on big screens, and the resolution governor now also watches frames while you turn the view
- Parameter values (Typical, per material) shown as tinted tiles

## 1.18.0 — 2026-12-04

- 3D rebuilt on one shared stage (js/viz/stage3d.js) for every view: home backplot, toolpath pages, practice parts, assemblies, How to select
  - Studio lighting (room environment + ACES tone mapping): parts read as machined metal, with a soft contact shadow under them
  - A real fluted carbide end mill (coated flutes, chrome shank) that spins as it runs the path; ball, chamfer and drill tips too
  - Toolpaths in proper thick lines: faint full path, bright trail, dashed amber rapids; selected features glow blue, hovered ones amber
  - Spring camera moves for Top / Front / Right / Iso / Fit, a one-time fly-in on the home backplot, a spring explode in "Where it goes"
  - Frosted, theme-aware view toolbar, gnomon and hints; 3D backgrounds follow light and dark
- Much less lag: views draw only when something changes (they used to redraw 60 times a second forever), stop when off-screen or the tab is hidden, cap the pixel ratio, drop resolution on a slow GPU, and hover picking runs at most once per frame. The turntable eases to a stop after a few seconds
- 2D drawings: a drafting-grid well, machined-stock gradient with a light hatch, steel-gradient tools, rounded glowing toolpaths, cross-fade when you switch an option

## 1.17.0 — 2026-12-04

- Apple-style colours and materials, and the same design in light and dark
  - One token set per theme built on Apple's system colours: #f5f5f7 page and white cards in light, black page and #1c1c1e cards in dark, Apple blue for actions and focus, system green / orange / red / purple for status and toolpath families
  - Everything follows the theme now: the sidebar is a frosted material in both modes (it was always dark), the hero and toolpath "machine" panels, the 3D screens, the DRO, the quiz screens and the practice drawing wells are light in light mode and dark in dark mode
  - Flat pill buttons and segmented controls that press down the moment you touch them
  - Spring motion (critically damped, like iOS) for page entry, cards and buttons; cross-fades only when reduced motion is on
  - Switching theme cross-fades the whole page instead of flashing
  - Size-specific tracking on titles, larger corner radii, a soft edge under the sticky toolpath tabs instead of a hard line
  - Respects reduced transparency (solid bars, no blur) and increased contrast (stronger borders)

## 1.16.0 — 2026-12-04

- New look across the whole app (css/premium.css on top of app.css)
  - Calmer page: the blue drafting grid is gone; there's a faint dot grid at the top of each page and a soft light from the top corner
  - Real depth: white cards with soft shadows, larger radii, one button system (blue primary, green cycle start, quiet ghost), focus rings, hover lift with a cursor spotlight on every card
  - The sidebar is a dark machine panel in both themes, with a glowing marker on the current page; frosted top bar and tab bar on phones
  - Pages rise in on open, card grids cascade in as they scroll into view, counters count up. All of it switches off with reduced motion
- Fix a problem: area tiles with icons and counts, a search box, and a two-pane layout (problems on the left, causes on the right as numbered steps with links to the exact field); on phones the causes open under the card
- Test yourself: grouped by family with toolpath icons, a score ring on every card and your overall progress at the top
- Glossary: searchable cards, A–Z jump bar, English-first or French-first, and the drawings open right inside the card
- Speeds & feeds: a live top view of the cut (engaged arc and chip) and a spindle gauge showing the rpm you run against what the material wants and the machine max
- Practice parts: drawings shown on small control screens; Home and Tools pages use icon cards

## 1.15.0 — 2026-12-04

- New section: All things tools (#/tooling), in the menu under Speeds & feeds and on the Tools page
  - 20 Mastercam tool types (flat, bull, ball, chamfer, spot, centre drill, drill, tap, reamer, boring bar, counterbore, countersink, face mill, slot/disc, dovetail, lollipop, tapered, engraving, thread mill, corner rounding), each with a to-scale drawing that redraws as you type, dimensioned with the Mastercam field names
  - Standard sizes (DIN 6527, DIN 6537, DIN 338, DIN 371/376, DIN 333…) one click away, and "What to type in Mastercam": the three Define Tool pages filled in, with speed, feed, plunge, retract and coolant for the part material, tool material and machine max rpm you pick
  - Cutting data for every job the tool does, and the same job across steel, stainless, cast iron, aluminium, titanium, Inconel, hardened steel and plastics
  - Reference shelf: building a tool and its holder (gauge length, stick-out), threads and tap drills with a thread profile, screw holes (ISO 273, DIN 974-1, ISO 10642) with sections, ISO 286 fits with tolerance bands, holders/tapers/ER collets with a deflection chart, an ISO 1832 insert-code decoder, tool materials and coatings, a cutting-data table and rules of thumb
- Speeds & feeds helper knows every tool type and HSS / HSS-Co as well as carbide

## 1.14.1 — 2026-12-04

- Dog tag practice job: the engraving now reads CADTEACH instead of a personal name, so it makes sense for everyone (model, STEP, drawing and write-up updated)

## 1.14.0 — 2026-12-02

- Pages use the whole screen: the content now stretches with the window (about 4% margin each side) instead of stopping at 1240 px; running text still keeps a readable line length
- Every practice part has a Tool list: each tool numbered in the order it's called, the toolpaths it runs, and starting Vc, rpm, fz (chip thinning included), feed, ap × ae for the part's real material, capped at the machine's spindle max. Drills, taps and reamers get feed per rev. "Tweak ›" opens the exact numbers in Speeds & feeds
- Speeds & feeds takes a full tool in the address: #/tools/feeds/<material>/<Ø>/<flutes>/<ae %>/<ap>/<Vc>/<fz>

## 1.13.2 — 2026-12-02

- The sidebar can hide: the panel button next to the logo (or the [ key) tucks it away and gives the page the full width; the Menu button at the top left (or [ again) brings it back. Remembered on this device; on phones and tablets nothing changes (they already use the top and bottom bars)

## 1.13.1 — 2026-12-02

- Livelier wording all over: the home page, the Practice, Fix a problem, Speeds & feeds, G-code, quiz, glossary and Saved intros, buttons and empty screens, the group and toolpath summaries
- The first 15 practice parts have real names now (Fixture locating block, Pipe flange DN50, Avionics box cover, Indexing cam plate, Chuck scroll plate…) and every shop job got a new write-up: what the part does and what makes it tricky
- Job pages: "How we'd program it", "Peek at our plan", "Before you hit Post"

## 1.13.0 — 2026-12-02

- Every shop job now says what it really is and shows **where it goes**: a 3D view of the part in its assembly (chainring on the crank spider, pulley on the motor shaft with its key, cover on the avionics box, rocker arm with pushrod and valve, mould plate on its guide pillars…), with the bolts and cap screws in its own holes. Explode it, or hide each mating part from the list
- **Real materials**: each job is made of what that part is really made of (Cr-V steel spanner, 42CrMo4 gear, cam and rocker arm, Inconel 718 turbine disc and fir-tree coupon, Al-Li 2050 wing rib, 304 stainless dog tag, 2618 compressor backplate, P20 mould steel…), with why. One click opens Speeds & feeds already set to that material (#/tools/feeds/<material>)
- Cover plate: the small angled slot had sharp corners at both ends; now R3. The machining check was blind to closed pockets (it filled them in when slicing); fixed, all 68 parts re-checked: aircraft bracket pockets redrawn (no thin rib, no sharp tips), spar fitting pockets moved off the flange holes, compressor passages 10 deep with R3.2 ends, labyrinth grooves 3.2 wide for a Ø3, rounded top corners on the lofted and ruled pockets

## 1.12.2 — 2026-12-02

- Practice parts made machinable with standard tools. A new check slices every part every 0.5 mm and tests whether a standard end mill (Ø3 to 9 deep, then Ø4…Ø20 at no more than 4×D) can reach every spot from the top, and flags walls under 1 mm. Everything it found is fixed:
  - every pocket now has corners sized to a standard cutter (R3 where the shape allows) and every outside profile has inside corners of at least R5, so a Ø10 goes round it: no more sharp joins on the bottle opener, spanner, phone stand, rocker arm and the rest
  - open pockets and slots run past the part edge, so no knife-edge horns are left where they leave the part
  - heat sink slots 6 wide × 18 deep (Ø6), fan seat squared to the fins; isogrid, robot link and compressor corners sized to their depth; gear and chainring roots sized to a Ø4 / Ø3
  - Part 12: two edge horns removed; Part 15: the spiral now opens into the centre pocket instead of leaving a wall under 1 mm; Part 13's job card says how to cut its 40 mm toothed rim (flip, or Ø6 long reach)

## 1.12.1 — 2026-12-02

- Every practice part checked for 3-axis machining from the top (a new script tests reach from above, sharp inside corners, small radii and tool reach) and fixed where it failed:
  - inside corners that had no radius: spanner jaw (R2) and hex (R1.5), keyways in the pulley and gear (full-radius ends), cable comb slots, chainring and gear tooth roots, rocker fork slot, volute channel, FBM open pocket, compressor passages, Part 1 open step (R4)
  - parts that could not be reached from the top: the ramped ball groove was a closed tunnel (now the real ball-end track), the cross-hole block had a hidden side slot (now a slot from the top the drill breaks into), the mouse cavity and the twisted pocket had slight undercuts
  - long reach eased: gear and fir-tree coupon now 12 thick with R1.6 / R1.5 roots, heat sink slots 4 wide × 20 deep (fins 3 thick), isogrid 20 deep with R3 corners and 2 mm ribs, robot link and compressor corners R3 / R2.5

## 1.12.0 — 2026-12-02

- Practice parts rebuilt. "Shop jobs" replaces Complete 2D jobs: 40 parts, 10 per level, each a STEP solid with a top-view drawing, lettered features, a live 3D view, the full viewer (section, edit model) and a suggested program. 25 new ones modelled for it: bottle opener, 13 mm spanner, phone stand, pulley, hex nut, coaster, cable comb, dog tag, chainring, drone arm, heat sink, gear-shift gate, spur gear, fir-tree coupon, lightened bracket, pump volute, rocker arm, robot link, reaction-wheel isogrid, wing spar fitting, mouse mould cavity, compressor backplate, labyrinth seal, topology-optimised bracket and a race car upright
- One toolpath at a time now covers all 26 toolpaths, a first part and a harder one each: 28 new parts for Engrave, Blend Mill, FBM Mill, Chamfer Drill, Advanced Drill, Process Hole, FBM Drill, Model Chamfer, Swept 2D / 3D, Revolved, Lofted, Ruled and Coons
- One work zero everywhere: centre of the part, Z0 on the finished top, in every STEP file, drawing, 3D view, viewer and job card (the 3D views of the STEP parts used the front-left corner)

## 1.11.2 — 2026-12-02

- Wheel-drag rotation fixed left/right: the model now follows the mouse both ways, as in Mastercam
- The 15 STEP parts are practice parts like the others: a "Jobs from a 3D model" section after Complete 2D jobs and One toolpath at a time, with the same cards (top-view drawing, level, toolpaths, material, STEP download) and the same job page (job card with a live 3D view, stock and section cut, lettered drawing, feature table with toolpaths, the job, the plan to reveal, checks before posting, previous / next). Levels redone from the number of operations
- Old part links (#/myparts/…) open the new job pages
- Whole-site pass (316 pages, desktop and phone): no errors, broken links or missing files; fixed the drawing pushing the job pages sideways on phones, the 3D view bar now sits along the bottom on phones, the view name is readable on dark views, tab names no longer show "(name to check)", the About page and home counts are up to date

## 1.11.1 — 2026-12-02

- Wheel-drag rotation now turns the model the right way round (it was reversed)
- Practice parts: every card has its own downloads (DXF and STEP on the practice jobs, STEP on your parts); the download-everything zip is gone. Your 15 parts come last, grouped Beginner → Expert like the other jobs, with their toolpaths and material
- Each of your 15 parts opens on a job card like the other practice parts (level, toolpaths, size, material, Download STEP, feature finder, full screen) with the 3D viewer below it in a machine screen, and previous / next part at the bottom
- The 3D viewer uses the CADteach look (Barlow, blue feed, amber selection, dark readout panel) and no longer has the Part 1–15 buttons: you pick the part on the Practice page
- The 15-parts feature finder lost its own Iso/Top/Front buttons: the Mastercam view bar does that

## 1.11.0 — 2026-12-02

- 3D views move like Mastercam: wheel-drag (middle button) rotates, Shift + wheel-drag pans, the wheel zooms at the cursor. Alt+1 Top, Alt+2 Front, Alt+5 Right, Alt+7 Isometric, Alt+F1 / F2 fit and unzoom, Alt+S shading, arrows rotate. A view bar on the right (Fit, Unzoom, Top, Front, Right, Iso, Shading), the gnomon and the view name in the corner, and the grey Mastercam background. Same everywhere: toolpath previews, How to select, practice parts and the part viewer
- Practice parts are one page: your 15 parts (3D viewer) and the practice drawings together, with a Download all parts button (every STEP and DXF in one zip) and a STEP download on each part
- The version you pick now decides which toolpaths you see: the home page, the left menu and Test yourself only list the toolpaths that exist in that version, and say which ones are hidden
- 7 more toolpaths: Chamfer Drill and Advanced Drill (2021+), Process Hole (2024+), FBM Drill, FBM Mill, Engrave and Blend Mill, each with its pages, a 3D preview and an interactive How to select (FBM has a Detect button)
- Glossary: 24 terms have a "Show it" drawing you can play with

## 1.10.2 — 2026-12-02

- How to select is easy to find: a blue "▶ How to select" button in every toolpath's header, the first entry under the toolpath in the left menu, and a highlighted first tab. Opening it scrolls straight to the drawing
- The Iso / Top / Front buttons only show in 3D

## 1.10.1 — 2026-12-01

- How to select: you can now select in 3D. Hover an edge and it lights up with its name; click it to pick it. Picked chains show thick in their colour with the green start point and the direction arrow; a wrong pick lights the right edge in green. Hidden edges behind the part cannot be picked, as in Mastercam
- Iso / Top / Front buttons in 3D, a closer starting view, and the app remembers whether you prefer 2D or 3D
- Wrong picks now also say what to pick instead

## 1.10.0 — 2026-12-01

- How to select now works like Mastercam: a function panel (Chaining with its modes and methods, Chain Options with region counts, Toolpath Hole Definition with the hole list, solid edge selection) beside a graphics window with the Mastercam background, gnomon and status bar. OK, Cancel and Reverse are on the panel; pressing OK too early tells you what is still missing
- After OK, the toolpath a correct selection gives is played on the part: feed in blue, rapids in yellow, the tool moving, built from your picks (start point and direction for Contour, the order you clicked the holes for Drill, the edges you picked for Model Chamfer). Play, pause, replay
- 2D / 3D switch: the part in 3D at any step, and the toolpath drawing itself in with the real tool shape (flat, ball, chamfer, drill, face mill), for all 19 toolpaths
- Your practice parts: the 3D viewer from the practice-parts chat, the same page: materials, lettered features, toolpath notes, X Y Z readout, section with the cut face, stock, wire, edges, labels and Edit model. Each feature now links to its toolpath and to How to select. The feature finder and suggested program are one click away

## 1.9.0 — 2026-11-30

How to select, and your own parts.

- "How to select" tab on all 19 toolpaths: a drawing you click on in the order Mastercam wants. Pick the chain, see the start point and the direction arrow, press Reverse, add islands, machining and avoidance regions, holes, solid edges, wireframe profiles in order. A wrong pick says why (the pocket floor edge for Model Chamfer, the bore for Drill, a chain picked the other way for Ruled and Lofted). Each one lists the real clicks in Mastercam 2025 and the traps
- "Your STEP parts": the 15 parts from the 2D PRACTICE folder in a 3D viewer (turn it, Iso/Top/Front/Right, a section slider that cuts the part at any Z, the stock box and work zero). Features are found on the solid: holes with their sizes and depths (tap drills and counterbores spotted), pockets, open steps, slots, the smallest inside corner and the biggest tool it allows, chamfers, spherical dishes and domes, engraving. Tap a feature to light it up and jump to its toolpath and how to select it. A suggested program in machining order, with tools, comes with every part, and the STEP file downloads
- Scripts to redo the analysis for new STEP files: scripts/analyse-step.py and scripts/gen-step-parts.py

## 1.8.1 — 2026-11-30

- Updates show straight away: the offline cache now loads pages and code fresh from the network when online (it used to serve the saved copy first, so a new version, like the 1.8.0 toolpaths, only appeared after reloading twice). When a new version takes over, the app reloads itself once. Offline use is unchanged

## 1.8.0 — 2026-11-24

3D shapes from the 2D tab: the toolpaths under Toolpaths → 2D that cut in 3D.

- 7 new toolpaths in a new family, "3D shapes from the 2D tab": Model Chamfer, and the wireframe toolpaths Swept 2D, Swept 3D, Revolved, Lofted, Ruled and Coons. Each has its summary, when to use it and when not, how to chain it, its parameters with mistakes, and an animated 3D preview you can rotate (ball and chamfer tools are drawn with their real shape)
- 19 new interactive visuals: ball stepover and scallop height (worked out live), cut tolerance and program size, zigzag vs one way, along vs across, compensation to the surface, ball / bull nose / flat on a curved shape (drop-cutter simulation showing the material left), Swept 2D profiles, Swept 3D guides, Revolved axis / sweep / direction, Lofted and Ruled start points, Ruled cutting methods, Coons patches, and for Model Chamfer: edge picked, width vs tool, tip offset next to a floor, holder next to a wall
- Field names on these pages come from shop use, not from screenshots: the uncertain ones say "(name to check)"
- Versions: Model Chamfer is marked as new in 2019 (to check), and the 2026 note that the wireframe toolpaths also come to Mill-Turn

## 1.7.0 — 2026-11-02

Mastercam 2018 to 2026, and an interactive drawing for everything.

- Version picker now covers 2018–2026. Pick yours and every toolpath and CAD page marks what is not in your version, what sat or worked differently, and what came later; each field has a version history. A new Versions page has a timeline you can scrub, a "which version has what" matrix and a from → to upgrade list. 73 changes, written in our own words from Mastercam's What's New documents (sources listed on the page; items from short summaries are marked "to check")
- Every one of the 379 toolpath fields and all 108 CAD functions now has an interactive visual: 37 new toolpath visuals (tool and offsets, speeds and feeds, coolant, plunge/retract, spindle direction, subprograms, oscillate, gouge check, tabs, skip pockets, hole picking, dwell, thread allowance and leads…) and 62 new CAD visuals (Z depth, levels, AutoCursor, solids, model prep, surfaces, meshes, analyze, managers, stock setup, post…)
- Drag across any drawing to change its main value, or tap it to step through the options
- Practice drawings and feature tables are linked: point at a feature or a row and both light up
- New field: Maximum engagement (Dynamic Mill and Facing, 2024+)
- Corrections: Break Through moved to the Linking page in 2024, not 2025

## 1.6.0 — 2026-11-02

Reference pass: everything checked again, more visuals, real 3D models, and practice parts that are harder for the right reasons.

- 21 new practice parts (48 in all). Every toolpath now has a first part and a harder one (open pockets, T-slots, stepped walls, three floor levels, angled channels, deep holes, stepped bores, bores in steel, a thread on a boss), plus 3 more Beginner, 4 more Intermediate, 3 more Advanced and 2 more Expert jobs (thin-wall housing, titanium valve body). Harder now means tighter walls, stepped islands, mixed depths, angled features and awkward setups, not just more holes
- A STEP model for every part (true arcs, built with CadQuery). Mastercam opens STEP directly, so this replaces a native .mcam file
- Drawings: ordinate dimensions from the work zero, overall sizes, scaled bubbles; Print job card button
- Part geometry engine rewritten on polygon booleans, so stepped walls, islands inside pockets and channels through walls come out right in 3D, DXF and STEP
- 14 new parameter visuals: Keep tool down, Tapered walls, Line/arc filtering, Edge vs centre feed on arcs (Override arc feed, Tool edge feed), Tab motion, Entry fails Plunge/Skip, Thin wall, Island facing, Peel Mill single-chain alignment, Hole sort, Start angle, Thread pitch and diameters, Move between cuts, Lead-in position options
- Corrections: Dynamic Mill depth-cut order "By region" explained properly; Area Mill direction visual; Dynamic toolpath menu paths; Drill "Top of Stock" no longer talks about depth cuts and says what Incremental is measured from
- Practice list marks each single-toolpath part as "first" or "harder"
- STEP files are not precached by the offline service worker (DXF still are)

## 1.5.0 — 2026-11-02

More and harder practice parts, plus fixes from a 10-person tester panel (simulated users: trainee, senior programmer, instructor, SolidWorks engineer, shop owner, student, older machinist, UX designer, Fusion user, aerospace methods engineer).

- 12 new complete jobs (27 practice parts in all): 3 more Beginner (Name tag, Spacer block, Clamp bar in mild steel), 2 more Intermediate (Motor mount plate, Pump cover in 316L), 3 Advanced (Gearbox side plate, Robot gripper finger, Indexing plate) and 4 Expert (Cross-drilled manifold, Mould insert with stepped islands, Lightened aerospace rib, Fixture base plate)
- Part geometry: angled and L-shaped profiles with corner radii, round parts, rotated features, channels in X and Y, islands at different heights, toe-clamp setups in 3D; cleaner 3D edges
- Every part's feature table now gives positions (X, Y from the work zero) and depths
- Process corrections from the expert testers: no more slots cut with a tool the same width as the slot; 3-flute HEM tools for aluminium; Ø8 instead of Ø10 in narrow channels and R5 pockets; the aerospace rib check no longer says Verify shows deflection; boring-head fallback noted for H7 / Ra 0.8 bores; Op 2 stated where the part needs a second setup; facing pass counts corrected; "Spot D" wording clarified
- Quizzes: new questions about problems at the machine ("Chatter on walls: which field would you check?") and choosing the toolpath for a real job feature; fixed broken masked sentences
- Practice is in the phone bottom bar; Practice parts and Design (CAD) are on the home page and at the top of the sidebar; Saved moved to Tools
- Larger-text button (A+) and darker grey text; dimmed screenshots in dark mode
- Beating the target cycle time now celebrates; cycle time box accepts any decimal and Enter
- Design (CAD): new "Coming from SolidWorks, Fusion or Inventor" map; search finds CAD terms first and shows shared fields (Feed Plane, Depth…) once instead of twelve times
- The sidebar no longer jumps while you use it

## 1.4.0 — 2026-11-01

Practice parts and the CAD side of Mastercam.

- Practice parts: 12 small parts (one per toolpath) and 3 complete 2D jobs (Bracket plate, Manifold block, Housing cover) that use all 12 toolpaths
  - each with a job card: machine, material, stock, workholding, tolerances, tools in the magazine, quantity and a target cycle time
  - a 3D preview of the part in its vise or on a vacuum table, with the stock as a ghost and the work zero shown
  - downloads: DXF (opens in Mastercam, one level per feature with its depth), STL of the part, drawing as SVG
  - a suggested plan (hidden until you want it) linked to the toolpath pages, checks before posting, and a box to log your own cycle time against the target
- Design (CAD): every ribbon tab of Mastercam 2025 (Wireframe, Transform, Solids, Model Prep, Surfaces, Mesh, Drafting, Home, View, Machine) plus a "Start here" page on planes, levels, chaining and snaps
  - 107 functions, with real ribbon and function-panel screenshots from Mastercam 2025
  - 18 new interactive visuals: line, arc and circle methods, rectangular shapes, polygon flat/corner, bolt circle, trim, fillet, chamfer, offset, translate/rotate/mirror/scale, array, planes, chaining, solid extrude, push-pull, dimensions, surfaces
  - "Draw your first part": the Bracket plate drawn from nothing in 8 steps
- Search covers CAD functions and practice parts

## 1.3.0 — 2026-11-01

More fun to walk into.

- Machine-screen look: the home page and every toolpath open on a dark control panel, with the 3D backplot as the screen and a live DRO under it (X Y Z, F or RAPID, S, tool and the current program block, ticking as the tool moves)
- A colour per toolpath family (Standard blue, Dynamic teal, Holes violet) on tiles, headers, navigation and the first-part path
- "Test yourself": an 8-question quiz on every toolpath, built from its own fields, with instant answers, a link to read more, a score ring and your best score
- Progress: pages you have opened show as a ring on each tile and a meter on each toolpath
- "Program a first part": Facing → Dynamic Mill → Contour → Pocket → Drill, in machining order
- Drafting-grid background; toolpath icons draw themselves on hover

## 1.2.1 — 2026-11-01

Fixes from an 8-person tester panel (simulated users: junior programmer, operator, instructor, student, shop owner, sceptic, older machinist, designer):

- Engagement angle drawing now matches Mastercam's Angle field and the calculator (10% = 37°, 25% = 60°): contact only on the leading side, feed along the wall
- Wear comp explanation: positive D moves the tool away from the part (outside bigger, holes smaller); full radius in D with Wear = offset twice
- Lead In/Out visual: Tangent and Perpendicular now differ, defaults match Mastercam (100% / 100% / 90°)
- New Climb/Conventional visual for Dynamic and Pocket (no G41/G42 there)
- Compensation "typical" no longer contradicts the advice; visual defaults match the text (facing overlaps, compensation type)
- 3D previews no longer capture page scrolling (wheel passes through; on touch one finger scrolls, two rotate)
- Screenshot zoom: full-screen on phones at native size with scrolling; Close no longer covers the image
- Search ranks the toolpath name (e.g. "pocket stepover"), lands on the parameter even while visuals load; toolpath name shown in the sticky tab bar
- Speeds & feeds: real inch sizes (fractions), SFM rounded, HEM note for titanium/stainless/hardened, clearer fz labels, tidier result grid
- G-code explainer: warns on G43 H that doesn't match the tool, understands G187 P/E; sample shows two warnings
- Troubleshooting: new "Tool breaks in the middle of the cut", more causes for corner gouges
- Finish passes drawn in green everywhere (amber = rapid only); bigger labels in drawings; better grey text contrast

## 1.2.0 — 2026-11-01

- Sharp, full-resolution Mastercam 2025 dialog screenshots (42 pages) replace the blurry ones
- All 12 toolpaths now checked field by field against Mastercam 2025, including Facing, Slot Mill, Area Mill, Dynamic Contour, Peel Mill, Circle Mill, Helix Bore and Thread Mill (real fields and defaults, e.g. Dynamic Contour's Contour Wall page, Thread Mill Lead In/Out, Circle Mill helix 10–45%)
- Speeds & feeds: 42 materials in ISO groups (aluminium-lithium, Invar, Monel, PTFE, polycarbonate…), suggested Vc and fz by diameter, material filter box
- Fixes from a 400-user swarm test: "Copy link" no longer opens a browser pop-up when the clipboard is blocked; bigger tap targets (filters, sliders, breadcrumb, links)

## 1.1.0 — 2026-11-01

Visuals first, checked against a real Mastercam 2025 install.

- Each parameter now shows its visual right next to it; "when to change it" stays short and the common mistakes fold away
- Real Mastercam 2025 dialog screenshots on every page that was checked (tap to enlarge)
- 14 new interactive visuals: contour types, pocket types, all 8 pocket cutting methods, entry types, Chain Options regions, dynamic motion, rest material, depth cut order, tip/center, corner rounding, finish at final/all depths, open-contour extension, tolerance, fine-bore shift
- Clearer existing visuals: compensation side, depth cuts (pocket section), stock to leave
- Content corrected to match the 2025 dialogs: Break Through moved to Linking Parameters; Drill Tip Comp on Linking; real drill cycle names; Dynamic Mill pages (Chain Options, Stock, Corner Pretreatment, Entry Motion under Linking, Finish Passes); new fields like Internal corner rounding radius, Spring passes, Tab Cutoff, Coolant page; template defaults (feed plane 10, retract 25, lead line and arc 100%, pocket entry fails → Plunge)
- Toggle buttons in visuals are easier to tap on phones
- English only for now (French interface hidden until the translation pass)

## 1.0.0 — 2026-11-01

First release: Mastercam 2025, 2D mill.

- 12 toolpaths with their dialog pages and parameters (EN + FR names)
- What's new in Mastercam 2025 for 2D mill (Finish Passes on Dynamic/Area Mill, Thread Mill options)
- 19 interactive parameter visuals, 3D toolpath previews
- Fix a problem (16 symptoms), speeds & feeds with chip thinning, G-code explainer
- Search, EN/FR interface, dark mode, bookmarks, notes, export/import, "checked" markers
- Responsive from phone to desktop, offline-capable PWA
