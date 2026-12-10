"""Cycles stills of the maquette: the hero poster, the build stages, and dusk.

    blender -b -P scripts/maquette/render.py -- <shot|all> [--preview] [--out DIR]

The browser uses these three ways: the poster is the first paint while the 3D
loads, the stages stand in for the live model when WebGL is unavailable or
motion is reduced, and `dusk` closes the page. The hero camera here must match
HERO in src/components/maquette/shots.ts, or the poster will visibly jump when
the live model takes over.
"""
import math
import sys
from pathlib import Path

import bpy
from mathutils import Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
import build_maquette as bm_  # noqa: E402

ARGS = bm_.ARGS
PREVIEW = "--preview" in ARGS
DEST = Path(ARGS[ARGS.index("--out") + 1]) if "--out" in ARGS else bm_.OUT
DEST.mkdir(parents=True, exist_ok=True)

# Browser-space (Y up) cameras, mirrored from shots.ts.
SHOTS = {
    "hero": dict(az=25, el=10.5, dist=58, target=(0, 3.5, 0), fov=24, size=(1920, 1120)),
    "dusk": dict(pos=(21.0, 2.1, 33.0), target=(3.3, 5.0, 0.0), fov=23, size=(2400, 1200), dof=1.2),
}
STAGES = ["site", "foundation", "frame", "envelope", "interior", "landscape"]


def yup(v):
    return Vector((v[0], -v[2], v[1]))


def camera(shot):
    cam = bpy.data.cameras.new("cam")
    cam.sensor_fit = "VERTICAL"
    cam.angle = math.radians(shot["fov"])
    cam.clip_end = 400
    obj = bpy.data.objects.new("cam", cam)
    bpy.context.collection.objects.link(obj)
    target = yup(shot["target"])
    if "az" in shot:
        az, el, d, t = math.radians(shot["az"]), math.radians(shot["el"]), shot["dist"], shot["target"]
        shot["pos"] = (
            t[0] + d * math.cos(el) * math.sin(az),
            t[1] + d * math.sin(el),
            t[2] + d * math.cos(el) * math.cos(az),
        )
    pos = yup(shot["pos"])
    obj.location = pos
    obj.rotation_euler = (target - pos).to_track_quat("-Z", "Y").to_euler()
    if shot.get("dof"):
        cam.dof.use_dof = True
        cam.dof.focus_distance = (target - pos).length
        cam.dof.aperture_fstop = shot["dof"]
    bpy.context.scene.camera = obj


def area(loc, target, size, energy, colour):
    data = bpy.data.lights.new("a", "AREA")
    data.size, data.energy, data.color = size, energy, colour
    o = bpy.data.objects.new("a", data)
    o.location = loc
    o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    bpy.context.collection.objects.link(o)


def world(colour, strength):
    w = bpy.data.worlds.new("w")
    w.use_nodes = True
    bg = next(n for n in w.node_tree.nodes if n.type == "BACKGROUND")
    bg.inputs[0].default_value = (*colour, 1)
    bg.inputs[1].default_value = strength
    bpy.context.scene.world = w


def day():
    world((0.90, 0.94, 1.0), 0.62)
    sun = bpy.data.lights.new("sun", "SUN")
    sun.energy, sun.angle, sun.color = 4.2, math.radians(1.6), (1.0, 0.93, 0.82)
    o = bpy.data.objects.new("sun", sun)
    o.rotation_euler = (Vector((0, 0, 0)) - Vector((-16, -17, 25))).to_track_quat("-Z", "Y").to_euler()
    bpy.context.collection.objects.link(o)


def dusk():
    world((0.055, 0.105, 0.23), 0.55)
    area((-30, 26, 22), (0, 0, 4), 22, 5200, (0.50, 0.66, 1.0))
    area((34, -10, 16), (0, 0, 4), 16, 900, (0.60, 0.72, 1.0))
    lamp = bpy.data.materials["lamp"].node_tree.nodes
    next(n for n in lamp if n.type == "BSDF_PRINCIPLED").inputs["Emission Strength"].default_value = 26

    def point(loc, energy, r=0.35, colour=(1.0, 0.66, 0.32)):
        d = bpy.data.lights.new("p", "POINT")
        d.energy, d.color, d.shadow_soft_size = energy, colour, r
        ob = bpy.data.objects.new("p", d)
        ob.location = loc
        ob.visible_camera = ob.visible_transmission = ob.visible_glossy = False
        bpy.context.collection.objects.link(ob)

    point((-1.5, -3.2, 4.6), 700)
    point((1.8, -3.0, 2.4), 260)
    point((0, 2.0, 5.9), 420)
    point((0, 4.5, 2.2), 200)
    point((7.4, -1.3, 2.4), 420)
    point((11, -1.4, 2.4), 260)
    point((-9.2, 1.0, 0.8), 220)
    point((10.5, -1.5, 5.6), 60)


def floor(colour, rough=0.9):
    """Backdrop the board sits on, matched to the page ground."""
    mesh = bpy.data.meshes.new("floor")
    s = 300
    mesh.from_pydata([(-s, -s, -1.76), (s, -s, -1.76), (s, s, -1.76), (-s, s, -1.76)], [], [(0, 1, 2, 3)])
    m = bpy.data.materials.new("floor")
    m.use_nodes = True
    b = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    b.inputs["Base Color"].default_value = (*colour, 1)
    b.inputs["Roughness"].default_value = rough
    mesh.materials.append(m)
    o = bpy.data.objects.new("floor", mesh)
    bpy.context.collection.objects.link(o)
    return o


def settings(shot, samples, transparent):
    bm_.use_gpu()
    s = bpy.context.scene
    s.render.resolution_x, s.render.resolution_y = shot["size"]
    s.render.resolution_percentage = 50 if PREVIEW else 100
    s.cycles.samples = 48 if PREVIEW else samples
    s.cycles.use_denoising = True
    s.cycles.max_bounces = 10
    s.cycles.sample_clamp_indirect = 6
    s.render.film_transparent = transparent
    s.view_settings.view_transform = "AgX"
    s.view_settings.look = "AgX - Medium High Contrast"
    s.render.image_settings.file_format = "PNG"
    s.render.image_settings.color_mode = "RGBA" if transparent else "RGB"


def reset():
    """Geometry accumulates in module state; each shot starts clean."""
    bm_.lines = {layer: [] for layer in bm_.LAYERS}
    bm_.buckets = {}


def shoot(name, shot, *, night=False, upto=None, makers=None, hide=()):
    reset()
    objects = bm_.build(makers)
    for o in objects:
        if o["layer"] in hide:
            o.hide_render = True
    if upto is not None:
        keep = set(bm_.LAYERS[: bm_.LAYERS.index("glazing") + 1]) if upto == "interior" else set(
            STAGES[: STAGES.index(upto) + 1]
        ) | ({"glazing"} if upto == "landscape" else set())
        for o in objects:
            if o["layer"] not in keep:
                o.hide_render = True
    camera(shot)
    (dusk if night else day)()
    if night:
        floor((0.012, 0.024, 0.048), 0.35)
    else:
        floor((0.8, 0.8, 0.8)).is_shadow_catcher = True
    settings(shot, 256, not night)
    bpy.context.scene.view_settings.exposure = 0.35 if not night else 0.1
    bpy.context.scene.render.filepath = str(DEST / f"{name}.png")
    bpy.ops.render.render(write_still=True)


want = next((a for a in ARGS if not a.startswith("--")), "hero")
if want in ("hero", "all"):
    shoot("hero", SHOTS["hero"])
if want in ("dusk", "all"):
    shoot("dusk", SHOTS["dusk"], night=True)
if want in ("stages", "all"):
    # Only the three the page's fallback asks for; see STILLS in shots.ts.
    for name, layer in (("stage-1", "site"), ("stage-3", "frame"), ("stage-4", "interior")):
        shoot(name, {**SHOTS["hero"], "size": (1200, 700)}, upto=layer)

# The district swaps the shared module's layers on import, so it goes last.
DISTRICT = {
    "district": dict(az=18, el=24, dist=62, target=(0, 1.2, 0), fov=24, size=(1920, 1120)),
    "district-homes": dict(az=24, el=13, dist=26, target=(-11.5, 0.8, -4.2), fov=24, size=(1400, 1050)),
    "district-campus": dict(az=24, el=14, dist=33, target=(5.2, 1.5, -4.6), fov=24, size=(1400, 1050)),
    "district-tower": dict(az=32, el=9, dist=34, target=(3.6, 3.4, 5.0), fov=24, size=(1400, 1050)),
    "district-land": dict(az=-22, el=32, dist=34, target=(-10.5, 0.0, 3.6), fov=24, size=(1400, 1050)),
}
if want in DISTRICT or want in ("district-all", "all"):
    import build_district as district

    for name, shot in DISTRICT.items():
        if want in (name, "district-all", "all"):
            shoot(name, shot, makers=district.MAKERS)
