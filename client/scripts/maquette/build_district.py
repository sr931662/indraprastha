"""The district — the practice's whole business on one board.

    blender -b -P scripts/maquette/build_district.py -- [--bake] [--export]

Where the house answers "how do you build?", the district answers "what do you
build?". One board carries laid-out plots, homes, an institutional campus and a
commercial tower, and each part of the site that is about one of those moves the
camera to it. Filters on the portfolio and developments pages drive it too.

Nothing here depicts a real project. It is a model of kinds of work.

One unit is four metres. Shares every modelling, baking and export function with
build_maquette.py.
"""
import math
import random
import sys
from pathlib import Path

from mathutils import Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
import build_maquette as m  # noqa: E402

m.NAME = "district"
m.LAYERS = ["site", "plots", "homes", "campusframe", "campus", "towerframe", "tower", "green"]
m.BAKED_LAYERS = {"site", "plots", "homes", "campus", "tower"}
m.BAKED = m.BAKED | {"road"}
m.lines = {layer: [] for layer in m.LAYERS}
m.buckets = {}
box, prism, beam, cyl, line = m.box, m.prism, m.beam, m.cyl, m.add_line
rnd = random.Random(4)

X, Y = 18.0, 11.0
AVENUE = (-2.1, -0.1)     # y range of the main road
STREET = (-3.9, -2.5)     # x range of the cross street


def rect(layer, x0, y0, x1, y1, z):
    c = [(x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z)]
    for i in range(4):
        line(layer, c[i], c[(i + 1) % 4])


# --------------------------------------------------------------------- site
def site():
    rnd.seed(4)  # every build of the board is the same board
    box("site", "walnut", (-X - 0.4, -Y - 0.4, -1.5), (X + 0.4, Y + 0.4, -0.5), 0.07)
    box("site", "stone", (-X, -Y, -0.5), (X, Y, 0.0), 0.03)
    for i in range(4):
        r = 6.4 - i * 1.35
        pts = [(X, Y)]
        for s in range(25):
            t = s / 24 * math.pi / 2
            wob = 1 + 0.07 * math.sin(3.4 * t + i * 0.6)
            pts.append((X - r * 1.0 * wob * math.cos(t), Y - r * 0.62 * wob * math.sin(t)))
        pts[1] = (pts[1][0], Y)
        pts[-1] = (X, pts[-1][1])
        prism("site", "stone", pts, "z", i * 0.22, (i + 1) * 0.22)


# -------------------------------------------------------------------- plots
PLOT_W, PLOT_D = 3.3, 3.9


def plot_origins():
    """Sixteen plots, four rows of four, west of the cross street."""
    for row, y in enumerate((-10.5, -6.3, 0.5, 4.7 + 0.2)):
        for col in range(4):
            yield row, col, -17.5 + col * (PLOT_W + 0.12), y


def plots():
    z = 0.045
    box("plots", "road", (-X, AVENUE[0], 0), (X, AVENUE[1], z), 0.0, draw=False)
    box("plots", "road", (STREET[0], -Y, 0), (STREET[1], AVENUE[0], z), 0.0, draw=False)
    box("plots", "road", (STREET[0], AVENUE[1], 0), (STREET[1], Y, z), 0.0, draw=False)
    for y in AVENUE:
        line("plots", (-X, y, z), (STREET[0], y, z))
        line("plots", (STREET[1], y, z), (X, y, z))
    for x in STREET:
        line("plots", (x, -Y, z), (x, AVENUE[0], z))
        line("plots", (x, AVENUE[1], z), (x, Y, z))
    # Centre-line markings.
    t = -17.5
    while t < 17.5:
        if not STREET[0] - 0.6 < t < STREET[1] + 0.2:
            box("plots", "figure", (t, -1.13, z), (t + 0.5, -1.07, z + 0.012), 0.0, draw=False)
        t += 1.1
    for _, _, x, y in plot_origins():
        w = 0.05
        for a, b in (
            ((x, y), (x + PLOT_W, y + w)), ((x, y + PLOT_D - w), (x + PLOT_W, y + PLOT_D)),
            ((x, y + w), (x + w, y + PLOT_D - w)), ((x + PLOT_W - w, y + w), (x + PLOT_W, y + PLOT_D - w)),
        ):
            box("plots", "concrete", (a[0], a[1], 0), (b[0], b[1], 0.1), 0.0, draw=False)
        rect("plots", x, y, x + PLOT_W, y + PLOT_D, 0.1)
        for px, py in ((x, y), (x + PLOT_W, y), (x, y + PLOT_D), (x + PLOT_W, y + PLOT_D)):
            cyl("plots", "brass", (px, py, 0), (px, py, 0.42), 0.025, sides=5)

    # Gateway on the avenue: the logo's arch.
    gx, hw, spring = -17.0, 1.35, 1.0
    arc = [(-1.1 + hw * math.cos(a), spring + hw * math.sin(a)) for a in (i / 16 * math.pi for i in range(17))]
    ring = [(-1.1 + 1.9, 0), (-1.1 + 1.9, 2.95), (-1.1 - 1.9, 2.95), (-1.1 - 1.9, 0), (-1.1 - hw, 0)] + arc[::-1] + [(-1.1 + hw, 0)]
    # prism() extrudes along y; rotate the arch to span the road by hand.
    from mathutils import Matrix
    import bmesh

    bm = bmesh.new()
    front = [bm.verts.new((gx, p[0], p[1])) for p in ring]
    back = [bm.verts.new((gx + 0.45, p[0], p[1])) for p in ring]
    bm.faces.new(front)
    bm.faces.new(back)
    n = len(ring)
    for i in range(n):
        bm.faces.new((front[i], front[(i + 1) % n], back[(i + 1) % n], back[i]))
        for xx in (gx, gx + 0.45):
            line("plots", (xx, *ring[i]), (xx, *ring[(i + 1) % n]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4])
    m.add_mesh("plots", "brick", bm)
    bm.free()
    box("plots", "brass", (gx - 0.05, -3.05, 2.95), (gx + 0.5, 0.85, 3.04), 0.01)


# -------------------------------------------------------------------- homes
def gable_home(x, y, w, d, eave, ridge, mat="plaster", turn=False):
    """A small cousin of the house: gable front, deep reveal, zinc roof."""
    L = "homes"
    cx = x + w / 2
    z0 = 0.12
    box(L, "concrete", (x - 0.12, y - 0.2, 0), (x + w + 0.12, y + d + 0.12, z0), 0.0)
    wall = [(x, z0), (x + w, z0), (x + w, eave), (cx, ridge), (x, eave)]
    prism(L, mat, wall, "y", y + 0.22, y + d)
    t = 0.07
    s = (ridge - eave) / (w / 2)
    for side in (-1, 1):
        e = cx + side * (w / 2 + 0.07)
        ez = eave - 0.07 * s
        prism(L, "zinc", [(e, ez), (cx, ridge), (cx, ridge + t * 1.5), (e, ez + t * 1.5)], "y", y, y + d + 0.05)
    # Glazed front with the lattice in miniature.
    box(L, "steel", (x + 0.14, y + 0.17, z0), (x + w - 0.14, y + 0.23, eave - 0.06), 0.0, draw=False)
    for k in range(5):
        xx = x + 0.14 + k * (w - 0.28) / 4
        box(L, "timber", (xx - 0.02, y + 0.12, z0), (xx + 0.02, y + 0.18, eave - 0.06), 0.0, draw=False)
    rise, half = ridge - eave, w / 2
    for k in (-0.5, 0.0, 0.5):
        # Both lattice directions, each clipped where it meets the far slope.
        x0 = k * half
        run = (half - x0) / 2
        for sx, mat_ in ((1, "brass"), (-1, "steel")):
            a = (cx + sx * x0, y + 0.19, eave)
            b = (cx + sx * (x0 + run), y + 0.19, eave + run * rise / half)
            beam(L, mat_, a, b, 0.03, 0.03, up=(0, 1, 0), draw=False)
    for k in range(3):
        yy = y + 0.7 + k * (d - 0.9) / 3
        for xx in (x - 0.012, x + w - 0.012):
            box(L, "steel", (xx, yy, 0.5), (xx + 0.024, yy + 0.22, eave - 0.25), 0.0, draw=False)


def flat_home(x, y, w, d):
    L = "homes"
    box(L, "concrete", (x - 0.12, y - 0.2, 0), (x + w + 0.12, y + d + 0.12, 0.12), 0.0)
    box(L, "brick", (x, y + 0.3, 0.12), (x + w * 0.62, y + d, 1.05), 0.015)
    box(L, "steel", (x + w * 0.62, y + 0.5, 0.12), (x + w, y + d - 0.3, 1.0), 0.0, draw=False)
    box(L, "concrete", (x - 0.15, y, 1.05), (x + w + 0.15, y + d + 0.1, 1.15), 0.01)
    box(L, "plaster", (x + w * 0.25, y + 0.15, 1.15), (x + w, y + d * 0.72, 2.0), 0.015)
    box(L, "steel", (x + w * 0.33, y + 0.13, 1.35), (x + w * 0.92, y + 0.16, 1.85), 0.0, draw=False)
    for k in range(9):
        xx = x + w * 0.33 + k * w * 0.59 / 8
        box(L, "timber", (xx, y + 0.06, 1.3), (xx + 0.03, y + 0.12, 1.9), 0.0, draw=False)
    box(L, "concrete", (x + w * 0.2, y, 2.0), (x + w + 0.1, y + d * 0.78, 2.1), 0.01)


BUILT = {(2, 0), (2, 1), (2, 2), (2, 3), (3, 0), (3, 1), (3, 2), (3, 3), (1, 2), (1, 3)}


def homes():
    for row, col, x, y in plot_origins():
        if (row, col) not in BUILT:
            continue
        hx, hy = x + 0.7, y + 0.95
        if (row + col) % 3 == 2:
            flat_home(hx, hy, 1.95, 2.2)
        else:
            w = 1.7 + 0.2 * ((row * 2 + col) % 2)
            gable_home(hx + 0.1, hy, w, 2.35, 1.3, 2.28, "plaster" if (row + col) % 2 else "brick")


# ------------------------------------------------------------- frame + skins
BAY, STOREY = 1.12, 0.86


def block(x0, y0, nx, ny, floors, skin, *, fins="brass"):
    """One structure, two layers: the frame, and the skin that later hides it."""
    frame = f"{skin}frame"
    x1, y1 = x0 + nx * BAY, y0 + ny * BAY
    for i in range(nx + 1):
        for j in range(ny + 1):
            x, y = x0 + i * BAY, y0 + j * BAY
            box(frame, "concrete", (x - 0.055, y - 0.055, 0), (x + 0.055, y + 0.055, floors * STOREY), 0.0, draw=False)
            if i in (0, nx) or j in (0, ny):
                line(frame, (x, y, 0), (x, y, floors * STOREY))
    for f in range(floors + 1):
        z = f * STOREY
        box(frame, "concrete", (x0 - 0.12, y0 - 0.12, z), (x1 + 0.12, y1 + 0.12, z + 0.09), 0.0)
    # Braced core, navy: this is the engineering.
    cx = x0 + (nx // 2) * BAY
    for f in range(floors):
        z = f * STOREY
        for yy in (y0 + 0.3, y1 - 0.3):
            beam(frame, "steel", (cx, yy, z + 0.09), (cx + BAY, yy, z + STOREY), 0.05, 0.05, up=(0, 1, 0))
            beam(frame, "steel", (cx + BAY, yy, z + 0.09), (cx, yy, z + STOREY), 0.05, 0.05, up=(0, 1, 0))

    def panel(ax, ay, bx, by, f, normal):
        z = f * STOREY + 0.09
        top = (f + 1) * STOREY
        nx_, ny_ = normal
        o = 0.1
        lo = (min(ax, bx) - (0.02 if nx_ else 0) + nx_ * o, min(ay, by) - (0.02 if ny_ else 0) + ny_ * o)
        hi = (max(ax, bx) + (0.02 if nx_ else 0) + nx_ * o, max(ay, by) + (0.02 if ny_ else 0) + ny_ * o)
        box(skin, "steel", (*lo, z + 0.24), (*hi, top), 0.0, draw=False)
        lo2 = (lo[0] + (nx_ * 0.03), lo[1] + (ny_ * 0.03))
        hi2 = (hi[0] + (nx_ * 0.03), hi[1] + (ny_ * 0.03))
        box(skin, "plaster", (*lo2, z - 0.09), (*hi2, z + 0.24), 0.0)
        for k in range(3):
            t = (k + 0.5) / 3
            px, py = ax + (bx - ax) * t + nx_ * 0.17, ay + (by - ay) * t + ny_ * 0.17
            w = 0.022
            box(skin, fins, (px - w, py - w, z + 0.24), (px + w, py + w, top - 0.0), 0.0, draw=False)

    for f in range(floors):
        for i in range(nx):
            a, b = x0 + i * BAY, x0 + (i + 1) * BAY
            panel(a, y0, b, y0, f, (0, -1))
            panel(a, y1, b, y1, f, (0, 1))
        for j in range(ny):
            a, b = y0 + j * BAY, y0 + (j + 1) * BAY
            panel(x0, a, x0, b, f, (-1, 0))
            panel(x1, a, x1, b, f, (1, 0))
    top = floors * STOREY + 0.09
    box(skin, "concrete", (x0 - 0.2, y0 - 0.2, top), (x1 + 0.2, y1 + 0.2, top + 0.16), 0.01)
    box(skin, "zinc", (x0 + BAY, y0 + BAY * 0.5, top + 0.16), (x0 + BAY * 3, y0 + BAY * 1.5, top + 0.5), 0.01)
    return x1, y1


def buildings():
    # Campus: a bar and two wings around a court, with a gabled hall in it.
    block(-1.2, 7.2, 11, 2, 4, "campus")
    block(-1.2, 2.0, 2, 4, 3, "campus")
    block(8.88, 2.0, 2, 4, 3, "campus")
    cx = 5.0
    z0 = 0.1
    box("campus", "stone", (1.8, 1.6, 0), (8.2, 6.7, z0), 0.01)
    wall = [(cx - 1.4, z0), (cx + 1.4, z0), (cx + 1.4, 1.5), (cx, 2.85), (cx - 1.4, 1.5)]
    prism("campus", "brick", wall, "y", 3.2, 6.1)
    for side in (-1, 1):
        e = cx + side * 1.52
        prism("campus", "zinc", [(e, 1.39), (cx, 2.85), (cx, 2.98), (e, 1.52)], "y", 2.8, 6.2)
    box("campus", "steel", (cx - 1.2, 3.14, z0), (cx + 1.2, 3.2, 1.5), 0.0, draw=False)
    for i in range(-3, 4):
        a = (cx + i * 0.36 - 0.36, 3.12, 1.5)
        h = 1.15 * (1 - abs(i) / 4)
        beam("campus", "brass", a, (a[0] + h * 0.75, 3.12, 1.5 + h), 0.035, 0.03, up=(0, 1, 0), draw=False)
        beam("campus", "steel", (cx - i * 0.36 + 0.36, 3.09, 1.5), (cx - i * 0.36 + 0.36 - h * 0.75, 3.09, 1.5 + h), 0.035, 0.03, up=(0, 1, 0), draw=False)

    # Tower on a podium.
    block(0.2, -8.8, 5, 4, 2, "tower")
    block(1.32, -7.68, 3, 3, 10, "tower")


# -------------------------------------------------------------------- green
def small_tree(x, y, h, seed, z=0.0):
    r = random.Random(seed)
    base = Vector((x, y, z))
    top = base + Vector((r.uniform(-0.05, 0.05), r.uniform(-0.05, 0.05), h * 0.5))
    cyl("green", "brass", base, top, 0.035, 0.022, 4, draw=True)
    leaf = m._bucket("green", "leaf")
    for i in range(5):
        a = i / 5 * math.tau + r.uniform(-0.3, 0.3)
        tip = top + Vector((math.cos(a) * h * 0.26, math.sin(a) * h * 0.26, h * r.uniform(0.18, 0.38)))
        cyl("green", "brass", top, tip, 0.018, 0.008, 3, draw=True)
        for _ in range(6):
            p = tip + Vector((r.gauss(0, h * 0.1), r.gauss(0, h * 0.1), r.gauss(0, h * 0.08)))
            s = r.uniform(0.09, 0.16)
            n = Vector((r.uniform(-1, 1), r.uniform(-1, 1), r.uniform(0.1, 1))).normalized()
            u = n.orthogonal().normalized()
            v = n.cross(u)
            k = len(leaf.verts)
            leaf.verts.extend([p - u * s, p - v * s * 0.6, p + u * s, p + v * s * 0.6])
            leaf.faces.append((k, k + 1, k + 2, k + 3))
            leaf.uvs.append([(0, 0)] * 4)


def green():
    seed = 100
    for x in [-15.6 + i * 1.95 for i in range(17)]:
        for y in (AVENUE[0] - 0.28, AVENUE[1] + 0.28):
            if STREET[0] - 0.5 < x < STREET[1] + 0.5:
                continue
            seed += 1
            small_tree(x, y, rnd.uniform(1.0, 1.35), seed)
    for row, col, x, y in plot_origins():
        if (row, col) in BUILT:
            seed += 1
            small_tree(x + 0.4, y + 3.4, rnd.uniform(0.9, 1.5), seed)
    # Park and water, south-east.
    box("green", "water", (9.2, -9.6, 0.0), (15.6, -6.6, 0.03), 0.0, draw=False)
    rect("green", 9.2, -9.6, 15.6, -6.6, 0.03)
    box("green", "stone", (8.2, -6.2, 0), (16.8, -5.5, 0.05), 0.0, draw=False)
    for i in range(26):
        seed += 1
        x, y = rnd.uniform(8.0, 17.3), rnd.uniform(-10.5, -2.8)
        if 8.9 < x < 15.9 and -9.9 < y < -5.2:
            continue
        small_tree(x, y, rnd.uniform(1.0, 1.9), seed)
    for x, y in ((2.6, 2.4), (7.4, 2.4), (2.6, 5.9), (7.4, 5.9)):
        seed += 1
        small_tree(x, y, 1.3, seed, 0.1)
    for i in range(7):
        seed += 1
        small_tree(13.2 + (i % 3) * 1.4, 2.2 + i * 1.0, rnd.uniform(1.1, 1.8), seed, 0.0)
    # A few model cars, for scale.
    for x, y, c in ((-11.5, -1.6, "figure"), (-6.4, -0.6, "steel"), (6.5, -1.6, "figure"), (11.8, -0.6, "brass"), (-3.5, 6.2, "figure")):
        dx, dy = (0.42, 0.2) if y < 0 else (0.2, 0.42)
        box("green", c, (x - dx, y - dy, 0.09), (x + dx, y + dy, 0.24), 0.04, draw=False)
        box("green", c, (x - dx * 0.55, y - dy * 0.8, 0.24), (x + dx * 0.5, y + dy * 0.8, 0.36), 0.04, draw=False)


MAKERS = (site, plots, homes, buildings, green)

if __name__ == "__main__":
    m.main(MAKERS)
