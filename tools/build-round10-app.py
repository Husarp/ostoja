"""Review page of the app screens. Every frame on it is the same live app from src/ui, started at another place."""
import base64, json, os, shutil
import far_parts, more_colours, seat_dyes, simple_parts
from PIL import Image
H = os.path.dirname(os.path.abspath(__file__)); S = f'{H}/../src/'; D = f'{H}/../design/'; P = os.environ.get('OUT', f'{D}round10/app').rstrip('/') + '/'
PARTS = next(p for p in (f'{D}round10/page/', f'{D}round9/page/') if os.path.exists(p + 'parts.js'))      # the newest cut board parts
shutil.rmtree(P + 'ui', ignore_errors=True); os.makedirs(P + 'ui'); shutil.rmtree(P + 'parts', ignore_errors=True)
shutil.copytree(PARTS + 'parts', P + 'parts', ignore=lambda d, l: [f for f in l if any(w in f for w in ('duze', 'portret', 'mewa', 'wies'))]); shutil.copy(PARTS + 'parts.js', P)
for n, f in (('zlodziej', 'zlodziej-x0'), ('rycerz', 'rycerz-x0')): im = Image.open(f'{D}round6/page/{f}.webp'); im.thumbnail((120, 200)); im.save(f'{P}ui/{n}.webp', quality=90)
for n in ('waiting-oak.svg', 'player-palette.png', 'moves-frame.webp', 'history-hourglass.webp', 'build-hammer.webp', 'hand-leather.webp', 'points-star.webp', 'costs-book.webp', 'board-dice-rounded.webp'): shutil.copy(f'{S}ui/{n}', f'{P}ui/{n}')
# ---- the island (src/ui/view.js): the new sky's pictures beside the board parts, and the twice as large ones for the closest zoom (big/, loaded when asked for)
sky = {f[:-5]: Image.open(f'{D}round17/sky-parts/{f}').size for f in sorted(os.listdir(f'{D}round17/sky-parts')) if f.endswith('.webp')}
for n in sky: shutil.copy(f'{D}round17/sky-parts/{n}.webp', P + 'parts')
beach = {}      # the painted beach (src/beach.js) and what lies on it, drawn twice as large as shown
for f in sorted(os.listdir(f'{D}round28/parts')):
    n = f[:-5]
    if n == 'brzeg-jasna' or n in [f'pl-trawa{i}' for i in range(8)] or n.startswith(('pl-kam', 'pl-glaz', 'pl-sznur')): w, h = Image.open(f'{D}round28/parts/{f}').size; beach[n] = [w / 2, h / 2] if n.startswith('pl-') else [w, h]; shutil.copy(f'{D}round28/parts/{f}', P + 'parts')
shutil.rmtree(P + 'big', ignore_errors=True); shutil.copytree(PARTS + 'big', P + 'big', ignore=lambda d, l: [f for f in l if any(w in f for w in ('duze', 'portret', 'mewa', 'wies'))])
village = {}      # the picked village (round 39), in place of the first one: on grass, on a mountain, in the forest
for f in sorted(os.listdir(f'{D}round39/parts')): village[f[:-5]] = Image.open(f'{D}round39/parts/{f}').size; shutil.copy(f'{D}round39/parts/{f}', P + 'parts'); shutil.copy(f'{D}round39/big/{f}', P + 'big')
R82 = f'{D}round82-light3/colours/'; [shutil.copy(f'{R82}{d}/{f}', P + d) for d in ('parts', 'big') for f in os.listdir(R82 + d)]      # the light grey and brown of today (tools/more_colours.py), in place of the first white and black
shutil.rmtree(P + 'far', ignore_errors=True); far = far_parts.build(P + 'parts', P + 'far')      # the plain ones for the island seen from far
# the later colours of houses, towns and harbours: two pictures a piece for all of them (tools/more_colours.py); their sizes are known by name, but not listed: nothing of that name is there to load
R79 = f'{D}round79-colours/'; dyed = {f[:-5]: list(Image.open(f'{R79}parts/{f}').size) for f in sorted(os.listdir(R79 + 'parts'))}; [shutil.copy(f'{R79}{d}/{n}.webp', P + d) for d in ('parts', 'big', 'far') for n in dyed]; far += list(dyed); later = {f'{n[:-2]}-{i}': dyed[n] for n in dyed if n.endswith('-x') for i in range(6, len(more_colours.colours()))}
# the harbours (round 85, tools/build-round85-ports.py): of every colour only the two pictures it is laid on from
R85 = f'{D}round85-ports5/app/'; ports = {f[:-5]: list(Image.open(f'{R85}parts/{f}').size) for f in sorted(os.listdir(R85 + 'parts'))}; [shutil.copy(f'{R85}{d}/{n}.webp', P + d) for d in ('parts', 'big', 'far') for n in ports]; far += list(ports); dyed.update(ports); later.update({f'{n[:-2]}-{i}': ports[n] for n in ports if n.endswith('-x') for i in range(len(more_colours.colours()))})
shutil.rmtree(P + 'simple', ignore_errors=True); simple, docks = simple_parts.build(P + 'parts', P + 'simple')      # and simple fields and harbours for the picture quality of that name, at every zoom
open(P + 'parts.js', 'a').write(f'\nObject.assign(OSTOJA_PARTS,{json.dumps({**sky, **beach, **village, **dyed})});for(const [n,value] of Object.entries({json.dumps(later)}))Object.defineProperty(OSTOJA_PARTS,n,{{value}});globalThis.OSTOJA_BIG={json.dumps(sorted(f[:-5] for f in os.listdir(P + "big")))};globalThis.OSTOJA_FAR={json.dumps(far)};globalThis.OSTOJA_SIMPLE={json.dumps(simple)};globalThis.OSTOJA_DOCKS={json.dumps(docks)};globalThis.OSTOJA_SND=null;\n')
import numpy as np
a = np.array(Image.open(PARTS + 'parts/morze.webp').convert('RGB').resize((1200, 800))).astype(float); m = 200      # the sea repeats without a seam: its end fades into its beginning
f = np.linspace(0, 1, m); a[:, :m] = a[:, :m] * f[None, :, None] + a[:, -m:] * (1 - f)[None, :, None]; a = a[:, :-m]; a[:m] = a[:m] * f[:, None, None] + a[-m:] * (1 - f)[:, None, None]; Image.fromarray(a[:-m].clip(0, 255).astype('uint8')).save(P + 'ui/morze.webp', quality=84)
sea = np.array(Image.open(P + 'ui/morze.webp').convert('RGB')).astype(float); sea += (sea.mean((0, 1)) - sea.mean(1))[:, None] * .85; Image.fromarray(sea.clip(0, 255).astype('uint8')).save(P + 'ui/morze.webp', quality=84)      # no light band that would repeat
for n in ('dal-g', 'dal-d'):      # the far shore and its mirror image side by side: no seam when it repeats
    im = Image.open(f'{PARTS}parts/{n}.webp').convert('RGBA'); two = Image.new('RGBA', (im.width * 2, im.height)); two.paste(im, (0, 0)); two.paste(im.transpose(Image.FLIP_LEFT_RIGHT), (im.width, 0)); two.save(f'{P}ui/{n}.webp', quality=88)
for b in ('fjord', 'autumn', 'peaks', 'south', 'heath'):      # the other shores a game may have (round 66, src/map.js backs), each with its mirror image and its sea
    B = f'{D}round66/bg/{b}/'; shutil.copy(f'{B}parts/dal-g.webp', f'{P}parts/dal-g-{b}.webp'); [shutil.copy(f'{B}ui/{n}.webp', f'{P}ui/{n}-{b}.webp') for n in ('dal-d', 'morze')]
# ---- the picked look (design/round14): only the pictures the app uses, and the CSS that stretches them
L = f'{D}round14/look/'; meta = json.load(open(f'{D}round14/parts.json')); shutil.rmtree(P + 'a', ignore_errors=True); os.makedirs(P + 'a'); css = ''
FONTS = {'libre-caslon-text': ('Caslon', 700), 'yeseva-one': ('Yeseva One', 400), 'almendra': ('Almendra', 700), 'berkshire-swash': ('Berkshire Swash', 400), 'fondamento': ('Fondamento', 400)}
CAP = {'libre-caslon-text': .77, 'yeseva-one': .703, 'almendra': .672, 'fondamento': .703}      # a line of text is as high as its capital letters and stands on the baseline: so a capital is in the middle of its line and with it of every button (the fonts' own ascent and descent put them too high or too low). Checked by src/ui/centre.test.mjs
RANGE = {'latin': 'U+0000-00FF,U+0131,U+0152-0153,U+2000-206F,U+20AC,U+2122,U+2212', 'latin-ext': 'U+0100-02BA,U+1E00-1E9F'}
for f, (name, *weights) in FONTS.items():
    mid = f';ascent-override:{CAP[f]:.1%};descent-override:0%;line-gap-override:0%' if f in CAP else ''
    for w in weights:
        for r in RANGE: n = f'{f}-{r}-{w}-normal.woff2'; shutil.copy(f'{L}f/{n}', f'{P}a/{n}'); css += f"@font-face{{font-family:'{name}';src:url(a/{n}) format('woff2');font-weight:{w};font-display:swap;unicode-range:{RANGE[r]}{mid}}}\n"
    if f in ('almendra', 'berkshire-swash', 'fondamento'): css += f"@font-face{{font-family:'{name}';src:url(a/yeseva-one-latin-400-normal.woff2) format('woff2');font-weight:{weights[0]};unicode-range:U+30-39}}\n"      # their own digits are uneven
# the same Caslon for the texts (round 73, 2C): a little smaller, its letters are large; its regular weight stands where the app asks for 600
for w, own in ((600, 400), (700, 700)):
    for r in RANGE: n = f'libre-caslon-text-{r}-{own}-normal.woff2'; shutil.copy(f'{L}f/{n}', f'{P}a/{n}'); css += f"@font-face{{font-family:'Caslon Text';src:url(a/{n}) format('woff2');font-weight:{w};font-display:swap;unicode-range:{RANGE[r]};size-adjust:91%;ascent-override:{CAP['libre-caslon-text']:.1%};descent-override:0%;line-gap-override:0%}}\n"
def take(n): shutil.copy(f'{L}a/{n}.webp', P + 'a'); return meta[n]
data = lambda f, kind: f'url(data:image/{kind};base64,{base64.b64encode(open(f, "rb").read()).decode()})'      # a mask from another file is refused on the sandboxed review page
for n in sorted(f[2:-4] for f in os.listdir(f'{D}round21/look/a') if f.startswith('i-') and f.endswith('.svg')): css += f'.ost .i-{n}{{--i:{data(f"{D}round21/look/a/i-{n}.svg", "svg+xml")}}}\n'      # the icons of round 21
for f in sorted(os.listdir(f'{D}round42/look/a')): css += f'.ost .{f[:-4]}{{--i:{data(f"{D}round42/look/a/{f}", "svg+xml")}}}\n'      # outlines beside the words of buttons
# the faces of the turning dice, and the seats of the bot levels (round 48, 1D): bt large, bs for small places, with a dark rim
for n in [f'sc-{i}' for i in range(1, 7)] + [f'{k}-{i}' for k in ('bt', 'bs') for i in range(1, 6)]:
    shutil.copy(f'{D}{"round16" if n.startswith("sc") else "round51"}/look/a/{n}.webp', P + 'a'); w, h = Image.open(P + f'a/{n}.webp').size; css += f'.ost .p-{n}{{aspect-ratio:{w}/{h};background-image:url(a/{n}.webp)}}\n'
for k, high in (('bt', 200), ('bs', 96)):      # and the same seats with the cloth in the colour of the place
    for i in range(1, 6):
        for t, im in seat_dyes.dyed(Image.open(f'{D}round51/look/a/{k}-{i}.webp'), i).items(): im.resize((round(im.width * high / max(im.size)), round(im.height * high / max(im.size))), Image.LANCZOS).save(f'{P}a/{k}-{i}-{t}.webp', quality=86, method=6); css += f'.ost .p-{k}-{i}.dy-{t}{{background-image:url(a/{k}-{i}-{t}.webp)}}\n'
# round 16 (cards-dice page), taken over as picked: tale cards (1A), the back of a card, the award medals (3A), the doors of the house (7B); round 21: the start pictures
for n in [f'tk-lupek-{k}' for k in ('danina', 'zaciag', 'drogowcy', 'wozy', 'jarmark', 'dozynki', 'kronika')] + ['tb-lupek', 'aw-a-droga', 'aw-a-porty', 'aw-a-rycerze', 'kb-lipa']:
    shutil.copy(f'{D}round16/look/a/{n}.webp', P + 'a'); w, h = Image.open(P + f'a/{n}.webp').size; css += f'.ost .p-{n}{{aspect-ratio:{w}/{h};background-image:url(a/{n}.webp)}}\n'
shutil.copy(f'{D}round16/look/a/drzwi.webp', P + 'a')
for f in sorted(os.listdir(f'{D}round76/look')): shutil.copy(f'{D}round76/look/{f}', P + 'a')      # the settings: a picture and a coloured leather for every tab
for f in sorted(os.listdir(f'{D}round77/look')): shutil.copy(f'{D}round77/look/{f}', P + 'a')      # the parchment of What is new, its blots and the drawings in ink
for f in sorted(os.listdir(f'{D}round81-points/look')): shutil.copy(f'{D}round81-points/look/{f}', P + 'a')      # my points, and the discs for what goes and comes in a swap
for n in ('zwoj',): shutil.copy(f'{D}round74/look/{n}.webp', P + 'a')      # what is new: a rolled-up scroll and the open parchment
for n, f in (('koniec', 'kostka'), ('any', 'any-znak-worek-maly')):      # the end of the turn (round 70, 1F) and the card "any good" (2A, the sack a little smaller)
    shutil.copy(f'{D}round70/page/look/{f}.webp', f'{P}a/{n}.webp'); w, h = Image.open(P + f'a/{n}.webp').size; css += f'.ost .p-{n}{{aspect-ratio:{w}/{h};background-image:url(a/{n}.webp)}}\n'
for n in ('g-stoisko', 'szyldy-port', 'szyldy-gracze', 'szyldy-targ'): shutil.copy(f'{D}round34/look/trade/{n}.webp', P + 'a')      # the market stall and its hanging signs (round 34, 8B)
for n in ('start-mgla', 'start-port', 'start-las', 'start-zima', 'start-fjord', 'start-south', 'start-latarnia', 'start-wiosna'): shutil.copy(f'{D}{"round66/start" if os.path.exists(f"{D}round66/start/{n}.webp") else "round21/look/a"}/{n}.webp', P + 'a'); css += f'.ost .bg-{n}{{background-image:url(a/{n}.webp)}}\n'
shutil.rmtree(P + 'skins', ignore_errors=True)      # other button sets (look.skin); today's stone needs none
if os.path.isdir(f'{D}round21/look/skins'): shutil.copytree(f'{D}round21/look/skins', P + 'skins', ignore=(lambda d, l: [f for f in l if d.endswith('skins') and f.split('.')[0] != 'skin-9']) if os.environ.get('APP_ONLY') else None)      # the phone app takes only the button look it uses
for n in ('menu', 'w-swit', 'w-uczta', 'w-remis'): take(n); css += f'.ost .bg-{n}{{background-image:url(a/{n}.webp)}}\n'
for f in os.listdir(f'{D}round25/a'): shutil.copy(f'{D}round25/a/{f}', P + 'a')      # the seven looks of the dice: sides, pairs, the piece of the island in the settings
L21 = f'{D}round21/look/'      # round 21: the waiting room, the notice tablet, the painted icons
for n in ['room', 'dom-cien', 'tablet', 'tablet-x'] + sorted(f[:-5] for f in os.listdir(L21 + 'a') if f.startswith('ip-') and f.endswith('.webp')): shutil.copy(f'{L21}a/{n}.webp', P + 'a')
css += ''.join(f'.ost .view[data-back={b}]{{background-image:url(ui/morze-{b}.webp)}}.ost [data-back={b}] .v-far{{background-image:url(ui/dal-d-{b}.webp)}}\n' for b in ('fjord', 'autumn', 'peaks', 'south', 'heath')); css += '.ost .bg-room{background-image:url(a/room.webp)}\n'
GOODS = ('las', 'gory', 'glina', 'zboze', 'owce'); T = 'rbywvk'
for n in [f'kosc{i}' for i in range(1, 7)] + [f'g-{g}' for g in GOODS] + [f'k-lipa-{g}' for g in GOODS] + ['n-kolo-lipa', 'o-droga', 'g-ulica', 'bot-pacynka', 'dom-pusty'] + [f'{k}-{t}' for t in T for k in ('dom', 'miasto', 't-tarcza', 't-wstega', 'c-uczta')]:
    w, h = take(n); css += f'.ost .p-{n}{{aspect-ratio:{w}/{h};background-image:url(a/{n}.webp)}}\n'
for f in os.listdir(R82 + 'a'): shutil.copy(f'{R82}a/{f}', P + 'a')
for f in sorted(os.listdir(R79 + 'a')): shutil.copy(R79 + 'a/' + f, P + 'a'); w, h = Image.open(R79 + 'a/' + f).size; css += f'.ost .p-{f[:-5]}{{aspect-ratio:{w}/{h};background-image:url(a/{f})}}\n'      # and the later colours
for n in ('c-uczta',): x, y, w, h = meta[n]; css += f'.ost .at-{n}{{left:{x * 100:.2f}%;top:{y * 100:.2f}%;width:{w * 100:.2f}%}}\n'
for n, cap in (('1', 110), ('2', 110), ('on', 90), ('off', 90), ('row', 45), ('kw', 0), ('gal', 0)):      # --h is the height of the solid body, uneven ends hang outside the box; cap = how much of each end keeps its shape
    W, H1, x0, y0, x1, y1 = take(f'kamien-{n}'); bh = y1 - y0; q = lambda v: f'calc(var(--h)*{v / bh:.4f})'; pos = f"content:'';position:absolute;z-index:-1;pointer-events:none;inset:{q(-y0)} {q(x1 - W)} {q(y1 - H1)} {q(-x0)}"; pic = f'url(a/kamien-{n}.webp)'
    width_targets = f'.ost .x-{n}' + (',.ost .hand.leather-hand' if n == 'kw' else '')
    css += f'.ost .x-{n}::before{{{pos};border:solid transparent;border-width:0 {q(cap)};border-image:{pic} 0 {cap} fill stretch}}\n' if cap else f'{width_targets}{{--bw:{(x1 - x0) / bh:.4f}}}.ost .x-{n}::before{{{pos};background:{pic} center/100% 100% no-repeat}}\n'
for cls, n, t, r, k in (('pn-okno', 'p-kamien', 110, 110, .4), ('pn-maly', 'p-kamien', 110, 110, .26), ('pn-zwoj', 'p-zwoj', 72, 70, .4)):
    take(n); css += f".ost .{cls}{{position:relative;isolation:isolate}}.ost .{cls}::before{{content:'';position:absolute;inset:0;z-index:-1;pointer-events:none;border:solid transparent;border-width:{t * k:.1f}px {r * k:.1f}px;border-image:url(a/{n}.webp) {t} {r} fill stretch}}\n"
open(P + 'app.css', 'w').write(css + open(f'{S}ui/app.css').read() + open(f'{S}ui/view.css').read() + open(f'{S}ui/dice3d.css').read() + open(L21 + 'icons-painted.css').read())
throws = 'globalThis.OstojaThrows=' + json.dumps({'wyspa': json.load(open(f'{D}round16/src/throws.json'))['wyspa']}, separators=(',', ':')) + ';'      # baked dice throws of the picked roll
open(P + 'app.js', 'w').write('\n'.join([throws] + [open(S + f).read() for f in ('errors.js', 'map.js', 'roads.js', 'beach.js', 'glow.js', 'board.js', 'scene.js', 'sea.js', 'sky.js', 'ui/moves.js', 'rules.js', 'bots.js', 'room.js', 'online.js', 'nearby.js', 'ui/placing.js', 'ui/easel.js', 'ui/meter.js', 'ui/scrolls.js', 'ui/report.js', 'ui/view.js', 'ui/dice3d.js', 'ui/words.js', 'ui/fx.js', 'ui/trade.js', 'ui/costs.js', 'ui/crib.js', 'ui/tales.js', 'ui/stats.js', 'ui/harvest.js', 'ui/points.js', 'ui/player.js', 'ui/fieldinfo.js', 'ui/extras.js', 'ui/history.js', 'ui/holes.js', 'ui/hints.js', 'ui/tutorial.js', 'ui/save.js', 'ui/sound.js', 'ui/scan.js', 'ui/app.js', '../tools/page-relay.js')])); shutil.copy(f'{H}/page-round10-app.js', P + 'page.js')
shutil.copy(f'{S}vendor/jsqr.js', P)      # reads QR codes; loaded by ui/scan.js when somebody scans
open(P + 'easel.js', 'w').write('\n'.join(["importScripts('parts.js');"] + [open(S + f).read() for f in ('map.js', 'roads.js', 'beach.js', 'glow.js', 'board.js', 'scene.js', 'sea.js', 'sky.js', 'ui/easel.js')]))      # the same drawing code for the Workers that paint the island and the sky (src/ui/easel.js)
import re; picks = [(g, l) for g, ls in re.findall(r"^    (\w+): '(\w+)',", open(S + 'ui/sound.js').read(), re.M) for l in ls]; shutil.rmtree(P + 'snd', ignore_errors=True); os.makedirs(P + 'snd')      # the sounds: only the picked ones (PICK in src/ui/sound.js)
for f in sorted(os.listdir(f'{D}round29/a')):
    if tuple(f[:-4].split('-')[:2]) in picks: shutil.copy(f'{D}round29/a/{f}', P + 'snd')
if os.environ.get('APP_ONLY'): raise SystemExit      # the phone app needs no review page (phone/scripts/build-web.mjs)
open(P + 'parts.js', 'a').write(f'globalThis.OSTOJA_DATA={{"brzeg-jasna":"data:image/webp;base64,{base64.b64encode(open(P + "parts/brzeg-jasna.webp", "rb").read()).decode()}"}};\n')      # the sandboxed review page may not read the pixels of a file
open(P + 'parts.js', 'a').write('globalThis.OSTOJA_SND=' + json.dumps({f: 'data:audio/ogg;base64,' + base64.b64encode(open(P + f'snd/{f}', 'rb').read()).decode() for f in sorted(os.listdir(P + 'snd'))}) + ';\n')      # nor its sounds
GROUPS = [
 ('Online: two phones', [('Phone 1', 'one'), ('Phone 2', 'two')]),
 ('Whole app, click through it', [('Start here', 'all')]), ('Main menu', [('First time', 'menu'), ('With a saved game', 'saved'), ('After a restart', 'restart'), ('All at once', 'crowded')]), ('New game', [('Map, players, points', 'setup'), ('Large map, six players', 'setup6'), ('Market day off', 'setupoff')]),
 ('Online', [('Create or join', 'online'), ('Enter a code', 'join'), ('Waiting room', 'lobby')]), ('Rules', [('Rules', 'rules')]), ('Game screen', [('My turn', 'game'), ('Roll now', 'rollnow'), ('Six players', 'game6'), ('Many cards', 'manycards'), ('Several on one phone', 'doors'), ('Whole island', 'whole')]),
 ('Building by tapping', [('Hammer: choose what', 'build'), ('then where', 'place'), ('then confirm', 'confirm')]), ('Harbours', [('Small sign, tap for details', 'port'), ('Always shown', 'port2')]), ('Trade', [('Bank and harbours', 'bank'), ('Players', 'gracze'), ('Three offers, answers', 'offers'), ('An offer for me', 'offer'), ('An offer for anything', 'anyoffer'), ('Market day', 'market')]),
 ('The seven', [('Giving cards back', 'discard')]), ('Tale cards and awards', [('My cards', 'tales'), ('One card', 'tale'), ('Award holders', 'awards')]),
 ('Gear window', [('In a game', 'pause'), ('Statistics', 'stats')]), ('Settings', [('Look, with a live piece', 'look'), ('Sound', 'sound'), ('Game', 'play'), ('App', 'appset')]),
 ('End', [('Sunrise', 'win1'), ('Feast table', 'win2'), ('Draw', 'draw')]),
]
h = '''<div data-page-title="Ostoja: the whole app"></div>
<p class="subtitle">Every phone works. Online works between the phones on this page.</p>
<link rel="stylesheet" href="app.css"><style>.phone{width:min(360px,calc(100vw - 92px));height:740px;border-radius:26px;overflow:hidden;box-shadow:0 0 0 7px #0a1218,0 0 0 8px #59636b;margin:10px;background:#0c2530}</style>
''' + ''.join(f'<section class="dk-group" data-title="{t}" data-actions="pick,change,reject">' + ''.join(f'<div class="dk-option" data-name="{n}"><div class="phone" data-at="{k}"></div></div>' for n, k in o) + '</section>\n' for t, o in GROUPS) + '<script src="parts.js"></script><script src="app.js"></script><script src="page.js"></script>\n'
X = open(os.path.expanduser('~/code/projects/standards/design-kit/TEMPLATE.html')).read(); a, b = '<!-- EDIT BELOW -->', '<!-- EDIT ABOVE -->'
for s in ('button:hover:not(:disabled){', 'button:active:not(:disabled){'): X = X.replace(s, s[:-1] + ':not(.ost *){')      # the template's own button looks stay out of the phones
open(P + 'index.html', 'w').write(X[:X.index(a) + len(a)] + '\n' + h + X[X.index(b):]); print('app page built from', os.path.relpath(PARTS, H + '/..'), round(sum(os.path.getsize(os.path.join(r, f)) for r, _, fs in os.walk(P) for f in fs) / 1e6, 1), 'MB')
