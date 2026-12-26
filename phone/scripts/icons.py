"""The app icon from the painted art in design/. Usage: python phone/scripts/icons.py [1|2|3]
Writes the three proposals (phone/icon-proposals) and, for the chosen one (1 if not said), the Android launcher pictures and the start screen's picture."""
import os, sys
from PIL import Image, ImageDraw, ImageFilter
H = os.path.dirname(os.path.abspath(__file__)); D = f'{H}/../../design/'; OUT = f'{H}/../icon-proposals/'; RES = f'{H}/../android/app/src/main/res/'
N = 1080      # an adaptive icon is 108 dp; the phone shows the middle 72, sure to be seen is a circle of 66
S = Image.Resampling.LANCZOS
menu = Image.open(D + 'round10/ui/raw/menu.png').convert('RGB'); parts = D + 'round10/page/'
piece = lambda f, w: (lambda i: i.resize((w, round(i.height * w / i.width)), S))((lambda i: i.crop(i.getbbox()))(Image.open(D + f).convert('RGBA')))
clear = lambda: Image.new('RGBA', (N, N))
def put(on, what, x, y):      # x middle, y foot
    on.alpha_composite(what, (round(x - what.width / 2), round(y - what.height)))
def shadow(on, x, y, w, h, dark=130):
    s = clear(); ImageDraw.Draw(s).ellipse((x - w / 2, y - h / 2, x + w / 2, y + h / 2), fill=(8, 18, 14, dark)); on.alpha_composite(s.filter(ImageFilter.GaussianBlur(14)))
def fade(a, b, top, length):      # a above, b below, softly joined
    m = Image.new('L', (N, N)); d = ImageDraw.Draw(m)
    for y in range(N): d.line((0, y, N, y), fill=max(0, min(255, round(255 * (y - top) / length))))
    return Image.composite(b, a, m)
def house():      # one house in a meadow at dusk
    sky = menu.crop((480, 60, 941, 546)).resize((N, 680), S); back = Image.new('RGBA', (N, N)); back.paste(sky, (0, 0)); wood = piece('round10/page/big/las0.webp', 560); dark = Image.new('RGBA', wood.size, (14, 34, 40, 255)); dark.putalpha(wood.getchannel('A')); wood = Image.blend(wood, dark, .55)
    for x in (150, 930): put(back, wood, x, 800)
    meadow = Image.open(parts + 'parts/trawa.webp').convert('RGB').crop((300, 200, 1020, 920)).resize((N, N), S); back = fade(back.convert('RGB'), Image.blend(meadow, Image.new('RGB', (N, N), (18, 36, 40)), .3), 655, 24); front = clear()
    shadow(front, 540, 732, 590, 60); put(front, piece('round14/look/a/dom-r.webp', 560), 540, 748); return back, front
def isle():      # the island of the start picture; its sides go on as a mirror image, only the phone's own movement shows them
    W, top = 1190, 185; wide = Image.new('RGB', (W, W)); part = menu.crop((0, top, 941, top + W)); x = (W - 941) // 2
    for i, p in ((x - 941, part.transpose(Image.Transpose.FLIP_LEFT_RIGHT)), (x + 941, part.transpose(Image.Transpose.FLIP_LEFT_RIGHT)), (x, part)): wide.paste(p, (i, 0))
    return wide.resize((N, N), S), clear()
def field():      # a field of the board with a house, in the sea
    sea = Image.open(parts + 'parts/morze.webp').convert('RGB').crop((200, 100, 900, 800)).resize((N, N), S); front = clear()
    shadow(front, 540, 775, 560, 130, 170); put(front, piece('round10/page/big/zboze1.webp', 600), 540, 826); shadow(front, 540, 640, 330, 36, 110); put(front, piece('round14/look/a/dom-r.webp', 350), 540, 652); return sea, front
MAKE = {1: ('dom', house), 2: ('wyspa', isle), 3: ('pole', field)}
def cut(img, size, radius):      # as a phone shows it
    a = 4; m = Image.new('L', (size * a, size * a)); ImageDraw.Draw(m).rounded_rectangle((0, 0, size * a - 1, size * a - 1), radius * a, fill=255); o = img.resize((size, size), S).convert('RGBA'); o.putalpha(m.resize((size, size), S)); return o
def main(chosen):
    os.makedirs(OUT, exist_ok=True); sheet = Image.new('RGB', (1500, 1290), (226, 228, 230))
    for i, (name, make) in MAKE.items():
        back, front = make(); full = back.convert('RGBA'); full.alpha_composite(front); seen = full.crop((180, 180, 900, 900)); cut(seen, 512, 118).save(f'{OUT}{i}-{name}.png')
        y = 20 + (i - 1) * 420
        for x, s, r in ((20, 400, 92), (450, 400, 200), (890, 192, 96), (1110, 96, 48), (1240, 48, 24), (1240 + 80, 48, 11)): c = cut(seen, s, r); sheet.paste(c, (x, y), c)
        if i != chosen: continue
        for dpi, k in (('mdpi', 1), ('hdpi', 1.5), ('xhdpi', 2), ('xxhdpi', 3), ('xxxhdpi', 4)):
            p = f'{RES}mipmap-{dpi}/'; os.makedirs(p, exist_ok=True); s = round(108 * k)
            back.resize((s, s), S).save(p + 'ic_launcher_background.webp', quality=92); front.resize((s, s), S).save(p + 'ic_launcher_foreground.webp', quality=92)
    sheet.save(OUT + 'all-sizes.png')
    menu.resize((760, 1350), S).save(f'{RES}drawable-nodpi/startup.webp', quality=82)      # the same picture the menu opens with
main(int(sys.argv[1]) if len(sys.argv) > 1 else 1)
