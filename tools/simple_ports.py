"""The harbours for the picture quality "Simple": drawn like the simple fields (tools/simple_parts.py). One look for a free harbour (a landing stage, a boat), one for a village (the same with its houses), one for a town (a stone mole with a lighthouse, a ship, walls round its houses);
each for the three sides an island shows: a = the field lies above it, b = beside it, c = below it. A picture has the size and the hanging point of the detailed one of the same name (PORTS in src/board.js), so both stand in the same place; every variant of a side looks the same here.
Paint: everything is drawn twice, with black and with white roofs; from the two come the two pictures for all colours (tools/more_colours.py).
build() also gives the outlines of the houses, the walls and the tower in tenths of the picture, for the moment they are built (src/ui/placing.js)."""
import json, math, os, re
import numpy as np
from PIL import Image, ImageDraw
import more_colours
from simple_parts import Field, U, W, mix, curve, between, blot
ZOOM = 372      # pixels of the detailed picture for one field: 320, drawn .86 as large (dock)
SIDE = {'a': ((.5, .18), (-.5, .54)), 'b': ((0, .36), (-1, 0)), 'c': ((.5, -.18), (-.5, -.54))}      # along the edge of the field, away from it
PORTS = json.loads(re.search(r'const PORTS = (\{.*\});', open(f'{os.path.dirname(os.path.abspath(__file__))}/../src/board.js').read())[1])
GRASS, EARTH, WOOD, STONE = '#929334', ('#98875a', '#5e5136'), '#b98a55', ('#c2bba9', '#8d8778', '#5f5b54')

class Port(Field):      # x, y: in field widths from the middle of the edge the harbour lies on
    def __init__(self, kind, size, town, at, paint):
        self.e, self.n = SIDE[kind]; self.kind, self.town, self.size = kind, town, size; self.o = (at[0] * size[0] / ZOOM, at[1] * size[1] / ZOOM)      # at: the hanging point, in parts of the picture
        import random; self.R = random.Random(3); self.im = Image.new('RGBA', (round(size[0] / ZOOM * U), round(size[1] / ZOOM * U))); self.d = ImageDraw.Draw(self.im); self.paint, self.windows, self.shapes = paint, [], {'houses': [], 'walls': [], 'tower': [], 'foot': []}
    def at(self, p): return ((p[0] + self.o[0]) * U, (p[1] + self.o[1]) * U)
    def P(self, s, t): return (s * self.e[0] + t * self.n[0], s * self.e[1] + t * self.n[1])      # s along the edge (-.5 .. .5), t out to sea
    def roof(self, k): return tuple(round(v * k) for v in self.paint)
    def tenth(self, pts): return [[round(10 * v / m, 2) for v, m in zip(self.at(p), self.im.size)] for p in pts]
    def solid(self, pts, deep, top, light, dark):      # a slab: its walls towards us, then its top
        n = len(pts); area = sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(pts, [*pts[1:], pts[0]])); pts = pts if area > 0 else pts[::-1]
        for i in range(n):
            a, b = pts[i], pts[(i + 1) % n]
            if b[0] < a[0]: self.poly([a, b, (b[0], b[1] + deep), (a[0], a[1] + deep)], mix(light, dark, min(1, max(0, .5 + (a[1] - b[1]) / (abs(a[0] - b[0]) + abs(a[1] - b[1]) + 1e-9) * .8))))
        self.poly(pts, top)
    def water(self, x, y, a, b): self.glaze(blot(x, y, a, b), '#0c2f36', .34, b * .4)
    def stage(self, s0, s1, t0, t1, across=False):      # planks on posts
        c = [self.P(s0, t0), self.P(s1, t0), self.P(s1, t1), self.P(s0, t1)]
        for a, b in ((c[0], c[1]), (c[3], c[2])) if across else ((c[0], c[3]), (c[1], c[2])):
            for k in (0, .5, 1): x, y = between(a, b, k); self.line([(x, y), (x, y + .050)], '#5b3f25', .016)
        self.solid(c, .017, WOOD, '#94683a', '#6d4a29'); n = round((s1 - s0) / .055) if across else round((t1 - t0) / .040)
        for i in range(1, n): k = i / n; self.line([between(c[0], c[1], k), between(c[3], c[2], k)] if across else [between(c[0], c[3], k), between(c[1], c[2], k)], '#8f6539', .0045)
        for x, y in (c[2], c[3]): self.line([(x, y + .004), (x, y - .026)], '#6d4a29', .017); self.oval(x, y - .026, .0085, .005, '#d9b27c')
    def boat(self, x, y, s, face=1):      # a boat with one sail; s: its length
        q = lambda u, v: (x + u * s * face, y - v * s); self.water(x, y + s * .06, s * .60, s * .17); self.poly(curve([q(-.50, .20), q(-.38, -.02), q(0, -.10), q(.36, -.02), q(.54, .26)], 6) + [q(.30, .14), q(-.30, .11)], '#6b4526'); self.poly([q(-.50, .20), q(-.30, .10), q(.30, .13), q(.54, .26), q(.26, .22), q(-.26, .20)], '#c89a63')
        self.line([q(.04, .14), q(.04, 1.06)], '#5b3f25', s * .05); self.poly(curve([q(.09, 1.0), q(.36, .62), q(.50, .30)], 5) + [q(.09, .27)], '#cfc3a4'); self.poly([q(0, .98), q(0, .28), q(-.34, .32)], '#f3ead2')
    def ship(self, x, y, s, face=1):      # the big one: a high stern, two masts with square sails
        q = lambda u, v: (x + u * s * face, y - v * s); self.water(x, y + s * .06, s * .62, s * .17)
        self.poly([*curve([q(-.52, .34), q(-.44, .04), q(-.20, -.07), q(.22, -.07), q(.42, .04), q(.56, .28)], 6), q(.30, .16), q(-.24, .16), q(-.28, .34)], '#6f4726'); self.poly([q(-.52, .34), q(-.28, .34), q(-.24, .16), q(.30, .16), q(.56, .28), q(.30, .22), q(-.20, .22), q(-.25, .40), q(-.53, .40)], '#c89a63'); self.line(curve([q(-.47, .13), q(-.2, .03), q(.22, .03), q(.46, .14)]), '#a9743f', s * .035)
        for u, h, w in ((-.12, 1.02, .21), (.24, .86, .17)):
            self.line([q(u, .16), q(u, h)], '#5b3f25', s * .035)
            for lo, hi, k in ((.34, .66, 1), (.70, .92, .74)): v0, v1 = lo * h, hi * h; self.poly([q(u - w * k, v0 + .02), *curve([q(u - w * .9 * k, v1)], 1), q(u + w * .9 * k, v1), *curve([q(u + w * 1.12 * k, (v0 + v1) / 2), q(u + w * k, v0)], 4)], '#f3ead2'); self.poly([q(u + w * .30 * k, v0), q(u + w * .30 * k, v1), q(u + w * .9 * k, v1), *curve([q(u + w * 1.12 * k, (v0 + v1) / 2), q(u + w * k, v0)], 4)], '#d8cba9')
    def pane(self, pts, dark='#3a2f24'): self.poly(pts, dark); self.windows.append(pts)
    def house(self, x, y, s, wall=('#e0cfa6', '#a28e69'), mark=True):      # its long side looks to us, its gable to the right; x, y: the corner between them, s: how long
        q = lambda u, v, d=0: (x + u * s + d * .42 * s, y + u * s * .16 - v * s - d * .20 * s); h, r = .40, .86; self.shade(x - s * .25, y + s * .02, s * .75, s * .18)
        self.poly([q(-1, 0), q(0, 0), q(0, h), q(-1, h)], wall[0]); self.poly([q(0, 0), q(0, 0, 1), q(0, h, 1), q(0, r, .5), q(0, h)], wall[1]); self.poly([q(-1, 0), q(0, 0), q(0, .07), q(-1, .07)], '#8d8778')
        a, b, c, d = q(-1.09, h - .06, -.12), q(.06, h - .06, -.12), q(.06, r + .02, .5), q(-1.09, r + .02, .5); self.poly([a, b, c, d], self.roof(.92)); self.poly([between(a, d, .62), between(b, c, .62), c, d], self.roof(1.0)); self.poly([b, c, q(.06, h - .04, 1.12), q(.02, h + .02, 1.02), q(.02, r - .08, .5), q(.02, h + .03, -.02)], self.roof(.62)); self.line([a, b], self.roof(.55), s * .035)
        self.poly([q(-.30, 0), q(-.12, 0), q(-.12, .27), q(-.30, .27)], '#5b3f25')
        for u in (-.82, -.55): self.pane([q(u, .13), q(u + .13, .13), q(u + .13, .27), q(u, .27)])
        if mark: self.shapes['houses'].append(self.tenth([q(-1.1, -.02), q(-1.11, h - .08, -.12), q(-1.11, r + .04, .5), q(.08, r + .05, .5), q(.10, h - .06, 1.14), q(.02, -.02, 1.02), q(0, -.03)]))
    def tower(self, x, y, w, h):      # round, with a pointed roof
        self.shade(x + w * .5, y, w * 1.5, w * .45); foot = curve([(x - w, y), (x - w * .6, y + w * .32), (x + w * .6, y + w * .32), (x + w, y)], 5); m = [p for p in foot if p[0] >= x + w * .2]
        self.poly([(x - w, y - h), *foot, (x + w, y - h)], STONE[0]); self.poly([(m[0][0], y - h), *m, (x + w, y - h)], STONE[1]); up = y - h; k = 1.22; self.poly([(x - w * k, up - w * .5), *curve([(x - w * k, up + w * .12), (x, up + w * .42), (x + w * k, up + w * .12)], 5), (x + w * k, up - w * .5)], STONE[0]); self.poly([(x + w * .25, up - w * .5), (x + w * .25, up + w * .40), *curve([(x + w * .25, up + w * .40), (x + w * k, up + w * .12)], 4), (x + w * k, up - w * .5)], STONE[1])
        rim = curve([(x - w * 1.42, up - w * .5), (x, up - w * .12), (x + w * 1.42, up - w * .5)], 6); self.poly([(x, up - w * 2.7), *rim], self.roof(.95)); self.poly([(x, up - w * 2.7), *[p for p in rim if p[0] >= x + w * .15]], self.roof(.62)); self.pane([(x - w * .32, y - h * .52), (x, y - h * .50), (x, y - h * .68), (x - w * .32, y - h * .70)])
        self.shapes['tower'] = self.tenth([(x, up - w * 2.8), (x + w * 1.46, up - w * .52), (x + w * 1.26, up + w * .2), (x + w * 1.02, up + w * .25), *foot[::-1], (x - w * 1.02, up + w * .25), (x - w * 1.26, up + w * .2), (x - w * 1.46, up - w * .52)]); self.shapes['foot'] = self.tenth([(x - w * 1.5, y), *foot, (x + w * 1.5, y)])
    def wall(self, pts, h):      # a town wall with merlons, from left to right
        self.shapes['walls'].append(self.tenth([*[(x, y + .006) for x, y in pts], *[(x, y - h - .026) for x, y in pts[::-1]]]))
        for a, b in zip(pts, pts[1:]):
            c = STONE[0] if b[1] > a[1] - .004 else STONE[1]; self.poly([a, b, (b[0], b[1] - h), (a[0], a[1] - h)], c); self.line([(a[0], a[1] - h), (b[0], b[1] - h)], '#ddd6c4', .006); n = max(2, round(math.dist(a, b) / .034))
            for i in range(n): p, r = between(a, b, (i + .18) / n), between(a, b, (i + .74) / n); self.poly([(p[0], p[1] - h + .002), (r[0], r[1] - h + .002), (r[0], r[1] - h - .020), (p[0], p[1] - h - .020)], mix(c, '#ffffff', .12))
    def light(self, x, y, h):      # the lighthouse
        w = h * .16; self.shade(x + w, y, w * 2, w * .6); self.poly([(x - w, y), (x, y + w * .5), (x + w, y), (x + w * .66, y - h * .74), (x - w * .66, y - h * .74)], '#efe8d8'); self.poly([(x + w * .1, y + w * .46), (x + w, y), (x + w * .66, y - h * .74), (x + w * .1, y - h * .74)], '#b9b09c')
        k = lambda v: w * (1 - .34 * v / .74); [self.poly([(x - k(v), y - h * v), (x + k(v), y - h * v), (x + k(v + .13), y - h * (v + .13)), (x - k(v + .13), y - h * (v + .13))], '#8a7f72') for v in (.20, .47)]
        self.poly([(x - w * 1.0, y - h * .72), (x + w * 1.0, y - h * .72), (x + w * .9, y - h * .77), (x - w * .9, y - h * .77)], '#6f6a61'); self.pane([(x - w * .5, y - h * .77), (x + w * .5, y - h * .77), (x + w * .5, y - h * .90), (x - w * .5, y - h * .90)], '#f3d36a'); self.poly([(x - w * .8, y - h * .89), (x + w * .8, y - h * .89), (x, y - h * 1.04)], '#54505a')

def draw(kind, size, at, who, paint, low_mole=False):      # who: '' free, 'v' a village, 't' a town
    town = who == 't'; f = Port(kind, size, town, at, paint); P = f.P; far = .43 if kind == 'a' else .50; RIM = ((-.49, -.005), (-.51, .06), (-.42, .20), (-.20, .27), (.05, .285), (.26, .26), (far * .84, .18), (far, .05), (far - .01, -.005)); pad = curve([P(*q) for q in RIM], 5)      # far: the picture ends there
    f.water(*P(0, .32), .24, .10)
    deep = (lambda: (f.solid(pad, .075, '#c3b998', STONE[1], STONE[2]) if town else f.solid(pad, .055, GRASS, *EARTH)))
    def stand():      # what lies on the ground
        if town: f.poly(curve([P(s * .90, t * .86 - .004) for s, t in RIM], 5), '#cfc6a8')
        else: f.poly(curve([P(-.17, .285), P(-.24, .16), P(-.16, .04), P(.05, .02), P(.18, .10), P(.13, .285)], 6), '#c8ab74'); f.tufts([P(-.46, .10), P(.44, .12), P(.36, .19)], '#74772b', .026)
    def sea():
        if low_mole:
            outline = [(-.29, .16), (-.10, .16), (-.10, .64), (-.052, .70),
                       (-.055, .77), (-.11, .83), (-.27, .83), (-.33, .77),
                       (-.33, .70), (-.29, .64)]
            f.solid([P(*p) for p in outline], .024, '#cfc6a8', STONE[1], STONE[2])
            for t in (.23, .29, .35, .41, .47, .53, .59):
                f.line([P(-.286, t), P(-.104, t)], '#aa9e87', .004)
            f.light(*P(-.195, .747), .22)
        elif town:
            m = [P(-.36, .20), P(-.22, .20), P(-.20, .46), P(-.12, .54), P(-.18, .63), P(-.34, .63), P(-.42, .55), P(-.38, .46)]; f.water(*P(-.28, .5), .12, .05); f.solid(m, .050, '#cfc6a8', STONE[1], STONE[2])
            for k in (.30, .40, .50): f.line([P(-.365, k), P(-.215, k)], '#aaa38f', .005)
            f.light(*P(-.28, .575), .19)
        else: f.stage(-.09, .09, .24, .50); f.stage(-.24, .24, .48, .57, True)
    def craft():
        if low_mole:
            for t, span in ((.49, .14), (.70, .092)):
                x, y = P(.023, t)
                f.boat(x, y, span, -1 if kind == 'a' else 1)
        elif town: x, y = P(.13, .47); f.ship(x, y + (.03 if kind == 'c' else 0), .215, -1 if kind == 'a' else 1)
        else: x, y = P({'a': -.30, 'b': .33, 'c': -.36}[kind], .34 if kind == 'c' else .40); f.boat(x, y + .01, .155, -1 if kind == 'c' else 1)
    # from back to front: what lies farther up in the picture comes first
    if kind == 'c': sea(); craft(); deep(); stand()
    else: deep(); stand(); [g() for g in ([craft, sea] if (kind == 'a' and not town and not low_mole) else [sea, craft])]
    if who == 'v':
        for s, t, k in {'a': ((-.24, .19, .112), (.27, .20, .096)), 'b': ((-.10, .11, .112), (.34, .12, .096)), 'c': ((.20, .16, .112), (-.22, .10, .118))}[kind]: x, y = P(s, t); f.house(x + k * .35, y + .012, k)
    if town: town_(f, P, kind)
    if not town and not low_mole:
        for s, t, k in ((.27, .20, .032), (.33, .235, .024)) if who == '' else (): f.block(*P(s, t), k, '#a87a48')
        x, y = P(-.15, .275); f.line([(x, y), (x, y - .075)], '#5b3f25', .010); f.pane([(x - .011, y - .076), (x + .011, y - .076), (x + .008, y - .100), (x - .008, y - .100)], '#f3d36a'); f.poly([(x - .015, y - .099), (x + .015, y - .099), (x, y - .113)], '#54505a')
    return f
def town_(f, P, kind):
    # the walls stand towards the sea, with a gap where the mole begins; behind: seen from inside, with the houses in front of them
    front, behind = {'a': ([(-.18, .245), (.08, .255), (.26, .235), (.36, .15)], None), 'b': ([(.20, .245), (.34, .20), (.45, .08), (.46, .006)], [(-.47, .006), (-.46, .08), (-.36, .20)]), 'c': (None, [(.46, .06), (.38, .17), (.20, .25), (-.06, .262)])}[kind]
    spots = {'a': (((-.10, .16, .100), (.27, .155, .088)), (.08, .045, .036, .135)), 'b': (((-.12, .15, .092), (.30, .12, .092)), (-.02, .05, .036, .135)), 'c': (((-.24, .11, .098), (.08, .12, .092)), (.30, .085, .038, .150))}[kind]
    if behind: f.wall(sorted(P(*q) for q in behind), .050)
    (s, t, w, h), (x, y) = spots[1], P(*spots[1][:2]); todo = [(y, lambda: f.tower(x, y, w, h))] + [(P(s, t)[1] + .012, (lambda s=s, t=t, k=k: f.house(P(s, t)[0] + k * .35, P(s, t)[1] + .012, k, STONE[:2], False))) for s, t, k in spots[0]]; [g() for _, g in sorted(todo, key=lambda o: o[0])]
    if front: f.wall(sorted(P(*q) for q in front), .042)

def small(im): return im.convert('RGBa').resize((round(im.width * W / U), round(im.height * W / U)), Image.LANCZOS).convert('RGBA')
def lamps(f):
    l = Image.new('RGBA', f.im.size); d = ImageDraw.Draw(l); [d.polygon([f.at(p) for p in w], fill=(255, 214, 92, 255)) for w in f.windows]; return small(l)
def lit(f, n):      # for the light at night (src/glow.js): the middle of the houses or of the town (not the lighthouse), then n windows far from one another, in tenths of the picture
    w = [[sum(v) / len(p) / s * 10 for v, s in zip(zip(*map(f.at, p)), f.im.size)] for p in f.windows]; got = w[:1]
    while len(got) < min(n, len(w)): got.append(max(w, key=lambda a: min((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 for b in got)))
    return [[round(v, 2) for v in p] for p in [[(min(c) + max(c)) / 2 for c in zip(*(q for l in f.shapes['walls'] or f.shapes['houses'] for q in l))], *got]]
def build(sizes, out):      # sizes: of the detailed pictures, name -> (w, h). Writes the files, gives their names and the outlines
    names, shapes = [], {}; save = lambda n, im, **k: (im.save(f'{out}/{n}.webp', quality=86, method=4, **k), names.append(n))
    for l, own in PORTS.items():
        kind = 'abc'[list(PORTS).index(l) % 3]; port = f'port{l}'; low_mole = l in 'ghi'
        free = draw(kind, sizes[f'{port}-n'], own['n'], '', (0, 0, 0), low_mole); save(f'{port}-n', small(free.im)); save(f'{port}-n-l', lamps(free))
        for who, base in (('v', port), ('t', f'{port}-m')):
            f, white = (draw(kind, sizes[f'{base}-x'], own['m' if who == 't' else 'v'], who, (c,) * 3, low_mole) for c in (0, 255)); A, W_ = (np.asarray(small(i.im)).astype(float) for i in (f, white)); G = (W_[..., 0] - A[..., 0]).clip(0) / 255
            bare, mask = more_colours.split(A[..., :3], G, A[..., 3]); save(f'{base}-x', bare); save(f'{base}-xm', mask, alpha_quality=70); save(f'{base}-l', lamps(f)); shapes.setdefault(port, {}).update({k: v for k, v in f.shapes.items() if k in (('houses',) if who == 'v' else ('walls', 'tower', 'foot'))}); shapes[port].setdefault('lit', {})[who] = lit(f, 2 if who == 'v' else 3)
    return names, shapes
