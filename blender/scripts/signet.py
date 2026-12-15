"""The Orrel dial. Run in an isolated Blender process with --factory-startup.
Design plane is x right, z up, y towards the wall. Pivots coincide at the
centre of the dial. The glTF exporter converts the face normal to positive Z.
"""
from pathlib import Path
import bpy
import bmesh
import math
from math import sin, cos, pi, tau
from mathutils import Vector
from collections import defaultdict

ROOT = Path(__file__).resolve().parents[2]
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.name = "The Sepulchre | Vesper's lock"
scene.unit_settings.system = 'METRIC'
scene.render.resolution_x = scene.render.resolution_y = 1080
scene.render.resolution_percentage = 100
bpy.context.preferences.filepaths.save_version = 0
parts = bpy.data.collections.new('Orrel • astronomical register')
scene.collection.children.link(parts)
metal = {}

def alloy(name, color, metallic, roughness):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    m.diffuse_color = (*color, 1.)
    s = m.node_tree.nodes.get('Principled BSDF')
    s.inputs['Base Color'].default_value = (*color,1.)
    s.inputs['Metallic'].default_value = metallic
    s.inputs['Roughness'].default_value = roughness
    metal[name] = m

alloy('Bronze',(.295,.151,.051),.74,.47)
alloy('Ormolu',(.72,.399,.109),.74,.32)
alloy('Graphite',(.051,.049,.049),.83,.57)
alloy('Malachite',(.033,.085,.078),.43,.36)
alloy('Aureole',(.792,.51,.19),.61,.31)
alloy('Mother_of_pearl',(.854,.649,.323),.2,.32)
alloy('Garnet',(.231,.007,.016),.39,.24)

def obj(name, data=None, parent=None):
    o=bpy.data.objects.new(name,data)
    parts.objects.link(o)
    if parent:
        o.parent = parent
    return o

def point(angle,radius,depth):
    return (sin(angle)*radius,-depth,cos(angle)*radius)

class Engraver:
    def __init__(self,name,description):
        self.root = obj(name)
        self.root['detail'] = description
        self.layers = defaultdict(lambda: [[],[]])

    def facet(self,mat,vertices,faces):
        p,q=self.layers[mat]
        offset=len(p)
        p.extend(vertices)
        q.extend([[j+offset for j in f] for f in faces])

    def sector(self,mat,r0,r1,z0,z1,a=0,b=tau,segments=None,bevel=.004):
        steps=segments or max(4,int((b-a)*max(.33,r1)*25))
        edge=min(bevel,(r1-r0)*.26,(z1-z0)*.32)
        profile=[(r0,z0),(r1,z0),(r1,z1-edge),(r1-edge,z1),(r0+edge,z1),(r0,z1-edge)]
        vs,fs=[],[]
        closed=abs(b-a-tau)<.00001
        for j in range(steps+(0 if closed else 1)):
            u=a+(b-a)*j/steps
            vs.extend(point(u,*p) for p in profile)
        n=len(profile)
        for j in range(steps):
            for k in range(n):
                m=(k+1)%n
                fs.append([j*n+k,((j+1)*n+k)%len(vs),((j+1)*n+m)%len(vs),j*n+m])
        if not closed:
            fs.extend([list(range(n)),list(reversed(range(len(vs)-n,len(vs))))])
        self.facet(mat,vs,fs)

    def jewel(self,mat,u,r,z,w,h,tip=.011,sides=4):
        v=[]
        for i in range(sides):
            a=tau*i/sides
            v.append(point(u+cos(a)*w/r,r+sin(a)*h,z))
        v.extend([point(u,r,z+tip),point(u,r,z-.008)])
        self.facet(mat,v,[[j,(j+1)%sides,sides] for j in range(sides)]+[[(j+1)%sides,j,sides+1] for j in range(sides)])

    def wire(self,mat,seq,w=.002,segments=5):
        co=[Vector(point(*p)) for p in seq]
        vs,fs=[],[]
        for i,c in enumerate(co):
            axis=(co[min(i+1,len(co)-1)]-co[max(0,i-1)]).normalized()
            side=axis.cross(Vector((0,-1,0))).normalized()
            up=axis.cross(side).normalized()
            for j in range(segments):
                a=tau*j/segments
                vs.append(tuple(c+w*(side*cos(a)+up*sin(a))))
        for i in range(len(seq)-1):
            for j in range(segments):
                a=i*segments+j;b=i*segments+(j+1)%segments
                fs.append([a,b,b+segments,a+segments])
        fs.extend([list(reversed(range(segments))),list(range(len(vs)-segments,len(vs)))])
        self.facet(mat,vs,fs)

    def finish(self):
        for name,(verts,faces) in self.layers.items():
            data=bpy.data.meshes.new(self.root.name+' • '+name)
            data.from_pydata(verts,[],faces)
            data.update()
            bm=bmesh.new()
            bm.from_mesh(data)
            bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
            bm.to_mesh(data)
            bm.free()
            uv=data.uv_layers.new(name='Engraver')
            for loop in data.loops:
                p=data.vertices[loop.vertex_index].co
                uv.data[loop.index].uv=(p.x*.88+.5,p.z*.88+.5)
            o=obj(self.root.name+'_'+name,data,self.root)
            o.data.materials.append(metal[name])

# The missing ninth division lies under the arrow at the zenith.
housing=Engraver('Escutcheon','Fixed reference, eight stations and the meridian')
housing.sector('Graphite',.004,1.225,.011,.095)
housing.sector('Bronze',1.068,1.248,.045,.144)
housing.sector('Malachite',1.096,1.21,.141,.15)
for r in [1.058,1.086,1.215,1.239]:
    housing.sector('Ormolu',r-.008,r+.008,.118,.162)
for i in range(180):
    u=i*tau/180
    if i%20==0: continue
    r=1.136 if i%5==0 else 1.168
    housing.sector('Ormolu',r,1.202,.149,.157,u-.0021,u+.0021,1,.001)
for i in range(9):
    u=i*tau/9
    housing.jewel('Bronze',u,1.15,.16,.074,.071,.017,8)
    housing.jewel('Garnet' if i else 'Mother_of_pearl',u,1.15,.17,.041,.041,.029,8)
    for side in [-1,1]:
        housing.wire('Ormolu',[(u+side*(.06+.197*j/16),1.136+.02*sin(pi*j/16),.152) for j in range(17)],.0045)
        housing.jewel('Ormolu',u+side*.27,1.136,.154,.02,.016)
for side in [-1,1]:
    housing.wire('Aureole',[(side*.071,1.217,.178),(side*.044,1.111,.213),(0,1.043,.236)],.012)
    housing.wire('Aureole',[(side*.097,1.213,.16),(side*.067,1.105,.177),(0,1.043,.236)],.005)
housing.finish()

for i,(inside,outside) in enumerate([(.848,1.053),(.584,.83),(.315,.569)]):
    ring=Engraver('Dial_'+str(i),'One detent every forty degrees. Clockwise rotation faces the heir.')
    z=.169+i*.022
    centre=(inside+outside)*.5
    half=(outside-inside)*.5
    ring.sector('Bronze',inside,outside,.098,z)
    ring.sector('Graphite',inside+.022,outside-.022,z-.002,z+.005)
    for r in [inside+.011,outside-.011]:
        ring.sector('Ormolu',r-.007,r+.007,z-.014,z+.009)
    for station in range(9):
        a=station*tau/9
        # Each missing panel leaves a dark, arrow-shaped meridian.
        if station==0:
            ring.jewel('Aureole',a,centre,z+.011,.029,half*.69,.015)
            for side in [-1,1]:
                ring.wire('Mother_of_pearl',[(side*.122,centre-half*.43,z+.014),(0,outside-.02,z+.009)],.009)
                ring.wire('Ormolu',[(side*.122,centre-half*.65,z+.014),(0,centre+half*.29,z+.009)],.004)
            continue
        ring.sector('Malachite' if i!=1 else 'Bronze',inside+.028,outside-.028,z+.004,z+.014,a-.323,a+.323,14)
        ring.jewel('Ormolu',a,centre,z+.016,.041*centre,half*.59,.015,4)
        ring.jewel('Garnet',a,centre,z+.029,.021*centre,half*.35,.012,6)
        for side in [-1,1]:
            ring.jewel('Ormolu',a+side*.306,centre,z+.021,.009,.025,.007)
            ring.wire('Ormolu',[(a+side*(.034+.245*j/12),centre+sin(j*pi/12)*half*.51,z+.021) for j in range(13)],.004)
            ring.wire('Ormolu',[(a+side*(.034+.245*j/12),centre-sin(j*pi/12)*half*.51,z+.021) for j in range(13)],.004)
            for leaf in range(3):
                angle=a+side*(.086+.055*leaf)
                ring.jewel('Bronze' if i==0 else 'Ormolu',angle,centre,z+.019,.016*centre,.011+.012*(leaf%2),.009)
    ring.finish()

socket=Engraver('Socket','Socket for the hereditary ring')
socket.sector('Graphite',.004,.305,.103,.185)
socket.sector('Bronze',.249,.30,.17,.238)
socket.sector('Ormolu',.249,.26,.233,.246)
for n in range(27):
    socket.jewel('Ormolu',tau*n/27,.276,.239,.012,.012,.009,7)
socket.finish()

ring=Engraver('Signet','The lost division • Vesper Orrel')
ring.sector('Bronze',.003,.245,.175,.24)
ring.sector('Garnet',.005,.219,.225,.253)
for i in range(1,9):
    t=tau*i/9
    ring.sector('Ormolu',.151,.191,.252,.267,t-.28,t+.28,5)
ring.sector('Aureole',.15,.193,.252,.279,-.28,.28,7)
ring.jewel('Mother_of_pearl',0,.094,.257,.019,.042,.026)
# The Orrel thorn, flanked by two swept wing silhouettes.
for side in [-1,1]:
    ring.wire('Ormolu',[(side*.02,.104,.26),(side*1.3,.044,.263),(side*1.03,.126,.265),(side*1.53,.108,.265),(side*2.42,.051,.26),(side*pi,.121,.267)],.009,7)
    ring.wire('Ormolu',[(side*1.7,.084,.265),(side*2.5,.024,.266),(side*pi,.104,.267)],.004)
ring.finish()
for o in parts.objects:o.select_set(True)
bpy.context.view_layer.objects.active=parts.objects[0]
out=ROOT/'public/assets/models/register.glb'
bpy.ops.export_scene.gltf(filepath=str(out),export_format='GLB',use_selection=True,export_yup=True,export_extras=True,export_materials='EXPORT')
# Authoring-only inspection rig is excluded from the runtime asset.
def place(kind,name,p,target=(0,0,0)):
    o=bpy.data.objects.new(name,kind)
    scene.collection.objects.link(o)
    o.location=p
    o.rotation_euler=(Vector(target)-o.location).to_track_quat('-Z','Y').to_euler()
    return o
cam=place(bpy.data.cameras.new('The keeper'),'Face-on inspection',(0,-4.45,0))
cam.data.lens=55
scene.camera=cam
for n,pos,power,rgb in [('Chapel',(-1.5,-2,2.4),186,(1,.674,.361)),('Winter',(1.8,-1.9,-.52),83,(.551,.73,1))]:
    light=bpy.data.lights.new(n,'AREA')
    light.shape='DISK';light.size=1.4;light.energy=power;light.color=rgb
    place(light,n,pos)
for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type=='VIEW_3D':
            area.spaces.active.region_3d.view_distance=3.7
            area.spaces.active.region_3d.view_perspective='CAMERA'
            area.spaces.active.shading.color_type='MATERIAL'
bpy.ops.wm.save_as_mainfile(filepath=str(ROOT/'blender/scenes/Vespers Register.blend'),compress=True)
print('Saved lock and',out.stat().st_size,'runtime bytes')
