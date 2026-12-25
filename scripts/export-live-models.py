"""Exports the Blender models as glTF for the live (Three.js) viewer.
Run: blender -b --factory-startup -P scripts/export-live-models.py -- next/models
"""
import bpy, importlib.util, sys
from pathlib import Path

def load(name, file):
    spec = importlib.util.spec_from_file_location(name, Path(__file__).with_name(file))
    module = importlib.util.module_from_spec(spec); spec.loader.exec_module(module)
    return module

OUT = Path(sys.argv[sys.argv.index('--') + 1]).resolve()
OUT.mkdir(parents=True, exist_ok=True)
desk = load('desk', 'render-about-desk.py')
kit = desk.k

def export(name, build):
    kit.SAMPLES, kit.SIZE = 8, 64
    kit.setup(); build()
    for o in bpy.data.objects:  # lighter geometry than the offline renders need
        for mod in getattr(o, 'modifiers', []):
            if mod.type == 'BEVEL': mod.segments = 2
            if mod.type == 'REMESH': mod.voxel_size = 0.11
    for o in list(bpy.data.objects):
        if o.type in ('CAMERA', 'LIGHT'): bpy.data.objects.remove(o)
        elif o.type == 'CURVE': o.data.resolution_u, o.data.bevel_resolution = 8, 2
        elif o.type == 'FONT': o.data.resolution_u = 4
    bpy.ops.export_scene.gltf(filepath=str(OUT / f'{name}.glb'), export_format='GLB', export_apply=True,
                              export_yup=True, export_texcoords=False, export_animations=False)

# fewer faces on round things
ops = bpy.ops.mesh
originals = ops.primitive_uv_sphere_add, ops.primitive_torus_add, ops.primitive_cylinder_add
class Lighter:
    def __getattr__(self, name):
        real = getattr(ops, name)
        limits = {'primitive_uv_sphere_add': dict(segments=24, ring_count=12),
                  'primitive_torus_add': dict(major_segments=64, minor_segments=10),
                  'primitive_cylinder_add': dict(vertices=48)}.get(name)
        return (lambda **kw: real(**{**kw, **limits})) if limits else real
class Ops:
    mesh = Lighter()
    def __getattr__(self, name): return getattr(bpy.ops, name)
class Bpy:
    ops = Ops()
    def __getattr__(self, name): return getattr(bpy, name)
kit.bpy = Bpy()

for n, build in enumerate(kit.MODELS):
    export(str(n), build)
export('desk', desk.desk)
