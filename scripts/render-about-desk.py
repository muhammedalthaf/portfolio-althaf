"""Models and renders the developer workstation in the About section.
Run: blender -b --factory-startup -P scripts/render-about-desk.py -- <outdir> [frames] [size] [samples]
"""
import bpy, importlib.util, math, random, sys
from pathlib import Path
from mathutils import Vector

spec = importlib.util.spec_from_file_location('kit', Path(__file__).with_name('render-skill-models.py'))
k = importlib.util.module_from_spec(spec); spec.loader.exec_module(k)
rad = math.radians
argv = sys.argv[sys.argv.index('--') + 1:] if __name__ == '__main__' else ['', '1']
OUT = argv[0]
FRAMES, k.SIZE, k.SAMPLES = (int(a) for a in (argv[1:] + ['36', '900', '64'][len(argv) - 1:]))

def desk():
    m = k
    top = m.mat('top', '3a2f6e', 0.3, 0.3, coat=0.6)
    floor = m.mat('floor', '171536', 0.3, 0.4, coat=0.4)
    leaf = m.mat('leaf', '2fd48a', 0, 0.45, coat=0.3)
    fabric = m.mat('fabric', '5b32c9', 0.1, 0.6)
    # floating round platform
    m.cyl(3.0, 0.34, (0, 0, -2.05), floor, bevel=0.14)
    m.torus(3.02, 0.035, (0, 0, -2.05), m.CYAN)
    m.torus(2.55, 0.015, (0, 0, -1.87), m.VIOLET)
    m.cyl(1.9, 0.25, (0, 0, -2.45), m.GRAPHITE, bevel=0.08)
    # desk
    m.box(4.3, 1.7, 0.16, (0, 0.35, -0.55), top, 0.06)
    for x in (-1.95, 1.95):
        m.box(0.14, 1.4, 1.3, (x, 0.35, -1.25), m.ALU, 0.04)
    m.box(4.1, 0.03, 0.03, (0, -0.51, -0.55), m.VIOLET, 0)
    # main monitor with code on it
    def monitor(x, y, z, w, h, turn, lines):
        rot = (0, 0, rad(turn)); c, s = math.cos(rad(turn)), math.sin(rad(turn))
        at = lambda u, v, d: (x + u * c - d * s, y + u * s + d * c, z + v)
        m.slab(w, h, 0.1, (x, y, z), m.ALU, 0.09, rot)
        m.slab(w - 0.12, h - 0.12, 0.03, at(0, 0, -0.06), m.SCREEN, 0.06, rot)
        random.seed(int(w * 10 + lines))
        for i in range(lines):
            u = -w / 2 + 0.22 + (0.16 if i % 3 else 0)
            v = h / 2 - 0.26 - i * (h - 0.45) / lines
            for colour in random.sample((m.CYAN, m.VIOLET, m.PINK, m.WHITE, m.GREEN), 2):
                length = random.uniform(0.18, (w - 0.8) / 2)
                m.slab(length, 0.065, 0.02, at(u + length / 2, v, -0.09), colour, 0.03, rot)
                u += length + 0.1
        m.box(0.14, 0.1, 0.5, at(0, -h / 2 - 0.12, 0.08), m.ALU, 0.03, rot)
        m.cyl(0.34, 0.05, (x, y + 0.08, -0.45), m.ALU, bevel=0.015)
    monitor(-0.35, 0.75, 0.72, 2.5, 1.55, 0, 9)
    monitor(1.55, 0.5, 0.55, 1.15, 1.25, -32, 6)
    # keyboard, mouse, mug
    m.box(1.5, 0.52, 0.09, (-0.35, -0.12, -0.42), m.BLACK, 0.035)
    for r in range(4):
        for i in range(12):
            m.box(0.09, 0.085, 0.04, (-0.98 + i * 0.115, -0.3 + r * 0.115, -0.36), (m.CYAN if (r, i) in ((2, 2), (1, 1), (1, 2), (1, 3)) else m.GRAPHITE), 0.012)
    m.box(0.22, 0.34, 0.11, (0.72, -0.14, -0.42), m.WHITE, 0.05)
    m.cyl(0.19, 0.4, (1.45, -0.12, -0.27), m.PINK if False else fabric, bevel=0.035)
    m.torus(0.12, 0.033, (1.66, -0.12, -0.27), fabric, (rad(90), 0, 0))
    for i in range(3):
        with m.part('steam', (1.45, -0.12, 0.05 + i * 0.16)):
            m.ball(0.045 - i * 0.008, (1.45 + 0.05 * (i % 2), -0.12, 0.05 + i * 0.16), m.GLASS)
    # plant
    m.cyl(0.24, 0.38, (-1.75, 0.35, -0.28), m.WHITE, bevel=0.05)
    random.seed(11)
    with m.part('sway', (-1.75, 0.35, -0.1)):
     for i in range(16):
        a, t = i * 2.4, random.uniform(0.25, 0.8)
        o = m.ball(0.17, (-1.75 + math.cos(a) * t * 0.32, 0.35 + math.sin(a) * t * 0.32, -0.02 + random.uniform(0, 0.55)), leaf)
        o.scale = (0.55, 0.3, 1.1); o.rotation_euler = (rad(random.uniform(-35, 35)), rad(random.uniform(-35, 35)), a)
    # chair, pushed back and to the side so the screens stay visible
    cx, cy = 1.15, -1.45
    m.slab(0.95, 1.05, 0.2, (cx + 0.12, cy - 0.42, -0.45), fabric, 0.3, (rad(-7), 0, rad(-20)))
    m.box(0.95, 0.85, 0.18, (cx, cy, -1.1), fabric, 0.08, (0, 0, rad(-20)))
    m.cyl(0.07, 0.6, (cx, cy, -1.45), m.CHROME, bevel=0.01)
    for i in range(5):
        a = i / 5 * math.tau
        m.box(0.55, 0.09, 0.07, (cx + 0.26 * math.cos(a), cy + 0.26 * math.sin(a), -1.76), m.ALU, 0.025, (0, 0, a))
        m.ball(0.075, (cx + 0.52 * math.cos(a), cy + 0.52 * math.sin(a), -1.81), m.BLACK)
    # tower under the desk
    m.box(0.55, 1.0, 1.0, (-1.35, 0.4, -1.38), m.BLACK, 0.07)
    for i in range(3):
        m.torus(0.13, 0.022, (-1.35, -0.11, -1.1 - i * 0.29), (m.CYAN, m.VIOLET, m.PINK)[i], (rad(90), 0, 0))
    with m.part('float'):
        m.text('</>', 0.55, (-1.75, -0.2, 1.25), m.CYAN, 0.07)

if __name__ == '__main__':
    s = k.setup(); desk()
    cam = s.camera
    cam.data.lens = 70
    cam.location = (0, -15, 7.2)
    cam.rotation_euler = (Vector((0, 0, -0.45)) - cam.location).to_track_quat('-Z', 'Y').to_euler()
    for f in range(FRAMES):
        t = f / (FRAMES - 1) if FRAMES > 1 else 0.5
        k.ROOT.rotation_euler = (0, 0, rad(-32 + 64 * t))
        s.render.filepath = f'{OUT}/desk-{f:02d}.webp'
        bpy.ops.render.render(write_still=True)
