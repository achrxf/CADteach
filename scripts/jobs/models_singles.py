"""One toolpath at a time: a small part for each toolpath the 2D jobs did not cover (first + harder)."""
import math
from lib import *

S = []


def single(n, op, tier, name, mat, blurb, X, Y, H, r=2):
    p = Part(n, name, 'single', mat, blurb, tier=tier, op=op)
    p.body(prism(sk_rrect(X, Y, r), 0, -H)); S.append(p); return p


def edge_tool(solid, sel, kind, size):
    """Material an edge break removes: the solid before minus the solid after."""
    w = cq.Workplane().add(solid).edges(sel)
    after = (w.chamfer(size) if kind == 'chamfer' else w.fillet(size)).val()
    return solid.cut(after)


def cone_cut(x, y, d_top, angle=90, z=0):
    h = d_top / 2 / math.tan(math.radians(angle / 2))
    return cq.Solid.makeCone(0, d_top / 2 + UP, h + UP, cq.Vector(x, y, z - h), cq.Vector(0, 0, 1))


# Engrave
p = single(41, 'engrave', 1, 'Serial plate', 'Al 6061-T6', 'A name plate: engrave the part number and the serial, 0.3 deep, with a 60° engraver.', 80, 40, 5)
p.cut('“P/N 4471-02”', 'Engrave', text_cut('P/N 4471-02', 6, 0, 7), at=(0, 7, 0))
p.cut('“SN 0042”', 'Engrave', text_cut('SN 0042', 6, 0, -8), at=(0, -8, 0))
p = single(42, 'engrave', 2, 'Filled-letter badge', 'Brass CuZn39Pb3', 'Big filled letters: the engraver clears the inside of each letter (rough) and cleans the outline (finish), 0.8 deep.', 90, 50, 6)
p.cut('“CNC” filled letters 0.8 deep', 'Engrave — rough + finish', text_cut('CNC', 26, 0, 2, 0.8), at=(0, 2, 0))
p.cut('Border line, 0.3 deep', 'Engrave (or Contour comp Off)', cut_from(cq.Sketch().rect(82, 42).rect(80, 40, mode='s'), 0, 0.3), at=(0, -20, 0))

# Blend Mill
wave = lambda f, y0, a: [(x, y0 + a * math.sin(f * x)) for x in range(-60, 61, 5)]
p = single(43, 'blend-mill', 1, 'Curved channel', 'Al 6061-T6', 'A channel between two wavy walls, 6 deep: Blend Mill passes morph from one wall to the other.', 100, 60, 15)
p.cut('Channel between two curves, 6 deep', 'Blend Mill', cut_from(sk_poly(wave(0.05, -12, 6) + list(reversed(wave(0.05, 12, 6)))), 0, 6), at=(0, 0, -6))
p = single(44, 'blend-mill', 2, 'Tapering race', 'Al 7075-T6', 'A track that narrows from 34 to 12 wide while it bends: the passes must squeeze together, 10 deep.', 120, 70, 20)
lo = [(x, -17 + 11 * (x + 55) / 110 + 8 * math.sin(x / 25)) for x in range(-65, 66, 5)]; hi = [(x, 17 - 11 * (x + 55) / 110 + 8 * math.sin(x / 25)) for x in range(65, -66, -5)]
p.cut('Narrowing race, 10 deep', 'Blend Mill (Zigzag) + depth cuts', cut_from(sk_poly(lo + hi), 0, 10), at=(0, 0, -10))

# FBM Mill
p = single(45, 'fbm-mill', 1, 'Pocket plate for FBM', 'Al 6082-T6', 'Three pockets of different depths: let FBM Mill find them, then check what it wrote.', 120, 80, 20)
p.cut('Pocket 40 × 30 R5, 8 deep', 'FBM Mill', cut_from(sk_rrect(40, 30, 5, -30, 12), 0, 8))
p.cut('Pocket Ø30, 12 deep', 'FBM Mill', cut_from(sk_circle(30, 30, 12), 0, 12))
p.cut('Pocket 70 × 16 R8, 5 deep', 'FBM Mill', cut_from(sk_rrect(70, 16, 8, 0, -22), 0, 5))
p = single(46, 'fbm-mill', 2, 'Stepped block for FBM', 'Al 6082-T6', 'Open steps, an open pocket and a closed pocket with an island: harder for feature recognition.', 120, 80, 30)
p.cut('Open step 20 wide, 10 deep', 'FBM Mill', cut_from(sk_rrect(20, 82, 0, -50, 0), 0, 10), at=(-50, 0, -10))
p.cut('Open pocket 30 × 40 to the edge, 15 deep', 'FBM Mill', cut_from(sk_rrect(36, 56, 5, 48, 17), 0, 15), at=(45, 22, -15))
p.cut('Pocket 40 × 34 round a Ø14 island, 12 deep', 'FBM Mill', cut_from(cq.Sketch().push([(0, -10)]).rect(40, 34).reset().vertices().fillet(6).push([(0, -10)]).circle(7, mode='s'), 0, 12), at=(-12, -10, -12))

# Chamfer Drill
p = single(47, 'chamfer-drill', 1, 'Mixed hole plate', 'Al 6061-T6', 'Holes of three sizes already drilled: chamfer all of them 0.5 × 45° with one spot drill in one operation.', 100, 60, 12)
pts = [(-35, 15), (-35, -15), (0, 15), (0, -15), (35, 15), (35, -15)]; ds = [5, 5, 8.5, 8.5, 10.2, 10.2]
p.cut('6 holes Ø5 / Ø8.5 / Ø10.2, through', 'Drill (already done)', [holes([q], d, 13)[0] for q, d in zip(pts, ds)], kind='hole')
p.cut('0.5 × 45° on every hole', 'Chamfer Drill', [cone_cut(x, y, d + 1) for (x, y), d in zip(pts, ds)], kind='hole', at=(0, 15, 0))
p = single(48, 'chamfer-drill', 2, 'Countersunk cover', 'Al 5083', 'Countersinks for M4, M5 and M6 flat-head screws (90°): the depth changes with each size.', 120, 70, 8)
cs = [((-45, 25), 4.5, 8.4), ((-45, -25), 4.5, 8.4), ((0, 25), 5.5, 10.4), ((0, -25), 5.5, 10.4), ((45, 25), 6.6, 12.4), ((45, -25), 6.6, 12.4)]
p.cut('6 × clearance holes', 'Drill', [holes([q], d, 9)[0] for q, d, _ in cs], kind='hole')
p.cut('6 × countersinks 90° Ø8.4 / Ø10.4 / Ø12.4', 'Chamfer Drill (countersink, by diameter)', [cone_cut(x, y, D) for (x, y), _, D in cs], kind='hole', at=(0, 25, 0))

# Advanced Drill
p = single(49, 'advanced-drill', 1, 'Deep hole block', 'C45 steel', 'Two Ø8 holes 60 deep (7.5×D): slow entry, pecked middle, slow break-out.', 60, 40, 70)
p.cut('2 × Ø8 × 60, blind', 'Advanced Drill (segments)', holes([(-12, 0), (12, 0)], 8, 60), kind='hole')
p = single(50, 'advanced-drill', 2, 'Interrupted deep hole', 'Al 7075-T6', 'A Ø6 hole 45 deep drilled next to a 25 deep slot: for 25 mm the drill breaks into the slot wall on one side. Slow down there.', 60, 50, 60)
p.cut('Slot 10 wide, 25 deep, across the block', 'Slot Mill (open both ends)', cut_from(sk_rrect(10, 52, 0, 0, 0), 0, 25), at=(0, -12, -25))
p.cut('Ø6 × 45, breaking into the slot wall', 'Advanced Drill — slow segment where it breaks into the slot', holes([(6.5, 12)], 6, 45), kind='hole')

# Process Hole
p = single(51, 'process-hole', 1, 'M8 tapped plate', 'Al 6082-T6', 'Eight M8 × 16 holes: one process (spot, Ø6.8 drill, chamfer, tap) applied to all of them.', 100, 70, 20)
pp = [(x, y) for x in (-36, -12, 12, 36) for y in (-20, 20)]
p.cut('8 × M8 × 16 (Ø6.8 × 20)', 'Process Hole — spot, drill, chamfer, tap', holes(pp, 6.8, 20) + [cone_cut(x, y, 9) for x, y in pp], kind='hole')
p = single(52, 'process-hole', 2, 'Three hole processes', 'Al 6082-T6', 'Three kinds of hole on one plate, each with its own process from the library: M6, M10 and Ø8 H7.', 120, 70, 25)
p.cut('4 × M6 × 12', 'Process Hole — “M6 tapped”', holes([(-45, -22), (-45, 22), (45, -22), (45, 22)], 5, 15), kind='hole')
p.cut('2 × M10 × 20', 'Process Hole — “M10 tapped”', holes([(-15, 0), (15, 0)], 8.5, 24), kind='hole')
p.cut('2 × Ø8 H7 through', 'Process Hole — “Ø8 H7 reamed”', holes([(0, -25), (0, 25)], 8, 26), kind='hole')

# FBM Drill
p = single(53, 'fbm-drill', 1, 'Hole cluster plate', 'Al 6061-T6', 'Fourteen holes in four sizes, blind and through: press Detect and see how FBM groups them.', 110, 80, 15)
grp = [((-40, y), 5, 16) for y in (-25, -8, 8, 25)] + [((-15, y), 6.8, 12) for y in (-25, 0, 25)] + [((12, y), 8.5, 16) for y in (-25, 0, 25)] + [((40, y), 10, 8) for y in (-25, -8, 8, 25)]
p.cut('14 holes Ø5 / Ø6.8 / Ø8.5 / Ø10', 'FBM Drill', [holes([q], d, dep)[0] for q, d, dep in grp], kind='hole', at=(-40, 25, 0))
p = single(54, 'fbm-drill', 2, 'Counterbore plate', 'C45 steel', 'Counterbored M8 holes and blind dowel holes: FBM must recognise the counterbore as one hole.', 110, 70, 25)
cb = [(-40, -20), (-40, 20), (40, -20), (40, 20)]
p.cut('4 × M8 c’bore Ø14 × 8.6, Ø9 through', 'FBM Drill (counterbore)', holes(cb, 9, 26) + [cut_from(sk_circle(14, x, y), 0, 8.6) for x, y in cb], kind='hole')
p.cut('2 × Ø8 H7 × 15 blind', 'FBM Drill (ream)', holes([(-10, 0), (10, 0)], 8, 15), kind='hole')

# Model Chamfer
base = prism(sk_rrect(90, 60, 6), 0, -20).cut(cut_from(sk_rrect(40, 26, 5), 0, 10))
p = Part(55, 'Chamfered block', 'single', 'Al 6061-T6', 'Break the outside top edge and the pocket rim 1 × 45°: pick the edges on the solid.', tier=1, op='model-chamfer'); S.append(p)
p.body(base); p.cut('1 × 45° on the top edges', 'Model Chamfer', edge_tool(base, '>Z', 'chamfer', 1), at=(45, 0, 0))
base = prism(sk_rrect(100, 70, 4), -8, -33).fuse(prism(sk_circle(36), 0, -8))
for q in [(-36, -22), (36, -22), (-36, 22), (36, 22)]: base = base.cut(holes([q], 8, 27, -8)[0])
base = base.clean()
p = Part(56, 'Boss with chamfers at two levels', 'single', 'Al 7075-T6', 'Edges at two heights: the boss top, the plate top and the holes. One Model Chamfer, the tool tip offset keeps the floor clean.', tier=2, op='model-chamfer'); S.append(p)
p.body(base); p.cut('0.8 × 45° on boss, plate and hole edges', 'Model Chamfer', edge_tool(base, '(not |Z) and (not <Z)', 'chamfer', 0.8), at=(18, 0, 0))

# Swept 2D (rounded edges)
base = prism(sk_rrect(90, 60, 10), 0, -20)
p = Part(57, 'Rounded block', 'single', 'Al 6061-T6', 'An R5 round on the outside top edge: a Ø8 ball sweeps the profile round the outline.', tier=1, op='swept-2d'); S.append(p)
p.body(base); p.cut('R5 round on the top edge', 'Swept 2D (Ø8 ball) — or a corner-rounding tool', edge_tool(base, '>Z', 'fillet', 5), at=(45, 0, -2))
base = prism(sk_rrect(100, 70, 4), 0, -20).cut(cut_from(sk_rrect(50, 34, 8), 0, 12))
p = Part(58, 'Pocket with a rounded rim', 'single', 'Al 6061-T6', 'An R4 round on the inside top edge of a pocket: same idea from the inside, watch the corners.', tier=2, op='swept-2d'); S.append(p)
p.body(base); p.cut('R4 round on the pocket rim', 'Swept 2D (Ø6 ball)', edge_tool(base, cq.selectors.BoxSelector((-30, -20, -0.5), (30, 20, 0.5)), 'fillet', 4), at=(25, 0, -2))

# Swept 3D (ball grooves)
def groove(path_pts, r):
    path = W('XY').spline([cq.Vector(*q) for q in path_pts], includeCurrent=False)
    e = path.val(); t = e.tangentAt(0); o = e.startPoint()
    x = t.cross(cq.Vector(0, 0, 1)); x = x if x.Length > 1e-6 else cq.Vector(1, 0, 0)
    # ball-end groove: the ball's circle plus straight walls up past the top face (open to the top)
    sk = cq.Sketch().circle(r).push([(0, 20)]).rect(2 * r, 40)
    prof = W(cq.Plane(origin=o, xDir=x.normalized(), normal=t.normalized())).placeSketch(sk)
    sol = prof.sweep(path, transition='right').val()
    if sol.Volume() < 0: sol = cq.Solid(sol.wrapped.Reversed())
    return sol


p = single(59, 'swept-3d', 1, 'Wavy ball groove', 'Al 6061-T6', 'An R4 groove that wanders across the top: the ball follows the path, the profile stays the same.', 110, 60, 15)
p.cut('R4 groove along a wave', 'Swept 3D (Ø8 ball)', groove([(x, 12 * math.sin(x / 18), 0) for x in range(-60, 61, 10)], 4), at=(0, 0, -4))
p = single(60, 'swept-3d', 2, 'Ramped ball groove', 'Al 7075-T6', 'An R5 groove that dives from the top face to 12 deep along an S curve: the path moves in Z too.', 120, 70, 25)
def ball_track(pts, r, step=1.5):
    """What a ball end mill leaves when it follows a 3D path: a ball at every step, with its shank above it."""
    e = W('XY').spline([cq.Vector(*q) for q in pts], includeCurrent=False).val(); n = max(2, int(e.Length() / step))
    out = []
    for k in range(n + 1):
        c = e.positionAt(k / n)
        out.append(cq.Solid.makeSphere(r, c, angleDegrees1=-90).fuse(cq.Solid.makeCylinder(r, UP - c.z + 0.5, c)))
    return out
p.cut('R5 groove, Z0 to Z-12', 'Swept 3D (Ø10 ball) — 3D along curve', ball_track([(x, 14 * math.sin(math.pi * x / 40), min(4, -12 * (x + 65) / 130)) for x in range(-75, 76, 5)], 5), at=(0, 0, -6))

# Revolved
p = single(61, 'revolved', 1, 'Spherical dish', 'Al 6061-T6', 'An SR30 dish 12 deep: Revolved spins the profile arc round the centre axis.', 90, 90, 25)
R = (30 ** 2 + 12 ** 2) / 24
p.cut('Spherical dish Ø60 × 12', 'Revolved (Ø10 ball) after a rough', cq.Solid.makeSphere(R, cq.Vector(0, 0, R - 12), angleDegrees1=-90).intersect(prism(sk_circle(62), UP, -13)), at=(0, 0, -12))
p = single(62, 'revolved', 2, 'Domed boss', 'Al 7075-T6', 'A Ø50 boss with a domed top standing 15 high: rough round it, then Revolved over the dome.', 100, 100, 30)
Rd = (25 ** 2 + 8 ** 2) / 16
p.cut('Domed boss Ø50, dome 8 high', 'Dynamic Mill round the boss + Revolved (Ø8 ball)', prism(sk_rrect(102, 102), UP, -15).cut(prism(sk_circle(50), 0, -16).intersect(cq.Solid.makeSphere(Rd, cq.Vector(0, 0, -Rd)))), at=(0, 30, -15))

# Lofted
def loft_cut(wires, top_wire):
    return cq.Solid.makeLoft(wires + [top_wire], False)
p = single(63, 'lofted', 1, 'Square-to-round pocket', 'Al 6061-T6', 'A pocket that starts square at the top and ends round at the bottom, 15 deep.', 90, 90, 25)
sq = lambda s, z: cq.Wire.makePolygon([cq.Vector(-s, -s, z), cq.Vector(s, -s, z), cq.Vector(s, s, z), cq.Vector(-s, s, z)], close=True)
p.cut('Square 50 → Ø30, 15 deep', 'Lofted (Ø6 ball) after a rough', loft_cut([cq.Wire.makeCircle(15, cq.Vector(0, 0, -15), cq.Vector(0, 0, 1))], sq(25, 0.01)).fuse(prism(sk_rrect(50, 50), UP, 0)), at=(0, 0, -15))
p = single(64, 'lofted', 2, 'Funnel through three sections', 'Al 7075-T6', 'An offset funnel: an ellipse at the top, a smaller ellipse halfway, a circle at 18 deep.', 110, 90, 30)
el = lambda a, b, x, z: cq.Wire.makeEllipse(a, b, cq.Vector(x, 0, z), cq.Vector(0, 0, 1), cq.Vector(1, 0, 0))
p.cut('Funnel, 3 sections, 18 deep', 'Lofted (Ø6 ball) — sections in order, same start point', cq.Solid.makeLoft([cq.Wire.makeCircle(9, cq.Vector(18, 0, -18), cq.Vector(0, 0, 1)), el(24, 16, 8, -9), el(42, 30, 0, 0.01)], False).fuse(W('XY').ellipse(42, 30).extrude(UP).val()), at=(18, 0, -18))

# Ruled
p = single(65, 'ruled', 1, 'Tapered boss', 'Al 6061-T6', 'A boss 40 × 30 at the top, 56 × 46 at the bottom, 16 high: straight lines between two chains.', 100, 90, 30)
rr_ = lambda w, h, z: cq.Wire.makePolygon([cq.Vector(-w / 2, -h / 2, z), cq.Vector(w / 2, -h / 2, z), cq.Vector(w / 2, h / 2, z), cq.Vector(-w / 2, h / 2, z)], close=True)
p.cut('Tapered boss, 16 high', 'Dynamic Mill round it + Ruled (Ø6 ball, or a taper tool)', prism(sk_rrect(102, 92), UP, -16).cut(cq.Solid.makeLoft([rr_(56, 46, -16), rr_(40, 30, 0)], True)), at=(0, 38, -16))
p = single(66, 'ruled', 2, 'Twisted pocket', 'Al 7075-T6', 'A pocket whose top and bottom outlines are turned 20° to each other: the walls twist but always lean outward, so a ball reaches them from the top.', 110, 70, 30)
rot = lambda w, h, z, a: cq.Wire.makePolygon([cq.Vector(x * math.cos(math.radians(a)) - y * math.sin(math.radians(a)), x * math.sin(math.radians(a)) + y * math.cos(math.radians(a)), z) for x, y in ((-w / 2, -h / 2), (w / 2, -h / 2), (w / 2, h / 2), (-w / 2, h / 2))], close=True)
p.cut('Twisted pocket 70 × 24 → 30 × 4, 14 deep', 'Ruled (Ø6 ball) — chains in the same direction', cq.Solid.makeLoft([rot(30, 4, -14, -10), rot(70, 24, 0.01, 10)], True).fuse(cq.Solid.extrudeLinear(cq.Face.makeFromWires(rot(70, 24, 0.01, 10)), cq.Vector(0, 0, UP))), at=(0, 0, -14))

# Coons
def patch_top(X, Y, zf):
    """Tool that leaves a smooth 4-sided face on top: loft through curved sections across X."""
    secs = []
    for k in range(5):
        x = -X / 2 + X * k / 4
        pts = [cq.Vector(x, -Y / 2 + Y * j / 6, zf(x, -Y / 2 + Y * j / 6)) for j in range(7)]
        top = [cq.Vector(x, Y / 2, UP), cq.Vector(x, -Y / 2, UP)]
        e = cq.Edge.makeSpline(pts)
        secs.append(cq.Wire.assembleEdges([e, cq.Edge.makeLine(pts[-1], top[0]), cq.Edge.makeLine(top[0], top[1]), cq.Edge.makeLine(top[1], pts[0])]))
    return cq.Solid.makeLoft(secs, False)
p = single(67, 'coons', 1, 'Saddle face', 'Al 6061-T6', 'The whole top is a saddle: high on two corners, low on the other two. Four boundary curves, one patch.', 80, 60, 30)
p.cut('Saddle top, Z0 to Z-12', 'Coons (Ø8 ball) — 4 curves', patch_top(80, 60, lambda x, y: -6 + 6 * (x / 40) * (y / 30)), at=(0, 0, -6))
p = single(68, 'coons', 2, 'Blended ramp face', 'Al 7075-T6', 'A face that rises from 18 deep at one end to 4 deep at the other, with a crown across: blend it from its edges.', 110, 70, 30)
p.cut('Crowned ramp, Z-20 to Z0', 'Coons (Ø8 ball) — patches along / across', patch_top(110, 70, lambda x, y: -10 + 7 * x / 55 + 3 * (1 - (y / 35) ** 2)), at=(0, 0, -10))
