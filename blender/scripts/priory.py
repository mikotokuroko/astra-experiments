"""Build the editable game architecture, in metres, from the exact JS constructors.
Run node tools/priory-export.mjs first, then run this in a fresh background Blender.
"""
from pathlib import Path
import json
import math
import re

import bpy
from mathutils import Matrix, Vector
import numpy as np

if not bpy.app.background:
    raise RuntimeError('This script is for a fresh background instance of Blender.')

PROJECT=Path(__file__).resolve().parents[2]
CACHE=PROJECT/'.cache'/'priory'
OUTPUT=PROJECT/'blender'/'scenes'/'Priory.blend'
SOURCE=OUTPUT.with_name('Assets.blend')
data=json.loads((CACHE/'studio.json').read_text('utf8'))
binary=(CACHE/'studio.bin').read_bytes()
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version=0
scene=bpy.context.scene
scene.name='The Ninth Bell | The drowned precinct'
scene.render.engine='CYCLES'
scene.cycles.samples=32
scene.cycles.use_denoising=True
scene.render.resolution_x=1920
scene.render.resolution_y=1080
scene.render.resolution_percentage=100
scene.render.fps=24
scene.frame_start=1
scene.frame_end=721
scene.unit_settings.system='METRIC'
scene.unit_settings.scale_length=1
scene.world=bpy.data.worlds.new('Orrel | The valley sky')
scene.world.use_nodes=True
world=scene.world.node_tree
environment=world.nodes.new('ShaderNodeTexEnvironment')
environment.image=bpy.data.images.load(str(PROJECT/'public'/'assets'/'environments'/'rookglass.hdr'))
environment.location=(-540,160)
world.links.new(environment.outputs['Color'],world.nodes.get('Background').inputs['Color'])
world.nodes.get('Background').inputs['Strength'].default_value=.47

# Three's X, Y, Z correspond to Blender X, Z, -Y. The exporter has already
# reoriented vertex positions. Here only local bases and transforms remain.
C=Matrix(((1,0,0,0),(0,0,-1,0),(0,1,0,0),(0,0,0,1)))
CINV=C.inverted()
def xyz(p):
    x,y,z=p
    return Vector((x,-z,y))

def basis(raw):
    m=Matrix(np.array(raw).reshape((4,4)).transpose().tolist())
    return C@m@CINV

def collection(name):
    coll=bpy.data.collections.new(name)
    scene.collection.children.link(coll)
    return coll

collections=[
    collection('01 | The Widow’s Span'),
    collection('02 | Drowned Priory'),
    collection('03 | The Sepulchre'),
    collection('04 | The archivist’s hands'),
    collection('05 | Practical lights'),
    collection('06 | Camera positions'),
    collection('07 | Reference • Terrain and water')
]

def link(obj,layer,parent=None):
    collections[layer].objects.link(obj)
    if parent:
        obj.parent=parent
    return obj

def block(fields,kind='float32'):
    offset,n=fields
    return np.frombuffer(binary,dtype=kind,offset=offset,count=n)

def mesh(name,record):
    v=block(record['verts'])
    loops=block(record['indices'],'int32')
    counts=block(record['counts'],'int32')
    uv=block(record['uv'])
    rgba=block(record['rgba'])
    starts=np.zeros(len(counts),dtype=np.int32)
    starts[1:]=np.cumsum(counts[:-1],dtype=np.int32)
    obj=bpy.data.meshes.new(name)
    obj.vertices.add(len(v)//3)
    obj.vertices.foreach_set('co',v)
    obj.loops.add(len(loops))
    obj.loops.foreach_set('vertex_index',loops)
    obj.polygons.add(len(counts))
    obj.polygons.foreach_set('loop_start',starts)
    if uv.size:
        layer=obj.uv_layers.new(name='Orrel | Woven surface')
        layer.data.foreach_set('uv',uv)
    if rgba.size:
        layer=obj.color_attributes.new(name='Weathering',type='FLOAT_COLOR',domain='CORNER')
        layer.data.foreach_set('color',rgba)
    if record['smooth']:
        obj.polygons.foreach_set('use_smooth',np.ones(len(counts),dtype=np.bool_))
    obj.update(calc_edges=True)
    obj.validate(verbose=False,clean_customdata=False)
    return obj

def surface(spec,has_tint):
    mat=bpy.data.materials.new('Orrel | '+spec['label'])
    mat.use_nodes=True
    tree=mat.node_tree
    create=tree.nodes.new
    wire=tree.links.new
    bsdf=tree.nodes.get('Principled BSDF')
    bsdf.location=(325,65)
    tree.nodes.get('Material Output').location=(683,65)
    rgb=tuple(spec['rgb'])+(1.,)
    bsdf.inputs['Base Color'].default_value=rgb
    bsdf.inputs['Metallic'].default_value=spec['metal']
    bsdf.inputs['Roughness'].default_value=spec['rough']
    bsdf.inputs['Alpha'].default_value=spec['alpha']
    mat.diffuse_color=rgb
    def image_node(path,label,px,py,linear=False):
        node=create('ShaderNodeTexImage')
        node.location=(px,py)
        node.label=label
        node.image=bpy.data.images.load(str(PROJECT/'public'/path.lstrip('/')),check_existing=True)
        node.image.colorspace_settings.name='Non-Color' if linear else 'sRGB'
        return node
    tex=spec.get('colorMap')
    current=None
    if tex:
        color=image_node(tex,'Photographic albedo',-1210,517)
        current=color.outputs['Color']
        if spec['cutout']:
            compare=create('ShaderNodeMath')
            compare.operation='GREATER_THAN'
            compare.inputs[1].default_value=.38
            compare.location=(-304,645)
            wire(color.outputs['Alpha'],compare.inputs[0])
            wire(compare.outputs[0],bsdf.inputs['Alpha'])
    if has_tint:
        tint=create('ShaderNodeVertexColor')
        tint.layer_name='Weathering'
        tint.location=(-1210,139)
        if current:
            multiplied=create('ShaderNodeMixRGB')
            multiplied.blend_type='MULTIPLY'
            multiplied.inputs[0].default_value=1
            multiplied.location=(-849,369)
            wire(current,multiplied.inputs[1])
            wire(tint.outputs['Color'],multiplied.inputs[2])
            current=multiplied.outputs[0]
        else:
            current=tint.outputs['Color']
    if current:
        adjust=create('ShaderNodeMixRGB')
        adjust.location=(-213,351)
        adjust.blend_type='MULTIPLY'
        adjust.inputs[0].default_value=1
        adjust.inputs[2].default_value=rgb
        wire(current,adjust.inputs[1])
        current=adjust.outputs[0]
        wire(current,bsdf.inputs['Base Color'])
    if spec.get('normalMap'):
        t=image_node(spec['normalMap'],'Surface relief',-1210,-196,True)
        normal=create('ShaderNodeNormalMap')
        normal.location=(-555,-131)
        normal.inputs['Strength'].default_value=spec.get('normalScale',1)
        wire(t.outputs['Color'],normal.inputs['Color'])
        wire(normal.outputs['Normal'],bsdf.inputs['Normal'])
    if spec.get('orm'):
        packed=image_node(spec['orm'],'Occlusion | Roughness | Metal',-1210,-556,True)
        split=create('ShaderNodeSeparateColor')
        split.location=(-803,-556)
        wire(packed.outputs['Color'],split.inputs[0])
        for channel,socket,value,y in [('Green','Roughness','rough',-483),('Blue','Metallic','metal',-708)]:
            if not spec[value]:
                continue
            mult=create('ShaderNodeMath')
            mult.operation='MULTIPLY'
            mult.inputs[1].default_value=spec[value]
            mult.location=(-321,y)
            wire(split.outputs[channel],mult.inputs[0])
            wire(mult.outputs[0],bsdf.inputs[socket])
    if spec['glow']:
        bsdf.inputs['Emission Color'].default_value=rgb
        if current:
            wire(current,bsdf.inputs['Emission Color'])
        bsdf.inputs['Emission Strength'].default_value=6.8 if spec['label']=='Wick' else 2.15
    elif spec.get('emission'):
        bsdf.inputs['Emission Color'].default_value=tuple(spec['emission'])+(1.,)
        bsdf.inputs['Emission Strength'].default_value=spec['emissionPower']
    return mat

def point(name,position,rgb,energy,soft,parent=None):
    light=bpy.data.lights.new(name,'POINT')
    light.energy=energy
    light.color=rgb
    light.shadow_soft_size=soft
    obj=link(bpy.data.objects.new(name,light),4,parent)
    obj.location=position
    obj.show_in_front=False
    return obj

def restore(obj,frame):
    for n,hidden in [(frame-1,True),(frame,False)]:
        obj.hide_render=hidden
        obj.keyframe_insert('hide_render',frame=n)
        obj.hide_viewport=hidden
        obj.keyframe_insert('hide_viewport',frame=n)

def light_key(mat,index):
    node=mat.node_tree.nodes.get('Principled BSDF')
    emissive=node.inputs['Emission Strength']
    start=269+int((.15+.103*index)*264)
    for n,val in [(start-1,.022),(start+26,.61),(start+77,.14)]:
        emissive.default_value=val
        emissive.keyframe_insert('default_value',frame=n)

nodes={}
meshes={}
materials={}
keyed=[]
missing_marks=('The western ninth /','The final division /','A ninth return /','Restored bell seal /','The restored aisle /')
for desc in data['nodes']:
    obj_name=desc['name']
    if obj_name=='Group':
        obj_name='Gate | folding wing'
    parent=nodes.get(desc.get('parent'))
    if 'light' in desc:
        a=desc['light']
        obj=point('Ambient practical',(0,0,0),a['rgb'],a['energy']*11.95,.26,parent)
    elif 'mesh' in desc:
        uid=desc['mesh']
        if uid not in meshes:
            geo=meshes[uid]=mesh(obj_name,data['meshes'][uid])
            mid=desc['material']
            key=(mid,bool(geo.color_attributes))
            if key not in materials:
                materials[key]=surface(data['materials'][mid],key[1])
            geo.materials.append(materials[key])
        obj=link(bpy.data.objects.new(obj_name,meshes[uid]),desc['layer'],parent)
        if obj_name.startswith(missing_marks):
            restore(obj,409 if obj_name.startswith('A ninth return /') else 423)
        if obj_name.startswith('The tongue /'):
            restore(obj,330)
        line=re.match(r'Register / (\d) / nacre',obj_name)
        if line: light_key(obj.active_material,int(line.group(1))+1)
        elif obj_name=='Bloodroot / nacre': light_key(obj.active_material,0)
    else:
        obj=link(bpy.data.objects.new(obj_name,None),desc['layer'],parent)
        obj.empty_display_size=.235
        obj.empty_display_type='PLAIN_AXES'
    nodes[desc['id']]=obj
    obj.matrix_basis=basis(desc['matrix'])
    if 'keys' in desc:
        keyed.append(obj.name)
        for n,values in desc['keys']:
            obj.matrix_basis=basis(values)
            for attr in ['location','rotation_euler','scale']:
                obj.keyframe_insert(attr,frame=max(1,n))

# The exact two scan meshes are appended from the local source collection
# rather than downloaded again or embedded once for every plant.
with bpy.data.libraries.load(str(SOURCE),link=False) as (library,selected):
    selected.objects=['Statue','Fern']
depot={obj.name:obj for obj in selected.objects}
for source in data['scans']:
    original=depot[source['name'].capitalize()]
    for i,(x,y,z,size,yaw) in enumerate(source['instances']):
        obj=original if i==0 else original.copy()
        link(obj,1,nodes[source['parent']])
        obj.name=source['name'].title()+' | '+str(i+1).zfill(2)
        obj.matrix_basis=Matrix.Translation(xyz((x,y,z)))@Matrix.Rotation(yaw,4,'Z')@Matrix.Scale(size,4)

etch=bpy.data.materials.new('Orrel | Brass lettering')
etch.use_nodes=True
gold=etch.node_tree.nodes.get('Principled BSDF')
gold.inputs['Base Color'].default_value=(.764,.477,.19,1)
gold.inputs['Metallic'].default_value=.55
gold.inputs['Roughness'].default_value=.42
gold.inputs['Emission Color'].default_value=(.564,.379,.129,1)
gold.inputs['Emission Strength'].default_value=.35

def inscription(parent,words,coords,size,width):
    curve=bpy.data.curves.new(words,'FONT')
    curve.body=words
    curve.align_x='CENTER'
    curve.align_y='CENTER'
    curve.size=size
    curve.extrude=.0023
    curve.bevel_depth=.00078
    curve.bevel_resolution=1
    curve.materials.append(etch)
    obj=link(bpy.data.objects.new(words,curve),3,parent)
    obj.location=xyz(coords)
    obj.rotation_euler.x=math.pi/2
    obj.scale.x=min(1,width/max(.01,size*.65*len(words)))
    return obj

for desc in data['nodes']:
    parent=nodes[desc['id']]
    for v in desc.get('text',[]):
        x,y,z=v['x'],v['y'],v['z']
        h,w=v['h'],v['w']
        obj=inscription(parent,v['name'],(x,y+(.29*h if 'lines' in v else 0),z),h*v['scale'],w*.94)
        if v['name']=='VESPER ORREL':restore(obj,303)
        for i,line in enumerate(v.get('lines',[])):
            inscription(parent,line,(x,y-(.024+i*.247)*h,z),.147*h,w*.952)
    if desc.get('bellWords'):
        for j in range(3):
            phrase='LET HIM CHOOSE'
            for k,ch in enumerate(phrase):
                if ch==' ':continue
                angle=math.tau*j/3+1.64*((k+.5)/len(phrase)-.5)
                obj=inscription(parent,ch,(1.819*math.sin(angle),-4.819,-1.819*math.cos(angle)),.172,.178)
                obj.rotation_euler=(Matrix.Rotation(-angle,4,'Z')@Matrix.Rotation(2.471,4,'X')).to_euler()

crypt=next(nodes[n['id']] for n in data['nodes'] if n['name']=='The Sepulchre')
for i,light in enumerate(data['lights']):
    x,y,z,r,strength,*ch=light
    channel=ch[0] if ch else 0
    color=[(1,.453,.181),(.48,.662,.96),(1,.771,.39)][channel]
    power=strength*r*r*[2.66,1.12,1.51][channel]
    obj=point('Spill / '+['Candle','Vault','Return'][channel]+' '+str(i),xyz((x,y,z)),color,power,min(r*.168,.77),crypt)
    if channel==2:
        for n,f in [(320,0),(426,1.3),(539,.42)]:
            obj.data.energy=power*f
            obj.data.keyframe_insert('energy',frame=n)

sun_data=bpy.data.lights.new('Cold evening','SUN')
sun_data.energy=3.3
sun_data.color=(1,.837,.671)
sun_data.angle=math.radians(2.8)
sun=link(bpy.data.objects.new('Cold evening',sun_data),4)
sun.location=(0,670,270)
sun.rotation_euler=(-xyz((-.55,.48,-.68))).to_track_quat('-Z','Y').to_euler()

def landscape(sample):
    # The optional survey uses the same shoreline and pier elevations as the
    # game. Leave a hole in both height field and water for the winding cage.
    x=np.array(sample['x'],dtype=np.float32)
    y=np.array(sample['y'],dtype=np.float32)
    h=block(sample['heights']).reshape((len(y),len(x)))
    X,Y=np.meshgrid(x,y)
    def field(name,xs,ys,heights):
        U,V=np.meshgrid(xs,ys)
        v=np.column_stack((U.ravel(),V.ravel(),heights.ravel()))
        indices=np.arange(len(v)).reshape(U.shape)
        q=np.stack([indices[:-1,:-1],indices[:-1,1:],indices[1:,1:],indices[1:,:-1]],axis=-1).reshape((-1,4))
        centre=(v[q[:,0]]+v[q[:,2]])*.5
        q=q[(np.abs(centre[:,0])>4.6)|(np.abs(centre[:,1]-761)>4.6)]
        geo=bpy.data.meshes.new(name)
        geo.from_pydata(v.tolist(),[],q.tolist())
        geo.polygons.foreach_set('use_smooth',np.ones(len(q),dtype=np.bool_))
        geo.update(calc_edges=True)
        obj=link(bpy.data.objects.new(name,geo),6)
        return geo,v,q
    land,v,q=field('Reference • Relief',x,y,h)
    dy,dx=np.gradient(h,y,x)
    slope=np.clip(np.hypot(dx,dy)*1.3,0,1)
    altitude=np.clip((h-582)/311,0,1)
    variation=.845+.103*np.sin(X*.027+Y*.059)+.081*np.cos(Y*.143-X*.109)
    rgb=np.stack((.434+slope*.401,.568+slope*.254,.402+slope*.326),axis=-1)
    rgb=rgb*variation[:,:,None]+altitude[:,:,None]*.619
    tone=land.color_attributes.new(name='Weathering',type='FLOAT_COLOR',domain='POINT')
    rgba=np.column_stack((rgb.reshape(-1,3),np.ones(len(v),dtype=np.float32)))
    tone.data.foreach_set('color',rgba.astype(np.float32).ravel())
    uv=land.uv_layers.new(name='Projected stone')
    uv.data.foreach_set('uv',(v[q.ravel(),:2]/22.7).astype(np.float32).ravel())
    land.materials.append(surface(data['materials'][sample['material']],True))
    water,_,_=field('Reference • Waterline',[-3072,-4,4,3072],[-3072,757,765,3072],np.zeros((4,4)))
    mat=bpy.data.materials.new('Orrel | Mountain tarn')
    mat.use_nodes=True
    nodes=mat.node_tree.nodes
    wire=mat.node_tree.links.new
    bsdf=nodes.get('Principled BSDF')
    mat.diffuse_color=(.043,.092,.112,1)
    bsdf.inputs['Base Color'].default_value=mat.diffuse_color
    bsdf.inputs['Metallic'].default_value=.184
    bsdf.inputs['Roughness'].default_value=.173
    bsdf.inputs['IOR'].default_value=1.333
    coords=nodes.new('ShaderNodeTexCoord')
    coords.location=(-947,-181)
    noise=nodes.new('ShaderNodeTexNoise')
    noise.location=(-719,-139)
    noise.inputs['Scale'].default_value=.641
    noise.inputs['Detail'].default_value=4.
    bump=nodes.new('ShaderNodeBump')
    bump.location=(-419,-127)
    bump.inputs['Strength'].default_value=.48
    bump.inputs['Distance'].default_value=.067
    wire(coords.outputs['Object'],noise.inputs['Vector'])
    wire(noise.outputs['Fac'],bump.inputs['Height'])
    wire(bump.outputs['Normal'],bsdf.inputs['Normal'])
    water.materials.append(mat)

landscape(data['survey'])

def camera(name,point,target,angle):
    data=bpy.data.cameras.new(name)
    data.sensor_fit='VERTICAL'
    data.angle=math.radians(angle)
    data.clip_start=.042
    data.clip_end=5000
    obj=link(bpy.data.objects.new(name,data),5)
    obj.location=xyz(point)
    obj.rotation_euler=(xyz(target)-obj.location).to_track_quat('-Z','Y').to_euler()
    return obj

cameras=[
    camera('00 • The island',(54,64,-646),(0,23,-747),47),
    camera('01 • Beneath the crossing',(-5,35,176),(5,80,-1),58),
    camera('02 • Lantern court',(-9,11.5,-728),(0,16,-752),58),
    camera('03 • The lower register',(.4,-52.8,-766.7),(0,-52.63,-788),56),
    camera('04 • Bronze and water',(-5.7,-52.9,-800),(0,-49.34,-808),59),
    camera('06 • The water stair',(30.055,2.37,-739.46),(28.933,1.75,-746.583),47),
    camera('05 • The ninth line',(0,-49.444,-810.28),(0,-49.401,-814.92),106.43),
]
point('Ferryman’s votive lamps',xyz((29.05,2.64,-745.34)),(1.,.421,.081),68.3,.44)
scene.camera=cameras[0]
for n,label in [(1,'The lake'),(25,'Descent'),(154,'Arrival'),(181,'The gate lifts'),(269,'Inscription'),
                (328,'A voice returns'),(422,'Nine'),(533,'The bond breaks'),(569,'Ascent'),(697,'Homeward')]:
    scene.timeline_markers.new(label,frame=n)
notes=bpy.data.texts.new('READ ME • The Drowned Priory')
notes.write("""THE NINTH BELL

Three.js procedural source, transferred into editable mesh data. One Blender unit equals one metre.
The bridge is at Y = 0. The priory is at Y = 740, the underground nave at Y = 761.
Use the camera collection for close inspection. Select a camera and set it active with Ctrl + Numpad 0.
The winding cage, folding grilles, register gate, bell, clapper and names follow the timeline markers.
The registered names remain editable text. The original material tint is on the Weathering corner attribute.
Photographic materials reference the project's local textures. The crypt's WebGL irradiance field is
represented by point lights here. The browser remains the reference for atmosphere, water, foliage motion,
flames and game-state lighting. Collection 07 holds a reduced terrain survey and a lake for context.
Disable this collection to expose the foundations. The actors and signet have separate source scenes.

Rebuild from the game folder with node tools/priory-export.mjs and blender/scripts/priory.py in background mode.
See documentation/priory.md and ASSETS.md for credits and editing notes.
""")
scene.frame_set(1)
bpy.context.view_layer.update()
for area in bpy.context.screen.areas if bpy.context.screen else []:
    if area.type=='VIEW_3D':
        space=area.spaces.active
        space.clip_end=2500
        space.clip_start=.03
        space.region_3d.view_perspective='CAMERA'
        space.shading.color_type='MATERIAL'
        space.overlay.show_extras=False
        space.overlay.show_relationship_lines=False
        space.overlay.show_floor=False
        space.overlay.show_cursor=False

for image in bpy.data.images:
    if image.source=='FILE' and image.filepath and not image.packed_file:
        file=Path(bpy.path.abspath(image.filepath)).resolve()
        if not file.exists():raise FileNotFoundError(str(file))
        image.filepath=bpy.path.relpath(str(file),start=str(OUTPUT.parent))

OUTPUT.parent.mkdir(parents=True,exist_ok=True)
bpy.ops.wm.save_as_mainfile(filepath=str(OUTPUT),compress=True,relative_remap=False)
print('Saved',OUTPUT,len(bpy.data.objects),'objects',len(meshes),'generated meshes',len(keyed),'moving pivots')
