import loadingScreenUrl from './loadingScreen.webp';
import { SCREEN_HEIGHT, SCREEN_WIDTH } from '../engine/constants';
import { canvasChanged } from '../engine/pixiContext';
import type { DrawContext } from '../engine/pixiContext';

/**
 * Loading screen: BEAT RACER pixel-art splash screen (960x540) with a live animated
 * neon pink + cyan progress bar rendered directly inside the bottom-right HUD frame.
 */

const W = 960;
const H = 540;

/** Inner track rectangle of the progress bar inside the 960x540 artwork */
const BAR_X = 709;
const BAR_Y = 503;
const BAR_W = 205;
const BAR_H = 11;
const CAP_W = 9;

/** Exact vertical colour profiles sampled from the artwork's pink fill and cyan leading cap */
const PINK_ROWS = [
  '#b44fa3',
  '#e153b0',
  '#f27eca',
  '#fd9ad9',
  '#e562ad',
  '#c73083',
  '#d03689',
  '#da2c88',
  '#cf3190',
  '#b93997',
  '#994297',
] as const;

const CYAN_ROWS = [
  '#3eabc2',
  '#42ccd4',
  '#6ff3f3',
  '#83ffff',
  '#51dfdf',
  '#23bcc5',
  '#2cb4c9',
  '#1f91b2',
  '#298bb3',
  '#3a8cb5',
  '#4e83ae',
] as const;

/** The game screen (drawn on the GPU) */
type Screen = DrawContext;

// Start loading the splash image immediately on module import so it is ready on frame 1
const bgImage = new Image();
bgImage.decoding = 'async';
bgImage.src = loadingScreenUrl;

let frameCanvas: [HTMLCanvasElement, CanvasRenderingContext2D] | null = null;

function getFrameCanvas(): [HTMLCanvasElement, CanvasRenderingContext2D] {
  if (!frameCanvas) {
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const g = c.getContext('2d');
    if (!g) throw new Error('Could not create a 2D context for the loading screen');
    g.imageSmoothingEnabled = false;
    frameCanvas = [c, g];
  }
  return frameCanvas;
}

/** Draws one frame of the loading screen over the whole 960x540 game screen */
export function drawLoadingScreen(ctx: Screen, progress: number, time: number, fade = 1): void {
  const [fc, g] = getFrameCanvas();

  if (bgImage.complete && bgImage.naturalWidth > 0) {
    g.drawImage(bgImage, 0, 0, W, H);
  } else {
    g.fillStyle = '#0c0424';
    g.fillRect(0, 0, W, H);
  }

  // Animated neon progress bar matching the artwork's pink fill + glowing cyan leading tip
  const clamped = Math.min(1, Math.max(0, progress));
  const fillW = Math.round(BAR_W * clamped);
  if (fillW > 0) {
    const capW = Math.min(CAP_W, fillW);
    const pinkW = fillW - capW;
    for (let row = 0; row < BAR_H; row++) {
      const y = BAR_Y + row;
      if (pinkW > 0) {
        g.fillStyle = PINK_ROWS[row];
        g.fillRect(BAR_X, y, pinkW, 1);
      }
      g.fillStyle = CYAN_ROWS[row];
      g.fillRect(BAR_X + pinkW, y, capW, 1);
    }
    // Subtle pulse on the bright specular stripe across the cyan leading cap
    const pulse = 0.25 + 0.25 * Math.sin(time * 8);
    g.fillStyle = `rgba(255, 255, 255, ${pulse.toFixed(3)})`;
    g.fillRect(BAR_X + pinkW, BAR_Y + 2, capW, 3);
  }

  // Subtle animated shimmer on the two chrome logo star glints ("B" and "R")
  const glintA = 0.35 + 0.45 * Math.max(0, Math.sin(time * 3.2));
  const glintB = 0.35 + 0.45 * Math.max(0, Math.sin(time * 3.2 + 1.8));
  for (const [sx, sy, alpha] of [
    [114, 27, glintA],
    [824, 27, glintB],
  ] as const) {
    g.fillStyle = `rgba(255, 255, 255, ${(alpha * 0.65).toFixed(3)})`;
    const r = Math.round(6 + alpha * 10);
    g.fillRect(sx - 1, sy - r, 2, r * 2);
    g.fillRect(sx - r, sy - 1, r * 2, 2);
  }

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#0c0424';
  ctx.fillRect(0, 0, SCREEN_WIDTH, SCREEN_HEIGHT);
  ctx.globalAlpha = Math.max(0, Math.min(1, fade));
  canvasChanged(fc);
  // Fill ultrawide side wings seamlessly with cover-scaled splash art behind the centered 960x540 artwork
  if (SCREEN_WIDTH > W && bgImage.complete && bgImage.naturalWidth > 0) {
    const coverScale = Math.max(SCREEN_WIDTH / bgImage.naturalWidth, SCREEN_HEIGHT / bgImage.naturalHeight);
    const dw = bgImage.naturalWidth * coverScale;
    const dh = bgImage.naturalHeight * coverScale;
    ctx.drawImage(bgImage, (SCREEN_WIDTH - dw) / 2, (SCREEN_HEIGHT - dh) / 2, dw, dh);
    ctx.fillStyle = 'rgba(8, 4, 22, 0.56)';
    ctx.fillRect(0, 0, SCREEN_WIDTH, SCREEN_HEIGHT);
  }
  ctx.drawImage(fc, Math.round((SCREEN_WIDTH - W) / 2), 0, W, H);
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
