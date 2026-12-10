"""The Indraprastha maquette — one building, modelled as the layers it is built in.

    blender -b -P scripts/maquette/build_maquette.py -- [--bake] [--export] [--save out.blend]

The house is the practice's logo, made buildable: a gable whose lattice runs
navy one way and gold the other, a segmental arch, and a chimney on the skyline.

Geometry is grouped by LAYER (the order a building goes up) and MATERIAL, and
each pair becomes exactly one mesh called `layer__material`. That naming is the
contract with src/components/maquette: the browser reveals, X-rays and builds
the house by layer, and keeps the whole model to ~30 draw calls.

Two outputs:

  house.glb    triangles, UVs, and a second UV set for the baked occlusion
  lines.bin    the same house as drawn lines, int16 and grouped by layer.
               Lines are recorded as each element is modelled rather than
               recovered from the mesh, so a bevel never becomes a double line.

Units are metres. +Z up, the gable faces -Y. Blender's exporter converts to the
browser's +Y up, and lines.bin is written already converted.
"""
import json
import math
import random
import struct
import sys
from pathlib import Path

import bmesh
import bpy
from mathutils import Matrix, Vector

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "public" / "maquette"
ARGS = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []

# Which model this is. build_district.py swaps these and reuses everything else.
NAME = "house"
LAYERS = ["site", "foundation", "frame", "envelope", "interior", "glazing", "landscape"]

# name: (base colour sRGB hex, roughness, metallic, texture, metres per tile)
MATERIALS = {
    "plaster": ("#ece6da", 0.88, 0.0, "concrete", 4.0),
    "concrete": ("#bdb8ae", 0.82, 0.0, "concrete", 3.0),
    "stone": ("#d8d0c1", 0.78, 0.0, "stone", 3.0),
    "brick": ("#cda57a", 0.90, 0.0, "brick", 1.92),
    "timber": ("#8f6a4a", 0.58, 0.0, "timber", 2.4),
    "walnut": ("#4e382a", 0.46, 0.0, "timber", 3.2),
    "steel": ("#182a45", 0.42, 0.35, None, 1.0),
    "zinc": ("#222f44", 0.48, 0.45, None, 1.0),
    "brass": ("#b98a3c", 0.30, 0.95, None, 1.0),
    "glass": ("#9fb4c4", 0.05, 0.0, None, 1.0),
    "water": ("#11273c", 0.04, 0.0, None, 1.0),
    "lamp": ("#ffd9a0", 0.50, 0.0, None, 1.0),
    "leaf": ("#7f8763", 0.85, 0.0, None, 1.0),
    "road": ("#a39d92", 0.92, 0.0, "concrete", 5.0),
    "figure": ("#f4efe6", 0.80, 0.0, None, 1.0),
    "ink": ("#0e1f38", 0.60, 0.0, None, 1.0),
}

# Broad surfaces worth atlas space. Thin or tiny things sample a white texel.
BAKED = {"plaster", "concrete", "stone", "brick", "timber", "walnut", "zinc"}

rnd = random.Random(11)


# --------------------------------------------------------------------------
# Collecting geometry
# --------------------------------------------------------------------------
class Bucket:
    def __init__(self):
        self.verts, self.faces, self.uvs = [], [], []


BAKED_LAYERS = {"site", "foundation", "envelope", "interior"}

buckets: dict[tuple[str, str], Bucket] = {}
lines: dict[str, list[tuple[Vector, Vector]]] = {layer: [] for layer in LAYERS}


def _bucket(layer, mat):
    assert layer in LAYERS and mat in MATERIALS, (layer, mat)
    return buckets.setdefault((layer, mat), Bucket())


def add_mesh(layer, mat, bm, grain=None):
    """Append a bmesh, box-projecting UVs in metres. `grain` is the U axis."""
    b = _bucket(layer, mat)
    scale = MATERIALS[mat][4]
    bm.normal_update()
    for face in bm.faces:
        n = face.normal
        drop = max(range(3), key=lambda i: abs(n[i]))
        u, v = [i for i in range(3) if i != drop]
        if drop != 2 and v != 2:
            u, v = v, u
        if grain is not None and grain != drop and grain == v:
            u, v = v, u
        base = len(b.verts)
        b.verts.extend(vert.co.copy() for vert in face.verts)
        b.faces.append(tuple(range(base, base + len(face.verts))))
        b.uvs.append([(vert.co[u] / scale, vert.co[v] / scale) for vert in face.verts])


def add_line(layer, a, b):
    lines[layer].append((Vector(a), Vector(b)))


def box(layer, mat, lo, hi, bevel=0.025, draw=True, matrix=None):
    lo, hi = Vector(lo), Vector(hi)
    size, centre = hi - lo, (lo + hi) / 2
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts:
        v.co = Vector((v.co.x * size.x, v.co.y * size.y, v.co.z * size.z)) + centre
    if draw:
        for e in bm.edges:
            p, q = (v.co.copy() for v in e.verts)
            if matrix:
                p, q = matrix @ p, matrix @ q
            add_line(layer, p, q)
    bevel = min(bevel, min(size) * 0.3)
    if bevel > 0.004:
        bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bevel, segments=1, affect="EDGES")
    grain = max(range(3), key=lambda i: size[i]) if mat in ("timber", "walnut") else None
    if matrix:
        bm.transform(matrix)
    add_mesh(layer, mat, bm, grain)
    bm.free()


def prism(layer, mat, poly, axis, a, b, bevel=0.0, draw=True, holes=None):
    """Extrude a 2D polygon along an axis. axis 'y': poly is (x, z); 'z': (x, y)."""

    def at(p, t):
        return Vector((p[0], t, p[1])) if axis == "y" else Vector((p[0], p[1], t))

    bm = bmesh.new()
    front = [bm.verts.new(at(p, a)) for p in poly]
    bm.faces.new(front)
    ext = bmesh.ops.extrude_face_region(bm, geom=bm.faces[:])
    shift = at((0, 0), b) - at((0, 0), a)
    bmesh.ops.translate(bm, vec=shift, verts=[v for v in ext["geom"] if isinstance(v, bmesh.types.BMVert)])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    if draw:
        n = len(poly)
        for i in range(n):
            p, q, r = Vector(poly[i]), Vector(poly[(i + 1) % n]), Vector(poly[i - 1])
            add_line(layer, at(p, a), at(q, a))
            add_line(layer, at(p, b), at(q, b))
            # Curves are faceted polygons; only real corners get a depth line.
            if (p - r).length > 1e-6 and (q - p).length > 1e-6 and (p - r).angle(q - p) > math.radians(20):
                add_line(layer, at(p, a), at(p, b))
    if bevel:
        bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bevel, segments=1, affect="EDGES")
    bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4])
    grain = 1 if axis == "y" and mat in ("timber", "walnut") else None
    add_mesh(layer, mat, bm, grain)
    bm.free()


def beam(layer, mat, p0, p1, w, h, up=(0, 0, 1), section="box", draw=True, bevel=0.012):
    """A straight member between two points. section 'I' gives a rolled profile."""
    p0, p1 = Vector(p0), Vector(p1)
    d = p1 - p0
    z = d.normalized()
    x = Vector(up).cross(z)
    if x.length < 1e-4:
        x = Vector((1, 0, 0)).cross(z)
        if x.length < 1e-4:
            x = Vector((0, 1, 0))
    x.normalize()
    y = z.cross(x)
    m = Matrix((x, y, z)).transposed().to_4x4()
    m.translation = p0
    length = d.length
    if section == "I":
        t = h * 0.14
        web = w * 0.14
        poly = [
            (-w / 2, -h / 2), (w / 2, -h / 2), (w / 2, -h / 2 + t), (web, -h / 2 + t),
            (web, h / 2 - t), (w / 2, h / 2 - t), (w / 2, h / 2), (-w / 2, h / 2),
            (-w / 2, h / 2 - t), (-web, h / 2 - t), (-web, -h / 2 + t), (-w / 2, -h / 2 + t),
        ]
        bm = bmesh.new()
        ring0 = [bm.verts.new((x_, y_, 0)) for x_, y_ in poly]
        ring1 = [bm.verts.new((x_, y_, length)) for x_, y_ in poly]
        n = len(poly)
        for i in range(n):
            bm.faces.new((ring0[i], ring0[(i + 1) % n], ring1[(i + 1) % n], ring1[i]))
        bm.faces.new(ring0)
        bm.faces.new(ring1)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
        bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4])
        bm.transform(m)
        add_mesh(layer, mat, bm)
        bm.free()
        if draw:
            for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
                c = Vector((sx * w / 2, sy * h / 2, 0))
                add_line(layer, m @ c, m @ (c + Vector((0, 0, length))))
    else:
        box(layer, mat, (-w / 2, -h / 2, 0), (w / 2, h / 2, length), bevel, draw, m)


def cyl(layer, mat, p0, p1, r0, r1=None, sides=8, draw=False):
    p0, p1 = Vector(p0), Vector(p1)
    r1 = r0 if r1 is None else r1
    d = p1 - p0
    q = d.to_track_quat("Z", "Y").to_matrix().to_4x4()
    q.translation = (p0 + p1) / 2
    bm = bmesh.new()
    bmesh.ops.create_cone(
        bm, cap_ends=True, segments=sides, radius1=r0, radius2=max(r1, 1e-4), depth=d.length
    )
    bm.transform(q)
    add_mesh(layer, mat, bm)
    bm.free()
    if draw:
        add_line(layer, p0, p1)


def ball(layer, mat, c, r, sub=2, scale=(1, 1, 1)):
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=r)
    for v in bm.verts:
        v.co = Vector((v.co.x * scale[0], v.co.y * scale[1], v.co.z * scale[2])) + Vector(c)
    add_mesh(layer, mat, bm)
    bm.free()


# --------------------------------------------------------------------------
# Principal dimensions
# --------------------------------------------------------------------------
FLOOR = 0.45          # finished floor above ground
HALF = 4.85           # half-width of the gable, outside face
EAVE = 6.35
RIDGE = 11.05
WALL = 0.34
Y0, Y1 = -7.2, 7.0    # front rim and back wall of the gable
GLASS_Y = -5.1        # the glazed screen sits back inside a deep reveal
SLOPE = (RIDGE - EAVE) / HALF
FRAMES_Y = [-6.5, -3.9, -1.3, 1.3, 3.9, 6.5]


# --------------------------------------------------------------------------
# SITE — board, ground, contours, water
# --------------------------------------------------------------------------
def site():
    X, Y = 15.0, 10.6
    box("site", "walnut", (-X - 0.45, -Y - 0.45, -1.75), (X + 0.45, Y + 0.45, -0.62), 0.07)

    # Ground slab, cut around the pool so the water has real depth.
    px0, px1, py0, py1 = 6.4, 13.4, -9.0, -5.2
    g0, g1 = -0.62, 0.0
    box("site", "stone", (-X, -Y, g0), (px0, Y, g1), 0.03, draw=False)
    box("site", "stone", (px1, -Y, g0), (X, Y, g1), 0.03, draw=False)
    box("site", "stone", (px0, -Y, g0), (px1, py0, g1), 0.0, draw=False)
    box("site", "stone", (px0, py1, g0), (px1, Y, g1), 0.0, draw=False)
    box("site", "water", (px0, py0, -0.5), (px1, py1, -0.16), 0.0, draw=False)
    for z in (g0, g1):
        c = [(-X, -Y, z), (X, -Y, z), (X, Y, z), (-X, Y, z)]
        for i in range(4):
            add_line("site", c[i], c[(i + 1) % 4])
    for x, y in ((-X, -Y), (X, -Y), (X, Y), (-X, Y)):
        add_line("site", (x, y, g0), (x, y, g1))
    pool = [(px0, py0, 0), (px1, py0, 0), (px1, py1, 0), (px0, py1, 0)]
    for i in range(4):
        add_line("site", pool[i], pool[(i + 1) % 4])

    # Contours: laminated sheets, the way a site model is really made.
    for i in range(5):
        r = 11.6 - i * 1.75
        pts = [(-X, Y)]
        steps = 26
        for s in range(steps + 1):
            t = s / steps * math.pi / 2
            wob = 1 + 0.075 * math.sin(3.2 * t + i * 0.55) + 0.03 * math.sin(7 * t + i)
            pts.append((-X + r * 1.12 * wob * math.cos(t), Y - r * 0.60 * wob * math.sin(t)))
        clean = [pts[0]] + [(min(p[0], X), max(p[1], -Y)) for p in pts[1:]]
        clean[1] = (clean[1][0], Y)
        clean[-1] = (-X, clean[-1][1])
        prism("site", "stone", clean, "z", i * 0.34, (i + 1) * 0.34)

    # Path to the door, and stepping slabs over the water's edge.
    for i in range(4):
        y = -10.25 + i * 0.78
        box("site", "concrete", (-1.5, y, 0.0), (1.5, y + 0.62, 0.07), 0.015)


# --------------------------------------------------------------------------
# FOUNDATION — pads, pedestals, ground slabs
# --------------------------------------------------------------------------
def foundation():
    for y in FRAMES_Y:
        for s in (-1, 1):
            x = s * 4.2
            box("foundation", "concrete", (x - 0.75, y - 0.75, -1.35), (x + 0.75, y + 0.75, -1.02), 0.02)
            box("foundation", "concrete", (x - 0.28, y - 0.28, -1.02), (x + 0.28, y + 0.28, 0.12), 0.02)
    for x in (5.6, 8.8, 12.0):
        for y in (-3.0, 1.1, 5.0):
            box("foundation", "concrete", (x - 0.6, y - 0.6, -1.3), (x + 0.6, y + 0.6, -1.02), 0.02)
            box("foundation", "concrete", (x - 0.22, y - 0.22, -1.02), (x + 0.22, y + 0.22, 0.12), 0.02)

    box("foundation", "concrete", (-5.15, -7.5, 0.12), (5.15, 7.2, FLOOR), 0.03)
    box("foundation", "concrete", (5.15, -3.9, 0.12), (12.6, 5.5, FLOOR), 0.03)
    # Shadow gap under the slabs: the house reads as set down, not stuck on.
    box("foundation", "steel", (-4.95, -7.3, 0.0), (4.95, 7.0, 0.12), 0.0, draw=False)
    box("foundation", "steel", (5.0, -3.7, 0.0), (12.4, 5.3, 0.12), 0.0, draw=False)
    for i in range(2):
        box("foundation", "concrete", (-2.4, -7.98 - i * 0.42, 0.0), (2.4, -7.5 - i * 0.42, 0.30 - i * 0.15), 0.015)


# --------------------------------------------------------------------------
# FRAME — six portals, purlins, the concrete wing
# --------------------------------------------------------------------------
def frame():
    cx, ez, rz = 4.22, EAVE - 0.42, RIDGE - 0.62
    for y in FRAMES_Y:
        for s in (-1, 1):
            beam("frame", "steel", (s * cx, y, FLOOR), (s * cx, y, ez), 0.24, 0.30, up=(1, 0, 0), section="I")
            beam("frame", "steel", (s * cx, y, ez - 0.05), (0, y, rz), 0.24, 0.30, up=(0, 1, 0), section="I")
            # Haunch plates at the knee, where the moment is.
            box("frame", "steel", (s * cx - 0.17, y - 0.14, ez - 0.2), (s * cx + 0.17, y + 0.14, ez + 0.16), 0.01)
        if y > -3.9:
            beam("frame", "steel", (-cx, y, 3.24), (cx, y, 3.24), 0.16, 0.26, section="I")
        # Collar tie.
        beam("frame", "brass", (-1.55, y, rz - 1.50), (1.55, y, rz - 1.50), 0.07, 0.07)
    for s in (-1, 1):
        for k in (0.04, 0.26, 0.50, 0.74, 0.96):
            x, z = s * cx * (1 - k), ez + (rz - ez) * k + 0.2
            beam("frame", "steel", (x, FRAMES_Y[0], z), (x, FRAMES_Y[-1], z), 0.10, 0.12)
        for z in (2.2, 4.4):
            beam("frame", "steel", (s * (cx + 0.1), FRAMES_Y[0], z), (s * (cx + 0.1), FRAMES_Y[-1], z), 0.07, 0.10)
        # Wind bracing in one bay each side.
        for a, b in ((0, 1), (1, 0)):
            y0, y1 = FRAMES_Y[2 + a], FRAMES_Y[2 + b]
            cyl("frame", "brass", (s * cx, y0, FLOOR + 0.2), (s * cx, y1, ez), 0.028, sides=6, draw=True)

    for x in (5.6, 8.8, 12.0):
        for y in (-3.0, 1.1, 5.0):
            box("frame", "concrete", (x - 0.17, y - 0.17, FLOOR), (x + 0.17, y + 0.17, 3.55), 0.02)
    # One thin slab, pulled out past the walls: the chhajja.
    box("frame", "concrete", (5.0, -5.0, 3.55), (13.4, 6.0, 3.87), 0.03)


# --------------------------------------------------------------------------
# ENVELOPE — lime-plastered gable, zinc roof, brick
# --------------------------------------------------------------------------
def wall_with_openings(x0, x1, openings):
    """A side wall between the rims, built as the solid parts around openings."""
    z0, z1 = FLOOR, EAVE - 0.02
    y = Y0
    for a, b, lo, hi in openings:
        box("envelope", "plaster", (x0, y, z0), (x1, a, z1), 0.0, draw=False)
        if lo > z0:
            box("envelope", "plaster", (x0, a, z0), (x1, b, lo), 0.0, draw=False)
        if hi < z1:
            box("envelope", "plaster", (x0, a, hi), (x1, b, z1), 0.0, draw=False)
        for xx in (x0, x1):
            c = [(xx, a, lo), (xx, b, lo), (xx, b, hi), (xx, a, hi)]
            for i in range(4):
                add_line("envelope", c[i], c[(i + 1) % 4])
        y = b
    box("envelope", "plaster", (x0, y, z0), (x1, Y1, z1), 0.0, draw=False)
    for xx in (x0, x1):
        add_line("envelope", (xx, Y0, z0), (xx, Y1, z0))
        add_line("envelope", (xx, Y0, z0), (xx, Y0, z1))
        add_line("envelope", (xx, Y1, z0), (xx, Y1, z1))


LEFT_OPENINGS = [(-2.9, -2.2, 0.9, 5.6), (-0.6, 0.1, 0.9, 5.6), (1.7, 2.4, 0.9, 5.6), (4.0, 4.7, 0.9, 5.6)]
RIGHT_OPENINGS = [(-4.4, -3.2, FLOOR, 2.9), (-2.9, -2.2, 4.3, 5.7), (-1.2, -0.5, 4.3, 5.7), (4.6, 5.8, 4.3, 5.7)]


def envelope():
    wall_with_openings(-HALF, -HALF + WALL, LEFT_OPENINGS)
    wall_with_openings(HALF - WALL, HALF, RIGHT_OPENINGS)

    # Roof: a plaster soffit carried by the rim, with zinc laid over it.
    t = 0.34
    k = math.sqrt(1 + SLOPE**2)
    for s in (-1, 1):
        rim = [
            (s * HALF, EAVE), (0, RIDGE), (0, RIDGE - t * k), (s * (HALF - WALL), EAVE - t * k + WALL * SLOPE),
        ]
        prism("envelope", "plaster", rim, "y", Y0, Y1)
        o0, o1 = 0.015, 0.075
        n = Vector((s * SLOPE, 1.0)).normalized()
        sheet = [
            Vector((s * (HALF + 0.12), EAVE - 0.12 * SLOPE)) + n * o0, Vector((0, RIDGE + o0 * k)),
            Vector((0, RIDGE + o1 * k)), Vector((s * (HALF + 0.12), EAVE - 0.12 * SLOPE)) + n * o1,
        ]
        prism("envelope", "zinc", [tuple(p) for p in sheet], "y", Y0 + 0.22, Y1 + 0.1)
        y = Y0 + 0.5
        while y < Y1:
            a = Vector((s * (HALF + 0.12), EAVE - 0.12 * SLOPE)) + n * (o1 + 0.03)
            b = Vector((0, RIDGE + (o1 + 0.03) * k))
            beam("envelope", "zinc", (a.x, y, a.y), (b.x, y, b.y), 0.035, 0.07, up=(0, 1, 0), bevel=0.0)
            y += 0.62
    box("envelope", "zinc", (-0.14, Y0 + 0.2, RIDGE + 0.08), (0.14, Y1 + 0.1, RIDGE + 0.2), 0.02)

    # Back gable.
    h, e = HALF - WALL, EAVE - 0.1
    back = [(-h, FLOOR), (h, FLOOR), (h, e), (0, RIDGE - t * k), (-h, e)]
    prism("envelope", "plaster", back, "y", Y1 - WALL, Y1 - 0.01)

    # Timber lining to the reveal, ahead of the glass.
    d = 0.05
    li = HALF - WALL
    for s in (-1, 1):
        x0, x1 = sorted((s * li, s * (li - d)))
        box("envelope", "timber", (x0, Y0 + 0.06, FLOOR), (x1, GLASS_Y, EAVE - 0.14), 0.0, draw=False)
        z0 = EAVE - t * k + WALL * SLOPE
        poly = [(s * li, z0), (0, RIDGE - t * k), (0, RIDGE - t * k - d * k), (s * (li - d), z0 - d * 0.4)]
        prism("envelope", "timber", poly, "y", Y0 + 0.06, 6.6, draw=False)

    # Chimney, brick — the notch on the logo's skyline.
    box("envelope", "brick", (4.95, 1.9, 3.87), (6.1, 3.5, 11.5), 0.03)
    box("envelope", "stone", (4.85, 1.8, 11.5), (6.2, 3.6, 11.68), 0.02)
    box("envelope", "steel", (5.2, 2.15, 11.68), (5.85, 3.25, 11.9), 0.01)

    # Wing: solid brick flank and back, jaali to the front.
    box("envelope", "brick", (12.05, -3.35, FLOOR), (12.4, 5.3, 3.55), 0.015)
    box("envelope", "brick", (5.0, 4.95, FLOOR), (12.05, 5.3, 3.55), 0.015)
    jaali(5.15, 9.75, -3.45, FLOOR, 3.55)

    # Garden wall with the segmental arch.
    arch_wall()

    # Terrace parapet rail and planters on the wing.
    box("envelope", "concrete", (5.0, -5.0, 3.87), (13.4, -4.82, 4.02), 0.01)
    box("envelope", "concrete", (13.22, -4.82, 3.87), (13.4, 6.0, 4.02), 0.01)
    box("envelope", "concrete", (5.0, 5.82, 3.87), (13.22, 6.0, 4.02), 0.01)


def jaali(x0, x1, y, z0, z1):
    """Perforated brick screen: alternate courses shift half a module."""
    course, length, module, depth = 0.1722, 0.40, 0.575, 0.24
    rows = round((z1 - z0) / course)
    for r in range(rows):
        z = z0 + r * course
        offset = module / 2 if r % 2 else 0.0
        x = x0 - offset
        while x < x1:
            a, b = max(x, x0), min(x + length, x1)
            if b - a > 0.05:
                box("envelope", "brick", (a, y - depth / 2, z), (b, y + depth / 2, z + course - 0.006), 0.0, draw=False)
                add_line("envelope", (a, y - depth / 2, z), (b, y - depth / 2, z))
                add_line("envelope", (a, y - depth / 2, z), (a, y - depth / 2, z + course))
                add_line("envelope", (b, y - depth / 2, z), (b, y - depth / 2, z + course))
            x += module
    for a, b in ((x0, x1),):
        add_line("envelope", (a, y - depth / 2, z1), (b, y - depth / 2, z1))


def arch_wall():
    x0, x1, y0, y1, top = -13.6, -4.95, -2.4, -1.95, 3.55
    cx, hw, spring, rise = -9.2, 2.75, 0.75, 2.0
    r = (hw * hw + rise * rise) / (2 * rise)
    cz = spring + rise - r
    half_angle = math.asin(hw / r)
    steps = 28
    arc = [
        (cx + r * math.sin(a), cz + r * math.cos(a))
        for a in (half_angle - 2 * half_angle * i / steps for i in range(steps + 1))
    ]
    poly = [(x0, 0), (x0, top), (x1, top), (x1, 0), (cx + hw, 0)] + arc + [(cx - hw, 0)]
    prism("envelope", "brick", poly, "y", y0, y1)
    box("envelope", "stone", (x0 - 0.06, y0 - 0.07, top), (x1, y1 + 0.07, top + 0.12), 0.015)
    # Gold intrados: the logo's arch, the one place brass touches brick.
    ro, ri = r + 0.005, r - 0.07
    outer = [(cx + ro * math.sin(a), cz + ro * math.cos(a)) for a in (half_angle - 2 * half_angle * i / steps for i in range(steps + 1))]
    inner = [(cx + ri * math.sin(a), cz + ri * math.cos(a)) for a in (half_angle - 2 * half_angle * i / steps for i in range(steps + 1))]
    prism("envelope", "brass", outer + inner[::-1], "y", y0 - 0.04, y1 + 0.04, draw=False)


# --------------------------------------------------------------------------
# GLAZING — the lattice gable, screens, skylight
# --------------------------------------------------------------------------
def glazing():
    li = HALF - WALL - 0.05
    e = EAVE - 0.18
    k = math.sqrt(1 + SLOPE**2)
    apex = RIDGE - 0.34 * k - 0.05 * k
    base_z = EAVE - 0.1

    prism(
        "glazing", "glass",
        [(-li, FLOOR), (li, FLOOR), (li, e), (0, apex), (-li, e)], "y", GLASS_Y - 0.015, GLASS_Y + 0.015, draw=False,
    )
    # Sill, head and transom.
    for z, h in ((FLOOR + 0.05, 0.10), (3.0, 0.07), (base_z, 0.16)):
        box("glazing", "steel", (-li, GLASS_Y - 0.09, z - h / 2), (li, GLASS_Y + 0.07, z + h / 2), 0.01)
    for i in range(-3, 4):
        x = i * 1.28
        w = 0.05
        box("glazing", "steel", (x - w / 2, GLASS_Y - 0.08, FLOOR), (x + w / 2, GLASS_Y + 0.06, base_z), 0.008)

    # The lattice. One direction navy, the other gold: engineers & architects.
    rise = apex - base_z
    half = rise / SLOPE
    step = half * 2 / 8
    for i in range(0, 8):
        x0 = -half + i * step
        xa = (half + x0) / 2
        za = base_z + SLOPE * (xa - x0)
        beam("glazing", "brass", (x0, GLASS_Y - 0.10, base_z), (xa, GLASS_Y - 0.10, za), 0.10, 0.07, up=(0, 1, 0))
        beam("glazing", "steel", (-x0, GLASS_Y - 0.17, base_z), (-xa, GLASS_Y - 0.17, za), 0.10, 0.07, up=(0, 1, 0))

    # Pivot door, oiled timber.
    box("glazing", "timber", (-0.62, GLASS_Y - 0.16, FLOOR + 0.02), (0.62, GLASS_Y - 0.06, 2.95), 0.012)
    box("glazing", "brass", (0.42, GLASS_Y - 0.24, 1.0), (0.47, GLASS_Y - 0.15, 2.2), 0.01)

    # Slot windows in the flanks.
    for x, ops in ((-HALF + 0.17, LEFT_OPENINGS), (HALF - 0.17, RIGHT_OPENINGS)):
        for a, b, lo, hi in ops:
            box("glazing", "glass", (x - 0.012, a, lo), (x + 0.012, b, hi), 0.0, draw=False)
            for y in (a, b):
                box("glazing", "steel", (x - 0.05, y - 0.03, lo), (x + 0.05, y + 0.03, hi), 0.0, draw=False)

    # Wing: full-height sliders beside and behind the jaali.
    box("glazing", "glass", (5.2, -2.72, FLOOR), (12.05, -2.69, 3.55), 0.0, draw=False)
    for x in (9.85, 10.95, 12.0):
        box("glazing", "steel", (x - 0.03, -2.78, FLOOR), (x + 0.03, -2.62, 3.55), 0.0)
    for i in range(7):
        x = 9.98 + i * 0.135
        box("glazing", "timber", (x, -3.50, FLOOR), (x + 0.055, -3.32, 3.55), 0.0)

    # Terrace pergola.
    for x in (8.9, 12.6):
        for y in (-3.6, 0.4):
            box("glazing", "steel", (x - 0.045, y - 0.045, 3.87), (x + 0.045, y + 0.045, 6.1), 0.0)
    for y in (-3.6, 0.4):
        box("glazing", "steel", (8.7, y - 0.05, 6.1), (12.8, y + 0.05, 6.24), 0.0)
    for i in range(15):
        x = 8.75 + i * 0.28
        box("glazing", "timber", (x, -4.0, 6.24), (x + 0.06, 0.8, 6.38), 0.0)


# --------------------------------------------------------------------------
# INTERIOR
# --------------------------------------------------------------------------
def interior():
    li = HALF - WALL - 0.02
    box("interior", "timber", (-li, -5.0, FLOOR), (li, 6.6, FLOOR + 0.04), 0.0, draw=False)
    # Upper floor, held back to leave a double-height room at the glass.
    box("interior", "timber", (-li, -1.4, 3.38), (li, 6.6, 3.55), 0.01)
    box("interior", "brass", (-li, -1.38, 4.42), (li, -1.34, 4.46), 0.0)
    for i in range(17):
        x = -li + 0.05 + i * (2 * li - 0.1) / 16
        box("interior", "brass", (x - 0.012, -1.375, 3.55), (x + 0.012, -1.35, 4.42), 0.0, draw=False)

    # Library wall.
    box("interior", "timber", (-li, 0.9, FLOOR), (2.2, 1.0, 3.38), 0.0)
    for i in range(6):
        x = -li + i * 1.1
        box("interior", "timber", (x, 0.55, FLOOR), (x + 0.05, 0.9, 3.38), 0.0)
    for i in range(6):
        z = FLOOR + 0.45 + i * 0.45
        box("interior", "timber", (-li, 0.55, z), (1.06, 0.9, z + 0.045), 0.0, draw=False)
        for _ in range(9):
            x = rnd.uniform(-li + 0.1, 0.6)
            w, h = rnd.uniform(0.1, 0.45), rnd.uniform(0.16, 0.32)
            box("interior", rnd.choice(["plaster", "steel", "plaster", "brass"]), (x, 0.6, z + 0.045), (x + w, 0.85, z + 0.045 + h), 0.0, draw=False)
    # Upper-room headboard wall.
    box("interior", "plaster", (-li, 2.6, 3.55), (li, 2.72, 6.0), 0.0)

    # Stair, cantilevered off the right wall.
    n = 15
    for i in range(n):
        y = -4.3 + i * 0.235
        z = FLOOR + (i + 1) * (3.5 - FLOOR) / (n + 1)
        box("interior", "timber", (li - 1.15, y, z - 0.05), (li, y + 0.27, z), 0.0)

    # Table and chairs, sofa, rug.
    box("interior", "timber", (-3.5, -3.5, 1.16), (-1.1, -2.5, 1.22), 0.01)
    for x in (-3.3, -1.3):
        box("interior", "steel", (x - 0.03, -3.35, FLOOR), (x + 0.03, -2.65, 1.16), 0.0, draw=False)
    for i in range(3):
        for y0, back in ((-3.95, -3.95), (-2.35, -2.0)):
            x = -3.25 + i * 0.8
            box("interior", "plaster", (x, y0, 0.86), (x + 0.45, y0 + 0.4, 0.92), 0.0, draw=False)
            box("interior", "plaster", (x, back, 0.92), (x + 0.45, back + 0.04, 1.4), 0.0, draw=False)
    box("interior", "plaster", (0.7, -1.2, FLOOR + 0.04), (3.1, -0.3, 0.95), 0.05)
    box("interior", "plaster", (0.7, -0.45, 0.95), (3.1, -0.2, 1.4), 0.04)

    # Lamps. These are what the dusk scene switches on.
    for x, z in ((-3.1, 4.5), (-2.3, 5.1), (-1.5, 4.2)):
        ball("interior", "lamp", (x, -3.0, z), 0.19, 2)
        cyl("interior", "brass", (x, -3.0, z + 0.18), (x, -3.0, 9.0 - abs(x) * 0.95 + 0.6), 0.012, sides=4, draw=True)
    for x in (-2.6, 0.0, 2.6):
        ball("interior", "lamp", (x, 1.6, 5.6), 0.16, 2)
    # Wing: a lit wall behind the jaali.
    box("interior", "plaster", (5.4, 1.2, FLOOR), (11.9, 1.3, 3.5), 0.0)
    box("interior", "lamp", (5.5, 1.12, 3.2), (11.8, 1.18, 3.28), 0.0, draw=False)
    box("interior", "timber", (6.2, -0.6, 1.1), (8.6, 0.3, 1.17), 0.01)
    box("interior", "plaster", (10.2, -1.4, FLOOR), (11.6, 0.6, 0.95), 0.04)


# --------------------------------------------------------------------------
# LANDSCAPE — wire trees, planting, scale figures, title plate
# --------------------------------------------------------------------------
def tree(x, y, z, height, spread, seed, leaves=1.0):
    """A brass-wire model tree: recursive branching, flakes of leaf at the tips."""
    r = random.Random(seed)
    leaf = _bucket("landscape", "leaf")

    def flake(p):
        s = r.uniform(0.10, 0.19)
        n = Vector((r.uniform(-1, 1), r.uniform(-1, 1), r.uniform(0.2, 1))).normalized()
        a = n.orthogonal().normalized()
        b = n.cross(a)
        ang = r.uniform(0, math.pi)
        a, b = a * math.cos(ang) + b * math.sin(ang), b * math.cos(ang) - a * math.sin(ang)
        base = len(leaf.verts)
        leaf.verts.extend([p - a * s, p - b * s * 0.55, p + a * s, p + b * s * 0.55])
        leaf.faces.append((base, base + 1, base + 2, base + 3))
        leaf.uvs.append([(0, 0)] * 4)

    def grow(p, d, length, radius, depth):
        q = p + d * length
        cyl("landscape", "brass", p, q, radius, radius * 0.68, sides=5 if depth > 3 else 3, draw=depth > 0)
        if depth <= 1:
            for _ in range(int(r.choice([2, 3, 4]) * leaves)):
                flake(p + d * length * r.uniform(0.3, 1.1) + Vector((r.gauss(0, 0.17), r.gauss(0, 0.17), r.gauss(0, 0.13))))
        if depth == 0:
            return
        count = 3 if depth >= 4 or r.random() < 0.5 else 2
        phase = r.uniform(0, math.tau)
        for i in range(count):
            az = phase + i * math.tau / count + r.uniform(-0.35, 0.35)
            tilt = r.uniform(0.35, 0.62) * spread
            side = d.orthogonal().normalized()
            side.rotate(Matrix.Rotation(az, 3, d))
            nd = (d * math.cos(tilt) + side * math.sin(tilt) + Vector((0, 0, 0.10))).normalized()
            grow(q, nd, length * r.uniform(0.68, 0.80), radius * 0.64, depth - 1)

    grow(Vector((x, y, z)), Vector((r.uniform(-0.04, 0.04), r.uniform(-0.04, 0.04), 1)).normalized(), height * 0.30, height * 0.017, 5)


def figure(x, y, z, turn=0.0, h=1.72):
    c = Vector((x, y, z))
    m = Matrix.Translation(c) @ Matrix.Rotation(turn, 4, "Z")
    k = h / 1.72
    for s in (-1, 1):
        cyl("landscape", "figure", m @ Vector((s * 0.09 * k, s * 0.08, 0)), m @ Vector((s * 0.07 * k, 0, 0.85 * k)), 0.05 * k, 0.085 * k, 6)
    cyl("landscape", "figure", m @ Vector((0, 0, 0.8 * k)), m @ Vector((0, 0, 1.45 * k)), 0.13 * k, 0.19 * k, 8)
    ball("landscape", "figure", m @ Vector((0, 0, 1.62 * k)), 0.115 * k, 1)
    add_line("landscape", m @ Vector((0, 0, 0)), m @ Vector((0, 0, h)))


def landscape():
    tree(-9.6, 1.9, 0.34, 8.4, 1.0, 3)
    tree(-12.4, -6.2, 0.0, 5.4, 0.95, 8)
    tree(13.2, 8.2, 0.0, 7.4, 1.0, 21)
    tree(-6.9, 8.6, 1.36, 6.6, 0.95, 34)
    tree(9.6, 8.9, 0.0, 5.6, 1.0, 45)
    tree(14.0, -3.9, 0.0, 3.9, 1.05, 52, 1.0)

    # Low planting along the arch wall and the terrace.
    leaf = _bucket("landscape", "leaf")
    r = random.Random(5)

    def shrub(x, y, z, s):
        for _ in range(int(60 * s)):
            p = Vector((x + r.gauss(0, 0.32 * s), y + r.gauss(0, 0.2 * s), z + abs(r.gauss(0, 0.26 * s))))
            a = Vector((r.uniform(-1, 1), r.uniform(-1, 1), r.uniform(-0.2, 1))).normalized() * 0.15
            b = a.orthogonal().normalized() * 0.075
            base = len(leaf.verts)
            leaf.verts.extend([p - a, p - b, p + a, p + b])
            leaf.faces.append((base, base + 1, base + 2, base + 3))
            leaf.uvs.append([(0, 0)] * 4)

    for x, s in ((-13.0, 1.1), (-12.3, 0.8), (-6.0, 1.0), (-5.5, 0.7)):
        shrub(x, -2.9, 0.0, s)
    for i in range(6):
        shrub(6.1 + i * 0.42, -4.4, 3.95, 0.75)
    for y in (6.9, 7.7, 8.3):
        shrub(5.9 + (y - 6.9), y, 0.0, 1.0)

    figure(-0.7, -8.9, 0.07, 0.3)
    figure(-0.15, -8.75, 0.07, -0.5, 1.62)
    figure(-9.4, -3.4, 0.0, 1.2, 1.68)
    figure(11.2, -2.3 - 2.0, 0.0, 0.9, 1.75)
    figure(2.2, -0.9, 3.55, 0.0, 1.66)
    figure(7.6, -2.2, 3.87, 2.0, 1.7)

    # Engraved brass plate on the board.
    box("landscape", "brass", (-5.2, -11.12, -1.42), (5.2, -11.05, -0.92), 0.012, draw=False)
    text = bpy.data.curves.new("plate", "FONT")
    text.body = "INDRAPRASTHA     ENGINEERS  &  ARCHITECTS     1 : 100"
    text.size = 0.27
    text.align_x, text.align_y = "CENTER", "CENTER"
    text.resolution_u = 2
    for candidate in ("C:/Windows/Fonts/georgia.ttf", "/usr/share/fonts/truetype/dejavu/DejaVuSerif.ttf"):
        if Path(candidate).exists():
            text.font = bpy.data.fonts.load(candidate)
            break
    obj = bpy.data.objects.new("plate", text)
    bpy.context.collection.objects.link(obj)
    bpy.context.view_layer.update()
    mesh = bpy.data.meshes.new_from_object(obj.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bm = bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.triangulate(bm, faces=bm.faces[:])
    bm.transform(Matrix.Translation((0, -11.126, -1.17)) @ Matrix.Rotation(math.pi / 2, 4, "X"))
    add_mesh("landscape", "ink", bm)
    bm.free()
    bpy.data.objects.remove(obj)


# --------------------------------------------------------------------------
# Scene assembly
# --------------------------------------------------------------------------
def srgb(hex_):
    c = [int(hex_[i : i + 2], 16) / 255 for i in (1, 3, 5)]
    return [v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4 for v in c] + [1.0]


def build_materials():
    out = {}
    for name, (hex_, rough, metal, tex, _) in MATERIALS.items():
        m = bpy.data.materials.new(name)
        m.use_nodes = True
        nt = m.node_tree
        bsdf = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
        bsdf.inputs["Base Color"].default_value = srgb(hex_)
        bsdf.inputs["Roughness"].default_value = rough
        bsdf.inputs["Metallic"].default_value = metal
        if name == "glass":
            bsdf.inputs["Transmission Weight"].default_value = 1.0
            bsdf.inputs["IOR"].default_value = 1.1
            bsdf.inputs["Base Color"].default_value = (0.86, 0.92, 0.95, 1)
        if name == "lamp":
            bsdf.inputs["Emission Color"].default_value = srgb("#ffc06a")
            bsdf.inputs["Emission Strength"].default_value = 0.4
        if tex:
            path = OUT / f"{tex}.webp"
            img = nt.nodes.new("ShaderNodeTexImage")
            img.image = bpy.data.images.load(str(path))
            uv = nt.nodes.new("ShaderNodeUVMap")
            uv.uv_map = "UVMap"
            mix = nt.nodes.new("ShaderNodeMix")
            mix.data_type = "RGBA"
            mix.blend_type = "MULTIPLY"
            mix.inputs["Factor"].default_value = 1.0
            nt.links.new(uv.outputs[0], img.inputs[0])
            a = [s for s in mix.inputs if s.type == "RGBA"]
            a[0].default_value = srgb(hex_)
            nt.links.new(img.outputs[0], a[1])
            nt.links.new([s for s in mix.outputs if s.type == "RGBA"][0], bsdf.inputs["Base Color"])
            bump = nt.nodes.new("ShaderNodeBump")
            bump.inputs["Strength"].default_value = 0.25
            bump.inputs["Distance"].default_value = 0.03
            nt.links.new(img.outputs[0], bump.inputs["Height"])
            nt.links.new(bump.outputs[0], bsdf.inputs["Normal"])
        out[name] = m
    return out


ROUNDED = {"brass", "figure", "lamp"}


def soften(mesh):
    """Smooth shading for wire and figures; creases over 50 degrees stay sharp."""
    bm = bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=1e-4)
    for f in bm.faces:
        f.smooth = True
    for e in bm.edges:
        e.smooth = len(e.link_faces) == 2 and e.calc_face_angle(0) < math.radians(62)
    bm.to_mesh(mesh)
    bm.free()


def assemble():
    mats = build_materials()
    objects = []
    for (layer, mat), b in sorted(buckets.items(), key=lambda kv: (LAYERS.index(kv[0][0]), kv[0][1])):
        mesh = bpy.data.meshes.new(f"{layer}__{mat}")
        mesh.from_pydata(b.verts, [], b.faces)
        uv = mesh.uv_layers.new(name="UVMap")
        i = 0
        for face in b.uvs:
            for co in face:
                uv.data[i].uv = co
                i += 1
        ao = mesh.uv_layers.new(name="AO")
        for d in ao.data:
            d.uv = (0.999, 0.999)
        mesh.materials.append(mats[mat])
        mesh.validate()
        if mat in ROUNDED and layer in ("landscape", "interior", "green"):
            soften(mesh)
        obj = bpy.data.objects.new(f"{layer}__{mat}", mesh)
        obj["layer"] = layer
        bpy.context.collection.objects.link(obj)
        objects.append(obj)
    return objects


def baked_objects(objects):
    """Broad, opaque surfaces only. Interior books and frames stay unbaked."""
    out = []
    for o in objects:
        layer, mat = o.name.split("__")
        if mat in BAKED and layer in BAKED_LAYERS or o.name == "frame__concrete":
            out.append(o)
    return out


def unwrap(objects):
    targets = baked_objects(objects)
    bpy.ops.object.select_all(action="DESELECT")
    for o in targets:
        # Faces were stored unshared; weld so a wall unwraps as one island.
        bm = bmesh.new()
        bm.from_mesh(o.data)
        bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=1e-5)
        bm.to_mesh(o.data)
        bm.free()
        o.data.uv_layers.active = o.data.uv_layers["AO"]
        o.select_set(True)
        bpy.context.view_layer.objects.active = o
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=0.0012, area_weight=0.0, scale_to_bounds=False)
    bpy.ops.object.mode_set(mode="OBJECT")
    for o in targets:
        for d in o.data.uv_layers["AO"].data:
            d.uv = (d.uv[0] * 0.985, d.uv[1] * 0.985)
    return targets


def use_gpu():
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    prefs = bpy.context.preferences.addons["cycles"].preferences
    for kind in ("OPTIX", "CUDA"):
        try:
            prefs.compute_device_type = kind
            prefs.get_devices()
            found = [d for d in prefs.devices if d.type == kind]
            if found:
                for d in prefs.devices:
                    d.use = d.type == kind
                scene.cycles.device = "GPU"
                print("cycles on", kind)
                return
        except TypeError:
            continue
    print("cycles on CPU")


def bake(objects, targets, size=2048, samples=96):
    use_gpu()
    scene = bpy.context.scene
    scene.cycles.samples = samples
    world = bpy.data.worlds.new("bake") if not scene.world else scene.world
    scene.world = world
    world.light_settings.distance = 5.0
    image = bpy.data.images.new("ao", size, size, alpha=False)
    image.generated_color = (1, 1, 1, 1)
    for name in {o.data.materials[0].name for o in targets}:
        nt = bpy.data.materials[name].node_tree
        node = nt.nodes.new("ShaderNodeTexImage")
        node.image = image
        node.name = "ao_target"
        nt.nodes.active = node
    hidden = [o for o in objects if o.name in ("glazing__glass", "landscape__leaf", "site__water", "green__leaf", "green__water")]
    for o in hidden:
        o.hide_render = True
    bpy.ops.object.select_all(action="DESELECT")
    for o in targets:
        o.select_set(True)
    bpy.context.view_layer.objects.active = targets[0]
    bpy.ops.object.bake(type="AO", margin=6, use_clear=True, uv_layer="AO")
    for o in hidden:
        o.hide_render = False
    path = OUT / f"{NAME}.ao.raw.png"
    image.filepath_raw = str(path)
    image.file_format = "PNG"
    image.save()
    for m in bpy.data.materials:
        node = m.node_tree.nodes.get("ao_target")
        if node:
            m.node_tree.nodes.remove(node)
    print("baked", path)


def export(objects):
    bpy.ops.object.select_all(action="DESELECT")
    for o in objects:
        o.data.uv_layers.active = o.data.uv_layers["UVMap"]
        o.select_set(True)
    bpy.ops.export_scene.gltf(
        filepath=str(OUT / f"{NAME}.raw.glb"), export_format="GLB", use_selection=True,
        export_materials="PLACEHOLDER", export_normals=True, export_texcoords=True,
        export_yup=True, export_apply=True, export_extras=False, export_animations=False,
    )

    # lines.bin: [u32 header length][json header][int16 xyz pairs...], Y-up.
    scale = 32767 / 20.0
    header, body = {"scale": 1 / scale, "layers": {}}, bytearray()
    start = 0
    for layer in LAYERS:
        for a, b in lines[layer]:
            for p in (a, b):
                body += struct.pack("<3h", *(round(v * scale) for v in (p.x, p.z, -p.y)))
        header["layers"][layer] = [start, len(lines[layer]) * 2]
        start += len(lines[layer]) * 2
    raw = json.dumps(header, separators=(",", ":")).encode()
    raw += b" " * ((4 - len(raw) % 4) % 4)
    (OUT / f"{NAME}.lines.bin").write_bytes(struct.pack("<I", len(raw)) + raw + bytes(body))
    print("lines", {k: v[1] // 2 for k, v in header["layers"].items()})


def build(makers=None):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    for make in makers or (site, foundation, frame, envelope, interior, glazing, landscape):
        make()
    objects = assemble()
    tris = 0
    for o in objects:
        o.data.calc_loop_triangles()
        n = len(o.data.loop_triangles)
        tris += n
        print(f"  {o.name:26s} {n}")
    print("triangles", tris, "meshes", len(objects))
    return objects


def main(makers=None):
    OUT.mkdir(parents=True, exist_ok=True)
    objs = build(makers)
    if "--bake" in ARGS or "--export" in ARGS:
        targets = unwrap(objs)
        if "--bake" in ARGS:
            bake(objs, targets)
        if "--export" in ARGS:
            export(objs)
    if "--save" in ARGS:
        bpy.ops.wm.save_as_mainfile(filepath=str(Path(ARGS[ARGS.index("--save") + 1]).resolve()), compress=True)


if __name__ == "__main__":
    main()
