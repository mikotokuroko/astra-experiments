"""Blender 5.2 background build. Run the Node source preparation scripts first.
Uses the project cache only. Writes the standalone Assets.blend and GLB models.
"""
import json
import math
from pathlib import Path

import bpy
from mathutils import Matrix, Vector

ROOT = Path(__file__).resolve().parents[2]
SOURCE = ROOT / '.cache' / 'assets'
DEST = SOURCE / 'exports'
DEST.mkdir(parents=True, exist_ok=True)
SCENE = ROOT / 'blender' / 'scenes' / 'Assets.blend'
SCENE.parent.mkdir(parents=True, exist_ok=True)

# Start empty even if invoked from a Blender session with a custom startup scene.
if not bpy.app.background:
    raise RuntimeError("Run as a background process in a clean Blender instance")
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = 'METRIC'
scene.render.engine = 'CYCLES'
scene.cycles.samples = 24
scene.render.resolution_x, scene.render.resolution_y = 1920, 1080
scene.render.resolution_percentage = 100
bpy.context.preferences.filepaths.save_version = 0

IDS = json.loads((SOURCE / 'models-selected.json').read_text())
LIMITS = {'ledge': 1300, 'crag': 1860, 'statue': 7150, 'books': 4550, 'candles': 3400}
POS = {
    'books': (-1.82, -.88, -.024), 'candles': (1.07, -.69, -.024),
    'chair': (-1.26, -.30, 0), 'cabinet': (-2.82, .25, 0),
    'statue': (.05, 0, 0), 'fern': (-.85, -.72, 0),
    'chandelier': (-1.23, -.31, 2.18),
    'ledge': (1.82, .52, .81), 'crag': (2.94, -.23, .49),
}
DISPLAY_WIDTHS = {'ledge': 1.85, 'crag': 3.0}


def select(items):
    bpy.ops.object.select_all(action='DESELECT')
    for item in items:
        item.select_set(True)
    bpy.context.view_layer.objects.active = items[0]


def bounds(obj):
    coords = [v.co for v in obj.data.vertices]
    lo = Vector([min(v[i] for v in coords) for i in range(3)])
    hi = Vector([max(v[i] for v in coords) for i in range(3)])
    return lo, hi


def finish_mesh(key):
    src = SOURCE / IDS[key] / 'prepared.gltf'
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(
        filepath=str(src), merge_vertices=True, import_pack_images=True,
        import_scene_as_collection=False, import_select_created_objects=True)
    added = list(set(bpy.data.objects) - before)
    items = sorted((o for o in added if o.type == 'MESH'), key=lambda o: o.name)
    if key == 'books':
        # Lay the three volumes on their boards and offset each by a few
        # millimetres. The spines look out along runtime +Z.
        height = 0.0
        for i, book in enumerate(items):
            yaw = (0.016, -.082, .109)[i]
            base = Matrix.Rotation(yaw, 4, 'Z') @ Matrix.Rotation(-math.pi / 2, 4, 'Y')
            book.data.transform(base)
            book.matrix_world = Matrix.Identity(4)
            lo, hi = bounds(book)
            centre = (lo + hi) * .5
            centre.z = lo.z - height
            centre.x += (0, .006, -.008)[i]
            centre.y += (0, -.005, .003)[i]
            book.data.transform(Matrix.Translation(-centre))
            height += hi.z - lo.z - .00018
        bpy.context.view_layer.update()
    if key == 'fern':
        for o in list(items):
            if not o.name.startswith('fern_02_a'):
                items.remove(o)
                bpy.data.objects.remove(o, do_unlink=True)
    if not items:
        raise RuntimeError("No mesh in " + str(src))
    select(items)
    if len(items) > 1:
        bpy.ops.object.join()
    obj = bpy.context.active_object
    for o in list(added):
        try:
            if o != obj and o.type == 'EMPTY':
                bpy.data.objects.remove(o, do_unlink=True)
        except ReferenceError:
            pass
    obj.name = key.capitalize()
    obj.data.name = obj.name + ' | ' + IDS[key]
    # Apply all imported transforms in world units before anchoring.
    obj.data.transform(obj.matrix_world.copy())
    obj.parent = None
    obj.matrix_world = Matrix.Identity(4)
    obj.data.update()
    bpy.context.view_layer.update()
    start = len(obj.data.loop_triangles)
    if key in LIMITS:
        # Preserve normals on the detailed furniture. For each scan rebuild
        # normals after collapse to avoid remembering edges of deleted faces.
        if obj.data.has_custom_normals:
            bpy.ops.mesh.customdata_custom_splitnormals_clear()
        mod = obj.modifiers.new('Silhouette-preserving simplification', 'DECIMATE')
        mod.decimate_type = 'COLLAPSE'
        mod.ratio = min(1, LIMITS[key] / max(1, start))
        mod.use_collapse_triangulate = True
        bpy.ops.object.modifier_apply(modifier=mod.name)
        for poly in obj.data.polygons:
            poly.use_smooth = True
    lo, hi = bounds(obj)
    centre = (lo + hi) * .5
    if key not in DISPLAY_WIDTHS:
        centre.z = hi.z if key == 'chandelier' else lo.z
    obj.data.transform(Matrix.Translation(-centre))
    if key == 'books':
        obj.data.transform(Matrix.Scale(.40 / (hi.x - lo.x), 4))
    if key == 'candles':
        obj.data.transform(Matrix.Scale(.90 / (hi.z - lo.z), 4))
    if key in DISPLAY_WIDTHS:
        obj.data.transform(Matrix.Scale(1.0 / (hi.x - lo.x), 4))
        # Surface projection along dominant face axes supports efficient
        # tiling of a shared cliff material without unique scan atlases.
        uv = obj.data.uv_layers.active or obj.data.uv_layers.new(name='Projection')
        for face in obj.data.polygons:
            n = face.normal
            axis = max(range(3), key=lambda i: abs(n[i]))
            for idx in face.loop_indices:
                q = obj.data.vertices[obj.data.loops[idx].vertex_index].co
                a, b = ((q.y, q.z), (q.x, q.z), (q.x, q.y))[axis]
                uv.data[idx].uv = (a, b)
    obj.data.update()
    bpy.context.view_layer.update()
    obj['source'] = 'https://polyhaven.com/a/' + IDS[key]
    obj['license'] = 'CC0-1.0'
    print('ASSET', key, start, '->', len(obj.data.loop_triangles),
          'triangles', [round(d, 5) for d in obj.dimensions], flush=True)
    return obj


def export(name, objects):
    select(objects)
    bpy.ops.export_scene.gltf(
        filepath=str(DEST / (name + '.glb')), export_format='GLB',
        use_selection=True, check_existing=False, export_yup=True,
        export_animations=False, export_texcoords=True, export_normals=True,
        export_cameras=False, export_lights=False, export_skins=False,
        export_extras=True, export_keep_originals=False,
        export_materials='NONE' if name == 'crags' else 'EXPORT',
        export_image_format='AUTO', export_jpeg_quality=88,
    )


items = {key: finish_mesh(key) for key in IDS}
for key, obj in items.items():
    if key not in DISPLAY_WIDTHS:
        export(key, [obj])
export('crags', [items['ledge'], items['crag']])

# A packed, editable inspection scene. The exported GLBs retain local origins.
def loaded(file, color):
    im = bpy.data.images.load(str(file), check_existing=True)
    im.colorspace_settings.name = color
    return im


def surface(name):
    mat = bpy.data.materials.new('Estate | ' + name)
    mat.use_fake_user = True
    tree = mat.node_tree
    bsdf = tree.nodes.get('Principled BSDF')
    base = ROOT / 'public' / 'assets' / 'textures' / 'surfaces'
    for idx, channel in enumerate(('color','normal','orm')):
        texture = tree.nodes.new('ShaderNodeTexImage')
        texture.image = loaded(base / f'{name}-{channel}.webp', 'sRGB' if idx == 0 else 'Non-Color')
        texture.label = channel.title()
        texture.location = (-680, 330-idx*330)
        link = tree.links.new
        if channel == 'color':
            link(texture.outputs['Color'], bsdf.inputs['Base Color'])
        elif channel == 'normal':
            normals = tree.nodes.new('ShaderNodeNormalMap')
            normals.location = (-300, -40)
            link(texture.outputs['Color'], normals.inputs['Color'])
            link(normals.outputs['Normal'], bsdf.inputs['Normal'])
        else:
            split = tree.nodes.new('ShaderNodeSeparateColor')
            split.location = (-300, -380)
            link(texture.outputs['Color'], split.inputs['Color'])
            link(split.outputs['Green'], bsdf.inputs['Roughness'])
            if name in ('iron', 'patina'):
                link(split.outputs['Blue'], bsdf.inputs['Metallic'])
    return mat


materials = {p.name[:-11]: surface(p.name[:-11])
             for p in sorted((ROOT / 'public' / 'assets' / 'textures' / 'surfaces').glob('*-color.webp'))
             if not p.stem.startswith(('paper-', 'ivy-'))}
for key, obj in items.items():
    obj.location = POS[key]
    if key in DISPLAY_WIDTHS:
        obj.scale *= DISPLAY_WIDTHS[key]
        obj.data.materials.clear()
        obj.data.materials.append(materials['rock'])
    if key == 'chair':
        obj.rotation_euler.z = math.radians(25)
    if key == 'cabinet':
        obj.rotation_euler.z = math.radians(7)

bpy.ops.mesh.primitive_plane_add(size=100, location=(0,0,-.025))
floor = bpy.context.object
floor.name = 'Inspection floor'
floor.data.materials.append(materials['paving'])
for coord in floor.data.uv_layers.active.data:
    coord.uv *= 33.3333

world = bpy.data.worlds.new('Belfast | Dusk')
scene.world = world
tree = world.node_tree
texture = tree.nodes.new('ShaderNodeTexEnvironment')
texture.location = (-580, 260)
texture.image = loaded(ROOT / 'public' / 'assets' / 'environments' / 'rookglass.hdr', 'Linear Rec.709')
bg = tree.nodes.get('Background')
bg.inputs['Strength'].default_value = .33
tree.links.new(texture.outputs['Color'], bg.inputs['Color'])


def aim(obj, target):
    obj.rotation_euler = (Vector(target) - obj.location).to_track_quat('-Z', 'Y').to_euler()


for name, point, color, power, size in [
        ('Window', (-3.8, -3.3, 4.6), (1,.79,.6), 480, 3.45),
        ('Rim', (3.4, 2.5, 4.1), (.68,.78,1), 510, 4.0)]:
    bpy.ops.object.light_add(type='AREA', location=point)
    light = bpy.context.object
    light.name = name
    light.data.color = color
    light.data.energy = power
    light.data.size = size
    aim(light, (0,0,1))

bpy.ops.object.camera_add(location=(1.2,-11,3.95))
scene.camera = bpy.context.object
scene.camera.name = 'Asset inspection'
scene.camera.data.lens = 47
aim(scene.camera, (0,0,.95))
select([items['statue']])
bpy.ops.file.pack_all()
bpy.ops.wm.save_as_mainfile(filepath=str(SCENE), compress=True, check_existing=False)
print('ASSET_SOURCE', SCENE, flush=True)
