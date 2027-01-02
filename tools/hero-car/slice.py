"""Cuts the painted sheet of the player's car into game sprites (run by build.py).

The sheet is 17 steering angles on green, six to a row, full left to full right, at twice
the game's size. Its first turn either side of straight on is a big one, so two slighter
turns go in between, made from one car on a second sheet (see slight_turn): 21 in all.
Writes heroCarSheet.webp and returns where the tyres, lamps and exhausts are in each frame.
"""
import os
import numpy as np
from PIL import Image
from shape import FULL, Turn, redraw, shape

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../src/assets/')
W, H, COLS, N = 340, 172, 6, 17
SLIGHT = 13, 6, 8  # cars on the second sheet, the straight one, and the slight right turn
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


def cut_out(a, box, shrink=2):
    """Half size (or 1: full size), with the green taken out. Returns colours and how solid each pixel is"""
    x0, y0, x1, y1 = (v // 2 * 2 for v in (box[0] - 8, max(0, box[1] - 8), box[2] + 8, box[3] + 8))
    c = a[max(y0, 0):y1, max(x0, 0):x1]; k = solid(c)[..., None]
    half = lambda v: v.reshape(v.shape[0] // shrink, shrink, v.shape[1] // shrink, shrink, -1).mean((1, 3))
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


def resize(s, alpha, w, h):
    """Colours count by how solid they are, so the edges stay clean"""
    c = np.dstack([s * alpha[..., None], alpha * 255]).astype(np.float32)
    c = np.dstack([np.array(Image.fromarray(c[..., i]).resize((w, h), Image.LANCZOS)) for i in range(4)])
    k = np.clip(c[..., 3] / 255, 0, 1); k = np.where(k < .08, 0, np.where(k > .94, 1, k))
    return np.clip(c[..., :3] / np.maximum(k, .05)[..., None], 0, 255), k


def size(alpha):
    ys, xs = np.where(alpha > .5); return np.ptp(xs) + 1, np.ptp(ys) + 1


def move(s, alpha, at, to, axis):
    """Stretches the picture down (axis 0) or across (1) so the places `at` land on `to`"""
    n = alpha.shape[axis]
    x = np.interp(np.arange(n), np.r_[to[0] - 20, to, to[-1] + 20], np.r_[at[0] - 20, at, at[-1] + 20])
    i = np.clip(x.astype(int), 0, n - 2); u = np.clip(x - i, 0, 1).reshape((-1, 1, 1) if axis == 0 else (-1, 1))
    c = np.dstack([s * alpha[..., None], alpha])
    c = c.take(i, axis) * (1 - u) + c.take(i + 1, axis) * u
    return c[..., :3] / np.maximum(c[..., 3:], .05), c[..., 3]


def sharpen(s, alpha):
    """Back to the first sheet's crispness, which the resizing takes off"""
    k = np.pad(alpha, 1)[..., None]; c = np.pad(s, ((1, 1), (1, 1), (0, 0))) * k
    around = lambda v: v[:-2, 1:-1] + v[2:, 1:-1] + v[1:-1, :-2] + v[1:-1, 2:]
    soft = (around(c) + c[1:-1, 1:-1]) / np.maximum(around(k) + k[1:-1, 1:-1], .05)
    return np.clip(s + (s - soft) * .6, 0, 255), alpha


def slight_turn(path, straight):
    """A slight right turn, to go between straight on and the first real one"""
    a = np.array(Image.open(path).convert('RGB')).astype(np.float32); boxes = find_cars(a)
    assert len(boxes) == SLIGHT[0], f'expected {SLIGHT[0]} cars, found {len(boxes)}'
    # This sheet's cars are smaller, in slightly different proportions, and their black parts
    # caught some green. Its straight one shows what it takes to match the first sheet
    (w, h), (w1, h1) = size(straight[1]), size(cut_out(a, boxes[SLIGHT[1]])[1])
    def matched(box):
        s, alpha = cut_out(a, box, 1)
        return resize(s, alpha, round(alpha.shape[1] / 2 * w / w1), round(alpha.shape[0] / 2 * h / h1))
    own = matched(boxes[SLIGHT[1]]); s, alpha = matched(boxes[SLIGHT[2]])
    def heights(car):
        """Roof, lamps and road"""
        m = measure(car[0], car[1] > .5, 8); rows = np.where((car[1] > .5).any(1))[0]
        return np.array([rows[0], min(m['top']), max(m['bot']), rows[-1]], float)
    y, y0 = heights(own), heights(straight); y0 += y[0] - y0[0]
    s, alpha = move(s, alpha, y, y0, 0)
    black = lambda car: np.median(car[0][(car[0].max(-1) < 70) & (car[1] > .99)], 0)
    fade = np.clip((130 - s.max(-1)) / 60, 0, 1)[..., None]
    s = np.clip(s + (black(straight) - black(own)) * fade, 0, 255)
    return sharpen(s, alpha)


def mirror(car):
    """The same turn to the left, with the number plate still the right way round"""
    s, alpha = car[0][:, ::-1].copy(), car[1][:, ::-1].copy(); h, w = alpha.shape
    white = (s.min(-1) > 150) & (alpha > .9); white[:int(h * .6)] = white[int(h * .8):] = False
    white[:, :int(w * .35)] = white[:, int(w * .65):] = False
    ys, xs = np.where(white); box = slice(ys.min() - 2, ys.max() + 3), slice(xs.min() - 2, xs.max() + 3)
    s[box] = s[box][:, ::-1].copy()
    return s, alpha


def tyres(m, k):
    """Rear tyres: just inside each end of the exhaust panel. Front: the far end of the side on show"""
    fl = m['floor']; gl, gr = m['ex'][0][0] - 13, m['ex'][1][0] + 13
    def foot(lo, hi):
        lo, hi = int(max(lo, 0)), int(min(hi, len(fl) - 1)); y = fl[lo:hi + 1].max()
        at = [x for x in range(lo, hi + 1) if fl[x] >= y - 3]; return (sum(at) / len(at), float(y))
    front = foot(m['c0'], m['c0'] + 26) if k < 6 else foot(m['c1'] - 26, m['c1']) if k > 10 else None
    return foot(gl - 34, gl + 14), foot(gr - 14, gr + 34), front


def measured(k, s, alpha):
    """A car's shape, its left edge and where its rear tyres stand"""
    m = measure(s, alpha > .5, k); L, R, _ = tyres(m, k); ground = (L[1] + R[1]) / 2
    return shape(m, s, alpha, ground), m['c0'], ground


def main(path, slight):
    a = np.array(Image.open(path).convert('RGB')).astype(np.float32)
    boxes = find_cars(a)
    assert len(boxes) == N, f'expected {N} cars, found {len(boxes)}'
    double = lambda s, alpha: resize(s, alpha, alpha.shape[1] * 2, alpha.shape[0] * 2)
    cars = [(k, *cut_out(a, box), cut_out(a, box, 1)) for k, box in enumerate(boxes)]
    mid = N // 2; right = slight_turn(slight, cars[mid][1:3]); left = mirror(right)
    cars[mid + 1:mid + 1] = [(mid + 2 / 3, *right, double(*right))]
    cars[mid:mid] = [(mid - 2 / 3, *left, double(*left))]
    own = [measured(k, s, alpha) for k, s, alpha, _ in cars]; shapes = [o[0] for o in own]
    # The angles the painter really gave them: not as even as asked for. The side's share of
    # the view goes with the tangent of the angle, and the ends are taken to be full turns
    turns = np.array([(q['right'] - q['left']) / q['span'] for q in shapes]); turns[mid + 1] = 0
    yaws = np.arctan(turns / np.where(turns < 0, -turns[0], turns[-1]) * np.tan(FULL))
    assert (np.diff(yaws) > 0).all(), yaws
    turn = Turn(yaws, shapes)
    print('roof, painted > smooth:', *(f"{np.degrees(y):.0f}°: {q['roof']:.0f}>{turn.at(y)['roof']:.0f}" for y, q in zip(yaws, shapes)))
    # Half way from straight on to the slight turns: the same art, moved to where it'd be by then
    yaws = list(yaws)
    for at, of, k in ((mid + 2, mid + 2, mid + 1 / 3), (mid + 1, mid, mid - 1 / 3)):
        cars.insert(at, (k, *cars[of][1:])); own.insert(at, own[of]); yaws.insert(at, yaws[of] / 2)
    sheet = Image.new('RGBA', (W * COLS, H * -(-len(cars) // COLS))); frames = []
    # k: the turn, counted in the first sheet's cars
    for n, ((k, _, _, big), (q, x0, ground), yaw) in enumerate(zip(cars, own, yaws)):
        s, alpha = redraw(*big, q, x0, ground, turn.at(yaw), W, H, GROUND)
        m = measure(s, alpha > .5, k); L, R, F = tyres(m, k); ox = oy = 0
        r, g, b = s[..., 0], s[..., 1], s[..., 2]
        lamp = (r > 140) & (g > b * 1.35) & (r > g * 1.15)
        # (Only around the lamps: paint at the car's edges can be that orange too)
        t, u = min(m['top']), max(m['bot'])
        lamp[:max(0, t - 4)] = lamp[u + 5:] = False
        lamp[:, :max(0, m['left'][0] - 2)] = lamp[:, m['right'][1] + 2:] = False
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
        sheet.paste(Image.fromarray(px), (n % COLS * W, n // COLS * H))
        P = lambda p: '{ x: %.1f, y: %.1f }' % (p[0] + ox, p[1] + oy)
        def box_(q):
            t = min(m['top'][q[0]:q[1]]); u = max(m['bot'][q[0]:q[1]])
            return '{ x: %d, y: %d, w: %d, h: %d }' % (q[0] + ox, t + oy, q[1] - q[0], u - t + 1)
        frames.append('  { leftTire: %s, rightTire: %s,%s leftLight: %s, rightLight: %s, exhausts: [%s, %s] },' % (
            P(L), P(R), ' frontTire: %s,' % P(F) if F else '', box_(m['left']), box_(m['right']), P(m['ex'][0]), P(m['ex'][1])))
        frames[-1] = frames[-1][:-3] + ', yaw: %.4f },' % yaw
    sheet.save(OUT + 'heroCarSheet.webp', lossless=True, quality=90, method=5)
    return frames, turn.paths

