"""Verify and optionally render the saved source file in background Blender."""
from pathlib import Path
import sys
import bpy

root=Path(__file__).resolve().parents[2]
if not bpy.app.background or Path(bpy.data.filepath).resolve()!=root/'blender'/'scenes'/'Priory.blend':
    raise RuntimeError('Open the saved Priory.blend in a fresh background Blender instance.')
scene=bpy.context.scene
images=[image for image in bpy.data.images if image.source=='FILE']
missing=[image.name for image in images if not image.packed_file and not Path(bpy.path.abspath(image.filepath)).exists()]
assert not missing,missing
cameras=sorted((obj for obj in scene.objects if obj.type=='CAMERA'),key=lambda obj:obj.name)
assert len(cameras)==7
assert len(bpy.data.objects['Reference • Relief'].data.vertices)>20000
assert len(bpy.data.objects['Reference • Waterline'].data.polygons)==8
assert len([obj for obj in scene.objects if obj.name.startswith('Statue | ')])==2
assert len([obj for obj in scene.objects if obj.name.startswith('Fern | ')])==82
assert any(obj.type=='FONT' and obj.data.body=='VESPER ORREL' for obj in scene.objects)
assert all(obj.data.vertices for obj in scene.objects if obj.type=='MESH')
for key in ['The Orrel winding cage','Western grille','Eastern grille','Register gate','Orrel • drop handles','The ninth bell','The tongue']:
    assert bpy.data.objects[key].animation_data.action
for n,target in [(1,9),(153,-55),(529,-55),(700,9)]:
    scene.frame_set(n)
    z=bpy.data.objects['The Orrel winding cage'].matrix_world.translation.z
    assert abs(z-target)<.03,(n,z,target)
scene.frame_set(219)
assert abs(bpy.data.objects['Orrel • drop handles'].rotation_euler.x)>.002
scene.frame_set(260)
assert abs(bpy.data.objects['Register gate'].matrix_world.translation.z+47.5)<.02
scene.frame_set(429)
assert abs(bpy.data.objects['The ninth bell'].rotation_euler.x)>.001
assert not bpy.data.objects['VESPER ORREL'].hide_render
assert not bpy.data.objects['The restored aisle / nacre'].hide_render
scene.frame_set(1)
assert bpy.data.objects['VESPER ORREL'].hide_render
assert bpy.data.objects['The restored aisle / nacre'].hide_render
print(f'Verified {len(images)} images, {len(cameras)} cameras, gate, lift, bell, names and {len(scene.objects)} objects',flush=True)
if '--' in sys.argv:
    args=sys.argv[sys.argv.index('--')+1:]
    scene.render.threads_mode='FIXED'
    scene.render.threads=4
    scene.cycles.device='CPU'
    scene.cycles.samples=5
    scene.cycles.use_denoising=True
    scene.cycles.max_bounces=3
    scene.render.resolution_percentage=50
    scene.render.image_settings.file_format='JPEG'
    scene.render.image_settings.quality=92
    for arg in args:
        i=int(arg)
        scene.camera=cameras[i]
        scene.frame_set(539 if 2<i<6 else 1)
        scene.render.filepath=str(root/'.cache'/'priory'/('blender-'+str(i)+'.jpg'))
        bpy.ops.render.render(write_still=True)
