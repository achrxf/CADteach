"""Multiaxis practice parts (142+): one 5 axis toolpath at a time, then shop jobs for a table-table machine.
Same frame as the others: work zero at the centre of the part's box, Z0 on top. They are cut from every side but the
bottom, so check_tools / check_machinable (tools from the top only) do not apply. The toolpath texts start with
"Multiaxis" (see opsInText in js/data/practice3d.js). stock_top=0 = a turned or sawn blank, no facing first."""
import math
import cadquery as cq
from lib import *
from models_3d import above, ball_track, block, cap, drafted

MX = []
V = cq.Vector
SOFT = 'Al 6061-T6'; HARD = 'Al 7075-T6'


def _part(n, name, level, mat, blurb, base, **kw):
    p = Part(n, name, level, mat, blurb, **kw); p.product = 'multiaxis'; MX.append(p); p.body(base); return p


def one(n, op, name, mat, blurb, base, tier=1, **kw):
    return _part(n, name, 'single', mat, blurb, base, tier=tier, op=op, **kw)


def job(n, name, level, mat, blurb, base, **kw):
    return _part(n, name, level, mat, blurb, base, **kw)


def rod(d, x0, x1, z=0, y=0):
    return cq.Solid.makeCylinder(d / 2, x1 - x0, V(x0, y, z), V(1, 0, 0))


def cyl_at(d, h, o, n):
    """Cylinder from o along n (both 3D)."""
    return cq.Solid.makeCylinder(d / 2, h, V(*o), V(*n))


def on_plane(o, n, x=(1, 0, 0)):
    return W(cq.Plane(origin=o, xDir=x, normal=n))


def ruled(w1, w2):
    return cq.Solid.makeLoft([w1, w2], True)


def wire(sk, z):
    return sk_faces(sk)[0].outerWire().translate(V(0, 0, z))


def tube(pts, r):
    """A round tunnel along a smooth 3D curve."""
    path = W('XY').spline([V(*p) for p in pts], includeCurrent=False)
    e = path.val(); t = e.tangentAt(0); o = e.positionAt(0)
    return W(cq.Plane(origin=o.toTuple(), normal=t.toTuple())).circle(r).sweep(path).val()


def ring(items, n, axis=((0, 0, 0), (0, 0, 1)), a0=0):
    return [s.rotate(V(*axis[0]), V(*axis[0]) + V(*axis[1]), a0 + 360 * k / n) for k in range(n) for s in items]


# ── one toolpath at a time ────────────────────────────────────────────────────────────────────────────────────────
crown = lambda x, y: -10 + 10 * (1 - (x / 56) ** 2) * (1 - (y / 41) ** 2)
p = one(142, 'mx-curve', 'Groove square to a crown', SOFT, 'A ball groove on a crowned top. In 3 axis its walls lean on the slopes; in 5 axis the tool stays square to the surface and the groove is the same everywhere.', block(110, 80, 26, 4))
p.cut('Crowned top, 10 high', 'Multiaxis Unified (Ø10 ball)', above(112, 82, crown), at=(0, -22, -3))
p.cut('R2.5 groove, 2 deep, following the crown', 'Multiaxis Curve (Ø5 ball)', ball_track([(x, 20 * math.sin(x / 13), crown(x, 20 * math.sin(x / 13)) + 0.5) for x in range(-44, 45, 4)], 2.5, 0.8), at=(0, 0, 0))

p = one(143, 'mx-swarf-milling', 'Fanned wall', HARD, 'The bottom outline is bigger than the top one, and not by the same amount all round: the draft goes from 3° to 14°. The flank of the end mill follows it in one pass.', block(110, 90, 32, 4))
bot = wire(sk_rrect(86, 66, 14), -24); topw = wire(sk_rrect(64, 60, 14, 3, 0), 0)
p.cut('Fanned wall round the boss, 24 high', 'Dynamic Mill (Ø16 end mill) + Multiaxis Swarf Milling (Ø12 end mill)', prism(sk_rrect(112, 92), UP, -24).cut(ruled(bot, topw)), at=(0, -38, -12))

p = one(144, 'mx-unified', 'Steep saddle', SOFT, 'A saddle too steep for a straight tool: at the ends a 3 axis ball cuts with its dead tip or its shank. Lead and tilt keep the contact on the good part of the ball.', block(100, 80, 46, 3))
p.cut('Saddle top, Z0 to Z-34', 'Area Roughing (Ø12 bull nose R1) + Multiaxis Unified (Ø10 ball)', above(102, 82, lambda x, y: -17 + 17 * ((x / 50) ** 2 - (y / 40) ** 2)), at=(0, 0, -17))

p = one(145, 'mx-deburr', 'Crossing bores', SOFT, 'Two bores that meet inside a block. The edge where they cross is a 3D curve you cannot reach with a chamfer mill: a lollipop does it, following the solid edges.', block(70, 60, 50, 3), tier=1)
p.cut('Ø24 bore through, from the top', 'Circle Mill (Ø16 end mill)', holes([(0, 0)], 24, 52)[0], at=(0, 0, 0), kind='hole')
p.cut('Ø16 cross bore, from the front', 'Drill (Ø16 drill) in a side plane', cyl_at(16, 32, (0, -31, -25), (0, 1, 0)), at=(0, -30, -25))
_b = p.solid(); _e = [e for e in _b.Edges() if e.geomType() not in ('LINE', 'CIRCLE') and e.Center().y < 0]
p.cut('0.8 edge break where the bores meet', 'Multiaxis Deburr (Ø6 ball)', _b.cut(_b.chamfer(0.8, None, _e)), at=(0, -12, -17))

R_ = 90
skin = lambda x, y: -R_ + math.sqrt(R_ ** 2 - y ** 2)
p = one(146, 'mx-pocketing', 'Pocket in a curved skin', HARD, 'A pocket whose floor runs parallel to the curved skin. The tool turns with the curve, so floor and walls come out square to the skin.', block(120, 100, 40, 3))
outer = cq.Solid.makeCylinder(R_, 124, V(-62, 0, -R_), V(1, 0, 0)); inner = cq.Solid.makeCylinder(R_ - 8, 124, V(-62, 0, -R_), V(1, 0, 0))
p.cut('Curved skin R90', 'Multiaxis Unified (Ø12 ball)', prism(sk_rrect(124, 104), UP, -42).cut(outer).intersect(prism(sk_rrect(124, 104), UP, -20)), at=(0, 40, -10))
wedge = lambda w, a: W('YZ', origin=(-w / 2, 0, 0)).polyline([(0, -R_), (130 * math.sin(math.radians(a)), -R_ + 130 * math.cos(math.radians(a))), (-130 * math.sin(math.radians(a)), -R_ + 130 * math.cos(math.radians(a)))]).close().extrude(w).edges('|X').fillet(0.01).val() if False else W('YZ', origin=(-w / 2, 0, 0)).polyline([(0, -R_), (130 * math.sin(math.radians(a)), -R_ + 130 * math.cos(math.radians(a))), (-130 * math.sin(math.radians(a)), -R_ + 130 * math.cos(math.radians(a)))]).close().extrude(w).val()
p.cut('Pocket 80 × 63, 8 deep, floor parallel to the skin', 'Multiaxis Pocketing (Ø10 end mill)', wedge(80, 20).cut(inner), at=(0, 0, -8))

p = one(147, 'mx-rotary-advanced', 'Shaft with a helical flute', HARD, 'A turned bar with a wide flute winding round it. The table turns while the tool walks along: that is 4 axis work, A and X together.', rod(50, -70, 70, -25), stock_top=0)
def helix_cutter(d, w, depth, x0, x1, a0, turn, n=90):
    out = []
    for k in range(n + 1):
        x = x0 + (x1 - x0) * k / n; a = math.radians(a0 + turn * k / n); nn = (0, math.sin(a), math.cos(a))
        o = (x, (d / 2 - depth) * nn[1], -d / 2 + (d / 2 - depth) * nn[2]); out.append(cyl_at(w, depth + 3, o, nn))
    return out
p.cut('Helical flute 14 wide, 8 deep, 200° round', 'Multiaxis Rotary Advanced (Ø10 end mill)', helix_cutter(50, 14, 8, -46, 46, -100, 200), at=(0, 0, 0))

lobe = lambda k: W('YZ', origin=(k, 0, -28)).polyline([((20 + 7 * math.cos(3 * t)) * math.sin(t), (20 + 7 * math.cos(3 * t)) * math.cos(t)) for t in [i * math.pi / 45 for i in range(90)]]).close()
p = one(148, 'mx-rotary', 'Three-lobe shaft', SOFT, 'A three-lobe section between two round journals. Rotary goes round it like a lathe that can follow a shape.', rod(56, -65, 65, -28), stock_top=0)
p.cut('Three-lobe section, 70 long', 'Multiaxis Rotary (Ø12 ball)', rod(60, -35, 35, -28).cut(lobe(-36).extrude(72).val()), at=(0, 0, -6))
p.cut('Journal Ø36, left', 'Multiaxis Rotary (Ø12 end mill)', rod(60, -66, -35, -28).cut(rod(36, -67, -34, -28)), at=(-50, 0, -10))
p.cut('Journal Ø36, right', 'Multiaxis Rotary (Ø12 end mill)', rod(60, 35, 66, -28).cut(rod(36, 34, 67, -28)), at=(50, 0, -10))

p = one(149, 'mx-flow', 'Twisted ramp', SOFT, 'One smooth face that twists along its length. Flow lays the passes along the surface’s own lines, so they fan out with it.', block(120, 60, 44, 3))
p.cut('Twisted face, Z-2 to Z-34', 'Area Roughing (Ø12 bull nose R1) + Multiaxis Flow (Ø10 ball)', above(122, 62, lambda x, y: -18 + 15.5 * (x / 60) * (y / 30)), at=(0, 0, -18))

p = one(150, 'mx-multisurface', 'Hill across three faces', SOFT, 'A ridge made of several faces side by side. Multisurface runs one set of passes over all of them.', block(120, 80, 40, 3))
p.cut('Ridge with a dip, 28 high', 'Area Roughing (Ø12 bull nose R1) + Multiaxis Multisurface (Ø10 ball)', above(122, 82, lambda x, y: -28 + (22 + 6 * math.cos(x / 14)) * math.exp(-(y / 20) ** 2)), at=(0, 0, 0))

knob = lambda: cq.Solid.revolve(cq.Wire.assembleEdges([cq.Edge.makeSpline([V(0, 0, 0), V(16, 0, -3), V(25, 0, -13), V(19, 0, -26), V(14, 0, -34), V(20, 0, -42)], tangents=[V(1, 0, 0), V(1, 0, -0.6)]), cq.Edge.makeLine(V(20, 0, -42), V(0, 0, -42)), cq.Edge.makeLine(V(0, 0, -42), V(0, 0, 0))]), [], 360, V(0, 0, 0), V(0, 0, 1))
p = one(151, 'mx-mesh', 'Sculpted knob', SOFT, 'A knob with a waist you cannot reach from the top. Save it as a mesh and machine it like a scan: roughing, then finishing round it.', cq.Solid.makeCylinder(35, 54, V(0, 0, -54)), stock_top=2)
p.cut('Knob Ø50 with a Ø28 waist, 42 high', 'Multiaxis Triangular Mesh (Ø12 bull nose R1) + Multiaxis Triangular Mesh (Ø8 ball)', cq.Solid.makeCylinder(37, 43, V(0, 0, -42)).cut(knob()), at=(0, -20, -14))

p = one(152, 'mx-auto32', 'Five-sided block', HARD, 'A block with sloped sides and a pocket in each. Roughing it by hand takes five planes; 3+2 Automatic Roughing picks the tilts for you.', block(100, 100, 50, 2))
hw, sl = 50, 25                                            # half width, slope of the sides in degrees
pyr = ruled(wire(sk_rrect(100, 100, 2), -50), wire(sk_rrect(100 - 2 * 40 * math.tan(math.radians(sl)), 100 - 2 * 40 * math.tan(math.radians(sl)), 2), -10)).fuse(prism(sk_rrect(100 - 2 * 40 * math.tan(math.radians(sl)), 100 - 2 * 40 * math.tan(math.radians(sl)), 2), 0, -10))
p.cut('Four sides sloped 25°', 'Multiaxis 3+2 Automatic Roughing (Ø16 bull nose R1)', block(104, 104, 50).cut(pyr).cut(prism(sk_rrect(110, 110), -49.9, -51)), at=(0, -42, -20))
cs, sn = math.cos(math.radians(sl)), math.sin(math.radians(sl)); mid = hw - 22 * math.tan(math.radians(sl))
side = on_plane((mid, 0, -28), (cs, 0, sn), (0, 1, 0)).sketch().rect(38, 22).vertices().fillet(5).finalize().extrude(-9).val().fuse(on_plane((mid, 0, -28), (cs, 0, sn), (0, 1, 0)).sketch().rect(38, 22).vertices().fillet(5).finalize().extrude(6).val())
p.cut('Pocket 38 × 22 R5, 9 deep, one per side', 'Multiaxis 3+2 Automatic Roughing (Ø8 end mill)', ring([side], 4), at=(mid, 0, -28))
p.cut('Top pocket Ø36, 12 deep', 'Multiaxis 3+2 Automatic Roughing (Ø12 end mill)', prism(sk_circle(36), UP, -12), at=(0, 0, -12))

p = one(153, 'mx-swarf', 'Leaning rib', HARD, 'A thin rib that leans 12° to one side. The classic Swarf runs the flank along both faces, picked as walls.', block(110, 60, 40, 3))
rib = W('YZ', origin=(-45, 0, 0)).polyline([(-9, -32), (1, -32), (1 + 32 * math.tan(math.radians(12)) - 2, 0), (1 + 32 * math.tan(math.radians(12)) - 6, 0)]).close().extrude(90).val()
p.cut('Rib 32 high, leaning 12°, 4 at the top', 'Dynamic Mill (Ø12 end mill) + Multiaxis Swarf (Ø12 end mill)', prism(sk_rrect(112, 62), UP, -32).cut(rib), at=(0, 12, -16))

p = one(154, 'mx-convert', 'Deep steep cavity', 'Steel 42CrMo4 (Q+T)', 'A 45 deep cavity with 5° walls. Finish it in 3 axis with a long ball, then convert that toolpath: the tool leans away from the wall and can be half as long.', block(90, 80, 60, 3))
p.cut('Cavity 54 × 44 R8, 45 deep, 5° draft', 'OptiRough (Ø12 bull nose R1) + Waterline (Ø8 ball) + Multiaxis Convert to 5 axis (Ø8 ball)', W('XY').placeSketch(sk_rrect(54, 44, 8)).extrude(-45, taper=5).faces('<Z').edges().fillet(4).val().fuse(prism(sk_rrect(54, 44, 8), UP, -0.01)), at=(0, 0, -45))


def blade(r0, r1, z0, z1, lean, th, n=5, sweep=30):
    """A ruled, curved blade: from radius r0 to r1, z0 (root) to z1 (tip), its tip turned by `lean` degrees."""
    def sec(z, da):
        L, Rr = [], []
        for k in range(n + 1):
            r = r0 + (r1 - r0) * k / n; a = math.radians(da + sweep * k / n); t = th / 2 / r
            L.append(V(r * math.cos(a - t), r * math.sin(a - t), z)); Rr.append(V(r * math.cos(a + t), r * math.sin(a + t), z))
        a, b = cq.Edge.makeSpline(L), cq.Edge.makeSpline(Rr[::-1])
        return cq.Wire.assembleEdges([a, cq.Edge.makeLine(L[-1], Rr[-1]), b, cq.Edge.makeLine(Rr[0], L[0])])
    return ruled(sec(z0, 0), sec(z1, lean))


p = one(155, 'mx-blade', 'Five-blade impeller', HARD, 'A small open impeller with five leaning blades. Blade Expert roughs between them, then finishes the blades and the hub.', cq.Solid.makeCylinder(45, 32, V(0, 0, -32)), stock_top=1)
hub = cq.Solid.revolve(cq.Wire.assembleEdges([cq.Edge.makeSpline([V(11, 0, 0), V(16, 0, -15), V(45, 0, -24)], tangents=[V(0, 0, -1), V(1, 0, 0)]), cq.Edge.makeLine(V(45, 0, -24), V(45, 0, -32)), cq.Edge.makeLine(V(45, 0, -32), V(0, 0, -32)), cq.Edge.makeLine(V(0, 0, -32), V(0, 0, 0)), cq.Edge.makeLine(V(0, 0, 0), V(11, 0, 0))]), [], 360, V(0, 0, 0), V(0, 0, 1))
keep = hub
for b in ring([blade(9, 45.5, -31, -2, 14, 3)], 5): keep = keep.fuse(b)
p.cut('Five blades, 3 thick, on a curved hub', 'Multiaxis Blade Expert (Ø6 ball) + Multiaxis Blade Expert (Ø6 ball)', cq.Solid.makeCylinder(47, 33, V(0, 0, -32)).cut(keep), at=(26, 0, -14))
p.cut('Shaft bore Ø10', 'Drill (Ø9.8 drill) + Drill, ream', holes([(0, 0)], 10, 34)[0], at=(0, 0, 0), kind='hole')

p = one(156, 'mx-port-expert', 'S-shaped port', SOFT, 'A round tunnel that leaves straight and comes out offset. Port Expert goes in from both ends with a lollipop and meets in the middle.', block(90, 60, 70, 3))
p.cut('Ø24 port, 22 offset, 70 long', 'Multiaxis Port Expert (Ø16 ball) + Multiaxis Port Expert (Ø12 ball)', tube([(-11, 0, 16), (-11, 0, -1), (-10, 0, -14), (0, 0, -35), (10, 0, -56), (11, 0, -69), (11, 0, -86)], 12), at=(-11, 0, 0))

p = one(157, 'mx-port', 'Bent inlet', SOFT, 'A bore that enters from the top and bends towards the side. The classic Port follows its surfaces with a lollipop.', block(80, 60, 60, 3))
p.cut('Ø26 inlet, bending 35°', 'Multiaxis Port (Ø16 ball)', tube([(-12, 0, 16), (-12, 0, 0), (-11.5, 0, -10), (-7, 0, -26), (3, 0, -42), (18, 0, -58)], 13), at=(-12, 0, 0))
p.cut('Ø26 outlet, cut from the side', 'Multiaxis Port (Ø16 ball)', cyl_at(26, 46, (3, 0, -40), (1, 0, -0.0)), at=(40, 0, -40))

# ── shop jobs ─────────────────────────────────────────────────────────────────────────────────────────────────────
p = job(158, 'Tilted pen block', 'beginner', SOFT, 'Holds five pens on your desk, each leaning 20°. Your first tilted planes: one plane, five holes, done.', block(140, 50, 45, 6))
nx, nz = 0, 1; t20 = math.radians(20)
p.cut('Front face sloped 20°', 'Facing (Ø50 face mill) in a plane tilted 20°', W('YZ', origin=(-72, 0, 0)).polyline([(-27, UP), (-27, -27 * math.tan(t20) - 0.0 - (25 * math.tan(t20))), (25, 0), (25, UP)]).close().extrude(144).val(), at=(0, -14, -14))
p.cut('5 × Ø12 pen holes, 28 deep, square to the slope', 'Drill (Ø12 drill) in the same plane', [cyl_at(12, 50, (x, -5 + 22 * math.sin(-t20) * -1 - 7.5, -11 - 25), (0, -math.sin(t20), math.cos(t20))) for x in (-52, -26, 0, 26, 52)], at=(0, -8, -12))
p.cut('Rim chamfer 1 × 45° on the back edge', '2D chamfer', W('YZ', origin=(-72, 0, 0)).polyline([(25.5, 0.5), (23.5, 0.5), (25.5, -1.5)]).close().extrude(144).val(), at=(0, 24, 0))

p = job(159, 'Game die, five sides up', 'beginner', SOFT, 'A 30 mm die with a grip block left under it, sawn off at the end. Pips on five faces in one clamping: a plane for each side, the same drill cycle every time.', block(40, 40, 42, 0))
p.cut('Cube 30 with R3 corners', 'Dynamic Mill (Ø12 end mill)', prism(sk_rrect(44, 44), UP, -30).cut(prism(sk_rrect(30, 30, 3), 0, -31)), at=(0, -15, -10))
pip = lambda pts, o, n, x: [cq.Solid.makeSphere(2.6, V(*(on_plane(o, n, x).plane.toWorldCoords((a, b, 0.6)).toTuple())), angleDegrees1=-90) for a, b in pts]
G = 7.5
p.noclean = True
faces_ = [('1 pip on top', [(0, 0)], (0, 0, 0), (0, 0, 1), (1, 0, 0)), ('2 pips on the right', [(-G, -G), (G, G)], (15, 0, -15), (1, 0, 0), (0, 1, 0)), ('3 pips at the back', [(-G, -G), (0, 0), (G, G)], (0, 15, -15), (0, 1, 0), (-1, 0, 0)),
          ('4 pips on the left', [(a, b) for a in (-G, G) for b in (-G, G)], (-15, 0, -15), (-1, 0, 0), (0, -1, 0)), ('5 pips on the front', [(a, b) for a in (-G, G) for b in (-G, G)] + [(0, 0)], (0, -15, -15), (0, -1, 0), (1, 0, 0))]
for nm_, pts, o, n_, x_ in faces_: p.cut(nm_, 'Drill (Ø5 ball) in the plane of that face', pip(pts, o, n_, x_), at=o)

p = job(160, 'Angled sensor bracket', 'intermediate', SOFT, 'Points a sensor 30° down at a conveyor. The sensor face and its M4 holes are on a tilted plane; the base is plain 2D work.', block(90, 60, 50, 3))
a30 = math.radians(30)
p.cut('Base step, 12 thick', 'Dynamic Mill (Ø12 end mill)', prism(sk_rrect(52, 64, 0, 21, 0), UP, -38), at=(24, 0, -38))
p.cut('Sensor face, 30° slope', 'Facing (Ø50 face mill) in a plane tilted 30°', W('XZ', origin=(0, 32, 0)).polyline([(-46, UP), (-2, UP), (-2, -26 * 1 + 0.0), (-2, -24), (-46 + 2.4, 0)]).close().extrude(64).val(), at=(-22, 0, -12))
nrm = (math.sin(a30), 0, math.cos(a30)); ctr = (-22, 0, -11.7)
pl = on_plane(ctr, (24 / math.hypot(24, 41.6), 0, 41.6 / math.hypot(24, 41.6)), (0, 1, 0)).plane
nn = pl.zDir.toTuple()
p.cut('Ø18 sensor bore, 24 deep, square to the slope', 'Helix Bore (Ø12 end mill) in the same plane', cq.Solid.makeCylinder(9, 40, pl.origin - pl.zDir * 24, pl.zDir), at=ctr)
p.cut('4 × M4 on the slope, 12 deep', 'Drill (Ø3.3 drill) + Drill, tap', [cq.Solid.makeCylinder(1.65, 30, pl.toWorldCoords((a, b, -12)), pl.zDir) for a in (-17, 17) for b in (-13, 13)], at=(-22, 17, -11.7))
p.cut('2 × Ø9 fixing holes through the base', 'Drill (Ø9 drill)', holes([(30, -18), (30, 18)], 9, 14, -38), at=(30, 18, -38), kind='hole')

p = job(161, 'Hydraulic manifold', 'intermediate', HARD, 'Oil in on one side, out on three others, one port at 45°. All the ports in one clamping, so their channels really meet.', block(90, 70, 60, 3))
p.cut('Main gallery Ø14, from the left', 'Drill (Ø14 drill) in the left plane', cyl_at(14, 76, (-46, 0, -30), (1, 0, 0)), at=(-45, 0, -30))
p.cut('Top port Ø10', 'Drill (Ø10 drill)', holes([(-15, 0)], 10, 30)[0], at=(-15, 0, 0), kind='hole')
p.cut('Front port Ø10', 'Drill (Ø10 drill) in the front plane', cyl_at(10, 36, (10, -36, -30), (0, 1, 0)), at=(10, -35, -30))
p.cut('Corner flat at 45°', 'Facing (Ø50 face mill) in a plane tilted 45°', W('XZ', origin=(0, 36, 0)).polyline([(46, UP), (46, -26), (45, -25), (20, 0), (19, UP)]).close().extrude(72).val(), at=(33, 0, -12))
p.cut('45° port Ø10, meets the gallery', 'Drill (Ø10 drill) in the 45° plane', cq.Solid.makeCylinder(5, 60, V(32.5 - 26, 0, -12.5 - 26), V(1, 0, 1)), at=(32.5, 0, -12.5))
p.cut('Seal face Ø22 × 1.5 on four ports', 'Circle Mill (Ø10 end mill), one plane each', [cyl_at(22, 4, (-43.5, 0, -30), (-1, 0, 0)), cyl_at(22, 4, (-15, 0, -1.5), (0, 0, 1)), cyl_at(22, 4, (10, -33.5, -30), (0, -1, 0)), cq.Solid.makeCylinder(11, 6, V(32.5 - 1.06, 0, -12.5 - 1.06), V(1, 0, 1))], at=(-15, 8, -1.5))

p = job(162, 'Camera dome mount', 'advanced', HARD, 'A dome with six windows, each square to the surface. The dome is one 5 axis finish, the windows are six 3+2 planes.', cq.Solid.makeCylinder(50, 48, V(0, 0, -48)), stock_top=1)
Rd = 44
dome = cq.Solid.makeSphere(Rd, V(0, 0, -Rd), angleDegrees1=0).fuse(cq.Solid.makeCylinder(Rd, 0.01, V(0, 0, -Rd - 0.01)))
p.cut('Dome R44 on a flange', 'OptiRough (Ø16 bull nose R1) + Multiaxis Unified (Ø10 ball)', cq.Solid.makeCylinder(52, 45, V(0, 0, -44)).cut(dome), at=(0, -30, -12))
win = cq.Solid.makeCylinder(7, 30, V(0, 0, -Rd) + V(math.cos(math.radians(35)), 0, math.sin(math.radians(35))) * 34, V(math.cos(math.radians(35)), 0, math.sin(math.radians(35))))
p.cut('6 × Ø14 windows, 10 deep, 55° off the axis', 'Circle Mill (Ø8 end mill), six planes', ring([win], 6), at=(36, 0, -19))
p.cut('Top seat Ø26 × 8', 'Circle Mill (Ø12 end mill)', prism(sk_circle(26), UP, -8), at=(0, 0, -8))
p.cut('4 × Ø4.5 in the flange', 'Drill (Ø4.5 drill)', holes(bolt_circle(4, 47, 45), 4.5, 6, -44), at=(33, 33, -44), kind='hole')

def airfoil(L, th, x0, z, tw, camb=0.12, n=12):
    up, lo = [], []
    for k in range(n + 1):
        u = 0.5 - 0.5 * math.cos(math.pi * k / n); c = 4 * camb * u * (1 - u) * L
        h = th * 2.6 * (0.2969 * math.sqrt(u) - 0.126 * u - 0.3516 * u * u + 0.2843 * u ** 3 - 0.0915 * u ** 4) + 0.35
        up.append(((u - 0.5) * L, c + h)); lo.append(((u - 0.5) * L, c - h))
    a = math.radians(tw); ro = lambda q: V(q[0] * math.cos(a) - q[1] * math.sin(a), q[0] * math.sin(a) + q[1] * math.cos(a), z)
    U, D = [ro(q) for q in up], [ro(q) for q in lo[::-1]]
    return cq.Wire.assembleEdges([cq.Edge.makeSpline(U), cq.Edge.makeLine(U[-1], D[0]), cq.Edge.makeSpline(D), cq.Edge.makeLine(D[-1], U[0])])
p = job(163, 'Compressor blade', 'advanced', 'Ti-6Al-4V', 'A twisted blade standing on its root, in titanium. Rough it in tilted planes, then one pass that spirals round the airfoil from tip to root.', block(60, 34, 80, 2))
foil = cq.Solid.makeLoft([airfoil(46, 7, 0, -61, 8), airfoil(43, 5.5, 0, -40, 18), airfoil(40, 4.5, 0, -20, 28), airfoil(37, 3.6, 0, 0, 38)], False)
p.cut('Airfoil 60 high, 30° of twist', 'Multiaxis 3+2 Automatic Roughing (Ø12 bull nose R1) + Multiaxis Unified (Ø8 ball)', prism(sk_rrect(62, 36), UP, -60).cut(foil), at=(0, -8, -30))
p.cut('Root flanks, 30° each side', 'Multiaxis Swarf Milling (Ø10 end mill)', [W('YZ', origin=(-31, 0, 0)).polyline([(s * 18, -66), (s * 17, -66), (s * 9, -80.5), (s * 18, -80.5)]).close().extrude(62).val() for s in (-1, 1)], at=(0, -14, -73))

p = job(164, 'Intake port runner', 'expert', SOFT, 'The tunnel between a throttle and a cylinder head: round at one end, oval at the other, with a bend. Lollipop work from both sides.', block(110, 70, 80, 3))
def runner():
    secs = []
    for z, x, a, b in ((3, -18, 17, 17), (-20, -16, 17, 17), (-42, -4, 18, 15), (-62, 10, 20, 13), (-83, 18, 21, 12)):
        secs.append(cq.Wire.makeEllipse(a, b, V(x, 0, z), V(0, 0, 1), V(0, 1, 0) if False else V(1, 0, 0)) if a > b else cq.Wire.makeCircle(a, V(x, 0, z), V(0, 0, 1)))
    return cq.Solid.makeLoft([cq.Wire.makeEllipse(a + 0.01, b, V(x, 0, z), V(0, 0, 1), V(1, 0, 0)) for z, x, a, b in ((3, -18, 17, 17), (-20, -16, 17, 17), (-42, -4, 18, 15), (-62, 10, 20, 13), (-83, 18, 21, 12))], False)
p.cut('Runner, Ø34 to 42 × 24, 80 long, 36 offset', 'Multiaxis Port Expert (Ø20 ball) + Multiaxis Port Expert (Ø16 ball)', runner(), at=(-18, 0, 0))
p.cut('4 × M8 round the inlet, 18 deep', 'Drill (Ø6.8 drill) + Drill, tap', holes([(-18 + 25 * sx, 25 * sy) for sx in (-1, 1) for sy in (-1, 1)], 6.8, 18), at=(7, 25, 0), kind='hole')
p.cut('0.5 edge break round the inlet', 'Multiaxis Deburr (Ø10 ball)', cq.Solid.makeCone(17.5, 18.3, 0.8, V(-18, 0, -0.5)), at=(-18, 17, 0))

p = job(165, 'Close-spaced blisk', 'expert', 'Ti-6Al-4V', 'Eleven blades cut out of one titanium disc, with 9 mm between them at the hub. Reach, stiffness and tilt all fight each other. Plan the roughing before you touch the finish.', cq.Solid.makeCylinder(60, 34, V(0, 0, -34)), stock_top=1)
hub2 = cq.Solid.makeCone(40, 34, 30, V(0, 0, -30)).fuse(cq.Solid.makeCylinder(40, 4, V(0, 0, -34)))
keep = hub2
for b in ring([blade(30, 60.5, -29, -3, 22, 3, sweep=6)], 11): keep = keep.fuse(b)
p.cut('Eleven blades, 3 thick, leaning 22°', 'Multiaxis Blade Expert (Ø8 ball) + Multiaxis Blade Expert (Ø6 ball)', cq.Solid.makeCylinder(62, 35.5, V(0, 0, -34.5)).cut(keep), at=(48, 0, -14))
p.cut('Bore Ø30 through', 'Helix Bore (Ø16 end mill) + Circle Mill (Ø16 end mill)', holes([(0, 0)], 30, 36)[0], at=(0, 0, 0), kind='hole')
p.cut('6 × Ø5.5 on Ø48', 'Drill (Ø5.5 drill)', holes(bolt_circle(6, 24), 5.5, 36), at=(24, 0, 0), kind='hole')
