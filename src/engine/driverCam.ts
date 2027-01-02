import type { GameState } from '../types';
import { bake } from '../menu/bake';
import { CELL, POSE, type DriverId, type Pose, driverById, driverSheet, driverView, poseCorner } from '../menu/drivers';
import { menuArt } from '../menu/menuArt';
import { neonText } from '../menu/neonType';
import type { GpuContext } from './pixiContext';

/** The picture, in game units, and when it opens and shuts */
const W = 240;
const H = 135;
const OPEN = 0.22;
const SHUT = 2.9;
const DONE = SHUT + 0.3;
/** What they do, and when */
const ACTS: ReadonlyArray<readonly [number, Pose]> = [[0, POSE.ready], [0.8, POSE.point], [1.55, POSE.cheer]];
/** How much bigger than life on the sheet they are, and how much of them there is to see (sheet pixels) */
const SIZE = 0.43;
const BUST = 340;

/** The sunset behind them, a bit bigger than the picture so it can drift */
const scenery = (): HTMLCanvasElement | null => {
  const road = menuArt()?.road;
  return road
    ? bake('camBack', W * 1.25, H * 1.25, (g) => {
        g.imageSmoothingQuality = 'high';
        const w = road.width * 0.5;
        g.drawImage(road, (road.width - w) / 2, road.height * 0.27, w, (w * H) / W, 0, 0, W * 1.25, H * 1.25);
      })
    : null;
};

const bust = (id: DriverId, pose: Pose): HTMLCanvasElement | null => {
  const sheet = driverSheet(id);
  return sheet
    ? bake(`cam${id}${pose}`, CELL.w * SIZE, BUST * SIZE, (g) => {
        const from = poseCorner(pose);
        g.imageSmoothingQuality = 'high';
        g.drawImage(sheet, from.x, from.y, CELL.w, BUST, 0, 0, CELL.w * SIZE, BUST * SIZE);
      })
    : null;
};

/** Draws its pictures ahead of time, so setting off doesn't have to wait for them */
export function readyDriverCam(): void {
  scenery();
  for (const [, pose] of ACTS) bust(driverView.id, pose);
}

const smooth = (t: number): number => {
  const c = Math.min(1, Math.max(0, t));
  return c * c * (3 - 2 * c);
};

let started: number | null = null;

/** As you set off, your driver on a LIVE monitor in the corner (its right edge at `right`): ready, pointing the way, then cheering */
export function renderDriverCam(ctx: GpuContext, state: GameState, right: number): void {
  if (state.phase !== 'racing') {
    started = null;
    return;
  }
  // From the moment the car moves off after GO
  if (started === null) {
    if (state.speed < 400) return;
    started = state.time;
  }
  const age = state.time - started;
  if (age < 0 || age >= DONE) return;
  const back = scenery();
  const act = ACTS.filter(([from]) => age >= from).length - 1;
  const [since, pose] = ACTS[act];
  const who = bust(driverView.id, pose);
  if (!back || !who) return;

  // Slides in as an old set switches on: a line that opens out into a picture
  const open = age < OPEN ? smooth(age / OPEN) : 1 - smooth((age - SHUT) / (DONE - SHUT));
  if (open <= 0.01) return;
  const tall = 0.15 + 0.85 * open;
  const x = right - 20 - W + Math.round((1 - open) * 28);
  const y = 88 + (H * (1 - tall)) / 2;
  const h = H * tall;
  const kick = state.beatPulse;

  ctx.globalAlpha = open;
  ctx.fillStyle = 'rgba(8, 5, 18, 0.9)';
  ctx.fillRect(x - 5, y - 5, W + 10, h + 10);

  /** Draws `image` at dx, dy in the picture, leaving out whatever's outside it */
  const inside = (image: HTMLCanvasElement, dx: number, dy: number, dw: number, dh: number): void => {
    const x0 = Math.max(0, dx);
    const y0 = Math.max(0, dy);
    const x1 = Math.min(W, dx + dw);
    const y1 = Math.min(H, dy + dh);
    if (x1 <= x0 || y1 <= y0) return;
    const sx = image.width / dw;
    const sy = image.height / dh;
    ctx.drawImage(image, (x0 - dx) * sx, (y0 - dy) * sy, (x1 - x0) * sx, (y1 - y0) * sy, x + x0, y + y0 * tall, x1 - x0, (y1 - y0) * tall);
  };
  inside(back, -W * 0.25 * (age / DONE), -H * 0.12, W * 1.25, H * 1.25);

  // The road rushing by
  for (let i = 0; i < 12; i++) {
    const long = 26 + ((i * 37) % 40);
    const at = W - ((age * (430 + ((i * 61) % 260)) + i * 97) % (W + long));
    const x0 = Math.max(0, at);
    const x1 = Math.min(W, at + long);
    if (x1 <= x0) continue;
    ctx.fillStyle = i % 3 ? 'rgba(255, 235, 250, 0.3)' : 'rgba(110, 240, 255, 0.45)';
    ctx.fillRect(x + x0, y + (6 + ((i * 47) % 122)) * tall, x1 - x0, 1.5);
  }

  // Them: each new pose lands with a punch, and they nod to the beat
  const punch = Math.max(0, 1 - (age - since) / 0.16) ** 2;
  const k = 1 + punch * 0.16 + kick * 0.02;
  const w = CELL.w * SIZE * k;
  inside(who, W / 2 + (pose === POSE.point ? 20 : 0) - w / 2, 3 - punch * 8 + kick * 2, w, BUST * SIZE * k);
  if (act > 0 && punch > 0) {
    ctx.fillStyle = `rgba(255, 250, 235, ${(punch * 0.4).toFixed(3)})`;
    ctx.fillRect(x, y, W, h);
  }

  // Who it is
  const driver = driverById(driverView.id);
  const plate = smooth((age - 0.3) / 0.25);
  if (plate > 0 && open > 0.85) {
    ctx.globalAlpha = open * plate;
    ctx.fillStyle = 'rgba(12, 6, 34, 0.82)';
    ctx.fillRect(x, y + h - 24, W, 24);
    ctx.fillStyle = driver.colour;
    ctx.fillRect(x, y + h - 25, W * plate, 1.5);
    neonText(ctx, driver.name, x + W / 2, y + h - 18.5, 13, 'gold', 'label', 'center');
    ctx.globalAlpha = open;
  }

  // Scanlines, and a flash as it comes on and goes off
  ctx.fillStyle = 'rgba(0, 0, 0, 0.14)';
  for (let line = y + 1; line < y + h; line += 2) ctx.fillRect(x, line, W, 1);
  if (open < 0.85) {
    ctx.fillStyle = `rgba(180, 250, 255, ${((1 - open) * 0.65).toFixed(3)})`;
    ctx.fillRect(x, y, W, h);
  }

  // The frame, pulsing with the beat
  ctx.fillStyle = kick > 0.35 ? '#ff2a85' : '#2cf6ff';
  ctx.globalAlpha = (0.72 + 0.28 * kick) * open;
  ctx.fillRect(x - 5, y - 5, W + 10, 2);
  ctx.fillRect(x - 5, y + h + 3, W + 10, 2);
  ctx.fillRect(x - 5, y - 5, 2, h + 10);
  ctx.fillRect(x + W + 3, y - 5, 2, h + 10);

  if (open > 0.85) {
    ctx.globalAlpha = open;
    ctx.fillStyle = 'rgba(8, 5, 18, 0.72)';
    ctx.fillRect(x + 5, y + 5, 48, 13);
    if (Math.floor(state.time * 3.5) % 2 === 0) {
      ctx.fillStyle = '#ff2a55';
      ctx.fillRect(x + 9, y + 9, 5, 5);
    }
    ctx.fillStyle = '#f8f3ff';
    ctx.font = 'bold 9px ui-monospace, Menlo, Consolas, monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('LIVE', x + 18, y + 12);
  }
  ctx.globalAlpha = 1;
  ctx.font = 'bold 20px ui-monospace, Menlo, Consolas, monospace';
}
