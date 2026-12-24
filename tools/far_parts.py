"""The plain pictures for the island seen from far (far/ of the built app): made from the detailed ones, about a third of their pixels, every leaf and stone melted into flat strokes of the same colours.
Used by tools/build-round10-app.py. A look at some of them: python tools/far_parts.py <folder with parts/> <picture to write>"""
import os, re, sys
import numpy as np
from PIL import Image
SCALE = .6      # of the detailed picture: a field is 192 pixels wide, as much as the island seen whole ever shows
# what the island is made of (src/ui/easel.js, needs) -> how strongly it is simplified: radii of the strokes in pixels, one layer after the other. What must stay readable (houses, harbours) keeps finer strokes; none: only smaller. Numbers, the beach and the ground of the roads have no plain picture, there the detailed one is used
KINDS = [(r'las\d', (2, 1)), (r'zboze\d', (3, 1)), (r'(gory|owce|pust|glina)\d', (3, 2)), (r'trawa', (4, 3)), (r'(klif|skarpa|skala|tyl)\S*', (2,)), (r'port[abc](-m)?-(n|\d)', (2,)), (r'(wies|miasto)\d-\d', (1,)), (r'(port[abc]\S*|(wies|miasto)\d)-l|(pl-|rzecz)\S*', ())]
strength = lambda n: next((r for k, r in KINDS if re.fullmatch(k, n)), None)

def box(a, r):      # the sum of the (2r+1) x (2r+1) pixels around each one
    n = 2 * r + 1; c = np.pad(a, ((r + 1, r), (r + 1, r)) + ((0, 0),) * (a.ndim - 2)).cumsum(0).cumsum(1); return c[n:, n:] - c[:-n, n:] - c[n:, :-n] + c[:-n, :-n]

def strokes(rgb, a, r):      # each pixel takes the mean colour of the calmest of eight squares around it: small things melt together, edges stay where they are (a Kuwahara filter)
    w = box(a, r) + 1e-6; m = box(rgb * a, r) / w; v = (box(rgb ** 2 * a, r) / w - m * m).sum(-1).clip(0); solid = w[..., 0]; h, b = v.shape; out = np.zeros_like(m); all = np.zeros((h, b, 1)); far = round(1.3 * r)
    for x, y in ((-r, -r), (r, -r), (-r, r), (r, r), (0, -far), (0, far), (-far, 0), (far, 0)):
        j = np.clip(np.arange(h) + y, 0, h - 1)[:, None]; i = np.clip(np.arange(b) + x, 0, b - 1)[None]; k = (np.minimum(solid[j, i], 1) / (1e-5 + v[j, i]) ** 4 * (solid[j, i] > .2))[..., None]; out += m[j, i] * k; all += k
    return np.where(all > 0, out / np.maximum(all, 1e-30), rgb)

def plain(im, radii):
    im = im.convert('RGBa').resize((max(1, round(im.width * SCALE)), max(1, round(im.height * SCALE))), Image.LANCZOS).convert('RGBA')
    if not radii: return im
    d = np.asarray(im).astype(float) / 255; rgb, a = d[..., :3], d[..., 3:]; c = rgb
    for r in radii: c = strokes(c, a, r)
    c = (c * (1 + ((rgb * a).sum((0, 1)) / (c * a).sum((0, 1)) - 1) * .7)).clip(0, 1)      # about as light as the detailed picture, so the change from one to the other is no change of light
    return Image.fromarray((np.dstack([c, a]) * 255 + .5).astype('uint8'))

def build(parts, out):
    os.makedirs(out); names = [n for n in sorted(f[:-5] for f in os.listdir(parts) if f.endswith('.webp')) if strength(n) is not None]
    for n in names: plain(Image.open(f'{parts}/{n}.webp'), strength(n)).save(f'{out}/{n}.webp', quality=82, method=4)
    return names

if __name__ == '__main__':
    parts, to = sys.argv[1:]; names = ['las0', 'las1', 'las2', 'las3', 'gory0', 'gory1', 'zboze0', 'zboze1', 'owce0', 'owce1', 'owce2', 'glina0', 'pust0', 'pust1', 'pust2', 'pust3', 'wies1-0', 'wies2-1', 'wies3-2', 'miasto0-2', 'miasto3-3', 'porta-n', 'portb-1', 'portc-m-0', 'klif0', 'skala1']; sheet = Image.new('RGB', (960, 1900), (60, 110, 115)); x = y = 0
    for n in names:
        im = Image.open(f'{parts}/parts/{n}.webp').convert('RGBA'); two = [im.resize((round(im.width * SCALE), round(im.height * SCALE)), Image.LANCZOS), plain(im, strength(n))]; w = sum(i.width for i in two) + 12
        if x + w > sheet.width: x = 0; y += 182
        for i in two: sheet.paste(i, (x, y), i); x += i.width + 6
    sheet.save(to)
