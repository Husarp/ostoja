"""The seat of a bot in the colour of its place (review of 25 December, point 207): the cloth of a seat is dyed, wood and gold stay; over the stool and the plain chair, which have no cloth, one is laid (point 289):
it follows the top of the wood in its perspective, bends over the front edge and hangs there in folds, with its shadow on the wood.
dyed(im, level) -> { 'r': picture, ... } for the colours of src/map.js; level 1-5."""
import os, re
import numpy as np
from PIL import Image, ImageFilter
DYES = dict(re.findall(r"mark: '(\w)', dye: '(#\w{6})'", open(f'{os.path.dirname(os.path.abspath(__file__))}/../src/map.js').read()))
S = 4      # the cloth is drawn this many times larger
def soft(v, r):      # a picture of numbers, blurred
    n = max(1, int(r * 3)); w = np.exp(-(np.arange(-n, n + 1) / r) ** 2 / 2); w /= w.sum()
    for _ in range(2): p = np.pad(v, ((n, n), (0, 0)), 'edge'); v = sum(k * p[i:i + v.shape[0]] for i, k in enumerate(w)).T      # down, then across
    return v
def cloth(a, level):      # how much of a pixel is cloth (4: also the pale light on the bend of the seat: red, but unlike gold with as much blue as green)
    r, g, b = (a[..., i] for i in range(3)); k = {3: (b - r - 6) / 26, 4: np.maximum(np.minimum((r - g * 2.2 - 14) / 24, (r - b * 1.6) / 24), np.minimum((r - g - 34) / 20, (26 - g + b) / 14)), 5: np.minimum((b - g - 8) / 20, (r - g - 8) / 20)}[level]; return np.clip(k, 0, 1) * (a[..., 3] > 0)
def spread(im, level):      # the cloth laid over the seat, in grey; gives the picture and where the cloth is. All lengths are pixels of the large pictures (stool 240 wide, chair 180), the small ones are the same ones made smaller
    w, h = im.size; f = w / (240 if level == 1 else 180); Y, X = np.mgrid[0:h * S, 0:w * S] / (S * f) + .5 / S; fold = lambda t: .55 * np.sin(t * 2 + .6) + .30 * np.sin(t * 5 + 2.1) + .15 * np.sin(t * 9)
    if level == 1:      # round: the upper rim of the stool is an ellipse, the folds stand around it
        cx, cy, rx, ry = 120.5, 23.6, 104.5, 23.2; c = np.clip((X - cx) / rx, -1, 1); q = np.sqrt(1 - c * c); rim = cy + ry * q; top = (np.abs(X - cx) < rx) & (Y > cy - ry * q) & (Y <= rim); wide = np.abs(X - cx) < rx; turn = np.arccos(c) * 3.1; drop = 15.5 + 3.4 * fold(turn); back = (Y - cy + ry * q) / 14; wrinkle = np.sin((X - cx) * .045 + (Y - cy) * .16 + 1) * np.sin((X - cx) * .021 - Y * .11)
        side = 1 - .24 * np.clip((c - .1) / .9, 0, 1) ** 2 - .10 * np.clip((-c - .55) / .45, 0, 1) ** 2
    else:      # the top of the chair: its corners back left, back right, front right, front left; a strip of wood stays free on both sides
        bl, br, fr, fl = map(np.array, ((27., 133.6), (139., 130.8), (178., 145.6), (48., 151.6))); at = lambda u, v: (bl + (br - bl) * u) * (1 - v) + (fl + (fr - fl) * u) * v; a, b, c_, d = at(.07, .02), at(.93, .02), at(.93, 1), at(.07, 1)
        line = lambda p, q: p[1] + (X - p[0]) * (q[1] - p[1]) / (q[0] - p[0]); cross = lambda p, q: (q[0] - p[0]) * (Y - p[1]) - (q[1] - p[1]) * (X - p[0]); rim = line(d, c_); top = (cross(a, b) > 0) & (cross(b, c_) > 0) & (Y <= rim) & (cross(d, a) > 0); wide = (X > d[0]) & (X < c_[0]); u = (X - d[0]) / (c_[0] - d[0]); turn = u * 8.4 + .5; drop = 11.6 + 2.2 * fold(turn)
        back = (Y - line(a, b)) / 9; wrinkle = np.sin(X * .06 + Y * .30) * np.sin(X * .031 - Y * .17 + 1); side = 1 - .10 * np.clip(u, 0, 1)
    hang = wide & (Y > rim) & (Y < rim + drop); m = soft((top | hang) * 1., S * f * .9); m = np.clip((m - .5) * 5 * f ** .3 + .5, 0, 1)      # round corners
    down = np.clip((Y - rim) / drop, 0, 1); over = np.clip((Y - rim + 2.5) / 6, 0, 1); over = over * over * (3 - 2 * over); lies = .93 + .07 * np.clip(back, 0, 1) - .30 * np.exp(-np.clip(back, 0, 9) * 2.2) + .045 * wrinkle; hangs = .70 + .19 * np.sin(turn * 2 + .6 + 1.2) + .09 * np.sin(turn * 5 + 2.9) - .14 * down; v = (lies * (1 - over) + hangs * over) * side
    v = v + .20 * np.exp(-((Y - rim + 1.6) / 1.9) ** 2) * wide      # light on the bend
    v = v - .16 * np.exp(-((Y - rim - drop + 3.4) / .8) ** 2) * wide * (Y > rim)      # the seam of the hem
    inner = soft(m, S * f * 1.1); v = v * (.42 + .58 * np.clip((inner - .5) * 2.6, 0, 1))      # a dark rim, as all these pictures have
    rough = np.random.default_rng(4).normal(size=(h, w)); rough = np.kron(rough, np.ones((S, S))); v = v * (1 + .05 * soft(rough, S * .7) * 2)      # the brush
    grey = np.clip(v * 175, 0, 255); small = lambda p: np.asarray(Image.fromarray(p.astype('float32')).resize((w, h), Image.BOX)).astype(float); k = small(m); g = small(grey * m) / np.maximum(k, .001)
    shade = soft(np.roll(k, max(1, round(2.6 * f)), 0), 1.8 * f) * .62; a = np.asarray(im).astype(float); own = a[..., 3]; a[..., :3] = a[..., :3] * (1 - shade[..., None] * np.array([.80, .86, .92]))
    full = np.maximum(own, k * 255); a[..., :3] = a[..., :3] * (1 - k[..., None]) + g[..., None] * k[..., None]; a[..., 3] = full; return Image.fromarray(a.clip(0, 255).astype('uint8')), k
def dyed(im, level):
    im = im.convert('RGBA'); k = None
    if level < 3: im, k = spread(im, level)
    a = np.asarray(im).astype(float); own = k is None; k = cloth(a, level) if own else k; light = a[..., :3] @ [.3, .59, .11]; mid = np.median(light[k > .6]); t = light / mid; out = {}
    if own:      # the painted velvet has dark specks that a light colour turns into dirt: they become quieter, the large shadows stay
        r = max(im.size) / 60; calm = soft(t * k, r) / np.maximum(soft(k, r), .02); t = calm + (t - calm) * .5
    t = t[..., None]; k = k[..., None]
    for n, c in DYES.items():
        d = np.array([int(c[i:i + 2], 16) for i in (1, 3, 5)], float) * (.94 if d_light(c) else .9); q = np.where(t <= 1, d * np.maximum(t, .02) ** .85, d + (255 - d) * np.clip((t - 1) * .30, 0, .6)); out[n] = Image.fromarray(np.dstack([a[..., :3] * (1 - k) + q * k, a[..., 3:]]).clip(0, 255).astype('uint8'))
    return out
def d_light(c): return sum(int(c[i:i + 2], 16) * f for i, f in ((1, .3), (3, .59), (5, .11))) > 170      # yellow, white: a light colour is dimmed less
