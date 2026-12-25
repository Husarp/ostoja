"""The simple pictures of the fields (simple/ of the built app), for the picture quality "Simple": drawn here out of a few clean shapes, a picture of its own for every kind of field, in the colours of the detailed one.
Each stands in the same place as the detailed one of the same name; one size serves every zoom, a quarter larger in pixels than src/board.js counts. Used by tools/build-round10-app.py. A look at them beside the detailed ones: python tools/simple_parts.py <folder with parts/> <picture to write>"""
import math, os, random, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
W, SS = 400, 3; U = W * SS      # pixels of a field in the finished picture; drawn so many times larger, for smooth edges
rgb = lambda c: tuple(int(c[i:i + 2], 16) for i in (1, 3, 5)) if isinstance(c, str) else c; mix = lambda a, b, k: tuple(round(x + (y - x) * k) for x, y in zip(rgb(a), rgb(b)))
HEX = [(0, -.357), (.4875, -.1795), (.4875, .1795), (0, .357), (-.4875, .1795), (-.4875, -.1795)]      # the ground of a field; around it the white line is free
FREE = [(-.497, -.62), (.497, -.62), (.497, -.17), *HEX[2:5], (-.497, -.17)]      # where things may stand: tall ones rise over the far edges, nothing hangs over the near ones

def curve(pts, n=10, closed=False):      # a soft line through the points
    p = [pts[-1], *pts, pts[0], pts[1]] if closed else [pts[0], *pts, pts[-1]]; out = []
    for i in range(1, len(p) - 2):
        a, b, c, d = p[i - 1:i + 3]
        for k in range(n): t = k / n; out.append(tuple(.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3) for j in (0, 1)))
    return out if closed else out + [pts[-1]]
between = lambda a, b, k, dx=0, dy=0: (a[0] + (b[0] - a[0]) * k + dx, a[1] + (b[1] - a[1]) * k + dy)
blot = lambda x, y, a, b, R=None, n=9: curve([(x + a * math.cos(t) * k, y + b * math.sin(t) * k) for t, k in ((i / n * 2 * math.pi, R.uniform(.82, 1.12) if R else 1) for i in range(n))], 6, True)      # an uneven round patch

class Field:      # x to the right, y towards us, both in field widths from the middle of the field; the light comes from the left
    TOP = .62
    def __init__(self, seed, high): self.sky = high / W - .41; self.im = Image.new('RGBA', (round(1.2 * U), round((self.TOP + .41) * U))); self.d = ImageDraw.Draw(self.im); self.R = random.Random(seed)      # sky: how far above the middle of the field its picture reaches
    def at(self, p): return ((p[0] + .6) * U, (p[1] + self.TOP) * U)
    def mask(self, pts, soft=0):      # soft: how far its edge melts away
        k = 4 if soft else 1; m = Image.new('L', (self.im.width // k, self.im.height // k)); ImageDraw.Draw(m).polygon([(x / k, y / k) for x, y in map(self.at, pts)], fill=255); return m.filter(ImageFilter.GaussianBlur(soft * U / k)).resize(self.im.size, Image.BILINEAR) if soft else m
    def poly(self, pts, col): self.d.polygon([self.at(p) for p in pts], fill=(*rgb(col), 255))
    def line(self, pts, col, w): self.d.line([self.at(p) for p in pts], fill=(*rgb(col), 255), width=max(1, round(w * U)), joint='curve')
    def oval(self, x, y, a, b, col): u, v = self.at((x, y)); self.d.ellipse([u - a * U, v - b * U, u + a * U, v + b * U], fill=(*rgb(col), 255))
    def glaze(self, pts, col, a, soft=0): own = self.im.getchannel('A'); self.im.paste(Image.new('RGBA', self.im.size, (*rgb(col), 255)), mask=self.mask(pts, soft).point(lambda v: round(v * a))); self.im.putalpha(own); self.d = ImageDraw.Draw(self.im)      # see-through: laid over what is there
    def shade(self, x, y, a, b, k=.34): self.glaze(blot(x, y, a, b), '#17180a', k, b * .35)
    def ground(self, light, dark, patches=()):      # a little darker towards us; patches: soft spots of another colour
        w, h = self.im.size; X, Y = np.meshgrid(np.arange(w) / U - .6, np.arange(h) / U - self.TOP); k = np.clip(.45 + X * .25 + Y * .8, 0, 1)[..., None]; g = np.array(rgb(light)) * (1 - k) + np.array(rgb(dark)) * k
        for col, pts in patches: z = (np.asarray(self.mask(curve(pts, closed=True), .007)) / 255.)[..., None]; g = g * (1 - z) + np.array(rgb(col)) * z
        self.im = Image.merge('RGBA', (*Image.fromarray(g.astype('uint8')).split(), self.mask(HEX))); self.d = ImageDraw.Draw(self.im)
    # ---- what stands on a field; x, y: its foot
    def spruce(self, x, y, h, tone=0.):
        h = min(h, y + self.sky - .004); w = h * .23; x = max(-.494 + w, min(.494 - w, x)); self.shade(x + w * .5, y - .001, w * 1.1, w * .34); self.poly([(x - h * .035, y), (x + h * .035, y), (x + h * .03, y - h * .2), (x - h * .03, y - h * .2)], '#4a321d')
        for lo, hi, k in ((.09, .54, 1.), (.32, .77, .80), (.56, 1., .56)):
            a, b, u = y - h * hi, y - h * lo, w * k; dip = u * .26; left = curve([(x, a), (x - u * .40, a + (b - a) * .56), (x - u, b - dip * .2)], 6); low = lambda s: curve([(x + s * u, b - dip * .2), (x + s * u * .5, b + dip * .62), (x, b + dip)], 5)
            self.poly([*left, *low(-1), (x, a)], mix('#7f8b39', '#97a045', tone)); self.poly([*[(2 * x - p[0], p[1]) for p in left], *low(1), (x, a)], mix('#36451a', '#465622', tone))
    def birch(self, x, y, h, leaf=('#8d8424', '#b3a22e', '#a5962a', '#d0bf46')):
        self.shade(x + h * .14, y, h * .22, h * .06); self.line([(x, y), (x - h * .01, y - h * .5)], '#e8e0c8', h * .05); self.line([(x + h * .014, y), (x + h * .006, y - h * .5)], '#a59c85', h * .018)
        for dx, dy, a, b, c in zip((.09, -.09, .05, -.02), (.50, .54, .72, .82), (.21, .20, .20, .16), (.22, .24, .18, .19), leaf): self.poly(blot(x + dx * h, y - dy * h, a * h, b * h, self.R), c)
    def oak(self, x, y, h):      # a round tree
        self.shade(x + h * .20, y, h * .42, h * .09); self.poly([(x - h * .05, y), (x - h * .03, y - h * .4), (x + h * .03, y - h * .4), (x + h * .05, y)], '#5b4026')
        for dx, dy, a, b, c in ((.12, .48, .36, .20, '#4d5620'), (-.16, .52, .30, .20, '#6a7429'), (.14, .70, .28, .20, '#707a2b'), (-.08, .76, .30, .21, '#8f9738')): self.poly(blot(x + dx * h, y - dy * h, a * h, b * h, self.R), c)
    def bush(self, x, y, r, light='#7d8236', dark='#434a1f'):
        self.shade(x + r * .3, y, r * 1.2, r * .32); self.poly(blot(x + r * .10, y - r * .28, r * 1.0, r * .40, self.R), dark); self.poly(blot(x + r * .30, y - r * .58, r * .56, r * .40, self.R), mix(light, dark, .55)); self.poly(blot(x - r * .42, y - r * .44, r * .50, r * .34, self.R), mix(light, dark, .25)); self.poly(blot(x - r * .05, y - r * .72, r * .44, r * .30, self.R), light)
    def stone(self, x, y, r, col='#8f897b'):
        self.shade(x + r * .25, y + r * .02, r * 1.2, r * .34); a, b, c, d, e = (x - r, y - r * .06), (x - r * .66, y - r * .56), (x + r * .06, y - r * .78), (x + r * .74, y - r * .44), (x + r, y); m = (x + r * .02, y - r * .40); f = (x + r * .2, y + r * .14)
        self.poly([a, b, c, m, f, (x - r * .6, y + r * .1)], mix(col, '#ffffff', .16)); self.poly([c, d, e, f, m], mix(col, '#26241f', .42))
    def upright(self, x, y, h, col='#8d8670'):      # a standing stone
        w = h * .30; self.shade(x + h * .30, y, h * .44, h * .11); self.poly([(x - w, y), (x - w * .86, y - h * .72), (x - w * .2, y - h), (x + w * .7, y - h * .86), (x + w, y), (x, y + w * .3)], mix(col, '#ffffff', .12)); self.poly([(x + w * .22, y + w * .26), (x + w * .12, y - h * .93), (x + w * .7, y - h * .86), (x + w, y)], mix(col, '#2a2418', .48))
    def sheep(self, x, y, s, face=1, wool=('#c3b395', '#f0e4c8'), lies=False):      # s: its length
        q = lambda u, v: (x + u * s * face, y - v * s); self.shade(x + s * .1, y, s * .6, s * .16)
        if lies: y += s * .13
        for u in () if lies else (-.24, .24): self.line([q(u, .26), q(u, .0)], '#4d4236', s * .09)
        self.poly(curve([q(-.46, .34), q(-.34, .60), q(0, .66), q(.32, .58), q(.42, .34), q(.2, .16), q(-.24, .15)], closed=True), wool[0]); self.poly(curve([q(-.42, .42), q(-.30, .62), q(0, .67), q(.30, .59), q(.30, .44), q(-.1, .36)], closed=True), wool[1]); self.oval(*q(.46, .46), .12 * s, .14 * s, '#5a4b3c')
    def tufts(self, spots, col, h=.030):      # low grass: three blades each
        for x, y in spots: self.poly([(x - h * .8, y), (x - h * .75, y - h * .5), (x - h * .25, y - h * .25), (x, y - h), (x + h * .25, y - h * .25), (x + h * .75, y - h * .6), (x + h * .8, y), (x, y + h * .15)], col)
    def cut(self, top, deep, light='#98958f', dark='#5b5a5d', ledge='#c4c1b8'):      # cut rock: a wall in flat faces under a trodden ledge; deep: how high it stands at each point of its upper edge
        deep = deep if isinstance(deep, (list, tuple)) else [deep] * len(top)
        for i, ((a, b), p, q) in enumerate(zip(zip(top, top[1:]), deep, deep[1:])): self.poly([a, b, (b[0], b[1] + q), (a[0], a[1] + p)], mix(light, dark, (.25, .5, .35)[i % 3] + (.28 if b[1] > a[1] + .004 else 0)))
        self.poly([*top, *[(x, y - .014) for x, y in top[::-1]]], ledge)
    def block(self, x, y, s, col='#a9a69f'): self.shade(x + s * .3, y, s * .8, s * .22); self.poly([(x - s * .5, y - s * .1), (x, y + s * .1), (x, y - s * .45), (x - s * .5, y - s * .62)], col); self.poly([(x, y + s * .1), (x + s * .5, y - s * .08), (x + s * .5, y - s * .60), (x, y - s * .45)], mix(col, '#26241f', .38)); self.poly([(x - s * .5, y - s * .62), (x, y - s * .45), (x + s * .5, y - s * .60), (x, y - s * .76)], mix(col, '#ffffff', .30))      # a hewn block; s: its width
    def ears(self, line, n=34, h=.009):      # the upper edge of standing grain: blunt uneven points
        at = lambda k: between(line[int(k)], line[min(len(line) - 1, int(k) + 1)], k % 1); return [q for i in range(n) for q in (at(i / n * (len(line) - 1)), (lambda p: (p[0], p[1] - h * self.R.uniform(.3, 1.2)))(at((i + self.R.uniform(.3, .75)) / n * (len(line) - 1))))] + [line[-1]]
    def drift(self, col, spots, a=.75):      # heather, flowers, dry grass: flat soft patches
        for x, y, r in spots: self.glaze(blot(x, y, r, r * .30, self.R), col, a, .003)
    # A mountain that grows out of the ground: from its top a broken ridge runs down towards us, spurs run out on both sides, and the grass climbs a little way up between them. left, right: the ends of its foot; low: how far its foot comes towards us in the middle
    def peak(self, top, left, right, low, light='#a39c90', dark='#524f4e', snow=0., grass='#8a8a42', seed=1):
        R = random.Random(seed); foot = (top[0] + (right[0] - left[0]) * .10, max(left[1], right[1]) + low); self.glaze([between(left, foot, 0, .01, -.01), between(left, foot, .5, 0, .022), (foot[0], foot[1] + .016), between(right, foot, .5, .02, .028), (right[0] + .035, right[1] + .008), top], '#1d1c0c', .42, .010)
        n = 4; ridge = [between(top, foot, i / n, R.uniform(-.014, .014) if 0 < i < n else 0) for i in range(n + 1)]
        def side(end, way):      # its outline, and its foot with the spurs: out, in, out, in, to the middle
            out = [between(top, end, i / 4, way * -.012 * math.sin(i / 4 * math.pi), .014 * math.sin(i / 4 * math.pi) + (R.uniform(-.010, .010) if 0 < i < 4 else 0)) for i in range(5)]; return out, [between(end, foot, k / 5, 0, .30 * low * math.sin(k / 5 * math.pi) + (.0 if k % 2 else -.020) + R.uniform(-.004, .004)) for k in range(1, 5)]
        for end, way, c in ((left, -1, light), (right, 1, dark)):
            out, base = side(end, way); self.poly([*out, *base, *ridge[::-1]], c)
            for i, k in ((1, .30), (3, .62)): a, b = ridge[1 if i == 3 else 2], base[i]; z = base[i - 1]; self.poly([between(a, z, .22), b, z], mix(light, dark, .52) if way < 0 else mix(dark, light, .30))      # the faces of two spurs that turn the other way
            for i in (1, 3): x, y = base[i]; self.poly([(x - .034, y + .024), (x - .008, y - .012 - R.random() * .010), (x + .008, y - .004), (x + .032, y + .024)], grass)      # grass between the spurs
            if snow: m = between(top, foot, snow); e = between(top, end, snow * 1.15, way * -.010, .010); self.poly([top, *[p for p in out[1:] if p[1] < e[1] - .01], e, between(e, m, .25, 0, -.030), between(e, m, .5, 0, .012), between(e, m, .75, 0, -.022), m, *[p for p in ridge[::-1] if p[1] < m[1]]], '#eef0ec' if way < 0 else '#a9b1ba')
        k = [between(left, foot, i / 8, 0, .5 * low * math.sin(i / 8 * math.pi) + .003 * (-1) ** i) for i in range(9)] + [between(right, foot, i / 8, 0, .5 * low * math.sin(i / 8 * math.pi) + .003 * (-1) ** i) for i in range(7, -1, -1)]; self.glaze([*k, *[(x, y + .022) for x, y in k[::-1]]], grass, .62, .005)      # the grass in front takes over softly
        for k in (.16, .84): x, y = between(left, right, k); self.stone(x, y + .020 + .5 * low * math.sin(k * math.pi), .020 + R.random() * .010, mix(light, dark, .3))      # what has come down
    def out(self, like=None):      # like: the mean colour of the detailed picture; the whole picture takes over its mean colour, so both make the same island from far
        m = Image.fromarray((np.asarray(self.im.getchannel('A')) * (np.asarray(self.mask(FREE)) > 0)).astype('uint8')); self.im.putalpha(m); high = round((self.sky + .41) * W); im = self.im.convert('RGBa').resize((round(1.2 * W), round((self.TOP + .41) * W)), Image.LANCZOS).convert('RGBA').crop((0, round((self.TOP + .41) * W) - high, round(1.2 * W), round((self.TOP + .41) * W)))
        if like is None: return im
        a = np.asarray(im).astype(float); own = a[..., :3] / 255
        for _ in range(4): own = own ** (np.log(np.clip(like, 1, 254) / 255) / np.log(np.clip(mean(np.dstack([own * 255, a[..., 3:]])), 1, 254) / 255))      # dark stays dark and white white
        return Image.fromarray(np.dstack([own * 255 + .5, a[..., 3:]]).clip(0, 255).astype('uint8'))
def mean(im): a = np.asarray(im.convert('RGBA') if isinstance(im, Image.Image) else im).astype(float); k = a[..., 3:]; return (a[..., :3] * k).sum((0, 1)) / k.sum()

def las(v, high):      # tall dark spruces around a clearing
    f = Field(v + 11, high); f.ground('#737d35', '#6f7833', [('#838c3c', [(-.24, .03), (-.17, -.05), (-.02, -.09), (.12, -.06), (.22, .01), (.17, .10), (.04, .16), (-.12, .15)])])
    S = [(-.06, -.275, .23), (.05, -.27, .24), (-.17, -.235, .225), (.16, -.23, .23), (.27, -.19, .22), (-.28, -.19, .225), (0, -.215, .25), (.105, -.20, .235), (-.11, -.20, .235), (.37, -.145, .21), (-.38, -.145, .215), (-.215, -.155, .23), (.21, -.15, .225), (.45, -.09, .20), (-.45, -.085, .205), (.32, -.085, .215), (-.33, -.085, .22), (.40, -.015, .20), (-.41, -.01, .205), (.455, .06, .185), (-.455, .065, .19), (.355, .065, .19), (-.355, .07, .195), (.42, .135, .175), (-.42, .14, .18), (.31, .15, .17), (-.30, .16, .175), (-.21, .215, .165), (.21, .215, .16), (.11, .265, .15), (-.11, .268, .155), (0, .305, .145), (-.40, .045, .19), (.405, .05, .185), (-.265, .10, .17), (.265, .11, .165), (-.055, .235, .13), (.055, .24, .135), (-.36, .195, .16), (.36, .20, .155), (.16, .27, .12), (-.165, .265, .12)]; f.drift('#c0b04a', [(-.09, .02, .040), (.10, .09, .045), (.02, -.05, .035), (-.03, .11, .03)])
    no = {0: (), 1: (9, 25, 28, 34, 35, 40), 2: (11, 17, 22, 26, 29, 33, 34, 36, 37), 3: (23, 25, 28, 34, 35, 37, 40)}[v]; f_ = lambda y, g: (y, g)
    more = {0: [], 1: [f_(-.05, lambda: f.stone(.13, -.05, .062, '#8a8468')), f_(.20, lambda: f.stone(.28, .20, .050, '#8a8468')), f_(.12, lambda: f.stone(-.22, .125, .040, '#8a8468'))], 2: [f_(-.12, lambda: f.birch(-.19, -.12, .27)), f_(.0, lambda: f.birch(.38, .0, .26)), f_(.09, lambda: f.birch(-.34, .09, .25)), f_(.235, lambda: f.birch(.12, .235, .22))],
            3: [f_(.16, lambda: (f.shade(.20, .185, .13, .022), f.line([(.10, .195), (.29, .150)], '#5f3c1f', .040), f.line([(.10, .187), (.29, .142)], '#94693a', .016), f.oval(.098, .1915, .014, .020, '#d3a873'))), f_(.14, lambda: (f.shade(-.16, .165, .055, .016), f.poly([(-.215, .170), (-.19, .135), (-.185, .115), (-.145, .115), (-.14, .135), (-.115, .170), (-.165, .160)], '#5f3c1f'), f.oval(-.165, .115, .021, .010, '#d3a873')))]}[v]
    for _, g in sorted([(y, (lambda x=x, y=y, h=h: f.spruce(x + f.R.uniform(-.010, .010), y, h * f.R.uniform(.88, 1.04), f.R.random() * .8))) for i, (x, y, h) in enumerate(S) if i not in no] + more, key=lambda t: t[0]): g()
    return f

def gory(v, high):      # one mountain with its spurs across the back of the field, low rocks and grass in front of it; 2: cut into steps, 3: a wooden crane, 4: a round quarry
    f = Field(v + 3 if v < 2 else v % 2 * 3 + 6, high); G = '#868544'; f.ground('#868544', '#7c7d3f', [('#a09a50', [(-.22, .10), (-.02, .04), (.24, .07), (.18, .19), (-.10, .21)])]); snow = .5 * (v in (1, 3, 4)); L, D = '#a5a19a', '#55545a'; P, S = '#b3ada0', '#a9a69f'
    f.peak((.055, (-.462, -.462, -.425, -.462, -.425)[v]), (-.37, -.115), (.44, -.150), .06, L, D, snow, G, 8); f.peak((-.15, -.335), (-.490, -.085), (.06, -.070), .035, L, D, snow * .6, G, 4)
    if v < 2: f.peak((.275, -.315), (.05, -.050), (.490, -.080), .045, L, D, snow * .9, G, 5)
    if v < 4: f.peak((-.27, -.100), (-.47, .015), (-.10, .010), .022, L, D, 0, G, 7)
    if v < 2: f.peak((.32, -.165), (.13, .000), (.485, .015), .028, L, D, snow * .5, G, 6)
    if v == 2:      # four wide steps up the right side of the mountain
        f.peak((.275, -.325), (-.04, -.030), (.490, -.040), .02, L, D, 0, G, 5); f.poly([(-.10, .045), (.07, .005), (.38, .040), (.30, .090), (.08, .105)], P)
        for a, b, y in ((.205, .325, -.235), (.140, .375, -.170), (.075, .420, -.100), (.005, .400, -.030)): n = 4; f.poly([(a - .02, y - .012), (b + .01, y + .018), (b + .01, y - .030), (a + .05, y - .050)], '#b9b5ac'); f.cut([between((a, y), (b, y + .030), i / n) for i in range(n + 1)], .058)
        f.peak((.440, -.235), (.300, .045), (.490, .010), .030, L, D, 0, G, 6)
        for x, y, z in ((-.015, .055, .040), (.035, .040, .036), (.155, .085, .042), (.195, .080, .036)): f.block(x, y, z)
    if v == 3:      # a bench cut into the right spur, the crane on it
        f.peak((.255, -.215), (.05, -.020), (.490, -.050), .04, L, D, snow * .4, G, 5); f.poly([(.12, -.080), (.24, -.120), (.44, -.090), (.45, -.040), (.28, -.050), (.12, -.045)], '#b9b5ac'); f.cut([(.11, -.060), (.18, -.052), (.26, -.056), (.35, -.040), (.455, -.045)], (.030, .060, .085, .085, .060)); f.poly([(.08, .015), (.19, -.010), (.30, .035), (.24, .065), (.12, .055)], P); f.peak((.41, -.070), (.27, .055), (.488, .040), .020, L, D, 0, G, 6)
        for x, y, z in ((.135, .032, .042), (.175, .050, .044), (.215, .034, .038)): f.block(x, y, z)
        W1, W2 = '#8a5f36', '#5a3b20'; f.shade(.27, -.080, .075, .018); f.line([(.215, -.085), (.300, -.085)], W2, .020); f.line([(.220, -.090), (.262, -.150)], W2, .012); f.line([(.265, -.085), (.262, -.215)], W1, .022); f.line([(.170, -.228), (.285, -.200)], W1, .018); f.line([(.262, -.160), (.205, -.215)], W2, .011); f.line([(.178, -.222), (.178, -.150)], '#4a3b2a', .006); f.block(.178, -.115, .044)
    if v == 4:      # benches in a half circle round a floor of pale stone
        f.peak((.39, -.200), (.22, -.040), (.490, -.055), .02, L, D, snow * .7, G, 5); f.poly(blot(-.01, .060, .335, .085), P); arc = lambda a, b, y: [(-.005 + a * math.cos(t), y - b * math.sin(t)) for t in [math.pi * (1 - i / 10) for i in range(11)]]
        for a, b, y, h in ((.415, .115, -.005, .070), (.360, .080, .025, .060), (.300, .046, .050, .046)): l = arc(a, b, y); f.poly([*[(x, q - .032) for x, q in l], *l[::-1]], '#b9b5ac'); f.cut(l, [h * k for k in (.25, .6, .9, 1, 1, 1, 1, 1, .9, .6, .25)])
        for x, y, z in ((-.12, .055, .040), (.135, .075, .046), (.185, .070, .040), (.10, .125, .036)): f.block(x, y, z)
        for x, y, q in ((-.415, .050, .075), (-.345, .075, .060), (.405, .055, .075), (.335, .085, .055)): f.stone(x, y, q, '#96938d')      # the benches run out into rock
        for a, b in (((-.222, -.055), (-.170, .070)), ((-.200, -.060), (-.148, .062))): f.line([a, b], '#7d5732', .008)
        for i in range(1, 6): f.line([between((-.222, -.055), (-.170, .070), i / 6), between((-.200, -.060), (-.148, .062), i / 6)], '#7d5732', .006)
    for x, y, r in ((-.33, .120, .115), (-.23, .135, .060), (.30, .175, .100), (.39, .165, .055), (-.09, .265, .085), (-.01, .275, .045)): f.stone(x, y + .03 * (v == 4), r * (.75 if v == 4 else 1), '#8d8a85')      # low rocks
    if v < 2: f.stone(.13, .085, .032, '#96938d')
    f.drift('#75604f', [(.20, .045 if v < 2 else .150, .05), (-.19, .200, .055), (.12, .235, .055)]); f.spruce(.05, .305, .075, .1); f.spruce(.43, .125, .07, .1); f.spruce(-.445, .165, .06, .1); return f

def zboze(v, high):      # ripe grain; the first kind in strips with green ones between, the second one field in calm rows
    f = Field(v + 7, high)
    if v:
        f.ground('#7e7c33', '#6f7130'); top = lambda x, i: -.47 + i * .102 - .15 * x + .009 * math.sin(x * 9 + i * 1.3); xs = [-.5 + k / 80 for k in range(81)]; low = [(x, .315 - .30 * abs(x + .02) - .012 * math.sin(x * 23)) for x in xs]
        cut = f.im; f.im = cut.copy(); f.d = ImageDraw.Draw(f.im); f.poly([(-.5, -.5), (.5, -.5), (.5, .5), (-.5, .5)], '#b5782a')
        for i in range(10):      # a row: its lit back, and the shade in front of it
            t = [top(x, i) for x in xs]; f.poly([*zip(xs, t), *[(x, y + .071 + .004 * math.sin(x * 14 + i)) for x, y in zip(xs, t)][::-1]], '#cf9438'); f.poly([*f.ears([*zip(xs, t)]), *[(x, y + .032 + .005 * math.sin(x * 11 + i * 2)) for x, y in zip(xs, t)][::-1]], '#e6b45a')
        m = f.mask([*low, (.5, -.5), (-.5, -.5)]); cut.paste(f.im, mask=m); cut.putalpha(f.mask(HEX)); f.im = cut; f.d = ImageDraw.Draw(cut); f.glaze([*low, *[(x, y + .016) for x, y in low[::-1]]], '#2b230a', .40, .004); f.stone(-.24, .245, .036); f.tufts([(-.40, .195), (.12, .290), (.36, .200), (-.05, .325)], '#a09a48'); return f
    f.ground('#7d7a35', '#747432');
    own = f.im.getchannel('A'); step = [k / 40 for k in range(41)]
    for x0, x1, y, h, ripe in ((-.60, .28, -.345, .125, 0), (-.30, .60, -.215, .125, 1), (-.60, -.02, -.105, .130, 1), (.00, .60, -.070, .125, 0), (-.60, .02, .045, .125, 0), (-.45, .70, .080, .140, 1), (-.16, .60, .225, .125, 0)):      # strips along a hillside: each runs out to a point inside the field, its back is lit and its near side dark
        a, b = ('#d99a49', '#a4682a') if ripe else ('#7c7f38', '#474e20'); full = lambda k: min(1, ((k if abs(x0) < .5 else 1) * 4 + .02), ((1 - k if abs(x1) < .5 else 1) * 4 + .02)) ** .85
        at = lambda k, d: (x0 + (x1 - x0) * k, y - .225 * (x0 + (x1 - x0) * k) - .030 * math.sin((x0 + (x1 - x0) * k + .5) * math.pi) + h * (.5 + (d - .5) * full(k))); band = lambda p, q: [*[at(k, p) for k in step], *[at(k, q) for k in step[::-1]]]
        f.glaze(band(.2, 1.10), '#1d1a08', .5, .006); f.poly(band(0, 1), b); f.poly([*f.ears([at(k, 0) for k in step], 40), *[at(k, .62) for k in step[::-1]]], a); f.glaze(band(.60, .80), a, .55, .004); f.glaze(band(.10, .30), mix(a, '#ffe09a', .45), .6, .006); f.glaze(band(.46, .54), b, .30, .004)
    f.im.putalpha(own); f.bush(-.02, -.315, .075, '#6b6a30', '#3f4120'); f.bush(-.17, -.285, .05, '#7b6a45', '#4a4228'); f.stone(.20, -.285, .055); f.poly(curve([(-.07, .045), (.03, .005), (.13, .03), (.10, .075), (-.02, .085)], closed=True), '#a98a5c'); f.stone(-.09, .065, .036); f.tufts([(.02, .09), (.14, .035), (-.08, .315)], '#a09a48'); return f

def owce(v, high):      # a meadow with a few sheep: the even ones are one place with its sheep elsewhere, the odd ones are glades (1 oaks, 3 a hut with a fence, 5 hills, 7 long grass and a path, 9 birches and a wall)
    f = Field(v + 23, high); f.ground('#a9a048', '#959040', [('#b4aa50', [(-.34, -.02), (-.12, -.14), (.17, -.11), (.36, .0), (.17, .17), (-.18, .19)])]); WOOD, OLD = '#8f7658', '#54432f'; LEAF = ('#5f6a26', '#7f8a30', '#747e2b', '#a0a540')
    if v % 2 == 0:
        for x, y, h in ((-.36, -.080, .15), (-.265, -.090, .215), (-.17, -.150, .225), (-.09, -.175, .175), (.01, -.175, .245), (.115, -.190, .185), (.21, -.205, .11), (.30, -.165, .11), (-.45, -.040, .10), (.44, .110, .125), (-.40, .165, .12), (-.21, .255, .10)): f.spruce(x, y, h, .15)
        for x, y, r in ((.21, -.170, .055), (.345, .195, .058), (.26, .210, .025), (-.11, .295, .030)): f.stone(x, y, r)
        for x, y, r in ((.36, -.115, .036), (-.35, -.005, .046), (.02, .300, .044)): f.bush(x, y, r, '#a49a35', '#6a6a28')
    if v == 1:
        for x, y, h in ((-.225, -.195, .17), (-.11, -.230, .11), (.010, -.215, .175), (.11, -.235, .09), (.215, -.205, .16), (.32, -.185, .11), (-.37, -.005, .215)): f.oak(x, y, h)
        f.bush(.40, -.025, .070, '#8f9738', '#4d5620'); f.bush(.355, .025, .055, '#a5a038', '#6a6a28'); f.shade(-.27, .200, .080, .016); f.line([(-.345, .165), (-.205, .205)], '#5d452c', .026); f.line([(-.33, .190), (-.21, .180)], '#80633f', .020)
        for x, y, r in ((.23, -.200, .034), (-.29, -.215, .028), (-.425, .165, .030), (.40, .165, .032), (-.13, .275, .038)): f.stone(x, y, r)
    if v == 3:
        f.spruce(-.23, -.200, .175, .3); f.spruce(-.115, -.195, .165, .3); f.spruce(-.17, -.180, .225, .3); rail = [(-.145, -.125), (-.06, -.148), (.03, -.160), (.135, -.158), (.24, -.142), (.345, -.110), (.46, -.065)]
        for h in (.022, .046): f.line([(x, y - h) for x, y in rail], WOOD, .009)
        for x, y in rail: f.line([(x, y), (x, y - .064)], OLD, .013)
        x, y = -.25, -.095; f.shade(x + .03, y + .010, .11, .024); f.poly([(x - .070, y - .025), (x + .010, y + .008), (x + .010, y - .078), (x - .034, y - .125), (x - .070, y - .090)], '#7d6d5a'); f.poly([(x + .010, y + .008), (x + .070, y - .022), (x + .070, y - .095), (x + .010, y - .078)], '#574a3c'); f.poly([(x - .034, y - .132), (x + .010, y - .072), (x + .085, y - .092), (x + .042, y - .152)], '#8f8a3a'); f.poly([(x - .034, y - .132), (x + .010, y - .072), (x + .002, y - .066), (x - .034, y - .115), (x - .078, y - .078), (x - .082, y - .088)], '#5d5a28'); f.poly([(x + .026, y), (x + .054, y - .014), (x + .054, y - .070), (x + .026, y - .058)], '#3a2f24'); f.poly([(x - .050, y - .050), (x - .024, y - .040), (x - .024, y - .066), (x - .050, y - .076)], '#2f281f')
        f.shade(.165, -.095, .05, .012); f.poly([(.115, -.120), (.205, -.100), (.200, -.080), (.122, -.098)], WOOD); f.poly([(.115, -.120), (.130, -.128), (.214, -.108), (.205, -.100)], OLD)
        for x, y, r in ((.265, -.090, .044), (-.425, -.040, .040), (-.365, .160, .052), (.325, .185, .060), (.44, .150, .024)): f.stone(x, y, r)
        for x, y, r in ((.42, -.040, .040), (-.43, .130, .044), (.02, .290, .052)): f.bush(x, y, r, '#a49a35', '#6a6a28')
    if v == 5:      # low hills: each a lit back over the shade of the one in front
        for top in ([(-.50, -.115), (-.30, -.150), (-.10, -.170), (.03, -.130), (.10, -.095)], [(-.18, -.030), (-.02, -.080), (.16, -.110), (.34, -.085), (.50, -.030)], [(-.50, .055), (-.40, .035), (-.28, .055), (-.15, .115), (-.05, .140)], [(.02, .120), (.18, .085), (.34, .040), (.50, .015)]):
            c = curve(top); up = [math.sin(i / (len(c) - 1) * math.pi) ** .5 for i in range(len(c))]; f.glaze([*c, *[(x, y - .050 * k) for (x, y), k in [*zip(c, up)][::-1]]], '#5a5e1e', .42, .010); f.poly([*c, *[(x, y + .055 * k) for (x, y), k in [*zip(c, up)][::-1]]], '#b9b254'); f.glaze([*[(x, y + .020) for x, y in c], *[(x, y + .020 + .065 * k) for (x, y), k in [*zip(c, up)][::-1]]], '#a89f48', .9, .012)
        f.im.putalpha(f.mask(HEX)); f.spruce(-.13, -.190, .165, .25); f.spruce(.045, -.205, .135, .25); f.spruce(-.045, -.205, .205, .25); f.oak(.155, -.190, .165)
        for x, y, r in ((.235, -.150, .050), (-.21, -.155, .024), (-.44, .175, .050), (.45, .080, .024), (.045, .300, .050)): f.stone(x, y, r)
        for x, y, r in ((-.40, -.120, .042), (.42, .150, .044), (-.21, .245, .040)): f.bush(x, y, r, '#a49a35', '#6a6a28')
    if v == 7:
        p = curve([(.245, -.255), (.180, -.205), (.200, -.180), (.05, -.140), (-.12, -.115), (-.19, -.070), (-.155, -.010), (-.23, .040), (-.36, .080), (-.41, .140), (-.52, .190)]); f.line(p, '#83703a', .034); f.line(p, '#bf9a68', .022); f.im.putalpha(f.mask(HEX))
        for x, y, r in ((-.40, -.125, .115), (-.43, -.040, .090), (.41, -.060, .105), (.36, .115, .125), (-.24, .205, .110), (.07, .235, .130)):      # long dry grass, all of it leaning one way
            f.poly(blot(x, y, r, r * .26, f.R), '#a98f3f'); f.poly([q for i in range(9) for q in ((x - r + r * i * .22, y + r * .10 * math.sin(i)), (x - r * .72 + r * i * .22, y - r * .42 - r * .10 * math.sin(i * 2)))] + [(x + r, y + r * .16), (x - r * .6, y + r * .22)], '#cdb159')
        f.im.putalpha(f.mask(HEX))
        for x, y, r in ((-.27, -.200, .060), (-.10, -.235, .075), (.10, -.245, .060), (.16, -.225, .055), (.30, -.190, .055), (0, -.255, .070), (.0, .300, .040)): f.bush(x, y, r, '#8f9738', '#4d5620')
        for x, y, h in ((-.185, -.185, .200), (.015, -.215, .235), (.235, -.195, .140)): f.birch(x, y, h, LEAF)
        for x, y, r in ((-.33, -.170, .040), (.36, -.150, .034), (-.44, .040, .034), (.455, -.010, .026), (.16, .250, .056), (-.33, .220, .030)): f.stone(x, y, r)
    if v == 9:
        for y, g in sorted([(y, lambda x=x, y=y, h=h: f.birch(x, y, h, LEAF)) for x, y, h in ((-.14, -.215, .235), (-.045, -.225, .265), (.045, -.220, .240), (.20, -.215, .165), (-.445, -.050, .260), (-.37, -.035, .235), (-.405, -.015, .270))] + [(-.215, lambda: f.spruce(-.225, -.215, .20, .15)), (-.222, lambda: f.spruce(.13, -.222, .215, .15))], key=lambda t: t[0]): g()
        w = curve([(.255, -.205), (.33, -.190), (.42, -.150), (.465, -.090), (.440, -.030), (.375, .015)], 3); f.glaze([*w, *[(x - .030, y + .022) for x, y in w[::-1]]], '#17180a', .35, .006)
        for i, (a, b) in enumerate(zip(w, w[1:])): f.poly([a, b, (b[0], b[1] - .046), (a[0], a[1] - .046)], mix('#8f8b80', '#55534e', (.1, .4, .25)[i % 3]))
        f.poly([*[(x, y - .044) for x, y in w], *[(x + .012, y - .060) for x, y in w[::-1]]], '#b0aa97'); f.stone(.335, .015, .030); f.stone(.30, .045, .022)
        for x, y, r in ((-.40, .165, .044), (.42, .150, .050), (.345, .195, .030), (-.16, .260, .042)): f.stone(x, y, r)
        for x, y, r in ((.455, .040, .028), (-.445, .135, .034), (-.05, .300, .044), (-.445, .035, .040)): f.bush(x, y, r, '#a49a35', '#6a6a28')
    BLACK = ('#4a4038', '#6b5d50'); herd = {0: [(-.10, -.070, .070, 1), (.01, -.125, .068, -1), (.205, -.085, .068, -1), (.085, -.010, .070, -1), (.315, -.005, .070, -1), (-.235, .040, .072, 1), (-.065, .060, .072, -1), (.23, .100, .072, -1), (.07, .130, .074, -1), (-.195, .150, .076, 1), (.08, .230, .076, -1)],
            1: [(.055, -.130, .072, 1), (.160, -.105, .074, -1), (.115, -.085, .050, 1), (-.275, .010, .074, -1), (-.21, .035, .076, 1), (.180, .140, .072, -1)], 2: [(-.225, -.110, .076, -1), (-.150, -.075, .074, 1), (-.185, -.060, .050, -1), (.195, .030, .074, 1), (.27, .070, .074, -1), (.145, .100, .076, 1), (.225, .115, .048, -1)],
            3: [(.055, -.100, .074, 1), (.20, -.030, .072, 1), (.305, -.035, .076, -1), (.245, .000, .046, -1), (-.27, .035, .074, -1), (-.205, .100, .074, 1), (-.12, .150, .072, -1, BLACK), (.02, .210, .076, -1), (.12, .175, .076, 1)], 4: [(.05, -.115, .074, -1, None, 1), (.155, -.100, .072, 1, None, 1), (.105, -.065, .076, -1, None, 1), (-.25, .060, .074, -1), (.30, .000, .074, -1, BLACK), (-.105, .200, .076, 1), (-.050, .215, .050, -1)],
            5: [(-.13, -.085, .074, 1), (-.015, -.110, .074, -1), (.245, -.050, .074, -1), (-.29, .120, .072, -1), (.165, .200, .076, 1)], 6: [(-.12, -.095, .074, -1), (.24, -.050, .076, -1), (-.215, -.020, .076, 1), (-.30, .000, .074, -1), (-.25, .020, .048, 1), (.10, .145, .076, 1)],
            7: [(.17, -.090, .074, -1), (.25, -.055, .070, -1), (-.105, .115, .076, 1)], 8: [(.12, -.115, .076, 1), (.305, .075, .078, -1), (-.265, .100, .076, 1), (.21, .125, .072, 1)], 9: [(-.17, -.055, .072, -1, None, 1), (.12, -.105, .076, -1, None, 1), (.20, -.055, .072, 1, None, 1), (-.155, .125, .074, -1), (.225, .125, .076, -1, BLACK), (-.055, .185, .076, 1), (-.115, .175, .050, -1)]}[v]
    if v != 9: f.drift('#c2a336', [(-.40, .055, .040), (.40, .030, .045), (-.10, .235, .045)])
    for x, y, s, face, *more in sorted(herd, key=lambda h: h[1]): f.sheep(x, y + .012, s * 1.08, face, *([more[0]] if more and more[0] else []), **({'lies': True} if len(more) > 1 else {}))
    return f

def glina(v, high):      # bare red earth in low steps: where it has broken away one looks at the cut bank, and what fell lies in front of it; 1: wet, with a puddle, 2: a shelter for drying
    f = Field(v + 31, high); f.ground('#c98556', '#b66f45', [('#d18f60', [(-.30, -.06), (-.05, -.12), (.22, -.04), (.05, .02), (-.20, .02)]), ('#c68253', [(-.20, .20), (.0, .13), (.24, .15), (.12, .25), (-.06, .29)])])
    def bank(x0, x1, y, deep, slope=0., seed=1):      # its edge runs in a few straight pieces; the wall under it is highest in the middle and runs out at both ends
        R = random.Random(seed); n = 7; low = [(x0 + (x1 - x0) * i / n, y + slope * i / n + (R.uniform(-.004, .004) if 0 < i < n else 0)) for i in range(n + 1)]; top = [(x + (R.uniform(-.010, .010) if 0 < i < n else 0), q - deep * k) for i, ((x, q), k) in enumerate(zip(low, (0, .50, .82, 1, .92, .80, .42, 0)))]
        f.glaze([*low, *[(x, q + .030) for x, q in low[::-1]]], '#4a200c', .38, .008); f.poly([*top, *low[::-1]], '#8a4526')
        for i in range(0, n, 2): f.poly([top[i], top[i + 1], low[i + 1], low[i]], '#a45832')      # every other face turns to the light
        f.poly([*top, *[(x, q - .013 * math.sin(i / n * math.pi)) for i, (x, q) in enumerate(top)][::-1]], '#e0a477')      # the trodden edge
        for i in (2, 5): x, q = low[i]; r = deep * .55; f.poly([(x - r, q + .010), (x - r * .3, q - r * .42), (x + r * .35, q - r * .30), (x + r * 1.1, q + .012)], '#bd7448'); f.poly([(x + r * .05, q + .012), (x + r * .35, q - r * .30), (x + r * 1.1, q + .012)], '#8f4d2c')      # earth that has slid down
    if v: f.bush(-.29, -.225, .062, '#a39a70', '#4a4a26'); f.bush(-.19, -.262, .062, '#6f7434', '#3b421f'); f.bush(-.04, -.285, .085, '#6b6f33', '#3b421f'); f.bush(.075, -.285, .066, '#747a36', '#3f4620'); f.stone(.195, -.245, .080, '#7f7a70'); f.bush(.31, -.210, .055, '#6f7434', '#3f4620')
    if v == 1:
        bank(-.475, -.13, -.075, .080, -.080, 4); bank(-.19, .28, -.140, .072, .010, 2); bank(.22, .475, -.120, .060, .065, 8); bank(.12, .455, .165, .058, -.055, 6); bank(.29, .475, .045, .036, -.030, 3)
        for p in ([(-.02, -.095), (-.12, -.050), (-.16, .020), (-.30, .055)], [(-.33, .075), (-.22, .085), (-.13, .120), (-.17, .170), (-.30, .185)]): c = curve(p); f.line(c, '#a55b38', .012); f.line([(x, y + .010) for x, y in c], '#d6976a', .006)      # ruts
        w = curve([(-.38, -.020), (-.30, -.065), (-.19, -.070), (-.17, -.045), (-.24, -.005), (-.33, .015)], closed=True); f.poly([(x * 1.05 + .013, y * 1.12 + .006) for x, y in w], '#8a4526'); f.poly(w, '#7d5a35'); f.poly(curve([(-.34, -.022), (-.28, -.052), (-.21, -.054), (-.25, -.026)], closed=True), '#b08b5c')
        f.tufts([(-.42, -.030), (-.385, -.045), (-.44, .010), (-.245, -.085), (-.205, -.090)], '#a19a48', .062); f.tufts([(-.43, .105), (-.34, .100), (.27, .010), (.37, -.075), (.44, -.090), (.42, .095), (-.17, .250), (.16, .270), (.41, .190), (0, .325), (-.03, -.180)], '#8f9040', .040); f.bush(-.35, .195, .075); return f
    if v == 2:
        bank(-.13, .37, -.120, .090, .010, 5); f.shade(-.285, -.105, .13, .028)
        for x, y in ((-.265, -.165), (-.155, -.160)): f.line([(x, y), (x, y - .060)], '#5f4327', .012)
        f.block(-.345, -.125, .055, '#a5512f'); T = [(-.415, -.180), (-.350, -.245), (-.205, -.265), (-.140, -.215), (-.292, -.190), (-.350, -.238)]
        for x, y in ((-.395, -.120), (-.290, -.105), (-.150, -.145)): f.line([(x, y), (x, y - .085)], '#8f6a40', .014)
        f.poly([(-.415, -.180), (-.352, -.250), (-.290, -.180), (-.305, -.180), (-.352, -.228), (-.398, -.176)], '#8f6a40'); f.poly([(-.352, -.250), (-.205, -.272), (-.138, -.212), (-.290, -.180)], '#7a5136')
        for k in (.33, .66): f.line([between((-.352, -.250), (-.290, -.180), k), between((-.205, -.272), (-.138, -.212), k)], '#5e3c27', .006)
        f.block(.135, -.075, .072, '#b9603a'); x, y, r = .245, -.075, .042; f.shade(x + r * .3, y + .004, r * 1.2, r * .30); f.poly([(x - r, y), (x - r * .4, y - r * .48), (x, y - r * .62), (x + r * .4, y - r * .40), (x + r, y), (x, y + r * .16)], '#cd8759'); f.poly([(x, y - r * .62), (x + r * .4, y - r * .40), (x + r, y), (x, y + r * .16)], '#8f4d2c')
        f.bush(-.42, .025, .058); f.bush(-.36, .190, .058); f.bush(.42, .150, .050); f.stone(-.12, .275, .022); f.stone(.34, .195, .022); f.tufts([(-.40, -.070), (-.44, .080), (.44, .040), (.36, -.025), (.12, -.040), (-.17, .235), (.26, .235), (0, .325)], '#8f9040', .032); return f
    bank(-.26, .14, -.175, .042, .012, 2); bank(-.45, -.10, -.080, .046, .030, 3); bank(-.07, .46, .010, .066, .045, 5); bank(-.33, .14, .165, .066, .035, 9)
    for x, y, r in ((.27, .185, .070), (.36, .150, .045)): f.shade(x + r * .3, y + .004, r * 1.2, r * .30); l = [(x - r, y), (x - r * .55, y - r * .34), (x - r * .1, y - r * .62), (x + r * .3, y - r * .44), (x + r, y)]; f.poly([*l, (x + r * .1, y + r * .16)], '#cd8759'); f.poly([l[2], *l[3:], (x + r * .1, y + r * .16)], '#8f4d2c')
    f.bush(.27, -.235, .055, '#6f7434', '#3f4620'); f.bush(-.19, -.262, .060, '#8b7a58', '#524a2a'); f.bush(-.075, -.278, .062, '#6b6f33', '#3b421f'); f.bush(.055, -.278, .066, '#747a36', '#3f4620'); f.stone(.175, -.255, .060, '#7f7a70'); f.bush(.30, -.085, .060); f.bush(-.37, .095, .058); f.bush(-.29, .235, .050); f.tufts([(-.43, -.02), (.08, .045), (.42, .115), (.02, .265), (-.10, .02)], '#989045'); return f

def pust(v, high):      # waste land, each with what is left on it: a ring of stones, a tower with its wall, a hut, burnt beams
    f = Field(v + 41, high); light, dark = [('#8c7d45', '#7c7040'), ('#ae8a5e', '#9f7c55'), ('#a78a62', '#987d59'), ('#a68460', '#957453')][v]; f.ground(light, dark, [(mix(light, '#d8bd84', .22), [(-.24, .03), (-.05, -.09), (.18, -.06), (.24, .06), (.03, .13)])])
    spots = [(-.36, -.10), (-.18, -.21), (.17, -.22), (.37, -.09), (-.42, .06), (.42, .08), (-.27, .19), (.26, .195), (-.02, .29), (.08, .215), (-.12, -.285)]; f.drift('#5f5a2b' if v == 0 else '#7d5f56', [(x, y, .050 + .02 * f.R.random()) for x, y in spots[::2]], .55); f.drift('#a3924c' if v == 0 else '#c19a52', [(x, y, .045 + .02 * f.R.random()) for x, y in spots[1::2]], .6); S, L, D = '#8d8468', '#a59b7c', '#4f4733'
    def wall(pts, h):      # broken off at another height at every joint
        for (a, b), k in zip(zip(pts, pts[1:]), h): f.shade((a[0] + b[0]) / 2 + .015, (a[1] + b[1]) / 2 + .004, abs(b[0] - a[0]) * .6 + .012, .014); f.poly([a, b, (b[0], b[1] - k * .7), between(a, b, .5, 0, -k), (a[0], a[1] - k * .85)], L if b[0] - a[0] > abs(b[1] - a[1]) * 2 or b[1] < a[1] else mix(S, D, .45)); f.line([(a[0], a[1] - k * .85), between(a, b, .5, 0, -k), (b[0], b[1] - k * .7)], '#c0b590', .008)
    if v == 0:
        for x, y in sorted([(math.cos(t) * .275, math.sin(t) * .165 + .01) for t in [i * 2 * math.pi / 11 + .3 for i in range(11)]], key=lambda p: p[1]): f.upright(x, y + .02, .080 + f.R.random() * .022)
    if v == 1:
        wall([(-.27, .07), (-.24, -.02), (-.17, -.085)], (.05, .055)); wall([(-.17, -.085), (-.05, -.115), (.07, -.115)], (.055, .030)); x, y = .165, -.045; f.shade(x + .06, y + .004, .11, .030); w, h = .075, .165; f.poly([(x - w, y), (x - w, y - h * .92), (x - w * .4, y - h), (x + w * .2, y - h * .80), (x + w, y - h * .95), (x + w, y), (x + w * .5, y + .022), (x - w * .5, y + .022)], L); f.poly([(x + w * .15, y + .024), (x + w * .15, y - h * .80), (x + w, y - h * .95), (x + w, y), (x + w * .5, y + .022)], mix(S, D, .55)); f.poly([(x - w * .93, y - h * .92), (x - w * .4, y - h), (x + w * .2, y - h * .80), (x + w * .93, y - h * .95), (x + w * .4, y - h * .70), (x - w * .4, y - h * .72)], D); f.poly([(x - w * .55, y - .055), (x - w * .55, y - .085), (x - w * .25, y - .085), (x - w * .25, y - .055)], D)
        wall([(-.25, .10), (-.14, .145)], (.045,)); f.shade(.0, .165, .08, .014); f.poly([(-.075, .165), (-.075, .085), (-.03, .055), (.03, .055), (.075, .085), (.075, .165), (.035, .165), (.035, .110), (0, .085), (-.035, .110), (-.035, .165)], L); f.poly([(.035, .165), (.035, .110), (0, .085), (.012, .078), (.052, .106), (.052, .165)], D); wall([(.10, .160), (.21, .130), (.29, .085)], (.035, .045)); f.stone(.33, .02, .035, S); f.stone(-.33, .135, .032, S)
    if v == 2:
        x, y = -.07, -.045; f.shade(x + .02, y + .012, .17, .040); f.poly([(x - .12, y - .02), (x - .12, y - .150), (x - .105, y - .235), (x - .045, y - .235), (x - .035, y - .175), (x, y - .115), (x, y + .015)], L); f.poly([(x, y + .015), (x, y - .115), (x + .045, y - .085), (x + .085, y - .125), (x + .125, y - .075), (x + .125, y - .02)], mix(S, D, .45)); f.poly([(x - .060, y - .235), (x - .045, y - .235), (x - .035, y - .175), (x - .050, y - .160)], mix(S, D, .55)); f.poly([(x - .085, y - .012), (x - .085, y - .085), (x - .045, y - .078), (x - .045, y - .002)], '#2f281c'); f.line([(x, y - .115), (x + .085, y - .165)], '#4f3a26', .012); f.line([(x + .02, y - .105), (x + .05, y - .155)], '#4f3a26', .010)
        wall([(-.33, -.045), (-.30, .03), (-.20, .065)], (.035, .035)); dead(f, .13, -.075, .15); f.shade(.235, .008, .05, .014); f.poly([(.185, .0), (.185, -.040), (.275, -.040), (.275, .0), (.23, .014)], S); f.oval(.23, -.040, .045, .016, '#2f281c'); f.stone(.17, .195, .040, S); f.stone(-.17, .235, .030, S)
    if v == 3:
        def frame(x, y, s):      # what is left of a burnt house: posts, a ridge beam, ashes
            f.glaze(blot(x, y - .01 * s, .115 * s, .042 * s, f.R), '#231b14', .75, .004)
            for a, b in (((-.09, 0), (-.09, -.055)), ((.02, .022), (.02, -.045)), ((.095, -.012), (.095, -.085)), ((-.09, -.05), (.0, -.115)), ((.0, -.115), (.095, -.08)), ((.02, -.04), (.045, -.10)), ((-.09, -.012), (.02, .012)), ((.02, .012), (.095, -.02))): f.line([(x + a[0] * s, y + a[1] * s), (x + b[0] * s, y + b[1] * s)], '#32271d', .017 * s)
        frame(-.12, -.115, 1.05); frame(.27, .085, 1.05); frame(-.30, .055, .75); f.glaze(blot(.19, -.105, .085, .032, f.R), '#231b14', .7, .004); f.poly([(.155, -.095), (.165, -.150), (.18, -.155), (.18, -.215), (.215, -.215), (.215, -.150), (.23, -.140), (.235, -.095), (.195, -.085)], S); f.poly([(.200, -.086), (.200, -.215), (.215, -.215), (.215, -.150), (.23, -.140), (.235, -.095)], D); f.glaze(blot(-.02, .205, .11, .034, f.R), '#231b14', .7, .004); f.line([(-.12, .200), (.07, .215)], '#32271d', .016); f.line([(-.06, .215), (.03, .175)], '#32271d', .014)
    f.tufts([(-.40, .015), (.38, .165), (-.16, .285), (.29, -.185)], '#8f8340'); return f
def dead(f, x, y, h):
    f.shade(x + h * .2, y + .002, h * .34, h * .07)
    for a, b, w in (((0, 0), (.03, .52), .085), ((.02, .34), (-.24, .70), .05), ((.03, .48), (.22, .84), .05), ((.03, .50), (-.05, .98), .042), ((.13, .67), (.33, .70), .03)): f.line([(x + a[0] * h, y - a[1] * h), (x + b[0] * h, y - b[1] * h)], '#4f3d2c', w * h)

def grass(like, w=540, h=360):      # the ground between the fields and along the coast: one green, a little lighter and darker in broad soft spots; it repeats without a seam
    R = np.random.default_rng(5); X, Y = np.meshgrid(np.arange(w) / w, np.arange(h) / h); n = sum(math.pow(.75, i) * np.sin(2 * math.pi * (a * X + b * Y) + c) for i, (a, b, c) in enumerate(zip(R.integers(-5, 6, 9), R.integers(1, 5, 9), R.random(9) * 7))); k = np.tanh(n * .9)[..., None]; k -= k.mean()
    return Image.fromarray((mean(like) * (1 + .07 * k) + .5).clip(0, 255).astype('uint8'))

KINDS = {'las': las, 'gory': gory, 'zboze': zboze, 'owce': owce, 'glina': glina, 'pust': pust}
def tone(name, like): return None if name[:-1] == 'las' else mean(like)      # the forest keeps its own colours, a little lighter than the painted one (review of 0.3.0, point 194)
def picture(name, like): return KINDS[name[:-1]](int(name[-1]), like.height * 1.25).out(tone(name, like))
fields = lambda parts: [f[:-5] for f in sorted(os.listdir(parts)) if f.endswith('.webp') and f[:-6] in KINDS]

def build(parts, out):
    os.makedirs(out); names = fields(parts); load = lambda n: Image.open(f'{parts}/{n}.webp').convert('RGBA')
    for n in names:
        like = load(n); im = picture(n, like); want = tone(n, like); far = 0 if want is None else np.abs(mean(im) - want).max(); assert far < 3, f'{n}: its mean colour is {far:.1f} away from the detailed picture'; im.save(f'{out}/{n}.webp', quality=86, method=4)
    grass(load('trawa')).save(f'{out}/trawa.webp', quality=80); return [*names, 'trawa']

if __name__ == '__main__':
    parts, to = sys.argv[1:]; names = fields(f'{parts}/parts'); sheet = Image.new('RGB', (6 * 400, -(-len(names) // 3) * 306), (148, 148, 51))
    for i, n in enumerate(names):
        like = Image.open(f'{parts}/parts/{n}.webp').convert('RGBA'); im = picture(n, like).resize(like.size, Image.LANCZOS)
        for k, p in enumerate((like, im)): sheet.paste(p, ((i % 3 * 2 + k) * 400 + 8, i // 3 * 306 + 300 - p.height), p)
    sheet.save(to)
