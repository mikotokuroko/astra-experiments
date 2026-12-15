"""Build the editable castle and bell performance in a new background Blender process."""
from pathlib import Path
import json
import math
import bpy
import numpy as np
from mathutils import Matrix, Vector

if not bpy.app.background:
    raise RuntimeError("Use a new background instance with --factory-startup.")

PROJECT=Path(__file__).resolve().parents[2]
CACHE=PROJECT/'.cache'/'rookglass'
HERE=PROJECT/'blender'/'scenes'
OUTPUT=HERE/'Rookglass.blend'
records=json.loads((CACHE/'rookglass.json').read_text())
stream=(CACHE/'rookglass.bin').read_bytes()
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version=0
scene=bpy.context.scene
scene.name='Rookglass | The returning heir'
scene.unit_settings.system='METRIC'
scene.render.engine='CYCLES'
scene.render.resolution_x=1920
scene.render.resolution_y=1080
scene.render.resolution_percentage=100
scene.cycles.samples=24
scene.cycles.use_denoising=True
scene.render.fps=24
scene.frame_start=1
scene.frame_end=337
scene.world=bpy.data.worlds.new('Northern storm')
scene.world.use_nodes=True
world=scene.world.node_tree
sky=world.nodes.new('ShaderNodeTexEnvironment')
sky.image=bpy.data.images.load(str(PROJECT/'public'/'assets'/'environments'/'rookglass.hdr'))
sky.location=(-536,245)
world.links.new(sky.outputs['Color'],world.nodes.get('Background').inputs['Color'])
world.nodes.get('Background').inputs['Strength'].default_value=.4

# Local deck centre is Blender (0,0,0). Convert Three vectors by a proper
# quarter turn about X so all winding and tangent handedness survive.
C=Matrix.Rotation(math.pi/2,4,'X')
def xyz(v):
    return Vector((v[0],-v[2],v[1]))
def local(matrix):
    return C@Matrix(np.array(matrix).reshape(4,4).T.tolist())@C.inverted()
def data(pair,t='float32'):
    return np.frombuffer(stream,dtype=t,count=pair[1],offset=pair[0])
def collection(label):
    g=bpy.data.collections.new(label)
    scene.collection.children.link(g)
    return g
def add(group,obj):
    group.objects.link(obj)
    return obj

groups={name:collection(f'{k+1:02d} | {name}') for k,name in enumerate(records['groups'])}
props=collection('18 | Winter garden and heirlooms')
lights=collection('19 | Oil lamps and candlelight')
shots=collection('20 | The gate and the voices')
base=collection('21 | Survey of the cliff')

def image(tree,path,x,y,linear=False):
    node=tree.nodes.new('ShaderNodeTexImage')
    node.location=(x,y)
    node.image=bpy.data.images.load(str(PROJECT/path),check_existing=True)
    if linear:
        node.image.colorspace_settings.name='Non-Color'
    return node

def material(key,source):
    mat=bpy.data.materials.new('Orrel | '+key)
    mat.use_nodes=True
    tree=mat.node_tree
    create,wire=tree.nodes.new,tree.links.new
    bs=tree.nodes['Principled BSDF']
    out=tree.nodes['Material Output']
    out.location=(766,214)
    bs.location=(425,235)
    rgb=(*source['color'],1)
    mat.diffuse_color=rgb
    bs.inputs['Roughness'].default_value=source['rough']
    bs.inputs['Metallic'].default_value=source['metal']
    bs.inputs['Alpha'].default_value=source['opacity']
    # Editable multiply nodes retain all three sources of surface colour.
    tint=create('ShaderNodeVertexColor')
    tint.layer_name='Masons marks'
    tint.location=(-1190,73)
    color=tint.outputs['Color']
    if source.get('photo'):
        photo=image(tree,source['photo'],-1520,624)
        albedo=photo.outputs['Color']
        if source.get('after'):
            other=image(tree,source['after'],-1520,943)
            swap=create('ShaderNodeMixRGB')
            swap.location=(-1050,675)
            swap.label='The missing division is restored'
            wire(albedo,swap.inputs[1])
            wire(other.outputs['Color'],swap.inputs[2])
            for frame,value in [(255,0.),(256,1.)]:
                swap.inputs[0].default_value=value
                swap.inputs[0].keyframe_insert('default_value',frame=frame)
            albedo=swap.outputs[0]
        if source['cut']>0:
            cut=create('ShaderNodeMath')
            cut.operation='GREATER_THAN'
            cut.location=(-277,718)
            cut.inputs[1].default_value=source['cut']
            wire(photo.outputs['Alpha'],cut.inputs[0])
            wire(cut.outputs[0],bs.inputs['Alpha'])
        stain=create('ShaderNodeMixRGB')
        stain.blend_type='MULTIPLY'
        stain.inputs[0].default_value=1.
        stain.location=(-680,391)
        wire(albedo,stain.inputs[1])
        wire(color,stain.inputs[2])
        color=stain.outputs[0]
    grade=create('ShaderNodeMixRGB')
    grade.location=(-265,363)
    grade.blend_type='MULTIPLY'
    grade.inputs[0].default_value=1.
    grade.inputs[2].default_value=rgb
    wire(color,grade.inputs[1])
    wire(grade.outputs[0],bs.inputs['Base Color'])
    if source.get('normal'):
        t=image(tree,source['normal'],-1070,-215,True)
        bump=create('ShaderNodeNormalMap')
        bump.inputs['Strength'].default_value=source['scale']
        bump.location=(-573,-224)
        wire(t.outputs['Color'],bump.inputs['Color'])
        wire(bump.outputs['Normal'],bs.inputs['Normal'])
    if source.get('orm'):
        packed=image(tree,source['orm'],-1080,-670,True)
        parts=create('ShaderNodeSeparateColor')
        parts.location=(-580,-663)
        wire(packed.outputs['Color'],parts.inputs[0])
        for j,(a,b,k) in enumerate([('Green','Roughness','rough'),('Blue','Metallic','metal')]):
            if not source[k]:
                continue
            mult=create('ShaderNodeMath')
            mult.operation='MULTIPLY'
            mult.inputs[1].default_value=source[k]
            mult.location=(-258,-417-j*206)
            wire(parts.outputs[a],mult.inputs[0])
            wire(mult.outputs[0],bs.inputs[b])
    if source['unlit']:
        wire(grade.outputs[0],bs.inputs['Emission Color'])
        bs.inputs['Emission Strength'].default_value=5.4 if key in ('light','aureole') else 1.34
    elif source.get('emit'):
        bs.inputs['Emission Color'].default_value=(*source['emit'],1)
        bs.inputs['Emission Strength'].default_value=source['strength']
    if key=='glass':
        bs.inputs['Transmission Weight'].default_value=.61
        bs.inputs['IOR'].default_value=1.46
    return mat

surfaces={k:material(k,s) for k,s in records['materials'].items()}

def geometry(record):
    # Restore the original quad topology before welding only coincident positions.
    # Per-corner attributes keep all UV seams and split normals intact.
    v=data(record['vox']).reshape(-1,11)
    pos=np.column_stack((v[:,0],-v[:,2],v[:,1])).astype(np.float32)
    ix=data(record['index'],'int32').reshape(-1,3)
    if 'weave' not in record:
        _,original,inverse=np.unique(np.rint(pos*1e5).astype(np.int32),axis=0,return_index=True,return_inverse=True)
        inverse=inverse.reshape(-1)
        pos=pos[original]
    else:
        inverse=np.arange(len(pos),dtype=np.int32)
    quads=(ix[:-1,0]==ix[1:,0])&(ix[:-1,2]==ix[1:,1])
    lengths=[]
    corner=[]
    j=0
    while j<len(ix):
        face=ix[j].tolist()
        if j<len(quads) and quads[j]:
            j+=1
            face.append(int(ix[j,2]))
        j+=1
        vals=[]
        seen=set()
        for i in face:
            n=inverse[i]
            if n not in seen:
                vals.append(i)
                seen.add(n)
        if len(vals)>=3:
            lengths.append(len(vals))
            corner.extend(vals)
    ids=np.asarray(corner,dtype=np.int32)
    starts=np.asarray([0]+lengths[:-1],dtype=np.int32).cumsum(dtype=np.int32)
    mesh=bpy.data.meshes.new('Orrel | '+record['mat'])
    mesh.vertices.add(len(pos))
    mesh.vertices.foreach_set('co',np.ascontiguousarray(pos).ravel())
    mesh.loops.add(len(ids))
    mesh.loops.foreach_set('vertex_index',inverse[ids].astype(np.int32))
    mesh.polygons.add(len(starts))
    mesh.polygons.foreach_set('loop_start',starts)
    uv=mesh.uv_layers.new(name='Artisan UV')
    uv.data.foreach_set('uv',np.ascontiguousarray(v[ids,6:8]).ravel())
    col=mesh.color_attributes.new(name='Masons marks',type='FLOAT_COLOR',domain='CORNER')
    tint=np.ones((len(ids),4),dtype=np.float32)
    tint[:,:3]=v[ids,8:11]
    col.data.foreach_set('color',tint.ravel())
    mesh.update(calc_edges=True)
    mesh.validate(clean_customdata=False)
    if len(ids)==len(mesh.loops):
        norm=np.column_stack((v[ids,3],-v[ids,5],v[ids,4]))
        mesh.polygons.foreach_set('use_smooth',np.ones(len(starts),dtype=np.bool_))
        mesh.normals_split_custom_set(norm.tolist())
    mesh.materials.append(surfaces[record['mat']])
    return mesh

def flags(obj,rec):
    values=data(rec['vox']).reshape(-1,11)
    weave=data(rec['weave']).reshape(-1,4)
    layer=1.-values[:,7]
    phi=weave[:,0]
    u=values[:,6]
    obj.shape_key_add(name='At rest')
    for j in range(8):
        angle=j*math.tau/8.
        wave=u*11.7+layer*3.13+phi+angle
        ripple=angle*2-layer*8.89+phi+1.48*u
        gust=.93+.126*math.sin(angle)
        wind=layer*layer*gust
        lift=.24*np.sin(wave)*np.sqrt(layer)+wind*(.97+.59*np.sin(ripple)+.22*np.cos(wave))
        x=values[:,0]+weave[:,2]*lift+wind*(.61+.4*np.sin(angle+phi))
        y=values[:,1]+wind*(.16+.093*np.sin(ripple)+.08*np.cos(wave+2.4))
        z=values[:,2]+weave[:,3]*lift
        key=obj.shape_key_add(name='West wind '+str(j+1))
        key.data.foreach_set('co',np.column_stack((x,-z,y)).astype(np.float32).ravel())
        for k in range(44):
            key.value=1. if k%8==j else 0.
            key.keyframe_insert('value',frame=1+k*8)

meshes=[geometry(row) for row in records['surfaces']]
for row in records['objects']:
    i=row['surface']
    record=records['surfaces'][i]
    mat=record['mat']
    obj=add(groups[row['group']],bpy.data.objects.new(row['name'],meshes[i]))
    if row.get('matrix'):
        obj.matrix_basis=local(row['matrix'])
    if row.get('keys'):
        obj.rotation_mode='QUATERNION'
        for n,matrix in row['keys']:
            rot=local(matrix).to_quaternion()
            rot.make_compatible(obj.rotation_quaternion)
            obj.rotation_quaternion=rot
            obj.keyframe_insert('rotation_quaternion',frame=n)
    if mat in ('restored','aureole'):
        for n,hidden in [(255,True),(256,False)]:
            obj.hide_render=hidden
            obj.hide_viewport=hidden
            obj.keyframe_insert('hide_render',frame=n)
            obj.keyframe_insert('hide_viewport',frame=n)
    if 'weave' in record:
        flags(obj,record)

# Reuse the asset workshop's actual source meshes and packed materials.
with bpy.data.libraries.load(str(HERE/'Assets.blend'),link=False) as (library,select):
    select.objects=[row['name'].capitalize() for row in records['scans']]
originals={item.name:item for item in select.objects if item}
for row in records['scans']:
    original=originals[row['name'].capitalize()]
    for j,pose in enumerate(row['poses']):
        x,y,z,yaw,s=pose if len(pose)==5 else [*pose,1.]
        obj=original if not j else original.copy()
        add(props,obj)
        obj.name=row['name'].capitalize()+' | '+str(j+1).zfill(2)
        obj.matrix_basis=Matrix.Translation(xyz((x,y,z)))@Matrix.Rotation(yaw,4,'Z')@Matrix.Scale(s,4)

# Topographic context, exact field samples with a separate editable mesh.
relief=records['relief']
n=relief['n']
heights=data(relief['height'])
points=[(2*(k%n-80),2*(66-k//n),h) for k,h in enumerate(heights)]
faces=[[p,p+n,p+n+1,p+1] for p in range(n*n-n-1) if p%n<n-1]
hill=bpy.data.meshes.new('Contour cutaway')
hill.from_pydata(points,[],faces)
hill.update()
hill.polygons.foreach_set('use_smooth',np.ones(len(faces),dtype=np.bool_))
rock=bpy.data.materials.new('Slate study')
rock.use_nodes=True
tree=rock.node_tree
wire=tree.links.new
bs=tree.nodes['Principled BSDF']
bs.inputs['Roughness'].default_value=.91
uv=tree.nodes.new('ShaderNodeTexCoord')
uv.location=(-1130,36)
scale=tree.nodes.new('ShaderNodeVectorMath')
scale.operation='SCALE'
scale.inputs['Scale'].default_value=.061
scale.location=(-902,36)
wire(uv.outputs['Object'],scale.inputs[0])
stone=image(tree,'public/assets/textures/surfaces/rock-color.webp',-665,115)
stone.projection='BOX'
stone.projection_blend=.251
wire(scale.outputs['Vector'],stone.inputs['Vector'])
shade=tree.nodes.new('ShaderNodeMixRGB')
shade.location=(-221,171)
shade.blend_type='MULTIPLY'
shade.inputs[0].default_value=1
shade.inputs[2].default_value=(.43,.47,.44,1)
wire(stone.outputs['Color'],shade.inputs[1])
wire(shade.outputs[0],bs.inputs['Base Color'])
bump=tree.nodes.new('ShaderNodeBump')
bump.location=(-270,-284)
bump.inputs['Strength'].default_value=.31
bump.inputs['Distance'].default_value=.18
wire(stone.outputs['Color'],bump.inputs['Height'])
wire(bump.outputs['Normal'],bs.inputs['Normal'])
hill.materials.append(rock)
add(base,bpy.data.objects.new('Summit | local 2 m samples',hill))

def aim(o,p):
    o.rotation_euler=(xyz(p)-o.location).to_track_quat('-Z','Y').to_euler()

sun=bpy.data.lights.new('Cloud break','SUN')
sun.energy=2.15
sun.angle=.087
sun.color=(1.,.845,.691)
light=add(lights,bpy.data.objects.new(sun.name,sun))
light.location=xyz((-55,48,-68))
aim(light,(0,0,0))
for j,row in enumerate(records['lamps']):
    energy=row['s']
    fixture=bpy.data.lights.new(f'Lamp {j+1:02d}','POINT')
    fixture.energy=76.*energy
    fixture.shadow_soft_size=.22*energy
    fixture.color=(1,.418,.112)
    light=add(lights,bpy.data.objects.new(fixture.name,fixture))
    light.location=xyz(row['p'])+Vector((0,0,.21))

for name,p,target,angle in [
    ('Cliff approach',(139,76,-244),(16,42,31),40),
    ('Bells',(29,114,30),(35,114,46),48),
    ('High terrace',(0,4,18),(0,12,-21),58),
    ('Doors',(2,2.8,-19),(0,10,25),60),
    ('Hall',(0,2,28),(0,4,48),62),
    ('Register',(.11,2.21,45.34),(0,1.04,47),38),
    ('Quill',(-7.8,1.82,3.9),(-10.1,1,3),46),
    ('East oriel',(16.12,3.62,1.32),(25.71,6.87,6),52),
    ('Lancet',(-2.71,13.77,37.04),(-11.32,14.98,37.04),72)
]:
    lens=bpy.data.cameras.new(name)
    lens.clip_start=.04
    lens.clip_end=1000
    lens.sensor_fit='VERTICAL'
    lens.angle_y=math.radians(angle)
    cam=add(shots,bpy.data.objects.new(name,lens))
    cam.location=xyz(p)
    aim(cam,target)
    if name=='Cliff approach':
        scene.camera=cam

for j,seconds in enumerate([.12,1.26,2.38,3.59,4.93,6.08,7.24,8.57,10.61]):
    scene.timeline_markers.new('The reply' if j==8 else 'Toll '+str(j+1),frame=1+round(seconds*24))
scene['Units']='Metres. Local origin is the landing terrace at world (0, 220, 620).'
scene['Timeline']='Frames 1 to 337. The ninth division, pages and portrait return at frame 256.'
scene['Scope']='Editable architecture, lights, scan props and a local topographic cutaway. Live weather, fog, stone shaders, character and camera controller run in the browser.'
scene.frame_set(1)
for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type=='VIEW_3D':
            space=area.spaces.active
            space.clip_start=.045
            space.clip_end=2000
            space.overlay.show_overlays=False
            space.region_3d.view_perspective='CAMERA'
            space.region_3d.view_camera_zoom=9.5
            space.shading.color_type='TEXTURE'
            space.shading.show_cavity=True
            space.shading.show_shadows=True
bpy.ops.file.pack_all()
bpy.ops.wm.save_as_mainfile(filepath=str(OUTPUT),compress=True)
print('Rookglass saved',len(scene.objects),'objects',len(bpy.data.images),'images')
