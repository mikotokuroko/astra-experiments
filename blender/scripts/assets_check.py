"""Reopen Assets.blend in background Blender, audit and make a local proof."""
from pathlib import Path

import bpy

ROOT = Path(__file__).resolve().parents[2]
assert Path(bpy.data.filepath).resolve() == ROOT / 'blender' / 'scenes' / 'Assets.blend'
assert bpy.app.background
images = [im for im in bpy.data.images if im.source == 'FILE']
missing = [im.name for im in images if not im.packed_file]
assert not missing, ('External references', missing)
for name in ('Books', 'Candles', 'Ledge', 'Crag', 'Statue', 'Fern', 'Cabinet', 'Chair', 'Chandelier'):
    obj = bpy.data.objects[name]
    assert obj.data.vertices and len(obj.data.uv_layers) > 0
    assert obj.data.materials and obj.data.materials[0] is not None
print('Verified nine meshes and', len(images), 'packed images', flush=True)
scene = bpy.context.scene
scene.render.resolution_percentage = 55
scene.cycles.samples = 6
scene.cycles.use_denoising = True
scene.render.image_settings.file_format = 'PNG'
target = ROOT / '.cache' / 'assets'
target.mkdir(parents=True, exist_ok=True)
scene.render.filepath = str(target / 'studio.png')
bpy.ops.render.render(write_still=True)
