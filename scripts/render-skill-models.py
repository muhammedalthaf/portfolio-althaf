"""Models and renders the six Technical Skills objects.
Run: blender -b --factory-startup -P scripts/render-skill-models.py -- <outdir> [frames] [size] [samples]
"""
import bpy, bmesh, contextlib, math, random, sys
from mathutils import Matrix, Vector

argv = sys.argv[sys.argv.index('--') + 1:] if __name__ == '__main__' else ['', '1', '160', '40']
OUT = argv[0]
FRAMES, SIZE, SAMPLES = (int(a) for a in (argv[1:] + ['36', '900', '64'][len(argv) - 1:]))
rad = math.radians

def mat(name, color, metal=0.0, rough=0.4, glow=0.0, glass=0.0, coat=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    c = [(int(color[i:i + 2], 16) / 255) ** 2.2 for i in (0, 2, 4)] + [1]
    for key, val in (('Base Color', c), ('Metallic', metal), ('Roughness', rough), ('Emission Color', c),
                     ('Emission Strength', glow), ('Transmission Weight', glass), ('Coat Weight', coat)):
        b.inputs[key].default_value = val
    return m

def materials():
    global GRAPHITE, BLACK, ALU, CHROME, CYAN, VIOLET, PINK, GREEN, WHITE, GLASS, SCREEN, COPPER, BLUE, PURPLE
    GRAPHITE = mat('graphite', '2a2c45', 0.7, 0.32, coat=0.4)
    BLACK = mat('black', '0b0c16', 0.3, 0.25, coat=0.6)
    ALU = mat('alu', 'aeb4d6', 1.0, 0.28)
    CHROME = mat('chrome', 'e6e9ff', 1.0, 0.1)
    CYAN = mat('cyan', '35d6ff', 0, 0.3, glow=2.6)
    VIOLET = mat('violet', '7c4dff', 0, 0.3, glow=2.2)
    PINK = mat('pink', 'ff4fb0', 0, 0.3, glow=2.0)
    GREEN = mat('green', '3dffa8', 0, 0.3, glow=2.2)
    WHITE = mat('white', 'eef0ff', 0, 0.35, coat=0.3)
    GLASS = mat('glass', 'b9c4ff', 0, 0.12, glass=0.92)
    SCREEN = mat('screen', '10123a', 0, 0.12, glow=0.6, coat=1.0)
    COPPER = mat('copper', 'd9a066', 1.0, 0.3)
    BLUE = mat('blue', '2b5cff', 0.4, 0.3, coat=0.8)
    PURPLE = mat('purple', '5b32c9', 0.5, 0.3, coat=0.8)

ROOT = None
def adopt(o, m=None):
    if m: o.data.materials.append(m)
    o.parent = ROOT
    return o

@contextlib.contextmanager
def part(kind, pivot=(0, 0, 0)):
    """Groups what is built inside under a named node, so the live viewer can move it. Renders are unaffected."""
    global ROOT
    outer = ROOT
    node = bpy.data.objects.new(f'a_{kind}_{len(bpy.data.objects)}', None); bpy.context.collection.objects.link(node)
    node.parent = outer; node.location = pivot; bpy.context.view_layer.update()
    before = set(bpy.data.objects)
    ROOT = node
    try:
        yield
    finally:
        ROOT = outer
        for o in set(bpy.data.objects) - before:
            if o.parent == node:
                o.matrix_parent_inverse = Matrix.Translation(-Vector(pivot))

def smooth(o):
    for p in o.data.polygons: p.use_smooth = True

def box(w, d, h, loc, m, bevel=0.05, rot=(0, 0, 0)):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    bmesh.ops.scale(bm, vec=(w, d, h), verts=bm.verts)
    me = bpy.data.meshes.new('box'); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new('box', me); bpy.context.collection.objects.link(o)
    o.location, o.rotation_euler = loc, rot
    if bevel:
        mod = o.modifiers.new('bevel', 'BEVEL'); mod.width = min(bevel, min(w, d, h) * 0.45); mod.segments = 4
        smooth(o); o.modifiers.new('normals', 'WEIGHTED_NORMAL')
    return adopt(o, m)

def slab(w, h, t, loc, m, r=0.2, rot=(0, 0, 0)):
    """Rounded rectangle standing upright (XZ plane), thickness t along Y."""
    pts = []
    for cx, cz, a0 in ((w / 2 - r, h / 2 - r, 0), (-w / 2 + r, h / 2 - r, 90), (-w / 2 + r, -h / 2 + r, 180), (w / 2 - r, -h / 2 + r, 270)):
        pts += [(cx + r * math.cos(rad(a0 + i * 11.25)), cz + r * math.sin(rad(a0 + i * 11.25))) for i in range(9)]
    bm = bmesh.new()
    face = bm.faces.new([bm.verts.new((x, t / 2, z)) for x, z in pts])
    ext = bmesh.ops.extrude_face_region(bm, geom=[face])
    bmesh.ops.translate(bm, vec=(0, -t, 0), verts=[v for v in ext['geom'] if isinstance(v, bmesh.types.BMVert)])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new('slab'); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new('slab', me); bpy.context.collection.objects.link(o)
    o.location, o.rotation_euler = loc, rot
    mod = o.modifiers.new('bevel', 'BEVEL'); mod.width = min(0.025, t * 0.4); mod.segments = 3; mod.limit_method = 'ANGLE'
    smooth(o); o.modifiers.new('normals', 'WEIGHTED_NORMAL')
    return adopt(o, m)

def cyl(r, h, loc, m, rot=(0, 0, 0), bevel=0.04, verts=96):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r, depth=h, location=loc, rotation=rot)
    o = bpy.context.object
    if bevel:
        mod = o.modifiers.new('bevel', 'BEVEL'); mod.width = bevel; mod.segments = 4; mod.limit_method = 'ANGLE'
    smooth(o); o.modifiers.new('normals', 'WEIGHTED_NORMAL')
    return adopt(o, m)

def ball(r, loc, m):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=48, ring_count=24, radius=r, location=loc)
    o = bpy.context.object; smooth(o)
    return adopt(o, m)

def torus(R, r, loc, m, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_torus_add(major_radius=R, minor_radius=r, major_segments=128, minor_segments=24, location=loc, rotation=rot)
    o = bpy.context.object; smooth(o)
    return adopt(o, m)

def cable(points, r, m):
    cu = bpy.data.curves.new('cable', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = r; cu.bevel_resolution = 6; cu.use_fill_caps = True
    sp = cu.splines.new('BEZIER'); sp.bezier_points.add(len(points) - 1)
    for bp, p in zip(sp.bezier_points, points):
        bp.co = p; bp.handle_left_type = bp.handle_right_type = 'AUTO'
    o = bpy.data.objects.new('cable', cu); bpy.context.collection.objects.link(o)
    return adopt(o, m)

def text(s, size, loc, m, depth=0.05):
    cu = bpy.data.curves.new('text', 'FONT'); cu.body = s; cu.size = size; cu.extrude = depth; cu.bevel_depth = size * 0.018
    cu.align_x = cu.align_y = 'CENTER'
    o = bpy.data.objects.new('text', cu); bpy.context.collection.objects.link(o)
    o.location, o.rotation_euler = loc, (rad(90), 0, 0)
    return adopt(o, m)

def gear(r, teeth, t, loc, m):
    pts = []
    for i in range(teeth):
        for k, rr in ((0, 0.82), (0.18, 1), (0.48, 1), (0.66, 0.82)):
            a = (i + k) / teeth * math.tau
            pts.append((r * rr * math.cos(a), r * rr * math.sin(a)))
    bm = bmesh.new()
    face = bm.faces.new([bm.verts.new((x, t / 2, z)) for x, z in pts])
    ext = bmesh.ops.extrude_face_region(bm, geom=[face])
    bmesh.ops.translate(bm, vec=(0, -t, 0), verts=[v for v in ext['geom'] if isinstance(v, bmesh.types.BMVert)])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new('gear'); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new('gear', me); bpy.context.collection.objects.link(o); o.location = loc
    mod = o.modifiers.new('bevel', 'BEVEL'); mod.width = 0.03; mod.segments = 3; mod.limit_method = 'ANGLE'
    adopt(o, m)
    cyl(r * 0.34, t + 0.06, loc, BLACK, (rad(90), 0, 0))
    torus(r * 0.34, 0.03, (loc[0], loc[1] - t / 2 - 0.04, loc[2]), CYAN, (rad(90), 0, 0))

# ---------------------------------------------------------------- the six models
def frontend():
    slab(4.6, 2.9, 0.18, (0, 0.3, 0.35), ALU, 0.18)
    slab(4.4, 2.7, 0.04, (0, 0.19, 0.35), SCREEN, 0.12)
    box(0.5, 0.18, 0.9, (0, 0.45, -1.35), ALU, 0.06)
    slab(1.9, 0.12, 0.9, (0, 0.35, -1.82), ALU, 0.05)
    for i, m in enumerate((PINK, COPPER, GREEN)): ball(0.055, (-2.0 + i * 0.19, 0.14, 1.52), m)
    slab(4.1, 0.03, 0.02, (0, 0.14, 1.34), VIOLET, 0.01)
    # floating glass panels in front of the screen
    with part('bob'):
        slab(1.7, 1.9, 0.07, (-1.45, -0.55, 0.1), GLASS, 0.14)
        for i, (w, m) in enumerate(((1.2, CYAN), (0.9, WHITE), (1.3, WHITE), (0.7, VIOLET), (1.05, WHITE))):
            slab(w, 0.1, 0.05, (-2.1 + w / 2, -0.64, 0.75 - i * 0.3), m, 0.045)
    with part('bob'):
        slab(1.9, 1.15, 0.07, (1.35, -0.9, 0.75), GLASS, 0.12)
        for i, h in enumerate((0.3, 0.55, 0.42, 0.8, 0.66)):
            with part('grow', (0.72 + i * 0.31, -0.98, 0.3)):
                slab(0.2, h, 0.1, (0.72 + i * 0.31, -0.98, 0.3 + h / 2), (CYAN, VIOLET)[i % 2], 0.05)
    with part('bob'):
        slab(1.55, 0.55, 0.2, (0.95, -1.15, -0.55), VIOLET, 0.27)
        ball(0.2, (1.42, -1.3, -0.55), WHITE)
    with part('bob'):
        text('</>', 0.85, (-0.05, -1.1, 0.25), CYAN, 0.09)

def backend():
    box(2.7, 1.9, 0.22, (0, 0, 1.75), GRAPHITE, 0.08); box(2.7, 1.9, 0.22, (0, 0, -1.75), GRAPHITE, 0.08)
    for x in (-1.28, 1.28):
        for y in (-0.86, 0.86): box(0.14, 0.14, 3.4, (x, y, 0), ALU, 0.03)
    random.seed(4)
    for i in range(6):
        z = -1.35 + i * 0.54
        box(2.36, 1.66, 0.44, (0, 0, z), BLACK, 0.05)
        box(2.3, 0.05, 0.38, (0, -0.85, z), GRAPHITE, 0.02)
        for j in range(3): ball(0.042, (-0.98 + j * 0.15, -0.89, z), random.choice((GREEN, CYAN, GREEN, PINK)))
        for j in range(5):
            box(0.21, 0.04, 0.27, (-0.35 + j * 0.25, -0.89, z), ALU, 0.015)
            box(0.13, 0.02, 0.025, (-0.35 + j * 0.25, -0.915, z - 0.08), CYAN, 0)
        box(0.05, 0.08, 0.3, (1.03, -0.9, z), CHROME, 0.02)
    for k, (m, x) in enumerate(((CYAN, 1.3), (VIOLET, 1.3), (PINK, -1.3))):
        s = 1 if x > 0 else -1
        cable([(x * 0.9, 0.2, 1.0 - k * 0.7), (s * 1.95, -0.3, 0.6 - k * 0.7), (s * 2.0, 0.2, -1.0 - k * 0.3), (s * 1.0, 0.6, -1.85)], 0.055, m)
    with part('spin', (-1.95, -0.75, 1.25)):
        gear(0.62, 12, 0.2, (-1.95, -0.75, 1.25), CHROME)
    with part('unspin', (-2.3, -0.75, 0.3)):
        gear(0.42, 9, 0.2, (-2.3, -0.75, 0.3), COPPER)

def devops():
    # cloud: overlapping spheres fused into one smooth surface
    parts = []
    for x, z, r in ((-1.15, 1.0, 0.55), (-0.45, 1.3, 0.8), (0.45, 1.38, 0.72), (1.15, 1.02, 0.52), (0, 0.92, 0.7)):
        bpy.ops.mesh.primitive_uv_sphere_add(segments=48, ring_count=24, radius=r, location=(x, 0.1, z)); parts.append(bpy.context.object)
    for o in parts: o.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]; bpy.ops.object.join()
    cloud = bpy.context.object
    mod = cloud.modifiers.new('remesh', 'REMESH'); mod.mode = 'VOXEL'; mod.voxel_size = 0.045; mod.use_smooth_shade = True
    mod = cloud.modifiers.new('soft', 'SMOOTH'); mod.iterations = 8; mod.factor = 0.6
    with part('float'):
        adopt(cloud, mat('cloud', 'd5dcff', 0.1, 0.22, glow=0.06, coat=1.0))
    def container(x, y, z, m):
        box(1.3, 0.8, 0.68, (x, y, z), m, 0.03)
        for j in range(9):
            box(0.06, 0.05, 0.52, (x - 0.52 + j * 0.13, y - 0.41, z), m, 0.015)
        for dz in (-0.31, 0.31): box(1.34, 0.84, 0.07, (x, y, z + dz), ALU, 0.015)
        ball(0.04, (x + 0.55, y - 0.45, z + 0.2), GREEN)
    container(-1.4, 0, -1.55, BLUE); container(0, 0, -1.55, PURPLE); container(1.4, 0, -1.55, BLUE)
    container(-0.7, 0, -0.84, PURPLE); container(0.7, 0, -0.84, BLUE)
    for x, m in ((-1.4, CYAN), (1.4, VIOLET)):
        cable([(x, -0.1, -1.2), (x * 1.25, -0.2, -0.2), (x * 0.85, -0.1, 0.75)], 0.04, m)
        ball(0.11, (x * 1.25, -0.2, -0.2), m)
    # continuous delivery loop
    with part('bob'):
        torus(0.36, 0.07, (-0.34, -0.95, 0.45), CYAN, (rad(90), 0, 0)); torus(0.36, 0.07, (0.34, -0.95, 0.45), VIOLET, (rad(90), 0, 0))

def database():
    for i in range(3):
        z = -1.2 + i * 1.02
        cyl(1.35, 0.82, (0, 0, z), GRAPHITE, bevel=0.12)
        torus(1.355, 0.035, (0, 0, z - 0.14), (CYAN, VIOLET, CYAN)[i])
        cyl(1.1, 0.06, (0, 0, z + 0.43), ALU, bevel=0.02)
        for j in range(3):
            a = rad(-108 + j * 9)
            ball(0.05, (1.36 * math.cos(a), 1.36 * math.sin(a), z + 0.14), GREEN)
    torus(2.05, 0.022, (0, 0, -0.2), VIOLET, (rad(14), rad(-10), 0))
    torus(2.35, 0.014, (0, 0, 0.1), CYAN, (rad(-16), rad(12), 0))
    random.seed(7)
    for i in range(9):
        a = i / 9 * math.tau + 0.3
        p = (2.15 * math.cos(a), 2.15 * math.sin(a) * 0.7, random.uniform(-1.1, 1.4))
        with part('turn'):
            box(0.25, 0.25, 0.25, p, (CYAN, GLASS, VIOLET)[i % 3], 0.06, (random.random(), random.random(), random.random()))
    cable([(-1.3, -0.3, -1.3), (-1.9, -0.8, -0.6), (-1.75, -0.7, 0.6), (-1.0, -0.5, 1.3)], 0.045, PINK)

def mobile():
    slab(2.1, 4.1, 0.26, (0, 0, 0), CHROME, 0.34)
    slab(1.96, 3.96, 0.04, (0, -0.135, 0), BLACK, 0.29)
    slab(1.84, 3.82, 0.02, (0, -0.16, 0), SCREEN, 0.24)
    slab(0.62, 0.16, 0.03, (0, -0.18, 1.72), BLACK, 0.078)
    for z in (0.75, 0.3): box(0.06, 0.14, 0.34, (-1.08, 0, z), ALU, 0.025)
    slab(1.55, 0.85, 0.07, (0, -0.24, 0.98), VIOLET, 0.16)
    slab(0.9, 0.09, 0.02, (-0.2, -0.29, 1.15), WHITE, 0.04); slab(0.6, 0.07, 0.02, (-0.35, -0.29, 0.92), WHITE, 0.03)
    icons = (CYAN, PINK, GREEN, COPPER, BLUE, CYAN, VIOLET, GREEN, PINK)
    for i, m in enumerate(icons):
        slab(0.4, 0.4, 0.09, (-0.55 + (i % 3) * 0.55, -0.23, 0.12 - (i // 3) * 0.55), m, 0.11)
    slab(1.55, 0.34, 0.06, (0, -0.23, -1.58), GLASS, 0.16)
    # notifications lifting off the screen
    with part('bob'):
        slab(1.5, 0.55, 0.09, (1.45, -0.9, 0.75), GLASS, 0.18); ball(0.14, (0.93, -0.98, 0.75), PINK)
        slab(0.75, 0.08, 0.03, (1.6, -0.97, 0.84), WHITE, 0.035); slab(0.55, 0.07, 0.03, (1.5, -0.97, 0.66), CYAN, 0.03)
    with part('bob'):
        slab(0.72, 0.72, 0.2, (-1.55, -0.8, -0.55), BLUE, 0.2); text('✓', 0.55, (-1.55, -0.93, -0.55), WHITE, 0.04)
    torus(2.3, 0.018, (0, 0.2, 0), CYAN, (rad(62), rad(-18), 0))

def ai():
    tilt = bpy.data.objects.new('tilt', None); bpy.context.collection.objects.link(tilt); tilt.parent = ROOT
    before = set(bpy.data.objects)
    box(3.7, 3.7, 0.16, (0, 0, -1.1), mat('pcb', '14163a', 0.3, 0.35, coat=0.5), 0.06)
    box(2.0, 2.0, 0.22, (0, 0, -0.9), GRAPHITE, 0.07)
    box(1.45, 1.45, 0.16, (0, 0, -0.72), CHROME, 0.06)
    box(1.05, 1.05, 0.05, (0, 0, -0.62), BLACK, 0.02)
    t = text('AI', 0.62, (0, 0, -0.57), CYAN, 0.03); t.rotation_euler = (0, 0, 0)
    for i in range(9):
        o = -0.8 + i * 0.2
        for x, y, w, d in ((o, -1.12, 0.09, 0.26), (o, 1.12, 0.09, 0.26), (-1.12, o, 0.26, 0.09), (1.12, o, 0.26, 0.09)):
            box(w, d, 0.07, (x, y, -0.98), COPPER, 0.015)
    random.seed(2)
    for side in range(4):
        for i in range(6):
            o = -0.75 + i * 0.3
            end = random.uniform(1.5, 1.72); bend = o * 1.45
            pts = [(o, 1.25), (o, 1.36), (bend, end - 0.06), (bend, end)]
            pts = [[(x, y), (x, -y), (y, x), (-y, x)][side] for x, y in pts]
            m = (CYAN, VIOLET)[(i + side) % 2]
            for a, b in zip(pts, pts[1:]):
                d = Vector((b[0] - a[0], b[1] - a[1], 0))
                box(d.length + 0.025, 0.028, 0.018, ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, -1.01), m, 0, (0, 0, math.atan2(d.y, d.x)))
            ball(0.055, (pts[-1][0], pts[-1][1], -1.0), m)
    for o in set(bpy.data.objects) - before: o.parent = tilt
    tilt.rotation_euler = (rad(20), 0, rad(45)); tilt.location.z = -0.15
    # neural network hovering above the chip
    with part('float'):
      layers = [[(x, 0, z) for z in zs] for x, zs in ((-1.35, (0.45, 1.05, 1.65)), (0, (0.25, 0.8, 1.35, 1.9)), (1.35, (0.75, 1.4)))]
      for a, b in zip(layers, layers[1:]):
          for p in a:
              for q in b: cable([p, q], 0.011, VIOLET)
      for n, layer in enumerate(layers):
          for p in layer:
              ball(0.15, p, (CYAN, GLASS, GREEN)[n]); torus(0.21, 0.016, p, CHROME, (rad(90), 0, 0))

# ---------------------------------------------------------------- render
MODELS = [frontend, backend, devops, database, mobile, ai]   # same order as the cards on the page

def setup():
    global ROOT
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    materials()
    ROOT = bpy.data.objects.new('root', None); s.collection.objects.link(ROOT)
    s.render.engine = 'CYCLES'; s.cycles.samples = SAMPLES; s.cycles.use_denoising = True; s.cycles.use_adaptive_sampling = True
    s.render.film_transparent = True; s.cycles.film_transparent_glass = True
    s.render.resolution_x = s.render.resolution_y = SIZE
    s.render.image_settings.file_format = 'WEBP'; s.render.image_settings.color_mode = 'RGBA'; s.render.image_settings.quality = 82
    s.render.use_persistent_data = True
    s.view_settings.view_transform = 'Standard'; s.view_settings.look = 'None'
    w = bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True
    bg = w.node_tree.nodes['Background']; bg.inputs[0].default_value = (0.05, 0.05, 0.12, 1); bg.inputs[1].default_value = 1.0
    for loc, color, power, size in (((-5, -6, 6), (1, 1, 1), 650, 4), ((6, -3, 1), (0.15, 0.6, 1), 450, 3),
                                    ((-5, 3, 2), (0.6, 0.2, 1), 600, 3), ((2, 5, 5), (0.7, 0.75, 1), 500, 3),
                                    ((3, -7, -1), (1, 0.85, 0.95), 120, 6)):
        l = bpy.data.lights.new('l', 'AREA'); l.color, l.energy, l.size = color, power, size
        o = bpy.data.objects.new('l', l); s.collection.objects.link(o); o.location = loc
        o.rotation_euler = (-Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    cam = bpy.data.cameras.new('c'); cam.lens = 75
    c = bpy.data.objects.new('c', cam); s.collection.objects.link(c); s.camera = c
    c.location = (0, -13.2, 3.4)
    c.rotation_euler = (-c.location).to_track_quat('-Z', 'Y').to_euler()
    return s

if __name__ == '__main__':
    only = [int(x) for x in __import__('os').environ.get('ONLY', '0 1 2 3 4 5').split()]
    for n in only:
        s = setup(); MODELS[n]()
        for f in range(FRAMES):
            # swing from one side to the other, so screens and fronts stay visible
            k = f / (FRAMES - 1) if FRAMES > 1 else 0.3
            ROOT.rotation_euler = (0, 0, rad(-42 + 84 * k))
            s.render.filepath = f'{OUT}/{n}-{f:02d}.webp'
            bpy.ops.render.render(write_still=True)
        print('DONE', n, flush=True)
