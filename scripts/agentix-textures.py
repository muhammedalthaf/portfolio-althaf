"""Draws the printed and on-screen surfaces used in the Agentix story.
Run: python3 scripts/agentix-textures.py <outdir>     (needs Pillow)
"""
import random, sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

OUT = Path(sys.argv[1]); OUT.mkdir(parents=True, exist_ok=True)
F = '/usr/share/fonts/truetype/dejavu/'
font = lambda n, s: ImageFont.truetype(F + n + '.ttf', s)
B = lambda s: font('DejaVuSans-Bold', s)
R = lambda s: font('DejaVuSans', s)
M = lambda s: font('DejaVuSansMono', s)
random.seed(3)

def canvas(w, h, color):
    im = Image.new('RGB', (w, h), color)
    return im, ImageDraw.Draw(im)

def save(im, name): im.save(OUT / f'{name}.png')

for name, color, lines in (('note1', '#ffd95e', ['Client:', '"we need it', 'on mobile too"']), ('note2', '#ff9ec4', ['Goal:', 'ship in', 'weeks']), ('note3', '#8fd8ff', ['Ask:', 'who signs', 'off?'])):
    im, d = canvas(400, 400, color)
    for i, t in enumerate(lines): d.text((36, 60 + i * 96), t, '#20202a', B(46 if i else 58))
    save(im, name)

def bubbles(d, items, y, w):
    for mine, text in items:
        width = int(d.textlength(text, R(30))) + 44
        x = w - width - 28 if mine else 28
        d.rounded_rectangle((x, y, x + width, y + 74), 30, fill='#2563eb' if mine else '#e9eaf1')
        d.text((x + 22, y + 20), text, 'white' if mine else '#17171f', R(30))
        y += 98

im, d = canvas(600, 1200, '#ffffff')
d.text((34, 44), 'Client chat', '#101018', B(48)); d.line((0, 128, 600, 128), fill='#e4e4ee', width=3)
bubbles(d, [(False, 'Hi! We have an idea'), (True, 'Tell us about it'), (False, 'A booking app'), (False, 'Web and mobile'), (True, 'Sending questions'), (False, 'Answered ✓')], 170, 600)
save(im, 'chat')

def paper(title, rows, name):
    im, d = canvas(850, 1100, '#fbf9f4')
    d.text((70, 70), title, '#14141c', B(60)); d.line((70, 165, 780, 165), fill='#6a4dff', width=8)
    y = 220
    for head, ticks in rows:
        d.text((70, y), head, '#14141c', B(38)); y += 70
        for t, done in ticks:
            d.rounded_rectangle((74, y + 4, 110, y + 40), 6, outline='#55556a', width=4)
            if done: d.line((80, y + 22, 91, y + 34, 114, y), fill='#159a5b', width=8)
            d.text((135, y), t, '#3a3a48', R(34)); y += 62
        y += 34
    save(im, name)
paper('Specification', [('Scope', [('Sign in', True), ('Bookings', True), ('Payments', True)]), ('User flows', [('New booking', True), ('Cancel, refund', False)]), ('Review', [('Approved by team', True)])], 'spec')
paper('Plan', [('Milestone 1', [('Data model', True), ('API', True)]), ('Milestone 2', [('Screens', False), ('Tests', False)]), ('Milestone 3', [('Release', False)])], 'plan')

im, d = canvas(1100, 800, '#1c4f9c')
for x in range(0, 1100, 50): d.line((x, 0, x, 800), fill='#2a62b4')
for y in range(0, 800, 50): d.line((0, y, 1100, y), fill='#2a62b4')
d.text((50, 30), 'Data model', 'white', B(52))
boxes = {'User': (60, 150), 'Booking': (430, 300), 'Payment': (790, 150), 'Service': (430, 590)}
for a, b in (('User', 'Booking'), ('Booking', 'Payment'), ('Service', 'Booking')):
    (x1, y1), (x2, y2) = boxes[a], boxes[b]; d.line((x1 + 125, y1 + 80, x2 + 125, y2 + 80), fill='white', width=5)
for n, (x, y) in boxes.items():
    d.rectangle((x, y, x + 250, y + 160), fill='#1c4f9c', outline='white', width=5); d.text((x + 22, y + 16), n, 'white', B(36))
    d.line((x, y + 68, x + 250, y + 68), fill='white', width=3); d.text((x + 22, y + 84), 'id\ncreated_at', '#cfe0ff', M(28))
save(im, 'blueprint')

def app(name, accent, variant, label=None):
    im, d = canvas(600, 1200, '#f4f5fb')
    d.rectangle((0, 0, 600, 190), fill=accent); d.text((40, 76), 'Bookings', 'white', B(58))
    if variant == 0:
        for i in range(4):
            y = 230 + i * 190; d.rounded_rectangle((34, y, 566, y + 164), 28, fill='white'); d.ellipse((62, y + 36, 154, y + 128), fill=accent)
            d.text((182, y + 44), ('Consultation', 'Follow-up', 'Site visit', 'Demo')[i], '#161622', B(36)); d.text((182, y + 96), f'{9 + i * 2}:00', '#77778a', R(30))
    elif variant == 1:
        for r in range(5):
            for c in range(5):
                x, y = 44 + c * 106, 240 + r * 106
                d.rounded_rectangle((x, y, x + 88, y + 88), 22, fill=accent if (r, c) == (2, 3) else 'white')
                d.text((x + 22, y + 24), str(r * 5 + c + 1), 'white' if (r, c) == (2, 3) else '#22222e', R(32))
        d.rounded_rectangle((44, 820, 556, 960), 28, fill='white'); d.text((76, 862), '14:30  available', '#161622', B(36))
    else:
        d.text((44, 240), 'This week', '#161622', B(40))
        for i, h in enumerate((180, 320, 240, 420, 360, 470)):
            d.rounded_rectangle((60 + i * 84, 800 - h, 118 + i * 84, 800), 18, fill=accent)
        d.rounded_rectangle((34, 850, 566, 990), 28, fill='white'); d.text((70, 892), 'Revenue  48.2k', '#161622', B(38))
    d.rounded_rectangle((44, 1040, 556, 1150), 55, fill=accent)
    t = label or 'Book now'; d.text((300 - d.textlength(t, B(40)) / 2, 1072), t, 'white', B(40))
    save(im, name)
app('design1', '#6a4dff', 0); app('design2', '#0ea5b7', 1); app('design3', '#e0457b', 2)
app('phone_live', '#6a4dff', 0, '● Live')

def window(title):
    im, d = canvas(1280, 800, '#11121f')
    d.rectangle((0, 0, 1280, 74), fill='#1b1d31')
    for i, c in enumerate(('#ff5f57', '#febc2e', '#28c840')): d.ellipse((28 + i * 42, 24, 54 + i * 42, 50), fill=c)
    d.text((190, 20), title, '#c9cbe6', R(30))
    return im, d

code = [('@router.post("/bookings")', '#ff7ab8'), ('async def create(b: Booking, user: User):', '#62d8ff'), ('    require(user, "bookings:write")', '#e8e9ff'),
        ('    async with db.transaction():', '#b79bff'), ('        slot = await slots.lock(b.slot_id)', '#e8e9ff'), ('        saved = await repo.save(b, slot)', '#e8e9ff'),
        ('        await queue.publish("booking.created")', '#4ef0a8'), ('    return saved', '#ffd166'), ('', ''), ('def test_double_booking_is_rejected():', '#62d8ff'), ('    ...', '#e8e9ff')]
for step, count in enumerate((0, 3, 6, 9, 11)):
    im, d = window('bookings/api.py')
    for i, (t, c) in enumerate(code[:count]): d.text((60, 110 + i * 58), t, c or '#fff', M(34))
    d.rectangle((60, 110 + count * 58, 80, 150 + count * 58), fill='#4ef0a8')
    save(im, f'code{step}')

tests = ['Sign in with email', 'Create a booking', 'Reject a double booking', 'Refund a payment', 'Offline on mobile', 'Release checklist']
for step, passed in enumerate((0, 2, 4, 6)):
    im, d = window('test cases')
    for i, t in enumerate(tests):
        y = 110 + i * 92; ok = i < passed
        d.rounded_rectangle((60, y, 1220, y + 74), 16, fill='#163b2c' if ok else '#1d1f33')
        d.text((96, y + 18), t, '#e8e9ff', R(34)); d.text((1050, y + 18), 'passed' if ok else 'queued', '#4ef0a8' if ok else '#8689a8', B(34))
    d.text((60, 700), f'{passed} of 6 passed', '#4ef0a8' if passed == 6 else '#c9cbe6', B(40))
    save(im, f'test{step}')

im, d = window('yourproduct.app  —  live')
for i, (k, v, c) in enumerate((('Bookings', '1,284', '#62d8ff'), ('Revenue', '48.2k', '#b79bff'), ('Uptime', '99.9%', '#4ef0a8'))):
    x = 50 + i * 405; d.rounded_rectangle((x, 110, x + 370, 310), 22, fill='#1b1d31'); d.text((x + 34, 134), k, '#9a9cc0', R(32)); d.text((x + 34, 196), v, c, B(72))
d.rounded_rectangle((50, 340, 1230, 750), 22, fill='#1b1d31')
for i in range(12):
    h = 90 + i * 22 + random.randint(-30, 40)
    d.rounded_rectangle((90 + i * 94, 720 - h, 150 + i * 94, 720), 12, fill='#6a4dff' if i % 2 else '#35d6ff')
save(im, 'live')

im, d = canvas(600, 300, '#f6efe2')
d.text((40, 50), 'RELEASE', '#6a5a40', B(40)); d.text((40, 120), 'v1.0', '#171310', B(120)); d.ellipse((520, 30, 560, 70), outline='#6a5a40', width=8)
save(im, 'tag')
print('textures ready')
