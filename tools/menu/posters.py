"""Makes course select's pictures (src/assets/menu/posters.webp) from a sheet of them, three across and three down
in the courses' order, with dark gaps between: python3 tools/menu/posters.py <sheet.jpeg>"""
import os, sys
import numpy as np
from PIL import Image

OUT = os.path.join(os.path.dirname(__file__), '../../src/assets/menu/posters.webp')
W, H = 320, 180
# Where they are on the sheet (shares of its size), and how much to trim off their edges (pixels)
COLS = [(0.0066, 0.3268), (0.3366, 0.6565), (0.6667, 0.9862)]
ROWS = [(0.0102, 0.2764), (0.2883, 0.5540), (0.5657, 0.8316)]
TRIM = 12

im = Image.open(sys.argv[1]).convert('RGB')
sheet = Image.new('RGB', (W * 3, H * 3))
for r, (top, bottom) in enumerate(ROWS):
    for c, (left, right) in enumerate(COLS):
        x0, x1 = left * im.width + TRIM, right * im.width - TRIM
        y0, y1 = top * im.height + TRIM, bottom * im.height - TRIM
        # (Exactly 16 by 9, from the middle)
        h = min(y1 - y0, (x1 - x0) * 9 / 16)
        w = h * 16 / 9
        x, y = (x0 + x1 - w) / 2, (y0 + y1 - h) / 2
        sheet.paste(im.resize((W, H), Image.LANCZOS, box=(x, y, x + w, y + h)), (c * W, r * H))
sheet.save(OUT, quality=86, method=6)
print(OUT, sheet.size, os.path.getsize(OUT) // 1024, 'KB')
