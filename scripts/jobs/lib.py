"""Small CadQuery kit for the practice jobs. Every part: work zero at the centre of the part, Z0 on the
finished top, Z negative into the part. A part is a base solid plus features (cuts and adds), each with
a letter, a description and the toolpath text shown in the viewer and on the job page."""
import math
import cadquery as cq

W = cq.Workplane
UP = 1.0  # cutting tools start this far above the face they cut from


def safe(make, r):
    """Sketch with its corners rounded to r, or smaller if OCC cannot do r."""
    for rr in (r, r * 0.6, r * 0.3, 0):
        try:
            s = make()
            if rr > 0: s = s.reset().vertices().fillet(rr)
            W('XY').placeSketch(s).extrude(1).val()
            return s
        except Exception:
            continue
    raise RuntimeError('bad sketch')


def sk_rrect(w, h, r=0, x=0, y=0, a=0):
    return safe(lambda: cq.Sketch().push([cq.Location(cq.Vector(x, y, 0), cq.Vector(0, 0, 1), a)]).rect(w, h), r)


def sk_circle(d, x=0, y=0):
    return cq.Sketch().push([(x, y)]).circle(d / 2)


def sk_poly(pts, r=0):
    return safe(lambda: cq.Sketch().polygon(list(pts) + [pts[0]]), r)


def sk_slot(x1, y1, x2, y2, w):
    L = math.hypot(x2 - x1, y2 - y1); a = math.degrees(math.atan2(y2 - y1, x2 - x1))
    return cq.Sketch().push([cq.Location(cq.Vector((x1 + x2) / 2, (y1 + y2) / 2, 0), cq.Vector(0, 0, 1), a)]).slot(L, w)


def prism(sk, z_top, z_bot):
    """Solid from a sketch between two Z levels."""
    return W('XY').workplane(offset=z_bot).placeSketch(sk).extrude(z_top - z_bot).val()


def wire_prism(wp2d, z_top, z_bot):
    """wp2d: function(Workplane at z_bot) -> closed 2D wire Workplane."""
    return wp2d(W('XY').workplane(offset=z_bot)).extrude(z_top - z_bot).val()


def cut_from(sk, z_face, depth, draft=0):
    """Pocket tool: from z_face (plus UP) down `depth`."""
    if draft:
        return W('XY').workplane(offset=z_face - depth).placeSketch(sk).extrude(depth + UP, taper=-draft).val()
    return prism(sk, z_face + UP, z_face - depth)


def holes(pts, d, depth, z_face=0):
    return [prism(sk_circle(d, x, y), z_face + UP, z_face - depth) for x, y in pts]


def bolt_circle(n, r, a0=0, cx=0, cy=0):
    return [(cx + r * math.cos(math.radians(a0 + 360 * k / n)), cy + r * math.sin(math.radians(a0 + 360 * k / n))) for k in range(n)]


def text_cut(txt, size, x, y, depth=0.3, z_face=0, a=0):
    t = W('XY').workplane(offset=z_face + UP).center(x, y).transformed(rotate=(0, 0, a)).text(txt, size, -(depth + UP), kind='bold', halign='center', valign='center')
    return t.val()


def union(shapes):
    s = shapes[0]
    for o in shapes[1:]: s = s.fuse(o)
    return s


class Part:
    def __init__(self, n, name, level, mat, blurb, stock_top=3, test=False, tier=None, op=None):
        self.n, self.name, self.level, self.mat, self.blurb = n, name, level, mat, blurb
        self.stock_top, self.test, self.tier, self.op = stock_top, test, tier, op
        self.base = None; self.feats = []

    def body(self, solid):
        self.base = solid; return self

    def cut(self, what, how, tools, at=None, kind='cut'):
        self.feats.append(dict(op='cut', name=what, how=how, tools=tools if isinstance(tools, list) else [tools], at=at, kind=kind)); return self

    def add(self, what, how, tools, at=None):
        self.feats.append(dict(op='union', name=what, how=how, tools=tools if isinstance(tools, list) else [tools], at=at, kind='add')); return self

    def solid(self):
        s = self.base
        for f in self.feats:
            if f['op'] == 'union':
                for t in f['tools']: s = s.fuse(t)
        for f in self.feats:
            if f['op'] == 'cut':
                for t in f['tools']: s = s.cut(t)
        if getattr(self, 'noclean', False): return s
        try:
            return s.clean()
        except Exception:
            return s


def cut_rounded(pts, r, z_face, depth):
    """Pocket tool from a polyline whose corners are rounded to r by offsetting in then out (what the tool can reach)."""
    w = W('XY').workplane(offset=z_face - depth).polyline(list(pts)).close().offset2D(-r, 'intersection').offset2D(r, 'arc')
    return w.extrude(depth + UP).val()
