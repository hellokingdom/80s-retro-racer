"""Makes the characters' sheets (src/assets/menu/driver*.webp) from their pose sheets, three across and two down on a
see-through background: python3 tools/menu/drivers.py <dan.png> <ella.png>"""
import os, sys
import numpy as np
from PIL import Image

OUT = os.path.join(os.path.dirname(__file__), '../../src/assets/menu')
# Which poses are used, in the order src/menu/drivers.ts has them: arms folded / thumbs up, pointing, with a helmet, cheering
POSES = [(0, 0), (1, 0), (2, 0), (0, 1)]
CELL = (540, 660)
TALL = 640  # how tall the first pose comes out


def runs(filled, least=60):
    """Where there's something, along one direction"""
    edges = np.flatnonzero(np.diff(np.concatenate([[0], filled.astype(np.int8), [0]])))
    return [(a, b) for a, b in zip(edges[::2], edges[1::2]) if b - a > least]


for path, name in zip(sys.argv[1:3], ('driverDan', 'driverElla')):
    im = Image.open(path).convert('RGBA')
    a = np.asarray(im).astype(np.float32)
    solid = a[..., 3] > 40
    # (The rows nearly touch, so each column finds its own)
    cols = [(round(im.width * k / 3), round(im.width * (k + 1) / 3)) for k in range(3)]
    sheet = Image.new('RGBA', (CELL[0] * 2, CELL[1] * 2))
    scale = None
    for i, (c, r) in enumerate(POSES):
        x0, x1 = cols[c]
        top, bottom = runs(solid[:, x0:x1].sum(1) > 2)[r]
        across = np.flatnonzero(solid[top:bottom, x0:x1].any(0))
        left, right = x0 + across[0], x0 + across[-1] + 1
        pose = a[top:bottom, left:right].copy()
        scale = scale or TALL / (bottom - top)
        # Line them up on the chest
        h = bottom - top
        chest = solid[top + int(h * 0.38):top + int(h * 0.55), left:right]
        mid = (np.arange(right - left) * chest).sum() / chest.sum()
        pose[..., :3] *= pose[..., 3:] / 255
        small = Image.fromarray(pose.round().astype(np.uint8), 'RGBA').resize((round((right - left) * scale), round(h * scale)), Image.LANCZOS)
        p = np.asarray(small).astype(np.float32)
        p[..., :3] = np.clip(p[..., :3] / np.maximum(p[..., 3:], 1) * 255, 0, 255)
        x = round(CELL[0] / 2 - mid * scale)
        y = CELL[1] - 8 - small.height
        assert x >= 0 and y >= 0 and x + small.width <= CELL[0], (name, i, x, y, small.size)
        sheet.paste(Image.fromarray(p.round().astype(np.uint8), 'RGBA'), (CELL[0] * (i % 2) + x, CELL[1] * (i // 2) + y))
        print(name, i, 'at', x, y, small.size)
    out = os.path.join(OUT, name + '.webp')
    sheet.save(out, quality=88, method=6)
    print(out, os.path.getsize(out) // 1024, 'KB')
