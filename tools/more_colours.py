"""More colours (point 290) from the picked pictures, nothing painted anew. The first six colours of a piece are the same picture with another paint, R = U + colour * G, clipped at 255; from the six the unpainted part U and
the paint G are worked out for every pixel. For the app's own pictures (houses, shields, ribbons, the cloth of the last pictures) every later colour becomes a file; a piece of the board (the harbours: of all colours, tools/build-round85-ports.py) gets only two pictures for all of
them: name-x (without its paint) and name-xm (two masks side by side: where paint covers, and where it shines), put together on the phone by pic() in src/board.js.
Black became brown and white a light grey later (points 374 and 432): their pictures are made again in the same way (AGAIN), as files of their own under design/round82-light3/colours, laid over the first ones by the build. So only the other four (KEPT) still show the paint of OLD, and all is worked out from them.
colours() -> [(letter, dye, roof)] of src/map.js"""
import os, re
import numpy as np
from PIL import Image
OLD = np.array([(206, 66, 58), (62, 124, 206), (238, 178, 48), (240, 240, 234), (146, 92, 190), (66, 68, 80)], float)      # the paint the first six were made with (tools/cut-parts.py, build-round11.py)
KEPT, AGAIN = (0, 1, 2, 4), (3, 5)
def rgb(c): return np.array([int(c[i:i + 2], 16) for i in (1, 3, 5)], float)
def colours(): return re.findall(r"mark: '(\w)', dye: '(#\w{6})', roof: '(#\w{6})'", open(f'{os.path.dirname(os.path.abspath(__file__))}/../src/map.js').read())
def solve(files):      # the KEPT pictures of the first six -> U, G, alpha
    P = np.stack([np.asarray(Image.open(f).convert('RGBA')).astype(float) for f in files]); A = P[..., 3].mean(0); Y = P[..., :3]; C = OLD[list(KEPT)][:, None, None, :]; ok = (Y < 250).astype(float) + 1e-6      # least squares: U per channel, one G
    n = ok.sum(0); my = (ok * Y).sum(0) / n; mc = (ok * C).sum(0) / n; G = (ok * (C - mc) * (Y - my)).sum((0, 3)) / np.maximum((ok * (C - mc) ** 2).sum((0, 3)), 1); G = np.where(G < .03, 0, G); U = np.clip(my - mc * G[..., None], 0, 255); return U, G, A
def painted(U, G, A, colour): return Image.fromarray(np.dstack([U + G[..., None] * colour, A]).clip(0, 255).astype('uint8'))
def split(U, G, A):
    K = np.clip(G, 0, 1); E = np.clip(G - 1, 0, 1) * (A > 250); O = np.where(K[..., None] < .98, U / np.maximum(1 - K[..., None], .02), 0); bare = Image.fromarray(np.dstack([O, A]).clip(0, 255).astype('uint8'))
    m = np.concatenate([K, E], 1); return bare, Image.fromarray(np.dstack([np.zeros((*m.shape, 3)), m * 255]).round().astype('uint8'))
def board(folder, names, quality):      # writes the two pictures of every piece that is there in six colours
    out = {}
    for n in names:
        bare, mask = split(*solve([f'{folder}/{n}-{i}.webp' for i in KEPT])); bare.save(f'{folder}/{n}-x.webp', quality=quality, method=6); mask.save(f'{folder}/{n}-xm.webp', quality=50, alpha_quality=70, method=6); out[f'{n}-x'] = list(bare.size); out[f'{n}-xm'] = list(mask.size)
    return out
UI, PIECES = ('dom', 'miasto', 't-tarcza', 't-wstega', 'c-uczta'), ('miasto0', 'miasto1', 'miasto2', 'miasto3', 'wies1', 'wies2', 'wies3')
if __name__ == '__main__':      # python tools/more_colours.py <a built app> <design/round79-colours>: only after a change of the colours or of the picked pictures; the build copies what lies there
    import shutil, sys, tempfile; app, to = sys.argv[1:3]; only = os.environ.get('ONLY', 'a parts big far').split()      # ONLY='' leaves the later colours as they are
    for d in only: shutil.rmtree(f'{to}/{d}', ignore_errors=True); os.makedirs(f'{to}/{d}')
    for d in [d for d in only if d != 'a']:
        with tempfile.TemporaryDirectory() as t:
            [shutil.copy(f'{app}/{d}/{n}-{i}.webp', t) for n in PIECES for i in range(6)]; board(t, PIECES, 88 if d == 'parts' else 82); [shutil.copy(f'{t}/{n}-{k}.webp', f'{to}/{d}') for n in PIECES for k in ('x', 'xm')]
    if 'a' in only:
        for n in UI:
            s = solve([f'{app}/a/{n}-{t}.webp' for t in 'rbyv'])
            for t, _, roof in colours()[6:]: painted(*s, rgb(roof)).save(f'{to}/a/{n}-{t}.webp', quality=72 if n == 'c-uczta' else 88, method=6)
    if len(sys.argv) > 3:      # and the third: <design/round82-light3/colours>
        again = [(i, *colours()[i]) for i in AGAIN]; to = sys.argv[3]; shutil.rmtree(to, ignore_errors=True)
        for d in ('a', 'parts', 'big'):
            os.makedirs(f'{to}/{d}')
            for n in UI if d == 'a' else PIECES:
                s = solve([f'{app}/a/{n}-{t}.webp' for t in 'rbyv'] if d == 'a' else [f'{app}/{d}/{n}-{i}.webp' for i in KEPT])
                for i, t, _, roof in again: painted(*s, rgb(roof)).save(f'{to}/{d}/{n}-{t if d == "a" else i}.webp', quality=(72 if n == 'c-uczta' else 88) if d == 'a' else 88 if d == 'parts' else 82, method=6)
