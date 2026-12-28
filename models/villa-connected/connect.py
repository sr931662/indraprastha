from pathlib import Path
import math
import bpy
from mathutils import Vector
out = Path(__file__).resolve().parent
scene = bpy.context.scene
def obj(name):
    return bpy.data.objects[name]
def box(name, x,y,z, w,d,h, material):
    bpy.ops.mesh.primitive_cube_add(size=1,location=(x,y,z))
    o=bpy.context.object
    o.name=name
    o.scale=(w,d,h)
    o.data.materials.append(bpy.data.materials[material])
    return o
def bounds(o):
    return [(o.location[i]-o.dimensions[i]/2,o.location[i]+o.dimensions[i]/2) for i in range(3)]
black='Blackened aluminium'
silver='Brushed silver'
stone='Honed basalt'
cream='Warm ivory render'
timber='Rosewood'
deck=obj('Deep balcony edge')
dx,dy,dz=bounds(deck)
upper=bounds(obj('Terrace porcelain tile'))[2][1]
ground=.207
door_x=obj('Entrance leaf').location.x
# Shift both doors and their joinery clear of the west bay and over the finished landings.
for part in list(scene.objects):
    if abs(part.location.x-door_x)<.45 and -.39<part.location.y<-.13 and part.name.split('.')[0] in {
        'Entrance leaf','Door groove','Door pull','Entrance threshold','Rebated rosewood door jamb','Lock escutcheon','Cylinder lock','Pull mounting rose','Window casing','Glazing','Transom','Vertical glazing bar','Folded window reveal','Rubber glazing seal','Projecting stone sill','Window head flashing'}:
        part.location.x+=.51
for leaf in [obj('Entrance leaf'),obj('Entrance leaf.001')]:
    top=bounds(leaf)[2][1]
    level=upper if top>4 else ground
    oldmid=leaf.location.z
    h=top-level-.038
    for part in list(scene.objects):
        if abs(part.location.z-oldmid)>.27: continue
        kind=part.name.split('.')[0]
        if kind in ('Entrance leaf','Door groove','Rebated rosewood door jamb'):
            part.dimensions.z=h
            part.location.z=level+.038+h/2
        if kind in ('Door pull','Lock escutcheon','Cylinder lock','Pull mounting rose'):
            part.location.z+=level+1.04-oldmid
    threshold=min([o for o in scene.objects if o.name.startswith('Entrance threshold')],key=lambda o:abs(o.location.z-level))
    threshold.location.z=level+threshold.dimensions.z/2
    bpy.context.view_layer.update()
    assert abs(bounds(leaf)[2][0]-bounds(threshold)[2][1])<.01
cx=obj('Entrance leaf.001').location.x
box('Entry landing',cx,-.56,ground/2,1.45,1.01,ground,stone)
box('Approach tread',cx,-1.23,.055,1.45,.34,.11,stone)
# Guard runs share corner posts. Base plates bear directly on the slab.
def guards(points,level,height,name):
    posts=set()
    for (x1,y1),(x2,y2) in zip(points,points[1:]):
        horizontal=abs(y1-y2)<.001
        length=abs(x2-x1)+abs(y2-y1)
        bays=max(1,math.ceil(length/1.1))
        for i in range(bays+1):
            posts.add((round(x1+(x2-x1)*i/bays,4),round(y1+(y2-y1)*i/bays,4)))
        for offset in (height*.46,height*.76,height):
            box(name+' rail',(x1+x2)/2,(y1+y2)/2,level+offset,length+.042 if horizontal else .046,.046 if horizontal else length+.042,.046,black)
    for x,y in sorted(posts):
        box(name+' mounting shoe',x,y,level+.012,.105,.105,.024,silver)
        box(name+' upright',x,y,level+height/2,.045,.045,height,black)
for o in list(scene.objects):
    if o.name.startswith(('Tower crown rail','Dark terrace rail','Terrace rail post')):
        bpy.data.objects.remove(o,do_unlink=True)
# Extend the living-wing roof over the existing canopy, with its full area supported below.
rx,ry,rz=bounds(obj('Sheltered balcony ceiling'))
living_top=bounds(obj('Recessed living wing'))[2][1]
slab_bottom=rz[1]-.018
slab_top=living_top+.025
box('Continuous roof terrace slab',sum(rx)/2,sum(ry)/2,(slab_top+slab_bottom)/2,rx[1]-rx[0],ry[1]-ry[0],slab_top-slab_bottom,'Pearl grey fascia')
west=bounds(obj('Walnut clad projecting bay'))[0][1]
tower_x,tower_y,_=bounds(obj('Stair tower'))
front=ry[0]+.055
east=rx[1]-.055
# West edge abuts the bay, rear edge meets the living roof and tower.
guards([(west+.025,front),(east,front),(east,tower_y[0])],slab_top,.63,'Terrace')
lip=obj('Tower cornice')
tx,ty,tz=bounds(lip)
a,b=tx[0]+.08,tx[1]-.08
f,r=ty[0]+.08,ty[1]-.08
guards([(a,f),(b,f),(b,r),(a,r),(a,f)],tz[1],.30,'Tower crown')
# Glass balcony left return terminates against the west bay; bridge the narrow reveal.
bayfront=bounds(obj('Walnut clad projecting bay'))[1][0]
x=dx[0]+.08
front=dy[0]+.075
end=bayfront+.07
guards([(x,front),(x,end),(west,end)],upper,.81,'Balcony return')
box('Balcony west edge closure',(west+dx[0])/2,(end+dy[1])/2,dz[1],dx[0]-west,dy[1]-end,.16,cream)
# Enclose the open end between the balcony parapet and the stair tower.
xx=dx[1]-.06
box('Parapet end return',xx,(dy[1]+tower_y[0])/2,upper+.42,.12,abs(tower_y[0]-dy[1])+.04,.84,cream)
# Carry the side pergola's inner beam to the right-hand portal at both ends.
rafters=[o for o in scene.objects if o.name.startswith('Side pergola rafter')]
inner=min(bounds(o)[0][0] for o in rafters)
outer=max(bounds(o)[0][1] for o in rafters)
first=min(bounds(o)[1][0] for o in rafters)
last=max(bounds(o)[1][1] for o in rafters)
bearing=min(bounds(o)[2][0] for o in rafters)
box('Inner pergola bearer',inner+.05,(first+last)/2,bearing-.065,.12,last-first+.17,.14,'Horizontal walnut grain')
for y in (first,last):
    box('Pergola portal tie',(inner+outer)/2,y,bearing-.074,outer-inner+.06,.17,.17,cream)
# Save the approved front framing; the second camera provides the requested inspection angle.
original=scene.camera
bpy.ops.object.camera_add(location=(-11,-15,14))
review=bpy.context.object
review.name='Top left inspection'
review.rotation_euler=(Vector((0,.35,3.3))-review.location).to_track_quat('-Z','Y').to_euler()
review.data.type='ORTHO'
review.data.ortho_scale=21.8
scene.camera=original
scene.render.filepath=str(out/'Front.png')
bpy.ops.object.select_all(action='DESELECT')
bpy.ops.wm.save_as_mainfile(filepath=str(out/'Villa connected.blend'))
bpy.ops.export_scene.gltf(filepath=str(out/'Villa connected.glb'),export_format='GLB',export_cameras=False,export_lights=False)
scene.render.resolution_percentage=75
bpy.ops.render.render(write_still=True)
scene.camera=review
scene.render.filepath=str(out/'Top left.png')
bpy.ops.render.render(write_still=True)


