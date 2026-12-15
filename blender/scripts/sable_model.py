"""Import Sable's parametric rig, verify deformation and save an editable scene.

Run node tools/sable-export.mjs in the project root first. The game creates
exactly the same meshes at startup and articulates them continuously.
"""
from pathlib import Path
import json
import math
import struct

import bpy
from mathutils import Vector

PROJECT = Path(__file__).resolve().parents[2]
SOURCE = PROJECT / 'blender' / 'exports' / 'sable.glb'
OUTPUT = PROJECT / 'blender' / 'scenes' / 'Sable.blend'
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version = 0
scene = bpy.context.scene
scene.name = "Sable and the last heir"
with SOURCE.open("rb") as src:
    magic, version, size, json_bytes, chunk = struct.unpack("<4sIII4s", src.read(20))
    assert magic == b'glTF' and chunk == b'JSON' and version == 2
    index = json.loads(src.read(json_bytes))
meta = index["scenes"][0]["extras"]
scene.render.fps = fps = meta['fps']
scene.frame_start = 0
scene.frame_end = meta['duration'] * fps
scene.render.fps_base = 1
bpy.ops.import_scene.gltf(filepath=str(SOURCE), import_pack_images=True,
                          guess_original_bind_pose=True, bone_heuristic='BLENDER')
for second, name in meta['chapters']:
    scene.timeline_markers.new(name, frame=round(second * fps))

# Keep independent bones editable and avoid their envelopes obscuring the
# sculpture on opening. Toggle Overlays and Pose Mode to work on the keys.
meshes = []
armatures = []
for o in scene.objects:
    if o.type == 'MESH' and not o.name.startswith('Icosphere'):
        meshes.append(o)
        if o.data.shape_keys:
            for polygon in o.data.polygons:
                polygon.use_smooth = True
            print("Shape keys", o.name, len(o.data.shape_keys.key_blocks), "shapes")
    if o.type == 'ARMATURE':
        armatures.append(o)
        o.data.display_type = 'STICK'
        o.show_in_front = False
        print("Rig", o.name, len(o.data.bones), "bones")
print("Import", len(meshes), "meshes,", len(bpy.data.actions), "actions")
print("Imported widget shapes", [o.name for o in bpy.data.objects if o.type=='MESH' and o not in meshes])
assert len(armatures) == 2
# Check every articulated mesh instance, including both independent irises.
assert len(meshes) == sum('mesh' in node for node in index['nodes'])
assert len(meshes) == 34 and len([m for m in meshes if 'membrane' in m.name]) == 2
assert len([m for m in meshes if 'Amber iris' in m.name]) == 2
assert len([m for m in meshes if 'Upper lid' in m.name and len(m.data.shape_keys.key_blocks) == 3]) == 2
def extent(meshes, dg):
    pts = []
    for mesh in meshes:
        evalobj = mesh.evaluated_get(dg)
        pts.extend(evalobj.matrix_world @ Vector(corner) for corner in evalobj.bound_box)
    low = [round(min(p[a] for p in pts), 2) for a in range(3)]
    high = [round(max(p[a] for p in pts), 2) for a in range(3)]
    return low, high

for t in [0, 5, 6, 10.5, 14.75, 19, 24]:
    scene.frame_set(int(round(t * fps)))
    dg = bpy.context.evaluated_depsgraph_get()
    print("Time", t, "body", extent([o for o in meshes if o.name.startswith('Sable /')], dg),
          "wings", extent([o for o in meshes if 'membrane' in o.name], dg),
          "heir", extent([o for o in meshes if 'Heir pose' in o.name], dg),
          "saddle", extent([o for o in meshes if 'Orrel saddle' in o.name], dg))

    if t in (0, 14.75, 24):
        low, high = extent([o for o in meshes if 'membrane' in o.name], dg)
        span = high[0] - low[0]
        assert 21 < span < 23 if t == 14.75 else 4 < span < 6
        low, high = extent([o for o in meshes if 'Heir pose' in o.name], dg)
        assert 2.85 < low[2] < 3.5 if t == 14.75 else abs(low[2]) < .04
for mesh in meshes:
    if mesh.data.shape_keys:
        custom = mesh.data.attributes.get("custom_normal")
        if custom:
            mesh.data.attributes.remove(custom)
        for key in mesh.data.shape_keys.key_blocks:
            key.interpolation = 'KEY_LINEAR'
for image in bpy.data.images:
    if image.source == 'FILE' and not image.packed_file:
        image.pack()
packed = [i for i in bpy.data.images if i.packed_file]
assert len(packed) >= 15
print("Embedded image records", len(packed))
# The original material maps use repeat wrapping and authored vertex dye.
# Blender's importer reproduces all PBR channels. Runtime light transmission
# is intentionally confined to the browser shader.
studio = bpy.data.collections.new("Study lights and camera")
scene.collection.children.link(studio)
scene.world = bpy.data.worlds.new('Storm sky')
scene.world.use_nodes = True
sky = scene.world.node_tree.nodes.get("Background")
sky.inputs[0].default_value = (.057, .079, .122, 1)
sky.inputs[1].default_value = .61
target = Vector((-.55, -.35, 2.35))
def study_object(name, data, location):
    o = bpy.data.objects.new(name, data)
    studio.objects.link(o)
    o.location = location
    o.rotation_euler = (target - Vector(location)).to_track_quat('-Z', 'Y').to_euler()
    return o
for name, pos, power, width, tint in (
    ("Warm key", (-7, 9, 12), 9600, 8, (1, .86, .68)),
    ("Evening fill", (5, 6, 7), 5100, 9, (.60, .78, 1)),
    ("Edge", (1, -9, 8), 12500, 6, (.66, .82, 1)),
    ("Bounce", (-6, 1, 1), 950, 5, (1, .79, .64))):
    lamp = bpy.data.lights.new(name, 'AREA')
    lamp.shape = 'DISK'
    lamp.size = width
    lamp.energy = power * .218
    lamp.color = tint
    study_object(name, lamp, pos)
cam = bpy.data.cameras.new("Sable portrait")
camera = study_object("Inspection", cam, (-17.8, 14.4, 6.80))
scene.camera = camera
for sec, focal in ((0, 41), (3.7, 47), (5.55, 47), (7.9, 29), (17.5, 29), (20, 47), (24, 47)):
    cam.lens = focal
    cam.keyframe_insert(data_path='lens', frame=round(fps*sec))
# The matte studio floor drops out of frame as the flight begins. Keep
# it out of the working viewport, where the armatures remain accessible.
matte = bpy.data.materials.new('Slate | study only')
matte.diffuse_color = (.046, .063, .081, 1)
matte.use_nodes = True
matte.node_tree.nodes.get('Principled BSDF').inputs['Base Color'].default_value = matte.diffuse_color
matte.node_tree.nodes.get('Principled BSDF').inputs['Roughness'].default_value = .85
ground = bpy.data.meshes.new('Inspection plinth')
# Sweep the back wall into the floor along the same axis as the lens.
# The curvature keeps the horizon clear of the folded wings and rider.
back = Vector((target.x - camera.location.x, target.y - camera.location.y, 0)).normalized()
right = Vector((back.y, -back.x, 0))
rows = [(-43, 0)]
for i in range(37):
    angle = .5 * math.pi * i / 36
    rows.append((12 + 9 * math.sin(angle), 9 * (1 - math.cos(angle))))
rows.append((21, 65))
verts = [tuple(back * d + right * x + Vector((0, 0, z))) for d, z in rows for x in (-65, 65)]
faces = [(2*i, 2*i+1, 2*i+3, 2*i+2) for i in range(len(rows)-1)]
ground.from_pydata(verts, [], faces)
for polygon in ground.polygons:
    polygon.use_smooth = True
ground.materials.append(matte)
floor = bpy.data.objects.new('Inspection floor | render only', ground)
floor.hide_viewport = True
studio.objects.link(floor)
for sec, z in ((0, 0), (7.40, 0), (8.87, -7.0), (16, -7.0), (18.25, 0), (24, 0)):
    floor.location.z = z
    floor.keyframe_insert(data_path='location', frame=round(fps*sec))
scene.render.engine = 'CYCLES'
scene.cycles.samples = 20
scene.cycles.use_denoising = True
scene.render.resolution_percentage = 100
scene.render.resolution_x = 1440
scene.render.resolution_y = 900
scene.render.film_transparent = False
scene.render.image_settings.file_format = 'PNG'
scene.render.filepath = '//Sable-preview.png'
scene.view_settings.view_transform = 'AgX'
scene.frame_set(0)
bpy.ops.object.select_all(action='DESELECT')
for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type == 'VIEW_3D':
            space = area.spaces.active
            space.overlay.show_overlays = False
            space.shading.type = 'SOLID'
            space.shading.light = 'STUDIO'
            space.shading.color_type = 'VERTEX'
            space.shading.show_cavity = True
            space.shading.cavity_type = 'BOTH'
            space.shading.show_shadows = True
            space.region_3d.view_location = target
            space.region_3d.view_rotation = camera.rotation_euler.to_quaternion()
            space.region_3d.view_distance = 23.3
            space.region_3d.view_perspective = 'PERSP'
            space.lens = 53
notes = bpy.data.texts.new('Sable | Read me')
notes.write("""SABLE AND THE LAST HEIR

Scrub the chapter markers from frame 0 through 576 at 24 fps.
The armatures use independently solved joints. Enable overlays, select
an armature in the Outliner, then enter Pose Mode for individual bones.
The wings carry sampled shape keys and each eye has two blink shapes. To revise the procedural
flight motion, edit src/dragon and re-run tools/sable-export.mjs and
blender/scripts/sable_model.py from the project. Save personal edits in
a separate file first. These scripts replace this study on regeneration.

F12 renders a lit inspection camera. The browser uses live skin shading,
atmospheric effects, responsive gaze, audio and a separate breath effect.
""")
OUTPUT.parent.mkdir(parents=True, exist_ok=True)
bpy.ops.file.pack_all()
bpy.ops.wm.save_as_mainfile(filepath=str(OUTPUT), compress=True)
print('Saved editable Blender study', OUTPUT)

