"""Cuts the painted end-over-end crash into game sprites (run by build.py).

flip.jpeg is 12 poses on green, four to a row. Writes heroCarFlipSheet.webp and returns the
numbers the game needs to play it back.
"""
import os
import numpy as np
from PIL import Image
from slice import LAMP_ALPHA, OUT, W, solid

H, COLS, PIVOT = 320, 4, 160
CAR_WIDTH = 226   # the upright car, as wide as in heroCarSheet

# Pose in the sheet (1-12) and how far over the car is, in degrees. 'belly' and 'nose' are
# in-betweens made from poses 5 and 6, to ease the one big jump in the sheet.
PLAN = [(1, 0), (2, 22), (3, 50), (4, 78), (5, 96), ('belly', 118), ('nose', 140), (6, 162), (7, 195), (8, 228), (9, 260), (10, 286), (11, 315), (12, 340)]
# Near upright the tyres stay on the road; further over, the car turns about its middle
PLANTED = {0: 1, 22: 1, 50: .5, 315: .5, 340: 1}
# Badge-like marks on the grille to paint out: centre and half size
BADGES = [(322, 216, 17, 10), (964, 192, 17, 11), (1608, 146, 16, 9), (2252, 94, 15, 8), (321, 524, 12, 8), (964, 1311, 14, 6), (1609, 1263, 18, 8), (2254, 1196, 19, 9)]
SHEET = (2576, 1363)


def paint_out(a):
    k = a.shape[1] / SHEET[0]
    for cx, cy, rx, ry in BADGES:
        x0, x1, y0, y1 = (round(v * k) for v in (cx - rx, cx + rx, cy - ry, cy + ry))
        # Carry each row straight across from one side to the other
        l, r = a[y0:y1, x0 - 3:x0].mean(1), a[y0:y1, x1:x1 + 3].mean(1)
        t = np.linspace(0, 1, x1 - x0)[None, :, None]
        a[y0:y1, x0:x1] = l[:, None] * (1 - t) + r[:, None] * t


def clean(c):
    """Takes the green out: colours times solidity, and solidity"""
    k = solid(c)[..., None]
    rgb = (c - (1 - k) * np.array([0, 255, 0])) / np.maximum(k, .05)
    rgb[..., 1] = np.where(rgb[..., 1] > rgb[..., 0], np.minimum(rgb[..., 1], np.maximum(rgb[..., 0], rgb[..., 2])), rgb[..., 1])
    return np.dstack([np.clip(rgb, 0, 255) * k, k * 255])


def resize(p, w, h):
    return np.dstack([np.array(Image.fromarray(p[..., i].astype(np.float32)).resize((max(1, round(w)), max(1, round(h))), Image.BOX)) for i in range(p.shape[2])])


def taper(p, top, bottom):
    """Squeezes each row about the middle: `top` and `bottom` are widths, 1 = as it is"""
    out, (h, w) = np.zeros_like(p), p.shape[:2]
    for y in range(h):
        f = top + (bottom - top) * y / max(1, h - 1)
        x = np.clip((np.arange(w) - w / 2) / f + w / 2, -1, w)
        for i in range(p.shape[2]): out[y, :, i] = np.interp(x, np.arange(w), p[y, :, i], left=0, right=0)
    return out


def round_off(p, top=12, bottom=20):
    """Curves a made-up pose's cut edges, and inks them like the rest"""
    h, w = p.shape[:2]; ink = np.array([22, 18, 28, 255])
    for x in range(w):
        on = np.where(p[:, x, 3] > 128)[0]
        if not len(on): continue
        u = abs(x - w / 2) / (w / 2)
        t, b = max(on[0], round(top * u ** 4)), min(on[-1], h - 1 - round(bottom * u ** 2.4))
        p[:t, x] = 0; p[b + 1:, x] = 0
        if b - t < 12: p[:, x] = 0; continue
        p[t:t + 2, x, :4] = ink; p[b - 1:b + 1, x, :4] = ink
    return p


def main(path):
    a = np.array(Image.open(path).convert('RGB')).astype(np.float32)
    paint_out(a)
    on = solid(a) > .5; h, w = on.shape; pose = {}
    for n in range(12):
        x0, y0 = n % 4 * w // 4, n // 4 * h // 3
        c = on[y0:y0 + h // 3, x0:x0 + w // 4]
        ys, xs = (np.where(c.sum(n) > 4)[0] for n in (1, 0))
        pose[n + 1] = clean(a[max(0, y0 + ys[0] - 4):y0 + ys[-1] + 5, x0 + xs[0] - 4:x0 + xs[-1] + 5])
    k = CAR_WIDTH / (pose[1].shape[1] - 8)
    pose = {n: resize(p, p.shape[1] * k, p.shape[0] * k) for n, p in pose.items()}
    # Past standing on its nose: the tail has gone out of sight and the nose comes nearer
    five = pose[5]; under = five[round(five.shape[0] * .34):]
    six = pose[6]; fw = six.shape[1]
    def belly(tall, top, bottom):
        b = taper(under, 1, 1.24); b = taper(b, top, bottom); return resize(b, fw, tall)
    face = six[round(six.shape[0] * .07):round(six.shape[0] * .5)]
    def stack(up, down, lap):
        o = np.zeros((up.shape[0] + down.shape[0] - lap, fw, 4)); o[:up.shape[0]] = up
        d = o[-down.shape[0]:]; d[:] = down + d * (1 - down[..., 3:] / 255); return o
    made = {'belly': stack(belly(205, .88, .98), resize(face, fw, 26), 16), 'nose': stack(belly(125, .84, .98), resize(face, fw, 56), 14)}

    made = {n: round_off(p) for n, p in made.items()}

    sheet, tall = Image.new('RGBA', (W * COLS, H * -(-len(PLAN) // COLS))), []
    for i, (what, angle) in enumerate(PLAN):
        p = made[what] if what in made else pose[what]
        al = p[..., 3]; rgb = p[..., :3] / np.maximum(al[..., None] / 255, .02)
        r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
        al = np.where(al < 20, 0, np.where(al > 240, 255, al))
        lamp = (r > 140) & (g > b * 1.35) & (r > g * 1.15) & (al == 255)
        # ...and the dark red glass the light bar runs round
        cols = np.where(lamp.sum(0) > 1)[0]
        for x in cols:
            ys = np.where(lamp[:, x])[0]
            if 6 < ys[-1] - ys[0] < 24: lamp[ys[0]:ys[-1] + 1, x] = al[ys[0]:ys[-1] + 1, x] == 255
        al = np.where(lamp, LAMP_ALPHA, np.where(al == LAMP_ALPHA, 255, al))
        im = Image.fromarray(np.dstack([np.clip(rgb, 0, 255), al]).astype(np.uint8))
        assert im.height <= H and im.width <= W, (what, im.size)
        tall.append(im.height)
        sheet.paste(im, (i % COLS * W + (W - im.width) // 2, i // COLS * H + PIVOT - im.height // 2 - round((im.height - tall[0]) / 2 * PLANTED.get(angle, 0))))
    sheet.save(OUT + 'heroCarFlipSheet.webp', method=4, quality=92)
    return dict(height=H, pivotY=PIVOT, tirePlaneY=PIVOT + tall[0] // 2 - 2, frameAnglesDeg=[d for _, d in PLAN], frameHeights=tall)
