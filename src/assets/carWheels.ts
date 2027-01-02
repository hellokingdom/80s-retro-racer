import type { CarAnchors } from './carSprite';

/**
 * A rim as painted in one frame: its centre, then where a point one rim radius towards the
 * front of the car (ux, uy) and one radius down (vx, vy) come out from there. Both sides of
 * the car therefore roll forwards with the same turn of the wheel.
 */
type Rim = readonly [x: number, y: number, ux: number, uy: number, vx: number, vy: number];

export interface CarWheels {
  /** [rear, front] for each frame; none where they're too edge-on to see */
  rims: readonly (readonly [Rim, Rim] | undefined)[];
  /** The rim seen square on: spokes, the same blurred by speed, and the glints left showing in the blur */
  disc: HTMLCanvasElement;
  blurred: HTMLCanvasElement;
  glint: HTMLCanvasElement;
  /** The rear tyres' tread for each frame: TREAD_STEPS strips, one under the other */
  treads: { strips: HTMLCanvasElement; top: number }[];
}

/** Measured by eye from heroCarSheet.webp: measure again if the sheet's cars move */
export const HERO_CAR_RIMS: CarWheels['rims'] = [
  [[106.5, 112, -8.97, -3.78, 0.73, 26.23], [40, 84, -6.47, -2.72, 0.66, 20.52]],
  [[102, 110.5, -7.99, -3.76, 0.35, 25.73], [42.5, 82.5, -6, -2.82, 0.18, 20.3]],
  [[96.5, 109, -7.19, -3.85, 0.44, 25.71], [44.3, 81, -5.19, -2.78, 0.3, 20.31]],
  [[91.2, 108.5, -6.38, -4.05, 0.51, 25.68], [45.5, 79.5, -4.59, -2.91, 0.37, 20.8]],
  [[85.2, 106.5, -5.4, -3.94, 0.19, 25.7], [46.8, 78.5, -3.55, -2.59, 0.58, 21.34]],
  [[74.5, 105, -3.58, -4.66, 0.35, 25.07], [52.2, 76, -2.58, -3.36, 0.3, 21.24]],
  [[72, 101.5, -2.41, -3.65, 0.67, 25.74], [54.2, 74.5, -2.27, -3.45, 0.35, 21.73]],
  [[69.5, 101.5, -1.61, -3.28, 0.8, 25.79], [56, 74, -2, -4.06, 0.13, 21.62]],
  undefined,
  undefined,
  undefined,
  undefined,
  undefined,
  [[269.8, 101.5, 1.72, -2.72, -1.03, 25.86], [286.5, 75, 1.99, -3.15, -0.22, 21.77]],
  [[267.9, 101.5, 2.89, -3.74, -0.79, 25.73], [288, 75.5, 2.5, -3.23, -0.14, 21.76]],
  [[261.5, 105.5, 4.29, -3.92, -0.35, 25.2], [293.2, 76.5, 2.78, -2.54, -0.37, 20.85]],
  [[252.5, 106.5, 5.66, -3.97, -0.64, 25.69], [296, 76, 3.66, -2.56, -0.57, 21.35]],
  [[244.5, 109, 6.78, -3.87, -0.52, 26.22], [298, 78.5, 4.99, -2.84, -0.33, 20.81]],
  [[240, 110, 7.54, -3.87, -0.92, 26.42], [299.5, 79.5, 5.59, -2.87, -0.25, 21.11]],
  [[237, 110.5, 7.95, -3.79, -0.89, 26.73], [301, 80, 5.8, -2.76, -0.24, 20.82]],
  [[232.5, 110.5, 8.6, -3.74, -1.32, 26.74], [301.5, 80.5, 6.2, -2.69, -0.2, 20.52]],
];

/** Rim radius in its square-on pictures (px) */
const R = 48;
const SPOKES = 5;
export const TREAD_STEPS = 6;
export const TREAD_HEIGHT = 16;
/** Rows of the sprite from one tread block to the next */
const TREAD_PITCH = 6;

function canvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('Could not create a wheel canvas');
  return [c, ctx];
}

function drawDisc(): HTMLCanvasElement {
  const [c, g] = canvas(R * 2, R * 2);
  g.translate(R, R);
  const ring = (r: number, fill: string): void => {
    g.fillStyle = fill;
    g.beginPath();
    g.arc(0, 0, r, 0, Math.PI * 2);
    g.fill();
  };
  ring(R, '#8d8f9c'); // lip
  ring(R - 4, '#3a3b47');
  ring(R - 7, '#0d0c14');
  ring(R * 0.5, '#1b1a25'); // brake disc
  // Forked spokes, lit along one edge
  for (let k = 0; k < SPOKES; k++) {
    g.save();
    g.rotate((k / SPOKES) * Math.PI * 2);
    for (const side of [-1, 1]) {
      const arm = (width: number, colour: string, shift: number): void => {
        g.strokeStyle = colour;
        g.lineWidth = width;
        g.beginPath();
        g.moveTo(shift, -6);
        g.lineTo(side * 3 + shift, -R * 0.45);
        g.lineTo(side * 11 + shift, -(R - 6));
        g.stroke();
      };
      arm(8, '#4b4c5a', 0);
      arm(3, '#a9abb8', -1.5);
    }
    g.restore();
  }
  ring(9, '#6d6f7e');
  ring(4, '#23222d');
  return c;
}

/** The disc averaged all the way round */
function blurDisc(disc: HTMLCanvasElement): HTMLCanvasElement {
  const [c, g] = canvas(R * 2, R * 2);
  const turns = 24;
  g.translate(R, R);
  for (let k = 0; k < turns; k++) {
    g.globalAlpha = 1 / (k + 1);
    g.drawImage(disc, -R, -R);
    g.rotate((Math.PI * 2) / SPOKES / turns);
  }
  return c;
}

/** Two soft streaks of light, opposite each other, that keep the blur looking alive */
function drawGlint(): HTMLCanvasElement {
  const [c, g] = canvas(R * 2, R * 2);
  g.translate(R, R);
  g.fillStyle = 'rgba(214, 218, 232, 0.1)';
  for (const turn of [0, Math.PI]) {
    for (let k = 1; k <= 9; k++) {
      const half = (k / 9) * 0.7;
      g.beginPath();
      g.arc(0, 0, R - 2, turn - half, turn + half);
      g.arc(0, 0, R * 0.28, turn + half, turn - half, true);
      g.fill();
    }
  }
  return c;
}

/** Strips of rolling tread for the bottom of both rear tyres, cut to the rubber painted in a frame */
function drawTread(frame: HTMLCanvasElement, anchors: CarAnchors, rim: Rim | undefined): CarWheels['treads'][number] {
  const { width: w, height: h } = frame;
  const src = frame.getContext('2d', { willReadFrequently: true })!.getImageData(0, 0, w, h).data;
  const solid = (x: number, y: number): boolean => src[(y * w + x) * 4 + 3] > 200;
  const bottom = (x: number): number => {
    let y = h - 1;
    while (y > 0 && !solid(x, y)) y--;
    return y;
  };
  const tyres = [anchors.leftTire, anchors.rightTire];
  const top = Math.round(Math.max(tyres[0].y, tyres[1].y)) + 2 - TREAD_HEIGHT;
  const [strips, g] = canvas(w, TREAD_HEIGHT * TREAD_STEPS);
  const out = g.createImageData(w, TREAD_HEIGHT * TREAD_STEPS);
  for (const tyre of tyres) {
    const ground = Math.round(tyre.y);
    // In a sharp turn the far one is all but hidden behind the bumper
    if (ground < Math.max(tyres[0].y, tyres[1].y) - 7) continue;
    // The tyre is what reaches the ground around its contact point
    let x0 = Math.round(tyre.x);
    let x1 = x0;
    while (x0 > tyre.x - 24 && bottom(x0 - 1) >= ground - 3) x0--;
    while (x1 < tyre.x + 24 && bottom(x1 + 1) >= ground - 3) x1++;
    for (let x = x0; x <= x1; x++) {
      const floor = bottom(x);
      for (let y = Math.max(top, floor - (rim ? 7 : 5)); y < floor; y++) {
        const i = (y * w + x) * 4;
        if (!solid(x, y) || Math.max(src[i], src[i + 1]) > 80) continue;
        if (rim) {
          // Not the sidewall, which reaches a third further out than the rim
          const [cx, cy, ux, uy, vx, vy] = rim;
          const det = ux * vy - vx * uy;
          const a = ((x + 0.5 - cx) * vy - (y + 0.5 - cy) * vx) / det;
          const b = ((y + 0.5 - cy) * ux - (x + 0.5 - cx) * uy) / det;
          if (a * a + b * b < 1.32 * 1.32) continue;
        }
        const across = (x - x0) / Math.max(1, x1 - x0);
        const groove = Math.abs(across - 0.34) < 0.035 || Math.abs(across - 0.66) < 0.035;
        // (The middle row of blocks is staggered)
        const stagger = Math.abs(across - 0.5) < 0.16 ? 0.5 : 0;
        for (let step = 0; step < TREAD_STEPS; step++) {
          // Blocks climb as the tyre rolls forwards: its back comes up off the road
          const at = (y / TREAD_PITCH + stagger + step / TREAD_STEPS) % 1;
          const shade = groove ? 0 : at < 0.5 ? 1 : 0.12;
          const fade = Math.min(1, (floor - y + 1) / 3);
          const o = ((step * TREAD_HEIGHT + y - top) * w + x) * 4;
          out.data[o] = 14 + 62 * shade * fade;
          out.data[o + 1] = 13 + 62 * shade * fade;
          out.data[o + 2] = 20 + 72 * shade * fade;
          out.data[o + 3] = 255;
        }
      }
    }
  }
  g.putImageData(out, 0, 0);
  return { strips, top };
}

/**
 * Makes the moving parts of a car's wheels, and repaints the rims and tread in its frames to
 * match them (the second of each pair a little further round)
 */
export function fitWheels(
  frames: readonly (readonly [HTMLCanvasElement, HTMLCanvasElement])[],
  anchors: CarAnchors[],
  rims: CarWheels['rims'],
): CarWheels {
  const disc = drawDisc();
  const treads = frames.map(([frame], i) => drawTread(frame, anchors[i], rims[i]?.[0]));
  frames.forEach((pair, i) =>
    pair.forEach((frame, half) => {
      const g = frame.getContext('2d', { willReadFrequently: true })!;
      const { strips, top } = treads[i];
      g.drawImage(strips, 0, (half * TREAD_STEPS * TREAD_HEIGHT) / 2, frame.width, TREAD_HEIGHT, 0, top, frame.width, TREAD_HEIGHT);
      for (const [x, y, ux, uy, vx, vy] of rims[i] ?? []) {
        g.save();
        g.transform(ux, uy, vx, vy, x, y);
        g.rotate((half * Math.PI) / SPOKES);
        g.drawImage(disc, -1, -1, 2, 2);
        g.restore();
      }
    }),
  );
  return { rims, disc, blurred: blurDisc(disc), glint: drawGlint(), treads };
}
