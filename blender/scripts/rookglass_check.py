"""Reopen, validate and render the editable architecture in Blender background mode."""
from pathlib import Path
import math
import sys
import bpy
import numpy as np
if not bpy.app.background:
    raise RuntimeError("Use background mode for inspection.")
BASE=Path(__file__).resolve().parents[2]
bpy.ops.wm.open_mainfile(filepath=str(BASE/'blender'/'scenes'/'Rookglass.blend'))
scene=bpy.context.scene
objects=list(scene.objects)
bells=[o for o in objects if o.name.startswith('Bells • chased bronze')]
tongues=[o for o in objects if o.name.startswith('Bells • iron clappers')]
assert len(bells)==len(tongues)==8
assert sum(o.type=='CAMERA' for o in objects)==9
assert sum(o.name.startswith('Fern | ') for o in objects)==26
assert all(i.packed_file for i in bpy.data.images if i.source=='FILE' and i.users)
assert any(o.data.shape_keys and len(o.data.shape_keys.key_blocks)==9 for o in objects if o.type=='MESH')
for g in bpy.data.meshes:
    pos=np.empty(len(g.vertices)*3,dtype='f')
    g.vertices.foreach_get('co',pos)
    assert np.isfinite(pos).all(),g.name
    assert len(g.polygons)>0 and len(g.materials)>0,g.name
poses={o:[] for o in bells+tongues}
for f in range(1,337,3):
    scene.frame_set(f)
    for o in poses: poses[o].append(o.rotation_quaternion.copy())
for o,points in poses.items():
    angle=max(min((p.rotation_difference(points[-1]).angle,math.tau-p.rotation_difference(points[-1]).angle)) for p in points)
    assert .21<angle<.48,(o.name,angle)
for f,hide in [(1,True),(270,False)]:
    scene.frame_set(f)
    assert all(o.hide_render==hide for o in objects if o.name.endswith('/ aureole'))
# Render only on an explicit inspection run, after the inexpensive audit.
if '--render' in sys.argv:
    scene.render.resolution_x=800
    scene.render.resolution_y=450
    scene.render.image_settings.file_format='JPEG'
    scene.render.image_settings.quality=92
    scene.cycles.samples=2
    scene.cycles.max_bounces=2
    scene.cycles.use_denoising=True
    scene.render.threads_mode='FIXED'
    scene.render.threads=4
    for lens,frame,label in [('Cliff approach',1,'blend-exterior'),('Register',268,'blend-register'),
                            ('East oriel',1,'blend-oriel'),('Lancet',1,'blend-lancet')]:
        scene.frame_set(frame)
        scene.camera=bpy.data.objects[lens]
        scene.render.filepath=str(BASE/'.cache'/'rookglass'/(label+'.jpg'))
        bpy.ops.render.render(write_still=True)
print('Reopened castle',len(objects),'objects',len(bpy.data.images),'images',len(bells),'independent bell rigs')
