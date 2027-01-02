"""The convertible's two crashes (run by build.py).

The roll is the steering frames turned a full circle while the nose swings out and back.
The flip is flip.jpeg: 12 painted poses on green, four to a row.
Writes roadsterRollSheet.webp and roadsterFlipSheet.webp, and returns what the game needs.
"""
import numpy as np
from PIL import Image
from flip import PLANTED, clean, resize, round_off, taper
from roll import turn
from slice import GROUND, LAMP_ALPHA, OUT, W, solid

COLS = 4
# The roll: which steering frame (0 full left, 10 straight) every 15 degrees
ROLL = [10, 7, 4, 2, 3, 5, 7, 6, 5, 4, 3, 3, 4, 5, 6, 7, 8, 9, 9, 8, 7, 6, 7, 9]
ROLL_H, FLIP_H = 312, 320

# The flip: pose in the sheet and how far over it is. Words are poses made below: 0 is the
# steering art, and the others ease the jumps (the sheet's 8th pose has two bonnets, so it isn't used)
FLIP = [('straight', 0), (2, 20), (3, 48), (4, 78), (5, 94), ('belly', 118), ('nose', 140), (6, 163), (7, 190), ('over', 226), (9, 262), (10, 284), (11, 312), (12, 338)]
SHEET = (2576, 1363)
BADGES = [(963, 674, 13, 9), (1608, 645, 13, 9), (321, 931, 12, 7), (964, 929, 12, 6)]   # painted out: centre, half size
# Where people show, so their skin and clothes aren't repainted with the car
CABINS = {2: (830, 100, 1100, 142), 6: (830, 742, 1100, 808), 7: (1485, 718, 1735, 800), 9: (205, 1050, 440, 1235), 10: (850, 1040, 1080, 1200), 11: (1470, 1010, 1750, 1150), 12: (2120, 1022, 2400, 1110)}


def neutral(p):
    """Greys the see-through glass, which keys out mauve"""
    al = p[..., 3]; glass = (al > 0) & (al < 205); grey = p[..., :3].mean(-1)
    for c, k in enumerate((.85, 1, 1.15)): p[..., c][glass] = np.minimum(grey * k, al)[glass]
    return p


def tidy(p):
    """Clears scraps beside the car, left where a pose was cut across"""
    cols = (p[..., 3] > 128).sum(0) > 8; mid = cols.size // 2; a = b = mid
    while a > 0 and cols[a - 1]: a -= 1
    while b < cols.size and cols[b]: b += 1
    p = p.copy(); p[:, :a] = 0; p[:, b:] = 0; return p


def finish(p):
    """Layers (colour x solidity, solidity, not-for-repainting) to a sprite"""
    al = np.clip(p[..., 3], 0, 255); rgb = p[..., :3] / np.maximum(al[..., None] / 255, .02)
    al = np.round(np.where(al < 20, 0, np.where(al > 240, 255, al)))
    al = np.where((p[..., 4] > 110) & (al == 255), LAMP_ALPHA, np.where(al == LAMP_ALPHA, 255, al))
    return Image.fromarray(np.dstack([np.clip(np.round(rgb), 0, 255), al]).astype(np.uint8))


def layers(sprite):
    p = np.array(sprite).astype(np.float32); al = np.where(p[..., 3] == LAMP_ALPHA, 255, p[..., 3])
    return np.dstack([p[..., :3] * al[..., None] / 255, al, (p[..., 3] == LAMP_ALPHA) * 255.])


def roll(frames):
    straight = np.array(frames[10])[..., 3]; top = np.where((straight > 128).sum(1) > 3)[0][0]; mid = (top + GROUND + 1) / 2
    sheet = Image.new('RGBA', (W * COLS, ROLL_H * -(-len(ROLL) // COLS))); pivot = ROLL_H // 2
    for i, k in enumerate(ROLL):
        p = layers(frames[k]); big = np.dstack([np.array(Image.fromarray(p[..., c]).resize((p.shape[1] * 3, p.shape[0] * 3), Image.BICUBIC)) for c in range(5)])
        t = turn(big, i * 360 / len(ROLL), W * 3, (W * 1.5, mid * 3))
        t = np.clip(np.dstack([np.array(Image.fromarray(t[..., c]).resize((W, W), Image.BOX)) for c in range(5)]), 0, 255)[W // 2 - pivot:W // 2 + pivot]
        assert t[[0, -1], :, 3].max() < 60 and t[:, [0, -1], 3].max() < 60, i
        sheet.paste(finish(t), (i % COLS * W, i // COLS * ROLL_H))
    sheet.save(OUT + 'roadsterRollSheet.webp', method=4, quality=92)
    return dict(height=ROLL_H, pivotY=pivot, tirePlaneY=round(pivot + GROUND - mid), frameAnglesDeg=[i * 360 // len(ROLL) for i in range(len(ROLL))], frameHeights=[ROLL_H] * len(ROLL))


def flip(path, straight):
    a = np.array(Image.open(path).convert('RGB')).astype(np.float32); h, w = a.shape[:2]; z = w / SHEET[0]
    for cx, cy, rx, ry in BADGES:
        x0, x1, y0, y1 = (round(v * z) for v in (cx - rx, cx + rx, cy - ry, cy + ry))
        l, r = a[y0:y1, x0 - 4:x0].mean(1), a[y0:y1, x1:x1 + 4].mean(1); t = np.linspace(0, 1, x1 - x0)[None, :, None]
        a[y0:y1, x0:x1] = l[:, None] * (1 - t) + r[:, None] * t
    on = solid(a) > .5; pose = {}
    for n in range(1, 13):
        x0, y0 = (n - 1) % 4 * w // 4, (n - 1) // 4 * h // 3
        # (The last row's cars stand a little over the thirds)
        c = on[y0:y0 + h // 3, x0:x0 + w // 4]; ys, xs = (np.where(c.sum(i) > 4)[0] for i in (1, 0))
        x, y = x0 + xs[0] - 4, max(0, y0 + ys[0] - 4); c = a[y:y0 + ys[-1] + 5, x:x0 + xs[-1] + 5]
        r, g, b = c[..., 0], c[..., 1], c[..., 2]; keep = np.zeros(c.shape[:2], bool)
        if n in CABINS:
            q = [round(v * z) for v in CABINS[n]]; box = (slice(max(0, q[1] - y), max(0, q[3] - y)), slice(max(0, q[0] - x), q[2] - x))
            keep[box] = ~((r > g * 2.4) & (r > b * 2.2))[box]
        lamp = (r > 190) & (g > 95) & (g > b * 1.35) & (r > g * 1.1) & ~keep
        for v in np.where(lamp.sum(0) > 2)[0]:
            at = np.where(lamp[:, v])[0]
            if 8 < at[-1] - at[0] < 50: lamp[at[0]:at[-1] + 1, v] = True
        pose[n] = np.dstack([neutral(clean(c)), (keep | lamp) * 255.])
    up = layers(straight); ys, xs = (np.where((up[..., 3] > 128).sum(i) > 1)[0] for i in (1, 0)); up = up[ys[0]:ys[-1] + 1, xs[0]:xs[-1] + 1]
    k = up.shape[1] / (pose[1].shape[1] - 8); pose = {n: resize(p, p.shape[1] * k, p.shape[0] * k) for n, p in pose.items()}; pose['straight'] = up

    def stack(top, bottom, lap):
        o = np.zeros((top.shape[0] + bottom.shape[0] - lap, top.shape[1], 5)); o[:top.shape[0]] = top
        d = o[-bottom.shape[0]:]; d[:] = bottom + d * (1 - bottom[..., 3:4] / 255); return o
    five, six, seven, nine = pose[5], pose[6], pose[7], pose[9]; wide = six.shape[1]
    # Past standing on its nose: the tail has gone out of sight and the nose comes nearer
    under = taper(five[round(len(five) * .34):], 1, 1.24)
    belly = lambda tall, a, b: resize(taper(under, a, b), wide, tall)
    face = six[round(len(six) * .09):round(len(six) * .52)]
    pose['belly'] = round_off(tidy(stack(belly(190, .88, .98), resize(face, wide, 28), 16)))
    pose['nose'] = round_off(tidy(stack(belly(112, .84, .98), resize(face, wide, 58), 14)))
    # Coming down the far side: the grille is nearly out of sight, over the car seen from above
    face = seven[round(len(seven) * .07):round(len(seven) * .5)]; wide = seven.shape[1]
    # (Widest at the nose, which is nearest, and cut where the bonnet reaches its full width)
    wider = lambda p, w: np.pad(p, ((0, 0), ((w - p.shape[1]) // 2, w - p.shape[1] - (w - p.shape[1]) // 2), (0, 0)))
    above = taper(wider(resize(nine, nine.shape[1] * 1.06, 196), 236), 1.2, .98)[16:]
    face = round_off(tidy(resize(face, 180, 46)), 8, 6)
    pose['over'] = stack(wider(face, 236), above, 12)

    sheet, tall, pivot = Image.new('RGBA', (W * COLS, FLIP_H * -(-len(FLIP) // COLS))), [], FLIP_H // 2
    for i, (what, angle) in enumerate(FLIP):
        im = finish(pose[what]); assert im.height <= FLIP_H and im.width <= W, (what, im.size); tall.append(im.height)
        near = PLANTED.get(min(PLANTED, key=lambda d: abs(d - angle))) if min(abs(d - angle) for d in PLANTED) < 6 else 0
        sheet.paste(im, (i % COLS * W + (W - im.width) // 2, i // COLS * FLIP_H + pivot - im.height // 2 - round((im.height - tall[0]) / 2 * near)))
    sheet.save(OUT + 'roadsterFlipSheet.webp', method=4, quality=92)
    return dict(height=FLIP_H, pivotY=pivot, tirePlaneY=pivot + tall[0] // 2, frameAnglesDeg=[d for _, d in FLIP], frameHeights=tall)
