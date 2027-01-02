"""Makes the convertible's sprites from the painted sheet in this folder.

    python3 tools/roadster/build.py     (needs numpy and Pillow)

The sheet is 21 cars on green, six to a row, full left to full right. Only the left turns and
the straight one are used: the passenger changes from car to car in the right turns, so those
are the left ones mirrored (with the number plate the right way round). The frames are fitted
to one smooth turn, as the GT's are: see tools/hero-car/shape.py.
Writes roadsterSheet.webp, the two crash sheets (see crash.py) and roadsterData.ts into src/assets.
"""
import os
import sys
import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '../hero-car'))
from shape import FULL, Turn, redraw, shape  # noqa: E402
import crash  # noqa: E402
from slice import COLS, GROUND, H, LAMP_ALPHA, OUT, W, cut_out, find_cars, resize, runs, sharpen  # noqa: E402

LEFTS = 10      # the left turns on the sheet; the straight car comes next
SCALE = 0.61    # sheet to sprite size


def strips(on, least=14):
    """Only the patches of at least so many pixels, touching or a pixel apart: highlights are flecks"""
    left, out = set(zip(*map(list, np.where(on)))), np.zeros_like(on)
    while left:
        todo = [left.pop()]; patch = list(todo)
        while todo:
            y, x = todo.pop()
            for q in [(y + j, x + i) for j in range(-2, 3) for i in range(-2, 3)]:
                if q in left: left.remove(q); todo.append(q); patch.append(q)
        if len(patch) >= least: out[tuple(np.transpose(patch))] = True
    return out


def measure(s, alpha, side, turn, want=None):
    """Where everything is. side: -1 turned left, 0, 1 right. turn: how far, 0 to 1.
    want: the shape it has been redrawn to, which then says where the lamps are"""
    car = alpha > .5; h, w = car.shape; r, g, b = s[..., 0], s[..., 1], s[..., 2]
    cols = np.where(car.sum(0) > 1)[0]; c0, c1 = cols[0], cols[-1]
    glow = car & (r > 190) & (g > 100) & (g > b * 1.18) & (r > g * 1.1)
    glow[:int(h * .36)] = glow[int(h * .66):] = False
    glow = strips(glow); lit = runs(glow.any(0), 5, 5); left, right = lit[0], lit[-1]
    if want:
        l = round(W / 2 - (want['left'] + want['span'] + want['right']) / 2 + want['left']); e = round(l + want['span'])
        wide, slim = want['span'] * .22, want['span'] * (.22 - .08 * turn)
        left, right = (l, round(l + (wide if side <= 0 else slim))), (round(e - (slim if side < 0 else wide)), e)
        shown = np.zeros(w, bool); shown[left[0]:left[1]] = shown[right[0]:right[1]] = True; glow[:, ~shown] = False
    top = np.array([np.where(glow[:, x])[0].min() if glow[:, x].any() else 999 for x in range(w)])
    bot = np.array([np.where(glow[:, x])[0].max() if glow[:, x].any() else 0 for x in range(w)])
    floor = np.array([np.where(car[:, x])[0].max() if car[:, x].any() else 0 for x in range(w)])
    m = dict(left=left, right=right, top=top, bot=bot, glow=glow, floor=floor, c0=c0, c1=c1)
    l, e = left[0], right[1]; span = e - l
    mid = lambda q: (min(top[q[0]:q[1]]) + max(bot[q[0]:q[1]])) / 2
    near, far = .167 + .073 * turn, .187 - .075 * turn
    m['ex'] = [(l + span * (near if side <= 0 else far), mid(left) + 51), (e - span * (far if side <= 0 else near), mid(right) + 51)]
    def foot(lo, hi):
        lo, hi = int(max(lo, 0)), int(min(hi, w - 1)); y = floor[lo:hi + 1].max()
        at = [x for x in range(lo, hi + 1) if floor[x] >= y - 2]; return (sum(at) / len(at), float(y))
    m['feet'] = (foot(l - 32, l + 18) if side <= 0 else foot(l - 8, l + 40)), (foot(e - 18, e + 32) if side > 0 else foot(e - 40, e + 8))
    m['front'] = None if turn < .55 else foot(c0, c0 + 18) if side < 0 else foot(c1 - 18, c1)
    # The top rail of the windscreen stands in for a roof
    y0 = np.where(car.sum(1) > 20)[0][0]
    m['roof'] = np.mean([np.mean(np.where(car[y])[0][[0, -1]]) for y in range(y0 + 1, y0 + 5)])
    return m


def housing(m, end, side, turn):
    """The whole of a tail lamp, which comes to a point at its inner end. end: -1 left lamp, 1 right"""
    l, e = m['left'][0], m['right'][1]; near = side == 0 or side == end
    long = (e - l) * (.27 + (.07 if near else -.075) * turn)
    out, step = (l, 1) if end < 0 else (e - 1, -1)
    at = lambda u: int(round(out + step * long * u))
    # Its outline is two strips joined round the outer end: find how each one runs from there
    curve = [at(i / long) for i in range(7)]; t0, b0 = min(m['top'][curve]), max(m['bot'][curve]); cy = (t0 + b0) / 2
    def strip(sign):
        pts = []
        for i in range(5, int(long * .7)):
            ys = np.where(m['glow'][:, at(i / long)])[0]; ys = ys[(ys - cy) * sign > 2]; ys = ys[abs(ys - cy) < 11]
            if len(ys): pts.append((i / long, ys.max() if sign > 0 else ys.min()))
        lean = [(q[1] - p[1]) / (q[0] - p[0]) for p in pts for q in pts if q[0] - p[0] > .2]
        if len(lean) < 6: return None
        lean = float(np.median(lean)); return lean, float(np.median([y - lean * u for u, y in pts]))
    top, bot = strip(-1), strip(1); assert top or bot
    top, bot = top or (bot[0], bot[1] - (b0 - t0)), bot or (top[0], top[1] + b0 - t0)
    on = np.zeros((H, W), bool)
    for i in range(int(long) + 1):
        u = i / long; t, b = np.polyval(top, u), np.polyval(bot, u); tip = t + (b - t) * .42
        if i < 5: q = (5 - i) ** 2 / 25 * 4; t, b = t + q, b - q      # rounded outer end
        t += (tip - t) * max(0, (u - .8) / .2); b += (tip - b) * max(0, (u - .7) / .3)
        on[int(round(t)):int(round(b)) + 1, out + step * i] = True
    return on


def top_light(m, side, turn):
    """The slim brake light in the middle of the boot"""
    mids = [(min(m['top'][q[0]:q[1]]) + max(m['bot'][q[0]:q[1]])) / 2 for q in (m['left'], m['right'])]
    l, e = m['left'][0], m['right'][1]; x0 = (l + e) / 2 - side * 15 * turn; half = 25 * (1 - .28 * turn); on = np.zeros((H, W), bool)
    for x in range(int(x0 - half), int(x0 + half) + 1):
        y = (mids[0] + mids[1]) / 2 - 12 + 1.3 * turn + (mids[1] - mids[0]) / (e - l) * (x - x0) * .6; on[int(round(y - 1.5)):int(round(y + 1.5)) + 1, x] = True
    return on


def above_body(s, alpha):
    """Everything in the cabin: what's over the first deep stretch of red paint, under the windscreen's rail"""
    r, g, b = s[..., 0], s[..., 1], s[..., 2]; car = alpha > .5; on = np.zeros((H, W), bool)
    red = car & (r > 80) & (r > g + 22) & (r > b + 12)
    y0 = np.where(car.sum(1) > 20)[0][0]; rail = np.where(car[y0 + 4])[0]
    xs = np.arange(rail[0] - 8, rail[-1] + 9); start = np.full(len(xs), np.nan)
    for i, x in enumerate(xs):
        for y in range(y0 + 26, H - 12):
            if red[y:y + 6, x].sum() >= 5: start[i] = y; break
    # (A few columns are thrown by the slot in the boot: their neighbours know better)
    for i, x in enumerate(xs):
        around = int(np.nanmedian(start[max(0, i - 25):i + 26]))
        own = next((y for y in range(around - 4, around + 3) if red[y:y + 2, x].all() and red[y:y + 7, x].sum() >= 5), around); on[:own, x] = True
    return on


def clean(s, alpha, cabin):
    """Takes out the last of the green screen: olive along the car's edges, mauve in the glass"""
    s = s.copy(); near = np.zeros((H, W), bool); clear = np.pad(alpha < .5, 3, constant_values=True)
    for dy in range(7):
        for dx in range(7): near |= clear[dy:dy + H, dx:dx + W]
    r, g, b = s[..., 0], s[..., 1], s[..., 2]
    olive = near & ~cabin & (r < 170) & (g > b * 1.05); g[olive] = b[olive]
    mauve = alpha < .97; g[mauve] = np.maximum(g, np.minimum(r, b))[mauve]
    glass = cabin & (alpha < .8); grey = s.mean(-1)
    for c, k in enumerate((.85, 1, 1.15)): s[..., c][glass] = np.minimum(grey * k, 255)[glass]
    return s


def mirror(s, alpha, slope):
    """The other way round, but with the plate still reading BEAT. slope: how the plate tilts in `s`"""
    s, alpha = s[:, ::-1].copy(), alpha[:, ::-1].copy(); h, w = alpha.shape
    white = (s.min(-1) > 165) & (alpha > .9); white[:int(h * .58)] = white[int(h * .84):] = False
    white[:, :int(w * .22)] = white[:, int(w * .78):] = False
    ys, xs = np.where(white)
    # (The biggest clump across is the lettering)
    a, b = max(runs(np.bincount(xs, minlength=w) > 0, 14, 8), key=lambda q: white[:, q[0]:q[1]].sum())
    ys = np.where(white[:, a:b].any(1))[0]; y0, y1, x0, x1 = ys.min() - 3, ys.max() + 4, a - 3, b + 3
    text = s[y0:y1, x0:x1][:, ::-1].copy(); mid = (x1 - x0 - 1) / 2; rows = np.arange(y1 - y0)
    for x in range(x1 - x0):
        # Its slant went with it: lean each column back to match the mirrored plate
        at = rows + 2 * slope * (x - mid)
        for c in range(3): s[y0:y1, x0 + x, c] = np.interp(at, rows, text[:, x, c])
    return s, alpha


def main():
    a = np.array(Image.open(f'{HERE}/sheet.jpeg').convert('RGB')).astype(np.float32)
    boxes = find_cars(a); assert len(boxes) == 21, len(boxes)
    def art(box):
        s, alpha = cut_out(a, box, 1); h, w = alpha.shape
        w, h = round(w * SCALE), round(h * SCALE)
        return resize(s, alpha, w * 2, h * 2)
    small = lambda big: resize(*big, big[1].shape[1] // 2, big[1].shape[0] // 2)
    lefts = [art(b) for b in boxes[:LEFTS]]; straight = art(boxes[LEFTS])
    def slope(big, k):
        m = measure(*small(big), -1, 1 - k / LEFTS); q = [(min(m['top'][p[0]:p[1]]) + max(m['bot'][p[0]:p[1]])) / 2 for p in (m['left'], m['right'])]
        return (q[1] - q[0]) / (m['right'][1] - m['left'][0])
    rights = [mirror(*big, slope(big, k)) for k, big in enumerate(lefts)][::-1]
    cars = [*lefts, straight, *rights]; n = len(cars); mid = LEFTS
    side = [int(np.sign(k - mid)) for k in range(n)]; turned = [abs(k - mid) / mid for k in range(n)]
    def measured(k):
        s, alpha = small(cars[k]); m = measure(s, alpha, side[k], turned[k]); ground = (m['feet'][0][1] + m['feet'][1][1]) / 2
        return shape(m, s, alpha, ground, m['roof']), m['c0'], ground
    own = [measured(k) for k in range(n)]; shapes = [o[0] for o in own]
    turns = np.array([(q['right'] - q['left']) / q['span'] for q in shapes]); turns[mid] = 0
    yaws = np.arctan(turns / np.where(turns < 0, -turns[0], turns[-1]) * np.tan(FULL))
    for k in range(mid + 1): print('%5.1f°' % np.degrees(yaws[k]), {a: round(float(b), 1) for a, b in shapes[k].items()})
    assert (np.diff(yaws) > 0).all(), np.degrees(yaws)
    turn = Turn(yaws, shapes); sheet = Image.new('RGBA', (W * COLS, H * -(-n // COLS))); frames, sprites = [], []
    for k in range(n):
        q, x0, ground = own[k]
        s, alpha = sharpen(*redraw(*cars[k], q, x0, ground, turn.at(yaws[k]), W, H, GROUND)); m = measure(s, alpha, side[k], turned[k], turn.at(yaws[k]))
        housings = [housing(m, end, side[k], turned[k]) for end in (-1, 1)]; cabin = above_body(s, alpha)
        s = clean(s, alpha, cabin); keep = housings[0] | housings[1] | cabin | top_light(m, side[k], turned[k])   # not for repainting
        v = np.round(alpha * 255).astype(int); v[v == LAMP_ALPHA] = 255; v[keep & (v > 250)] = LAMP_ALPHA
        sprites.append(Image.fromarray(np.dstack([np.round(s), v]).astype(np.uint8)))
        sheet.paste(sprites[-1], (k % COLS * W, k // COLS * H))
        P = lambda p: '{ x: %.1f, y: %.1f }' % tuple(p)
        def box(on):
            ys, xs = np.where(on); return '{ x: %d, y: %d, w: %d, h: %d }' % (xs.min(), ys.min(), np.ptp(xs) + 1, np.ptp(ys) + 1)
        frames.append('  { leftTire: %s, rightTire: %s,%s leftLight: %s, rightLight: %s, exhausts: [%s, %s], yaw: %.4f },' % (
            P(m['feet'][0]), P(m['feet'][1]), ' frontTire: %s,' % P(m['front']) if m['front'] else '', box(housings[0]), box(housings[1]), P(m['ex'][0]), P(m['ex'][1]), yaws[k]))
    sheet.save(OUT + 'roadsterSheet.webp', lossless=True, quality=90, method=5)
    crashes = dict(ROADSTER_ROLL=crash.roll(sprites), ROADSTER_FLIP=crash.flip(f'{HERE}/flip.jpeg', sprites[mid]))
    open(OUT + 'roadsterData.ts', 'w').write('\n'.join([
        '// Written by tools/roadster/build.py: do not edit by hand', "import type { CarAnchors } from './carSprite';", '',
        'export const ROADSTER_ANCHORS: CarAnchors[] = [', *frames, '];', '',
        '/** The smooth turn the frames are fitted to (see tools/hero-car/shape.py): each part as a + b * turn + c * turn^2 */',
        'export const ROADSTER_TURN = {', *(f'  {k}: [{a:.3f}, {b:.3f}, {c:.3f}],' for k, (a, b, c) in turn.paths.items()), '} as const;', '',
        *(line for name, c in crashes.items() for line in (f'export const {name} = {{', *(f'  {k}: {v},' for k, v in c.items()), '} as const;', ''))]))


main()
