import { SCREEN_HEIGHT, SCREEN_WIDTH } from '../engine/constants';
import { canvasChanged } from '../engine/pixiContext';
import type { DrawContext } from '../engine/pixiContext';
import { ART_PX, PAL, ditherRect, drawEllipse, logoArt, makeCanvas, pixelText } from '../pixelUi';

/**
 * Loading screen: a coupe on a causeway at dusk, driving at a sun that's a spinning record.
 * The skyline is a graphic equaliser and doubles as the loading bar: its buildings light up
 * from left to right, and the sun climbs, as the game loads.
 *
 * It's all drawn here in art pixels (see pixelUi.ts), so it fills any screen shape and there's
 * no picture to download. The car is our own design, not a real one: keep it that way.
 */

const H = SCREEN_HEIGHT / ART_PX;
const HORIZON = 156;
const SUN_R = 58;
/** Skyline: each building is a column of blocks */
const COL_W = 12;
const COL_GAP = 2;
const BLOCK_H = 3;
const BLOCK_STEP = 4;
const BEAT = 60 / 125;

/** Lit blocks from street level up */
const BLOCK_COLOURS = ['#2cf6ff', '#36c8ff', '#5c8cff', '#9a62ff', '#d84cf0', '#ff3fae', '#ff6a6a', '#ffb04a', '#ffe27a'] as const;
const SKY = ['#0b0424', '#150833', '#220c47', '#33105a', '#4a1569', '#681b74', '#8c2379', '#b32f78', '#d84672', '#f2686a'] as const;

/** The game screen (drawn on the GPU) */
type Screen = DrawContext;
type Pen = CanvasRenderingContext2D;

/** Repeatable random number 0-1 */
const hash = (n: number): number => {
  const v = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
};

const rect = (g: Pen, x: number, y: number, w: number, h: number, colour: string): void => {
  g.fillStyle = colour;
  g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
};

/** Hard-edged polygon, mirrored about x = cx. Points are [distance from the middle, height above `base`] */
function mirrored(g: Pen, cx: number, base: number, points: ReadonlyArray<readonly [number, number]>, colour: string): void {
  const ys = points.map((p) => p[1]);
  const top = Math.max(...ys);
  g.fillStyle = colour;
  for (let y = Math.min(...ys); y < top; y++) {
    const at = y + 0.5;
    const xs: number[] = [];
    points.forEach(([x0, y0], i) => {
      const [x1, y1] = points[(i + 1) % points.length];
      if (y0 <= at !== y1 <= at) xs.push(x0 + ((at - y0) / (y1 - y0)) * (x1 - x0));
    });
    if (xs.length < 2) continue;
    const a = Math.round(Math.min(...xs));
    const b = Math.round(Math.max(...xs));
    g.fillRect(cx + a, base - y - 1, b - a, 1);
    g.fillRect(cx - b, base - y - 1, b - a, 1);
  }
}

const CAR_W = 136;
const CAR_H = 60;
/** Tail light blocks on each side, from the middle out */
const LAMPS = 8;
const LAMP_COLOURS = ['#ff2a6d', '#ff2a6d', '#ff2a6d', '#ff2a6d', '#ff3a62', '#ff5a56', '#ff8448', '#ffb04a'] as const;

/** The coupe from behind: low and square, a ducktail, and a tail light of equaliser blocks */
function carArt(): HTMLCanvasElement {
  const canvas = makeCanvas(CAR_W, CAR_H);
  const g = canvas.getContext('2d')!;
  const cx = CAR_W / 2;
  const base = CAR_H - 4;
  const part = (colour: string, ...points: Array<readonly [number, number]>): void => mirrored(g, cx, base, points, colour);
  // Tyres, and the dark underside between them
  part('#07030f', [40, 0], [57, 0], [58, 2], [58, 18], [39, 18], [39, 2]);
  part('#1d1630', [42, 1], [43, 1], [43, 14], [42, 14]);
  part('#1d1630', [47, 1], [48, 1], [48, 14], [47, 14]);
  part('#1d1630', [52, 1], [53, 1], [53, 14], [52, 14]);
  part('#0d0620', [0, 5], [40, 5], [44, 14], [0, 14]);
  for (const x of [6, 14, 22, 30]) part('#2a1c4a', [x, 5], [x + 1, 5], [x + 2, 13], [x + 1, 13]);
  // Whole body in outline first
  part(PAL.ink, [0, 11], [60, 11], [65, 16], [65, 26], [61, 36], [45, 39], [27, 49], [19, 51], [0, 51]);
  // Bumper, in shadow towards the road
  part('#0b5a72', [0, 12], [59, 12], [64, 17], [64, 23], [0, 23]);
  part('#0f7f92', [0, 17], [63, 17], [64, 18], [64, 23], [0, 23]);
  part('#2bd0c8', [0, 21], [64, 21], [64, 23], [0, 23]);
  // Square shoulders and a flat tail deck
  part('#12919c', [0, 23], [64, 23], [64, 26], [60, 35], [0, 35]);
  part('#22b9b6', [0, 32], [61, 32], [60, 35], [44, 38], [0, 38]);
  part('#6ff3de', [46, 34], [60, 34], [59, 35], [46, 37]);
  // Tail panel: the light is a row of equaliser blocks
  part(PAL.ink, [0, 23], [59, 23], [61, 25], [59, 32], [0, 32]);
  for (let i = 0; i < LAMPS; i++) {
    const x = 2 + i * 7;
    part('#8f0f4c', [x, 25], [x + 6, 25], [x + 6, 31], [x, 31]);
    part(LAMP_COLOURS[i], [x, 26], [x + 5, 26], [x + 5, 31], [x, 31]);
    part('#ffe0ea', [x + 1, 29], [x + 4, 29], [x + 4, 30], [x + 1, 30]);
  }
  // Low roof, and the back window with the sky in it
  part('#12919c', [0, 38], [43, 38], [26, 48], [18, 50], [0, 50]);
  part('#22b9b6', [0, 47], [27, 47], [18, 50], [0, 50]);
  part(PAL.ink, [0, 38], [37, 38], [23, 47], [0, 47]);
  part('#2a1250', [0, 39], [34, 39], [22, 46], [0, 46]);
  part('#5a1c78', [0, 42], [29, 42], [22, 46], [0, 46]);
  part('#b32f78', [0, 44], [26, 44], [22, 46], [0, 46]);
  part('#160a30', [8, 39], [16, 39], [16, 42], [14, 44], [10, 44], [8, 42]);
  // Sunset along the top edges, and the ducktail's lip
  part('#ffd9a0', [0, 50], [18, 50], [17, 51], [0, 51]);
  part('#ffb08a', [0, 37], [50, 37], [48, 38], [0, 38]);
  part('#0b5a72', [0, 34], [54, 34], [54, 35], [0, 35]);
  // Number plate and exhausts
  rect(g, cx - 14, base - 22, 28, 9, PAL.ink);
  rect(g, cx - 13, base - 21, 26, 7, PAL.gold);
  g.fillStyle = PAL.ink;
  const letters = ['110101110101110', '111100110100111', '010101111101101', '111010010010010'];
  letters.forEach((bits, n) => {
    for (let i = 0; i < 15; i++) if (bits[i] === '1') g.fillRect(cx - 8 + n * 4 + (i % 3), base - 20 + Math.floor(i / 3), 1, 1);
  });
  for (const x of [24, 31]) {
    part('#8a83a8', [x, 7], [x + 5, 7], [x + 5, 11], [x, 11]);
    part('#07030f', [x + 1, 8], [x + 4, 8], [x + 4, 10], [x + 1, 10]);
  }
  return canvas;
}

interface Scene {
  w: number;
  canvas: HTMLCanvasElement;
  g: Pen;
  /** Sky and stars, which never change */
  sky: HTMLCanvasElement;
  car: HTMLCanvasElement;
  /** Skyline height of each column, in blocks */
  cols: number[];
}

let scene: Scene | null = null;

/** The scene for this screen width (the screen can change shape while it loads) */
function getScene(w: number): Scene {
  if (scene?.w === w) return scene;
  const canvas = makeCanvas(w, H);
  const g = canvas.getContext('2d');
  if (!g) throw new Error('Could not create a 2D context for the loading screen');
  g.imageSmoothingEnabled = false;
  const sky = makeCanvas(w, H);
  const s = sky.getContext('2d')!;
  // Bands that get thinner towards the horizon, with dithered joins
  let y = 0;
  SKY.forEach((colour, i) => {
    const next = Math.round(HORIZON * (1 - (1 - (i + 1) / SKY.length) ** 1.35));
    rect(s, 0, y, w, next - y, colour);
    if (i > 0) {
      ditherRect(s as unknown as DrawContext, 0, y, w, 3, SKY[i - 1]);
      for (let x = 0; x < w; x += 4) rect(s, x, y + 4, 1, 1, SKY[i - 1]);
    }
    y = next;
  });
  for (let i = 0; i < w / 5; i++) {
    const sy = Math.floor(hash(i * 3.3) ** 1.6 * 92);
    rect(s, hash(i) * w, sy, 1, 1, ['#ffffff', '#c9b8ff', '#8f7ad0'][i % 3]);
  }
  const n = Math.ceil(w / (COL_W + COL_GAP)) + 1;
  const cols = Array.from({ length: n }, (_, i) => {
    // Low in the middle, so the sun has room
    const off = Math.abs(i - (n - 1) / 2) * (COL_W + COL_GAP);
    const room = Math.min(1, Math.max(0, (off - 24) / 110));
    return Math.round(3 + room * 6 + hash(i * 7.7) * (3 + room * 8));
  });
  scene = { w, canvas, g, sky, car: scene?.car ?? carArt(), cols };
  return scene;
}

/** The sun: a record with a striped lower half, turning slowly */
function drawSun(g: Pen, cx: number, cy: number, time: number): void {
  const glow = ['#a52c7a', '#c83a76', '#e8506e'];
  glow.forEach((colour, i) => {
    const r = SUN_R + 9 - i * 3;
    for (let dy = -r; dy <= r; dy++) {
      const yy = cy + dy;
      if (yy >= HORIZON || (yy & 1) === (i & 1)) continue;
      const half = Math.floor(Math.sqrt(r * r - dy * dy));
      rect(g, cx - half, yy, half * 2 + 1, 1, colour);
    }
  });
  const bands = ['#fff3a6', '#ffe372', '#ffcf58', '#ffb54c', '#ff9650', '#ff765c', '#ff586e', '#f63f80'];
  const spin = time * 1.4;
  for (let dy = -SUN_R; dy <= SUN_R; dy++) {
    const y = cy + dy;
    if (y >= HORIZON) break;
    // Slits that get thicker towards the bottom
    const low = dy - 14;
    if (low > 0 && low % 9 < 1 + Math.floor(low / 12)) continue;
    const half = Math.floor(Math.sqrt(SUN_R * SUN_R - dy * dy));
    const t = (dy + SUN_R) / (SUN_R * 2);
    rect(g, cx - half, y, half * 2 + 1, 1, bands[Math.min(7, Math.floor(t * 8))]);
    for (let dx = -half; dx <= half; dx++) {
      const r = Math.sqrt(dx * dx + dy * dy);
      if (r < 17) continue;
      // Grooves, and the two shines that turn with the record
      const a = Math.atan2(dy, dx) - spin;
      const shine = Math.abs(Math.sin(a)) < 0.16;
      if (Math.floor(r) % 6 === 0 && !shine) rect(g, cx + dx, y, 1, 1, 'rgba(214, 60, 96, 0.42)');
      else if (shine && ((dx + dy) & 1) === 0) rect(g, cx + dx, y, 1, 1, 'rgba(255, 255, 255, 0.55)');
    }
  }
  // The label in the middle, with a note mark that shows it turning
  for (let dy = -15; dy <= 15; dy++) {
    const y = cy + dy;
    if (y >= HORIZON) break;
    const half = Math.floor(Math.sqrt(15 * 15 - dy * dy));
    rect(g, cx - half, y, half * 2 + 1, 1, Math.abs(dy) > 13 || half < 5 ? '#8c1a66' : '#d12a80');
  }
  const mx = cx + Math.round(Math.cos(spin) * 9);
  const my = cy + Math.round(Math.sin(spin) * 9);
  if (my + 2 < HORIZON) rect(g, mx - 1, my - 1, 3, 3, PAL.gold);
  if (cy + 2 < HORIZON) rect(g, cx - 2, cy - 2, 4, 4, '#4a1569');
}

/** Draws one frame of the loading screen over the whole game screen */
export function drawLoadingScreen(ctx: Screen, progress: number, time: number, fade = 1): void {
  const w = Math.ceil(SCREEN_WIDTH / ART_PX);
  const { canvas, g, sky, car, cols } = getScene(w);
  const cx = Math.round(w / 2);
  const p = Math.min(1, Math.max(0, progress));
  /** 1 on the beat, fading to 0 before the next */
  const pulse = 1 - ((time / BEAT) % 1);

  g.drawImage(sky, 0, 0);
  drawSun(g, cx, Math.round(HORIZON + 4 - 54 * (1 - (1 - p) ** 2)), time);

  // Skyline: dark buildings, lit up to the music as the loading reaches them
  const step = COL_W + COL_GAP;
  const left = Math.round(cx - (cols.length * step) / 2);
  cols.forEach((blocks, i) => {
    const x = left + i * step;
    const top = HORIZON - blocks * BLOCK_STEP - 2;
    rect(g, x - 1, top, COL_W + 2, HORIZON - top, '#12072b');
    rect(g, x - 1, top, COL_W + 2, 1, '#3a1a5e');
    if (hash(i * 5.1) > 0.72) rect(g, x + COL_W / 2, top - 6, 1, 6, '#12072b');
    const lit = Math.min(1, Math.max(0, p * (cols.length + 3) - i) / 3);
    const bounce = 0.62 + 0.38 * Math.abs(Math.sin(time * (3.1 + hash(i) * 3.4) + i * 1.7)) * (0.55 + 0.45 * pulse);
    const on = lit > 0 ? Math.max(1, Math.round(blocks * bounce * lit)) : 0;
    for (let b = 0; b < blocks; b++) {
      const y = HORIZON - (b + 1) * BLOCK_STEP;
      if (b < on) {
        rect(g, x, y, COL_W, BLOCK_H, BLOCK_COLOURS[Math.min(8, Math.floor(b * 0.62))]);
        rect(g, x, y, COL_W, 1, 'rgba(255, 255, 255, 0.35)');
      } else {
        // A few windows left on
        for (let k = 0; k < 3; k++) rect(g, x + 1 + k * 4, y + 1, 2, 1, hash(i * 31 + b * 7 + k) > 0.78 ? '#c98a5a' : '#24104a');
      }
    }
  });

  // Water: the picture above, upside down, darker and broken into ripples
  for (let y = HORIZON; y < H; y++) {
    const d = y - HORIZON;
    const from = HORIZON - 1 - Math.floor(d * 1.15);
    const sway = Math.round(Math.sin(y * 0.9 + time * 3) * (0.6 + d * 0.035));
    g.drawImage(canvas, 0, from, w, 1, sway, y, w, 1);
    rect(g, 0, y, w, 1, `rgba(12, 5, 44, ${(0.42 + d * 0.0035).toFixed(3)})`);
  }
  for (let i = 0; i < 70; i++) {
    const d = hash(i * 2.3) ** 1.5 * (H - HORIZON);
    const x = (hash(i * 9.1) * w + time * (4 + d * 0.1)) % w;
    rect(g, x, HORIZON + 2 + d, 3 + d * 0.12, 1, i % 3 ? 'rgba(120, 90, 220, 0.35)' : 'rgba(255, 150, 190, 0.4)');
  }

  // The causeway
  const depth = H - HORIZON;
  const half = (y: number): number => 3 + ((y - HORIZON) / depth) * 150;
  /** How far down the road a row is (bigger is further), moving towards us */
  const travel = time * 7;
  for (let y = HORIZON; y < H; y++) {
    const d = (y - HORIZON + 0.5) / depth;
    const r = half(y);
    const z = 1.6 / d + travel;
    const edge = Math.max(1, d * 9);
    rect(g, cx - r - edge, y, (r + edge) * 2, 1, Math.floor(z * 1.5) % 2 ? '#fff0f6' : PAL.pink);
    rect(g, cx - r, y, r * 2, 1, Math.floor(z) % 2 ? '#241440' : '#281747');
    const line = Math.max(1, d * 4);
    if (Math.floor(z * 1.5) % 3 === 0) {
      for (const lane of [-0.34, 0.34]) rect(g, cx + lane * r - line / 2, y, line, 1, '#cbb8f2');
    }
    // A beat line comes up the road on every beat
    const near = ((1.6 / d + (time / BEAT) * 3.4) % 6.8) / 6.8;
    if (near < 0.07 + d * 0.03 && d > 0.05) {
      rect(g, cx - r, y, r * 2, 1, `rgba(176, 72, 255, ${(0.35 + d * 0.5).toFixed(3)})`);
    }
  }
  // Sunlight down the middle of the road
  for (let y = HORIZON; y < H - 40; y++) {
    const d = (y - HORIZON) / depth;
    if ((y & 1) === 0) rect(g, cx - 3 - d * 26, y, 6 + d * 52, 1, `rgba(255, 130, 110, ${(0.3 * (1 - d)).toFixed(3)})`);
  }

  // The car, sitting on its shadow with its lights glowing on the road
  const base = 242;
  const sway = Math.round(Math.sin(time * 1.3) * 3);
  const bob = Math.floor(time * 11) % 5 === 0 ? 1 : 0;
  const px = g as unknown as DrawContext;
  drawEllipse(px, cx + sway, base, 64, 4, 'rgba(6, 2, 18, 0.75)');
  drawEllipse(px, cx + sway, base + 5, 56, 5, `rgba(255, 42, 109, ${(0.16 + 0.2 * pulse).toFixed(3)})`);
  g.drawImage(car, cx + sway - CAR_W / 2, base - CAR_H + 5 - bob);
  // Its tail light flashes outwards on the beat
  const flash = `rgba(255, 190, 210, ${(0.65 * pulse).toFixed(3)})`;
  for (let i = 0; i < Math.ceil(pulse * LAMPS); i++) {
    rect(g, cx + sway + 2 + i * 7, base - 30 - bob, 5, 5, flash);
    rect(g, cx + sway - 7 - i * 7, base - 30 - bob, 5, 5, flash);
  }

  const logo = logoArt();
  g.drawImage(logo, cx - Math.floor(logo.width / 2), 12);

  pixelText(px, `LOADING ${Math.round(p * 100)}%`, cx, H - 16, 'cyan', 1, 'center');

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.globalAlpha = 1;
  ctx.fillStyle = PAL.ink;
  ctx.fillRect(0, 0, SCREEN_WIDTH, SCREEN_HEIGHT);
  ctx.globalAlpha = Math.max(0, Math.min(1, fade));
  canvasChanged(canvas);
  ctx.drawImage(canvas, 0, 0, w * ART_PX, H * ART_PX);
  ctx.restore();
}

/** How long the loading screen stays up at least, and its fade out (seconds) */
const MIN_SHOW = 2.2;
const FADE_OUT = 0.45;

/**
 * Shows the loading screen until `finish` is called and the minimum time has passed, then
 * fades it out. `setProgress` moves the bar (it eases towards the value).
 */
export function startLoadingScreen(ctx: Screen): { setProgress: (p: number) => void; finish: () => Promise<void> } {
  const start = performance.now();
  let target = 0;
  let shown = 0;
  let done: (() => void) | null = null;
  let finishedAt: number | null = null;
  let last = start;

  const frame = (now: number): void => {
    // A frame's timestamp can be slightly earlier than the performance.now() taken when the
    // screen started, so never let the clock go below zero
    const t = Math.max(0, (now - start) / 1000);
    const dt = Math.max(0, Math.min(0.1, (now - last) / 1000));
    last = now;
    // The bar never fills faster than the minimum show time allows
    const cap = Math.min(target, t / MIN_SHOW);
    shown += (cap - shown) * Math.min(1, dt * 6);
    let fade = 1;
    if (finishedAt === null && target >= 1 && t >= MIN_SHOW && shown > 0.98) finishedAt = now;
    if (finishedAt !== null) fade = 1 - (now - finishedAt) / 1000 / FADE_OUT;
    drawLoadingScreen(ctx, shown, t, fade);
    if (fade <= 0 && done) {
      done();
      return;
    }
    requestAnimationFrame(frame);
  };
  drawLoadingScreen(ctx, 0, 0);
  requestAnimationFrame(frame);

  return {
    setProgress: (p) => {
      target = Math.max(target, p);
    },
    finish: () =>
      new Promise<void>((resolve) => {
        target = 1;
        done = resolve;
      }),
  };
}
