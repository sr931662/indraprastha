import bpy, math, random
from pathlib import Path
from mathutils import Vector
bpy.ops.wm.read_factory_settings(use_empty=True)
out=Path(__file__).resolve().parent
random.seed(17)
def material(name,color,metal=0,rough=.55,alpha=1):
    m=bpy.data.materials.new(name)
    m.diffuse_color=(*color,alpha)
    m.use_nodes=True
    p=m.node_tree.nodes.get("Principled BSDF")
    for k,v in [("Base Color",(*color,1)),("Roughness",rough),("Metallic",metal),("Alpha",alpha)]: p.inputs[k].default_value=v
    return m
cream=material("Ivory plaster",(.84,.80,.68))
trim=material("Limestone",(.65,.65,.61))
wood=[material("Walnut %d"%i,(.083+i*.011,.043+i*.006,.027+i*.004)) for i in range(4)]
steel=material("Graphite",(.034,.038,.04),.65)
silver=material("Satin aluminium",(.65,.68,.69),.7)
pane=material("Solar glazing",(.066,.123,.16),.58,.17)
glass=material("Pale jade balcony glass",(.38,.67,.59),.08,.15,.33)
tile=material("Sandstone paving",(.42,.30,.22))
green=material("Garden",(.14,.24,.073))
leaf=material("Palm leaves",(.10,.32,.075))
def box(n,x,y,z,w,d,h,m):
    bpy.ops.mesh.primitive_cube_add(size=1,location=(x,y,z))
    o=bpy.context.object
    o.name=n
    o.dimensions=(w,d,h)
    o.data.materials.append(m)
    return o
box("Garden plot",0,0,-.13,13,13,.26,green)
box("Driveway",2,-3,.035,5.5,7,.07,tile)
box("Residence",0,1.6,3.1,10,6.8,6.2,cream)
box("Projecting west bay",-3.48,-2.45,3.38,3.1,1.4,6.76,wood[0])
for i in range(36): box("Walnut weatherboard",-3.48,-3.17,.10+i*.186,3.12,.065,.177,random.choice(wood))
box("West coping",-3.48,-2.47,6.8,3.22,1.52,.09,cream)
box("Window surround",-3.48,-3.24,3.16,2.35,.14,5.75,cream)
def window(x,y,z,w,h,rows=2):
    box("Reveal",x,y,z,w+.12,.08,h+.12,steel)
    box("Reflective pane",x,y-.05,z,w,.035,h,pane)
    for dx in [-w/2,0,w/2]: box("Mullion",x+dx,y-.083,z,.037,.045,h,silver)
    for j in range(rows+1): box("Transom",x,y-.085,z-h/2+j*h/rows,w,.045,.038,silver)
for base in [0,3.14]:
    window(-3.48,-3.34,base+1.69,1.91,2.16)
    window(.98,-1.88,base+1.51,1.48,2.26)
    box("Entrance frame",-.83,-1.91,base+1.31,1.21,.14,2.51,steel)
    for j in range(8): box("Door plank",-1.31+j*.137,-2.01,base+1.18,.132,.07,2.17,wood[j%3])
    box("Door pull",-.44,-2.075,base+1.15,.038,.06,.33,silver)
    box("Fanlight",-.83,-2,base+2.42,1.08,.07,.24,pane)
for x in [1.9,4.85]: box("Carport pier",x,-3.65,1.55,.24,.32,3.1,cream)
box("Balcony fascia",1.52,-2.82,3.18,7.1,2.45,.32,trim)
box("Balcony coping",1.52,-2.82,3.37,7.17,2.49,.08,cream)
for i in range(7):
    x=-1.94+i*1.15
    box("Baluster",x,-3.99,3.88,.045,.06,.95,silver)
    if i<6: box("Glass infill",x+.575,-3.99,3.88,1.09,.03,.83,glass)
box("Handrail",1.51,-3.99,4.36,6.98,.07,.065,silver)
box("Balcony return",4.94,-2.85,3.87,.17,2.35,.97,cream)
box("Corner upright",4.94,-3.92,5,.19,.22,3.25,cream)
box("Shaded soffit",1.52,-2.18,6.31,7.1,1.1,.23,cream)
for i in range(14): box("Pergola rafter",-1.9+i*.52,-3.18,6.47,.13,1.77,.22,wood[0])
box("Pergola fascia",1.5,-4,6.6,7.17,.20,.25,trim)
box("Terrace slab",0,1.6,6.25,10.18,6.98,.16,trim)
for z in [6.62,6.83]: box("Terrace rail",0,-1.85,z,10,.055,.06,steel)
for x in range(-5,6): box("Rail post",x,-1.85,6.56,.045,.05,.55,steel)
box("Stair tower",3.32,1.05,4.08,3.35,4.2,8.16,cream)
box("Tower cornice",3.32,1.05,8.18,3.51,4.36,.15,trim)
# Exposed stair glazing wraps onto the east wall.
box("Tower brow",3.32,-1.10,7.96,3.36,.15,.25,wood[1])
window(4.26,-1.12,7.07,1.04,1.46,3)
box("Stairwell side glazing",5.035,.97,5.36,.09,1.85,4.95,pane)
for i in range(8): box("Stairwell transom",5.10,.97,3+i*.68,.05,1.86,.04,silver)
for y in [.04,.97,1.9]: box("Stairwell mullion",5.10,y,5.36,.05,.045,4.95,silver)
for x in [-3,0,3]:
    for z in [1.7,4.8]:
        box("Rear sash",x,5.04,z,1.65,.09,1.4,pane)
        box("Rear meeting stile",x,5.1,z,.05,.04,1.4,silver)
for x in [-6,-4,-2,0,5.6]:
    box("Boundary pier",x,-5.48,.69,.30,.30,1.38,wood[0])
    box("Pier cap",x,-5.48,1.41,.37,.37,.08,trim)
for x in [-5,-3,-1]:
    box("Boundary plinth",x,-5.48,.26,1.75,.2,.52,cream)
    for j in range(5): box("Fence blade",x,-5.48,.64+j*.145,1.75,.15,.075,cream)
for i in range(14): box("Sliding gate blade",2.8,-5.48,.12+i*.087,5.29,.08,.063,steel)
for x in [.19,2.8,5.41]: box("Gate stile",x,-5.52,.69,.054,.10,1.29,silver)
for x,y,z,s in [(-4,-4.46,0,1),(-2.55,-4.6,0,.75),(-1.24,-3.43,3.42,.35),(4.24,-3.42,3.42,.43)]:
    bpy.ops.mesh.primitive_cone_add(vertices=16,radius1=.22*s,radius2=.36*s,depth=.48*s,location=(x,y,z+.24*s))
    bpy.context.object.name="Terracotta planter"
    bpy.context.object.data.materials.append(tile)
    for i in range(13):
        a=i*2.4
        length=random.uniform(.7,1.15)*s
        verts=[]
        for t,width in [(0,0),(.4,.13),(.72,.12),(1,0)]:
            r=t*length
            for side in [-1,1]:
                verts.append((x+r*math.cos(a)-side*width*s*math.sin(a),y+r*math.sin(a)+side*width*s*math.cos(a),z+.46*s+length*(2.1*t-1.45*t*t)))
        mesh=bpy.data.meshes.new("Frond")
        mesh.from_pydata(verts,[],[(0,2,3),(2,4,5,3),(4,6,5)])
        obj=bpy.data.objects.new("Palm frond",mesh)
        bpy.context.collection.objects.link(obj)
        mesh.materials.append(leaf)
for area in bpy.context.screen.areas:
    if area.type=="VIEW_3D":
        space=area.spaces.active
        space.shading.color_type="MATERIAL"
        space.overlay.show_overlays=False
        space.region_3d.view_rotation=Vector((-0.42,1,-.24)).to_track_quat("-Z","Y")
        space.region_3d.view_location=(0,0,3.3)
        space.region_3d.view_distance=23
bpy.ops.object.select_all(action="DESELECT")
bpy.ops.wm.save_as_mainfile(filepath=str(out/"Reference Villa.blend"))
bpy.ops.export_scene.gltf(filepath=str(out/"Reference Villa.glb"),export_format="GLB")
