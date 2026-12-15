"""Where each shop job goes: the mating parts round it (simplified), in the part's own model coordinates
(parts 16+: as modelled, before build.py centres them; parts 1-15: already centred, Z0 on top).
Each entry: function -> list of (name, solid). Fasteners in the part's own holes are added by build_asm.py."""
import math
import cadquery as cq
from lib import W, prism, sk_circle, sk_rrect, sk_poly, sk_slot, bolt_circle

def cyl(r, z0, z1, x=0, y=0): return cq.Solid.makeCylinder(r, z1 - z0, cq.Vector(x, y, z0))
def tube(ro, ri, z0, z1, x=0, y=0): return cyl(ro, z0, z1, x, y).cut(cyl(ri, z0 - 1, z1 + 1, x, y))
def blk(x0, x1, y0, y1, z0, z1): return cq.Solid.makeBox(x1 - x0, y1 - y0, z1 - z0, cq.Vector(x0, y0, z0))
def hexa(af, z0, z1, x=0, y=0): return prism(sk_poly([(x + af / math.sqrt(3) * math.cos(math.radians(30 + 60 * k)), y + af / math.sqrt(3) * math.sin(math.radians(30 + 60 * k))) for k in range(6)]), z1, z0)
def rot(s, axis, deg, c=(0, 0, 0)): return s.rotate(cq.Vector(*c), cq.Vector(*c) + cq.Vector(*axis), deg)
def mv(s, x=0, y=0, z=0): return s.translate(cq.Vector(x, y, z))
def hbolt(x, y, z, d, L, af=None):  # hex-head bolt, head bottom at z, shank down
    af = af or 1.6 * d
    return hexa(af, z, z + 0.65 * d, x, y).fuse(cyl(d / 2, z - L, z, x, y))
def nut(x, y, z, d): return hexa(1.6 * d, z, z + 0.8 * d, x, y).cut(cyl(d / 2, z - 1, z + d + 1, x, y))
def torus(R, r, x, y, z, axis=(1, 0, 0)):
    return cq.Solid.makeTorus(R, r, cq.Vector(x, y, z), cq.Vector(*axis))
def plate_under(X, Y, H, t=15, m=20): return blk(-X / 2 - m, X / 2 + m, -Y / 2 - m, Y / 2 + m, -H - t, -H)


A = {}
# ---------------------------------------------------------------- the 15 first parts (centred already)
A[1] = lambda: [('Fixture plate (T-slots)', blk(-130, 130, -90, 90, -60, -40).cut(blk(-131, 131, -6, 6, -47, -39))),
                ('Workpiece on the steps', blk(-60, 40, -30, 30, -10, 20).cut(blk(-61, 41, -31, 31, -11, 0)) if False else blk(-55, -10, -38, 38, -10, 15))]
A[2] = lambda: [('Pipe DN50 (Ø60.3)', tube(30.15, 26.6, 0, 120)),
                ('Mating flange', blk(-60, 60, -60, 60, -62, -32).cut(cyl(30.5, -70, 0))),
                ('Gasket', tube(52, 30.5, -32, -30))]
A[3] = lambda: [('Airframe frame web', blk(-90, 90, 40, 46, -80, 20)),
                ('Hydraulic line Ø20 through the bore', rot(cyl(10, -100, 100, 0, 0), (0, 1, 0), 90).translate(cq.Vector(0, 0, 0)) if False else cyl(9.5, -110, 60, -35, -25))]
A[4] = lambda: [('Avionics box (housing)', blk(-80, 80, -50, 50, -112, -12).cut(blk(-74, 74, -44, 44, -106, -11))),
                ('Circuit board', blk(-60, 60, -40, 40, -45, -43))]
A[5] = lambda: [('Mould A-plate (holds the insert)', blk(-110, 110, -80, 80, -40, 0).cut(blk(-70.2, 70.2, -50.2, 50.2, -41, 1))),
                ('Clamp plate', blk(-130, 130, -100, 100, -66, -40))]
A[6] = lambda: [('Soap bar in the dish', mv(cq.Workplane().box(60, 40, 18).edges().fillet(8).val(), -25, 0, 2))] if False else []
A[7] = lambda: [('Pump body', blk(-80, 80, -55, 55, -105, -35).cut(cyl(45, -100, -34, -22, 0))),
                ('Impeller', cyl(40, -60, -42, -22, 0)),
                ('Pump shaft', cyl(8, -160, -42, -22, 0))]
A[8] = lambda: [('Core plate (B side)', blk(-75, 75, -65, 65, -80, -40)),
                ('4 × guide pillar Ø16', cq.Compound.makeCompound([cyl(7.9, -80, 30, x, y) for x, y in ((-62, -52), (62, -52), (-62, 52), (62, 52))]).fuse(cyl(1, 0, 1, 500, 500)) if False else cyl(7.9, -80, 30, -62, -52).fuse(cyl(7.9, -80, 30, 62, -52)).fuse(cyl(7.9, -80, 30, -62, 52)).fuse(cyl(7.9, -80, 30, 62, 52))),
                ('Clamp plate', blk(-95, 95, -85, 85, -110, -80))]
A[9] = lambda: [('Wing spar web', blk(-100, 100, -52, -46, -140, 10)),
                ('Spar cap', blk(-100, 100, -70, -46, -60, -45))]
A[10] = lambda: [('Gearbox housing', blk(-90, 90, -60, 60, -140, -40).cut(blk(-80, 80, -50, 50, -135, -39))),
                 ('Input shaft', cyl(14, -150, 20, 0, -32)),
                 ('Bearing 6006', tube(27.5, 15, -18, -5, 50, 22))]
A[11] = lambda: [('Camshaft', cyl(12, -80, 40)),
                 ('Follower roller', cyl(14, -30, -5, 0, 105)),
                 ('Follower arm', blk(-6, 6, 105, 170, -24, -11))]
A[12] = lambda: [('Door frame (structure)', blk(-110, 110, 45, 52, -60, 10)),
                 ('Hinge pin Ø50', cyl(24.5, -60, 20, -35, 10))]
A[13] = lambda: [('Turbine shaft', cyl(7.9, -120, 60)),
                 ('Blades in the rim slots (4 shown)', cq.Solid.makeBox(1, 1, 1).fuse(cq.Solid.makeBox(1, 1, 1)) if False else
                  blk(98, 170, -6, 6, -38, -2).fuse(blk(-170, -98, -6, 6, -38, -2)).fuse(blk(-6, 6, 98, 170, -38, -2)).fuse(blk(-6, 6, -170, -98, -38, -2)))]
A[14] = lambda: [('Front spar', blk(-150, -140, -70, 70, -100, 60)),
                 ('Rear spar', blk(140, 150, -70, 70, -100, 60)),
                 ('Upper skin', blk(-200, 200, -80, 80, 1, 3))]
A[15] = lambda: [('Chuck body', cyl(100, -70, -30).cut(cyl(20, -71, -29))),
                 ('3 jaws on the scroll', blk(-12, 12, 40, 95, 0, 30).fuse(rot(blk(-12, 12, 40, 95, 0, 30), (0, 0, 1), 120)).fuse(rot(blk(-12, 12, 40, 95, 0, 30), (0, 0, 1), 240)))]

# ---------------------------------------------------------------- shop jobs 16+ (model coordinates)
A[16] = lambda: [('Key ring through the hole', torus(10, 1.2, 46, 0, -3, (0, 1, 0))),
                 ('Bottle cap under the mouth', cyl(14, -12, -7, -40, 6))]
A[17] = lambda: [('M8 hex bolt (13 A/F) in the ring', hexa(13, -6, -0.5, 58, 0).fuse(cyl(4, -60, -6, 58, 0))),
                 ('Plate it holds', blk(20, 100, -30, 30, -70, -60))]
A[18] = lambda: [('Phone in the slot', rot(blk(-38, 38, -4, 4, -6, 150), (1, 0, 0), -12).translate(cq.Vector(0, 7, 0))),
                 ('Desk', blk(-90, 90, -70, 70, -18, -10))]
A[19] = lambda: [('Motor shaft Ø20', cyl(10, -60, 30)),
                 ('Key 6 × 6', blk(-3, 3, 8, 12.8, -20, 0)),
                 ('Motor', cyl(45, -140, -60).fuse(cyl(20, -60, -50)))]
A[20] = lambda: [('Threaded rod M16 (upper)', cyl(8, -12, 70)),
                 ('Threaded rod M16 (lower)', cyl(8, -90, -13))]
A[21] = lambda: [('Mug', tube(42, 38, 0.5, 100).fuse(cyl(42, 0.5, 4)))]
A[22] = lambda: [('Desk edge', blk(-80, 80, -40, 40, -40, -10)),
                 ('Cables in the slots', cq.Solid.makeBox(1, 1, 1) if False else
                  cyl(2.8, -150, 150, -42, 8).rotate(cq.Vector(-42, 8, -5), cq.Vector(-42, 9, -5), 90).translate(cq.Vector(0, 0, -5)) if False else
                  rot(cyl(2.8, -80, 80), (1, 0, 0), 90).translate(cq.Vector(-42, 8, -5)).fuse(rot(cyl(2.8, -80, 80), (1, 0, 0), 90).translate(cq.Vector(-18, 8, -5))).fuse(rot(cyl(2.8, -80, 80), (1, 0, 0), 90).translate(cq.Vector(18, 8, -5))).fuse(rot(cyl(2.8, -80, 80), (1, 0, 0), 90).translate(cq.Vector(42, 8, -5))))]
A[23] = lambda: [('Ball chain', torus(30, 1.2, -22, 10 + 30, -2, (0, 0, 1)) if False else torus(26, 1.2, -22, 36, -2, (0, 0, 1)))]
A[24] = lambda: [('Crank spider (5 arms)', cyl(26, -14, -6).fuse(prism(sk_poly([(0, -6), (56, -6), (56, 6), (0, 6)]), -6, -14)).fuse(rot(prism(sk_poly([(0, -6), (56, -6), (56, 6), (0, 6)]), -6, -14), (0, 0, 1), 72)).fuse(rot(prism(sk_poly([(0, -6), (56, -6), (56, 6), (0, 6)]), -6, -14), (0, 0, 1), 144)).fuse(rot(prism(sk_poly([(0, -6), (56, -6), (56, 6), (0, 6)]), -6, -14), (0, 0, 1), 216)).fuse(rot(prism(sk_poly([(0, -6), (56, -6), (56, 6), (0, 6)]), -6, -14), (0, 0, 1), 288))),
                 ('Crank arm', blk(-12, 12, -170, 0, -30, -14)),
                 ('Bottom bracket axle', cyl(12, -80, 10))]
A[25] = lambda: [('Brushless motor 2207', cyl(14, 0, 30, 54, 0).fuse(cyl(2.5, 30, 42, 54, 0))),
                 ('Propeller (5 in)', blk(54 - 63, 54 + 63, -6, 6, 42, 44)),
                 ('Frame plates', blk(-110, -55, -40, 40, -8, 0).fuse(blk(-110, -55, -40, 40, 20, 22)))]
A[26] = lambda: [('CPU package', blk(-20, 20, -20, 20, -34, -30)),
                 ('Motherboard', blk(-70, 70, -70, 70, -36, -34)),
                 ('Fan 60 mm', blk(-31, 31, -31, 31, -4, 11).cut(cyl(28, -5, 12)).fuse(cyl(10, -4, 11)))]
A[27] = lambda: [('Shift lever', cyl(4.5, -60, 90, -30, 20)),
                 ('Shift knob', cq.Solid.makeSphere(18, cq.Vector(-30, 20, 100), angleDegrees1=-90)),
                 ('Console', blk(-80, 80, -60, 60, -16, -10).cut(blk(-50, 50, -32, 32, -17, -9)))]
A[28] = lambda: [('Shaft Ø25', cyl(12.5, -50, 30)),
                 ('Key 8 × 7', blk(-4, 4, 11, 15.8, -12, 0)),
                 ('Mating gear (pinion)', cyl(30, -12, 0, 0, 82))]
A[29] = lambda: [('Blade root (fir-tree) in the slot', blk(-3, 3, -12, 30, -12, 0) if False else prism(sk_poly([(-3.5, 26), (-3.5, 18), (-8.5, 14), (-8.5, 10), (-3.5, 8), (-3.5, 2), (-7.5, -2), (-7.5, -6), (-3, -8), (-3, -12), (-5.5, -15), (-2.5, -17.5), (2.5, -17.5), (5.5, -15), (3, -12), (3, -8), (7.5, -6), (7.5, -2), (3.5, 2), (3.5, 8), (8.5, 10), (8.5, 14), (3.5, 18), (3.5, 26)]), 2, -14).fuse(blk(-15, 15, 26, 90, -10, -2)))]
A[30] = lambda: [('Fuselage frame', blk(-95, 95, -60, 60, -45, -30)),
                 ('Actuator rod end', cyl(11, -40, 10, 70, -30))]
A[31] = lambda: [('Impeller', cyl(28, -16, -2).fuse(cyl(12, -16, 8))),
                 ('Motor shaft', cyl(7, -120, -10)),
                 ('Pump cover plate', blk(-75, 75, -75, 75, 0.5, 12))]
A[32] = lambda: [('Rocker shaft Ø16', rot(cyl(7.9, -40, 40), (1, 0, 0), 90).translate(cq.Vector(0, 10, -15)) if False else cyl(7.9, -70, 40, 0, 10)),
                 ('Pushrod', cyl(4, -120, -30, -62, 2)),
                 ('Valve stem + spring', cyl(4, -140, -30, 62, 2).fuse(tube(14, 10, -110, -60, 62, 2)))]
A[33] = lambda: [('Joint 1 motor', cyl(30, -80, -30, -80, 0).fuse(cyl(16, -30, 8, -80, 0))),
                 ('Joint 2 bearing + shaft', tube(23.5, 17.5, -10, 0, 80, 0).fuse(cyl(17, -60, 20, 80, 0))),
                 ('Next link', blk(70, 260, -25, 25, 20, 40))]
A[34] = lambda: [('Reaction wheel', cyl(60, 6, 36).cut(cyl(20, 5, 37))),
                 ('Satellite panel', blk(-130, 130, -130, 130, -48, -30))]
A[35] = lambda: [('Spar cap (bolted to the flange)', blk(-170, -69, -45, 45, -60, -45) if False else blk(-200, -69, -50, 50, -45, -30)),
                 ('Clevis pin Ø25', cyl(12.4, -80, 30, 68, 0)),
                 ('Clevis', blk(40, 130, -30, 30, -70, -50).fuse(blk(40, 130, -30, 30, 5, 20)))]
A[36] = lambda: [('Moulded mouse shell (the product)', cq.Solid.makeLoft([cq.Wire.makeEllipse(54, 30, cq.Vector(0, 0, 0.5), cq.Vector(0, 0, 1), cq.Vector(1, 0, 0)), cq.Wire.makeEllipse(46, 24, cq.Vector(4, 0, -11), cq.Vector(0, 0, 1), cq.Vector(1, 0, 0)), cq.Wire.makeEllipse(30, 15, cq.Vector(10, 0, -19), cq.Vector(0, 0, 1), cq.Vector(1, 0, 0))], False).translate(cq.Vector(0, 0, 60))),
                 ('Core plate (B side)', blk(-80, 80, -55, 55, 10, 50)),
                 ('Ejector plate', blk(-60, 60, -40, 40, -110, -95))]
A[37] = lambda: [('Compressor wheel', cyl(55, 5, 20).fuse(cq.Solid.makeCone(40, 12, 40, cq.Vector(0, 0, 20)))),
                 ('Turbo shaft', cyl(5.9, -120, 70)),
                 ('Compressor cover', tube(95, 62, 0, 55))]
A[38] = lambda: [('Rotor shaft with seal knives', cyl(49, -60, 40).fuse(tube(57, 49, -2, 0)).fuse(tube(63, 49, -2, 0)).fuse(tube(69, 49, -2, 0)) if False else cyl(49, -70, 40)),
                 ('Casing flange', tube(95, 86, -45, -25))]
A[39] = lambda: [('Actuator', cyl(14, -10, 60, 70, 0).rotate(cq.Vector(70, 0, 0), cq.Vector(70, 1, 0), 0)),
                 ('Mounting structure', blk(-120, 120, -80, 80, -50, -30))]
A[40] = lambda: [('Wheel bearing', tube(36, 25, -35, 0)),
                 ('Hub', cyl(25, -90, 30).fuse(cyl(60, 30, 38))),
                 ('Brake caliper', blk(-45, 45, 52, 80, 2, 40)),
                 ('Steering track rod', rot(cyl(6, 0, 150), (0, 1, 0), -90).translate(cq.Vector(-75, 15, -17)))]

# ---------------------------------------------------------------- 3D Mill jobs (69-80), model coordinates (Z0 = block top)
def open_above(X, Y, t, gap): return blk(-X / 2, X / 2, -Y / 2, Y / 2, gap, gap + t)
A[69] = lambda: [('Cavity plate (A side, mould open)', open_above(120, 90, 30, 45).cut(blk(-40, 40, -27, 27, 44, 62))), ('Clamp plate', plate_under(120, 90, 30, 20, 25))]
A[70] = lambda: [('Brass sheet being drawn', cyl(60, 22, 23.2)), ('Press bolster', plate_under(110, 110, 32, 20, 20))]
A[71] = lambda: [('Back plate', plate_under(130, 90, 28, 12, 0)), ('Silicone tray (cast in the mould)', open_above(130, 90, 4, 35))]
A[72] = lambda: [('Core plate (B side, mould open)', open_above(130, 130, 35, 50)), ('Clamp plate', plate_under(130, 130, 45, 25, 20))]
A[73] = lambda: [('Aluminium skin being stretched', blk(-90, 90, -65, 65, 12, 13.6)), ('Stretch-press table', plate_under(140, 100, 40, 25, 30))]
A[74] = lambda: [('Core plate (B side, mould open)', open_above(130, 90, 30, 45)), ('Clamp plate', plate_under(130, 90, 35, 20, 20))]
A[75] = lambda: [('Vice fixed jaw', blk(-75, 75, 40, 70, -60, 0)), ('Vice body', blk(-90, 90, -60, 70, -100, -60))]
A[76] = lambda: [('Machining fixture', plate_under(140, 70, 40, 25, 20)), ('Dovetail clamp', blk(-80, -70, -45, 45, -40, -25))]
A[77] = lambda: [('Cure table', plate_under(180, 90, 45, 15, 30)), ('Carbon layup (cured shell)', open_above(170, 80, 2, 6))]
A[78] = lambda: [('Bottom half of the mandrel', blk(-85, 85, -40, 40, -76, -40)), ('Base plate', plate_under(170, 80, 76, 20, 20))]
A[79] = lambda: [('Upper punch (press open)', open_above(160, 90, 40, 50)), ('Die set shoe', plate_under(160, 90, 40, 25, 25))]
A[80] = lambda: [('Wing rib', blk(-95, -89, -70, 70, -80, -40)), ('Wing rib', blk(89, 95, -70, 70, -80, -40)), ('Stringer', blk(-100, 100, -3, 3, -46, -40))]

# what it is and where it sits (shown on the job page)
WHERE = {
 1: ('Fixture locating block', 'Bolted to the fixture plate on the machine table; the workpiece sits on its steps and the angled shoulder.'),
 2: ('Pipe flange DN50', 'Welded to a DN50 pipe, bolted face to face to the mating flange with a gasket between them.'),
 3: ('Hydraulic line bracket (aircraft)', 'Bolted to a frame web; the Ø20 bore holds the hydraulic line.'),
 4: ('Avionics box cover', 'Screwed on top of the electronics box, located by two dowels; the board sits inside.'),
 5: ('Injection mould insert (prototype tool)', 'Sits in a pocket of the mould A-plate, screwed from the back; the dome and pocket shape the plastic part.'),
 6: ('Soap dish', 'A stand-alone product: the dish, the square boss and the drain channel are its shape. No assembly.'),
 7: ('Centrifugal pump cover', 'Bolted over the pump body; the impeller turns under its big pocket, the dome guides the flow.'),
 8: ('Mould cavity plate (A side)', 'Rides on four guide pillars against the core plate; the clamp plate fixes it to the press.'),
 9: ('Wing fitting', 'Bolted to the spar web and cap; the deep pocket saves weight, the ramp carries the load path.'),
 10: ('Gearbox cover', 'Bolted on the gearbox housing; the stepped bores carry the shaft bearings and seal.'),
 11: ('Indexing cam plate', 'Keyed on the camshaft; the follower roller runs on its profile and drives the arm.'),
 12: ('Gear-door hinge bracket', 'Bolted to the door frame; the Ø50 bore takes the hinge bush and pin.'),
 13: ('Turbine disc', 'Shrunk onto the turbine shaft; each slot in the toothed rim holds a blade root.'),
 14: ('Wing rib', 'Sits between the front and rear spar, the skin rivets onto its flanges; the lattice saves weight.'),
 15: ('Lathe chuck scroll plate', 'Turns inside the chuck body; its spiral drives the three jaws in and out together.'),
 16: ('Bottle opener key ring', 'Hangs on a key ring; the mouth lip hooks under the bottle cap.'),
 17: ('13 mm combination spanner', 'Fits an M8 hex bolt (13 across flats) with the ring end or the open jaw.'),
 18: ('Desk phone stand', 'Stands on the desk; the phone leans in the angled slot, the charger cable runs through the cut-out.'),
 19: ('Belt pulley', 'Keyed on the motor shaft; the belt runs on its rim.'),
 20: ('Coupling nut', 'Joins two M16 threaded rods end to end (hangers, tie rods).'),
 21: ('Coaster', 'Lies on the table under a mug; the ring groove catches drips.'),
 22: ('Cable comb', 'Screwed under the desk edge; each slot holds one cable.'),
 23: ('Dog tag', 'Hangs on a ball chain.'),
 24: ('Bicycle chainring', 'Bolted to the five arms of the crank spider; the chain runs on the teeth.'),
 25: ('Drone motor arm', 'Clamped between the frame plates at one end; the motor bolts on the pad at the other.'),
 26: ('CPU heat sink', 'Clamped on the CPU; the fan sits in the seat and blows down through the fins.'),
 27: ('Gear-shift gate', 'Screwed to the console; the shift lever runs in the H channel.'),
 28: ('Spur gear', 'Keyed on a Ø25 shaft, meshes with the pinion.'),
 29: ('Fir-tree slot test coupon', 'A slice of a turbine disc rim: the blade root slides into the slot. Used to prove the slot shape before cutting the real disc.'),
 30: ('Actuator support bracket', 'Bolted to the fuselage frame; the actuator rod end pins into the lug.'),
 31: ('Pump volute', 'The impeller turns in the middle, water leaves through the outlet; the cover closes it on the O-ring.'),
 32: ('Valvetrain rocker arm', 'Pivots on the rocker shaft: the pushrod lifts one end, the other pushes the valve open.'),
 33: ('Robot arm link', 'Between two joints: a motor drives one end, the next joint turns in the bearing at the other.'),
 34: ('Reaction-wheel mount (satellite)', 'Bolted to the satellite panel; the reaction wheel sits on top.'),
 35: ('Wing spar fitting', 'Bolted to the spar cap through the flange; the clevis pin goes through the lug.'),
 36: ('Mould cavity for a computer mouse', 'Closes against the core plate in the press; the plastic mouse shell forms between them.'),
 37: ('Turbo compressor backplate', 'Behind the compressor wheel, on the turbo shaft; the cover closes round the wheel.'),
 38: ('Labyrinth seal ring', 'Bolted in the casing round the rotor shaft; the grooves slow the gas leaking past.'),
 39: ('Topology-optimised bracket', 'Bolted to the structure, carries an actuator through its lugs.'),
 40: ('Race car upright plate', 'Holds the wheel bearing and hub; the brake caliper bolts on the top bosses, the track rod on the arm slot.'),
 69: ('Soap mould core (B side)', 'Screwed to the clamp plate; the A-side cavity plate closes over it and the soap sets in the gap.'),
 70: ('Knob drawing punch', 'Bolted on the press bolster; the ram pushes a brass sheet over the dome to form the knob shell.'),
 71: ('Ice-cube tray mould', 'Screwed to a back plate; silicone is poured over it and peels off as a flexible tray.'),
 72: ('Reflector mould cavity (A side)', 'In the injection mould: the core closes into the bowl and the reflector forms in the gap, then gets metallised.'),
 73: ('Window-frame stretch-form punch', 'On the stretch press table: the skin is gripped at both ends and stretched over the pillow.'),
 74: ('Battery cover mould cavity', 'In the injection mould, A side: the core plate closes on it; the rib slots fill to make the cover ribs.'),
 75: ('Turbine blade soft jaw', 'Bolted to the vice moving jaw: the pocket holds the blade by its airfoil while the root is machined.'),
 76: ('Compressor blade (one side)', 'The blade is machined from a block on a fixture; this side is the suction face, the other side comes next.'),
 77: ('Composite fairing layup tool', 'Bolted on the cure table: carbon plies are laid over the fairing, bagged and cured in the autoclave.'),
 78: ('Bell nozzle forming mandrel', 'Two halves bolted face to face make the mandrel the nozzle liner is formed and welded on.'),
 79: ('Intake lip forming die', 'In the press die set: the punch forms the aluminium lip sheet into the trough.'),
 80: ('Wing skin panel', 'Riveted over the ribs and stringers; the pockets take weight out where the load is low.'),
}

# the real material and its calculator group (Speeds & feeds)
MATERIAL = {
 1: ('Al 6061-T6', 'al', 'Fixture parts: easy to machine, stable, does not rust.'),
 2: ('S355J2 steel', 'steel-low', 'Pipe flanges are structural carbon steel that welds well.'),
 3: ('Ti-6Al-4V', 'ti', 'Aircraft brackets near hot or loaded zones: titanium.'),
 4: ('Al 7075-T6', 'al-7075', 'Light and stiff for a cover that must not flex.'),
 5: ('Al 7075-T651 (prototype mould)', 'al-7075', 'Prototype moulds are cut in aluminium: fast to machine, good for a few thousand shots.'),
 6: ('Al 6061-T6', 'al', 'Anodised aluminium for a bathroom product.'),
 7: ('Al 6061-T6', 'al', 'Light pumps use aluminium covers; heavy ones cast iron.'),
 8: ('P20 (1.2311) pre-hardened ~30 HRC', 'tool-steel', 'The standard steel for plastic mould plates.'),
 9: ('Al 7075-T7351', 'al-7075', 'T7351 resists stress corrosion: the aerospace choice for fittings.'),
 10: ('Al 6082-T6', 'al', 'Machined covers for small gearboxes.'),
 11: ('42CrMo4 +QT (~30 HRC)', 'steel-alloy', 'Cams take contact stress: quenched and tempered alloy steel.'),
 12: ('Ti-6Al-4V', 'ti', 'Landing-gear area brackets: strength and corrosion resistance.'),
 13: ('Inconel 718', 'inconel', 'Turbine discs run hot: nickel superalloy.'),
 14: ('Al-Li 2050-T84', 'al-li', 'Modern wing ribs (A350, A380) are aluminium-lithium plate.'),
 15: ('42CrMo4 +QT', 'steel-alloy', 'Chuck scrolls are alloy steel, hardened after machining.'),
 16: ('Al 6061-T6', 'al', 'Light, anodised in colours.'),
 17: ('31CrV3 chrome-vanadium steel', 'steel-alloy', 'Spanners are Cr-V steel, hardened after machining.'),
 18: ('Al 6061-T6', 'al', 'Anodised aluminium desk accessory.'),
 19: ('Al 6082-T6', 'al', 'Light pulleys for small drives.'),
 20: ('C45 steel', 'steel', 'Plain medium-carbon steel for threaded hardware.'),
 21: ('POM (acetal)', 'plastic', 'Does not scratch the table, does not absorb water.'),
 22: ('Al 6061-T6', 'al', 'Light and anodised.'),
 23: ('Stainless 304', 'stainless', 'Tags must not rust: stainless.'),
 24: ('Al 7075-T6', 'al-7075', 'Chainrings: 7075 for stiffness and wear on the teeth.'),
 25: ('Al 7075-T6', 'al-7075', 'Aluminium arms survive crashes that crack carbon.'),
 26: ('Al 6063-T5', 'al', 'Heat-sink alloy: conducts heat well.'),
 27: ('Al 6061-T6', 'al', 'Anodised, sometimes stainless for the wear edges.'),
 28: ('42CrMo4 +QT', 'steel-alloy', 'Gears: alloy steel, often case or induction hardened after cutting.'),
 29: ('Inconel 718', 'inconel', 'The coupon is cut in the disc material: nickel superalloy.'),
 30: ('Al 7075-T7351', 'al-7075', 'Aerospace fitting alloy.'),
 31: ('Al 6061-T6', 'al', 'Small pumps; larger ones are cast iron or bronze.'),
 32: ('42CrMo4 +QT', 'steel-alloy', 'Rocker arms carry shock loads: alloy steel.'),
 33: ('Al 7075-T6', 'al-7075', 'Robot links: light and stiff.'),
 34: ('Al 7075-T7351', 'al-7075', 'Space structures: light aluminium, stress-corrosion resistant temper.'),
 35: ('Ti-6Al-4V', 'ti', 'Highly loaded wing fittings: titanium.'),
 36: ('P20 (1.2311) pre-hardened ~30 HRC', 'tool-steel', 'Production mould cavity steel.'),
 37: ('Al 2618-T61', 'al-7075', 'Turbo compressor parts: 2618 keeps its strength when hot.'),
 38: ('Ti-6Al-4V', 'ti', 'Compressor seals: titanium (Inconel in the hot section).'),
 39: ('Ti-6Al-4V', 'ti', 'Optimised brackets are usually titanium.'),
 40: ('Al 7075-T6', 'al-7075', 'Uprights are machined from 7075 plate.'),
 69: ('Al 6061-T6 (prototype mould)', 'al', 'Soap moulds see no pressure: aluminium is plenty.'),
 70: ('Al 6061-T6', 'al', 'Short-run drawing punches for soft brass: aluminium does it.'),
 71: ('Al 6082-T6', 'al', 'Silicone does not wear the mould: plain aluminium.'),
 72: ('P20 (1.2311) pre-hardened ~30 HRC', 'tool-steel', 'Production mould cavity steel; it polishes to a mirror.'),
 73: ('Al 7075-T651', 'al-7075', 'Stretch-form punches for prototypes; production ones are steel or zinc alloy.'),
 74: ('P20 (1.2311) pre-hardened ~30 HRC', 'tool-steel', 'The standard cavity steel.'),
 75: ('Al 6082-T6', 'al', 'Soft jaws are aluminium so they never mark the blade.'),
 76: ('Ti-6Al-4V (annealed)', 'ti', 'Fan and low-pressure compressor blades are titanium.'),
 77: ('Invar 36', 'invar', 'Invar grows almost as little as carbon fibre when it heats: the part comes off the right size.'),
 78: ('P20 (1.2311) pre-hardened ~30 HRC', 'tool-steel', 'Forming mandrels: tough pre-hardened tool steel.'),
 79: ('Hardened tool steel ~52 HRC', 'hard-55', 'Forming dies are hardened so the sheet does not wear them; finish after hardening.'),
 80: ('Al 7075-T651', 'al-7075', 'Upper wing skins are 7075 for compression strength.'),
}
