"""Reopen the saved, packed .blend and render small deformation studies."""
from pathlib import Path
import bpy
import sys

project = Path(__file__).resolve().parents[2]
bpy.ops.wm.open_mainfile(filepath=str(project / 'blender/scenes/Sable.blend'))
scene = bpy.context.scene
scene.render.resolution_percentage = 50
scene.cycles.samples = 3
scene.cycles.max_bounces = 2
out = project / '.cache/sable'
out.mkdir(parents=True, exist_ok=True)
frames = [int(v) for v in sys.argv[sys.argv.index('--') + 1:]] if '--' in sys.argv else [0, 351]
print('Saved rig reopened', scene.name, len(scene.timeline_markers), 'chapters')
assert len([i for i in bpy.data.images if i.packed_file]) >= 15
assert sorted(len(r.bones) for r in bpy.data.armatures) == [21,205]
lids = [o.data.shape_keys.key_blocks for o in scene.objects if o.type == 'MESH' and 'Upper lid' in o.name]
assert len(lids) == 2
for sample, low, high in ((0, 0, .001), (85, .98, 1.001)):
    scene.frame_set(sample)
    for shapes in lids:
        assert 'Half blink' in shapes and low <= shapes['Closed'].value <= high
print('Both eyelids open at frame 0 and closed at frame 85')
for frame in frames:
    scene.frame_set(frame)
    scene.render.filepath = str(out / f'blender-{frame}.png')
    bpy.ops.render.render(write_still=True)

