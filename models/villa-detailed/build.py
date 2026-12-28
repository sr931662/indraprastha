from pathlib import Path
import bpy, math, random
import numpy as np
from mathutils import Vector
out=Path(__file__).parent
bpy.ops.wm.read_factory_settings(use_empty=True)
random.seed(34)
def mat(name,col,rough=.55,metal=0,alpha=1):
    m=bpy.data.materials.new(name)
    m.diffuse_color=(*col,alpha)
    m.use_nodes=True
    p=m.node_tree.nodes.get('Principled BSDF')
    for k,v in [('Base Color',(*col,1)),('Roughness',rough),('Metallic',metal),('Alpha',alpha)]: p.inputs[k].default_value=v
    return m
white=mat('Warm ivory render',(.83,.80,.68))
grey=mat('Pearl grey fascia',(.53,.54,.55))
black=mat('Blackened aluminium',(.023,.024,.025),.37,.55)
metal=mat('Brushed silver',(.73,.76,.76),.31,.6)
glass=mat('Reflective blue glazing',(.064,.101,.137),.14,.46)
jade=mat('Balcony laminated glass',(.46,.69,.55),.15,.1,.34)
door=mat('Rosewood',(.19,.071,.045))
wood=mat('Horizontal walnut grain',(.14,.072,.043))
# Pack a continuous grain image for both Blender and standard GLB viewers.
rng=np.random.default_rng(34)
yy,xx=np.mgrid[0:256,0:1024]
wave=np.sin(yy*.85+2*np.sin(xx*.009+yy*.041))+np.sin(yy*2.4+.8*np.sin(xx*.021))
grain=np.clip(.9+.11*wave+.09*rng.normal(size=(256,1))+.035*rng.normal(size=yy.shape),.52,1.4)
pixels=np.ones((256,1024,4),dtype='float32')
pixels[:,:,:3]=grain[:,:,None]*np.array([.35,.245,.19])
img=bpy.data.images.new('Quarter sawn walnut',width=1024,height=256)
img.pixels.foreach_set(pixels.ravel())
img.pack()
tex=wood.node_tree.nodes.new('ShaderNodeTexImage')
tex.image=img
wood.node_tree.links.new(tex.outputs['Color'],wood.node_tree.nodes.get('Principled BSDF').inputs['Base Color'])
soil=mat('Garden soil',(.089,.064,.039))
grass=mat('Lawn',(.16,.25,.076))
stone=mat('Drive sandstone',(.42,.28,.18))
terra=mat('Terracotta',(.46,.19,.10))
leaf=[mat('Foliage '+str(i),c) for i,c in enumerate([(.11,.24,.042),(.21,.35,.063),(.08,.20,.047)])]
def box(n,x,y,z,w,d,h,m):
    bpy.ops.mesh.primitive_cube_add(size=1,location=(x,y,z))
    o=bpy.context.object
    o.name=n
    o.dimensions=(w,d,h)
    o.data.materials.append(m)
    if m==wood:
        uv=o.data.uv_layers.active.data
        for face in o.data.polygons:
            for j in face.loop_indices:
                v=o.data.vertices[o.data.loops[j].vertex_index].co
                uv[j].uv=((v.x*w+v.y*d)*.33+.5,v.z*h*.70+z*.70)
    bpy.context.view_layer.update()
    return o
# Camera ray intersected with vertical planes, from landmarks in the 3200 px reference.
s,c=.456,.88997
def hit(u,v,y):
    r=(u-1600)/4100
    t=y/(c+s*r)
    return (c*r-s)*t,.52+(1940-v)*t/4100
def panel(name,y,a,b,depth,m):
    x1,z1=hit(*a,y)
    x2,z2=hit(*b,y)
    return box(name,(x1+x2)/2,y+depth/2,(z1+z2)/2,abs(x2-x1),depth,abs(z2-z1),m)
def groundbody(n,y,a,u,depth,m):
    x,z=hit(*a,y)
    end=hit(u,1940,y)[0]
    return box(n,(x+end)/2,y+depth/2,z/2,end-x,depth,z,m)
def window(y,a,b,cols,levels):
    o=panel('Window casing',y,a,b,.09,metal)
    x,_,z=o.location
    w,_,h=o.dimensions
    box('Glazing',x,y-.018,z,w-.057,.031,h-.057,glass)
    for t in cols: box('Vertical glazing bar',x+w*(t-.5),y-.045,z,.025,.04,h,metal)
    for t in levels: box('Transom',x,y-.045,z+h*(t-.5),w,.04,.032,metal)
bay=16.5
groundbody('Walnut clad projecting bay',bay,(590,650),1178,3.6,wood)
panel('West parapet cap',bay-.035,(584,643),(1183,554),.60,white)
panel('Raised ivory window stack',bay-.10,(682,838),(1042,1900),.13,white)
panel('Window stack cornice',bay-.18,(644,770),(1046,793),.28,grey)
panel('Cornice lower lip',bay-.20,(643,841),(1047,802),.30,white)
window(bay-.14,(752,900),(1020,1202),[.25,.56,.84],[.76])
window(bay-.14,(748,1484),(1014,1778),[.23,.56,.84],[.74])
rear=18.3
groundbody('Recessed living wing',rear,(1100,796),2020,5.0,white)
groundbody('Carport back wall',21.6,(1700,860),2760,2.4,white)
tower=19.55
groundbody('Stair tower',tower,(1850,455),2609,3.8,white)
panel('Tower cornice',tower-.06,(1838,428),(2612,350),3.92,grey)
panel('Tower cornice lip',tower-.09,(1840,453),(2611,378),3.95,white)
panel('Tower walnut head',tower-.10,(1850,477),(2600,424),.12,wood)
panel('Tower walnut jamb',tower-.10,(2560,405),(2610,1240),.12,wood)
window(tower-.14,(2412,484),(2569,1241),[.52],[.17,.34,.52,.68,.84])
for z in [0,.105]:
    o=panel('Tower crown rail',tower,(1838,399),(2596,277),.055,black)
    o.location.z-=z
for top,bottom,head,sill in [(873,1260,842,1215),(1470,1830,1440,1790)]:
    panel('Walnut lintel',rear-.08,(1316,head),(1810,head-7),.13,wood)
    panel('Timber jamb',rear-.08,(1776,head),(1810,sill),.11,wood)
    window(rear-.12,(1580,top),(1776,sill),[.52],[.72])
    p=panel('Entrance leaf',rear-.12,(1340,top+60),(1474,bottom),.10,door)
    x,_,z=p.location
    w,_,h=p.dimensions
    for i in range(1,8): box('Door groove',x+w*(i/8-.5),rear-.127,z,.008,.011,h,wood)
    box('Door pull',x+.13,rear-.16,z,.024,.045,.21,metal)
    window(rear-.13,(1340,top+10),(1475,top+88),[],[])
bal=15.55
deck=panel('Deep balcony edge',bal,(1093,1303),(2295,1305),3.95,grey)
x,_,z=deck.location
w,_,h=deck.dimensions
floor=z+h/2
box('Balcony lip',x,bal+1.96,floor+.035,w+.055,4,.07,white)
for i in range(7):
    xx=x-w/2+.1+i*(w-.2)/6
    box('Balcony stanchion',xx,bal+.075,floor+.45,.032,.045,.86,metal)
    if i<6: box('Glass panel',xx+(w-.2)/12,bal+.08,floor+.46,(w-.2)/6-.043,.021,.73,jade)
box('Continuous handrail',x,bal+.07,floor+.89,w,.05,.045,metal)
box('Solid side parapet',x+w/2-.06,bal+2,floor+.46,.12,4,.91,white)
for xx in [x+w*.045,x+w/2-.11]:
    box('Porch pier',xx,bal+.30,(floor-h)/2,.24,.29,floor-h,white)
roof=panel('Sheltered balcony ceiling',16.82,(1170,740),(2265,645),2.73,white)
rz=roof.location.z
p=panel('Pergola fascia',bal,(1027,644),(1954,548),.18,grey)
box('Fascia lower moulding',p.location.x,bal+.08,p.location.z-p.dimensions.z/2,p.dimensions.x+.04,.21,.054,white)
for i in range(9):
    xx=p.location.x+p.dimensions.x*(i/8-.5)
    box('Exposed walnut rafter',xx,bal+.78,p.location.z-.11,.12,1.55,.21,wood)
right=x+w/2-.08
box('Right portal post',right,bal+.10,(rz+floor)/2,.18,.20,rz-floor,white)
box('Right portal header',right,bal+2,rz,.19,4,.23,white)
for j in range(8): box('Side pergola rafter',right-.47,bal+.24+j*.44,rz-.05,.96,.11,.16,wood)
for j in range(2):
    rail=panel('Dark terrace rail',16.8,(1210,583-j*27),(2024,461-j*27),.055,black)
for u in [1280,1475,1660,1880,2010]:
    xx,zz=hit(u,583-(u-1210)*.16,16.8)
    box('Terrace rail post',xx,16.84,zz,.034,.04,.39,black)
for u in [1450,1930,2090]:
    xx,_=hit(u,740,17.3)
    bpy.ops.mesh.primitive_cylinder_add(vertices=20,radius=.063,depth=.018,location=(xx,17.3,rz-roof.dimensions.z/2-.01))
    bpy.context.object.data.materials.append(metal)
# Boundary divided into masonry screens and a two leaf drive gate.
fy=13.9
panel('Boundary footing',fy+.015,(175,1976),(1366,2110),.18,white)
for a,b in [(175,414),(457,666),(722,932),(993,1295)]:
    panel('Boundary base',fy,(a,1880),(b,1991),.20,white)
    panel('Boundary head',fy,(a,1749),(b,1790),.20,white)
    for j in range(4): panel('Screen slat',fy,(a,1802+20*j),(b,1810+20*j),.10,white)
for a,b in [(408,468),(659,724),(926,997),(1286,1366),(2045,2144)]:
    panel('Walnut boundary pier',fy,(a,1738),(b,1998),.26,wood)
    panel('Pier coping',fy-.025,(a-6,1728),(b+6,1747),.31,wood)
panel('Sliding gate shadow',fy,(1365,1770),(2049,1999),.10,black)
for j in range(22): panel('Gate horizontal blade',fy-.026,(1369,1767+j*10),(2046,1773+j*10),.035,metal if j%3==0 else grey)
for u in [1368,1578,1870,2046]: panel('Gate frame',fy-.04,(u,1765),(u+6,2004),.05,metal)
side=hit(2135,1950,fy)[0]
box('Boundary return',side,fy+4.9,.54,.19,9.8,1.08,white)
left=hit(160,1950,fy)[0]
box('Garden base',(left+side)/2,19,-.12,side-left+2,13.8,.23,grass)
for i in range(9):
    for j in range(10):
        xx=hit(1360,1900,fy)[0]+i*.40
        box('Drive paver',xx,12.42+j*.60,.012,.397,.596,.029,stone)
# Architectural joinery and site detailing
bronze = mat('Oil rubbed bronze', (.115,.083,.054), .34,.68)
granite = mat('Honed basalt', (.15,.157,.154), .49)
seal = mat('Graphite EPDM', (.018,.023,.023), .74)
porcelain = mat('Ivory terrace porcelain', (.62,.58,.48), .54)
light = mat('Warm opal diffuser', (.97,.89,.68), .26)
shader = light.node_tree.nodes.get('Principled BSDF')
shader.inputs['Emission Color'].default_value = (1,.84,.55,1)
shader.inputs['Emission Strength'].default_value = 2.8

def matches(prefix):
    return [ob for ob in bpy.context.scene.objects if ob.name.split('.')[0] == prefix]

def disc(name, point, radius, depth, finish, front=False):
    bpy.ops.mesh.primitive_cylinder_add(vertices=20,radius=radius,depth=depth,location=point)
    ob=bpy.context.object
    ob.name=name
    if front: ob.rotation_euler.x=math.pi/2
    ob.data.materials.append(finish)
    return ob

for ob in matches('Window casing'):
    cx,cy,cz=ob.location
    width,depth,height=ob.dimensions
    face=cy-depth/2
    for sign in (-1,1):
        xx=cx+sign*(width/2+.022)
        box('Folded window reveal',xx,face-.027,cz,.052,.115,height+.065,white)
        box('Rubber glazing seal',cx+sign*(width/2-.032),face-.043,cz,.014,.018,height-.036,seal)
    box('Projecting stone sill',cx,face-.05,cz-height/2-.027,width+.15,.23,.055,granite)
    box('Window head flashing',cx,face-.026,cz+height/2+.019,width+.115,.15,.032,metal)

for ob in matches('Entrance leaf'):
    cx,cy,cz=ob.location
    width,depth,height=ob.dimensions
    face=cy-depth/2
    for sign in (-1,1):
        box('Rebated rosewood door jamb',cx+sign*(width/2+.02),face-.012,cz,.05,.11,height+.04,wood)
    box('Entrance threshold',cx,face-.065,cz-height/2-.019,width+.11,.26,.038,granite)
    box('Lock escutcheon',cx+.13,face-.03,cz-.11,.058,.018,.115,bronze)
    disc('Cylinder lock',(cx+.13,face-.044,cz-.135),.013,.012,metal,True)
    for dz in (-.094,.094):
        disc('Pull mounting rose',(cx+.13,face-.018,cz+dz),.024,.033,metal,True)

for ob in matches('Balcony stanchion'):
    cx,cy,cz=ob.location
    box('Post foot plate',cx,cy,floor+.086,.104,.105,.022,metal)
    for dz in (-.21,.24):
        box('Glazing saddle',cx,cy-.025,cz+dz,.088,.045,.041,metal)
        disc('Saddle screw',(cx,cy-.052,cz+dz),.008,.01,black,True)
for ob in matches('Glass panel'):
    cx,cy,cz=ob.location
    box('Lower glazing channel',cx,cy,cz-ob.dimensions.z/2,ob.dimensions.x,.043,.035,metal)
for ob in matches('Exposed walnut rafter'):
    cx,cy,cz=ob.location
    box('Rafter seat',cx,cy+.62,cz-.10,.155,.14,.04,black)
for ob in matches('Porch pier'):
    cx,cy,cz=ob.location
    box('Basalt column plinth',cx,cy,.095,.29,.34,.19,granite)
    box('Column capital',cx,cy,2*cz-.039,.29,.35,.078,white)
for ob in matches('Cylinder'):
    cx,cy,cz=ob.location
    disc('Recessed opal lens',(cx,cy,cz-.013),.047,.012,light)
for u in (1325,1750,2140):
    xx,_=hit(u,1370,bal+.65)
    zz=deck.location.z-deck.dimensions.z/2
    disc('Porch downlight bezel',(xx,bal+.65,zz-.008),.066,.019,black)
    disc('Porch lamp',(xx,bal+.65,zz-.021),.048,.011,light)

wing=matches('Recessed living wing')[0]
tower_ob=matches('Stair tower')[0]
# Continue the facade language onto the inferred elevations.
for body in (wing,tower_ob):
    cx,cy,cz=body.location
    width,depth,height=body.dimensions
    back=cy+depth/2
    for ratio in (.27,.73):
        xx=cx+width*(ratio-.5)
        for level in (.25,.70):
            zz=height*level
            ww=min(.91,width*.26)
            box('Rear window reveal',xx,back+.026,zz,ww+.085,.09,1.08,white)
            box('Rear blue glazing',xx,back+.084,zz,ww,.03,.99,glass)
            box('Rear sash stile',xx,back+.11,zz,.025,.03,1,metal)
            box('Rear sash transom',xx,back+.11,zz+.25,ww,.03,.024,metal)
            box('Rear drip sill',xx,back+.07,zz-.54,ww+.13,.20,.045,granite)
    # Roof perimeter coping, rainwater head and round downpipe.
    for sign in (-1,1):
        box('Side roof upstand',cx+sign*(width/2-.043),cy,height+.072,.085,depth,.144,white)
    box('Rear coping',cx,back-.045,height+.08,width,.11,.16,grey)
    pipe_x=cx+width/2-.19
    disc('Rainwater downpipe',(pipe_x,back+.11,height*.497),.043,height*.97,grey)
    box('Rainwater hopper',pipe_x,back+.11,height-.055,.18,.19,.16,granite)
    for level in (.12,.51,.88):
        disc('Pipe collar',(pipe_x,back+.11,height*level),.052,.028,metal)

bay_ob=matches('Walnut clad projecting bay')[0]
cx,cy,cz=bay_ob.location
width,depth,height=bay_ob.dimensions
for j in range(1,int(height/.22)):
    box('Cladding shadow joint',cx,bay-.002,j*.22,width-.015,.006,.007,seal)
    box('Cladding return joint',cx+width/2+.002,cy,j*.22,.006,depth-.015,.007,seal)
# Terrace floor grid sits inside the railing and stops at the living wing.
dx=(deck.dimensions.x-.34)/9
for i in range(9):
    for j in range(4):
        xx=deck.location.x-deck.dimensions.x/2+.17+(i+.5)*dx
        box('Terrace porcelain tile',xx,bal+.24+(j+.5)*.56,floor+.076,dx-.007,.553,.012,porcelain)
drive=matches('Drive paver')
lo=min(ob.location.x-ob.dimensions.x/2 for ob in drive)
hi=max(ob.location.x+ob.dimensions.x/2 for ob in drive)
for edge in (lo-.064,hi+.064):
    box('Cut stone driveway kerb',edge,15.12,.032,.116,6,.079,white)
box('Trench drain channel',(lo+hi)/2,13.58,.036,hi-lo,.137,.016,seal)
for i in range(48):
    box('Drain grate fin',lo+(i+.5)*(hi-lo)/48,13.58,.05,.025,.135,.014,metal)
gate=matches('Sliding gate shadow')[0]
gx,gy,gz=gate.location
gw,gd,gh=gate.dimensions
box('Gate guide track',gx,gy-.015,.043,gw+.16,.08,.035,granite)
for sign in (-1,1):
    xx=gx+sign*(gw/2-.12)
    wheel_z=gz-gh/2-.041
    disc('Gate roller',(xx,gy,wheel_z),.072,.069,black,True)
    disc('Roller axle',(xx,gy-.045,wheel_z),.022,.025,metal,True)
    box('Wheel carrier',xx,gy-.042,wheel_z+.031,.162,.02,.074,grey)
# Centre the orbit on the residence while retaining the matched camera projection.
centre=Vector(((left+side)/2,18.4,0))
for ob in bpy.context.scene.objects: ob.location-=centre
scene=bpy.context.scene
bpy.ops.object.camera_add(location=Vector((0,0,.52))-centre)
cam=bpy.context.object
cam.rotation_euler=Vector((-s,c,0)).to_track_quat('-Z','Y').to_euler()
cam.data.lens=4100*36/3200
cam.data.shift_y=740/3200
scene.camera=cam
for a in bpy.context.screen.areas:
    if a.type=='VIEW_3D':
        a.spaces.active.region_3d.view_perspective='CAMERA'
        a.spaces.active.region_3d.view_distance=16
        a.spaces.active.region_3d.view_location=(0,0,3)
        a.spaces.active.region_3d.view_rotation=cam.rotation_euler.to_quaternion()
        a.spaces.active.overlay.show_overlays=False
        a.spaces.active.shading.color_type='MATERIAL'
bpy.ops.object.light_add(type='SUN')
bpy.context.object.rotation_euler=Vector((.53,.70,-1)).to_track_quat('-Z','Y').to_euler()
bpy.context.object.data.energy=3.5
bpy.context.object.data.angle=.035
world=bpy.data.worlds.new('Daylight')
scene.world=world
world.use_nodes=True
bg=world.node_tree.nodes.get('Background')
bg.inputs[0].default_value=(.14,.32,.68,1)
bg.inputs[1].default_value=.69
scene.render.engine='CYCLES'
scene.cycles.samples=24
scene.cycles.use_denoising=True
scene.render.resolution_x=1600
scene.render.resolution_y=1200
scene.render.resolution_percentage=100
scene.render.filepath=str(out/'Front elevation.png')
bpy.ops.object.select_all(action='DESELECT')
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(out/'Villa detailed.blend'))
bpy.ops.export_scene.gltf(filepath=str(out/'Villa detailed.glb'),export_format='GLB',export_cameras=False,export_lights=False)
bpy.ops.render.render(write_still=True)



