"""Small 3D cursor objects and the agent robots. Run: blender -b --factory-startup -P scripts/render-cursors-and-bots.py -- <img dir>"""
import bpy, math, os, sys
from mathutils import Vector
here = os.path.dirname(os.path.abspath(__file__))
OUT = sys.argv[sys.argv.index('--') + 1]
# reuse the materials, shapes and studio lighting of the skill models
L = {'__name__': 'lib'}
exec(open(os.path.join(here, 'render-skill-models.py')).read(), L)
rad = math.radians

def star():
    for a in range(4):
        d = a * math.pi / 2
        L['cable']([(0, 0, 0), (math.sin(d) * 0.7, 0, math.cos(d) * 0.7), (math.sin(d) * 1.45, 0, math.cos(d) * 1.45)], 0.13, L['CYAN'])
    L['ball'](0.48, (0, -0.1, 0), L['CHROME'])

def arrow():
    pts = [(-1.0, 1.35), (-1.0, -0.95), (-0.38, -0.42), (0.08, -1.4), (0.62, -1.14), (0.15, -0.2), (0.95, -0.15)]
    import bmesh
    bm = bmesh.new(); face = bm.faces.new([bm.verts.new((x, 0.2, z)) for x, z in pts])
    ext = bmesh.ops.extrude_face_region(bm, geom=[face])
    bmesh.ops.translate(bm, vec=(0, -0.4, 0), verts=[v for v in ext['geom'] if isinstance(v, bmesh.types.BMVert)])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new('a'); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new('a', me); bpy.context.collection.objects.link(o)
    m = o.modifiers.new('b', 'BEVEL'); m.width = 0.12; m.segments = 5
    L['smooth'](o); o.modifiers.new('n', 'WEIGHTED_NORMAL'); L['adopt'](o, L['VIOLET_SOLID'])

def bot(body, eye):
    L['slab'](1.9, 1.45, 1.0, (0, 0, 0.55), body, 0.55)
    L['slab'](1.5, 0.9, 0.08, (0, -0.52, 0.55), L['BLACK'], 0.38)
    for x in (-0.33, 0.33): L['ball'](0.17, (x, -0.58, 0.6), eye)
    L['cyl'](0.05, 0.5, (0, 0, 1.45), L['CHROME']); L['ball'](0.17, (0, 0, 1.75), eye)
    for x in (-1.08, 1.08): L['cyl'](0.3, 0.22, (x, 0, 0.55), L['CHROME'], (0, rad(90), 0))
    L['slab'](1.2, 0.85, 0.75, (0, 0, -0.75), body, 0.3)
    L['ball'](0.15, (0, -0.4, -0.7), eye)
    for x in (-0.85, 0.85):
        L['cable']([(x * 0.7, 0, -0.45), (x * 1.15, -0.2, -0.7), (x * 1.1, -0.45, -1.1)], 0.11, L['CHROME'])
        L['ball'](0.17, (x * 1.1, -0.45, -1.15), body)

def gear():
    L['gear'](1.35, 10, 0.45, (0, 0, 0), L['CHROME'])

def cube():
    L['box'](1.7, 1.7, 1.7, (0, 0, 0), L['GLASS'], 0.3, (rad(35), rad(30), rad(45)))
    L['ball'](0.5, (0, 0, 0), L['CYAN'])

def chip():
    L['slab'](1.9, 1.9, 0.4, (0, 0, 0), L['GRAPHITE'], 0.3)
    L['slab'](1.15, 1.15, 0.1, (0, -0.25, 0), L['CHROME'], 0.18)
    L['text']('AI', 0.62, (0, -0.33, 0), L['VIOLET'], 0.04)
    for i in range(5):
        o = -0.6 + i * 0.3
        for x, z, w, h in ((o, 1.1, 0.12, 0.34), (o, -1.1, 0.12, 0.34), (1.1, o, 0.34, 0.12), (-1.1, o, 0.34, 0.12)):
            L['box'](w, 0.14, h, (x, 0, z), L['COPPER'], 0.04)

def rocket():
    before = set(bpy.data.objects)
    L['cyl'](0.55, 1.5, (0, 0, 0), L['WHITE'], bevel=0.25)
    bpy.ops.mesh.primitive_cone_add(vertices=96, radius1=0.55, depth=0.9, location=(0, 0, 1.18)); L['adopt'](bpy.context.object, L['PINK_SOLID'])
    L['torus'](0.22, 0.07, (0, -0.55, 0.25), L['CHROME'], (rad(90), 0, 0)); L['ball'](0.19, (0, -0.48, 0.25), L['CYAN'])
    for x in (-0.6, 0.6): L['box'](0.3, 0.16, 0.8, (x, 0, -0.7), L['VIOLET_SOLID'], 0.07, (0, rad(-x * 55), 0))
    bpy.ops.mesh.primitive_cone_add(vertices=48, radius1=0.32, depth=0.75, location=(0, 0, -1.2), rotation=(rad(180), 0, 0)); L['adopt'](bpy.context.object, L['COPPER_GLOW'])
    tilt = bpy.data.objects.new('t', None); bpy.context.collection.objects.link(tilt); tilt.parent = L['ROOT']
    for o in set(bpy.data.objects) - before - {tilt}: o.parent = tilt
    tilt.rotation_euler = (0, rad(-40), 0)

def wrench():
    L['torus'](0.55, 0.2, (-0.6, 0, 0.6), L['CHROME'], (rad(90), 0, 0))
    L['box'](0.4, 0.5, 0.45, (-1.0, 0, 1.0), L['BLACK'], 0.02, (0, rad(-45), 0))
    L['box'](0.42, 0.34, 1.9, (0.3, 0, -0.3), L['CHROME'], 0.16, (0, rad(-45), 0))
    L['box'](0.48, 0.42, 0.95, (0.65, 0, -0.65), L['BLUE'], 0.18, (0, rad(-45), 0))

def flag():
    L['cyl'](0.09, 2.6, (-0.7, 0, 0), L['CHROME'])
    L['ball'](0.18, (-0.7, 0, 1.38), L['CYAN'])
    L['slab'](1.6, 1.0, 0.16, (0.16, 0, 0.7), L['VIOLET_SOLID'], 0.16)
    L['text']('★', 0.6, (0.16, -0.14, 0.7), L['WHITE'], 0.03)
    L['cyl'](0.45, 0.18, (-0.7, 0, -1.35), L['GRAPHITE'])

def plane():
    import bmesh
    bm = bmesh.new()
    v = [bm.verts.new(p) for p in ((-1.5, 0, 1.25), (1.45, -0.1, 0.35), (-0.5, -0.55, -0.05), (-0.35, 0.1, -0.15), (-0.45, -0.1, -1.25))]
    for f in ((0, 1, 2), (0, 3, 1), (2, 1, 4), (4, 1, 3)): bm.faces.new([v[i] for i in f])
    me = bpy.data.meshes.new('p'); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new('p', me); bpy.context.collection.objects.link(o)
    m = o.modifiers.new('s', 'SOLIDIFY'); m.thickness = 0.09; o.modifiers.new('b', 'BEVEL').width = 0.02
    L['adopt'](o, L['CYAN_SOLID'])

def hand(closed):
    m = L['WHITE']
    L['slab'](1.25, 1.05, 0.55, (0, 0, -0.35), m, 0.45)
    for i, h in enumerate((0.95, 1.2, 1.15, 0.85)):
        x, length = -0.46 + i * 0.31, (0.32 if closed else h)
        L['cable']([(x, 0, 0.05), (x, -0.05 if closed else 0, 0.05 + length)], 0.145, m); L['ball'](0.145, (x, -0.05 if closed else 0, 0.05 + length), m)
    tip = (-0.55, -0.35, -0.2) if closed else (-1.15, -0.05, 0.15)
    L['cable']([(-0.5, -0.05, -0.55), tip], 0.17, m); L['ball'](0.17, tip, m)
    L['slab'](1.05, 0.42, 0.62, (0, 0, -1.08), L['VIOLET_SOLID'], 0.18)

def render(name, build, size, turn=18):
    s = L['setup']()
    L['VIOLET_SOLID'] = L['mat']('vs', '8a5cff', 0.35, 0.22, glow=0.25, coat=1.0)
    L['PINK_SOLID'] = L['mat']('ps', 'ff5fb8', 0.3, 0.25, glow=0.2, coat=1.0)
    L['CYAN_SOLID'] = L['mat']('cs', '45d8ff', 0.3, 0.2, glow=0.35, coat=1.0)
    L['COPPER_GLOW'] = L['mat']('cg', 'ffb347', 0, 0.4, glow=3.0)
    build()
    s.render.resolution_x = s.render.resolution_y = size
    s.cycles.samples = 40
    s.camera.data.lens = 145 if name.startswith('cur') else 130
    L['ROOT'].rotation_euler = (0, 0, rad(turn))
    s.render.filepath = f'{OUT}/{name}.webp'
    bpy.ops.render.render(write_still=True)

os.makedirs(OUT, exist_ok=True)

def turntables(frames=24, size=240):
    for name, eye in (('planner', 'CYAN'), ('coder', 'VIOLET'), ('reviewer', 'PINK'), ('tester', 'GREEN')):
        s = L['setup']()
        bot(L['WHITE'], L[eye])
        s.render.resolution_x = s.render.resolution_y = size
        s.cycles.samples = 24
        s.camera.data.lens = 130
        for f in range(frames):
            L['ROOT'].rotation_euler = (0, 0, rad(-45 + 90 * f / (frames - 1)))
            s.render.filepath = f'{OUT}/spin-{name}-{f:02d}.webp'
            bpy.ops.render.render(write_still=True)

if os.environ.get('SPIN'):
    turntables()
    print('DONE')
    sys.exit(0)
for name, fn in (('arrow', arrow), ('star', star), ('gear', gear), ('cube', cube), ('chip', chip), ('rocket', rocket), ('wrench', wrench),
                 ('flag', flag), ('plane', plane), ('hand', lambda: hand(False)), ('grab', lambda: hand(True))):
    render('cur-' + name, fn, 160)
render('cur-bot', lambda: bot(L['WHITE'], L['CYAN']), 160)
for name, eye, turn in (('planner', 'CYAN', 25), ('coder', 'VIOLET', -25), ('reviewer', 'PINK', 25), ('tester', 'GREEN', -25)):
    render('bot-' + name, lambda e=eye: bot(L['WHITE'], L[e]), 360, turn)
print('DONE')
