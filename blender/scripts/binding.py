"""Rebuild the Orrel folio used while the browser prepares the first frame.

    blender --background --factory-startup --python-exit-code 1 --python blender/scripts/binding.py -- proof
    blender --background --factory-startup --python-exit-code 1 --python blender/scripts/binding.py -- finish

The camera looks down at a bronze boss on an old leather binding. The dial
has eight gilt plaques and an empty mortise where the ninth would have been.
"""
import math
from math import pi, tau, sin, cos
from pathlib import Path
import sys

import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[2]
FINISH = '--' in sys.argv and 'finish' in sys.argv[sys.argv.index('--')+1:]
CACHE = ROOT / '.cache' / 'binding'
CACHE.mkdir(parents=True,exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version = 0
S = bpy.context.scene
S.name = 'House Orrel • The register binding'
S.unit_settings.system = 'METRIC'
S.unit_settings.scale_length = .012
S.render.engine = 'CYCLES'
S.cycles.samples = 54 if FINISH else 9
S.cycles.use_denoising = True
S.cycles.max_bounces = 5
S.cycles.glossy_bounces = 3
S.cycles.diffuse_bounces = 1
S.cycles.use_adaptive_sampling = True
S.cycles.adaptive_threshold = .014 if FINISH else .064
S.render.resolution_x = 2560 if FINISH else 1008
S.render.resolution_y = 1440 if FINISH else 567
S.render.resolution_percentage = 100
S.render.film_transparent = False
S.view_settings.view_transform = 'AgX'
S.view_settings.look = 'AgX - Medium High Contrast'
S.view_settings.exposure = -.38
S.render.image_settings.file_format = 'WEBP' if FINISH else 'JPEG'
S.render.image_settings.quality = 94
S.world = bpy.data.worlds.new('Northern window')
S.world.color = (.014,.016,.026)
if not S.world.node_tree:S.world.use_nodes=True
bg=S.world.node_tree.nodes.get('Background')
bg.inputs[0].default_value=(.15,.233,.348,1)
bg.inputs[1].default_value=.14

def section(name):
    group=bpy.data.collections.new(name)
    S.collection.children.link(group)
    return group

C=section('01 • The binding')
def obj(name,data):
    o=bpy.data.objects.new(name,data)
    C.objects.link(o)
    return o

def mat(name,base,edge,metal,rough,scale,grain,wear,depth,cloth=False):
    m=bpy.data.materials.new(name)
    if not m.node_tree:m.use_nodes=True
    m.diffuse_color=(*base,1)
    nodes=m.node_tree.nodes
    links=m.node_tree.links
    def new(typ,x,y):
        n=nodes.new('ShaderNode'+typ)
        n.location=(x,y)
        return n
    def join(a,out,b,inp):
        links.new(a.outputs[out],b.inputs[inp])
    p=nodes.get('Principled BSDF')
    p.location=(470,200)
    nodes.get('Material Output').location=(820,200)
    p.inputs['Metallic'].default_value=metal
    p.inputs['Roughness'].default_value=rough
    if cloth:p.inputs['Sheen Weight'].default_value=.27
    g=new('NewGeometry',-1220,40)
    def noise(size,y):
        n=new('TexNoise',-995,y)
        join(g,'Position',n,'Vector')
        n.inputs['Scale'].default_value=size
        n.inputs['Detail'].default_value=5
        n.inputs['Roughness'].default_value=.66
        return n
    stain=noise(scale,710)
    pores=noise(grain,142)
    roughs=new('MapRange',-254,143)
    roughs.inputs['From Min'].default_value=.3
    roughs.inputs['From Max'].default_value=.73
    roughs.inputs['To Min'].default_value=max(.11,rough-.18)
    roughs.inputs['To Max'].default_value=min(.91,rough+.18)
    join(pores,'Fac',roughs,'Value')
    join(roughs,'Result',p,'Roughness')
    split=new('MixRGB',-579,623)
    split.inputs[0].default_value=.34
    join(stain,'Fac',split,1)
    join(pores,'Fac',split,2)
    patina=new('ValToRGB',-218,623)
    patina.color_ramp.elements[0].position=.31
    patina.color_ramp.elements[0].color=(*base,1.)
    patina.color_ramp.elements[1].position=.668
    patina.color_ramp.elements[1].color=(*edge,1.)
    fleck=patina.color_ramp.elements.new(.41)
    fleck.color=(*wear,1)
    join(split,'Color',patina,'Fac')
    join(patina,'Color',p,'Base Color')
    cell=new('TexVoronoi',-973,-316)
    cell.feature='DISTANCE_TO_EDGE'
    cell.inputs['Scale'].default_value=grain*.5
    join(g,'Position',cell,'Vector')
    ridge=new('MapRange',-624,-347)
    ridge.inputs['From Max'].default_value=.092
    join(cell,'Distance',ridge,'Value')
    mix=new('MixRGB',-312,-345)
    mix.inputs[0].default_value=.064 if metal>.4 else .322
    join(pores,'Fac',mix,1)
    join(ridge,'Result',mix,2)
    b=new('Bump',138,-206)
    b.inputs['Distance'].default_value=depth
    b.inputs['Strength'].default_value=.59
    if metal>.4:
        brush=new('VectorMath',-1053,-718)
        brush.operation='MULTIPLY'
        brush.inputs[1].default_value=(.095,1,1)
        join(g,'Position',brush,0)
        cuts=noise(91,-747)
        cuts.location=(-807,-750)
        join(brush,'Vector',cuts,'Vector')
        slice=new('Math',-478,-690)
        slice.operation='LESS_THAN'
        slice.inputs[1].default_value=.305
        join(cuts,'Fac',slice,0)
        etch=new('MixRGB',-113,-566)
        etch.blend_type='SUBTRACT'
        etch.inputs[0].default_value=.31
        join(mix,'Color',etch,1)
        join(slice,0,etch,2)
        join(etch,'Color',b,'Height')
    else:
        join(mix,'Color',b,'Height')
    join(b,'Normal',p,'Normal')
    return m

calf=mat('Smoke • grained calf',(.005,.005,.007),(.047,.026,.021),.04,.67,3.2,65,(.014,.009,.009),.024)
ox=mat('Oxblood • dyed calf',(.013,.004,.008),(.187,.033,.044),.1,.46,4.1,92,(.037,.009,.014),.01)
gilt=mat('Worn leaf • gold',(.085,.04,.014),(.83,.464,.151),.91,.389,11,174,(.267,.152,.054),.0035)
brass=mat('Old bronze',(.025,.029,.022),(.519,.245,.074),.83,.477,9.9,131,(.075,.056,.046),.0045)
light=mat('Polished arrises',(.288,.108,.044),(.93,.65,.301),.91,.274,4,150,(.566,.249,.083),.0018)
recess=mat('Patina • recesses',(.006,.01,.011),(.118,.083,.047),.64,.552,7.6,139,(.012,.026,.024),.0036)
ink=mat('Midnight enamel',(.003,.004,.007),(.046,.057,.074),.47,.39,6.8,141,(.009,.015,.018),.0035)
garnet=mat('Wine garnet',(.042,.003,.004),(.289,.012,.021),.57,.21,3,152,(.088,.004,.007),.0006)
ivory=mat('Pale worn gold',(.19,.103,.061),(.96,.81,.524),.74,.33,7.9,132,(.53,.32,.157),.002)
silk=mat('Garnet ribbon',(.017,.001,.003),(.237,.018,.031),.011,.55,8,238,(.045,.002,.006),.004,True)

def mesh(name,vs,fs,m,bevel=0,soft=False):
    data=bpy.data.meshes.new(name)
    data.from_pydata(vs,[],fs)
    data.update()
    o=obj(name,data)
    data.materials.append(m)
    if soft:
        for p in data.polygons:p.use_smooth=True
    if bevel:
        b=o.modifiers.new('Rolled edges','BEVEL')
        b.width=bevel;b.segments=3;b.harden_normals=True
        o.modifiers.new('Face normals','WEIGHTED_NORMAL')
    return o

def tube(name,pts,r,m,closed=False,steps=1):
    curve=bpy.data.curves.new(name,'CURVE')
    curve.dimensions='3D'
    curve.resolution_u=8
    curve.bevel_depth=r
    curve.bevel_resolution=steps
    curve.use_fill_caps=True
    for path in pts:
        path=[Vector(p) for p in path]
        sp=curve.splines.new('POLY')
        sp.points.add(len(path)-1)
        for pt,p in zip(sp.points,path):pt.co=(*p,1)
        sp.use_cyclic_u=closed
    curve.materials.append(m)
    return obj(name,curve)

def point(a,r,z):
    return (sin(a)*r,cos(a)*r,z)

def ring(name,m,ri,ro,base,h,a=0,b=tau,bevel=.002):
    n=max(16,round((b-a)*ro*44))
    closed=abs(b-a-tau)<1e-4
    vs=[];fs=[]
    for i in range(n+(0 if closed else 1)):
        u=a+(b-a)*i/n
        vs.extend([point(u,r,z) for r,z in [(ri,base),(ri,h),(ro,h),(ro,base)]])
    for i in range(n):
        for k in range(4):
            k1=(k+1)%4
            j=(i+1)%(len(vs)//4)
            fs.append((i*4+k,j*4+k,j*4+k1,i*4+k1))
    if not closed:
        fs.extend([(0,1,2,3),tuple(reversed(range(len(vs)-4,len(vs))))])
    return mesh(name,vs,fs,m,bevel)

def bead(name,m,pts,w,h,count=12,rows=8):
    vs=[];fs=[]
    for x,y,z in pts:
        j=len(vs)
        for k in range(rows+1):
            u=pi*(k/rows-.5)
            for i in range(count):
                t=tau*i/count
                vs.append((x+w*cos(t)*cos(u),y+w*sin(t)*cos(u),z+h*sin(u)))
        for k in range(rows):
            for i in range(count):
                a=j+count*k+i
                b=j+count*k+(i+1)%count
                fs.append((a,b,b+count,a+count))
    return mesh(name,vs,fs,m,soft=True)

def book_plane():
    # A single leather skin tightly stretched over the board and ribs.
    rows=[]
    for i in range(186):
        x=-10+i*.077
        h=-.013+.003*sin(x*5)+.031*math.exp(-((x+2.11)/.133)**2)+.018*math.exp(-((x-1.59)/.087)**2)
        rows.append((x,h))
    vs=[];fs=[]
    for i,(x,z) in enumerate(rows):
        vs.extend([(x,-10,z),(x,10,z)])
        if i:
            j=i*2
            fs.append((j-2,j,j+1,j-1))
    mesh('Register • front board',vs,fs,calf,soft=True)

book_plane()
# Blind ruling and two raised ribs in the leather.
for x in (-2.095,1.582):
    tube('Bound rib',[[(x,-6,-.057),(x,6,-.057)]],.095,ox,steps=5)
    tube('Tooled edges',[[(x+k,-6,-.008),(x+k,6,-.008)] for k in (-.142,.142)],.009,brass)
    tube('Gold rules',[[(x+k,-6,-.012),(x+k,6,-.012)] for k in (-.16,.16)],.006,gilt)
    tube('Waxed stitches',[[(x+.111,(j-.35)*.052,-.007),(x+.112,(j+.35)*.052,-.007)] for j in range(-95,95)],.0058,gilt)
# The book edge is decorated with hand-tooled loops of flowering stems.
# A Venetian winding tool stamps a mirrored spray into the leather.
vines=[];leaves=[];stops=[]
for side in (-1,1):
    for sign in (-1,1):
        def stamp(x,y):
            return (x*side,y*sign,-.007+.0025*cos(x*5))
        stem=[]
        for i in range(64):
            t=i/63
            x=1.356+.046*cos(t*3.51)-.53*t*t
            y=.076+1.319*t
            stem.append(stamp(x,y))
        vines.append(stem)
        for j in range(1,8):
            u=.084+j*.097
            A=Vector(stem[round(u*63)])
            for k in [-1,1]:
                curve=[];leafline=[]
                for i in range(46):
                    t=i/45
                    z=1-t
                    a=t*tau*1.043
                    r=.043+.041*z
                    x=.024*t+.026*sin(pi*t)+.102*z-r*cos(a)
                    y=.053*t+r*sin(a)+.077*t*t
                    f=A+Vector((side*(x*k-.035*u),sign*(y+.061*t+.023),0))
                    curve.append(tuple(f))
                    if 9<=i<=22:
                        f.x+=side*k*.017*sin(pi*(i-9)/13)
                        leafline.append(tuple(f))
                curve[0]=tuple(A)
                vines.append(curve)
                leaves.append(leafline)
                stops.append(curve[-1])
tube('Stamped vine stems',vines,.005,brass)
tube('Stamped leaf edges',leaves,.0044,gilt)
bead('Pricked leaf terminals',gilt,stops,.009,.007,7,4)
for radius in (1.215,1.232,1.29):
    tube('Blind circles',[[point(i*tau/218,radius,-.015) for i in range(218)]],.011,ox,True)
tube('Fine rule',[[point(i*tau/238,1.267,-.009) for i in range(238)]],.006,gilt,True)

# A woven marker lies along the lower edge of the register.
def ribbon(u,v):
    x=-7+12*u
    y=-1.73+.047*x+.106*sin(x*1.6)+.51*(v-.5)
    z=.017+.004*sin(x*2.6)+.043*math.exp(-((x+1.45+.32*v)/.21)**2)
    z+=.006*sin(11*v-.5*x)+.042*(v-.51)**2+.029*math.exp(-((x+2.11)/.23)**2)
    return (x,y,z)

vs=[];fs=[]
for j in range(23):
    for i in range(208):
        vs.append(ribbon(i/207,j/22))
        if j and i:
            k=len(vs)-1
            fs.append((k-209,k-208,k,k-1))
mesh('Garnet marker',vs,fs,silk,soft=True)
tube('Rolled selvage',[[ribbon(i/207,v) for i in range(208)] for v in (0,.998)],.0068,ox)
tube('Couched silk',[[ribbon(i/207,v) for i in range(208)] for v in (.057,.099,.911,.953)],.0028,gilt)
C=section('02 • The bronze seal')
# Independent turned mouldings, a recessed field and the remaining plaques.
for name,m,ri,ro,h,b in [
    ('Mortise',recess,.002,1.183,.026,.011),
    ('Outer rolled lip',brass,1.067,1.156,.048,.014),
    ('Bound edge',light,1.107,1.12,.054,.005),
    ('Base casting',brass,.007,1.052,.083,.017),
    ('Inner bed',recess,.0005,1.019,.103,.009),
    ('Hammered field',ink,.004,.684,.11,.012),
    ('Fine outer lip',light,.968,1.006,.125,.007),
    ('Aged rim',brass,.913,.949,.14,.008),
    ('Inner lip',gilt,.638,.684,.127,.009),
    ('Enamel rim',recess,.602,.629,.123,.011),
    ('Silver line',ivory,.572,.584,.116,.004)
]:
    ring(name,m,ri,ro,-.022,h,bevel=b)
# Two strands wind around the boss. Fine knurling catches the window light.
threads=[]
for off in (0,pi):
    threads.append([point(tau*i/1280,1.047+.012*cos(i*tau*.0625+off),.089+.012*sin(i*tau*.0625+off)) for i in range(1280)])
tube('Twisted wire',threads,.0124,gilt,True,2)
bead('Milled ring',brass,[point(i*tau/187,1.081,.063) for i in range(187)],.0137,.015,9,5)
bead('Pearled rim',light,[point(i*tau/141,.606,.121) for i in range(141)],.0083,.0088,9,5)
for k in range(9):
    a=k*tau/9
    b=a+pi/9
    tube('Divider',[[point(b,r,z) for r,z in [(.65,.117),(.69,.132),(.919,.141),(.963,.119)]]],.012,brass)
    if k==0:
        ring('IX • empty recess',recess,.693,.904,.099,.11,-.282,.282,.003)
        for r in (.748,.844):
            bead('Recess pin',ink,[point(0,r,.106)],.026,.01,14,7)
        continue
    label=['','I','II','III','IV','V','VI','VII','VIII'][k]
    ring(label+' • shoe',brass,.692,.903,.103,.139,a-.285,a+.285,.01)
    ring(label+' • gilt plate',gilt,.707,.887,.137,.16,a-.265,a+.265,.008)
    ring(label+' • incised field',recess,.732,.864,.159,.165,a-.226,a+.226,.0025)
    # Leaf blades meeting at a raised cabochon.
    petals=[]
    for sign in (-1,1):
        for flip in (-1,1):
            path=[]
            for i in range(31):
                t=i/30
                path.append(point(a+sign*(.023+.194*t),.797+flip*(.012+.033*sin(pi*t))*(1-.44*t),.167+.005*sin(pi*t)))
            petals.append(path)
        tube('Spindle',[[point(a+sign*v,.797,.166) for v in (.088,.119,.158,.21)]],.0057,gilt)
    tube('Gold leaves',petals,.0072,light)
    bead('Collet',brass,[point(a,.795,.164)],.061,.023,22,6)
    bead('Stone',garnet,[point(a,.795,.181)],.043,.028,14,6)
    bead('Gold stops',ivory,[point(a+t,.796,.175) for t in (-.181,.181)],.012,.01,12,5)
# The upper index points into the absent sector.
def leaf(name,m,pos,h):
    vs=[(x,y,.119) for x,y in pos]+[(x,y,.132) for x,y in pos]
    n=len(pos)
    vs.append((sum(x for x,y in pos)/n,sum(y for x,y in pos)/n,h))
    fs=[(i,(i+1)%n,n+(i+1)%n,n+i) for i in range(n)]
    fs.extend((n+i,n+(i+1)%n,2*n) for i in range(n))
    mesh(name,vs,fs,m,.002)

leaf('Lost index',light,[(0,.68),(.026,.734),(0,.906),(-.026,.734)],.157)
C=section('03 • A dragon and a bell')
def cubic(p,a,b,q,n=29):
    return [tuple((1-u)**3*p[j]+3*u*(1-u)**2*a[j]+3*u*u*(1-u)*b[j]+u**3*q[j] for j in range(2))
            for u in (i/n for i in range(n+1))]
# A chased relief based on the device engraved on rings and saddle fittings.
for s in (-1,1):
    shoulder=cubic((0,.536),(.043,.014),(.196,-.021),(.45,.232))
    wing=cubic((.45,.232),(.39,-.078),(.169,-.24),(.085,-.24))
    pointline=shoulder+wing[1:]+[(0,-.538)]
    # Construct the facets around the tapering sweep of the wing.
    vs=[];fs=[]
    for i,(a,b) in enumerate(zip(shoulder,reversed(wing))):
        w=(1-i/(len(wing)-1))**.56
        A=Vector((s*a[0],a[1],.124));B=Vector((s*b[0],b[1],.122))
        M=A.lerp(B,.68);M.z+=.041*w
        vs.extend([tuple(A),tuple(M),tuple(B)])
        if i:
            k=i*3
            fs.extend([(k-3,k-2,k+1,k),(k-2,k-1,k+2,k+1)])
    if s<0:fs=[tuple(reversed(f)) for f in fs]
    mesh('Wing chisel',vs,fs,brass,soft=True)
    tube('Orrel device',[[(s*x,y,.132) for x,y in pointline]],.0145,ivory,steps=3)
    under=cubic((.37,.101),(.21,-.066),(.108,-.142),(0,-.127))
    tube('Inlaid pinion',[[(s*x,y,.151) for x,y in under]],.008,gilt,steps=2)
    for j in range(5):
        t=.07+j*.131
        a=shoulder[3+j*4]
        b=wing[-6-j*4]
        path=cubic(a,(a[0]+.063,a[1]-.094),(b[0]-.05,b[1]+.064),b,16)
        tube('Feather', [[(s*x,y,.132+.022*(1-t)*sin(pi*i/16)) for i,(x,y) in enumerate(path)]],.0047,gilt)
leaf('Clapper',gilt,[(0,-.514),(.065,-.087),(0,.31),(-.065,-.087)],.202)
bead('Bloodstone',garnet,[(0,-.079,.191)],.042,.031,15,8)
for i in range(3):
    line=cubic((-.225-i*.025,-.26-i*.018),(-.105,-.394-i*.035),(.105,-.394-i*.035),(.225+i*.025,-.26-i*.018))
    tube('Resonance',[[(x,y,.116) for x,y in line]],.0054-i*.0008,gilt)
bead('Crown and foot',light,[(0,.524,.133),(0,-.524,.133)],.021,.015)

C=section('04 • A winter window')
def key(name,pos,aim,width,span,power,tint):
    lamp=bpy.data.lights.new(name,'AREA')
    lamp.energy=power;lamp.shape='RECTANGLE'
    lamp.size=width;lamp.size_y=span;lamp.color=tint
    o=obj(name,lamp);o.location=pos
    o.rotation_euler=(Vector(aim)-o.location).to_track_quat('-Z','Y').to_euler()
    return o

key('Mullion I',(2.7,3.8,4.3),(.3,0,0),.64,2.8,216,(1,.768,.526))
key('Mullion II',(3.8,4.4,4.3),(.3,0,0),.73,3.4,159,(1,.853,.628))
key('Pale skylight',(-2.1,3.7,2.2),(.1,.3,0),1.6,1.3,191,(.453,.629,1))
key('Low candle',(-.7,-2.8,.62),(0,0,.03),.28,.59,46,(1,.501,.21))
key('Bounce',(.8,-.4,5.7),(0,0,.1),3.1,2.1,21,(.726,.831,1))

camera=bpy.data.cameras.new('64 mm')
eye=obj('Register • frontispiece',camera)
eye.location=(-3.53,-5.73,7.14)
target=Vector((-1.073,.436,.031))
eye.rotation_euler=(target-eye.location).to_track_quat('-Z','Y').to_euler()
camera.lens=64
camera.dof.use_dof=True
focus=obj('Focus • gold leaf',None)
focus.location=(.043,-.16,.139)
camera.dof.focus_object=focus
camera.dof.aperture_fstop=.285
camera.dof.aperture_blades=9
S.camera=eye
for scr in bpy.data.screens:
    for area in scr.areas:
        if area.type=='VIEW_3D':
            area.spaces.active.region_3d.view_perspective='CAMERA'
            area.spaces.active.overlay.show_overlays=False
S.render.filepath=str(ROOT/'public'/'assets'/'environments'/'binding.webp' if FINISH else CACHE/'proof.jpg')
if FINISH:
    bpy.ops.wm.save_as_mainfile(filepath=str(ROOT/'blender'/'scenes'/'Orrel Binding.blend'),compress=True)
bpy.ops.render.render(write_still=True)
print('Finished binding',S.render.filepath,len(S.objects),'objects')

