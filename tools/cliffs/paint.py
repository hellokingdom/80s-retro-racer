"""Paints the textures of the alpine cliff road (src/engine/valley.ts, and the wall in sideTerrain.ts).

    python3 tools/cliffs/paint.py     (needs numpy and Pillow)

crag: the jagged wall. drop: the face below the road's edge, fading out at its foot.
valley: the land far below, from straight above, tiling both ways. armco: the barrier.
village: three little towns, for standing on the valley floor.
falls, spray, drops: the waterfall tunnels' water (src/engine/tunnel.ts): a sheet of it, the mist at
its foot, and drops on the windscreen.
"""
import os
import numpy as np
from PIL import Image, ImageDraw

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../src/assets/sides/')
TAU = 2 * np.pi


def noise(h, w, sx, sy, seed, slant=0., wrap_y=True):
    """Smooth noise (mean 0, spread 1) that tiles across, and down too unless told not to"""
    hh = h if wrap_y else h * 2
    r = np.random.default_rng(seed).normal(size=(hh, w)); fy, fx = np.fft.fftfreq(hh)[:, None], np.fft.fftfreq(w)[None]
    f = np.exp(-2 * np.pi ** 2 * ((fx * sx) ** 2 + ((fy + fx * slant) * sy) ** 2))
    n = np.fft.ifft2(np.fft.fft2(r) * f).real[:h]; return (n - n.mean()) / n.std()


def pal(s): return np.array([[int(h[i:i + 2], 16) for i in (0, 2, 4)] for h in s.split()], float)


def ramp(p, t):
    """Colour by 0..1, in flat steps like the rest of the art"""
    return p[np.clip((t * len(p)).astype(int), 0, len(p) - 1)]


def cells(h, w, n, seed, stretch=(1, 1), wrap_y=True):
    """Tiling Voronoi cells: which cell each pixel is in, how near its border it is, and the cells' centres"""
    r = np.random.default_rng(seed); p = r.random((n, 2)) * (h, w); Y, X = np.mgrid[:h, :w]
    a = np.full((h, w), 1e9); b = a.copy(); who = np.zeros((h, w), int)
    for i, (py, px) in enumerate(p):
        dx = np.abs(X - px); dx = np.minimum(dx, w - dx) * stretch[1]; dy = np.abs(Y - py)
        if wrap_y: dy = np.minimum(dy, h - dy)
        d = np.hypot(dx, dy * stretch[0]); m = d < a
        b = np.where(m, a, np.minimum(b, d)); a = np.where(m, d, a); who = np.where(m, i, who)
    return who, b - a, p


def save(name, rgb, alpha=None, q=88):
    a = np.clip(rgb, 0, 255).astype(np.uint8)
    im = Image.fromarray(a if alpha is None else np.dstack([a, np.clip(alpha, 0, 255).astype(np.uint8)]))
    im.save(OUT + name + '.webp', quality=q, method=6); return im


ROCK = pal('1f2333 2e3548 434b60 5d667b 7a8394 98a0ab b9bdc1 dcdad4')
MOSS = pal('24402a 33582f 48733a 628f45 7fab52')


def rock(h, w, seed, lean):
    """Jagged limestone: tall leaning slabs, each face lit by which way it turns, with cracks between"""
    light = np.zeros((h, w)); crack = np.zeros((h, w), bool)
    warp = (noise(h, w, 9, 14, seed + 50, wrap_y=False) * 7).astype(int)
    for k, (n, share, tall) in enumerate(((46, .5, .42), (210, .33, .5), (800, .17, .7))):
        who, edge, p = cells(h, w, n, seed + k, (tall, 1), False)
        r = np.random.default_rng(seed + 9 + k); tone = r.random(n); tilt = r.uniform(-1, 1, (n, 2))
        Y, X = np.mgrid[:h, :w]; dx = (X - p[who][..., 1] + w / 2) % w - w / 2; dy = Y - p[who][..., 0]; size = np.sqrt(h * w / n)
        face = tone[who] + .5 * (tilt[who][..., 0] * dx + tilt[who][..., 1] * dy) / size
        light += share * np.clip(face, 0, 1); crack |= edge < (2.6, 1.5, .8)[k]
        light += share * .5 * ((edge > 2) & (edge < 5) & (dx < 0))      # a lit arris on each slab's left
    idx = (np.arange(w)[None] + lean * np.arange(h)[:, None].astype(int) + warp) % w
    take = lambda v: np.take_along_axis(v, idx, 1)
    return take(light), take(crack)


def crag():
    h, w = 512, 1024; Y = np.mgrid[:h, :w][0]; v = 1 - Y / h
    light, crack = rock(h, w, 11, 0)
    light = light + .12 * noise(h, w, 70, 60, 3, wrap_y=False) + .16 * (v - .5)
    img = ramp(ROCK, light * .96 + .05); img[crack] = ROCK[0] * .8
    # Ledges: grass on top, shadow under. They dip along the strata
    lines = noise(h, w, 60, 7, 21, .18, False); ledge = (lines > 1.55) & (v < .86) & (v > .1)
    up = np.roll(ledge, -3, 0) & ~ledge; under = np.roll(ledge, 7, 0) & ~ledge
    img[under] *= .55; t = .5 + .25 * noise(h, w, 3, 2, 22)
    img[ledge] = ramp(MOSS, t)[ledge]; img[up] = MOSS[4]
    # Scree and turf gather at the foot; snow lies in the high cracks
    foot = v + .05 * noise(h, w, 26, 9, 23, wrap_y=False); scree = foot < .13
    img[scree] = ramp(ROCK, .35 + .22 * noise(h, w, 2.2, 1.8, 24))[scree]; turf = foot < .055; img[turf] = ramp(MOSS, t)[turf]
    snow = (noise(h, w, 13, 4, 25, .3, False) + 5 * (v - .9) > 1.1) & (v > .6)
    img[snow] = (236, 242, 250); img[np.roll(snow, 2, 0) & ~snow] = (150, 172, 206)
    # The skyline: broken teeth, in steps
    n = lambda s, k: noise(8, w, s, 2, k)[0]
    teeth = np.abs(((np.arange(w) + 14 * n(30, 31)) % 64) / 64 - .5) * 2
    sky = np.clip(8 + 46 * teeth * (.6 + .4 * n(40, 32)) + 16 * np.abs(n(11, 33)) + 4 * n(3, 34), 2, 120)
    low = np.clip(8 + 5 * n(8, 35) + 5 * np.abs(n(1.5, 36)), 2, 30)
    alpha = np.where((Y < sky) | (Y > h - low), 0, 255)
    img[(Y >= sky) & (Y < sky + 2)] *= .4; rim = (Y >= sky + 2) & (Y < sky + 6); img[rim] = np.minimum(255, img[rim] * 1.3 + 22)
    save('crag', img, alpha)


def drop():
    h, w = 512, 1024; Y = np.mgrid[:h, :w][0]; v = Y / h
    light, crack = rock(h, w, 71, 0); light += .1 * noise(h, w, 60, 50, 72, wrap_y=False) - .1 * v
    img = ramp(ROCK, light * .86); img[crack] = ROCK[0] * .8
    lip = 14 + 6 * noise(8, w, 5, 2, 73)[0]; t = .55 + .25 * noise(h, w, 3, 2, 74)
    top = Y < lip; img[top] = ramp(MOSS, t)[top]; img[(Y >= lip) & (Y < lip + 6)] *= .5
    # Pines take over further down: rows of little pointed crowns
    wood = v + .09 * noise(h, w, 30, 26, 75, wrap_y=False) > .44
    r = np.random.default_rng(76); pines = np.array(Image.fromarray(img.astype(np.uint8)))
    im = Image.fromarray(pines); d = ImageDraw.Draw(im); img = None
    for y in np.sort(r.integers(int(h * .36), h + 20, 5200)):
        x = int(r.integers(0, w)); yy = min(h - 1, y)
        if not wood[yy, x]: continue
        s = int(r.integers(9, 17)); k = r.random(); dark, mid, hi = [((24, 48, 44), (38, 72, 52), (66, 108, 62)), ((20, 42, 46), (32, 62, 54), (56, 96, 66))][k < .5]
        for q in (-w, 0, w):
            if x + q < -20 or x + q > w + 20: continue
            d.polygon([(x + q - s * .42, y), (x + q, y - s * 1.7), (x + q + s * .42, y)], fill=dark)
            d.polygon([(x + q - s * .3, y - s * .2), (x + q, y - s * 1.7), (x + q + s * .05, y - s * .2)], fill=mid)
            d.line([(x + q, y - s * 1.7), (x + q - s * .2, y - s * .7)], fill=hi)
    img = np.array(im).astype(float)
    haze = np.clip((v - .35) / .65, 0, 1)[..., None] * .5; img = img * (1 - haze) + np.array([132, 168, 196]) * haze
    save('drop', img, 255 * np.clip((1 - v) / .3, 0, 1))


def height(u, v):
    """The lie of the valley, 0..1: keep the same as in src/engine/valley.ts"""
    river = .5 + .12 * np.sin(TAU * v) + .045 * np.sin(2 * TAU * v + 1)
    d = np.abs((u - river + .5) % 1 - .5) * 2; rise = d * d * (3 - 2 * d)
    return np.clip(.62 * rise + (.06 + .34 * rise) * (.5 + .5 * np.sin(TAU * (3 * u + v)) * np.sin(TAU * (2 * v - u) + 1)), 0, 1)


def valley():
    n = 1024; Y, X = np.mgrid[:n, :n]; u, v = X / n, Y / n; hgt = height(u, v)
    who, edge, p = cells(n, n, 420, 5); r = np.random.default_rng(6)
    fields = pal('6f9d47 7fae4d 8fbd57 5f8e43 a3c763 b9cf6a d9c565 e3d27e c7b052 86a94a 76a552 94b95c'); kind = r.integers(0, len(fields), 420)
    img = fields[kind[who]]
    # Ploughed and mown stripes, each field its own way
    a = r.uniform(0, np.pi, 420)[who]; stripe = np.sin((X * np.cos(a) + Y * np.sin(a)) * 1.5) > 0
    img = img * np.where(stripe & (r.random(420)[who] < .6), .93, 1)[..., None]
    img[edge < 2.2] = (58, 96, 54)                                     # hedges
    pasture = hgt + .09 * noise(n, n, 22, 22, 7) > .5; img[pasture] = (ramp(pal('5c8a45 6b9a4b 7caa52 8fb95d'), .5 + .22 * noise(n, n, 6, 4, 8)))[pasture]
    woods = noise(n, n, 15, 15, 9) + 2.2 * (hgt - .45) > .95
    crowns = .5 + .28 * noise(n, n, 1.7, 1.7, 10); shade = np.roll(np.roll(woods, 4, 0), 3, 1) & ~woods
    img[shade] *= .68; img[woods] = ramp(pal('1f4234 2a5439 376640 4a7a46'), crowns)[woods]
    # The river, and the roads along and across the valley
    at = (.5 + .12 * np.sin(TAU * v) + .045 * np.sin(2 * TAU * v + 1)) * n
    gone = lambda c: np.abs((X - c + n / 2) % n - n / 2); wet = gone(at) - (9 + 3 * np.sin(TAU * 3 * v))
    img[wet < 4] = (196, 206, 168); img[wet < 0] = (62, 142, 196); img[wet < -5] = (96, 178, 222)
    lanes = [gone(at + 62 + 16 * np.sin(TAU * 2 * v + 2)) < 1.8] + [np.abs(Y - (c + 30 * np.sin(TAU * u + c))) < 1.5 for c in (210, 560, 850)]
    for lane in lanes: img[lane] = (226, 214, 186)
    # Relief, lit from the upper left like the rest
    gx, gy = np.roll(hgt, -2, 1) - np.roll(hgt, 2, 1), np.roll(hgt, -2, 0) - np.roll(hgt, 2, 0)
    img = img * np.clip(1 + 17 * (gx + .7 * gy), .6, 1.28)[..., None]
    im = Image.fromarray(np.clip(img, 0, 255).astype(np.uint8)); d = ImageDraw.Draw(im)
    # Towns where the lanes meet, thinning outwards, and farms about
    towns = [(c, .5 * 0 + ((.5 + .12 * np.sin(TAU * c / n) + .045 * np.sin(2 * TAU * c / n + 1)) * n + 62) % n, k) for c, k in ((205, 90), (545, 130), (845, 80))]
    spots = [(r.normal(y, 19 + k * .1), r.normal(x, 25 + k * .1)) for y, x, k in towns for _ in range(k)] + [tuple(q) for q in r.random((60, 2)) * n if height(q[1] / n, q[0] / n) < .6]
    for y, x in sorted(spots):
        x, y = x % n, y % n; w, h = r.integers(5, 10), r.integers(4, 7); roof = [(196, 84, 54), (214, 108, 66), (172, 66, 50), (150, 92, 72)][r.integers(0, 4)]
        d.rectangle([x + 2, y + 2, x + w + 2, y + h + 2], fill=(52, 74, 52)); d.rectangle([x, y, x + w, y + h], fill=roof)
        d.rectangle([x, y, x + w, y + h // 2], fill=tuple(min(255, int(c * 1.2)) for c in roof)); d.line([x, y + h, x + w, y + h], fill=(240, 232, 214))
    save('valley', np.array(im).astype(float), q=86)


def armco():
    """One post and its stretch of W-beam rail"""
    w, h = 256, 96; im = Image.new('RGBA', (w, h)); d = ImageDraw.Draw(im)
    d.rectangle([114, 20, 142, h], fill=(64, 70, 86)); d.rectangle([114, 20, 121, h], fill=(122, 130, 146)); d.rectangle([136, 20, 142, h], fill=(38, 42, 56))
    rows = [(8, (40, 44, 58)), (10, (236, 242, 248)), (14, (206, 214, 224)), (20, (166, 176, 190)), (25, (112, 122, 140)), (29, (78, 88, 108)), (33, (150, 160, 176)),
            (37, (222, 229, 236)), (41, (186, 195, 208)), (47, (134, 144, 160)), (52, (84, 92, 112)), (57, (40, 44, 58)), (59, None)]
    for (y, c), (y1, _) in zip(rows, rows[1:]): d.rectangle([0, y, w, y1 - 1], fill=c)
    d.rectangle([122, 27, 134, 36], fill=(58, 64, 82)); d.rectangle([124, 29, 130, 32], fill=(214, 222, 232))
    d.line([(0, 10), (0, 56)], fill=(96, 104, 122), width=2)                  # where two lengths lap
    d.rectangle([116, 12, 140, 24], fill=(40, 30, 40)); d.rectangle([118, 14, 138, 22], fill=(255, 92, 60)); d.rectangle([118, 14, 138, 17], fill=(255, 150, 104))
    im.save(OUT + 'armco.webp', lossless=True)


def village():
    """Three towns side by side, each 256 across: houses in tiers round a church"""
    im = Image.new('RGBA', (768, 160)); d = ImageDraw.Draw(im); r = np.random.default_rng(3)
    def house(x, y, w, k):
        h = int(w * .5); t = int(w * .48); wall = [(246, 238, 220), (236, 222, 196), (228, 206, 180)][k % 3]; roof = [(188, 78, 52), (206, 98, 60), (152, 62, 50), (128, 86, 70)][k % 4]
        d.rectangle([x, y - h, x + w, y], fill=wall); d.rectangle([x + int(w * .68), y - h, x + w, y], fill=tuple(int(c * .76) for c in wall))
        d.polygon([(x - 2, y - h), (x + w * .28, y - h - t), (x + w * .82, y - h - t), (x + w + 2, y - h)], fill=roof); d.line([(x + w * .28, y - h - t), (x + w * .82, y - h - t)], fill=tuple(min(255, c + 46) for c in roof), width=2)
        for q in range(x + 3, x + w - 3, 6): d.rectangle([q, y - h + 3, q + 2, y - h + 6], fill=(74, 84, 110))
    for n in range(3):
        o = n * 256; spread = (92, 104, 76)[n]
        for row in range(5):
            y = 104 + row * 12
            for _ in range((4, 6, 8, 7, 5)[row]):
                x = int(o + 128 + np.clip(r.normal(0, spread * .46), -spread, spread - 22)); house(x, y, int(r.integers(14, 24)), int(r.integers(0, 12)))
            if row == 1:
                x = o + 122; d.rectangle([x + 12, y - 20, x + 42, y], fill=(250, 244, 230)); d.polygon([(x + 10, y - 20), (x + 16, y - 36), (x + 38, y - 36), (x + 44, y - 20)], fill=(160, 66, 52))
                d.rectangle([x, y - 54, x + 13, y], fill=(255, 250, 238)); d.rectangle([x + 9, y - 54, x + 13, y], fill=(206, 196, 184)); d.polygon([(x - 2, y - 54), (x + 6, y - 92), (x + 15, y - 54)], fill=(72, 92, 116)); d.polygon([(x - 2, y - 54), (x + 6, y - 92), (x + 7, y - 54)], fill=(116, 142, 166)); d.rectangle([x + 4, y - 47, x + 8, y - 40], fill=(70, 74, 100))
        for _ in range(26):
            x = int(o + 128 + np.clip(r.normal(0, spread * .7), -116, 116)); y = int(r.integers(112, 158)); d.ellipse([x - 5, y - 8, x + 5, y], fill=(40, 84, 50)); d.ellipse([x - 4, y - 8, x + 1, y - 3], fill=(88, 138, 66))
    im.save(OUT + 'village.webp', lossless=True)


def falls():
    """A sheet of falling water, holding its pattern twice over from top to bottom so it can slide down"""
    h, w = 256, 256
    strand, fine, clump = noise(h, w, 5, 60, 101), noise(h, w, 1.4, 22, 102), noise(h, w, 14, 16, 103)
    t = .5 + .2 * strand + .15 * fine + .1 * clump
    img = ramp(pal('3f9fd0 6cc4e6 9fe0f4 cdf2fb f2fdff ffffff'), t); a = np.clip(.3 + .75 * t + .12 * clump, 0, 1)
    a = np.round(a * 6) / 6; side = np.clip(np.minimum(np.arange(w), w - 1 - np.arange(w)) / 26 + .12 * fine, 0, 1); a = a * (side > .35)
    save('falls', np.vstack([img, img]), np.vstack([a, a]) * 255)


def spray():
    """A puff of mist: soft, but in steps like the rest of the art"""
    n = 128; Y, X = np.mgrid[:n, :n]; d = np.hypot(X - 64, (Y - 64)) / 62 + .12 * noise(n, n, 9, 9, 111)
    save('spray', np.full((n, n, 3), 244.) - [14, 4, 0], np.round(np.clip(1 - d, 0, 1) ** 1.3 * 8) / 8 * 220)


def drops():
    """Four drops of water on glass, side by side, each 64 across: dark where they bend the sky down, bright below"""
    n = 64; Y, X = np.mgrid[:n, :n]; out = np.zeros((n, n * 4, 4)); r = np.random.default_rng(5)
    for k in range(4):
        a = np.arctan2(Y - 33, X - 32); R = 22 + (1.2 + k) * np.sin(2 * a + r.uniform(0, 6)) + 1.5 * np.sin(3 * a + r.uniform(0, 6)) + (3 * np.maximum(0, np.sin(a)) if k > 1 else 0)
        d = np.hypot(X - 32, Y - 33) / R; inside = d < 1; low = (Y - 33) / R
        rgb = ramp(pal('1d4f78 2f79a8 58aed2 93d8ee d4f6ff'), .42 + .5 * low * d); al = np.where(inside, .34 + .42 * d ** 3, 0)
        rim = inside & (d > .86); rgb[rim & (low < .2)] = (18, 44, 72); al[rim] = .8
        glow = inside & (d > .6) & (d < .84) & (low > .42); rgb[glow] = (236, 253, 255); al[glow] = .85
        shine = np.hypot((X - 24) / 6, (Y - 23) / 4) < 1; rgb[shine] = 255; al[shine] = 1; dot = np.hypot(X - 33, Y - 19) < 2; rgb[dot] = 255; al[dot] = .9
        out[:, k * n:(k + 1) * n] = np.dstack([rgb, al * 255])
    save('drops', out[..., :3], out[..., 3])


if __name__ == '__main__':
    for paint in (crag, drop, valley, armco, village, falls, spray, drops): paint()
