"""Cuts the painted sideways crash into game sprites (run by build.py).

roll.jpeg is 12 poses on green, four to a row, but not in rolling order and with big gaps.
Each is put at its true angle, and steering angles from sheet.jpeg, rolled to suit, fill the
gaps so the nose swings round smoothly. Writes heroCarRollSheet.webp.
"""
import math
import numpy as np
from PIL import Image
from flip import CAR_WIDTH, clean
from slice import LAMP_ALPHA, OUT, W, find_cars, solid

H, COLS, PIVOT = 300, 4, 150
SHEET = (2576, 1363)
# How far each pose in the sheet has rolled, in degrees clockwise (measured along its light bar)
TRUE = {1: 0, 2: 19, 3: 30, 4: 82, 5: 80, 6: 66, 7: 180, 8: 175, 9: 164, 10: 276, 11: 278, 12: 346}
# Badge-like marks on the grille, painted out
BADGES = {1: (411, 239), 2: (1040, 247), 3: (1660, 257), 4: (2250, 238), 5: (318, 690), 6: (974, 690), 7: (1611, 691), 8: (2188, 709), 9: (243, 1167), 10: (979, 1144), 11: (1620, 1146), 12: (2315, 1128)}
# The roll: a pose from the sheet, or 's' and a steering angle (0 = full left, 8 = straight).
# It starts and ends straight, to meet the car as it takes off and lands
PLAN = [('s8', 0), ('s5', 9), (2, 19), (3, 32), ('s4', 44), ('s6', 56), (6, 68), (5, 82), (4, 96), ('s6', 112), ('s4', 128), ('s2', 145), (9, 162), (8, 176),
        ('s3', 191), ('s5', 206), ('s7', 221), (7, 238), (10, 260), (11, 279), ('s6', 297), ('s5', 314), ('s6', 330), ('s7', 346)]


def image(p):
    """Colours times solidity, as four separate layers that can be turned without fringes"""
    return [Image.fromarray(p[..., i].astype(np.float32)) for i in range(p.shape[2])]


def turn(p, deg, size=None, centre=None):
    """Turned clockwise about `centre`, which ends up in the middle of a square `size` across"""
    h, w = p.shape[:2]; cx, cy = centre or (w / 2, h / 2); n = size or math.ceil(math.hypot(w, h)) + 4
    c, s = math.cos(math.radians(deg)), math.sin(math.radians(deg)); m = n / 2
    f = (c, s, cx - c * m - s * m, -s, c, cy + s * m - c * m)
    return np.dstack([np.array(i.transform((n, n), Image.AFFINE, f, Image.BICUBIC)) for i in image(p)])


def upright(p, deg, scale, badge=None):
    """The pose rolled back level, trimmed, with its lamps marked in a fifth layer"""
    h, w = p.shape[:2]; u = turn(p, -deg)
    if badge:
        a = math.radians(-deg); dx, dy = badge[0] - w / 2, badge[1] - h / 2; m = u.shape[0] / 2
        x, y = round(m + dx * math.cos(a) - dy * math.sin(a)), round(m + dx * math.sin(a) + dy * math.cos(a))
        rx, ry = round(9 / scale * .65), round(8 / scale * .65)
        u[y - ry:y + ry, x - rx:x + rx] = u[y - ry:y + ry, x + rx:x + 3 * rx]
    ys, xs = (np.where((u[..., 3] > 128).sum(n) > 3)[0] for n in (1, 0))
    u = np.clip(u[ys[0] - 2:ys[-1] + 3, xs[0] - 2:xs[-1] + 3], 0, 255)
    rgb = u[..., :3] / np.maximum(u[..., 3:] / 255, .02); r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    lamp = (r > 140) & (g > b * 1.35) & (r > g * 1.15) & (u[..., 3] > 240)
    lamp[:int(len(lamp) * .25)] = False; lamp[int(len(lamp) * .72):] = False
    for x in np.where(lamp.sum(0) > 1 / scale)[0]:
        on = np.where(lamp[:, x])[0]
        if 6 < (on[-1] - on[0]) * scale < 24: lamp[on[0]:on[-1] + 1, x] = True
    return np.dstack([u, lamp * 255.])


def main(path, steering):
    a = np.array(Image.open(path).convert('RGB')).astype(np.float32); h, w = a.shape[:2]; k = w / SHEET[0]
    on = solid(a) > .5; pose = {}
    def cut(n):
        x0, y0 = (n - 1) % 4 * w // 4, (n - 1) // 4 * h // 3
        c = on[y0:y0 + h // 3, x0:x0 + w // 4]; ys, xs = (np.where(c.sum(i) > 4)[0] for i in (1, 0))
        x, y = x0 + xs[0] - 4, y0 + ys[0] - 4
        return clean(a[y:y0 + ys[-1] + 5, x:x0 + xs[-1] + 5]), (BADGES[n][0] * k - x, BADGES[n][1] * k - y)
    seven, _ = cut(7); body = (seven[..., 3] > 128).any(0).sum(); scale = CAR_WIDTH / body
    for n in TRUE:
        p, badge = cut(n); pose[n] = (upright(p, TRUE[n], scale, badge), scale)
    b = np.array(Image.open(steering).convert('RGB')).astype(np.float32); boxes = find_cars(b)
    for what in {q for q, _ in PLAN if isinstance(q, str)}:
        x0, y0, x1, y1 = boxes[int(what[1:])]
        pose[what] = (upright(clean(b[max(0, y0 - 4):y1 + 4, x0 - 4:x1 + 4]), 0, .5), .5)

    sheet = Image.new('RGBA', (W * COLS, H * -(-len(PLAN) // COLS)))
    for i, (what, deg) in enumerate(PLAN):
        u, s = pose[what]
        t = turn(u, deg, round(W / s / 2) * 2)
        t = np.clip(np.dstack([np.array(l.resize((W, W), Image.BOX)) for l in image(t)]), 0, 255)[(W - H) // 2:(W + H) // 2]
        al = t[..., 3]; rgb = t[..., :3] / np.maximum(al[..., None] / 255, .02)
        al = np.where(al < 20, 0, np.where(al > 240, 255, al))
        al = np.where((t[..., 4] > 90) & (al == 255), LAMP_ALPHA, np.where(al == LAMP_ALPHA, 255, al))
        sheet.paste(Image.fromarray(np.dstack([np.clip(rgb, 0, 255), al]).astype(np.uint8)), (i % COLS * W, i // COLS * H))
    sheet.save(OUT + 'heroCarRollSheet.webp', method=4, quality=92)
    tall = round(pose[7][0].shape[0] * scale)
    return dict(height=H, pivotY=PIVOT, tirePlaneY=PIVOT + tall // 2, frameAnglesDeg=[d for _, d in PLAN], frameHeights=[H] * len(PLAN))
