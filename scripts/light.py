"""Rebuild the Light edition scenes with Blender 4.5 from the repository root.
blender -b --factory-startup -P scripts/light.py -- tv 0 0 1440 48
Arguments: model, first frame, last frame, width, Cycles samples. Frame 0 is the still.
"""
import bpy, sys, importlib.util
from pathlib import Path
from mathutils import Vector
from math import sin, cos, pi, radians as deg
from contextlib import contextmanager

spec = importlib.util.spec_from_file_location('kit', Path(__file__).with_name('render-skill-models.py'))
k = importlib.util.module_from_spec(spec)
spec.loader.exec_module(k)
name, start, end, size, samples = sys.argv[sys.argv.index('--')+1:]
k.SIZE, k.SAMPLES = int(size), int(samples)
s = k.setup()
s.cycles.max_bounces = 4 if k.SIZE > 544 else 2
s.cycles.adaptive_threshold = .08
s.render.image_settings.quality = 92
for ob in list(s.objects):
    if ob.type == 'LIGHT':
        bpy.data.objects.remove(ob, do_unlink=True)
s.world.node_tree.nodes['Background'].inputs[0].default_value = (.46,.46,.49,1)
for loc, power, size, color in [((-5,-5,9),920,5,(1,.91,.79)),((3,4,7),680,4,(1,.94,.87)),((6,-4,4),160,4,(.85,.9,1))]:
    lamp = bpy.data.lights.new('Softbox','AREA')
    lamp.energy, lamp.size, lamp.color = power, size, color
    ob = bpy.data.objects.new('Softbox',lamp)
    s.collection.objects.link(ob)
    ob.location = loc
    ob.rotation_euler = (Vector((0,0,1.5))-ob.location).to_track_quat('-Z','Y').to_euler()
bpy.ops.mesh.primitive_plane_add(size=70)
floor = bpy.context.object
floor.is_shadow_catcher = True
floor.data.materials.append(k.mat('Floor','f8f3e8'))

box, slab, cyl, ball, ring, wire = k.box, k.slab, k.cyl, k.ball, k.torus, k.cable
black = k.mat('Rubber','141416',0,.52)
ink = k.mat('Enamel','242427',.25,.25)
glass = k.mat('CRT','181b20',.4,.155,coat=.4)
red = k.mat('Vermilion','e4360a',.15,.28,coat=.45)
wine = k.mat('Oxide','9c200a',.26,.28)
gold = k.mat('Honey','ffae25')
ivory = k.mat('Ceramic','ffebc7',.1,.24,coat=.45)
white = k.mat('Paper','fff9ec')
chrome = k.mat('Nickel','dad7ce',.92,.2)
tone = k.mat('Brass','c99755',.67,.28)
led = k.mat('Amber','ffb93d',glow=1.6)
front = (pi/2,0,0)
flat = (-pi/2,0,0)

@contextmanager
def group(pos,angle=0):
    parent = k.ROOT
    obj = bpy.data.objects.new('Pivot',None)
    s.collection.objects.link(obj)
    obj.parent, obj.location, obj.rotation_euler.z = parent, pos, deg(angle)
    k.ROOT = obj
    yield obj
    k.ROOT = parent

def label(text, height, pos, material, rot=front):
    o = k.text(text,height,pos,material,.002)
    o.rotation_euler = rot
    return o

def orb(pos,scale,m):
    o = ball(1,pos,m)
    o.scale = scale
    return o

def grain(material, scale, strength, distance):
    tree = material.node_tree
    noise = tree.nodes.new('ShaderNodeTexNoise')
    noise.inputs['Scale'].default_value = scale
    bump = tree.nodes.new('ShaderNodeBump')
    bump.inputs['Strength'].default_value = strength
    bump.inputs['Distance'].default_value = distance
    tree.links.new(noise.outputs['Fac'], bump.inputs['Height'])
    tree.links.new(bump.outputs['Normal'], tree.nodes['Principled BSDF'].inputs['Normal'])

def tv():
    # Keep the screen smooth. Only the moulded plastic and paper have a grain.
    grain(red, 180, .24, .003)
    grain(ivory, 215, .22, .002)
    grain(white, 90, .28, .005)
    page = k.mat('Page edges','cba77e',rough=.84)
    red.node_tree.nodes['Principled BSDF'].inputs['Coat Weight'].default_value = .18
    glass.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = .092
    # Studio window reflected in the glass and chrome, outside the shot.
    window = k.mat('Window','e1ebff',glow=1.1)
    for i in range(3):
        for j in range(2):
            pane = box(.74,.03,1.14,(-5.3+i*.82,-6.8,1.65+j*1.22),window,.01)
            pane.visible_camera = pane.visible_shadow = pane.visible_diffuse = False
            pane.parent = None
    s.world.node_tree.nodes['Background'].inputs[0].default_value = (.33,.34,.36,1)
    s.view_settings.view_transform = 'AgX'
    s.view_settings.look = 'AgX - Medium High Contrast'
    s.view_settings.exposure = .35
    for z, h, width, angle, cover, title, printing in [
        (0,.43,4.24,-7,ink,'SYSTEMS DESIGN',ivory),
        (.43,.32,4,3,ivory,'THE CREATIVE MIND',black)]:
        with group((0,0,z),angle):
            for dz in (.03,h-.03):
                box(width,2.38,.06,(0,0,dz),cover,.02)
            box(width-.09,2.29,h-.08,(0,.02,h/2),white,.012)
            for i in range(1,12):
                box(width-.085,2.293,.004 if i%4 else .009,(0,.02,.04+(h-.08)*i/12),page,.001)
            box(width,.14,h,(0,-1.13,h/2),cover,.06)
            label(title,h*.43,(-.63,-1.205,h/2),printing)
            for x in [1.50,1.56,1.62,1.74]:
                box(.022,.012,h*.66,(x,-1.202,h/2),printing,.004)
    for x in [-1.34,1.34]:
        for y in [-.63,.63]:
            cyl(.17,.18,(x,y,.835),black)
    z = 2.19
    box(3.83,1.98,2.62,(0,.08,z),red,.31)
    box(3.835,.60,2.625,(0,-.69,z),wine,.29)
    box(3.86,.59,2.65,(0,-.74,z),red,.28)
    slab(3.55,2.32,.095,(0,-1.027,z),black,.235)
    slab(3.51,2.28,.10,(0,-1.05,z),ivory,.23)
    for x in [-1.58,1.58]:
        for dz in [-.98,.98]:
            cyl(.027,.01,(x,-1.102,z+dz),chrome,front,.002)
    x = -.36
    slab(2.64,2.06,.12,(x,-1.13,z),ink,.34)
    slab(2.56,1.98,.1,(x,-1.16,z),chrome,.32)
    slab(2.49,1.91,.12,(x,-1.19,z),black,.32)
    # Subdivided, convex CRT face
    screen = box(2.39,.79,1.81,(x,-1.175,z),glass,.394)
    screen.scale.y = .32
    screen.modifiers[0].segments = 12
    screen.modifiers.remove(screen.modifiers[1])
    screen.modifiers.new('curve','SUBSURF').levels = 2
    for side in (-1,1):
        for i in range(4):
            box(.102,.02,.1,(x+side*.322,-1.31,z+.1+i*.105),led,.008)
        for i in range(5):
            box(.109,.02,.099,(x+side*(i+1)*.106,-1.31,z+[-.414,-.414,-.316,-.316,-.217][i]),led,.008)
    box(.109,.02,.099,(x,-1.31,z-.414),led,.008)
    # Fine scan lines on the illuminated eyes.
    for i in range(14):
        for side in (-1,1):
            box(.101,.001,.004,(x+side*.322,-1.322,z+.066+i*.029),ink,0)
    for n in range(2):
        dz = z+.694-n*.62
        for r,y,m in [(.287,-1.101,black),(.256,-1.14,chrome),(.217,-1.186,ink),(.18,-1.235,chrome)]:
            cyl(r,.076,(1.34,y,dz),m,front,.014)
        for i in range(22):
            a = (i-10.5)*.23
            box(.009,.01,.028,(1.34+sin(a)*.268,-1.14,dz+cos(a)*.268),white,.003,(0,a,0))
        for i in range(36):
            a = i*pi/18
            box(.013,.066,.013,(1.34+.218*sin(a),-1.189,dz+.218*cos(a)),chrome,.003,(0,a,0))
        box(.05,.056,.326,(1.34,-1.283,dz),ink,.016,(0,deg(42-75*n),0))
    for j in range(9):
        slab(.50,.037,.018,(1.34,-1.103,1.85-j*.061),black,.018)
    cyl(.052,.03,(1.13,-1.12,1.2),wine,front,.009)
    ball(.031,(1.13,-1.139,1.2),led)
    label('ALTHAF',.085,(1.43,-1.11,1.20),ink)
    for i in range(11):
        y = -.28+i*.094
        box(.02,.054,.89,(1.913,y,2.62),wine,.009)
        box(.015,.033,.85,(1.918,y,2.62),ink,.007)
    # Back cover seam, fasteners and telescopic aerial joints
    box(.012,.018,2.05,(1.915,.743,z),wine,.004)
    for y in (-.35,.67):
        for h in (1.29,3.15):
            cyl(.036,.012,(1.916,y,h),wine,(0,pi/2,0),.004)
            cyl(.022,.016,(1.92,y,h),chrome,(0,pi/2,0),.003)
    ring(.326,.031,(.02,.37,3.55),chrome)
    orb((.02,.37,3.47),(.39,.39,.2),black)
    for sign,dx,dz in [(-1,1.33,1.15),(1,.89,1.35)]:
        a = Vector((sign*.115,.37,3.55))
        b = Vector((sign*dx,.39,3.55+dz))
        for t,r,m in [(1,.019,chrome),(.55,.029,chrome),(.21,.045,ink)]:
            wire([a,a.lerp(b,t)],r,m)
        for t in [.22,.56,.94]:
            wire([a.lerp(b,t),a.lerp(b,t+.033)],.038,chrome)
        ball(.061,b,ink)
    return 2.19, 6.85, 15, -28


actions = []
wood = k.mat('Ash','ba7544',0,.46)
leaf = k.mat('Jade','326941')
sea = k.mat('Teal','006359')
card = k.mat('Kraft','c28752',0,.65)
tape = k.mat('Tape','edbd7b',0,.33)

def mug(x,y,z):
    with group((x,y,z)):
        cyl(.32,.68,(0,0,.34),red,bevel=.07)
        ring(.29,.029,(0,0,.668),ivory)
        cyl(.27,.01,(0,0,.681),k.mat('Coffee','401b0d',0,.2),bevel=.004)
        ring(.182,.049,(.338,0,.346),red,front)
        label('ma.',.17,(0,-.327,.35),white)

def desk():
    for x in [-1.96,1.96]:
        for y in [-.84,.84]:
            cyl(.084,1.61,(x,y,.813),wood,(deg(y*8),-deg(x*3),0))
            cyl(.093,.14,(x*1.04,y*1.1,.09),ink,bevel=.03)
    box(4.96,2.52,.23,(0,0,1.65),wood,.11)
    box(4.8,2.39,.068,(0,0,1.52),ink,.03)
    with group((-.04,-.14,1.83),-6):
        slab(2.55,1.67,.11,(0,0,0),chrome,.13,flat)
        slab(.86,.43,.01,(0,-.539,.055),ink,.035,flat)
        slab(.848,.418,.01,(0,-.539,.058),chrome,.03,flat)
        for row in range(6):
            for i in range(14):
                box(.138,.13,.035,(i*.16-1.04,row*.15-.18,.069),black,.014)
        with group((0,.77,.048)) as lid:
            slab(2.55,1.69,.097,(0,0,.845),chrome,.12)
            slab(2.508,1.648,.034,(0,-.045,.845),ink,.108)
            slab(2.39,1.496,.01,(0,-.064,.865),white,.065)
            slab(2.39,1.29,.018,(0,-.068,.753),sea,.039)
            for i,m in enumerate([red,gold,leaf]):
                cyl(.042,.012,(-1.06+i*.116,-.076,1.502),m,front,.004)
            slab(1.34,.097,.012,(.09,-.074,1.502),chrome,.04)
            label('Muhammed',.29,(0,-.086,1.04),white)
            label('Althaf.',.36,(0,-.086,.735),gold)
            label('FULL STACK DEVELOPER  /  AI ENGINEER',.081,(0,-.087,.37),ivory)
            actions.append(lambda t:setattr(lid.rotation_euler,'x',deg(-14+103*t)))
    mug(1.79,-.56,1.77)
    with group((-1.87,.42,1.77)):
        cyl(.35,.52,(0,0,.26),ivory,bevel=.09)
        cyl(.297,.02,(0,0,.52),ink,bevel=.01)
        for i in range(13):
            a = i*2.39
            with group((0,0,.49)):
                o = orb((.21*cos(a),.21*sin(a),.34+i*.033),(.17,.08,.45),leaf if i%2 else sea)
                o.rotation_euler = (0,.99-i*.081,a)
    with group((-1.8,-.72,1.82),-22):
        slab(.43,.85,.085,(0,0,0),chrome,.071,flat)
        slab(.41,.83,.03,(0,0,.04),black,.06,flat)
        label('09:41',.111,(0,.12,.061),white,(0,0,0))
    return 2.03,6.51,21,24


def shipping_label(x,y,z):
    box(.94,.025,.66,(x,y,z),white,.012)
    label('EXPRESS',.108,(x,y-.02,z+.17),black)
    for i in range(25):
        box(.006*(1+(i*3)%4),.01,.22,(x-.362+i*.03,y-.02,z-.09),black,0)

def parcel():
    box(3.35,2.77,.16,(0,0,.081),card)
    for sign in (-1,1):
        box(3.35,.09,2.04,(0,sign*1.35,1.04),card,.026)
        box(.09,2.62,2.04,(1.63*sign,0,1.04),card,.026)
        with group((0,sign*1.35,2.06)) as flap:
            box(3.35,1.346,.068,(0,-sign*.675,0),card,.022)
            box(.443,1.35,.075,(0,-sign*.675,0),tape,.012)
            actions.append(lambda t,f=flap,d=sign:setattr(f.rotation_euler,'x',-d*deg(123*(1-t))))
        with group((1.63*sign,0,2.01)) as flap:
            box(1.37,2.59,.07,(-sign*.685,0,0),card,.02)
            actions.append(lambda t,f=flap,d=sign:setattr(f.rotation_euler,'y',d*deg(121*(1-t))))
    box(.444,.03,.67,(0,-1.401,1.73),tape,.01)
    shipping_label(.94,-1.41,.63)
    label('Agentix',.34,(-.84,-1.41,.63),ink)
    for i,(m,txt) in enumerate([(sea,'Discover'),(gold,'Design'),(red,'Ship')]):
        with group((0,.63-i*.67,.91),(-1+i)*4) as folder:
            slab(2.26,1.52,.17,(0,0,0),m,.102)
            slab(.82,.32,.16,(-.72,0,.764),m,.075)
            slab(2.05,1.35,.19,(0,0,-.045),white,.069)
            slab(2.26,1.42,.09,(0,-.119,-.058),m,.089)
            label(txt,.27,(0,-.172,.4),white if i!=1 else ink)
            actions.append(lambda t,f=folder,j=i:setattr(f.location,'z',.96+(2.36-j*.401)*max(0,1-t*1.56)))
    return 2.10,7.24,21,-24

def van():
    tire = k.mat('Tire','191817',0,.66)
    sky = k.mat('Windshield','29383e',.47,.16,coat=.52)
    # Front is -X. Moulded two-tone panels over a recessed chassis.
    box(4.62,1.99,.53,(0,0,.79),black,.2)
    box(4.93,2.25,1.21,(0,0,1.21),red,.26)
    box(4.9,2.23,1.49,(0,0,2.22),ivory,.27)
    box(4.91,2.25,.148,(0,0,2.915),red,.072)
    box(4.95,2.264,.081,(0,0,1.674),chrome,.04)
    box(5.04,2.34,.218,(0,0,.72),ivory,.106)
    with group((-2.435,0,0),-90):
        slab(1.91,.891,.13,(0,0,2.257),black,.186)
        slab(1.81,.803,.135,(0,-.02,2.257),sky,.172)
        for side in (-1,1):
            for r,m,y in [(.239,chrome,-.03),(.194,ivory,-.093),(.146,white,-.119)]:
                cyl(r,.084,(side*.79,y,1.23),m,front,.027)
            box(.64,.037,.039,(side*.428,-.119,1.998),black,.014,(0,-.18,0))
        for i in range(5):
            box(.81,.057,.033,(0,-.054,1.034+.085*i),ink,.016)
        slab(.8,.19,.04,(0,-.104,.71),ivory,.036)
        label('KL  01  MA',.136,(0,-.131,.71),ink)
    for side in (-1,1):
        for x in (-1.543,1.546):
            for r,dy,d,m in [(.642,1.103,.119,ink),(.557,1.119,.32,tire),(.346,1.263,.084,ivory),(.227,1.311,.088,chrome),(.09,1.372,.058,red)]:
                cyl(r,d,(x,dy*side,.56 if r!=.642 else .65),m,front,min(.096,d*.4))
            for i in range(8):
                cyl(.027,.04,(x+.283*sin(i*pi/4),1.304*side,.56+.283*cos(i*pi/4)),ink,front,.009)
        slab(1.34,.90,.09,(-1.48,1.102*side,2.25),ink,.172)
        slab(1.24,.79,.095,(-1.48,1.12*side,2.25),sky,.135)
        box(.035,.05,1.967,(-.633,1.11*side,1.8),wine,.013)
        box(.24,.086,.073,(-.905,1.173*side,1.51),chrome)
        box(.06,.274,.07,(-2.024,1.17*side,1.92),ink)
        box(.184,.159,.315,(-2.024,1.33*side,2.024),red)
    label('ma.',.842,(.88,-1.126,2.294),red)
    for x in (-1.31,1.32):
        box(.113,1.85,.13,(x,0,3.04),ink)
    for y in (-.85,.85):
        box(3.33,.102,.091,(0,y,3.14),chrome)
    for x,w,h in [(-.815,1.26,.764),(.721,1.666,1.12)]:
        box(w,1.84,h,(x,0,3.18+h/2),card,.04)
        box(.246,1.851,h+.018,(x,0,3.18+h/2),tape,.018)
    shipping_label(.924,-.939,3.746)
    return 2.08,7.42,14,38


def paper():
    news = k.mat('Newsprint','f2ebd8',rough=.79)
    serif = bpy.data.fonts.load('/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf')
    with group((0,0,.084),8):
        box(4.39,3.54,.166,(0,0,0),news,.06)
    with group((0,0,.192)):
        for i in range(8):
            box(4.36,3.56,.024,(0,.022*sin(i),i*.027),news,.009)
        with group((0,0,.21)) as page:
            def print_line(text,x,y,h,m=ink):
                word = label(text,h,(x,y,.028),m,(0,0,0))
                word.data.font = serif
            print_line('The Daily Build',0,1.31,.53)
            for y in [1.69,.975,.94,.653]:
                box(4.10,.018,.024,(0,y,.009),ink,0)
            print_line('KERALA    /    INDIA',-1.42,.79,.116)
            print_line('2018    -    PRESENT',1.42,.79,.116)
            print_line('PROFILE',0,.79,.128,red)
            print_line('A career in',1.06,.308,.31)
            print_line('software',1.06,-.03,.31)
            box(1.95,2.1,.017,(-1,.50-1.05,.001),gold,0)
            m = k.mat('Photo','ffffff')
            shader = m.node_tree.nodes['Principled BSDF']
            photo = m.node_tree.nodes.new('ShaderNodeTexImage')
            photo.image = bpy.data.images.load(str(Path.cwd() / 'next/img/me.webp'))
            for field in ['Color','Alpha']:
                m.node_tree.links.new(photo.outputs[field],shader.inputs['Base Color' if field=='Color' else field])
            bpy.ops.mesh.primitive_plane_add(size=2,location=(-1,-.552,.026))
            portrait = k.adopt(bpy.context.object,m)
            portrait.scale = (1.05*photo.image.size[0]/photo.image.size[1],1.05,1)
            for col in range(2):
                for i in range(18):
                    box(.88-.18*(i%6==5),.023,.022,(.59+col*.976,-.37-i*.07,.007),ink,0)
    with group((1.08,-1.298,.564),-11) as specs:
        for sign in (-1,1):
            ring(.479,.04,(sign*.587,0,0),ink)
            wire([(1.05*sign,0,0),(1.068*sign,.15,-.068),(-.78*sign,.34,-.07),(-.921*sign,.2,-.07)],.032,ink)
        wire([(-.128,.074,0),(0,.148,.014),(.128,.074,0)],.034,tone)
        actions.append(lambda t:setattr(specs.location,'z',.564+t*1.73))
    return .28,6.11,53,-19

def phone():
    box(3.43,2.74,.22,(0,0,.19),black,.106)
    box(3.72,3.04,.83,(0,0,.58),red,.357)
    with group((0,-.12,1.06)) as body:
        body.rotation_euler.x = deg(20)
        box(3.39,2.52,.72,(0,0,-.171),red,.301)
        cyl(1.048,.14,(0,-.1,.209),wine)
        cyl(.994,.16,(0,-.1,.253),chrome)
        cyl(.953,.108,(0,-.1,.32),ink)
        cyl(.49,.135,(0,-.1,.361),tone)
        cyl(.423,.084,(0,-.1,.405),ivory)
        label('CALL ME',.147,(0,-.1,.451),black,(0,0,0))
        for i in range(10):
            a = deg(37+i*30)
            x,y = .738*cos(a),.738*sin(a)-.1
            cyl(.157,.036,(x,y,.384),chrome,bevel=.014)
            cyl(.128,.04,(x,y,.39),white,bevel=.009)
            label(str((1+i)%10),.178,(x,y,.416),black,(0,0,0))
        box(.31,.14,.12,(.87,-.25,.443),chrome)
    box(3.09,1.03,1.55,(0,.873,1.1),red,.32)
    for x in [-.81,.81]:
        for y in [.49,1.20]:
            box(.293,.292,.59,(x,y,1.992),red,.132)
    with group((0,.85,2.243)) as receiver:
        box(3.352,.602,.496,(0,0,.011),wine,.229)
        box(3.41,.63,.499,(0,0,.072),red,.24)
        for side in [-1,1]:
            orb((side*1.495,0,-.052),(.525,.52,.444),red)
            cyl(.577,.44,(1.555*side,0,-.284),red,(0,side*-.24,0),.158)
            cyl(.578,.149,(1.58*side,0,-.48),wine,(0,side*-.24,0),.052)
        actions.append(lambda t:setattr(receiver.location,'z',2.243+1.48*t))
        actions.append(lambda t:setattr(receiver.rotation_euler,'y',-.267*t))
    cord = wire([(1.65,.99,.61),(2.34,1.11,.22),(2.47,.11,.21)] +
                [(2.47+.146*sin(j*pi/4),.11-j*.012,.211+.147*cos(j*pi/4)) for j in range(130)] +
                [(2.22,-1.864,.214),(2.114,-1,.44),(2.242,.63,1.83),(1.795,.82,2.2)],.046,ink)
    points = cord.data.splines[0].bezier_points
    actions.append(lambda t:setattr(points[-1].co,'z',2.2+t*1.95))
    actions.append(lambda t:setattr(points[-2].co,'z',1.83+t*1.58))
    return 1.53,6.33,30,-26

height, width, tilt, turn = globals()[name]()
for i in range(int(start),int(end)+1):
    t = i/10
    for animate in actions:
        animate(t)
    angle = deg(tilt+12*t)
    if name == "phone":
        # End face-on, leaving room above the cradle for the lifted receiver.
        angle = deg(tilt + 22*t)
        height = 1.53 + .49*t
    k.ROOT.rotation_euler.z = deg(turn+{"van":-48, "phone":26}.get(name,48)*t)
    s.camera.location = (0,-cos(angle)*width*2.18,height+sin(angle)*width*2.18)
    s.camera.rotation_euler = (deg(90)-angle,0,0)
    s.render.filepath = str(Path.cwd() / 'light' / 'frames' / f'{name}-{i}.webp')
    bpy.ops.render.render(write_still=True)
