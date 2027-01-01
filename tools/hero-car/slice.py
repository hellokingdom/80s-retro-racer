"""Cuts the painted sheet of the player's car into game sprites (run by build.py).

The sheet is 17 steering angles on green, six to a row, full left to full right, at twice
the game's size. Writes heroCarSheet.webp and returns where the tyres, lamps and exhausts
are in each frame.
"""
import os
import numpy as np
from PIL import Image

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../src/assets/')
W, H, COLS, N = 340, 172, 6, 17
GROUND = 132       # where the rear tyres meet the road, on average, in every frame
LAMP_ALPHA = 254   # lamps are saved a hair see-through, so the paint shop can leave them alone


def runs(on, gap, least):
    out = []
    for x in np.where(on)[0]:
        if out and x - out[-1][1] <= gap: out[-1][1] = x
        else: out.append([x, x])
    return [(a, b + 1) for a, b in out if b - a > least]


def solid(a):
    """1 on the car, 0 on the green"""
    return np.clip(1 - (a[..., 1] - np.maximum(a[..., 0], a[..., 2]) - 14) / 190, 0, 1)


def find_cars(a):
    on, boxes = solid(a) > .5, []
    for y0, y1 in runs(on.sum(1) > 6, 6, 60):
        for x0, x1 in runs(on[y0:y1].sum(0) > 1, 12, 100):
            ys = np.where(on[y0:y1, x0:x1].sum(1) > 1)[0]
            boxes.append((x0, y0 + ys[0], x1, y0 + ys[-1] + 1))
    return boxes


def cut_out(a, box):
    """Half size, with the green taken out. Returns colours and how solid each pixel is"""
    x0, y0, x1, y1 = (v // 2 * 2 for v in (box[0] - 8, max(0, box[1] - 8), box[2] + 8, box[3] + 8))
    c = a[max(y0, 0):y1, max(x0, 0):x1]; k = solid(c)[..., None]
    half = lambda v: v.reshape(v.shape[0] // 2, 2, v.shape[1] // 2, 2, -1).mean((1, 3))
    k2 = half(k); rgb = (half(c) - (1 - k2) * np.array([0, 255, 0])) / np.maximum(k2, .05)
    # Green light caught along the edges
    rgb[..., 1] = np.where(rgb[..., 1] > rgb[..., 0], np.minimum(rgb[..., 1], np.maximum(rgb[..., 0], rgb[..., 2])), rgb[..., 1])
    k2 = k2[..., 0]; k2 = np.where(k2 < .08, 0, np.where(k2 > .94, 1, k2))
    return np.clip(rgb, 0, 255), k2


def measure(s, car, k):
    r, g, b = s[..., 0], s[..., 1], s[..., 2]
    h, w = car.shape
    glow = car & (r > 185) & (g > 80) & (g > b * 1.45) & (r > g * 1.15)
    glow[int(h * .72):] = False; glow[:int(h * .3)] = False
    # Flecks of orange elsewhere don't count: keep what has plenty of orange along its row
    near = sum(np.roll(glow, d, 1).astype(int) for d in range(-5, 6))
    glow &= near >= 6
    xs = [x for x, _ in runs(glow.sum(0) > 1, 3, 12)] + [x for _, x in runs(glow.sum(0) > 1, 3, 12)]
    x0, x1 = min(xs), max(xs)
    top = np.array([np.where(glow[:, x])[0].min() if glow[:, x].any() else 999 for x in range(w)])
    bot = np.array([np.where(glow[:, x])[0].max() if glow[:, x].any() else 0 for x in range(w)])
    tall = np.array([x0 <= x < x1 and bot[x] - top[x] > 9 for x in range(w)])
    lamps = [q for q in runs(tall, 8, 8)]
    left, right = lamps[0], lamps[-1]
    left, right = (x0, left[1]), (right[0], x1)
    # The exhausts sit a steady way in from each lamp's outer end; the far pair closes up with the turn
    turn = abs(k - 8) / 8
    near, far = 28, 28.5 - 11.5 * turn
    low = lambda q: max(bot[q[0]:q[1]]) + 33
    ex = [(x0 + (near if k <= 8 else far), low(left)), (x1 - (far if k <= 8 else near), low(right))]
    floor = np.array([np.where(car[:, x])[0].max() if car[:, x].any() else 0 for x in range(w)])
    cols = np.where(car.any(0))[0]; c0, c1 = cols[0], cols[-1]
    return dict(left=left, right=right, top=top, bot=bot, ex=ex, floor=floor, c0=c0, c1=c1)


def main(path):
    a = np.array(Image.open(path).convert('RGB')).astype(np.float32)
    boxes = find_cars(a)
    assert len(boxes) == N, f'expected {N} cars, found {len(boxes)}'
    sheet = Image.new('RGBA', (W * COLS, H * 3)); frames = []
    for k, box in enumerate(boxes):
        s, alpha = cut_out(a, box)
        car = alpha > .5
        m = measure(s, car, k)
        fl = m['floor']
        # Rear tyres: just inside each end of the exhaust panel. Front: the far end of the side on show
        gl, gr = m['ex'][0][0] - 13, m['ex'][1][0] + 13
        def foot(lo, hi):
            lo, hi = int(max(lo, 0)), int(min(hi, len(fl) - 1)); y = fl[lo:hi + 1].max()
            at = [x for x in range(lo, hi + 1) if fl[x] >= y - 3]; return (sum(at) / len(at), float(y))
        L = foot(gl - 34, gl + 14); R = foot(gr - 14, gr + 34)
        F = None
        if k < 6: F = foot(m['c0'], m['c0'] + 26)
        if k > 10: F = foot(m['c1'] - 26, m['c1'])
        # Place it: centred, rear tyres on the road
        ox = round(W / 2 - (m['c0'] + m['c1']) / 2); oy = round(GROUND - (L[1] + R[1]) / 2)
        rows = np.where(car.any(1))[0]
        if rows[0] + oy < 1: oy = 1 - rows[0]
        r, g, b = s[..., 0], s[..., 1], s[..., 2]
        lamp = (r > 140) & (g > b * 1.35) & (r > g * 1.15)
        for q in (m['left'], m['right']):
            for x in range(q[0], q[1]):
                near = range(max(q[0], x - 4), min(q[1], x + 5))
                t, u = min(m['top'][n] for n in near), max(m['bot'][n] for n in near)
                lamp[t:u + 1, x] = True
        px = np.zeros((H, W, 4), np.uint8)
        ys, xs = np.where(alpha > 0)
        for y, x in zip(ys, xs):
            Y, X = y + oy, x + ox
            if not (0 <= Y < H and 0 <= X < W): continue
            v = round(alpha[y, x] * 255)
            px[Y, X] = (*s[y, x], LAMP_ALPHA if lamp[y, x] and v > 250 else 255 if v == LAMP_ALPHA else v)
        sheet.paste(Image.fromarray(px), (k % COLS * W, k // COLS * H))
        P = lambda p: '{ x: %.1f, y: %.1f }' % (p[0] + ox, p[1] + oy)
        def box_(q):
            t = min(m['top'][q[0]:q[1]]); u = max(m['bot'][q[0]:q[1]])
            return '{ x: %d, y: %d, w: %d, h: %d }' % (q[0] + ox, t + oy, q[1] - q[0], u - t + 1)
        frames.append('  { leftTire: %s, rightTire: %s,%s leftLight: %s, rightLight: %s, exhausts: [%s, %s] },' % (
            P(L), P(R), ' frontTire: %s,' % P(F) if F else '', box_(m['left']), box_(m['right']), P(m['ex'][0]), P(m['ex'][1])))
    sheet.save(OUT + 'heroCarSheet.webp', lossless=True, quality=90, method=5)
    return frames

