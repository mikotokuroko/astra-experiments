"""Reopen all six authored scenes without relying on cached authoring files.

Run with Blender in background factory mode and disable script auto-execution.
The checks are read-only and never save to the original files.
"""
from pathlib import Path
import bpy

ROOT = Path(__file__).resolve().parents[2]
SCENES = ROOT / 'blender' / 'scenes'
FILES = ['Assets', 'Orrel Binding', 'Priory', 'Rookglass', 'Sable', 'Vespers Register']


def check_links():
    packed, local, missing = 0, [], []
    for group in (bpy.data.images, bpy.data.fonts, bpy.data.sounds, bpy.data.libraries):
        for item in group:
            if getattr(item, 'packed_file', None):
                packed += 1
                continue
            if getattr(item, 'source', '') in {'GENERATED', 'VIEWER'}:
                continue
            if getattr(item, 'is_builtin', False) or item.filepath == '<builtin>':
                continue
            if not item.filepath:
                continue
            file = Path(bpy.path.abspath(item.filepath)).resolve()
            if not file.is_file() or not file.is_relative_to(ROOT):
                missing.append((item.name, str(file)))
                continue
            relative = file.relative_to(ROOT)
            if '.cache' in relative.parts or 'node_modules' in relative.parts:
                missing.append((item.name, str(relative)))
                continue
            local.append(relative)
    assert not missing, missing
    return packed, local


for name in FILES:
    path = SCENES / (name + '.blend')
    bpy.ops.wm.open_mainfile(filepath=str(path), load_ui=False, use_scripts=False)
    scene = bpy.context.scene
    packed, local = check_links()
    assert scene is not None and scene.camera and scene.objects
    assert any(o.type == 'MESH' for o in scene.objects)
    assert all(len(o.data.vertices) > 0 for o in scene.objects if o.type == 'MESH')
    cameras = sum(o.type == 'CAMERA' for o in scene.objects)
    print('Scene', name, len(scene.objects), 'objects', cameras, 'cameras',
          packed, 'packed and', len(local), 'project-local resources')
print('Reopened all six scenes without external or temporary dependencies.')

