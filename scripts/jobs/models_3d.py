"""3D Mill practice parts (69+): shop jobs by level, and one 3D toolpath at a time. Same rules as the 2D ones:
work zero at the centre of the part's box, Z0 on the finished top, cut with 3-axis tools from the top.
Every concave round is at least the radius of the ball or bull nose named in the toolpath text."""
import math
import cadquery as cq
from lib import *

D3 = []


def job3(n, name, level, mat, blurb, **kw):
    p = Part(n, name, level, mat, blurb, **kw); p.product = 'mill-3d'; D3.append(p); return p


def single3(n, op, tier, name, mat, blurb, X, Y, H, r=2):
    p = Part(n, name, 'single', mat, blurb, tier=tier, op=op); p.product = 'mill-3d'; D3.append(p)
    p.body(prism(sk_rrect(X, Y, r), 0, -H)); return p


def block(X, Y, H, r=0):
    return prism(sk_rrect(X, Y, r), 0, -H)


def drafted(sk, z0, h, draft=0, rtop=0, rvert=0):
    """A solid standing on z0, h high, walls leaning in by `draft` degrees, top edges rounded rtop."""
    s = W('XY').workplane(offset=z0).placeSketch(sk).extrude(h, taper=draft).val()
    if rtop:
        try: s = W().add(s).faces('>Z').edges().fillet(rtop).val()
        except Exception: pass
    return s


def foot_round(solid, z, r, box=200):
    """Round the concave edges where walls meet the floor at z (what a bull nose / ball leaves)."""
    try:
        out = W().add(solid).edges(cq.selectors.BoxSelector((-box, -box, z - 0.05), (box, box, z + 0.05))).fillet(r).val()
        return out if out.isValid() else solid
    except Exception:
        return solid


def around(X, Y, H, z_floor, keep, foot=0, r=0):
    """The material taken off round raised shapes: the block above z_floor minus what stays (keep: solids standing on
    the floor). foot rounds the concave edges at the floor."""
    after = block(X, Y, H, r).cut(prism(sk_rrect(X + 2, Y + 2), UP, z_floor))
    for k in keep: after = after.fuse(k)
    after = after.clean()
    if foot: after = foot_round(after, z_floor, foot, max(X, Y))
    return block(X, Y, H, r).cut(after)


def cavity(sk, depth, draft=0, rbot=0, z=0):
    """A drafted pocket from z down `depth`, floor edges rounded rbot, open to the top (+UP)."""
    s = W('XY').workplane(offset=z).placeSketch(sk).extrude(-depth, taper=draft).val()
    if rbot:
        try: s = W().add(s).faces('<Z').edges().fillet(rbot).val()
        except Exception: pass
    return s.fuse(prism(sk, z + UP, z - 0.01)).clean()


def cavity_face(f, depth, draft=0, rbot=0, z=0):
    """cavity() from a face (outlines a Sketch cannot round, like an airfoil)."""
    s = W('XY').add(f.translate(cq.Vector(0, 0, z))).wires().toPending().extrude(-depth, taper=draft).val()
    if rbot:
        try: s = W().add(s).faces('<Z').edges().fillet(rbot).val()
        except Exception: pass
    return s.fuse(face_prism(f, z + UP, z - 0.01)).clean()


def above(X, Y, zf, nx=9, ny=7, zmin=None):
    """The material above a smooth surface z = zf(x, y) over an X × Y box (a loft through spline sections)."""
    secs = []
    for k in range(nx):
        x = -X / 2 + X * k / (nx - 1)
        pts = [cq.Vector(x, -Y / 2 + Y * j / (ny - 1), zf(x, -Y / 2 + Y * j / (ny - 1))) for j in range(ny)]
        top = [cq.Vector(x, Y / 2, UP), cq.Vector(x, -Y / 2, UP)]
        e = cq.Edge.makeSpline(pts)
        secs.append(cq.Wire.assembleEdges([e, cq.Edge.makeLine(pts[-1], top[0]), cq.Edge.makeLine(top[0], top[1]), cq.Edge.makeLine(top[1], pts[0])]))
    return cq.Solid.makeLoft(secs, False)


def cap(d, h, z0):
    """A spherical cap: base circle Ø d on z0, h high."""
    R = ((d / 2) ** 2 + h ** 2) / (2 * h)
    return cq.Solid.makeSphere(R, cq.Vector(0, 0, z0 + h - R), angleDegrees1=-90).intersect(prism(sk_circle(d + 0.02), z0 + h + 1, z0))


def dish(d, h, z0=0):
    """A spherical dish: Ø d at z0, h deep, open to the top."""
    R = ((d / 2) ** 2 + h ** 2) / (2 * h)
    return cq.Solid.makeSphere(R, cq.Vector(0, 0, z0 - h + R), angleDegrees1=-90).intersect(prism(sk_circle(d + 0.02), z0 + 0.01, z0 - h - 1)).fuse(prism(sk_circle(d), z0 + UP, z0 - 0.01)).clean()


def ball_track(pts, r, step=1.5):
    """What a ball end mill leaves following a 3D path: a ball at every step with its shank above it."""
    e = W('XY').spline([cq.Vector(*q) for q in pts], includeCurrent=False).val(); n = max(2, int(e.Length() / step))
    out = []
    for k in range(n + 1):
        c = e.positionAt(k / n)
        out.append(cq.Solid.makeSphere(r, c, angleDegrees1=-90).fuse(cq.Solid.makeCylinder(r, UP - c.z + 0.5, c)))
    return out


def revolve_x(profile, x0, x1):
    """A solid of revolution round the X axis: profile(x) = radius, cut in half by the XY plane (top half)."""
    pts = [(x0, 0)] + [(x0 + (x1 - x0) * k / 24, profile(x0 + (x1 - x0) * k / 24)) for k in range(25)] + [(x1, 0)]
    s = W('XZ').polyline(pts).close().revolve(360, (0, 0, 0), (1, 0, 0)).val()
    return s


HOLES4 = lambda X, Y, m=8: [(-X / 2 + m, -Y / 2 + m), (X / 2 - m, -Y / 2 + m), (-X / 2 + m, Y / 2 - m), (X / 2 - m, Y / 2 - m)]


# ======================================================================== shop jobs
# ------------------------------------------------------------ beginner
p = job3(69, 'Soap mould core', 'beginner', 'Al 6061-T6',
         'The B-side core of a soap-bar mould: a drafted bar with a round top, on a flat parting face. One rough, one wall finish, one flat finish: the three moves every 3D job is built from.')
X, Y, H = 120, 90, 30
core = drafted(sk_rrect(76, 50, 14), -16, 16, 5, rtop=5)
p.body(block(X, Y, H))
p.cut('Core 76 × 50, 16 high, 5° draft, R5 top, R3 foot', 'OptiRough (Ø12 bull nose R1) + Waterline (Ø8 ball) + Horizontal Area (Ø12 bull nose R1)', around(X, Y, H, -16, [core], foot=3), at=(0, 25, -8))
p.cut('4 × Ø6.6 thru, mould screws', 'Drill — Ø6.6 drill', holes(HOLES4(X, Y), 6.6, H + 1), kind='hole')

p = job3(70, 'Door knob punch', 'beginner', 'Al 6061-T6',
         'The punch that presses a knob shell: a Ø70 dome 18 high on a base. Rough round it, then one spiral finishes the whole dome with no scallop line.')
X, Y, H = 110, 110, 32
p.body(block(X, Y, H, 6))
p.cut('Dome Ø70 × 18 on the floor', 'Area Roughing (Ø12 bull nose R1) + Spiral (Ø8 ball) + Horizontal Area (Ø12 bull nose R1)', around(X, Y, H, -18, [cap(70, 18, -18)], foot=3, r=6), at=(0, 0, 0))
p.cut('4 × Ø8.5 thru', 'Drill — Ø8.5 drill', holes(HOLES4(X, Y, 10), 8.5, H + 1), kind='hole')

p = job3(71, 'Ice-cube tray mould', 'beginner', 'Al 6082-T6',
         'Six drafted cups 18 deep with round bottoms: the cavity side of a silicone tray mould. Rough them all in one go, finish the walls, then the round bottoms.')
X, Y, H = 130, 90, 28
p.body(block(X, Y, H))
cups = [cavity(sk_rrect(30, 30, 7, x, y), 18, 4, rbot=5) for x in (-38, 0, 38) for y in (-18, 18)]
p.cut('6 cups 30 × 30 R7, 18 deep, 4° draft, R5 floor', 'Area Roughing (Ø8 end mill) + Waterline (Ø8 ball) + Raster (Ø8 ball)', cups, at=(-38, -18, -18))

# ------------------------------------------------------------ intermediate
p = job3(72, 'Reflector mould cavity', 'intermediate', 'P20 tool steel (1.2311)',
         'A Ø90 spherical bowl 28 deep in pre-hardened mould steel: a lamp reflector. Rough it in steps, then a spiral from the centre out leaves a mirror-ready finish.')
X, Y, H = 130, 130, 45
p.body(block(X, Y, H, 6))
p.cut('Bowl Ø90 × 28 (spherical)', 'Area Roughing (Ø16 bull nose R1) + Waterline (Ø10 ball) + Spiral (Ø10 ball)', dish(90, 28), at=(0, 0, -28))
p.cut('4 × M8 for the clamp plate', 'Drill — Ø6.8 drill + tap M8', holes(HOLES4(X, Y, 12), 6.8, 20), kind='hole')

p = job3(73, 'Window stretch-form punch', 'intermediate', 'Al 7075-T651',
         'The punch an aircraft window frame skin is stretched over: a crowned pillow 100 × 60 standing 22 high with drafted sides. Raster the crown, Waterline the sides.')
X, Y, H = 140, 100, 40
pillow_top = lambda x, y: -8 + 8 * max(0.0, 1 - (x / 62) ** 2) * max(0.0, 1 - (y / 40) ** 2)
pillow = drafted(sk_rrect(100, 60, 14), -22, 22, 6).cut(above(104, 64, pillow_top))
p.body(block(X, Y, H))
p.cut('Crowned pillow 100 × 60, 22 high, 6° draft', 'OptiRough (Ø16 bull nose R2) + Raster (Ø10 ball) + Waterline (Ø10 ball)', around(X, Y, H, -22, [pillow], foot=4), at=(0, 0, 0))
p.cut('2 × Ø10 H7 dowel holes', 'Drill — Ø9.8 drill + ream Ø10', holes([(-60, 0), (60, 0)], 10, 16, z_face=-22), kind='hole')

p = job3(74, 'Battery cover cavity', 'intermediate', 'P20 tool steel (1.2311)',
         'The cavity for a moulded battery cover: a drafted pocket 14 deep with two stiffening-rib slots in its floor and R3 corners all round. Pencil cleans what the finish ball could not reach.')
X, Y, H = 130, 90, 35
p.body(block(X, Y, H))
p.cut('Cavity 96 × 56 R10, 14 deep, 3° draft, R4 floor', 'Area Roughing (Ø10 end mill) + Waterline (Ø8 ball) + Horizontal Area (Ø10 bull nose R1)', cavity(sk_rrect(96, 56, 10), 14, 3, rbot=4), at=(0, 0, -14))
p.cut('2 rib slots 6 wide, 5 deep in the floor', 'Area Roughing (Ø5 end mill) + Pencil (Ø6 ball)', [cavity(sk_rrect(70, 6, 2.9, 0, y), 5, 0, rbot=0, z=-14) for y in (-12, 12)], at=(0, 12, -19))

# ------------------------------------------------------------ advanced
airfoil = lambda c, t, x0=0, y0=0, n=24: [(x0 - c / 2 + c * (1 - math.cos(math.pi * k / n)) / 2, y0 + t * 5 * (0.2969 * math.sqrt((1 - math.cos(math.pi * k / n)) / 2) - 0.126 * (1 - math.cos(math.pi * k / n)) / 2 - 0.3516 * ((1 - math.cos(math.pi * k / n)) / 2) ** 2 + 0.2843 * ((1 - math.cos(math.pi * k / n)) / 2) ** 3 - 0.1036 * ((1 - math.cos(math.pi * k / n)) / 2) ** 4)) for k in range(n + 1)]


def airfoil_sk(c, t, x0=0, y0=0, camber=0.06):
    up = [(x, y + camber * c * math.sin(math.pi * (x - x0 + c / 2) / c)) for x, y in airfoil(c, t * c, x0, y0)]
    lo = [(x, 2 * y0 - y + camber * c * math.sin(math.pi * (x - x0 + c / 2) / c)) for x, y in reversed(airfoil(c, t * c, x0, y0))]
    pts = up + lo[1:-1]
    return cq.Sketch().polygon([(round(x, 4), round(y, 4)) for x, y in pts] + [pts[0]])


p = job3(75, 'Turbine blade soft jaw', 'advanced', 'Al 6082-T6',
         'A soft jaw that holds a turbine blade by its airfoil: the blade shape sunk 12 deep with 2° draft and an R3 floor round. The jaw is only as good as the fit: finish the walls with a small ball.')
X, Y, H = 150, 80, 40
p.body(block(X, Y, H))
p.cut('Airfoil pocket, chord 110, 12 deep, 2° draft, R3 floor', 'OptiRough (Ø8 bull nose R0.5) + Waterline (Ø6 ball) + Pencil (Ø6 ball)', cavity_face(round_face(sk_faces(airfoil_sk(110, 0.16, 0, -4))[0], 3, 'open')[0], 12, 2, rbot=3), at=(0, -4, -12))
p.cut('2 × M8 jaw screws, c\'bore Ø14 × 9', 'Drill — Ø9 drill + Ø14 counterbore', holes([(-62, 25), (62, 25)], 9, H + 1) + holes([(-62, 25), (62, 25)], 14, 9), kind='hole')

p = job3(76, 'Compressor blade (suction side)', 'advanced', 'Ti-6Al-4V (annealed)',
         'One side of a compressor blade machined on top of a titanium block: a cambered surface that twists along the span. Ball nose, light steps, steady load — titanium punishes a tool that rubs.')
X, Y, H = 140, 70, 40
blade_top = lambda x, y: -14 + 12 * math.exp(-((y - 6 * x / 70) / 22) ** 2) * (1 - (x / 80) ** 2)
p.body(block(X, Y, H))
p.cut('Blade surface over the 140 span, twisting, down to Z-14 at the edges', 'OptiRough (Ø12 bull nose R1) + Hybrid (Ø8 ball) + Raster (Ø8 ball)', above(X + 2, Y + 2, blade_top, 11, 9), at=(0, 0, -2))

p = job3(77, 'Fairing layup tool', 'advanced', 'Invar 36',
         'A small composite layup tool: the carbon is laid over a streamlined fairing 140 long that rises to 26 high, on a flat flange. Invar so the tool grows like the carbon when it cures.')
X, Y, H = 180, 90, 45
bump = lambda u: (1 - u * u) ** 2 if abs(u) < 1 else 0.0
fair_top = lambda x, y: -26 + 26 * bump(x / 86) * bump(y / 40)
p.body(block(X, Y, H))
p.cut('Fairing 168 × 72, up to 26 high, flange at Z-26', 'OptiRough (Ø16 bull nose R2) + Hybrid (Ø10 ball) + Pencil (Ø6 ball)', above(X + 2, Y + 2, fair_top, 19, 15), at=(0, 0, 0))
p.cut('6 × Ø8.5 thru, bolt to the cure table', 'Drill — Ø8.5 drill', holes([(x, y) for x in (-80, 0, 80) for y in (-38, 38)], 8.5, H + 1), kind='hole')

# ------------------------------------------------------------ expert
p = job3(78, 'Bell nozzle mandrel (top half)', 'expert', 'P20 tool steel (1.2311)',
         'Half a rocket bell nozzle lying along X: the throat necks down to Ø24 and the bell opens to Ø64. Everything is convex from the top, so 3 axes do it: OptiRough, Waterline the flanks, Raster along the axis.')
X, Y, H = 170, 80, 40
bell = lambda x: 12 + 0.0026 * (x + 20) ** 2 if x > -20 else 12 + 0.012 * (x + 20) ** 2
half = revolve_x(lambda x: min(32, bell(x)), -75, 75).translate(cq.Vector(0, 0, -36)).intersect(prism(sk_rrect(160, 80), -36 + 34, -36))
p.body(block(X, Y, H))
p.cut('Bell profile Ø24 throat → Ø64 exit, axis at Z-36', 'OptiRough (Ø16 bull nose R2) + Waterline (Ø10 ball) + Raster (Ø10 ball) + Pencil (Ø6 ball)', around(X, Y, H, -36, [half], foot=3), at=(0, 0, -4))

p = job3(79, 'Intake lip die', 'expert', 'Hardened tool steel 52 HRC',
         'The die that forms an engine intake lip: a wandering trough 22 deep with rolled edges, open at both ends. The block is already hardened, so the rough is light and the finish is everything: small stepovers, constant load.')
X, Y, H = 160, 90, 40
p.body(block(X, Y, H))
p.cut('Lip trough 22 deep, open both ends, rolled edges', 'Area Roughing (Ø16 bull nose R2) + Equal Scallop (Ø10 ball) + Raster (Ø10 ball)', above(X + 2, Y + 2, lambda x, y: -22 * math.exp(-((y + 6 * math.sin(x / 45)) / 20) ** 2), 13, 11), at=(0, 0, -22))
p.cut('4 × M10 die-set screws', 'Drill — Ø8.5 drill + tap M10', holes(HOLES4(X, Y, 10), 8.5, 22), kind='hole')

p = job3(80, 'Curved skin panel with pockets', 'expert', 'Al 7075-T651',
         'A wing skin segment: the outer face is a cylinder R400, and four weight pockets follow the curve underneath with 3 mm floors and R6 corners. The pocket floors are 3D: Scallop them, don\'t step them.')
X, Y, H = 180, 120, 40
skin = lambda x, y: -(400 - math.sqrt(400 ** 2 - x ** 2))
p.body(block(X, Y, H))
p.cut('Top face: cylinder R400 along Y', 'Raster (Ø16 bull nose R2)', above(X + 2, Y + 2, skin, 13, 3), at=(0, 0, 0))
pk = [cavity(sk_rrect(70, 44, 10, x, y), 1, 0) for x in (-44, 44) for y in (-28, 28)]
floor_tool = lambda x0, y0: prism(sk_rrect(70, 44, 10, x0, y0), UP, -40).intersect(above(X + 2, Y + 2, lambda x, y: skin(x, y) - 10, 13, 3))
p.cut('4 pockets 70 × 44 R10, floor 10 below the skin (curved)', 'Area Roughing (Ø12 end mill) + Scallop (Ø12 bull nose R2) + Waterline (Ø12 bull nose R2)', [floor_tool(x, y) for x in (-44, 44) for y in (-28, 28)], at=(44, 28, -14))

# ------------------------------------------------------------ more shop jobs (114-141): 10 per level in all
def ellipse_sk(a, b, x=0, y=0):
    return cq.Sketch().push([(x, y)]).ellipse(a, b)


def revolve_z(profile, z0, z1, n=24):
    """A solid of revolution round the Z axis: radius = profile(z) from z0 (bottom) to z1 (top, radius 0 there)."""
    pts = [(0, z0)] + [(profile(z0 + (z1 - z0) * k / n), z0 + (z1 - z0) * k / n) for k in range(n)] + [(0, z1)]
    return W('XZ').polyline(pts).close().revolve(360, (0, 0, 0), (0, 1, 0)).val()


bump = lambda u: (1 - u * u) ** 2 if abs(u) < 1 else 0.0

# beginner
p = job3(114, 'Drinks coaster mould', 'beginner', 'Al 6061-T6',
         'A Ø90 coaster cavity 6 deep with a 10° wall and an R4 floor round: rough it, run the wall once, sweep the flat floor. Three ejector holes go through the floor.')
X, Y, H = 110, 110, 24
p.body(block(X, Y, H, 6))
p.cut('Cavity Ø90, 6 deep, 10° draft, R4 floor', 'Area Roughing (Ø10 end mill) + Waterline (Ø8 ball) + Horizontal Area (Ø10 bull nose R1)', cavity(sk_circle(90), 6, 10, rbot=4), at=(0, 0, -6))
p.cut('3 × Ø6 ejector holes thru the floor', 'Drill — Ø6 drill', holes(bolt_circle(3, 22, 90), 6, H, z_face=-6), kind='hole')

p = job3(115, 'Computer mouse core', 'beginner', 'Al 7075-T6',
         'The B-side core of a mouse shell: a drafted body whose top crowns down to the back and sides. OptiRough round it, Scallop the crown, Waterline the steep sides.')
X, Y, H = 130, 90, 34
mouse = drafted(sk_rrect(100, 60, 26), -26, 26, 4).cut(above(104, 64, lambda x, y: -4 - 11 * ((x + 10) / 62) ** 2 - 6 * (y / 32) ** 2))
p.body(block(X, Y, H))
p.cut('Mouse body 100 × 60, crowned top, 4° draft', 'OptiRough (Ø12 bull nose R1) + Scallop (Ø8 ball) + Waterline (Ø8 ball)', around(X, Y, H, -26, [mouse], foot=3), at=(-10, 0, -4))
p.cut('4 × Ø6.6 thru, mould screws', 'Drill — Ø6.6 drill', holes(HOLES4(X, Y), 6.6, H + 1, z_face=-26), kind='hole')

p = job3(116, 'Earbud case core', 'beginner', 'Al 6061-T6',
         'A pebble-shaped core: 64 × 46, 20 high, rounded R10 all over the top. Equal Scallop keeps the passes even from the flat top down the roll-over.')
X, Y, H = 100, 80, 28
p.body(block(X, Y, H))
p.cut('Core 64 × 46 R20, 20 high, 3° draft, R10 top', 'Area Roughing (Ø10 end mill) + Equal Scallop (Ø6 ball) + Horizontal Area (Ø10 bull nose R1)', around(X, Y, H, -20, [drafted(sk_rrect(64, 46, 20), -20, 20, 3, rtop=10)], foot=3), at=(0, 0, 0))
p.cut('2 × Ø6 H7 dowel holes', 'Drill — Ø5.8 drill + ream Ø6', holes([(-41, 0), (41, 0)], 6, 16, z_face=-20), kind='hole')

p = job3(117, 'Spoon coining die', 'beginner', 'Al 6082-T6',
         'The lower die that presses a spoon: an oval bowl 12 deep with an R8 bottom, and the handle channel running off the edge. A prototype die, so aluminium.')
X, Y, H = 140, 70, 26
p.body(block(X, Y, H))
p.cut('Bowl 80 × 44 oval, 12 deep, 8° draft, R8 bottom', 'Area Roughing (Ø10 end mill) + Raster (Ø8 ball) + Waterline (Ø8 ball)', cavity(ellipse_sk(40, 22, -28, 0), 12, 8, rbot=8), at=(-28, 0, -12))
p.cut('Handle channel 14 wide, 3 deep, open at the end', 'Area Roughing (Ø8 end mill) + Horizontal Area (Ø8 bull nose R1)', cavity(sk_rrect(72, 14, 6.9, 44, 0), 3, 0, rbot=2), at=(40, 0, -3))

p = job3(118, 'Bracket forming punch', 'beginner', 'Al 7075-T6',
         'A two-step punch that forms a sheet bracket: a drafted base with a higher step on one end, R3 everywhere the tool turns a corner. Rough, Waterline the walls, flat-finish both tops.')
X, Y, H = 120, 80, 34
step = drafted(sk_rrect(90, 50, 8), -24, 12, 3, rtop=3).fuse(drafted(sk_rrect(40, 40, 8, -16, 0), -12, 12, 3, rtop=3))
p.body(block(X, Y, H))
p.cut('Base 90 × 50, 12 high + step 40 × 40, 12 higher, 3° draft', 'OptiRough (Ø12 bull nose R1) + Waterline (Ø8 ball) + Horizontal Area (Ø12 bull nose R1)', around(X, Y, H, -24, [foot_round(step.clean(), -12, 3)], foot=3), at=(-16, 0, 0))
p.cut('2 × Ø8.5 thru, bolts to the press', 'Drill — Ø8.5 drill', holes([(-52, 0), (52, 0)], 8.5, H + 1, z_face=-24), kind='hole')

p = job3(119, 'Cable clip mould half', 'beginner', 'Al 6061-T6',
         'One half of a mould for a plastic cable clip: two R5 half-round channels run right across, and the clip body is a drafted pocket between them.')
X, Y, H = 110, 70, 24
p.body(block(X, Y, H))
p.cut('2 half-round channels R5 across the part', 'Raster (Ø8 ball)', [cq.Solid.makeCylinder(5, X + 4, cq.Vector(-X / 2 - 2, y, 0), cq.Vector(1, 0, 0)) for y in (-18, 18)], at=(0, 18, -5))
p.cut('Clip body pocket 40 × 20 R6, 8 deep, 3° draft, R2 floor', 'Area Roughing (Ø6 end mill) + Waterline (Ø6 ball) + Horizontal Area (Ø6 bull nose R0.5)', cavity(sk_rrect(40, 20, 6), 8, 3, rbot=2), at=(0, 0, -8))

p = job3(120, 'Name badge stamp', 'beginner', 'Al 7075-T6',
         'An oval badge 70 × 44 standing 10 proud with a soft crown: it presses a dome into a tin badge. Rough round it, Scallop the crown, Pencil the foot.')
X, Y, H = 100, 70, 22
badge = drafted(ellipse_sk(35, 22), -12, 12, 5).cut(above(74, 48, lambda x, y: -2 - 6 * (x / 37) ** 2 - 4 * (y / 24) ** 2))
p.body(block(X, Y, H))
p.cut('Oval badge 70 × 44, 10 high, crowned top, R2 foot', 'Area Roughing (Ø10 end mill) + Scallop (Ø6 ball) + Pencil (Ø4 ball)', around(X, Y, H, -12, [badge], foot=2), at=(0, 0, -2))

# intermediate
p = job3(121, 'Headlamp reflector core', 'intermediate', 'P20 tool steel (1.2311)',
         'The core that forms the inside of an oval headlamp reflector: a paraboloid 100 × 72 that drops 18 from its top. Spiral it from the top down: one pass, no seam on the reflective face.')
X, Y, H = 140, 110, 40
refl = drafted(ellipse_sk(50, 36), -30, 30, 2).cut(above(104, 76, lambda x, y: -4 - 18 * ((x / 50) ** 2 + (y / 36) ** 2)))
p.body(block(X, Y, H))
p.cut('Paraboloid 100 × 72, Z-4 to Z-22, 2° skirt to Z-30', 'OptiRough (Ø16 bull nose R1) + Spiral (Ø10 ball) + Waterline (Ø10 ball)', around(X, Y, H, -30, [refl], foot=3), at=(0, 0, -4))
p.cut('4 × M8 for the clamp plate', 'Drill — Ø6.8 drill + tap M8', holes(HOLES4(X, Y, 10), 6.8, 9, z_face=-30), kind='hole')

p = job3(122, 'Access panel doubler die', 'intermediate', 'Al 7075-T651',
         'A die that forms a doubler for an access panel: a pocket 100 × 60 whose floor bulges up 4 mm in the middle. The floor is 3D: Scallop it with a bull nose, don\'t step it with Z levels.')
X, Y, H = 140, 100, 32
floor122 = lambda x, y: -14 + 4 * max(0.0, 1 - (x / 54) ** 2) * max(0.0, 1 - (y / 34) ** 2)
p.body(block(X, Y, H))
p.cut('Pocket 100 × 60 R12, curved floor Z-14 to Z-10', 'Area Roughing (Ø12 end mill) + Scallop (Ø10 bull nose R1) + Waterline (Ø10 bull nose R1)', prism(sk_rrect(100, 60, 12), UP, -40).intersect(above(X + 2, Y + 2, floor122, 13, 9)), at=(0, 0, -10))
p.cut('4 × Ø10 H7 tooling holes', 'Drill — Ø9.8 drill + ream Ø10', holes(HOLES4(X, Y, 10), 10, 20), kind='hole')

p = job3(123, 'Bottle blow mould half', 'intermediate', 'Al 7075-T651',
         'One half of a blow mould for a small bottle lying along X: round bottom, R20 body, shoulder, and an R9 neck open at the end. Aluminium, because it pulls the heat out of the plastic fast.')
X, Y, H = 150, 80, 40
def bottle(x):
    if x < -42: return 20 * math.sqrt(max(0.0, 1 - ((x + 42) / 20) ** 2))
    if x < 30: return 20
    if x < 50: return 9 + 11 * (1 + math.cos(math.pi * (x - 30) / 20)) / 2
    return 9
p.body(block(X, Y, H))
p.cut('Bottle cavity: R20 body, R9 neck open at the end', 'Area Roughing (Ø12 end mill) + Raster (Ø10 ball) + Pencil (Ø6 ball)', revolve_x(bottle, -61.99, X / 2 + 2), at=(-10, 0, -20))
p.cut('2 × Ø8 H7 guide pin holes', 'Drill — Ø7.8 drill + ream Ø8', holes([(-62, 30), (62, -30)], 8, 20), kind='hole')

p = job3(124, 'Connector housing cavity', 'intermediate', 'P20 tool steel (1.2311)',
         'The cavity of a two-level connector housing: a shallow 80 × 44 pocket with a deeper 50 × 24 well inside. Small radii (R2 in the floors), so the last tool in is a Ø4 ball.')
X, Y, H = 120, 80, 32
p.body(block(X, Y, H))
p.cut('Outer pocket 80 × 44 R6, 10 deep, 2° draft, R2 floor', 'Area Roughing (Ø8 end mill) + Waterline (Ø6 ball) + Horizontal Area (Ø6 bull nose R0.5)', cavity(sk_rrect(80, 44, 6), 10, 2, rbot=2), at=(0, 18, -10))
p.cut('Inner well 50 × 24 R5, 8 deeper, R2 floor', 'Area Roughing (Ø6 end mill) + Waterline (Ø4 ball) + Pencil (Ø4 ball)', cavity(sk_rrect(50, 24, 5), 8, 2, rbot=2, z=-10), at=(0, 0, -18))
p.cut('4 × Ø6 ejector holes', 'Drill — Ø6 drill', holes([(-32, -15), (32, -15), (-32, 15), (32, 15)], 6, H + 1, z_face=-10), kind='hole')

p = job3(125, 'Bike saddle core', 'intermediate', 'Al 7075-T651',
         'The core a saddle shell is moulded over: wide at the back, narrow at the nose, rising 24 off the flange. Hybrid does the steep flanks and the gentle top in one toolpath.')
X, Y, H = 180, 100, 36
saddle = lambda x, y: -28 + 25 * bump(x / 82) * bump(y / (22 + 16 * (1 - x / 82) / 2))
p.body(block(X, Y, H))
p.cut('Saddle 160 × 80, 25 high, flange at Z-28', 'OptiRough (Ø16 bull nose R2) + Hybrid (Ø10 ball) + Pencil (Ø6 ball)', above(X + 2, Y + 2, saddle, 19, 15), at=(0, 0, -3))

p = job3(126, 'Throttle-body bellmouth punch', 'intermediate', 'Al 7075-T651',
         'The top half of a bellmouth mandrel lying along X: Ø30 tube flaring to Ø60 at the mouth. All convex from above: OptiRough, Waterline the flanks, Raster along the axis.')
X, Y, H = 150, 80, 36
bell126 = lambda x: 15 + 15 * max(0.0, (x - 10) / 64) ** 2
half126 = revolve_x(bell126, -76, 76).translate(cq.Vector(0, 0, -32)).intersect(prism(sk_rrect(160, 80), 0, -32))
p.body(block(X, Y, H))
p.cut('Bellmouth Ø30 → Ø60, axis at Z-32', 'OptiRough (Ø12 bull nose R1) + Waterline (Ø8 ball) + Raster (Ø8 ball)', around(X, Y, H, -32, [half126], foot=3), at=(0, 0, -2))

p = job3(127, 'Wing-tip light housing core', 'intermediate', 'Al 7075-T651',
         'The core for a wing-tip navigation light housing: a teardrop that rises steeply at the front and runs out long at the back. Equal Scallop keeps the finish even on both.')
X, Y, H = 160, 90, 34
tear = lambda x, y: -26 + 24 * math.exp(-(((x + 20) / (24 if x < -20 else 52)) ** 2 + (y / 24) ** 2))
p.body(block(X, Y, H))
p.cut('Teardrop 24 high on a flange at Z-26', 'OptiRough (Ø12 bull nose R1) + Equal Scallop (Ø8 ball) + Horizontal Area (Ø12 bull nose R1)', above(X + 2, Y + 2, tear, 17, 13), at=(-20, 0, -2))

# advanced
p = job3(128, 'Guide vane forging die', 'advanced', 'Hardened tool steel 45 HRC',
         'The lower die for a forged guide vane: a cambered trough that twists along the 150 span. Hardened, so the rough is light and the Scallop finish carries the job.')
X, Y, H = 170, 80, 36
vane = lambda x, y: -2 - 12 * math.exp(-((y - 7 * x / 75) / 13) ** 2) * (1 - (x / 86) ** 2)
p.body(block(X, Y, H))
p.cut('Vane trough 150 span, up to 14 deep, twisting', 'Area Roughing (Ø10 bull nose R1) + Scallop (Ø8 ball) + Pencil (Ø6 ball)', above(X + 2, Y + 2, vane, 17, 13), at=(0, 0, -14))

p = job3(129, 'Duct elbow mandrel (top half)', 'advanced', 'P20 tool steel (1.2311)',
         'The top half of a 90° duct elbow mandrel: a Ø32 tube bending on R45, with straight legs running off two sides. Bent tubes need every 3D move: rough, Waterline, Scallop, Pencil the foot.')
X, Y, H = 140, 140, 22
# quarter torus centred on (-25, -25), from (20, -25) to (-25, 20); each leg carries straight on to an edge
tube = cq.Solid.makeTorus(45, 16, cq.Vector(-25, -25, -18), cq.Vector(0, 0, 1)).intersect(cq.Solid.makeBox(70, 70, 60, cq.Vector(-25, -25, -50)))
tube = tube.fuse(cq.Solid.makeCylinder(16, 50, cq.Vector(20, -25, -18), cq.Vector(0, -1, 0))).fuse(cq.Solid.makeCylinder(16, 50, cq.Vector(-25, 20, -18), cq.Vector(-1, 0, 0)))
p.body(block(X, Y, H))
p.cut('Ø32 tube bent on R45, legs to two edges, axis at Z-18', 'OptiRough (Ø12 bull nose R1) + Waterline (Ø8 ball) + Scallop (Ø8 ball) + Pencil (Ø6 ball)', around(X, Y, H, -18, [tube.intersect(prism(sk_rrect(X, Y), 0, -18)).clean()], foot=3), at=(7, 7, -2))

p = job3(130, 'Tank end-cap stretch die', 'advanced', 'P20 tool steel (1.2311)',
         'The die a fuel-tank end cap is formed into: a 2:1 ellipsoidal dish Ø110, 27.5 deep. Spiral finishes it in one unbroken pass from the centre out.')
X, Y, H = 150, 150, 45
ell = W('XZ').polyline([(0, 1)] + [(55 * math.sin(math.pi / 2 * k / 24), -27.5 * math.cos(math.pi / 2 * k / 24)) for k in range(25)] + [(55, 1)]).close().revolve(360, (0, 0, 0), (0, 1, 0)).val()
p.body(block(X, Y, H, 8))
p.cut('Ellipsoidal dish Ø110 × 27.5 (2:1)', 'Area Roughing (Ø16 bull nose R2) + Spiral (Ø10 ball) + Waterline (Ø10 ball)', ell, at=(0, 0, -27.5))
p.cut('6 × M10 die-set screws', 'Drill — Ø8.5 drill + tap M10', holes(bolt_circle(6, 66, 0), 8.5, 22), kind='hole')

p = job3(131, 'Radome layup tool', 'advanced', 'Invar 36',
         'A small radome layup tool: a half-ellipsoid Ø90 standing 40 high on a flange. Steep at the foot, flat at the tip: Waterline the flanks, Spiral the top.')
X, Y, H = 130, 130, 48
dome131 = revolve_z(lambda z: 45 * math.sqrt(max(0.0, 1 - ((z + 42) / 40) ** 2)), -42, -2)
p.body(block(X, Y, H, 8))
p.cut('Half-ellipsoid Ø90 × 40 on a flange at Z-42', 'OptiRough (Ø16 bull nose R2) + Waterline (Ø10 ball) + Spiral (Ø10 ball)', around(X, Y, H, -42, [dome131], foot=4, r=8), at=(0, 0, -2))
p.cut('4 × Ø8.5 thru, bolt to the cure table', 'Drill — Ø8.5 drill', holes(HOLES4(X, Y, 12), 8.5, H + 1, z_face=-42), kind='hole')

p = job3(132, 'Winglet layup tool', 'advanced', 'Invar 36',
         'A layup tool for a winglet skin: the face sweeps up hard at one side and twists along the span. Hybrid deals with the change from gentle to steep in one go.')
X, Y, H = 170, 100, 44
wing = lambda x, y: -30 + 4 * (x / 85) + 22 * ((y + 50) / 100) ** 3 + 3 * math.sin(math.pi * (x + 85) / 170) * (y / 50)
p.body(block(X, Y, H))
p.cut('Swept-up face, Z-34 to Z-4, twisting', 'OptiRough (Ø16 bull nose R2) + Hybrid (Ø10 ball) + Raster (Ø10 ball)', above(X + 2, Y + 2, wing, 17, 13), at=(0, 30, -14))

p = job3(133, 'Two-cavity knob mould', 'advanced', 'P20 tool steel (1.2311)',
         'Two dome cavities for plastic knobs and the R3 runner that feeds them from the sprue. The runner is a curve projected on the parting face: Project, with a ball its size.')
X, Y, H = 130, 80, 36
p.body(block(X, Y, H))
p.cut('2 cavities Ø40 × 14 (spherical)', 'Area Roughing (Ø8 end mill) + Spiral (Ø8 ball)', [dish(40, 14).translate(cq.Vector(x, 0, 0)) for x in (-32, 32)], at=(-32, 0, -14))
p.cut('Runner R3 from cavity to cavity', 'Project (Ø6 ball) — runner curve', ball_track([(x, 3 * math.sin(math.pi * x / 26), 0) for x in range(-14, 15, 2)], 3), at=(0, 0, -3))
p.cut('4 × Ø10 guide pin holes', 'Drill — Ø9.8 drill + ream Ø10', holes(HOLES4(X, Y, 10), 10, 24), kind='hole')

p = job3(134, 'Wheel-well fairing die', 'advanced', 'Al 7075-T651',
         'A die for a wheel-well fairing skin: a saddle face, rising along X and falling across Y. Slopes in every direction: Scallop keeps the cusp the same all over.')
X, Y, H = 160, 110, 34
p.body(block(X, Y, H))
p.cut('Saddle face Z-6 to Z-22', 'Area Roughing (Ø16 bull nose R2) + Scallop (Ø10 ball) + Raster (Ø10 ball)', above(X + 2, Y + 2, lambda x, y: -14 + 8 * (x / 81) ** 2 - 8 * (y / 56) ** 2, 13, 11), at=(0, 0, -14))

# expert
p = job3(135, 'Fan blade forging die (lower)', 'expert', 'Hardened tool steel 52 HRC',
         'The lower die for a forged fan blade: a flash land 2 deep, and the blade trough sunk in it, twisting and thinning to the tip. Machined hard: light rough, small steps, constant load.')
X, Y, H = 190, 90, 40
blade135 = lambda x, y: -2 - 12 * math.exp(-((y - 8 * x / 80) / (15 - 5 * (x + 85) / 170)) ** 2) * bump(x / 86)
p.body(block(X, Y, H))
p.cut('Flash land 172 × 64 R10, 2 deep', 'Horizontal Area (Ø10 bull nose R1) + Waterline (Ø6 ball)', cavity(sk_rrect(172, 64, 10), 2, 0, rbot=1), at=(0, 28, -2))
p.cut('Blade trough, 150 span, up to 14 deep', 'Area Roughing (Ø10 bull nose R1) + Scallop (Ø8 ball) + Pencil (Ø6 ball)', above(X + 2, Y + 2, blade135, 19, 15).intersect(prism(sk_rrect(172, 64, 10), UP, -40)), at=(0, 0, -14))

p = job3(136, 'Pitot probe mould half', 'expert', 'P20 tool steel (1.2311)',
         'One half of the mould for a pitot probe cover: a long needle cavity, R3 at the tip, R6 along the stem, flaring to R10 at the base. The tip is the hard part: a Ø6 ball just fits.')
X, Y, H = 150, 60, 30
def probe(x):
    if x < -67: return 3 * math.sqrt(max(0.0, 1 - ((x + 67) / 3) ** 2))
    if x < -40: return 3 + 3 * (1 - math.cos(math.pi * (x + 67) / 27)) / 2
    if x < 20: return 6
    if x < 40: return 6 + 4 * (1 - math.cos(math.pi * (x - 20) / 20)) / 2
    return 10
p.body(block(X, Y, H))
p.cut('Needle cavity R3 tip → R6 stem → R10 base, open at the end', 'Area Roughing (Ø4 end mill) + Raster (Ø6 ball) + Pencil (Ø6 ball)', revolve_x(probe, -69.99, X / 2 + 2), at=(-10, 0, -6))
p.cut('2 × Ø6 H7 guide pin holes', 'Drill — Ø5.8 drill + ream Ø6', holes([(-62, 20), (62, -20)], 6, 16), kind='hole')

p = job3(137, 'Vane cluster EDM electrode', 'expert', 'Copper (EDM electrode)',
         'A copper electrode that sinks three vane airfoils at once: three cambered bosses 16 high with 1° draft, 24 apart. The gaps decide the tool: rough with a Ø6, finish with a Ø4 ball.')
X, Y, H = 110, 90, 24
# trailing edges cut back 10 mm: an electrode edge thinner than 1 mm burns away in the first spark
vanes = [drafted(airfoil_sk(76, 0.15, 4.5, y), -16, 16, 1).intersect(cq.Solid.makeBox(76, 30, 20, cq.Vector(-40, y - 15, -17))) for y in (-26, 0, 26)]
p.body(block(X, Y, H))
p.cut('3 airfoil bosses, chord 66, 16 high, 1° draft, R2 foot', 'OptiRough (Ø6 bull nose R0.5) + Waterline (Ø4 ball) + Pencil (Ø4 ball)', around(X, Y, H, -16, vanes, foot=2), at=(0, 0, 0))

p = job3(138, 'Lug forging die', 'expert', 'Hardened tool steel 52 HRC',
         'The cavity for a forged attachment lug: a round eye and a straight shank in one drafted 7° impression, R4 in the floor. Hardened steel: rough it light, finish it in small steps.')
X, Y, H = 140, 90, 40
lug = round_face(sk_faces(cq.Sketch().push([(30, 0)]).circle(25).reset().push([(-20, 0)]).rect(70, 28).clean())[0], 8, 'open')[0]
p.body(block(X, Y, H))
p.cut('Lug impression: eye Ø50 + shank 70 × 28, 14 deep, 7° draft, R4 floor', 'Area Roughing (Ø10 bull nose R1) + Waterline (Ø8 ball) + Scallop (Ø8 ball)', cavity_face(lug, 14, 7, rbot=4), at=(30, 0, -14))
p.cut('4 × M12 die-set screws', 'Drill — Ø10.2 drill + tap M12', holes(HOLES4(X, Y, 12), 10.2, 24), kind='hole')

p = job3(139, 'Spinner half-mould', 'expert', 'P20 tool steel (1.2311)',
         'One half of the mould for a propeller spinner: a long ogive cavity, R8 at the nose, opening to Ø76 at the base, 38 deep. Deep and narrow at the nose: rough in steps, Raster along it, Waterline the steep sides.')
X, Y, H = 160, 100, 46
nose = lambda x: 38 * math.sqrt(max(0.0, math.sin(math.pi / 2 * min(1.0, (x + 75) / 145))))
p.body(block(X, Y, H))
p.cut('Ogive cavity, R8 nose → Ø76 base, 38 deep, open at the base', 'Area Roughing (Ø16 bull nose R2) + Raster (Ø10 ball) + Waterline (Ø10 ball)', revolve_x(nose, -74.99, X / 2 + 2), at=(0, 0, -30))

p = job3(140, 'Joggled rib layup tool', 'expert', 'Invar 36',
         'A layup tool for a composite rib flange that joggles up 12 mm over 20 mm and is crowned across. The joggle is the test: a smooth step, no flat spots, no dig at the turn.')
X, Y, H = 180, 100, 40
jog = lambda x, y: -18 + 6 * math.tanh(x / 8) + 4 * (1 - (y / 52) ** 2)
p.body(block(X, Y, H))
p.cut('Joggled face, 12 step over 20, crowned 4 across', 'OptiRough (Ø16 bull nose R2) + Hybrid (Ø10 ball) + Raster (Ø10 ball)', above(X + 2, Y + 2, jog, 23, 9), at=(0, 0, -14))

p = job3(141, 'Fin root fairing', 'expert', 'Ti-6Al-4V (annealed)',
         'A titanium fairing that smooths the root of a fin into the body: a ridge 20 high that narrows and drops off along its length. Titanium, so the ball must never rub: even steps and a steady load.')
X, Y, H = 170, 90, 32
ridge = lambda x, y: -24 + 20 * math.exp(-(y / (10 + 10 * (85 - x) / 170)) ** 2) * bump(x / 87)
p.body(block(X, Y, H))
p.cut('Ridge 20 high, narrowing along X, on a floor at Z-24', 'OptiRough (Ø12 bull nose R1) + Hybrid (Ø8 ball) + Pencil (Ø6 ball)', above(X + 2, Y + 2, ridge, 19, 15), at=(-20, 0, -4))

# ======================================================================== one 3D toolpath at a time
sm = 'Al 6061-T6'
p = single3(81, 'optirough', 1, 'Drafted block core', sm, 'A 50 × 34 core 20 high with 3° draft: rough it from a block in deep, even levels.', 100, 70, 26)
p.cut('Core 50 × 34 R8, 20 high, 3° draft', 'OptiRough (Ø10 bull nose R1)', around(100, 70, 26, -20, [drafted(sk_rrect(50, 34, 8), -20, 20, 3, rtop=2)], foot=2), at=(0, 25, -10))
p = single3(82, 'optirough', 2, 'Twin-boss core', 'Al 7075-T6', 'Two bosses of different heights close together: the gap between them is where the tool load jumps.', 120, 80, 32)
p.cut('Bosses Ø36 × 28 and 40 × 30 × 18, 2° draft', 'OptiRough (Ø12 bull nose R1)', around(120, 80, 32, -28, [drafted(sk_circle(36, -28, 0), -28, 28, 2, rtop=3), drafted(sk_rrect(40, 30, 6, 30, 0), -28, 10, 2, rtop=3)], foot=2), at=(0, 30, -14))
p = single3(83, 'area-roughing', 1, 'Drafted pocket', sm, 'A 60 × 40 cavity 18 deep with 4° draft: Area Roughing clears it level by level.', 90, 70, 26)
p.cut('Cavity 60 × 40 R8, 18 deep, 4° draft, R2 floor', 'Area Roughing (Ø10 end mill)', cavity(sk_rrect(60, 40, 8), 18, 4, rbot=2), at=(0, 0, -18))
p = single3(84, 'area-roughing', 2, 'Cavity with a core', 'Al 7075-T6', 'A drafted cavity with a drafted island in the middle: the levels wrap round the island and step out to the walls.', 110, 80, 30)
p.cut('Cavity 80 × 56 R10, 20 deep, round a 30 × 20 island', 'Area Roughing (Ø10 end mill)', cavity(sk_rrect(80, 56, 10), 20, 3, rbot=2).cut(drafted(sk_rrect(30, 20, 5), -21, 21, 3)), at=(0, 20, -20))
p = single3(85, 'waterline', 1, 'Drafted boss walls', sm, 'Steep 8° walls round a 50 × 30 boss: constant-Z passes are what they want.', 90, 70, 24)
p.cut('Boss 50 × 30 R6, 18 high, 8° draft', 'Waterline (Ø8 ball)', around(90, 70, 24, -18, [drafted(sk_rrect(50, 30, 6), -18, 18, 8)], foot=4), at=(0, 20, -9))
p = single3(86, 'waterline', 2, 'Round tower', 'Al 7075-T6', 'A Ø40 tower 30 high with 3° draft and an R5 top: the passes get closer as the top rolls over — add cuts.', 90, 90, 36)
p.cut('Tower Ø40, 30 high, 3° draft, R5 top', 'Waterline (Ø8 ball)', around(90, 90, 36, -30, [drafted(sk_circle(40), -30, 30, 3, rtop=5)], foot=4), at=(0, 25, -15))
p = single3(87, 'scallop', 1, 'Crowned pad', sm, 'A gentle crown over a 70 × 50 pad: Scallop keeps the same cusp on every slope.', 90, 70, 24)
p.cut('Crown, 10 high', 'Scallop (Ø8 ball)', above(92, 72, lambda x, y: -10 + 10 * (1 - (x / 46) ** 2) * (1 - (y / 36) ** 2)), at=(0, 0, 0))
p = single3(88, 'scallop', 2, 'Saddle hump', 'Al 7075-T6', 'A saddle that rises on two corners and dips on the others: slopes in every direction.', 100, 80, 30)
p.cut('Saddle top, Z0 to Z-20', 'Scallop (Ø8 ball)', above(102, 82, lambda x, y: -10 + 10 * (x / 50) * (y / 40)), at=(0, 0, -10))
p = single3(89, 'horizontal-area', 1, 'Three terraces', sm, 'Three flat steps joined by drafted risers: only the flats are cut.', 100, 60, 26)
p.cut('Terraces at Z0, Z-8, Z-16, 5° risers', 'Horizontal Area (Ø10 bull nose R1)', [cavity(sk_rrect(70, 62, 0, 16, 0), 8, 5, rbot=1), cavity(sk_rrect(36, 62, 0, 33, 0), 8, 5, rbot=1, z=-8)], at=(30, 0, -16))
p = single3(90, 'horizontal-area', 2, 'Pocket with two floors', 'Al 7075-T6', 'A drafted pocket whose floor steps down: two flats at two depths, and the walls left alone.', 100, 70, 28)
p.cut('Pocket 80 × 50, floors at Z-10 and Z-18', 'Horizontal Area (Ø10 bull nose R1)', [cavity(sk_rrect(80, 50, 8), 10, 3, rbot=1), cavity(sk_rrect(34, 30, 6, 16, 0), 8, 3, rbot=1, z=-10)], at=(16, 0, -18))
p = single3(91, 'raster', 1, 'Gentle ramp', sm, 'A face that rises 12 over 80 with a soft crown: parallel passes along the slope.', 90, 60, 22)
p.cut('Ramp Z-14 to Z-2, crowned', 'Raster (Ø8 ball)', above(92, 62, lambda x, y: -8 + 6 * x / 45 + 2 * (1 - (y / 30) ** 2)), at=(0, 0, -6))
p = single3(92, 'raster', 2, 'Wave face', 'Al 7075-T6', 'Three waves 8 high across the face: run the passes across them, not along.', 100, 70, 26)
p.cut('Wave face, 3 waves 8 high', 'Raster (Ø8 ball)', above(102, 72, lambda x, y: -12 + 4 * math.cos(2 * math.pi * x / 34), 15, 5), at=(0, 0, -8))
p = single3(93, 'pencil', 1, 'Cavity corners', sm, 'A drafted cavity finished with a Ø10 ball leaves R5 in the R3 corners: Pencil cleans them.', 90, 70, 24)
p.cut('Cavity 60 × 40 R8, 14 deep, R3 floor', 'Pencil (Ø6 ball)', cavity(sk_rrect(60, 40, 8), 14, 3, rbot=3), at=(0, 0, -14))
p = single3(94, 'pencil', 2, 'Core foot fillet', 'Al 7075-T6', 'An R3 round where a drafted core meets the floor: the bigger ball left a step there.', 100, 70, 26)
p.cut('Core 54 × 34, 18 high, R3 foot', 'Pencil (Ø6 ball)', around(100, 70, 26, -18, [drafted(sk_rrect(54, 34, 8), -18, 18, 4, rtop=3)], foot=3), at=(0, 22, -18))
p = single3(95, 'spiral', 1, 'Shallow dish', sm, 'A Ø70 dish 10 deep: one spiral from the centre out, no lifts, no seam.', 90, 90, 20, r=6)
p.cut('Dish Ø70 × 10', 'Spiral (Ø8 ball)', dish(70, 10), at=(0, 0, -10))
p = single3(96, 'spiral', 2, 'Dome', 'Al 7075-T6', 'A Ø64 dome 16 high on a floor: the spiral rides over it from the top down.', 90, 90, 24, r=6)
p.cut('Dome Ø64 × 16', 'Spiral (Ø8 ball)', around(90, 90, 24, -16, [cap(64, 16, -16)], foot=3, r=6), at=(0, 0, 0))
p = single3(97, 'radial', 1, 'Lamp-shade cone', sm, 'A cone Ø70 at the foot to Ø20 at the top, 22 high: spokes run straight down its slope.', 90, 90, 28, r=6)
p.cut('Cone Ø70 → Ø20, 22 high, R3 top', 'Radial (Ø8 ball)', around(90, 90, 28, -22, [drafted(sk_circle(70), -22, 22, math.degrees(math.atan(25 / 22)), rtop=3)], foot=3, r=6), at=(0, 0, 0))
p = single3(98, 'radial', 2, 'Domed boss', 'Al 7075-T6', 'A Ø56 boss with a domed top 10 high: spokes from the centre, tight at the middle, wide at the edge.', 90, 90, 30, r=6)
p.cut('Boss Ø56, 14 high, dome 10', 'Radial (Ø8 ball)', around(90, 90, 30, -24, [prism(sk_circle(56), -10, -24).fuse(cap(56, 10, -10))], foot=3, r=6), at=(0, 0, 0))
p = single3(99, 'hybrid', 1, 'Flat-top core', sm, 'A core with steep walls and a flat top: Z levels on the walls, 3D passes on the top — one toolpath.', 100, 70, 26)
p.cut('Core 56 × 36, 18 high, 10° draft, R6 top', 'Hybrid (Ø8 ball)', around(100, 70, 26, -18, [drafted(sk_rrect(56, 36, 8), -18, 18, 10, rtop=6)], foot=3), at=(0, 22, -9))
p = single3(100, 'hybrid', 2, 'Mixed slopes', 'Al 7075-T6', 'A hill steep on one side and gentle on the other: Hybrid switches style at the limiting angle.', 110, 80, 32)
p.cut('Hill 24 high, steep west, gentle east', 'Hybrid (Ø8 ball)', above(112, 82, lambda x, y: -24 + 24 * math.exp(-(((x + 20) / (14 if x < -20 else 34)) ** 2 + (y / 24) ** 2))), at=(-20, 0, 0))
p = single3(101, 'project-3d', 1, 'Groove on a crown', sm, 'An R2 groove wandering over a crowned top: Project drops a 2D curve onto the surface.', 90, 70, 24)
crown101 = lambda x, y: -8 + 8 * (1 - (x / 46) ** 2) * (1 - (y / 36) ** 2)
p.cut('Crowned top', 'Scallop (Ø8 ball)', above(92, 72, crown101), at=(0, 0, 0))
p.cut('R2 groove, 1 deep, following the crown', 'Project (Ø4 ball) — curves', ball_track([(x, 14 * math.sin(x / 12), crown101(x, 14 * math.sin(x / 12)) - 1) for x in range(-34, 35, 4)], 2), at=(0, 0, -1))
p = single3(102, 'project-3d', 2, 'Spiral groove on a dome', 'Al 7075-T6', 'A spiral oil groove pressed into a dome: Project an existing 2D spiral onto it.', 90, 90, 26, r=6)
p.cut('Dome Ø70 × 14', 'Spiral (Ø8 ball)', around(90, 90, 26, -14, [cap(70, 14, -14)], foot=3, r=6), at=(0, 0, 0))
dz = lambda r: -14 + (math.sqrt(((35 ** 2 + 14 ** 2) / 28) ** 2 - r * r) - ((35 ** 2 + 14 ** 2) / 28 - 14))
p.cut('Spiral groove R1.5, 0.8 deep', 'Project (Ø3 ball) — NCI of a 2D spiral', ball_track([(r * math.cos(r / 4), r * math.sin(r / 4), dz(r) - 0.8) for r in [4 + k * 1.2 for k in range(22)]], 1.5, 1.0), at=(0, 0, 0))
p = single3(103, 'equal-scallop', 1, 'Rounded core', sm, 'A soft core rounded everywhere: Equal Scallop keeps the passes evenly spaced over it all.', 100, 70, 26)
p.cut('Core 60 × 40, 16 high, R10 top', 'Equal Scallop (Ø8 ball)', around(100, 70, 26, -16, [drafted(sk_rrect(60, 40, 12), -16, 16, 5, rtop=10)], foot=4), at=(0, 0, 0))
p = single3(104, 'equal-scallop', 2, 'Free-form button', 'Al 7075-T6', 'A button that is steep on one side and flat on top: the passes must stay even on both.', 100, 80, 28)
p.cut('Button, 20 high, steep south face', 'Equal Scallop (Ø8 ball)', above(102, 82, lambda x, y: -20 + 20 * math.exp(-((x / 30) ** 4 + ((y - 6) / (14 if y < 6 else 30)) ** 2))), at=(0, 6, 0))
p = single3(105, 'blend-3d', 1, 'Curved channel floor', sm, 'A channel whose floor curves up at both ends, between two wavy walls: Blend morphs from one wall to the other.', 110, 70, 26)
w1 = [(x, -14 + 5 * math.sin(x / 16)) for x in range(-60, 61, 5)]; w2 = [(x, 14 + 5 * math.sin(x / 16)) for x in range(60, -61, -5)]
p.cut('Channel between two wavy walls, open ends, floor Z-12 rising to Z-4', 'Blend (Ø8 ball) + Waterline (Ø8 ball)', prism(sk_poly(w1 + w2, 0), UP, -14).intersect(above(112, 72, lambda x, y: -12 + 8 * (x / 55) ** 2)), at=(0, 0, -12))
p = single3(106, 'blend-3d', 2, 'Twisted ramp', 'Al 7075-T6', 'A ramp face whose slope turns along its length: pick the two edge curves and let Blend lay passes across.', 110, 70, 30)
p.cut('Ramp, Z-20 to Z-2, twisting', 'Blend (Ø8 ball)', above(112, 72, lambda x, y: -11 + 9 * (y / 36) * (x / 56) - 2 * math.cos(x / 18)), at=(0, 0, -11))
# classic surface toolpaths
p = single3(107, 'surf-rough-pocket', 1, 'Mould cavity (classic rough)', sm, 'A drafted cavity roughed with the classic Surface Rough Pocket: compare it with Area Roughing.', 90, 70, 26)
p.cut('Cavity 60 × 40 R8, 16 deep, 3° draft', 'Surface Rough Pocket (Ø10 end mill)', cavity(sk_rrect(60, 40, 8), 16, 3, rbot=2), at=(0, 0, -16))
p = single3(108, 'surf-rough-parallel', 1, 'Boss on a block (classic rough)', sm, 'Parallel roughing round a drafted boss, level by level.', 100, 70, 26)
p.cut('Boss 50 × 30, 18 high, 4° draft', 'Surface Rough Parallel (Ø10 end mill)', around(100, 70, 26, -18, [drafted(sk_rrect(50, 30, 6), -18, 18, 4)], foot=2), at=(0, 22, -9))
p = single3(109, 'surf-rough-project', 1, 'Projected slot (classic)', sm, 'A slot curve projected onto a crowned top and roughed down 3 deep.', 90, 70, 24)
crown109 = lambda x, y: -6 + 6 * (1 - (x / 46) ** 2) * (1 - (y / 36) ** 2)
p.cut('Crowned top', 'Scallop (Ø8 ball)', above(92, 72, crown109), at=(0, 0, 0))
p.cut('R3 slot following the crown, 3 deep', 'Surface Rough Project (Ø6 ball)', ball_track([(x, 0, crown109(x, 0) - 3) for x in range(-32, 33, 4)], 3), at=(0, 0, -3))
p = single3(110, 'surf-rough-plunge', 1, 'Deep cavity (plunge rough)', 'Steel 42CrMo4 (Q+T)', 'A deep drafted cavity in steel: plunge roughing pushes the load along the spindle.', 90, 70, 40)
p.cut('Cavity 50 × 34 R8, 30 deep, 2° draft', 'Surface Rough Plunge (Ø12 plunge mill)', cavity(sk_rrect(50, 34, 8), 30, 2, rbot=2), at=(0, 0, -30))
p = single3(111, 'multisurface-pocket', 1, 'Two-level cavity', sm, 'A cavity made of several faces at two depths: one multisurface pocket roughs them together.', 100, 70, 28)
p.cut('Cavity 76 × 50, steps to 20 deep', 'Multisurface Pocket (Ø10 end mill)', [cavity(sk_rrect(76, 50, 8), 10, 3, rbot=2), cavity(sk_rrect(34, 30, 6, 14, 0), 10, 3, rbot=2, z=-10)], at=(14, 0, -20))
p = single3(112, 'surf-finish-contour', 1, 'Drafted wall (classic finish)', sm, 'Steep drafted walls finished with the classic Surface Finish Contour.', 90, 70, 24)
p.cut('Boss 50 × 30, 18 high, 6° draft', 'Surface Finish Contour (Ø8 ball)', around(90, 70, 24, -18, [drafted(sk_rrect(50, 30, 6), -18, 18, 6)], foot=4), at=(0, 20, -9))
p = single3(113, 'surf-flowline', 1, 'Single smooth ramp (flowline)', sm, 'One smooth face that bends along its length: Flowline passes follow it.', 100, 60, 24)
p.cut('Ramp face, Z-16 to Z-2, curving', 'Surface Finish Flowline (Ø8 ball)', above(102, 62, lambda x, y: -9 + 7 * math.sin(x / 32)), at=(0, 0, -9))
