import type { PadButton, PadKind } from '../types';
import { bake } from './bake';
import type { GpuContext } from '../engine/pixiContext';

type Canvas = Pick<GpuContext, 'drawImage'>;

/** Whose buttons a controller has, from the name the browser gives it (Xbox letters if it doesn't say) */
export function padKind(id: string): PadKind {
  const name = id.toLowerCase();
  if (/xbox|xinput/.test(name)) return 'xbox';
  // (Some browsers give the maker's number: 054c is Sony, 057e Nintendo)
  if (/(^|vendor: )0?54c\b|playstation|dualshock|dualsense|^wireless controller/.test(name)) return 'playstation';
  if (/(^|vendor: )0?57e\b|nintendo|joy-con|^pro controller/.test(name)) return 'nintendo';
  return 'xbox';
}

/** What's written on the triggers used for gas and drift */
export const PAD_TRIGGERS: Record<PadKind, { gas: string; drift: string }> = {
  xbox: { gas: 'RT', drift: 'RB' },
  playstation: { gas: 'R2', drift: 'R1' },
  nintendo: { gas: 'ZR', drift: 'R' },
};

/** Each face button's letter (or shape) and colour, by where it is */
const FACES: Record<PadKind, Record<PadButton, readonly [string, string]>> = {
  xbox: { bottom: ['A', '#7bea5a'], right: ['B', '#ff6a5c'], left: ['X', '#5cb8ff'], top: ['Y', '#ffd23e'] },
  playstation: { bottom: ['cross', '#8fb8ff'], right: ['circle', '#ff7a80'], left: ['square', '#ff9be0'], top: ['triangle', '#5fe6c0'] },
  nintendo: { bottom: ['B', '#f3eaff'], right: ['A', '#f3eaff'], left: ['Y', '#f3eaff'], top: ['X', '#f3eaff'] },
};

/** A controller's face button, `size` across with its middle at x, y */
export function drawPadButton(ctx: Canvas, x: number, y: number, size: number, kind: PadKind, button: PadButton): void {
  const [face, colour] = FACES[kind][button];
  const picture = bake(`pad${kind}${button}${size}`, size, size, (g) => {
    g.scale(size / 20, size / 20);
    g.beginPath();
    g.arc(10, 10, 9, 0, Math.PI * 2);
    g.fillStyle = '#17112f';
    g.fill();
    g.strokeStyle = colour;
    g.lineWidth = 1.5;
    g.stroke();
    g.lineWidth = 2;
    g.lineJoin = 'round';
    g.beginPath();
    if (face === 'cross') {
      g.moveTo(6.4, 6.4);
      g.lineTo(13.6, 13.6);
      g.moveTo(13.6, 6.4);
      g.lineTo(6.4, 13.6);
    } else if (face === 'circle') g.arc(10, 10, 4.1, 0, Math.PI * 2);
    else if (face === 'square') g.rect(6.4, 6.4, 7.2, 7.2);
    else if (face === 'triangle') {
      g.moveTo(10, 5.2);
      g.lineTo(14.5, 12.9);
      g.lineTo(5.5, 12.9);
      g.closePath();
    } else {
      g.fillStyle = colour;
      g.font = "900 12px 'Arial Black', Arial, system-ui, sans-serif";
      g.textAlign = 'center';
      g.textBaseline = 'alphabetic';
      g.fillText(face, 10, 14.3);
      return;
    }
    g.stroke();
  });
  ctx.drawImage(picture, x - size / 2, y - size / 2, size, size);
}

/** The d-pad with the two directions that do something lit up, its middle at x, y */
export function drawPadCross(ctx: Canvas, x: number, y: number, size: number, way: 'across' | 'upDown'): void {
  const picture = bake(`padCross${way}${size}`, size, size, (g) => {
    g.scale(size / 20, size / 20);
    g.translate(10, 10);
    for (const lit of [false, true]) {
      g.save();
      if ((way === 'upDown') === lit) g.rotate(Math.PI / 2);
      g.fillStyle = '#17112f';
      g.strokeStyle = lit ? '#ffd23e' : '#6f6a9c';
      g.lineWidth = 1.4;
      g.beginPath();
      g.roundRect(-9, -3.4, 18, 6.8, 1.6);
      g.fill();
      g.stroke();
      if (lit) {
        g.fillStyle = '#ffd23e';
        for (const side of [-1, 1]) {
          g.beginPath();
          g.moveTo(side * 7.6, 0);
          g.lineTo(side * 4.2, -2.3);
          g.lineTo(side * 4.2, 2.3);
          g.fill();
        }
      }
      g.restore();
    }
  });
  ctx.drawImage(picture, x - size / 2, y - size / 2, size, size);
}
