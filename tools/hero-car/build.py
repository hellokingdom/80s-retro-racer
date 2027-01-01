"""Makes every sprite of the player's car.

    python3 tools/hero-car/build.py     (needs Google Chrome, numpy and Pillow)

The steering angles are cut from the painted sheet, sheet.jpeg (slice.py). The end-over-end crash needs
the nose, roof and underside, which the sheet doesn't show: those come from the 3D model in
car.glsl, styled to match. Writes the sprite sheets and heroCarData.ts into src/assets.
"""
import json, math, os, subprocess, tempfile
from concurrent.futures import ProcessPoolExecutor
from PIL import Image
from ink import ink
from slice import main as cut_sheet

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '../../src/assets/')
SS = 4
W = 340
ZOOM, DIST = 1.56, 6.0
CRASH_N, COLS = 16, 4
FLIP_H = 300
RED = dict(pS=[.48, .05, .10], pM=[.80, .17, .21], pH=[.97, .68, .68])


def project(v, p, w=W):
    """Model point -> sprite pixel (the same camera as main() in car.glsl)"""
    x, y, z = p[0], p[1], p[2] + .55
    c, s = math.cos(v['yaw']), math.sin(v['yaw'])
    x, z = c * x - s * z, s * x + c * z
    e, d = v['elev'], v['dist']
    y, z = y - .5 - d * math.sin(e), z + d * math.cos(e)
    u, f = y * math.cos(e) + z * math.sin(e), -y * math.sin(e) + z * math.cos(e)
    k = v['zoom'] / f
    return (w / 2 + (x * k + v['shift'][0]) * w, v['h'] / SS / 2 - (u * k + v['shift'][1]) * w)


def view(name, h, **u):
    return dict(name=name, w=W * SS, h=h * SS, **{**dict(zoom=ZOOM, dist=DIST, yaw=0, roll=0, pitch=0, wheelSpin=.3, shift=[0, 0]), **u}, **RED)


def main(sheet):
    turn = [2 * math.pi * i / CRASH_N for i in range(CRASH_N)]
    # Standing on its nose the car is far taller than it is wide: draw it from further off as it tips
    views = [view(f'flip{i}', FLIP_H, elev=.13, pitch=a, zoom=ZOOM * (1 - .36 * abs(math.sin(a)))) for i, a in enumerate(turn)]
    with tempfile.TemporaryDirectory() as tmp:
        json.dump(views, open(f'{tmp}/views.json', 'w'))
        subprocess.run(['node', f'{HERE}/render.mjs', f'{tmp}/views.json', tmp], check=True)
        with ProcessPoolExecutor(4) as pool: frames = list(pool.map(ink, [f"{tmp}/{v['name']}" for v in views]))
    flip, tall = Image.new('RGBA', (W * COLS, FLIP_H * (CRASH_N // COLS))), []
    for i, im in enumerate(frames):
        box = im.getchannel('A').point(lambda a: 255 * (a > 20)).getbbox()
        tall.append(box[3] - box[1]); flip.paste(im, (i % COLS * W, i // COLS * FLIP_H))
    flip.save(f'{OUT}heroCarFlipSheet.webp', method=4, quality=90)
    ts = ['// Written by tools/hero-car/build.py: do not edit by hand', "import type { CarAnchors } from './carSprite';", '',
          'export const HERO_CAR_ANCHORS: CarAnchors[] = [', *cut_sheet(sheet), '];', '',
          'export const HERO_FLIP = {', f'  height: {FLIP_H},', '  pivotY: %.1f,' % project(views[0], (0, .55, 0))[1],
          '  tirePlaneY: %.1f,' % project(views[0], (0, 0, -1.42))[1], f"  frameHeights: [{', '.join(map(str, tall))}],", '} as const;', '']
    open(OUT + 'heroCarData.ts', 'w').write('\n'.join(ts))


if __name__ == '__main__':
    main(f'{HERE}/sheet.jpeg')
