import { bake } from '../menu/bake';
import { BASE_SCREEN_WIDTH, SCREEN_HEIGHT, SCREEN_WIDTH } from './constants';
import type { DrawContext } from './pixiContext';

/** The camera at rest past the line, looking down the (straight, level) run-off */
export interface FinishView {
  /** Camera height above the road, lens depth, and the horizon's height on screen */
  camY: number;
  depth: number;
  horizon: number;
  /** How far ahead the car is now, and was as it took off */
  carZ: number;
  launchZ: number;
  /** Real seconds since it took off */
  since: number;
}

/** How far out from the middle of the car its back tyres are (world units) */
const TYRE = 265;
/** When the car's so far off that it's gone in a twinkle */
export const TWINKLE_AFTER = 0.74;

const clamp = (v: number): number => Math.max(0, Math.min(1, v));
const easeOut = (v: number): number => 1 - (1 - clamp(v)) ** 3;
const noise = (n: number): number => {
  const s = Math.sin(n * 127.1) * 43758.5453;
  return s - Math.floor(s);
};

/** Soft round glow, tinted */
const glow = (name: string, rgb: string): HTMLCanvasElement =>
  bake(`finishGlow${name}`, 128, 128, (g) => {
    const fade = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    fade.addColorStop(0, `rgba(${rgb}, 1)`);
    fade.addColorStop(0.35, `rgba(${rgb}, 0.45)`);
    fade.addColorStop(1, `rgba(${rgb}, 0)`);
    g.fillStyle = fade;
    g.fillRect(0, 0, 128, 128);
  });

/** One lick of neon flame, standing on its bottom edge */
const flame = (): HTMLCanvasElement =>
  bake('finishFlame', 48, 96, (g) => {
    const lick = (w: number, h: number, colour: string): void => {
      g.fillStyle = colour;
      g.beginPath();
      g.moveTo(24, 96 - h);
      g.bezierCurveTo(24 + w * 0.3, 96 - h * 0.6, 24 + w, 96 - h * 0.35, 24 + w * 0.55, 96);
      g.lineTo(24 - w * 0.55, 96);
      g.bezierCurveTo(24 - w, 96 - h * 0.3, 24 - w * 0.5, 96 - h * 0.55, 24, 96 - h);
      g.fill();
    };
    g.shadowColor = '#ff2a85';
    g.shadowBlur = 8;
    lick(20, 88, '#ff2a85');
    g.shadowBlur = 0;
    lick(14, 64, '#ff8a2e');
    lick(8, 40, '#fff3b0');
  });

/** A point on the road, `x` across from the car and `z` ahead of the camera */
function onRoad(v: FinishView, x: number, z: number): [x: number, y: number, scale: number] {
  const scale = v.depth / z;
  return [SCREEN_WIDTH / 2 + x * scale * (BASE_SCREEN_WIDTH / 2), v.horizon + v.camY * scale * (SCREEN_HEIGHT / 2), scale * (SCREEN_HEIGHT / 2)];
}

/** Under the car: a shockwave across the road, tyre smoke, and two burning tracks left behind it */
export function drawLaunchOnRoad(ctx: DrawContext, v: FinishView): void {
  const { since, launchZ, carZ } = v;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  // The shockwave
  const wave = since / 0.55;
  if (wave < 1) {
    for (const [late, colour] of [[0, '#2cf6ff'], [0.16, '#ff4fa8']] as const) {
      const r = 300 + 5200 * easeOut(wave - late);
      if (wave <= late) continue;
      for (const [width, alpha] of [[16, 0.25], [6, 0.7]] as const) {
        ctx.globalAlpha = alpha * (1 - wave) ** 0.8;
        ctx.strokeStyle = colour;
        ctx.beginPath();
        let started = false;
        for (let i = 0; i <= 40; i++) {
          const a = (i / 40) * Math.PI * 2;
          const z = launchZ + Math.sin(a) * r;
          if (z < 320) {
            started = false;
            continue;
          }
          const [x, y] = onRoad(v, Math.cos(a) * r, z);
          if (started) ctx.lineTo(x, y);
          else ctx.moveTo(x, y);
          started = true;
        }
        ctx.lineWidth = width;
        ctx.stroke();
      }
    }
  }

  // The tracks: a hot line for each back tyre, from where it took off to the car
  ctx.globalCompositeOperation = 'source-over';
  const die = 1 - clamp((since - 0.85) / 0.5);
  if (die > 0 && carZ > launchZ) {
    for (const side of [-1, 1]) {
      for (const [half, colour, alpha] of [[120, '#ff2a85', 0.5], [66, '#ff6a2e', 0.9], [26, '#ffe98a', 1]] as const) {
        const w = half * (0.35 + 0.65 * die);
        const [x0, y0, s0] = onRoad(v, side * TYRE, launchZ);
        const [x1, y1, s1] = onRoad(v, side * TYRE, carZ);
        ctx.globalAlpha = alpha * die;
        ctx.fillStyle = colour;
        ctx.beginPath();
        ctx.moveTo(x0 - w * s0, y0);
        ctx.lineTo(x0 + w * s0, y0);
        ctx.lineTo(x1 + Math.max(0.6, w * s1), y1);
        ctx.lineTo(x1 - Math.max(0.6, w * s1), y1);
        ctx.closePath();
        ctx.fill();
      }
    }
    // Flames along them, furthest first, each flaring as it's lit and then dying down
    const lick = flame();
    const far = Math.min(carZ, launchZ * 9);
    for (let i = 12; i >= 0; i--) {
      const z = launchZ * (far / launchZ) ** (i / 12);
      const lit = since * (1 - (z - launchZ) / (carZ - launchZ));
      const tall = clamp(lit / 0.08) * (1 - clamp((lit - 0.1) / 0.95));
      if (tall <= 0) continue;
      for (const side of [-1, 1]) {
        const flicker = 0.4 + 0.6 * noise(i * 3.1 + side + Math.floor(since * 24));
        const [x, y, s] = onRoad(v, side * TYRE + 50 * (noise(i * 5.3 + side) - 0.5), z);
        const h = 640 * tall * flicker * s;
        ctx.globalAlpha = 0.9 * tall ** 0.5;
        ctx.drawImage(lick, x - h * 0.24, y - h * 0.96, h * 0.48, h);
      }
    }
  }
  ctx.restore();

  // Tyre smoke rolling out from where it took off
  const puff = 1 - clamp(since / 0.95);
  if (puff > 0) {
    const smoke = glow('Smoke', '226, 200, 255');
    for (let i = 0; i < 14; i++) {
      const side = i % 2 ? 1 : -1;
      const [x, y, s] = onRoad(v, side * (TYRE + (120 + 900 * noise(i)) * easeOut(since / 0.8)), launchZ + 400 * noise(i + 40));
      const r = (150 + 420 * easeOut(since / 0.7)) * (0.7 + 0.6 * noise(i + 9)) * s;
      ctx.globalAlpha = 0.5 * puff * clamp(since / 0.05);
      ctx.drawImage(smoke, x - r, y - r * 1.25 - since * 30, r * 2, r * 1.6);
    }
    ctx.globalAlpha = 1;
  }
}

/** Over the scene: light rushing away after the car, and the twinkle it vanishes in */
export function drawLaunchInAir(ctx: DrawContext, v: FinishView): void {
  const { since } = v;
  const midX = SCREEN_WIDTH / 2;
  const at = v.horizon + 4;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  const flash = 1 - clamp(since / 0.22);
  if (flash > 0) {
    const [x, y] = onRoad(v, 0, v.carZ);
    const r = 260 * (1.3 - flash * 0.5);
    ctx.globalAlpha = flash * 0.9;
    ctx.drawImage(glow('Pink', '255, 120, 190'), x - r, y - 30 - r * 0.7, r * 2, r * 1.4);
  }

  // Streaks sucked in towards the horizon, closing on it as they go
  const rush = clamp(since / 0.05) * (1 - clamp((since - 0.35) / 0.35));
  if (rush > 0) {
    for (let i = 0; i < 44; i++) {
      const a = noise(i * 1.7) * Math.PI * 2;
      const go = (since * (1.7 + noise(i + 5)) + noise(i * 4.3)) % 1;
      const near = (1 - go) ** 2.2;
      const r0 = 40 + near * 760;
      const r1 = r0 + 20 + near * 230;
      ctx.globalAlpha = rush * 0.6 * Math.sin(go * Math.PI);
      ctx.strokeStyle = i % 3 === 0 ? '#ffffff' : i % 3 === 1 ? '#2cf6ff' : '#ff4fa8';
      ctx.lineWidth = 1 + near * 3.5;
      ctx.beginPath();
      ctx.moveTo(midX + Math.cos(a) * r0, at + Math.sin(a) * r0 * 0.7);
      ctx.lineTo(midX + Math.cos(a) * r1, at + Math.sin(a) * r1 * 0.7);
      ctx.stroke();
    }
  }

  // Gone: a star winking on the horizon, its light thrown out to both sides
  const wink = (since - TWINKLE_AFTER) / 0.6;
  if (wink > 0 && wink < 1) {
    const big = Math.sin(Math.min(1, wink * 1.5) * Math.PI * 0.5) * (1 - clamp((wink - 0.35) / 0.65)) ** 1.4;
    const halo = glow('White', '255, 236, 250');
    const pink = glow('Pink', '255, 120, 190');
    ctx.globalAlpha = big;
    ctx.drawImage(pink, midX - 150 * big, at - 150 * big, 300 * big, 300 * big);
    ctx.drawImage(pink, midX - 460 * big, at - 7, 920 * big, 14);
    ctx.drawImage(halo, midX - 300 * big, at - 3, 600 * big, 6);
    ctx.drawImage(halo, midX - 46 * big, at - 46 * big, 92 * big, 92 * big);
    ctx.translate(midX, at);
    ctx.rotate(wink * 0.9);
    ctx.fillStyle = '#ffffff';
    for (const [long, turn] of [[120, 0], [52, Math.PI / 4]] as const) {
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = turn + (i / 8) * Math.PI * 2;
        const r = (i % 2 ? 7 : long) * big;
        if (i) ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        else ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fill();
    }
  }
  ctx.restore();
}
