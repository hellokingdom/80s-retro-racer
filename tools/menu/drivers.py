"""Makes the characters' sheets (src/assets/menu/driver*.webp) from their pose sheets, three across and two down on a
see-through or green background, and a picture of them gutted, on their own:
python3 tools/menu/drivers.py Dan=<sheet.png>,<gutted.jpeg> Ella=<sheet.png>,<gutted.jpeg> George=<sheet.jpeg>,<gutted.jpeg>"""
import os, sys
import numpy as np
from PIL import Image, ImageFilter

OUT = os.path.join(os.path.dirname(__file__), '../../src/assets/menu')
# Which poses are used, in the order src/menu/drivers.ts has them: arms folded / thumbs up, pointing, with a helmet, cheering, hands
# in pockets. Gutted comes after them
POSES = [(0, 0), (1, 0), (2, 0), (0, 1), (2, 1)]
ACROSS = 3
CELL = (540, 660)
TALL = 640  # how tall the first pose comes out
GUTTED = 620  # and how tall they are with their shoulders down


def runs(filled, least=60):
    """Where there's something, along one direction"""
    edges = np.flatnonzero(np.diff(np.concatenate([[0], filled.astype(np.int8), [0]])))
    return [(a, b) for a, b in zip(edges[::2], edges[1::2]) if b - a > least]


def cut_out(im):
    """Takes away the green around them"""
    rgb = np.asarray(im.convert('RGB')).astype(np.float32)
    back = np.median(rgb[:20].reshape(-1, 3), 0)
    green = rgb[..., 1] - np.maximum(rgb[..., 0], rgb[..., 2])
    # How much greener than the other colours says how much of the background is showing (their shoes are only a bit green)
    alpha = 1 - np.clip((green / (back[1] - max(back[0], back[2])) - 0.15) / 0.7, 0, 1)
    colour = np.clip((rgb - back * (1 - alpha[..., None])) / np.maximum(alpha[..., None], 0.05), 0, 255)
    # No green left shining on their outlines
    edge = np.asarray(Image.fromarray(np.where(alpha < 0.5, 255, 0).astype(np.uint8)).filter(ImageFilter.MaxFilter(9))) > 0
    colour[..., 1] = np.where(edge, np.minimum(colour[..., 1], np.maximum(colour[..., 0], colour[..., 2])), colour[..., 1])
    return Image.fromarray(np.dstack([colour, alpha * 255]).round().astype(np.uint8), 'RGBA')


def load(path):
    im = Image.open(path)
    im = im.convert('RGBA') if im.mode in ('RGBA', 'LA', 'P') else cut_out(im)
    a = np.asarray(im).astype(np.float32)
    return a, a[..., 3] > 40


for arg in sys.argv[1:]:
    name, paths = arg.split('=', 1)
    name = 'driver' + name
    path, gutted = paths.split(',')
    a, solid = load(path)
    # (The rows nearly touch, so each column finds its own)
    wide = solid.shape[1]
    cols = [(round(wide * k / 3), round(wide * (k + 1) / 3)) for k in range(3)]
    found = []
    for c, r in POSES:
        found.append((a, solid, *cols[c], *runs(solid[:, slice(*cols[c])].sum(1) > 2)[r]))
    scale = TALL / (found[0][5] - found[0][4])
    b, clear = load(gutted)
    found.append((b, clear, 0, clear.shape[1], *max(runs(clear.sum(1) > 2), key=lambda run: run[1] - run[0])))
    sheet = Image.new('RGBA', (CELL[0] * ACROSS, CELL[1] * 2))
    for i, (a, solid, x0, x1, top, bottom) in enumerate(found):
        h = bottom - top
        if i == len(POSES):
            scale = GUTTED / h
        across = np.flatnonzero(solid[top:bottom, x0:x1].any(0))
        left, right = x0 + across[0], x0 + across[-1] + 1
        pose = a[top:bottom, left:right].copy()
        # Line them up on the chest
        chest = solid[top + int(h * 0.38):top + int(h * 0.55), left:right]
        mid = (np.arange(right - left) * chest).sum() / chest.sum()
        pose[..., :3] *= pose[..., 3:] / 255
        small = Image.fromarray(pose.round().astype(np.uint8), 'RGBA').resize((round((right - left) * scale), round(h * scale)), Image.LANCZOS)
        p = np.asarray(small).astype(np.float32)
        p[..., :3] = np.clip(p[..., :3] / np.maximum(p[..., 3:], 1) * 255, 0, 255)
        x = round(CELL[0] / 2 - mid * scale)
        y = CELL[1] - 8 - small.height
        assert x >= 0 and y >= 0 and x + small.width <= CELL[0], (name, i, x, y, small.size)
        sheet.paste(Image.fromarray(p.round().astype(np.uint8), 'RGBA'), (CELL[0] * (i % ACROSS) + x, CELL[1] * (i // ACROSS) + y))
        print(name, i, 'at', x, y, small.size)
    out = os.path.join(OUT, name + '.webp')
    sheet.save(out, quality=88, method=6)
    print(out, os.path.getsize(out) // 1024, 'KB')
