"""Additional plates. Run from repo root via tools/weather.py -- 1920 5 adventure."""

def render(name):
    s.render.filepath = os.path.abspath(f'public/textures/weather-{name}.jpg')
    b.ops.render.render(write_still=True)

def atmosphere(colors, clouds, light, strength):
    for stop,color in zip(sky.color_ramp.elements, colors):
        stop.color = (*color,1)
    mix.inputs[2].default_value = (*clouds,1)
    sun.data.color = light
    sun.data.energy = strength

render('empty')
for lamp in b.data.lights:
    if lamp.type == 'POINT':
        lamp.energy=0

# A fault in the tide. The colonnade is pulled from its foundations.
atmosphere([(.9,.19,.015),(.34,.026,.004),(.015,.006,.02),(.003,.002,.014)],
           (.22,.12,.18), (1,.15,.035), 5)
saved = []
for obj in list(s.objects):
    if obj.type != 'MESH' or obj.hide_render:
        continue
    x,y,z = obj.location
    saved.append((obj,obj.location.copy(),obj.rotation_euler.copy()))
    if obj.name.startswith('Torus'):
        obj.rotation_euler.x += random.uniform(-1.3,1.3)
        obj.rotation_euler.z += random.uniform(-.75,.75)
    elif abs(x)>2 and y<24:
        obj.location.z+=random.uniform(.1,2.25)
        obj.rotation_euler.y +=random.uniform(-1.25,1.25)

shards=[]
for i in range(90):
    b.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=random.uniform(.04,.31),
        location=(random.uniform(-8,8),random.uniform(-4,6),random.uniform(.6,7)))
    o=finish(random.choice([metal,stone,gold]))
    o.scale.z=random.uniform(.4,2.3)
    o.rotation_euler.y=random.uniform(-2,2)
    shards.append(o)
head.hide_render=False
head.rotation_euler.y=pi
head.location.z=2.95
render('storm')
for obj,loc,rot in saved:
    obj.location, obj.rotation_euler = loc,rot
for obj in shards: obj.hide_render=True
head.hide_render=True

# A quiet horizon. The mechanism finally stops.
atmosphere([(4,2.3,.96),(2,1.04,.59),(.4,1.15,1.9),(.03,.38,1.8)],
           (4,3.8,3.5), (1,.78,.56), 4.5)
solar=mat('Daybreak',(1,.62,.14),.12)
bs.inputs['Emission Color'].default_value=(1,.72,.28,1)
bs.inputs['Emission Strength'].default_value=6
disc=sphere((0,10,4.2),(2.32,)*3,solar)
render('clear')
disc.hide_render=True

# The apparatus has started growing eyes.
atmosphere([(2,.68,1.21),(1.6,.52,1.2),(.35,.07,.87),(.034,.009,.31)],
           (3.5,2.3,3), (1,.73,.85), 5.5)
leaf=mat('Celadon',(.08,.64,.26),.23)
ink=mat('Pupil',(.001,.001,.005),.1,.09)
blue=mat('Iris',(.025,.19,.6),.42,.09)
petals=[mat('Blush',(1,.12,.41)),mat('Primrose',(1,.6,.035)),pearl]
def flower(x,y,z,r,kind):
    pillar((x,y,z/2),r*.072,z,leaf)
    for j in range(2):
        o=sphere((x+(-1)**j*r*.38,y,z*.31+j*r*.46),(r*.57,r*.13,r*.19),leaf)
        o.rotation_euler.y=(-1)**(j+1)*.52
    for j in range(13):
        a=j*2*pi/13
        o=sphere((x+sin(a)*r*.77,y,z+cos(a)*r*.77),(r*.22,r*.21,r*.56),petals[kind])
        o.rotation_euler.y=a
    for dy,k,m in [(.0,.53,gold),(-.21,.47,pearl),(-.52,.23,blue),(-.63,.143,ink)]:
        sphere((x,y+dy*r,z),(r*k,)*3,m)
    sphere((x-.055*r,y-.77*r,z+.068*r),(r*.036,)*3,pearl)

flower(0,0,3.44,1.32,2)
for side in [-1,1]:
    for j in range(5):
        flower(side*(1.46+j*.94),-3+j*.42,random.uniform(1,2.9),.48+.09*j,(j+(side>0))%3)
    flower(side*6,2,4.7,1.41,0)
render('bloom')
