"""Makes every sprite of the player's car from the painted sheets in this folder.

    python3 tools/hero-car/build.py     (needs numpy and Pillow)

Writes the sprite sheets and heroCarData.ts into src/assets.
"""
import os
import flip
import roll
import slice as steering

HERE = os.path.dirname(os.path.abspath(__file__))
anchors, turn = steering.main(f'{HERE}/sheet.jpeg', f'{HERE}/slight.jpeg')
crashes = dict(HERO_ROLL=roll.main(f'{HERE}/roll.jpeg', f'{HERE}/sheet.jpeg'), HERO_FLIP=flip.main(f'{HERE}/flip.jpeg'))
open(steering.OUT + 'heroCarData.ts', 'w').write('\n'.join([
    '// Written by tools/hero-car/build.py: do not edit by hand', "import type { CarAnchors } from './carSprite';", '',
    'export const HERO_CAR_ANCHORS: CarAnchors[] = [', *anchors, '];', '',
    '/** The smooth turn the frames are fitted to (see shape.py): each part as a + b * turn + c * turn^2 */',
    'export const HERO_CAR_TURN = {', *(f'  {k}: [{a:.3f}, {b:.3f}, {c:.3f}],' for k, (a, b, c) in turn.items()), '} as const;', '',
    *(line for name, c in crashes.items() for line in (f'export const {name} = {{', *(f'  {k}: {v},' for k, v in c.items()), '} as const;', ''))]))
