"""The Agentix story: one product assembled on a desk, one delivery stage at a time, rendered as scroll frames.
Run: blender -b --factory-startup -P scripts/render-agentix-story.py -- <texturedir> <outdir> [width] [samples]
     FRAMES="0 24 48" renders only those frames. story.json (label anchors per frame) is always written.
"""
import bpy, bmesh, json, math, os, random, sys
from mathutils import Vector
from bpy_extras.object_utils import world_to_camera_view

argv = sys.argv[sys.argv.index('--') + 1:]
TEX, OUT = argv[0], argv[1]
WIDTH, SAMPLES = (int(a) for a in (argv[2:] + ['1200', '40'][len(argv) - 2:]))
PER, STAGES = 24, 6
rad = math.radians

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene

def lin(c): return [(int(c[i:i + 2], 16) / 255) ** 2.2 for i in (0, 2, 4)] + [1]

def mat(name, color, metal=0.0, rough=0.45, glow=0.0, glass=0.0, coat=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    for key, val in (('Base Color', lin(color)), ('Metallic', metal), ('Roughness', rough), ('Emission Color', lin(color)),
                     ('Emission Strength', glow), ('Transmission Weight', glass), ('Coat Weight', coat)):
        b.inputs[key].default_value = val
    return m

textures = {}
def texmat(name, screen=False):
    key = (name, screen)
    if key not in textures:
        m = bpy.data.materials.new(name); m.use_nodes = True
        n = m.node_tree.nodes; b = n['Principled BSDF']
        t = n.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(f'{TEX}/{name}.png'); t.interpolation = 'Cubic'
        if screen:
            b.inputs['Base Color'].default_value = (0.004, 0.004, 0.006, 1); b.inputs['Roughness'].default_value = 0.25
            b.inputs['Specular IOR Level'].default_value = 0.15
            m.node_tree.links.new(t.outputs['Color'], b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = 0.92
        else:
            m.node_tree.links.new(t.outputs['Color'], b.inputs['Base Color']); b.inputs['Roughness'].default_value = 0.7
        textures[key] = m
    return textures[key]

WOOD = mat('wood', '4a2c1a', 0, 0.5, coat=0.05)
def wood_grain():
    n = WOOD.node_tree.nodes; l = WOOD.node_tree.links; b = n['Principled BSDF']
    co = n.new('ShaderNodeTexCoord'); mp = n.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (0.35, 5.5, 1)
    noise = n.new('ShaderNodeTexNoise'); noise.inputs['Scale'].default_value = 1.4; noise.inputs['Detail'].default_value = 9; noise.inputs['Distortion'].default_value = 0.6
    ramp = n.new('ShaderNodeValToRGB'); e = ramp.color_ramp.elements
    e[0].position, e[0].color = 0.38, lin('24140b'); e[1].position, e[1].color = 0.66, lin('6b4127')
    bump = n.new('ShaderNodeBump'); bump.inputs['Strength'].default_value = 0.08
    l.new(co.outputs['Object'], mp.inputs['Vector']); l.new(mp.outputs['Vector'], noise.inputs['Vector'])
    l.new(noise.outputs['Fac'], ramp.inputs['Fac']); l.new(ramp.outputs['Color'], b.inputs['Base Color'])
    l.new(noise.outputs['Fac'], bump.inputs['Height']); l.new(bump.outputs['Normal'], b.inputs['Normal'])
wood_grain()
ALU = mat('alu', 'b9bcc6', 1, 0.32); DARK = mat('dark', '15161c', 0.4, 0.35); BLACK = mat('black', '07080b', 0.2, 0.2, coat=0.6)
PAPER = mat('paper', 'f2eee4', 0, 0.8); CERAMIC = mat('ceramic', 'ece7dd', 0, 0.2, coat=0.8); COFFEE = mat('coffee', '2a1408', 0, 0.08)
BRASS = mat('brass', 'c8a25a', 1, 0.28); COVER = mat('cover', '1f2a44', 0, 0.55)
CYAN = mat('cyan', '35d6ff', 0, 0.3, glow=2.0); GREEN = mat('green', '34e89a', 0, 0.3, glow=1.4); VIOLET = mat('violet', '7c4dff', 0.2, 0.3, glow=0.9)
GLASS = mat('glass', 'cfe0ff', 0, 0.06, glass=0.95); OCEAN = mat('ocean', '12306e', 0.3, 0.25, coat=1.0); LAND = mat('land', '3fd0b0', 0, 0.4, glow=0.5)
WHITE = mat('white', 'ffffff', 0, 0.4, glow=0.6)

def link(o, parent=None, m=None):
    if o.name not in scene.collection.objects: scene.collection.objects.link(o)
    if m: o.data.materials.append(m)
    o.parent = parent
    return o

def group(loc=(0, 0, 0), rot=(0, 0, 0), parent=None):
    o = bpy.data.objects.new('group', None); scene.collection.objects.link(o)
    o.location, o.rotation_euler, o.parent = loc, rot, parent
    return o

def rounded(o, width, segments=3):
    for p in o.data.polygons: p.use_smooth = True
    mod = o.modifiers.new('bevel', 'BEVEL'); mod.width = width; mod.segments = segments; mod.limit_method = 'ANGLE'
    o.modifiers.new('normals', 'WEIGHTED_NORMAL')

def box(w, d, h, loc, m, parent=None, bevel=0.03, rot=(0, 0, 0)):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); bmesh.ops.scale(bm, vec=(w, d, h), verts=bm.verts)
    me = bpy.data.meshes.new('box'); bm.to_mesh(me); bm.free()
    o = link(bpy.data.objects.new('box', me), parent, m); o.location, o.rotation_euler = loc, rot
    if bevel: rounded(o, min(bevel, min(w, d, h) * 0.45))
    return o

def plane(w, h, loc, m, parent=None, rot=(0, 0, 0), flip=False):
    """Textured rectangle in the XY plane. flip: seen from below, with the picture's top at -Y (laptop lid)."""
    me = bpy.data.meshes.new('plane')
    v = [(-w / 2, -h / 2, 0), (w / 2, -h / 2, 0), (w / 2, h / 2, 0), (-w / 2, h / 2, 0)]
    uv = [(0, 0), (1, 0), (1, 1), (0, 1)]
    face = [0, 1, 2, 3]
    if flip: face, uv = [0, 3, 2, 1], [(0, 1), (0, 0), (1, 0), (1, 1)]
    me.from_pydata(v, [], [face])
    layer = me.uv_layers.new()
    for i, c in enumerate(uv): layer.data[i].uv = c
    o = link(bpy.data.objects.new('plane', me), parent, m); o.location, o.rotation_euler = loc, rot
    return o

def cyl(r, h, loc, m, parent=None, rot=(0, 0, 0), bevel=0.03, verts=64):
    bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=verts, radius1=r, radius2=r, depth=h)
    me = bpy.data.meshes.new('cyl'); bm.to_mesh(me); bm.free()
    o = link(bpy.data.objects.new('cyl', me), parent, m); o.location, o.rotation_euler = loc, rot
    if bevel: rounded(o, bevel)
    return o

def ball(r, loc, m, parent=None):
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=48, v_segments=24, radius=r)
    me = bpy.data.meshes.new('ball'); bm.to_mesh(me); bm.free()
    for p in me.polygons: p.use_smooth = True
    o = link(bpy.data.objects.new('ball', me), parent, m); o.location = loc
    return o

def torus(R, r, loc, m, parent=None, rot=(0, 0, 0)):
    cu = bpy.data.curves.new('ring', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = r
    sp = cu.splines.new('POLY'); sp.points.add(63)
    for i, p in enumerate(sp.points): p.co = (R * math.cos(i / 64 * math.tau), R * math.sin(i / 64 * math.tau), 0, 1)
    sp.use_cyclic_u = True
    o = link(bpy.data.objects.new('ring', cu), parent, m); o.location, o.rotation_euler = loc, rot
    return o

def cable(points, r, m, parent=None):
    cu = bpy.data.curves.new('cable', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = r
    sp = cu.splines.new('BEZIER'); sp.bezier_points.add(len(points) - 1)
    for bp, p in zip(sp.bezier_points, points): bp.co = p; bp.handle_left_type = bp.handle_right_type = 'AUTO'
    return link(bpy.data.objects.new('cable', cu), parent, m)

def text(s, size, loc, m, parent=None, rot=(0, 0, 0)):
    cu = bpy.data.curves.new('text', 'FONT'); cu.body = s; cu.size = size; cu.extrude = 0.008; cu.align_x = cu.align_y = 'CENTER'
    o = link(bpy.data.objects.new('text', cu), parent, m); o.location, o.rotation_euler = loc, rot
    return o

# ---------------------------------------------------------------- the desk and its props
cyl(5.6, 0.34, (0, 0, -0.17), WOOD, bevel=0.09, verts=160)
torus(5.62, 0.018, (0, 0, -0.17), VIOLET)
mug = group((-3.5, 2.5, 0))
cyl(0.42, 0.8, (0, 0, 0.4), CERAMIC, mug, bevel=0.07); cyl(0.36, 0.02, (0, 0, 0.805), COFFEE, mug, bevel=0)
torus(0.22, 0.065, (0.45, 0, 0.42), CERAMIC, mug, (rad(90), 0, 0))

# ---------------------------------------------------------------- stage 1: what the client says
notebook = group()
box(2.2, 2.9, 0.14, (0, 0, 0.07), COVER, notebook, 0.05); box(2.06, 2.76, 0.06, (0.03, 0, 0.16), PAPER, notebook, 0.01)
for i in range(9): box(1.55 - (i % 3) * 0.3, 0.025, 0.004, (-0.1 - (i % 3) * 0.15, 1.0 - i * 0.24, 0.193), DARK, notebook, 0)
pen = group()
cyl(0.065, 1.7, (0, 0, 0.07), DARK, pen, (rad(90), 0, 0)); cyl(0.068, 0.35, (0, 0.7, 0.07), BRASS, pen, (rad(90), 0, 0))
notes = []
for name, c in (('note1', 'ffd95e'), ('note2', 'ff9ec4'), ('note3', '8fd8ff')):
    g = group(); box(1.05, 1.05, 0.04, (0, 0, 0.02), mat(name + 'p', c, 0, 0.75), g, 0.008); plane(1.0, 1.0, (0, 0, 0.042), texmat(name), g)
    notes.append(g)
def handset(screen):
    g = group()
    box(1.12, 2.3, 0.11, (0, 0, 0.055), DARK, g, 0.055); plane(1.0, 2.0, (0, -0.02, 0.112), texmat(screen, True), g)
    box(0.3, 0.07, 0.01, (0, 1.06, 0.112), BLACK, g, 0)
    return g
chat = handset('chat')

# ---------------------------------------------------------------- stage 2: written down
def sheet(name, w, h):
    g = group(); box(w, h, 0.025, (0, 0, 0.013), PAPER, g, 0.004); plane(w - 0.04, h - 0.04, (0, 0, 0.027), texmat(name), g)
    return g
spec, plan, model = sheet('spec', 2.3, 2.97), sheet('plan', 2.1, 2.72), sheet('blueprint', 3.0, 2.18)

# ---------------------------------------------------------------- stage 3: designs
designs = []
for name in ('design1', 'design2', 'design3'):
    g = group(); box(1.22, 0.07, 2.36, (0, 0, 0), DARK, g, 0.03); plane(1.12, 2.24, (0, -0.037, 0), texmat(name, True), g, (rad(90), 0, 0))
    designs.append(g)

# ---------------------------------------------------------------- stage 4: the build
laptop = group()
box(4.0, 2.7, 0.14, (0, 0, 0.07), ALU, laptop, 0.06)
box(3.6, 1.35, 0.012, (0, 0.34, 0.142), DARK, laptop, 0.004)
for r in range(5):
    for c in range(14):
        box(0.21, 0.21, 0.03, (-1.66 + c * 0.255, 0.86 - r * 0.255, 0.155), BLACK, laptop, 0.012)
box(1.3, 0.78, 0.008, (0, -0.83, 0.143), mat('pad', '9a9ea8', 1, 0.45), laptop, 0.002)
hinge = group((0, 1.3, 0.17), parent=laptop)
box(4.0, 2.6, 0.08, (0, -1.3, 0.04), ALU, hinge, 0.035)
box(3.92, 2.52, 0.01, (0, -1.3, -0.004), BLACK, hinge, 0)
screen = plane(3.74, 2.34, (0, -1.3, -0.011), texmat('code0', True), hinge, flip=True)
chips = []
for label in ('Claude Code', 'Codex', 'Build lane'):
    g = group()
    box(1.35, 0.14, 0.5, (0, 0, 0), mat('chip' + label, '2a2060', 0.3, 0.2, coat=1), g, 0.07)
    box(1.37, 0.1, 0.05, (0, 0, -0.27), CYAN, g, 0.02)
    text(label, 0.2, (0, -0.08, 0.01), WHITE, g, (rad(90), 0, 0))
    chips.append(g)

# ---------------------------------------------------------------- stage 5: the checks
scan = group()
box(0.07, 0.07, 2.9, (0, -1.5, 1.55), GREEN, scan, 0.02); box(0.07, 0.07, 2.9, (0, 1.6, 1.55), GREEN, scan, 0.02); box(0.07, 3.17, 0.07, (0, 0.05, 3.0), GREEN, scan, 0.02)
checks = []
for i in range(4):
    g = group()
    cyl(0.34, 0.12, (0, 0, 0), mat(f'ok{i}', '1fbf75', 0.3, 0.25, glow=0.35, coat=1), g, (rad(90), 0, 0), 0.04)
    cable([(-0.15, -0.08, 0.0), (-0.04, -0.08, -0.11)], 0.035, WHITE, g); cable([(-0.04, -0.08, -0.11), (0.17, -0.08, 0.12)], 0.035, WHITE, g)
    checks.append(g)

# ---------------------------------------------------------------- stage 6: in people's hands
live_phone = handset('phone_live')
globe = group()
cyl(0.55, 0.12, (0, 0, 0.06), BRASS, globe); cyl(0.05, 0.5, (0, 0, 0.35), BRASS, globe)
earth = group((0, 0, 1.45), parent=globe)
ball(0.95, (0, 0, 0), OCEAN, earth)
random.seed(9)
def on_globe(lat, lon, r=0.955):
    return (r * math.cos(rad(lat)) * math.cos(rad(lon)), r * math.cos(rad(lat)) * math.sin(rad(lon)), r * math.sin(rad(lat)))
for clat, clon, n in ((20, 70, 70), (48, 5, 45), (40, -95, 70), (-10, -55, 40), (5, 20, 55), (-25, 135, 30)):
    for _ in range(n): ball(0.03, on_globe(clat + random.gauss(0, 9), clon + random.gauss(0, 13)), LAND, earth)
cities = [(10, 76), (25, 55), (51, 0), (40, -74), (-33, 151)]
for lat, lon in cities[1:]:
    a, b = Vector(on_globe(*cities[0])), Vector(on_globe(lat, lon))
    cable([a, (a + b).normalized() * 1.45, b], 0.014, CYAN, earth)
for c in cities: ball(0.06, on_globe(*c, r=0.99), WHITE, earth)
parcel = group()
box(1.7, 1.15, 0.6, (0, 0, 0.3), mat('kraft', 'b08050', 0, 0.75), parcel, 0.04)
box(0.3, 1.17, 0.012, (-0.45, 0, 0.603), mat('tape', 'd9c9a0', 0, 0.3), parcel, 0.002)
plane(1.0, 0.5, (0.25, 0, 0.607), texmat('tag'), parcel)

# ---------------------------------------------------------------- choreography
def clamp(x): return max(0.0, min(1.0, x))
def ease(x): x = clamp(x); return x * x * (3 - 2 * x)
def settle(x): x = clamp(x); return 1 + 2.2 * (x - 1) ** 3 + 1.2 * (x - 1) ** 2  # a small overshoot on landing
def mix(a, b, k): return tuple(x + (y - x) * k for x, y in zip(a, b))

def show(o, visible):
    o.hide_render = o.hide_viewport = not visible
    for c in o.children: show(c, visible)

def place(o, T, start, poses, dur=0.42, drop=4.5):
    """poses: [(time, location, rotation_degrees)]. The object lands at `start` and then moves between poses."""
    show(o, T > start)
    loc, rot = poses[0][1], poses[0][2]
    for when, to_loc, to_rot in poses[1:]:
        k = ease((T - when) / 0.5); loc, rot = mix(loc, to_loc, k), mix(rot, to_rot, k)
    k = settle((T - start) / dur)
    o.location = (loc[0], loc[1], loc[2] + (1 - k) * drop)
    o.rotation_euler = tuple(rad(r + (1 - clamp(k)) * s) for r, s in zip(rot, (14, -10, 40)))

def state(T):
    # stage 0: what the client says ------------------------------------------------
    place(notebook, T, -1, [(0, (-0.5, 0.0, 0), (0, 0, 6)), (0.95, (-3.7, 0.9, 0), (0, 0, 20))])
    place(pen, T, -1, [(0, (1.05, -0.5, 0.0), (0, 0, -24)), (0.95, (-2.35, 0.3, 0), (0, 0, 14))])
    place(chat, T, 0.08, [(0, (2.0, -0.1, 0), (0, 0, -12)), (0.95, (-3.6, -2.4, 0), (0, 0, 24))])
    for i, (first, later) in enumerate((((-2.5, -0.9, 0.02), (-1.6, -3.2, 0.02)), ((-1.5, 2.3, 0.02), (-2.1, 2.3, 0.02)), ((1.0, 2.2, 0.02), (-0.3, -3.5, 0.02)))):
        place(notes[i], T, 0.22 + i * 0.13, [(0, first, (0, 0, (-14, 9, -6)[i])), (0.95, later, (0, 0, (10, -8, 4)[i]))])
    # stage 1: written down --------------------------------------------------------
    place(spec, T, 1.08, [(0, (-0.2, -0.3, 0.02), (0, 0, -3)), (2.95, (-3.0, -0.6, 0.19), (0, 0, 14))])
    place(plan, T, 1.24, [(0, (2.4, -0.5, 0.0), (0, 0, -11)), (2.95, (3.4, 0.7, 0.0), (0, 0, -20))])
    place(model, T, 1.40, [(0, (0.6, 2.4, 0.0), (0, 0, 4)), (2.95, (-1.7, 2.9, 0.0), (0, 0, 9))])
    # stage 2: designs stand up over the paper, then stream into the laptop screen ---
    for i, g in enumerate(designs):
        start, fly = 2.06 + i * 0.14, ease((T - 3.42 - i * 0.07) / 0.4)
        k = settle((T - start) / 0.45)
        home, turn = ((-1.75, -0.2, 2.0), (0.05, 0.25, 2.2), (1.85, -0.2, 2.0))[i], (13, 0, -13)[i]
        g.location = mix((home[0], home[1], home[2] - (1 - k) * 2.2), (0, 1.55, 1.45), fly)
        g.rotation_euler = (rad(-6), 0, rad(turn * (1 - fly)))
        g.scale = (clamp(k) * (1 - fly * 0.8),) * 3
        show(g, start < T and fly < 0.98)
    # stage 3: the laptop arrives, opens, and the code is written -------------------
    place(laptop, T, 3.02, [(0, (0, 0.1, 0.0), (0, 0, 0))], 0.4, 5)
    hinge.rotation_euler = (rad(-104 * ease((T - 3.22) / 0.38)), 0, 0)
    if T < 4.02: name = f'code{min(4, int(clamp((T - 3.5) / 0.45) * 4.99))}'
    elif T < 5.04: name = f'test{min(3, int(clamp((T - 4.2) / 0.5) * 3.99))}'
    else: name = 'live'
    screen.data.materials[0] = texmat(name, True)
    for i, g in enumerate(chips):
        start, leave = 3.36 + i * 0.12, ease((T - 4.0 - i * 0.05) / 0.3)
        k = settle((T - start) / 0.4)
        home = ((-2.75, -0.2, 1.75), (2.75, -0.1, 2.15), (2.55, -1.4, 0.85))[i]
        g.location = (home[0] * (1 + (1 - k) * 0.9 + leave), home[1], home[2] + (1 - k) * 1.5 + leave * 3)
        g.rotation_euler = (0, 0, rad((12, -12, -16)[i]))
        g.scale = (clamp(k) * (1 - leave),) * 3
        show(g, start < T and leave < 0.98)
    # stage 4: a scan passes over the build and the checks come up green -----------
    sweep = clamp((T - 4.08) / 0.62)
    scan.location = (-2.5 + 5.0 * ease(sweep), 0, 0); show(scan, 0.0 < sweep < 1.0)
    for i, g in enumerate(checks):
        start, leave = 4.26 + i * 0.13, ease((T - 5.0) / 0.3)
        k = settle((T - start) / 0.32)
        g.location = ((-2.75, -2.55, 2.55, 2.75)[i], (-0.4, -1.3, -1.3, -0.4)[i], (2.35, 1.0, 1.0, 2.35)[i] + leave * 3)
        g.scale = (max(0.001, k) * (1 - leave),) * 3
        show(g, start < T and leave < 0.98)
    # stage 5: released ------------------------------------------------------------
    k = settle((T - 5.06) / 0.45)
    live_phone.location = (2.5, -1.7, 1.2 + (1 - k) * 4); live_phone.rotation_euler = (rad(76), 0, rad(-18)); show(live_phone, T > 5.06)
    place(globe, T, 5.2, [(0, (3.45, 1.9, 0), (0, 0, 0))])
    earth.rotation_euler = (rad(-8), 0, rad(-160 + (T - 5) * 45))
    place(parcel, T, 5.34, [(0, (0.55, -2.85, 0), (0, 0, 14))])

# what each stage's two labels point at
anchors = [
    lambda: [chat.location + Vector((0, 0.5, 0.2)), notes[1].location + Vector((0, 0.2, 0.1))],
    lambda: [spec.location + Vector((-0.5, 0.6, 0.1)), model.location + Vector((0.7, 0.2, 0.1))],
    lambda: [designs[0].location + Vector((-0.4, 0, 0.8)), designs[2].location + Vector((0.4, 0, 0.3))],
    lambda: [chips[0].location + Vector((0, 0, 0.3)), chips[1].location + Vector((0, 0, 0.3))],
    lambda: [Vector((-0.9, 1.55, 1.8)), checks[3].location + Vector((0, 0, 0.3))],
    lambda: [live_phone.location + Vector((0.3, 0, 0.9)), Vector((3.45, 1.9, 2.4))],
]

# ---------------------------------------------------------------- camera, light, render
scene.render.engine = 'CYCLES'; scene.cycles.samples = SAMPLES; scene.cycles.use_denoising = True; scene.cycles.use_adaptive_sampling = True
scene.render.film_transparent = True; scene.cycles.film_transparent_glass = True
scene.render.resolution_x, scene.render.resolution_y = WIDTH, WIDTH * 3 // 4
scene.render.image_settings.file_format = 'WEBP'; scene.render.image_settings.color_mode = 'RGBA'; scene.render.image_settings.quality = 78
scene.render.use_persistent_data = True
scene.view_settings.view_transform = 'Standard'
w = bpy.data.worlds.new('w'); scene.world = w; w.use_nodes = True
bg = w.node_tree.nodes['Background']; bg.inputs[0].default_value = (0.09, 0.09, 0.16, 1)
for loc, color, power, size in (((-7, -3, 7), (1.0, 0.82, 0.62), 850, 3.5), ((7, -4, 4), (0.55, 0.68, 1.0), 350, 5),
                                ((2, 7, 5), (0.55, 0.3, 1.0), 380, 4), ((0, -2, 9), (1, 0.95, 0.9), 220, 8)):
    l = bpy.data.lights.new('l', 'AREA'); l.color, l.energy, l.size = color, power, size
    o = link(bpy.data.objects.new('l', l)); o.location = loc
    o.rotation_euler = (-Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
cam_data = bpy.data.cameras.new('c'); cam_data.lens = 58
cam = link(bpy.data.objects.new('c', cam_data)); scene.camera = cam

def view(T):
    a = rad(-15 + 30 * ease(T / STAGES))
    height = 40 - 12 * ease((T - 2) / 1.5)  # looking down at the paperwork, then lower to face the screen
    dist = 19.6 - 1.4 * ease((T - 2.8) / 1.0)
    target = Vector((0, 0, -0.15 + 0.8 * ease((T - 2) / 1.5)))
    cam.location = target + Vector((dist * math.cos(rad(height)) * math.sin(a), -dist * math.cos(rad(height)) * math.cos(a), dist * math.sin(rad(height))))
    cam.rotation_euler = (target - cam.location).to_track_quat('-Z', 'Y').to_euler()

total = PER * STAGES
# inside a stage the pieces arrive over the first frames; the last frame of each stage is its finished picture
times = [s + (f + 1) / PER * 0.999 for s in range(STAGES) for f in range(PER)]
only = [int(x) for x in os.environ.get('FRAMES', '').split()] or range(total)
points = []
for f, T in enumerate(times):
    state(T); view(T); bpy.context.view_layer.update()
    s = min(STAGES - 1, int(T))
    points.append([[round(p.x, 4), round(1 - p.y, 4)] for p in (world_to_camera_view(scene, cam, v) for v in anchors[s]())])
    if f in only:
        scene.render.filepath = f'{OUT}/s-{f:03d}.webp'
        bpy.ops.render.render(write_still=True)
        print('FRAME', f, flush=True)
with open(f'{OUT}/story.json', 'w') as out:
    json.dump({'per': PER, 'stages': STAGES, 'points': points}, out, separators=(',', ':'))
