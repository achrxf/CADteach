"""Practice jobs 16+ (beginner to expert). Work zero: centre of the part, Z0 on top."""
import math
from lib import *

J = []


def job(n, name, level, mat, blurb, **kw):
    p = Part(n, name, level, mat, blurb, **kw); J.append(p); return p


def outline_prism(sk, z_top, z_bot, r=5):
    """Part outline with its inside corners rounded to r (a Ø10 profile tool fits everywhere)."""
    fs = [g for f in sk_faces(sk) for g in round_face(f, r, 'close')]
    sols = [face_prism(f, z_top, z_bot) for f in fs]
    return union(sols) if len(sols) > 1 else sols[0]


def blank(sk, H, r=5):
    """Stock-size block round an outline sketch, and the outline solid."""
    o = outline_prism(sk, 0, -H, r); b = o.BoundingBox()
    return W('XY').box(b.xlen, b.ylen, H, centered=(True, True, False)).translate(((b.xmin + b.xmax) / 2, (b.ymin + b.ymax) / 2, -H)).val(), o


def outside(p, sk, H, how, at, what='Outside profile', tabs=False, r=5):
    b, o = blank(sk, H, r)
    p.body(b)
    p.cut(what + (', through (leave tabs)' if tabs else ''), how, b.cut(outline_prism(sk, UP, -H - 1, r)), at=at)
    return p


def teeth(n, r_tip, r_root, frac=0.42):
    pts = []
    for k in range(n):
        a = 2 * math.pi * k / n; s = 2 * math.pi / n
        for t, r in ((0, r_root), (0.5 - frac / 2 - 0.08, r_root), (0.5 - frac / 2, r_tip), (0.5 + frac / 2, r_tip), (0.5 + frac / 2 + 0.08, r_root)):
            pts.append((r * math.cos(a + t * s), r * math.sin(a + t * s)))
    return pts


def hexagon(af, x=0, y=0, a0=30):
    r = af / math.sqrt(3)
    return [(x + r * math.cos(math.radians(a0 + 60 * k)), y + r * math.sin(math.radians(a0 + 60 * k))) for k in range(6)]


def star(n, ro, ri, a0=90):
    return [((ro if k % 2 == 0 else ri) * math.cos(math.radians(a0 + 180 * k / n)), (ro if k % 2 == 0 else ri) * math.sin(math.radians(a0 + 180 * k / n))) for k in range(2 * n)]


# ------------------------------------------------------------------ beginner
p = job(16, 'Bottle opener', 'beginner', 'Al 6061-T6', 'A 6 mm key-ring opener: profile it, cut the mouth, drill the ring hole, engrave the handle. Your first whole part, and a useful one.')
sk = safe(lambda: cq.Sketch().push([(-38, 0)]).circle(22).push([(12, 0)]).rect(84, 28), 6)
outside(p, sk, 6, 'Contour — 2 depth cuts + tabs', (54, 0, -3), tabs=True)
p.cut('Opener mouth 24 × 12 R4, through', 'Pocket (or Contour, Ø6 end mill)', cut_from(sk_rrect(24, 12, 4, -40, 6), 0, 7))
p.cut('Key-ring hole Ø6', 'Drill — Ø6 drill', holes([(46, 0)], 6, 7), kind='hole')
p.cut('“OPEN ME” 0.3 deep', 'Engrave (60° engraver)', text_cut('OPEN ME', 9, 8, 0), at=(8, 0, 0))

p = job(17, 'Combination spanner 13', 'beginner', '31CrV3 chrome-vanadium steel', 'A real 13 mm spanner: open jaw at one end, hex ring at the other, a lightening slot in the handle. Fits an M8 bolt when you’re done.')
sk = safe(lambda: cq.Sketch().push([(-58, 0)]).circle(17).push([(58, 0)]).circle(16).push([(0, 0)]).rect(110, 16), 4)
outside(p, sk, 6, 'Contour — Ø10 end mill, 2 depth cuts', (0, -8, -3))
p.cut('Open jaw 13 A/F, R3 in the corners', 'Contour (Ø6 end mill) — open chain', cut_from(sk_rrect(34, 13, 2, -72, 0, 0), 0, 7))
p.cut('Hex ring 13 A/F, R1.5 corners, through', 'Pocket (Ø6) + Contour Remachining (Ø3) for the corners', cut_from(sk_poly(hexagon(13, 58, 0), 1.5), 0, 7))
p.cut('Lightening slot 56 × 6, 2 deep', 'Slot Mill', cut_from(sk_slot(-26, 0, 26, 0, 6), 0, 2))
p.cut('“13” on the handle', 'Engrave', text_cut('13', 6, 36, 0), at=(36, 0, 0))

p = job(18, 'Phone stand', 'beginner', 'Al 6061-T6', 'Sits on your desk and holds your phone at a nice angle: an angled slot, a cable cut-out and four pockets for rubber feet.')
pts = [(-45, -35), (45, -35), (30, 35), (-30, 35)]
outside(p, sk_poly(pts, 8), 10, 'Contour — Ø10 end mill', (0, -35, -5))
p.cut('Phone slot 11 wide, 6 deep, at 10°', 'Slot Mill', cut_from(sk_slot(-30, 2, 30, 12, 11), 0, 6))
p.cut('Cable cut-out R8, through', 'Contour (open chain)', cut_from(sk_rrect(16, 30, 7, 0, -32), 0, 11))
p.cut('4 × feet pockets Ø10 × 1.5', 'Circle Mill (or Pocket)', [cut_from(sk_circle(10, x, y), 0, 1.5) for x, y in ((-32, -26), (32, -26), (-20, 26), (20, 26))])
p.cut('Logo ring Ø18, 0.5 deep', 'Contour — Ø2 end mill, comp Off', cut_from(cq.Sketch().circle(9).circle(8, mode='s'), 0, 0.5) if False else cut_from(cq.Sketch().push([(0, -14)]).circle(9).push([(0, -14)]).circle(7.8, mode='s'), 0, 0.5))

p = job(19, 'Pulley disc', 'beginner', 'Al 6082-T6', 'Keyed on a motor shaft, drives a belt: a bore with a keyway, six lightening holes and a spot face round the hub.', )
p.round = True
outside(p, sk_circle(80), 20, 'Contour — Ø12 end mill, 3 depth cuts', (40, 0, -10))
p.cut('Bore Ø20 H7, through', 'Helix Bore + Contour finish (or bore bar)', holes([(0, 0)], 20, 21), kind='hole')
p.cut('Keyway 6 wide to 22.8, full-radius end, through', 'Contour (Ø5 end mill) — open chain; the key gets a matching radius', cut_from(sk_slot(0, 8, 0, 9.8, 6), 0, 21), at=(0, 12, 0))
p.cut('6 × Ø14 on PCD 52, through', 'Circle Mill (Ø10 end mill)', holes(bolt_circle(6, 26, 30), 14, 21), kind='hole')
p.cut('Hub spot face Ø36, 1 deep', 'Pocket — island (the bore) left alone', cut_from(sk_circle(36), 0, 1), at=(0, -14, -1))

p = job(20, 'Hex coupling nut', 'beginner', 'C45 steel', 'Joins two M16 threaded rods: profile the hexagon, thread-mill the M16, counterbore the top and engrave the size on a flat.')
outside(p, sk_poly(hexagon(36), 0.5), 25, 'Contour — Ø12 end mill, full depth with Multi passes', (18, 0, -12))
p.cut('M16 × 2, through', 'Drill Ø14 + Thread Mill (internal, climb)', holes([(0, 0)], 14, 26), kind='hole')
p.cut('Counterbore Ø24 × 3', 'Circle Mill', cut_from(sk_circle(24), 0, 3), at=(9, 0, -3))
p.cut('“M16” on a flat corner', 'Engrave', text_cut('M16', 4, 0, -14), at=(0, -14, 0))

p = job(21, 'Compass rose coaster', 'beginner', 'POM (acetal)', 'A Ø100 coaster in acetal: an 8-point star pocket, a ring groove to catch the drips and four drain holes.')
p.round = True
outside(p, sk_circle(100), 8, 'Contour — Ø10 end mill, sharp tool for POM', (50, 0, -4))
p.cut('8-point star, 1.5 deep', 'Pocket — Ø2 end mill for the points (R1)', cut_from(sk_poly(star(8, 34, 14), 1.0), 0, 1.5), at=(0, 20, -1.5))
p.cut('Ring groove Ø80, 2 wide × 1', 'Contour — Ø2 end mill, comp Off', cut_from(cq.Sketch().circle(41).circle(39, mode='s'), 0, 1), at=(40, 0, -1))
p.cut('4 × Ø4 drain holes', 'Drill', holes(bolt_circle(4, 44, 45), 4, 9), kind='hole')

p = job(22, 'Cable comb', 'beginner', 'Al 6061-T6', 'Screws under your desk and keeps eight cables in line: open slots and counterbored mounting holes. Ten minutes on the machine, a tidy desk for years.')
outside(p, sk_rrect(120, 30, 5), 10, 'Contour — Ø10 end mill', (0, -15, -5))
p.cut('8 × open slots 6.4 wide, round bottom', 'Slot Mill (Ø6) — or Contour, open chain', [cut_from(sk_slot(x, 1.2, x, 20, 6.4), 0, 11) for x in range(-42, 43, 12)], at=(0, 4, -5))
p.cut('2 × Ø5.5 through, c’bore Ø10 × 5.5', 'Drill + Circle Mill', holes([(-52, -8), (52, -8)], 5.5, 11) + [cut_from(sk_circle(10, x, -8), 0, 5.5) for x in (-52, 52)], kind='hole')

p = job(23, 'Dog tag', 'beginner', 'Stainless 304', 'A stainless tag on a ball chain: a notch, a chain hole and CADTEACH engraved in a recessed panel. Swap in your own name once it runs.')
pts = [(-30, -18), (30, -18), (30, 12), (24, 18), (-24, 18), (-30, 12)]
outside(p, sk_poly(pts, 4), 4, 'Contour — Ø6 end mill + tabs', (30, 0, -2), tabs=True)
p.cut('Chain hole Ø5', 'Drill', holes([(-22, 10)], 5, 5), kind='hole')
p.cut('Recessed panel 40 × 18, 0.5 deep', 'Pocket — Ø6 end mill, finish pass', cut_from(sk_rrect(40, 18, 3, 4, -4), 0, 0.5))
p.cut('“CADTEACH” in the panel', 'Engrave (V tool) — from the panel floor', text_cut('CADTEACH', 5, 4, -4, 0.3, -0.5), at=(4, -4, -0.5))

# ------------------------------------------------------------------ intermediate
p = job(24, 'Bicycle chainring 34T', 'intermediate', 'Al 7075-T6', 'Bolts to a bike crank: 34 teeth, a five-arm spider with curved windows and five bolt holes. Get the tooth roots right or the chain jumps.')
p.round = True; p.noclean = True
outside(p, sk_poly(teeth(34, 74, 68.5), 1.6), 6, 'Contour — Ø3 end mill in the tooth roots (R1.6), 2 depth cuts', (74, 0, -3), r=1.6)
win = [(24 * math.cos(math.radians(a)), 24 * math.sin(math.radians(a))) for a in (-20, 20)] + [(48 * math.cos(math.radians(a)), 48 * math.sin(math.radians(a))) for a in (24, 0, -24)]
p.cut('5 × spider windows, through', 'Dynamic Mill (Ø6) + Contour finish', [cut_from(sk_poly([(x * math.cos(math.radians(72 * k + 36)) - y * math.sin(math.radians(72 * k + 36)), x * math.sin(math.radians(72 * k + 36)) + y * math.cos(math.radians(72 * k + 36))) for x, y in [win[0], win[4], win[3], win[2], win[1]]], 5), 0, 7) for k in range(5)], at=(32, 23, -3))
p.cut('5 × Ø10.5 bolt holes on PCD 110', 'Drill + Circle Mill (chamfer both sides)', holes(bolt_circle(5, 55, 0), 10.5, 7), kind='hole')
p.cut('Centre Ø40, through', 'Helix Bore + Contour', holes([(0, 0)], 40, 7), kind='hole')
p.cut('Step for the crank, Ø64 × 2', 'Pocket — island = the arms', cut_from(cq.Sketch().circle(32).circle(20, mode='s'), 0, 2), at=(0, -26, -2))

p = job(25, 'Drone motor arm', 'intermediate', 'Al 7075-T6', 'Holds a motor out at the end of a racing drone: the motor pad and its hole pattern, frame holes and triangular lightening windows. Light, stiff, crash-proof.')
pts = [(-70, -9), (54, -17), (54, 17), (-70, 9)]
sk = safe(lambda: cq.Sketch().polygon(pts + [pts[0]]).push([(54, 0)]).circle(17), 3)
outside(p, sk, 8, 'Contour — Ø6 end mill + tabs', (-70, 0, -4), tabs=True)
p.cut('Motor pad 30 × 30, 1 deep', 'Facing (Ø16) or Pocket', cut_from(sk_circle(30, 54, 0), 0, 1), at=(54, -11, -1))
p.cut('Centre Ø8 + 4 × M3 on 16/19', 'Drill (Ø2.5) + Tap, Circle Mill Ø8', holes([(54, 0)], 8, 9) + holes([(54 + 8, 9.5), (54 - 8, 9.5), (54 + 9.5, -8), (54 - 9.5, -8)], 2.5, 9), kind='hole')
tri = lambda x, s: [(x, -s * 5), (x + 26, -s * 6), (x + 13, s * 5)] if s > 0 else [(x, 5), (x + 26, 6), (x + 13, -5)]
p.cut('4 × triangular windows, through', 'Pocket (Ø4 end mill) — or Dynamic Mill', [cut_from(sk_poly(t, 1.5), 0, 9) for t in ([(-58, -5), (-34, -5), (-46, 5)], [(-42, 5.5), (-18, 5.5), (-30, -5.5)], [(-26, -6), (-2, -6), (-14, 6)], [(-10, 6.5), (14, 6.5), (2, -6.5)])], at=(-30, 0, -4))
p.cut('2 × M3 frame holes + slot 3.2 × 12', 'Drill + Slot Mill', holes([(-64, 0)], 2.5, 9) + [cut_from(sk_slot(-56, 0, -44, 0, 3.2), 0, 9)], kind='hole')

p = job(26, 'CPU heat sink', 'intermediate', 'Al 6063-T5', 'Pulls the heat out of a CPU: eight slots leave the fins, a seat for the fan on top, counterbored screw holes underneath.')
outside(p, sk_rrect(80, 80, 3), 30, 'Contour — Ø12 end mill', (40, 0, -15))
p.cut('8 × fin slots 6 wide × 18 deep (fins 3 thick)', 'Slot Mill (Ø6) — depth cuts, climb', [cut_from(sk_rrect(6, 100, 0, -31.5 + 9 * k, 0), 0, 18) for k in range(8)], at=(0, 0, -18))
p.cut('Fan seat 63 × 63 R3, 4 deep across the fins', 'Pocket (Ø12) — interrupted cut', cut_from(sk_rrect(63, 63, 3), 0, 4, r=3), at=(0, -24, -4))
p.cut('4 × M3 c’bore from the base side', 'Drill + Circle Mill (flip the part)', holes([(-35, -35), (35, -35), (-35, 35), (35, 35)], 3.4, 31), kind='hole')

p = job(27, 'Gear-shift gate plate', 'intermediate', 'Al 6061-T6', 'The H-pattern gate a gear lever runs in: a 10 mm channel through the plate, counterbored holes and the gear numbers engraved.')
outside(p, sk_rrect(110, 80, 10), 10, 'Contour — Ø10 end mill', (0, -40, -5))
gate = [sk_slot(-30, -20, -30, 20, 10.5), sk_slot(0, -20, 0, 20, 10.5), sk_slot(30, -20, 30, 20, 10.5), sk_slot(-30, 0, 30, 0, 10.5)]
p.cut('H-gate channel 10.5 wide, through', 'Slot Mill (Ø8) + Contour finish — one chain round the whole gate', [cut_from(s, 0, 11) for s in gate], at=(0, 0, -5))
p.cut('Chamfer ring round the gate, 1 deep', 'Pocket — 3 mm band around the gate', [cut_from(sk_slot(x, -20, x, 20, 14), 0, 1) for x in (-30, 0, 30)] + [cut_from(sk_slot(-30, 0, 30, 0, 14), 0, 1)], at=(15, 0, -1))
p.cut('4 × M5 c’bore Ø10 × 5.5', 'Drill + Circle Mill', holes([(-46, -30), (46, -30), (-46, 30), (46, 30)], 5.5, 11) + [cut_from(sk_circle(10, x, y), 0, 5.5) for x, y in ((-46, -30), (46, -30), (-46, 30), (46, 30))], kind='hole')
p.cut('Gear numbers 1–6 and R', 'Engrave', [text_cut(t, 5, x, y) for t, x, y in (('1', -30, 31), ('2', -30, -31), ('3', 0, 31), ('4', 0, -31), ('5', 30, 31), ('6', 30, -31))], at=(-30, 31, 0))

# ------------------------------------------------------------------ advanced
def spiral(r0, r1, a0, a1, n=48, cx=0, cy=0):
    return [(cx + (r0 + (r1 - r0) * k / n) * math.cos(a0 + (a1 - a0) * k / n), cy + (r0 + (r1 - r0) * k / n) * math.sin(a0 + (a1 - a0) * k / n)) for k in range(n + 1)]


p = job(28, 'Spur gear 24T m4', 'advanced', '42CrMo4 +QT', 'A 24-tooth gear keyed on a Ø25 shaft: the teeth, a bore with keyway, a recessed web and four lightening holes.')
p.round = True
outside(p, sk_poly(teeth(24, 52, 43, 0.44), 2.1), 12, 'Contour — Ø4 end mill in the roots (R2.1), depth cuts + finish pass', (52, 0, -6), r=2.1)
p.cut('Web recess Ø78 / Ø42, 6 deep', 'Pocket (island = the hub) or Dynamic Mill', cut_from(cq.Sketch().circle(39).circle(21, mode='s'), 0, 6), at=(0, 30, -6))
p.cut('4 × lightening holes Ø16, through the web', 'Circle Mill', [cut_from(sk_circle(16, x, y), -6, 7) for x, y in bolt_circle(4, 30, 45)], kind='hole', at=(21.2, 21.2, -6))
p.cut('Bore Ø25 H7, through', 'Helix Bore + finish (Contour or bore bar)', holes([(0, 0)], 25, 13), kind='hole')
p.cut('Keyway 8 × 28.3, full-radius end, through', 'Contour (Ø6) — open chain into the bore', cut_from(sk_slot(0, 10, 0, 11.8, 8), 0, 13), at=(0, 15, 0))

p = job(29, 'Fir-tree test coupon', 'advanced', 'Inconel 718', 'The slot a turbine blade slides into, on a test coupon in Inconel 718: a three-lobe fir-tree milled through, dowel holes and a relief pocket.')
outside(p, sk_rrect(70, 50, 2), 12, 'Contour — Ø10 end mill, Ti speeds', (0, -25, -6))
ft = [(-4, 26), (-4, 18), (-9, 14), (-9, 10), (-4, 8), (-4, 2), (-8, -2), (-8, -6), (-3.5, -8), (-3.5, -12), (-6, -15), (-3, -18)]
ft = ft + [(-x, y) for x, y in reversed(ft)]
p.cut('Fir-tree slot, 3 lobes, R2.1 roots, through', 'Contour — Ø6 end mill, then Ø4 Contour Remachining in the roots', cut_from(sk_poly(ft, 2.1), 0, 13, r=2.1), at=(0, 5, -6))
p.cut('2 × Ø6 H7 dowel', 'Drill Ø5.8 + Ream (Bore #1)', holes([(-26, -16), (26, -16)], 6, 13), kind='hole')
p.cut('4 × M6 × 9', 'Drill Ø5 + Tap (Ti: spiral point, slow)', holes([(-28, 16), (28, 16), (-16, -20), (16, -20)], 5, 10), kind='hole')
p.cut('Relief pocket 20 × 12, 3 deep', 'Pocket', cut_from(sk_rrect(20, 12, 3, 0, -17), 0, 3))

p = job(30, 'Lightened aircraft bracket', 'advanced', 'Al 7075-T7351', 'Carries an actuator on an aircraft frame: three drafted lightening pockets leave 5 mm ribs, two lug bores and a stepped flange.')
pts = [(-85, -50), (85, -50), (85, -10), (20, -10), (20, 50), (-85, 50)]
outside(p, sk_poly(pts, 8), 30, 'Contour — Ø16 then Ø10 finish', (85, -30, -15))
tris = [[(-80, -45), (-10, -45), (-80, 2)], [(-5, -45), (80, -45), (-5, -14)], [(-80, 10), (-15, -40), (14, 45), (-80, 45)]]
p.cut('3 drafted pockets, 3° walls, 24 deep, ribs 5 at the top', 'Dynamic Mill + Contour (taper walls) — bull nose R1', [cut_from(sk_poly(t, 5), 0, 24, draft=3) for t in ([(-77, -42), (-12, -42), (-12, -20), (-55, -20)], [(-3, -42), (15, -42), (15, -18), (-3, -18)], [(-77, -12), (-35, -12), (12, 42), (-77, 42)])], at=(-40, 15, -24))
p.cut('2 × lug bore Ø12 H7, through', 'Drill + Circle Mill / ream', holes([(70, -30), (5, 40)], 12, 31), kind='hole')
p.cut('Flange step 10 deep on the short arm', 'Area Mill (open on two sides)', cut_from(sk_rrect(65, 50, 5, 57.5, -30), 0, 10), at=(45, -30, -10))

p = job(31, 'Pump volute', 'advanced', 'Al 6061-T6', 'Where the water spins out of a pump: a spiral channel that widens to the outlet, the shaft bore, an O-ring groove and four corner bolts.')
outside(p, sk_rrect(150, 150, 14), 40, 'Contour — Ø16 end mill', (75, 0, -20))
a = spiral(30, 30, 0, 2 * math.pi * 0.95); b = spiral(40, 54, 0, 2 * math.pi * 0.95)
outlet = [(64 * math.cos(2 * math.pi * 0.95), 64 * math.sin(2 * math.pi * 0.95))]
vol = a + [(80, a[-1][1]), (80, b[-1][1] + 4)][::-1][:0] + list(reversed(b))
p.cut('Spiral channel 12 → 28 wide, 18 deep', 'Blend Mill between the two walls (or Dynamic Mill)', cut_from(sk_poly(vol, 3), 0, 18), at=(0, 44, -18))
p.cut('Outlet channel to the edge, 18 deep', 'Dynamic Mill — open side', cut_from(sk_poly([(32, -20), (82, -20), (82, 6), (46, 6)], 4), 0, 18), at=(66, -6, -18))
p.cut('Shaft bore Ø30, through', 'Helix Bore', holes([(0, 0)], 30, 41), kind='hole')
p.cut('O-ring groove Ø126, 3 wide × 2', 'Contour — Ø3 end mill, comp Off', cut_from(cq.Sketch().circle(64.5).circle(61.5, mode='s'), 0, 2), at=(0, -63, -2))
p.cut('4 × M8 × 16 in the corners', 'Drill Ø6.8 + Tap', holes([(-62, -62), (62, -62), (-62, 62), (62, 62)], 6.8, 16), kind='hole')

p = job(32, 'Rocker arm', 'advanced', '42CrMo4 +QT', 'Opens an engine valve: the pushrod lifts one end, the other end pushes the valve. Three bosses, a pivot bore, a roller fork slot and a threaded adjuster.')
arc_out = [(x, 8 * (1 - (x / 80) ** 2) + 20) for x in range(-80, 81, 8)]; arc_in = [(x, 8 * (1 - (x / 80) ** 2) - 16) for x in range(80, -81, -8)]
sk = safe(lambda: cq.Sketch().polygon(arc_out + arc_in + [arc_out[0]]).push([(-62, 2)]).circle(20).push([(0, 10)]).circle(22).push([(62, 2)]).circle(20), 3)
outside(p, sk, 30, 'Contour — Ø12 end mill, 3 depth cuts', (0, 28, -15))
arm = cq.Sketch().rect(200, 90).push([(-62, 2)]).circle(16, mode='s').push([(0, 10)]).circle(18, mode='s').push([(62, 2)]).circle(16, mode='s')
p.cut('Arm lowered 12 round three bosses Ø32 / Ø36 / Ø32', 'Dynamic Mill — From outside, then Contour round the bosses', W('XY').workplane(offset=-12).placeSketch(arm).extrude(12 + UP).val(), at=(-31, 12, -12))
p.cut('Pivot bore Ø16 H7, through', 'Drill + Helix Bore / ream', holes([(0, 10)], 16, 31), kind='hole')
p.cut('Roller fork slot 12 wide, round end, through', 'Contour — open chain from the end (Ø10)', cut_from(sk_slot(-92, 2, -66, 2, 12), 0, 31), at=(-62, 2, -15))
p.cut('Adjuster M10 × 1, through', 'Drill Ø9 + Thread Mill', holes([(62, 2)], 9, 31), kind='hole')
p.cut('Oil hole Ø3 to the pivot', 'Advanced Drill — deep, small (or peck)', holes([(0, 24)], 3, 20), kind='hole')

p = job(33, 'Robot arm link', 'advanced', 'Al 7075-T6', 'Joins two joints of a robot arm: bearing seats at both ends, an X-braced pocket in the middle and its name engraved.')
sk = safe(lambda: cq.Sketch().push([(-80, 0)]).circle(32).push([(80, 0)]).circle(32).push([(0, 0)]).rect(160, 40), 10)
outside(p, sk, 30, 'Contour — Ø16 end mill', (0, -20, -15))
p.cut('2 × bearing seat Ø47 × 10', 'Circle Mill (or Helix Bore) — finish to H7', [cut_from(sk_circle(47, x, 0), 0, 10) for x in (-80, 80)], at=(-80, 18, -10))
p.cut('2 × through bore Ø35', 'Helix Bore', [cut_from(sk_circle(35, x, 0), -10, 21) for x in (-80, 80)], kind='hole', at=(80, 0, -10))
web = [[(-46, 14), (46, 14), (0, 3)], [(-46, -14), (46, -14), (0, -3)], [(-48, 11), (-48, -11), (-6, 0)], [(48, 11), (48, -11), (6, 0)]]
p.cut('X-braced pocket, 4 cells, 22 deep, R3 corners', 'Dynamic Mill (Ø8) + Contour finish (Ø6) — 2 mm ribs', [cut_from(sk_poly(t, 3), 0, 22) for t in web], at=(-30, 0, -22))
p.cut('“LINK 1” engraved', 'Engrave', text_cut('LINK 1', 6, 0, -17), at=(0, -17, 0))

# ------------------------------------------------------------------ expert
def tri_lattice(size, rib, rmin, rmax):
    out = []; h = size * math.sqrt(3) / 2
    for j in range(-8, 9):
        for i in range(-10, 11):
            x0 = i * size / 2; y0 = j * h
            up = (i + j) % 2 == 0
            t = [(x0 - size / 2, y0), (x0 + size / 2, y0), (x0, y0 + h)] if up else [(x0 - size / 2, y0 + h), (x0 + size / 2, y0 + h), (x0, y0)]
            c = (sum(q[0] for q in t) / 3, sum(q[1] for q in t) / 3)
            t = [(c[0] + (q[0] - c[0]) * (1 - rib * 3.46 / size), c[1] + (q[1] - c[1]) * (1 - rib * 3.46 / size)) for q in t]
            if all(rmin < math.hypot(*q) < rmax for q in t): out.append(t)
    return out


p = job(34, 'Reaction-wheel mount', 'expert', 'Al 7075-T7351', 'Holds a reaction wheel on a satellite: an isogrid of triangular pockets with 2 mm ribs, a centre bore and a bolt flange.', test=True)
p.round = True
outside(p, sk_circle(180), 30, '—', (90, 0, -15))
p.cut('Isogrid pockets, R3 corners, 20 deep', '—', [cut_from(sk_poly(t, 3), 0, 20) for t in tri_lattice(36, 2, 28, 76)], at=(0, 50, -20))
p.cut('Centre bore Ø40, through', '—', holes([(0, 0)], 40, 31), kind='hole')
p.cut('6 × M5 c’bore on PCD 164', '—', holes(bolt_circle(6, 82, 0), 5.5, 31) + [cut_from(sk_circle(9.5, x, y), 0, 5.5) for x, y in bolt_circle(6, 82, 0)], kind='hole')

p = job(35, 'Wing spar fitting', 'expert', 'Ti-6Al-4V', 'Takes the clevis pin at the root of a wing, in titanium: two deep drafted pockets, a lug with an H7 bore, a stepped flange and a row of fastener holes.')
pts = [(-90, -45), (60, -45), (90, -20), (90, 20), (60, 45), (-90, 45)]
outside(p, sk_poly(pts, 6), 45, 'Dynamic Contour (Ø16, Ti) + Contour finish', (-90, 0, -22))
p.cut('2 × pockets, 5° walls, R6 corners, 32 deep', 'Dynamic Mill (Ø12) + Contour taper walls + bull nose floor', [cut_from(sk_rrect(50, 64, 6, x, 0), 0, 32, draft=5) for x in (-38, 20)], at=(-38, 0, -32))
p.cut('Lug bore Ø25 H7, through', 'Helix Bore + fine bore (G76)', holes([(68, 0)], 25, 46), kind='hole')
p.cut('Flange step 15 deep, 20 wide', 'Area Mill — open side', cut_from(sk_rrect(22, 92, 0, -80, 0), 0, 15), at=(-80, 0, -15))
p.cut('6 × Ø6.35 fastener holes in the flange', 'Drill (spot + Ø6.35 carbide, Ti)', holes([(-80, y) for y in (-36, -22, -8, 8, 22, 36)], 6.35, 31, -15), kind='hole', at=(-80, -36, -15))

p = job(36, 'Mouse mould cavity', 'expert', 'P20 (1.2311) pre-hardened ~30 HRC', 'Makes the shell of a computer mouse in an injection mould: a lofted cavity through three sections, a runner, guide bores and ejector holes. P20 at 30 HRC.')
outside(p, sk_rrect(160, 110, 4), 50, 'Contour — Ø20 end mill', (80, 0, -25))
secs = [cq.Wire.makeEllipse(56, 32, cq.Vector(0, 0, 0.5), cq.Vector(0, 0, 1), cq.Vector(1, 0, 0)), cq.Wire.makeEllipse(48, 26, cq.Vector(4, 0, -12), cq.Vector(0, 0, 1), cq.Vector(1, 0, 0)), cq.Wire.makeEllipse(34, 18, cq.Vector(10, 0, -22), cq.Vector(0, 0, 1), cq.Vector(1, 0, 0))]
cav = cq.Solid.makeLoft(secs, False).fuse(W('XY').workplane(offset=0.5).ellipse(56, 32).extrude(UP).val())
p.cut('Mouse cavity, lofted, 22 deep', 'Dynamic Mill in Z steps + Lofted (Ø6 ball) — 3D toolpath in production', cav, at=(6, 0, -22))
p.cut('Runner 6 wide × 4 to the edge', 'Slot Mill (ball for a round runner)', cut_from(sk_rrect(30, 6, 0, -68, 0), 0, 4), at=(-68, 0, -4))
p.cut('4 × guide bores Ø20 H7, through', 'Helix Bore + fine bore', holes([(-68, -43), (68, -43), (-68, 43), (68, 43)], 20, 51), kind='hole')
p.cut('4 × ejector holes Ø6 H7 in the cavity', 'Advanced Drill + ream — start on the curved floor', holes([(-30, 0), (0, 14), (0, -14), (30, 0)], 6, 51), kind='hole', at=(0, 14, -18))

p = job(37, 'Compressor wheel backplate', 'expert', 'Al 2618-T61', 'Sits behind the compressor wheel of a turbo: a revolved hub dome and nine curved blade passages round it.', test=True)
p.round = True
outside(p, sk_circle(160), 40, '—', (80, 0, -20))
Rs = (22 ** 2 + 12 ** 2) / 24
dome = W('XY').workplane(offset=-12).circle(78).extrude(12 + UP).val().cut(cq.Solid.makeSphere(Rs, cq.Vector(0, 0, -Rs), angleDegrees1=-90, angleDegrees2=90))
p.cut('Face lowered 12 round a domed hub', '—', dome, at=(0, 50, -12))
passages = []
for k in range(9):
    a0 = 2 * math.pi * k / 9
    in_ = [(r * math.cos(a0 + (r - 32) / 60), r * math.sin(a0 + (r - 32) / 60)) for r in range(32, 76, 4)]
    out_ = [(r * math.cos(a0 + 0.3 + (r - 32) / 60), r * math.sin(a0 + 0.3 + (r - 32) / 60)) for r in range(32, 76, 4)]
    passages.append(cut_rounded(in_ + list(reversed(out_)), 3.2, -12, 10))
p.cut('9 × curved blade passages, 10 deep, R3.2 ends', '—', passages, at=(52, 20, -22))
p.cut('Bore Ø12, through', '—', holes([(0, 0)], 12, 41), kind='hole')
p.cut('6 × balance holes Ø5 × 10', '—', holes(bolt_circle(6, 74, 20), 5, 22, -12), kind='hole', at=(69.5, 25.3, -12))

p = job(38, 'Labyrinth seal ring', 'expert', 'Ti-6Al-4V', 'Stops hot gas leaking along a turbine shaft: a big inner bore, three labyrinth grooves 3.2 wide and a counterbored bolt circle, in titanium.')
p.round = True
outside(p, sk_circle(170), 25, 'Contour — Ø16 end mill, Ti', (85, 0, -12))
p.cut('Inner bore Ø100, through', 'Dynamic Mill (Ø16, helix entry) + Contour finish', holes([(0, 0)], 100, 26), kind='hole', at=(0, 50, -12))
p.cut('3 × labyrinth grooves 3.2 × 6', 'Contour — Ø3 end mill, comp Off, 3 depth cuts (or Slot Mill)', [cut_from(cq.Sketch().circle(r + 1.6).circle(r - 1.6, mode='s'), 0, 6) for r in (56, 62, 68)], at=(0, -62, -6))
p.cut('12 × Ø6.6 c’bore Ø11 × 6.5 on PCD 156', 'Drill + Circle Mill (or Chamfer Drill for the edge)', holes(bolt_circle(12, 78, 15), 6.6, 26) + [cut_from(sk_circle(11, x, y), 0, 6.5) for x, y in bolt_circle(12, 78, 15)], kind='hole')

p = job(39, 'Topology-optimised bracket', 'expert', 'Ti-6Al-4V', 'Shaped by software, not by a person: an organic outline, organic windows and two lug bores. Every wall is a different curve.', test=True)
org = [(-80, -40), (-40, -48), (10, -30), (60, -46), (85, -20), (70, 20), (30, 30), (0, 50), (-50, 52), (-85, 20)]
def spl(pts):
    return lambda w: w.spline(pts + [pts[0]], periodic=False).close()
o_solid = wire_prism(spl(org), 0, -30)
bb = o_solid.BoundingBox(); blk = W('XY').box(bb.xlen, bb.ylen, 30, centered=(True, True, False)).translate(((bb.xmin + bb.xmax) / 2, (bb.ymin + bb.ymax) / 2, -30)).val()
p.body(blk); p.cut('Organic outside profile', '—', blk.cut(wire_prism(spl(org), UP, -31)), at=(85, -20, -15))
wins = [[(-60, -20), (-30, -32), (-10, -15), (-35, 5)], [(5, -12), (40, -28), (55, -15), (30, 10)], [(-50, 20), (-20, 12), (-5, 35), (-40, 40)]]
p.cut('3 × organic windows, through', '—', [wire_prism(spl(w), UP, -31) for w in wins], at=(-35, -12, -15))
p.cut('2 × lug bore Ø20 H7', '—', holes([(70, 0), (-70, 0)], 20, 31), kind='hole')
p.cut('Web thinned to 12 round the windows', '—', W('XY').workplane(offset=-18).placeSketch(cq.Sketch().push([(-5, 0)]).ellipse(52, 28)).extrude(18 + UP).val(), at=(-5, 0, -18))

p = job(40, 'Race car upright plate', 'expert', 'Al 7075-T6', 'Holds the wheel of a Formula Student car: bearing bore with a circlip step, three drafted pockets, caliper bosses and the steering arm slot.')
pts = [(-60, -80), (60, -80), (90, -10), (60, 80), (-40, 80), (-90, 10)]
outside(p, sk_poly(pts, 14), 35, 'Dynamic Contour + Contour finish', (90, -10, -17))
p.cut('Bearing bore Ø72 H7, through', 'Helix Bore (Ø20) + fine bore', holes([(0, 0)], 72, 36), kind='hole')
p.cut('Circlip / shoulder step Ø80 × 3', 'Circle Mill', cut_from(sk_circle(80), 0, 3), at=(0, 38, -3))
p.cut('3 × drafted pockets, 3°, 25 deep', 'Dynamic Mill + Contour taper — bull nose R2', [cut_from(sk_poly(t, 6), 0, 25, draft=3) for t in ([(-50, -72), (40, -72), (10, -44), (-40, -44)], [(52, -12), (78, -8), (52, 66), (46, 30)], [(-78, 8), (-48, -30), (-48, 40), (-36, 72)])], at=(-5, -60, -25))
p.cut('2 × caliper M10 + spot face Ø20 × 1', 'Drill Ø8.5 + Tap, Circle Mill spot face', holes([(-30, 62), (30, 62)], 8.5, 36) + [cut_from(sk_circle(20, x, 62), 0, 1) for x in (-30, 30)], kind='hole')
p.cut('Steering arm slot 12 × 40, through', 'Slot Mill', cut_from(sk_slot(-75, 0, -60, 30, 12), 0, 36))
