"""Draws "Chair", the display typeface of First Chair, from strokes defined here. Output: src/ui/font/chair.woff2.

Tall narrow letters with flat ends and soft corners, like a hand-cut wooden trail sign. Needs fonttools, brotli and
shapely. Every glyph is original to this repo.
"""
import math
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

S = 142                    # stroke
h = S / 2
CAP, XH, DESC = 740, 548, -180
T, B, X = CAP - h, h, XH - h
CM, XM = CAP / 2, XH / 2
SOFT = 20                  # how far corners are rounded


def line(*p, w=S, cap='flat'):
    return LineString(p).buffer(w / 2, cap_style=cap, join_style='mitre', mitre_limit=2.2)


def curve(cx, cy, rx, ry, a0, a1, w=S, n=30, k=2.45):
    """Part of a squarish oval. The angle runs the usual way round, from the right."""
    def q(a):
        c, s = math.cos(math.radians(a)), math.sin(math.radians(a))
        return cx + rx * math.copysign(abs(c) ** (2 / k), c), cy + ry * math.copysign(abs(s) ** (2 / k), s)
    return LineString([q(a0 + (a1 - a0) * i / n) for i in range(n + 1)]).buffer(w / 2, cap_style='flat', join_style='round')


def ring(cx, cy, rx, ry, w=S):
    return curve(cx, cy, rx, ry, 0, 181, w).union(curve(cx, cy, rx, ry, 180, 361, w))


def dot(x, y, r=h * 1.12):
    return Point(x, y).buffer(r, quad_segs=12)


U = S + 1                  # one stem further than touching
R, RY = 128, (XH - S) / 2  # a round lowercase letter
C, CY = 148, (CAP - S) / 2
g = {}
r2 = h + 2 * R
g['a'] = [ring(h + R, XM, R, RY), line((r2, XH), (r2, 0))]
g['b'] = [line((h, CAP), (h, 0)), ring(h + R, XM, R, RY)]
g['c'] = [curve(h + R, XM, R, RY, 40, 320)]
g['d'] = [line((r2, CAP), (r2, 0)), ring(h + R, XM, R, RY)]
g['e'] = [curve(h + R, XM, R, RY, 0, 318), line((h, XM - 14), (r2 + h, XM - 14), w=S * .72)]
g['f'] = [curve(h + 190, T - 110, 120, 110, 88, 180), line((h + 70, T - 105), (h + 70, 0)), line((0, XH - 52), (h + 200, XH - 52), w=S * .76)]
g['g'] = [ring(h + R, XM, R, RY), line((r2, XH), (r2, -20)), curve(h + R, -20, R, 105, 0, -140)]
g['h'] = [line((h, CAP), (h, 0)), curve(h + R, X - 130, R, 130, 180, 0), line((r2, X - 125), (r2, 0))]
g['i'] = [line((h, XH), (h, 0)), dot(h, T + 6)]
g['j'] = [line((h + 60, XH), (h + 60, -30)), curve(h - 40, -30, 100, 100, 0, -92), dot(h + 60, T + 6)]
g['k'] = [line((h, CAP), (h, 0)), line((h + 268, XH + 10), (h - 5, XM - 40)), line((h + 105, XM + 20), (h + 285, -10))]
g['l'] = [line((h, CAP), (h, 0))]
g['m'] = [line((h, XH), (h, 0)), curve(h + 116, X - 118, 116, 118, 180, 0), line((h + 232, X - 112), (h + 232, 0)), curve(h + 348, X - 118, 116, 118, 180, 0), line((h + 464, X - 112), (h + 464, 0))]
g['n'] = [line((h, XH), (h, 0)), curve(h + R, X - 130, R, 130, 180, 0), line((r2, X - 125), (r2, 0))]
g['o'] = [ring(h + R + 4, XM, R + 4, RY)]
g['p'] = [line((h, XH), (h, DESC)), ring(h + R, XM, R, RY)]
g['q'] = [line((r2, XH), (r2, DESC)), ring(h + R, XM, R, RY)]
g['r'] = [line((h, XH), (h, 0)), curve(h + 140, X - 140, 140, 140, 180, 82)]
g['s'] = [curve(h + 112, X - 98, 112, 98, 28, 270, w=S * .9), curve(h + 112, B + 100, 118, 100, 90, -150, w=S * .9)]
g['t'] = [line((h + 60, CAP - 60), (h + 60, B + 90)), curve(h + 165, B + 95, 105, 95, 180, 272), line((0, XH - 52), (h + 185, XH - 52), w=S * .76)]
g['u'] = [line((h, XH), (h, B + 125)), curve(h + R, B + 130, R, 130, 180, 360), line((r2, XH), (r2, 0))]
g['v'] = [line((h - 8, XH + 10), (h + 128, 28), (h + 264, XH + 10))]
g['w'] = [line((h - 8, XH + 10), (h + 98, 28), (h + 212, XH - 70), (h + 326, 28), (h + 432, XH + 10))]
g['x'] = [line((h - 10, XH + 12), (h + 262, -12)), line((h + 262, XH + 12), (h - 10, -12))]
g['y'] = [line((h - 8, XH + 10), (h + 132, 50)), line((h + 270, XH + 10), (h + 132, 50), (h + 58, DESC))]
g['z'] = [line((8, X), (h + 236, X), (h - 6, B), (h + 262, B))]
W = 300
g['A'] = [line((h - 14, -10), (h + 170, T + 8), (h + 354, -10)), line((h + 60, B + 105), (h + 280, B + 105), w=S * .78)]
g['B'] = [line((h, 0), (h, CAP)), line((h, T), (h + 140, T)), curve(h + 130, T - 142, 142, 142, 90, -90), line((h, CM + 22), (h + 160, CM + 22), w=S * .92), curve(h + 140, B + 150, 162, 150, 90, -90), line((h, B), (h + 150, B))]
g['C'] = [curve(h + C, CM, C, CY, 38, 322)]
g['D'] = [line((h, 0), (h, CAP)), line((h, T), (h + 110, T)), curve(h + 100, CM, 200, CY, 90, -90), line((h, B), (h + 110, B))]
g['E'] = [line((h + 290, T), (h, T), (h, B), (h + 290, B)), line((h, CM + 6), (h + 230, CM + 6), w=S * .92)]
g['F'] = [line((h + 285, T), (h, T), (h, 0)), line((h, CM - 8), (h + 225, CM - 8), w=S * .92)]
g['G'] = [curve(h + C, CM, C, CY, 42, 360), line((h + 2 * C + h, CM - 42), (h + C + 6, CM - 42), w=S * .8)]
g['H'] = [line((h, 0), (h, CAP)), line((h + W, 0), (h + W, CAP)), line((h, CM), (h + W, CM), w=S * .92)]
g['I'] = [line((h, 0), (h, CAP))]
g['J'] = [line((h + 230, CAP), (h + 230, B + 140)), curve(h + 105, B + 140, 125, 140, 0, -150)]
g['K'] = [line((h, 0), (h, CAP)), line((h + 310, CAP + 10), (h - 10, CM - 60)), line((h + 112, CM + 30), (h + 325, -10))]
g['L'] = [line((h, CAP), (h, B), (h + 268, B))]
g['M'] = [line((h, 0), (h, T - 20), (h + 205, B + 130), (h + 410, T - 20), (h + 410, 0)), line((h, 0), (h, CAP)), line((h + 410, 0), (h + 410, CAP))]
g['N'] = [line((h, 0), (h, CAP)), line((h + 6, CAP - 30), (h + W - 6, 30)), line((h + W, 0), (h + W, CAP))]
g['O'] = [ring(h + C + 6, CM, C + 6, CY)]
g['P'] = [line((h, 0), (h, CAP)), line((h, T), (h + 140, T)), curve(h + 135, T - 158, 156, 158, 90, -90), line((h, T - 316), (h + 140, T - 316))]
g['Q'] = [ring(h + C + 6, CM, C + 6, CY), line((h + C + 40, B + 150), (h + 2 * C + 60, -30), w=S * .9)]
g['R'] = [line((h, 0), (h, CAP)), line((h, T), (h + 140, T)), curve(h + 135, T - 152, 152, 152, 90, -90), line((h, T - 304), (h + 140, T - 304)), line((h + 140, T - 290), (h + 310, -10))]
g['S'] = [curve(h + 142, T - 148, 142, 148, 26, 270), curve(h + 142, B + 152, 150, 152, 90, -152)]
g['T'] = [line((0, T), (h * 2 + 250, T)), line((h + 125, T), (h + 125, 0))]
g['U'] = [line((h, CAP), (h, B + 150)), curve(h + 148, B + 155, 148, 155, 180, 360), line((h + 296, CAP), (h + 296, B + 150))]
g['V'] = [line((h - 14, CAP + 10), (h + 165, 26), (h + 344, CAP + 10))]
g['W'] = [line((h - 14, CAP + 10), (h + 118, 26), (h + 262, CAP - 110), (h + 406, 26), (h + 538, CAP + 10))]
g['X'] = [line((h - 14, CAP + 10), (h + 330, -10)), line((h + 330, CAP + 10), (h - 14, -10))]
g['Y'] = [line((h - 14, CAP + 10), (h + 156, CM - 20), (h + 326, CAP + 10)), line((h + 156, CM), (h + 156, 0))]
g['Z'] = [line((8, T), (h + 285, T), (h - 4, B), (h + 305, B))]
FW = 430                   # figures share one width, so counters do not jitter
fig = {}
fig['zero'] = [ring(FW / 2, CM, 134, CY)]
fig['one'] = [line((94, T - 118), (238, T + 6), (238, 0)), line((238, CAP), (238, 0))]
fig['two'] = [curve(FW / 2, T - 160, 130, 160, 168, -20), line((FW / 2 + 126, T - 205), (72, B), (FW - 48, B))]
fig['three'] = [curve(FW / 2 - 8, T - 142, 126, 142, 158, -90), curve(FW / 2 - 8, B + 152, 140, 152, 90, -158), line((FW / 2 - 60, CM + 14), (FW / 2, CM + 14), w=S * .9)]
fig['four'] = [line((270, CAP), (84, B + 150), (412, B + 150)), line((286, CM + 60), (286, 0))]
fig['five'] = [line((354, T), (112, T), (102, CM + 10)), curve(FW / 2 - 8, B + 176, 146, 176, 118, -156)]
fig['six'] = [ring(FW / 2, B + 166, 136, 166), curve(FW / 2 + 60, B + 190, 196, 408, 100, 180)]
fig['seven'] = [line((36, T), (362, T), (180, -14))]
fig['eight'] = [ring(FW / 2, T - 132, 120, 132), ring(FW / 2, B + 152, 138, 152)]
fig['nine'] = [ring(FW / 2, T - 166, 136, 166), curve(FW / 2 - 60, T - 190, 196, 408, -80, 0)]
g['period'] = [dot(h, h)]
g['comma'] = [dot(h, h), line((h + 16, h), (h - 38, -80), w=S * .56)]
g['colon'] = [dot(h, h + 20), dot(h, X - 10)]
g['exclam'] = [Polygon([(4, CAP), (S - 4, CAP), (S - 26, 218), (26, 218)]), dot(h, h)]
g['question'] = [curve(h + 118, T - 140, 122, 140, 166, -62), line((h + 150, T - 270), (h + 122, B + 210), (h + 122, B + 150)), dot(h + 118, h)]
g['quotesingle'] = [Polygon([(0, CAP), (110, CAP), (82, CAP - 240), (28, CAP - 240)])]
g['quotedbl'] = [Polygon([(0, CAP), (110, CAP), (82, CAP - 240), (28, CAP - 240)]), Polygon([(150, CAP), (260, CAP), (232, CAP - 240), (178, CAP - 240)])]
g['periodcentered'] = [dot(h, XM, h * .8)]
g['hyphen'] = [line((0, XM), (230, XM), w=S * .86)]
g['plus'] = [line((0, CM), (360, CM), w=S * .86), line((180, CM - 180), (180, CM + 180), w=S * .86)]
g['slash'] = [line((40, -40), (270, CAP + 20), w=S * .8)]
g['percent'] = [ring(h + 50, T - 78, 68, 92, w=S * .6), ring(h + 340, B + 78, 68, 92, w=S * .6), line((h + 60, -10), (h + 330, CAP + 10), w=S * .6)]
g['ampersand'] = [line((h + 350, -8), (h + 70, CM + 120)), curve(h + 158, T - 108, 96, 108, 214, -40), line((h + 234, T - 176), (h + 52, B + 236)), curve(h + 134, B + 142, 134, 142, 128, 338), line((h + 262, B + 92), (h + 350, B + 246))]
g['parenleft'] = [curve(h + 210, CM, 210, 450, 128, 232, k=2)]
g['parenright'] = [curve(h - 150, CM, 210, 450, 52, -52, k=2)]
g['multiply'] = [line((0, CM - 130), (260, CM + 130), w=S * .86), line((260, CM - 130), (0, CM + 130), w=S * .86)]
g['dollar'] = [curve(h + 142, T - 158, 134, 132, 24, 270, w=S * .94), curve(h + 142, B + 158, 142, 136, 90, -152, w=S * .94), line((h + 142, CAP + 55), (h + 142, -55), w=S * .5)]

names = {c: c for c in 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ'}
names |= dict(zip('0123456789', 'zero one two three four five six seven eight nine'.split()))
names |= {'.': 'period', ',': 'comma', ':': 'colon', '!': 'exclam', '?': 'question', "'": 'quotesingle', '\u2019': 'quotesingle', '\u2018': 'quotesingle', '"': 'quotedbl', '\u201c': 'quotedbl', '\u201d': 'quotedbl', '-': 'hyphen', '\u2212': 'hyphen', '\u2013': 'hyphen', '+': 'plus', '/': 'slash', '%': 'percent', '&': 'ampersand', '(': 'parenleft', ')': 'parenright', '\u00d7': 'multiply', '\u00b7': 'periodcentered', '$': 'dollar'}
SIDE = 24
glyphs, metrics = {}, {}
for n in ('.notdef', 'space'):
    glyphs[n], metrics[n] = TTGlyphPen(None).glyph(), (190, 0)


# Points and diagonals are cut level with their neighbours.
LEVEL = {**{c: (-6, CAP + 6) for c in 'AKMNRVWXYZ'}, **{c: (-6, XH + 6) for c in 'vwxz'}, 'y': (DESC, XH + 6), 'k': (-6, CAP), 'four': (0, CAP), 'seven': (0, CAP), 'one': (0, CAP), 'percent': (-10, CAP + 10)}


def put(name, parts, adv=None):
    shape = unary_union(parts)
    if name in LEVEL:
        shape = shape.intersection(box(-200, LEVEL[name][0], 1500, LEVEL[name][1]))
    shape = shape.buffer(-SOFT, quad_segs=8).buffer(2 * SOFT, quad_segs=8).buffer(-SOFT, quad_segs=8).simplify(0.7)
    x0, _, x1, _ = shape.bounds
    dx = SIDE - x0 if adv is None else 0
    pen = TTGlyphPen(None)
    for poly in (shape.geoms if hasattr(shape, 'geoms') else [shape]):
        for i, r in enumerate([poly.exterior, *poly.interiors]):
            pts = [(round(x + dx), round(y)) for x, y in r.coords[:-1]]
            if r.is_ccw == (i == 0):
                pts.reverse()
            pen.moveTo(pts[0])
            for q in pts[1:]:
                pen.lineTo(q)
            pen.closePath()
    glyphs[name] = pen.glyph()
    metrics[name] = (round(adv or x1 - x0 + 2 * SIDE), round(x0 + dx))


for n, parts in g.items():
    put(n, parts)
for n, parts in fig.items():
    put(n, parts, FW)
order = ['.notdef', 'space', *g, *fig]
fb = FontBuilder(1000, isTTF=True)
fb.setupGlyphOrder(order)
fb.setupCharacterMap({32: 'space', 160: 'space', **{ord(c): n for c, n in names.items()}})
fb.setupGlyf(glyphs)
fb.setupHorizontalMetrics(metrics)
fb.setupHorizontalHeader(ascent=900, descent=-240)
fb.setupNameTable({'familyName': 'Chair', 'styleName': 'Regular', 'copyright': 'Drawn for First Chair'})
fb.setupOS2(sTypoAscender=900, sTypoDescender=-240, sTypoLineGap=0, usWinAscent=960, usWinDescent=260, sxHeight=XH, sCapHeight=CAP, usWeightClass=800)
KERN = {('A', 'V'): -50, ('V', 'A'): -50, ('A', 'T'): -60, ('T', 'A'): -60, ('T', 'o'): -60, ('T', 'e'): -60, ('T', 'a'): -60, ('T', 'r'): -40, ('L', 'T'): -60, ('L', 'y'): -40, ('F', 'a'): -30, ('P', 'a'): -30, ('r', 'a'): -14, ('W', 'a'): -26, ('Y', 'o'): -46, ('f', 'o'): -14, ('L', 'a'): 0}
fb.setupKern({k: v for k, v in KERN.items() if v}) if hasattr(fb, 'setupKern') else None
fb.setupPost()
fb.font.flavor = 'woff2'
fb.save('src/ui/font/chair.woff2')
print('glyphs', len(order))
