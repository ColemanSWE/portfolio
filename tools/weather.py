"""Rebuild both Perfect Weather backgrounds with Blender 5.1 from the repo root.
blender -b -t 8 -P tools/weather.py -- 2200 6
"""
import bpy as b, math, sys, random, os
from math import sin, cos, pi, exp, sqrt
from mathutils import Vector
from mathutils.noise import noise

options = sys.argv[sys.argv.index('--')+1:]
width, samples = map(int, options[:2])
adventure = 'adventure' in options
random.seed(8)
b.ops.wm.read_factory_settings(use_empty=True)
s = b.context.scene
s.render.engine = 'CYCLES'
s.cycles.samples = samples
s.cycles.max_bounces = 5
s.cycles.use_denoising = True
s.render.resolution_x, s.render.resolution_y = width, width//2
s.render.resolution_percentage = 100
s.render.image_settings.file_format = 'JPEG'
s.render.image_settings.quality = 94
s.render.filepath = os.path.abspath('public/textures/weather.jpg')
s.view_settings.view_transform = 'AgX'
s.view_settings.look = 'AgX - Medium High Contrast'
b.ops.object.camera_add(location=(0,-10,2.7), rotation=(pi/2-.075,0,0))
s.camera = b.context.object
s.camera.data.lens = 18

def node(kind, **values):
    n = tree.nodes.new('ShaderNode'+kind)
    for k,v in values.items(): n.inputs[k].default_value = v
    return n

def link(a,k,c,i): tree.links.new(a.outputs[k],c.inputs[i])

def ramp(points):
    r = node('ValToRGB')
    stops = r.color_ramp.elements
    stops.remove(stops[1])
    for j,(p,color) in enumerate(points):
        e = stops.new(p) if j else stops[0]
        e.position, e.color = p, (*color,1)
    return r

s.world = b.data.worlds.new('Satellite blue')
s.world.use_nodes = True
tree = s.world.node_tree
coord = node('TexCoord')
z = node('SeparateXYZ')
link(coord,'Normal',z,0)
inv = node('Math')
inv.operation='MULTIPLY'
inv.inputs[1].default_value=-1
link(z,2,inv,0)
sky = ramp([(0,(1.1,1.9,2.8)),(.07,(.14,.86,2.5)),(.24,(.025,.22,1.8)),(.52,(.028,.03,.69))])
link(inv,0,sky,0)
clouds = node('TexNoise',Scale=5,Detail=7,Roughness=.57)
link(coord,'Normal',clouds,0)
fluff = ramp([(.54,(0,0,0)),(.61,(.7,.76,.98)),(.69,(1,1,1))])
link(clouds,0,fluff,0)
mix = node('MixRGB')
link(fluff,0,mix,0)
link(sky,0,mix,1)
mix.inputs[2].default_value=(3.8,3.8,4,1)
link(mix,0,tree.nodes.get('Background'),0)

def mat(name,color,metal=0,rough=.32):
    global tree,bs
    m=b.data.materials.new(name)
    m.use_nodes=True
    tree=m.node_tree
    bs=tree.nodes.get('Principled BSDF')
    bs.inputs['Base Color'].default_value=(*color,1)
    bs.inputs['Roughness'].default_value=rough
    bs.inputs['Metallic'].default_value=metal
    return m

pearl=mat('Porcelain',(1,.87,.7))
metal=mat('Mercury',(.75,.72,1),.98,.075)
gold=mat('Brass',(1,.5,.08),.86,.13)
pink=mat('Candy',(.92,.03,.27),.34,.16)
water=mat('Lagoon',(.035,.38,.55),.71,.105)
rip=node('TexNoise',Scale=2.9,Detail=4,Roughness=.54)
link(node('TexCoord'),'Object',rip,0)
bump=node('Bump',Strength=.32,Distance=.036)
link(rip,0,bump,'Height')
link(bump,0,bs,'Normal')
stone=mat('Amethyst',(.2,.1,.3))
vein=node('TexNoise',Scale=4,Detail=6,Distortion=1.6)
rock=ramp([(.15,(.018,.005,.042)),(.43,(.08,.018,.14)),(.53,(.37,.11,.5)),(.56,(.89,.51,.84)),(.6,(.14,.035,.28)),(.79,(.56,.28,.8))])
link(vein,0,rock,0)
link(rock,0,bs,0)
bump=node('Bump',Strength=.65,Distance=.085)
link(vein,0,bump,'Height')
link(bump,0,bs,'Normal')
tile=mat('Pool tiles',(1,1,1),.18)
checker=node('TexChecker',Scale=2.4)
checker.inputs[1].default_value=(.025,.008,.055,1)
checker.inputs[2].default_value=(.98,.86,.97,1)
link(node('TexCoord'),'Object',checker,0)
link(checker,0,bs,0)

def finish(material, smooth=False):
    obj=b.context.object
    obj.data.materials.append(material)
    if smooth: b.ops.object.shade_smooth()
    return obj

def sphere(p,scale,m):
    b.ops.mesh.primitive_uv_sphere_add(segments=72,ring_count=48,location=p)
    obj=finish(m,True)
    obj.scale=scale
    return obj

def pillar(p,r,h,m):
    b.ops.mesh.primitive_cylinder_add(vertices=96,radius=r,depth=h,location=p)
    o=finish(m)
    mod=o.modifiers.new('Rim','BEVEL')
    mod.width=.022
    mod.segments=3

def ring(p,r,t,m,rot=(pi/2,0,0)):
    b.ops.mesh.primitive_torus_add(major_radius=r,minor_radius=t,major_segments=192,minor_segments=20,location=p,rotation=rot)
    finish(m,True)

b.ops.mesh.primitive_plane_add(size=350)
finish(water)
for side in [-1,1]:
    for j in range(14):
        y=random.uniform(4,38)
        x=side*(y+10)*random.uniform(.32,.98)
        size=(y+10)*random.uniform(.075,.17)
        o=sphere((x,y,-.4),(size*1.6,size,size*random.uniform(.53,1.32)),stone)
        for v in o.data.vertices:
            v.co*=1+.28*noise(v.co*2.7)+.09*noise(v.co*9)+.06*noise(v.co*20)
    for j in range(5):
        x=side*(4.4+j*2.9)
        y=2+j*4
        h=5.96-j*.8
        for z,r,d,m in [(h/2,.45,h,pearl),(.15,.74,.3,tile),(.43,.58,.25,pearl),(.6,.52,.09,gold),(h-.15,.52,.11,gold),(h,.59,.22,pearl),(h+.14,.71,.12,tile)]:
            pillar((x,y,z),r,d,m)
        sphere((x,y,h+.84),(.63,)*3,metal)
    for j in range(7):
        x=side*(2.85+.22*j)
        y=-3.6+j*.66
        pillar((x,y,.04+j*.14),1.08,.3,tile)
        pillar((x,y,-.17+j*.07),.95,.3+j*.14,pearl)
    for j in range(4):
        r=[.42,.19,.074,.15][j]
        if not adventure or j:
            sphere((side*(2.3+j*.58),-2+side*.6,2.3+j*.52+side*.42),(r,)*3,pink if j==0 else metal)
ring((0,3,3.13),3.08,.16,metal)
ring((0,3,3.13),3.37,.036,gold)
ring((0,3,3.13),2.85,.035,pearl)
for j in range(3):
    pillar((0,0,.065+j*.14),1.72-.24*j,.145,tile if j!=1 else gold)
sphere((0,0,.91),(.215,.31,.215),metal)

# Sculpt a seamless mask from a sphere. Features are smooth local displacements.
b.ops.mesh.primitive_uv_sphere_add(segments=256,ring_count=192,location=(0,0,3.38))
head=finish(metal,True)
def bell(x,z,w,h): return exp(-(x/w)**2-(z/h)**2)
for v in head.data.vertices:
    x,y,z=v.co
    a=abs(x)
    face=.18*bell(x,z+.075,.094,.28)+.18*bell(x,z+.19,.102,.077)
    face+=.057*bell(a-.102,z+.205,.05,.04)-.038*bell(a-.074,z+.23,.034,.02)
    face+=.065*bell(a-.32,z-.16,.24,.055)-.09*bell(a-.32,z-.047,.208,.104)
    face+=.041*bell(a-.32,z-.036,.175,.057)-.027*bell(a-.32,z-.014,.156,.013)
    face+=.075*bell(a-.42,z+.175,.24,.15)
    lip=z+.438+.015*cos(x*28)
    face+=.068*bell(x,lip-.026,.22,.034)+.079*bell(x,z+.49,.18,.04)-.03*bell(x,lip,.22,.012)
    face+=.12*bell(x,z+.68,.3,.19)+.115*bell(x,z+.414,.37,.31)
    v.co=(x*1.32*(1+min(z,0)*.26),1.27*y-face*max(0,-y)*1.45,z*1.73)
head.rotation_euler=(.045,-.06,-.22)
b.ops.object.light_add(type='SUN',location=(6,-6,9))
sun=b.context.object
sun.rotation_euler=Vector((.65,.43,-1)).to_track_quat('-Z','Y').to_euler()
sun.data.energy=4
sun.data.angle=.07
sun.data.color=(1,.85,.66)
if adventure:
    head.hide_render = True
else:
    b.ops.render.render(write_still=True)
s.render.filepath = os.path.abspath('public/textures/weather-night.jpg')
for stop,color in zip(sky.color_ramp.elements,[(.85,.04,.16),(.12,.008,.24),(.003,.002,.04),(.001,.002,.015)]):
    stop.color=(*color,1)
mix.inputs[2].default_value=(.08,.012,.16,1)
sun.data.energy=.42
sun.data.color=(.3,.24,1)
for pos,color,power in [((0,2,2),(.01,.83,1),1450),((-3,-3,1),(.025,.25,1),770),((4,-2,4),(1,.015,.19),880)]:
    b.ops.object.light_add(type='POINT',location=pos)
    light=b.context.object.data
    light.energy=power
    light.color=color
    light.shadow_soft_size=1
if adventure:
    exec(open('tools/forecast.py', encoding='utf-8').read())
else:
    b.ops.render.render(write_still=True)
