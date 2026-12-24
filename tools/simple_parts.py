"""The simple pictures of the fields (simple/ of the built app), for the picture quality "Simple": drawn here out of a few clean shapes, a picture of its own for every kind of field.
Each is as large as the detailed one of the same name (twice as large in pixels as src/board.js counts), so it stands in the same place. Used by tools/build-round10-app.py. A look at them: python tools/simple_parts.py <folder with parts/> <picture to write>"""
import math, os, random, sys
import numpy as np
from PIL import Image, ImageDraw
W, SS = 640, 2; U = W * SS      # pixels of a field in the finished picture; drawn so many times larger, for smooth edges
rgb = lambda c: tuple(int(c[i:i + 2], 16) for i in (1, 3, 5)); mix = lambda a, b, k: tuple(round(x + (y - x) * k) for x, y in zip(rgb(a) if isinstance(a, str) else a, rgb(b) if isinstance(b, str) else b))
HEX = [(0, -.357), (.4875, -.1795), (.4875, .1795), (0, .357), (-.4875, .1795), (-.4875, -.1795)]      # the ground of a field; around it the white line is free

def curve(pts, n=10, closed=False):      # a soft line through the points
    p = [pts[-1], *pts, pts[0], pts[1]] if closed else [pts[0], *pts, pts[-1]]; out = []
    for i in range(1, len(p) - 2):
        a, b, c, d = p[i - 1:i + 3]
        for k in range(n): t = k / n; out.append(tuple(.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3) for j in (0, 1)))
    return out if closed else out + [pts[-1]]

class Field:      # x to the right, y towards us, both in field widths from the middle of the field; the light comes from the left
    TOP = .62
    def __init__(self, seed, high): self.sky = high / W - .41; self.im = Image.new('RGBA', (round(1.2 * U), round((self.TOP + .41) * U))); self.d = ImageDraw.Draw(self.im); self.R = random.Random(seed)      # sky: how far above the middle of the field its picture reaches
    def at(self, p): return ((p[0] + .6) * U, (p[1] + self.TOP) * U)
    def poly(self, pts, col): self.d.polygon([self.at(p) for p in pts], fill=(*(rgb(col) if isinstance(col, str) else col), 255))
    def line(self, pts, col, w): q = [self.at(p) for p in pts]; self.d.line(q, fill=(*(rgb(col) if isinstance(col, str) else col), 255), width=max(1, round(w * U)), joint='curve')
    def oval(self, x, y, a, b, col): (u, v), c = self.at((x, y)), col if isinstance(col, tuple) else rgb(col); self.d.ellipse([u - a * U, v - b * U, u + a * U, v + b * U], fill=(*c, 255))
    def glaze(self, pts, col, a):      # see-through: laid over what is there
        o = Image.new('L', self.im.size); ImageDraw.Draw(o).polygon([self.at(p) for p in pts], fill=round(255 * a)); own = self.im.getchannel('A'); self.im.paste(Image.new('RGBA', self.im.size, (*rgb(col), 255)), mask=o); self.im.putalpha(own); self.d = ImageDraw.Draw(self.im)
    def shade(self, x, y, a, b, k=.26): self.glaze([(x + a * math.cos(t / 20 * math.pi), y + b * math.sin(t / 20 * math.pi)) for t in range(40)], '#1c2410', k)
    def ground(self, light, dark, patches=()):
        w, h = self.im.size; X, Y = np.meshgrid(np.arange(w) / U - .6, np.arange(h) / U - self.TOP); k = np.clip(.5 + X * .35 + Y * .95, 0, 1)[..., None]; g = np.array(rgb(light)) * (1 - k) + np.array(rgb(dark)) * k; m = Image.new('L', (w, h)); ImageDraw.Draw(m).polygon([self.at(p) for p in HEX], fill=255)
        for col, pts in patches: q = Image.new('L', (w, h)); ImageDraw.Draw(q).polygon([self.at(p) for p in curve(pts, closed=True)], fill=255); z = (np.asarray(q) / 255.)[..., None]; g = g * (1 - z) + np.array(rgb(col) if isinstance(col, str) else col) * z
        self.im = Image.merge('RGBA', (*Image.fromarray(g.astype('uint8')).split(), m)); self.d = ImageDraw.Draw(self.im)
    # ---- what stands on a field; x, y: its foot
    def spruce(self, x, y, h, tone=0.):
        h = min(h, y + self.sky - .004); w = h * .30; self.shade(x + w * .55, y - .002, w * .95, w * .30); self.poly([(x - h * .035, y), (x + h * .035, y), (x + h * .03, y - h * .2), (x - h * .03, y - h * .2)], '#5b3d22')
        for lo, hi, k in ((.10, .56, 1.), (.34, .78, .78), (.58, 1., .54)):
            a, b, u = y - h * hi, y - h * lo, w * k; dip = u * .24; left = curve([(x, a), (x - u * .42, a + (b - a) * .56), (x - u, b - dip * .2)], 6); right = [(2 * x - p[0], p[1]) for p in left]
            self.poly([*left, *curve([(x - u, b - dip * .2), (x - u * .5, b + dip * .62), (x, b + dip)], 5), (x, a)], mix('#5f8a3a', '#7fa548', tone)); self.poly([*right, *curve([(x + u, b - dip * .2), (x + u * .5, b + dip * .62), (x, b + dip)], 5), (x, a)], mix('#33591f' if k > .6 else '#3a6224', '#4c7a30', tone))
    def birch(self, x, y, h):
        self.shade(x + h * .14, y, h * .22, h * .07); self.line([(x, y), (x - h * .01, y - h * .5)], '#efe9d8', h * .055); self.line([(x + h * .012, y), (x + h * .006, y - h * .5)], '#b9b19c', h * .018)
        for k in (.1, .24, .36): self.line([(x - h * .024, y - h * k), (x + h * .002, y - h * k)], '#5a5347', h * .014)
        for dx, dy, r, c in ((.10, .56, .17, '#a8a02c'), (-.10, .58, .17, '#d8c23c'), (.05, .78, .18, '#bdb032'), (-.04, .80, .14, '#ecd756')): self.oval(x + dx * h, y - dy * h, r * h, r * h * .92, c)
    def bush(self, x, y, r, light='#8aa544', dark='#55752a'):
        self.shade(x + r * .3, y, r * 1.25, r * .38); self.oval(x + r * .42, y - r * .34, r * .62, r * .46, dark); self.oval(x - r * .36, y - r * .38, r * .62, r * .50, mix(light, dark, .35)); self.oval(x - r * .02, y - r * .62, r * .58, r * .50, light)
    def stone(self, x, y, r, col='#a39c8d'):
        self.shade(x + r * .3, y + r * .02, r * 1.2, r * .36); a, b, c, d, e = (x - r, y - r * .12), (x - r * .62, y - r * .78), (x + r * .12, y - r * 1.02), (x + r * .84, y - r * .52), (x + r, y - r * .02); m = (x - r * .02, y - r * .52); f = (x + r * .2, y + r * .14)
        self.poly([a, b, m, f, (x - r * .6, y + r * .1)], col); self.poly([b, c, d, m], mix(col, '#ffffff', .34)); self.poly([m, d, e, f], mix(col, '#2e2a2c', .36))
    def sheep(self, x, y, s, face=1):      # s: its length
        q = lambda u, v: (x + u * s * face, y - v * s); self.shade(x + s * .1, y, s * .58, s * .15, .30)
        for u in (-.26, -.13, .16, .28): self.line([q(u, .24), q(u, .0)], '#4a4038', s * .07)
        for u, v, r, c in ((-.30, .38, .21, '#d9cfb6'), (.26, .36, .21, '#d9cfb6'), (0, .33, .26, '#d9cfb6'), (-.24, .50, .20, '#fbf6e6'), (0, .55, .24, '#fbf6e6'), (.22, .50, .20, '#fbf6e6'), (-.02, .42, .26, '#f3ecd8')): self.oval(*q(u, v), r * s, r * s * .92, c)
        self.oval(*q(.47, .49), .12 * s, .15 * s, '#4f443b'); self.oval(*q(.37, .60), .07 * s, .04 * s, '#4f443b')
    def tuft(self, x, y, h, col):
        for k in (-.45, 0, .45): self.line([(x + k * h * .35, y), (x + k * h, y - h * (1 - abs(k) * .4))], col, h * .16)
    # A peak: its two sides meet in a broken ridge that runs down to foot; snow: how far down it is white (0: not at all)
    def peak(self, top, left, right, foot, light, dark, snow=0., seed=1):
        R = random.Random(seed); n = 5; ridge = [(top[0] + (foot[0] - top[0]) * i / n + (R.uniform(-.018, .018) if 0 < i < n else 0), top[1] + (foot[1] - top[1]) * i / n) for i in range(n + 1)]
        side = lambda end, k: [(top[0] + (end[0] - top[0]) * i / 4 + (R.uniform(-.012, .020) * k if 0 < i < 4 else 0), top[1] + (end[1] - top[1]) * i / 4 + (R.uniform(-.020, .020) if 0 < i < 4 else 0)) for i in range(5)]; l, r = side(left, -1), side(right, 1)
        self.poly([*l, *ridge[::-1]], light); self.poly([*r, *ridge[::-1]], dark)
        for i, (k, c) in enumerate(((.30, mix(light, '#ffffff', .20)), (.62, mix(light, dark, .34)))):      # a few broad faces on either side
            a, b = ridge[1 + i], ridge[3 + i]; e = (a[0] + (l[2 + i][0] - a[0]) * (.55 + k * .4), a[1] + (l[2 + i][1] - a[1]) * .7 + .03); self.poly([a, e, b], c)
        for i, c in ((1, mix(dark, light, .30)), (3, mix(dark, '#1d1c26', .24))): a, b = ridge[i], ridge[i + 1]; e = (a[0] + (r[i][0] - a[0]) * .62, a[1] + (r[i][1] - a[1]) * .5 + .04); self.poly([a, e, b], c)
        if snow:
            on = lambda line, k: next((p[0] + (q[0] - p[0]) * (k * (len(line) - 1) - i), p[1] + (q[1] - p[1]) * (k * (len(line) - 1) - i)) for i, (p, q) in enumerate(zip(line, line[1:])) if k * (len(line) - 1) <= i + 1)
            a, m, b = on(l, snow * .9), on(ridge, snow), on(r, snow); s = lambda p, q, k, d: (p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k + d); up = [q for q in ridge if q[1] < m[1]]
            self.poly([*[p for p in l if p[1] < a[1]], a, s(a, m, .28, -.035), s(a, m, .55, .022), s(a, m, .78, -.028), m, *up[::-1]], '#fbfcfa'); self.poly([*[p for p in r if p[1] < b[1]], b, s(b, m, .3, -.030), s(b, m, .6, .024), m, *up[::-1]], '#c3cfdd')
    def out(self):
        high = round((self.sky + .41) * W); im = self.im.convert('RGBa').resize((round(1.2 * W), round((self.TOP + .41) * W)), Image.LANCZOS).convert('RGBA'); return im.crop((0, im.height - high, im.width, im.height))

def rim(x, k=1.): return -.357 * k + .364 * abs(x) * k      # the far edge of the field at this x
def edge(x): return .357 - .364 * abs(x)      # and the near one

def las(v, high):      # few large spruces around a clearing
    f = Field(v + 11, high); f.ground('#8fa345', '#5f7a2d', [('#9dae4c', [(-.27, .03), (-.13, -.09), (.10, -.11), (.26, .01), (.15, .16), (-.10, .19)]), ('#abb955', [(-.17, .05), (-.05, -.05), (.12, -.04), (.17, .06), (.05, .13), (-.09, .13)])])
    S = {0: [(-.02, -.245, .25), (-.13, -.225, .235), (.11, -.215, .24), (-.23, -.17, .235), (.22, -.165, .225), (-.33, -.115, .23), (.32, -.11, .22), (-.42, -.03, .22), (.41, -.035, .215), (-.36, .055, .205), (.43, .08, .20), (-.42, .145, .195), (.35, .165, .19), (-.30, .205, .18), (.24, .235, .17), (-.17, .262, .16), (.10, .300, .155), (-.04, .315, .14)],
         1: [(-.08, -.235, .235), (.05, -.245, .25), (.17, -.20, .225), (-.19, -.20, .23), (-.29, -.135, .225), (.28, -.145, .22), (.39, -.07, .215), (-.40, -.065, .22), (-.35, .03, .205), (.43, .05, .20), (-.43, .115, .20), (.36, .135, .19), (-.31, .185, .18), (-.19, .245, .165), (.02, .315, .145)],
         2: [(-.05, -.245, .24), (.07, -.24, .24), (.18, -.19, .225), (-.31, -.135, .22), (.29, -.135, .215), (-.41, -.055, .215), (.43, .035, .20), (-.36, .045, .205), (.37, .13, .19), (-.43, .13, .19), (.26, .215, .175), (-.20, .245, .165), (.12, .285, .155), (-.02, .315, .145)],
         3: [(-.11, -.23, .235), (.01, -.25, .25), (.13, -.215, .23), (.24, -.165, .22), (-.22, -.175, .225), (.35, -.095, .215), (-.33, -.11, .22), (-.42, -.02, .21), (.42, .005, .205), (.36, .10, .195), (.42, .165, .18), (.27, .215, .175), (-.19, .25, .165), (-.05, .305, .15)]}[v]
    more = {0: [], 1: [(.23, .22, lambda: f.stone(.22, .215, .040)), (.13, .25, lambda: f.stone(.135, .255, .025))], 2: [(-.18, -.18, lambda: f.birch(-.18, -.18, .23)), (.37, -.05, lambda: f.birch(.37, -.05, .225)), (-.31, .19, lambda: f.birch(-.31, .19, .20))], 3: [(-.33, .165, lambda: (f.shade(-.31, .172, .085, .016), f.line([(-.39, .150), (-.27, .172)], '#7a4f2b', .036), f.line([(-.39, .143), (-.27, .165)], '#a06d3d', .014), f.oval(-.268, .1705, .012, .018, '#e0b985'))), (.14, .27, lambda: f.stone(.15, .265, .026))]}[v]
    for _, _, g in sorted([(y, i, (lambda x=x, y=y, h=h, i=i: f.spruce(x, y, h, f.R.random() * .9))) for i, (x, y, h) in enumerate(S)] + [(y, 50 + i, g) for i, (_, y, g) in enumerate(more)], key=lambda t: t[:2]): g()
    return f

def gory(v, high):      # a mountain with two smaller ones, on grass
    f = Field(v + 3, high); f.ground('#b4b563', '#87954a', [('#bdbb68', [(-.24, .10), (-.02, .05), (.24, .09), (.17, .21), (-.12, .22)])]); L, D = ('#b3aca3', '#6d6870') if v == 0 else ('#a9a7ab', '#62626f'); snow = .46 if v else 0
    if v == 0: f.peak((-.27, -.235), (-.485, .02), (-.06, .02), (-.23, .05), mix(L, '#ffffff', .06), D, 0, 4); f.peak((.02, -.462), (-.35, -.015), (.37, -.035), (.05, .025), L, D, 0, 8); f.peak((.29, -.245), (.08, .045), (.485, .03), (.31, .07), mix(L, '#ffffff', .10), mix(D, '#000000', .06), 0, 5)
    else: f.peak((.23, -.340), (.0, .0), (.485, .0), (.27, .03), mix(L, '#ffffff', .05), D, .50, 14); f.peak((-.10, -.462), (-.47, -.02), (.24, -.005), (-.06, .035), L, D, snow, 9); f.peak((-.33, -.165), (-.485, .055), (-.15, .055), (-.31, .08), mix(L, '#ffffff', .10), D, 0, 5); f.peak((.36, -.125), (.21, .06), (.485, .06), (.375, .08), mix(L, '#ffffff', .10), mix(D, '#000000', .06), 0, 6)
    for x, y, r in ((-.36, .115, .052), (-.28, .155, .030), (.35, .145, .046), (.12, .265, .036), (-.10, .285, .024)): f.stone(x, y, r, '#a8a199')
    f.spruce(-.43, .10, .095, .3); f.spruce(.25, .215, .10, .4); f.spruce(-.20, .245, .085, .2)
    return f

def zboze(v, high):      # bands of ripe grain; the first kind with green ones between
    f = Field(v + 7, high); f.ground('#e2ad43', '#c98d2c'); rows = 8 if v == 0 else 9; tilt = -.30 if v == 0 else -.17
    G = [('#e9b34a', '#cf8f2e'), ('#8f9a3c', '#647428')] if v == 0 else [('#f0c25a', '#dda43e'), ('#e3ac44', '#cb8e30')]; own = f.im.getchannel('A')
    for i in range(rows):      # from the back to the front: each band stands a little in front of the one behind it
        y0 = -.47 + i * (.98 / rows); top = lambda x: y0 + x * tilt + .020 * math.sin(x * 5 + i * 1.9); xs = [-.6 + 1.2 * k / 60 for k in range(61)]; a, b = G[i % 2]; h = .98 / rows
        f.poly([*[(x, top(x) - .012) for x in xs], (.6, .9), (-.6, .9)], b); f.poly([*[(x, top(x) - .012) for x in xs], *[(x, top(x) + h * .52 + .008 * math.sin(x * 9 + i)) for x in xs[::-1]]], a)
        for k in range(74): x = -.6 + 1.2 * (k + f.R.random() * .9) / 74; y = top(x); f.line([(x, y + h * .16), (x + .008, y - f.R.uniform(.014, .026))], mix(a, '#fff3c4', .30 if i % 2 == 0 or v else .16), .0056)      # the ears stand out against the band behind
        for k in range(30): x = -.6 + 1.2 * (k + f.R.random()) / 30; y = top(x) + h * f.R.uniform(.40, .72); f.line([(x, y), (x + .007, y - .03)], mix(b, a, .5), .0046)
    m = Image.new('L', f.im.size); ImageDraw.Draw(m).polygon([f.at(p) for p in HEX], fill=255); f.im.putalpha(m); f.d = ImageDraw.Draw(f.im)
    if v == 0: f.bush(-.10, -.285, .040); f.stone(.07, -.292, .034)
    else: f.bush(-.42, .185, .030); f.bush(.40, .195, .026)
    return f

def owce(v, high):      # a meadow with a few sheep, each kind other ones
    f = Field(v + 23, high); f.ground('#c3c05c', '#95a03f', [('#c9c462', [(-.34, -.02), (-.12, -.16), (.17, -.13), (.36, .0), (.17, .17), (-.18, .19)]), ('#d0ca6b', [(-.18, .02), (-.03, -.09), (.17, -.05), (.20, .06), (.02, .12)])])
    trees = {0: [(-.06, -.255, .19), (.07, -.262, .205), (.19, -.215, .175), (-.41, -.06, .165), (.43, .10, .15)], 1: [(-.20, -.205, .19), (-.09, -.255, .20), (.30, -.165, .175), (.42, -.07, .16)], 2: [(-.30, -.14, .18), (-.20, -.195, .20), (-.10, -.235, .175)]}[v]
    for x, y, h in trees: f.spruce(x, y, h, .35)
    if v == 1:      # a pond
        p = [(-.39, .055), (-.28, -.015), (-.14, .0), (-.10, .07), (-.20, .135), (-.33, .125)]; f.poly(curve([(x * 1.07 + .017, y * 1.18 - .010) for x, y in p], closed=True), '#8a8a3a'); f.poly(curve(p, closed=True), '#4f87a0'); f.poly(curve([(-.35, .05), (-.27, .005), (-.16, .015), (-.15, .05), (-.24, .07)], closed=True), '#7db0bf')
        for x, y in ((-.40, .10), (-.365, .125), (-.10, .125), (-.075, .095)): f.tuft(x, y, .055, '#7a8a2f')
    herd = {0: [(-.27, .02, .115, 1), (-.20, .185, .125, -1), (.27, .015, .115, -1), (.16, .245, .125, 1)], 1: [(.27, .03, .115, -1), (.16, .20, .125, 1), (.31, .165, .115, -1)], 2: [(.24, -.10, .110, -1), (-.29, .10, .120, 1), (.30, .105, .120, -1), (-.07, .275, .120, 1), (-.02, -.165, .100, 1)]}[v]
    for x, y, s, face in sorted(herd, key=lambda h: h[1]): f.sheep(x, y, s, face)
    if v == 0: f.stone(.38, .175, .030); f.bush(-.35, .195, .034)
    if v == 1: f.bush(-.12, .275, .034); f.stone(.04, .315, .022)
    if v == 2: f.bush(.40, -.075, .040); f.stone(-.38, .19, .034); f.bush(.18, .245, .030)
    return f

def glina(v, high):      # a clay pit: steps cut into red earth, heaps of clay in front of it
    f = Field(v + 31, high); f.ground('#d98c5f', '#b9643c')
    def step(pts, floor, deep):      # a pit seen from the front: its floor, and the wall behind it with a light lip
        c = curve(pts, closed=True); f.poly(c, floor); i, j = c.index(min(c)), c.index(max(c)); l = c[i:j + 1] if i < j else c[i:] + c[:j + 1]; n = len(l) - 1; wall = lambda k: [*l, *[(x, y + deep * k * math.sin(math.pi * t / n) ** .6) for t, (x, y) in [*enumerate(l)][::-1]]]
        f.poly(wall(1), '#97492a'); f.poly(wall(.5), '#ad5834'); f.line(l, '#efb086', .008)
    step([(-.40, .02), (-.33, -.10), (-.14, -.175), (.12, -.180), (.33, -.105), (.40, .02), (.30, .135), (.02, .19), (-.29, .14)], '#c9764a', .052); step([(-.29, .05), (-.21, -.03), (-.02, -.075), (.18, -.04), (.29, .05), (.19, .12), (-.02, .145), (-.20, .12)], '#dc8b5c', .044)
    p = [(-.34, .062), (-.27, .035), (-.18, .052), (-.18, .085), (-.27, .100)]; f.poly(curve([(x * 1.05 + .013, y * 1.12 - .008) for x, y in p], closed=True), '#97492a'); f.poly(curve(p, closed=True), '#7fa3a0'); f.poly(curve([(-.315, .060), (-.26, .046), (-.205, .060), (-.26, .070)], closed=True), '#b5cdc4')
    for x, y, r in ((.27, .185, .075), (.36, .150, .052), (-.26, .215, .062), (-.17, .245, .044)): f.shade(x + r * .3, y, r * 1.25, r * .34); l = curve([(x - r, y), (x - r * .45, y - r * .52), (x, y - r * .78), (x + r * .5, y - r * .46), (x + r, y)]); f.poly([*l, (x, y + r * .20)], '#cf7b4d'); f.poly([*[q for q in l if q[0] >= x - r * .02], (x, y + r * .20), (x - r * .12, y - r * .3)], '#a35331'); f.line([q for q in l if q[0] < x], '#efb086', .006)
    f.spruce(-.02, -.272, .085, .3); f.bush(-.12, -.262, .042); f.bush(.12, -.262, .038); f.stone(.22, -.222, .036); f.bush(.05, .300, .034); f.stone(.24, .085, .026, '#c07c58')
    return f

def pust(v, high):      # waste land: stones, a dead tree, a bare rock, waves of sand
    f = Field(v + 41, high); light, dark = [('#a9a063', '#80783f'), ('#c9a378', '#a17a52'), ('#c6b08a', '#9c8560'), ('#c29a72', '#97714e')][v]; f.ground(light, dark, [(mix(light, dark, .22), [(-.34, .02), (-.08, -.15), (.27, -.10), (.36, .06), (.05, .20), (-.24, .15)]), (light, [(-.22, .03), (-.03, -.08), (.18, -.05), (.22, .06), (.02, .12)])])
    def dead(x, y, h):
        f.shade(x + h * .2, y + .002, h * .34, h * .07)
        for a, b, w in (((0, 0), (.03, .52), .085), ((.02, .34), (-.24, .70), .045), ((.03, .48), (.22, .84), .042), ((.03, .50), (-.05, .98), .036), ((-.13, .53), (-.32, .56), .026), ((.13, .67), (.33, .70), .024)): f.line([(x + a[0] * h, y - a[1] * h), (x + b[0] * h, y - b[1] * h)], '#5d4a38', w * h)
        f.line([(x - .02 * h, y), (x + .012 * h, y - .5 * h)], '#8d745a', .024 * h)
    if v == 0: spots = [(math.cos(t) * .29, math.sin(t) * .175 + .01, r) for t, r in ((.35, .046), (1.1, .036), (1.85, .044), (2.7, .034), (3.5, .046), (4.25, .038), (4.95, .044), (5.7, .036))]
    elif v == 1: spots = [(-.33, .09, .048), (-.24, .14, .030), (.34, .11, .044), (.10, .275, .036), (.26, -.13, .036)]
    elif v == 2: spots = [(-.36, .10, .036), (.30, .16, .050), (.21, .20, .028), (-.12, .27, .034), (.36, -.04, .036)]
    else: spots = [(.34, .075, .050), (.26, .12, .030), (-.33, .135, .040), (.02, -.235, .040)]
    if v == 3:
        for y, a, b in ((-.165, -.24, .22), (-.02, -.44, -.17), (.0, .17, .42), (.20, -.24, .24)): l = curve([(a, y + .02), (a + (b - a) * .3, y - .014), (a + (b - a) * .7, y + .006), (b, y + .02)]); f.poly([*l, *[(x, q + .020 * math.sin(math.pi * i / (len(l) - 1))) for i, (x, q) in [*enumerate(l)][::-1]]], '#a57d57'); f.line(l, '#e2c096', .007)
    if v == 2: f.shade(-.03, -.125, .27, .030); f.peak((-.10, -.335), (-.29, -.12), (.10, -.125), (-.06, -.10), '#b9ad98', '#77695f', 0, 3); f.peak((.10, -.255), (-.01, -.105), (.24, -.115), (.13, -.09), '#c2b6a0', '#7f7165', 0, 6)
    for x, y, r in sorted(spots, key=lambda s: s[1]): f.stone(x, y, r, '#99907f' if v else '#8f8a76')
    if v == 1: dead(-.13, -.10, .22)
    if v == 3: dead(-.24, -.075, .17)
    for x, y in {0: ((-.38, .11), (.40, .10), (.0, .30)), 1: ((.36, -.02), (-.05, .27)), 2: ((-.30, .17), (.12, .27)), 3: ((.12, .26), (-.12, -.21))}[v]: f.tuft(x, y, .040, '#7d7a3a')
    return f

def grass(w=1080, h=720):      # the ground between the fields and along the coast: one green, a little lighter and darker in broad soft spots; it repeats without a seam
    R = np.random.default_rng(5); X, Y = np.meshgrid(np.arange(w) / w, np.arange(h) / h); n = sum(math.pow(.75, i) * np.sin(2 * math.pi * (a * X + b * Y) + c) for i, (a, b, c) in enumerate(zip(R.integers(-5, 6, 9), R.integers(1, 5, 9), R.random(9) * 7))); k = (.5 + .5 * np.tanh(n * .9))[..., None]
    return Image.fromarray((np.array(rgb('#98a046')) * (1 - k) + np.array(rgb('#aeb055')) * k + .5).astype('uint8'))

KINDS = {'las': las, 'gory': gory, 'zboze': zboze, 'owce': owce, 'glina': glina, 'pust': pust}
def picture(name, high): return KINDS[name[:-1]](int(name[-1]), high).out()

def build(parts, out):
    os.makedirs(out); names = [f[:-5] for f in sorted(os.listdir(parts)) if f.endswith('.webp') and f[:-6] in KINDS]
    for n in names: picture(n, 2 * Image.open(f'{parts}/{n}.webp').height).save(f'{out}/{n}.webp', quality=90, method=4)
    grass().save(f'{out}/trawa.webp', quality=80); return [*names, 'trawa']

if __name__ == '__main__':
    parts, to = sys.argv[1:]; names = [f[:-5] for f in sorted(os.listdir(f'{parts}/parts')) if f.endswith('.webp') and f[:-6] in KINDS]; sheet = Image.new('RGB', (4 * 776, -(-len(names) // 4) * 590), (60, 110, 115))
    for i, n in enumerate(names): im = picture(n, 2 * Image.open(f'{parts}/parts/{n}.webp').height); sheet.paste(im, (i % 4 * 776, i // 4 * 590 + 584 - im.height), im)
    sheet.save(to)
