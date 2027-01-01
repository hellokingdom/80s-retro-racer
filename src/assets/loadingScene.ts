import { SCREEN_HEIGHT } from '../engine/constants';
import type { DrawContext } from '../engine/pixiContext';
import { ART_PX, PAL, ditherRect, drawEllipse, logoArt, makeCanvas, pixelText } from '../pixelUi';

/**
 * Loading screen: a coupe on a causeway at dusk, driving at a sun that's a spinning record.
 * The skyline is a graphic equaliser and doubles as the loading bar: its buildings light up
 * from left to right, and the sun climbs, as the game loads.
 *
 * It's all drawn here in art pixels (see pixelUi.ts), so it fills any screen shape and there's
 * no picture to download. It normally runs in a worker (see loadingScreen.ts), so nothing here
 * can use the page. The car is our own design, not a real one: keep it that way.
 */

export const LOADING_H = SCREEN_HEIGHT / ART_PX;
const H = LOADING_H;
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

export type Pen = CanvasRenderingContext2D;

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
  /** Everything above the water, kept apart so the water can copy its rows from it */
  above: HTMLCanvasElement;
  g: Pen;
  /** Sky and stars, which never change */
  sky: HTMLCanvasElement;
  car: HTMLCanvasElement;
  /** Skyline height of each column, in blocks */
  cols: number[];
}

let scene: Scene | null = null;

/** (In main memory: these are small and copied from a lot, which is slow to do on the GPU) */
export function pen(canvas: HTMLCanvasElement): Pen {
  const g = canvas.getContext('2d', { willReadFrequently: true });
  if (!g) throw new Error('Could not create a 2D context for the loading screen');
  g.imageSmoothingEnabled = false;
  return g;
}

/** The scene for this screen width (the screen can change shape while it loads) */
function getScene(w: number): Scene {
  if (scene?.w === w) return scene;
  const above = makeCanvas(w, HORIZON);
  const g = pen(above);
  const sky = makeCanvas(w, HORIZON);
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
  scene = { w, above, g, sky, car: scene?.car ?? carArt(), cols };
  return scene;
}

/** The record looks the same every half turn (but for its label's mark), so this many frames cover it */
const SUN_FRAMES = 20;
const SUN_BOX = SUN_R + 10;
const sunFrames: HTMLCanvasElement[] = [];

/** The sun: a record with a striped lower half, turned by `frame` */
function sunArt(frame: number): HTMLCanvasElement {
  if (sunFrames[frame]) return sunFrames[frame];
  const canvas = makeCanvas(SUN_BOX * 2, SUN_BOX * 2);
  const g = pen(canvas);
  const c = SUN_BOX;
  ['#a52c7a', '#c83a76', '#e8506e'].forEach((colour, i) => {
    const r = SUN_R + 9 - i * 3;
    for (let dy = -r; dy <= r; dy++) {
      if ((dy & 1) === (i & 1)) continue;
      const half = Math.floor(Math.sqrt(r * r - dy * dy));
      rect(g, c - half, c + dy, half * 2 + 1, 1, colour);
    }
  });
  const bands = ['#fff3a6', '#ffe372', '#ffcf58', '#ffb54c', '#ff9650', '#ff765c', '#ff586e', '#f63f80'];
  const spin = (frame / SUN_FRAMES) * Math.PI;
  for (let dy = -SUN_R; dy <= SUN_R; dy++) {
    // Slits that get thicker towards the bottom
    const low = dy - 14;
    if (low > 0 && low % 9 < 1 + Math.floor(low / 12)) continue;
    const half = Math.floor(Math.sqrt(SUN_R * SUN_R - dy * dy));
    const t = (dy + SUN_R) / (SUN_R * 2);
    rect(g, c - half, c + dy, half * 2 + 1, 1, bands[Math.min(7, Math.floor(t * 8))]);
    for (let dx = -half; dx <= half; dx++) {
      const r = Math.sqrt(dx * dx + dy * dy);
      if (r < 17) continue;
      // Grooves, and the two shines that turn with the record
      const shine = Math.abs(Math.sin(Math.atan2(dy, dx) - spin)) < 0.16;
      if (Math.floor(r) % 6 === 0 && !shine) rect(g, c + dx, c + dy, 1, 1, 'rgba(214, 60, 96, 0.42)');
      else if (shine && ((dx + dy) & 1) === 0) rect(g, c + dx, c + dy, 1, 1, 'rgba(255, 255, 255, 0.55)');
    }
  }
  for (let dy = -15; dy <= 15; dy++) {
    const half = Math.floor(Math.sqrt(15 * 15 - dy * dy));
    rect(g, c - half, c + dy, half * 2 + 1, 1, Math.abs(dy) > 13 || half < 5 ? '#8c1a66' : '#d12a80');
  }
  rect(g, c - 2, c - 2, 4, 4, '#4a1569');
  sunFrames[frame] = canvas;
  return canvas;
}

function drawSun(g: Pen, cx: number, cy: number, time: number): void {
  const spin = time * 1.4;
  g.drawImage(sunArt(Math.floor((spin / Math.PI) * SUN_FRAMES) % SUN_FRAMES), cx - SUN_BOX, cy - SUN_BOX);
  // The mark on the label that shows it turning
  rect(g, cx + Math.cos(spin) * 9 - 1, cy + Math.sin(spin) * 9 - 1, 3, 3, PAL.gold);
}

/** Draws one frame, `w` by LOADING_H art pixels */
export function drawLoadingScene(g: Pen, w: number, progress: number, time: number): void {
  const { above, g: up, sky, car, cols } = getScene(w);
  const cx = Math.round(w / 2);
  const p = Math.min(1, Math.max(0, progress));
  /** 1 on the beat, fading to 0 before the next */
  const pulse = 1 - ((time / BEAT) % 1);

  up.drawImage(sky, 0, 0);
  drawSun(up, cx, Math.round(HORIZON + 4 - 54 * (1 - (1 - p) ** 2)), time);

  // Skyline: dark buildings, lit up to the music as the loading reaches them
  const step = COL_W + COL_GAP;
  const left = Math.round(cx - (cols.length * step) / 2);
  cols.forEach((blocks, i) => {
    const x = left + i * step;
    const top = HORIZON - blocks * BLOCK_STEP - 2;
    rect(up, x - 1, top, COL_W + 2, HORIZON - top, '#12072b');
    rect(up, x - 1, top, COL_W + 2, 1, '#3a1a5e');
    if (hash(i * 5.1) > 0.72) rect(up, x + COL_W / 2, top - 6, 1, 6, '#12072b');
    const lit = Math.min(1, Math.max(0, p * (cols.length + 3) - i) / 3);
    const bounce = 0.62 + 0.38 * Math.abs(Math.sin(time * (3.1 + hash(i) * 3.4) + i * 1.7)) * (0.55 + 0.45 * pulse);
    const on = lit > 0 ? Math.max(1, Math.round(blocks * bounce * lit)) : 0;
    for (let b = 0; b < blocks; b++) {
      const y = HORIZON - (b + 1) * BLOCK_STEP;
      if (b < on) {
        rect(up, x, y, COL_W, BLOCK_H, BLOCK_COLOURS[Math.min(8, Math.floor(b * 0.62))]);
        rect(up, x, y, COL_W, 1, 'rgba(255, 255, 255, 0.35)');
      } else {
        // A few windows left on
        for (let k = 0; k < 3; k++) rect(up, x + 1 + k * 4, y + 1, 2, 1, hash(i * 31 + b * 7 + k) > 0.78 ? '#c98a5a' : '#24104a');
      }
    }
  });

  g.drawImage(above, 0, 0);

  // Water: the picture above, upside down, darker and broken into ripples
  for (let y = HORIZON; y < H; y++) {
    const d = y - HORIZON;
    const from = HORIZON - 1 - Math.floor(d * 1.15);
    const sway = Math.round(Math.sin(y * 0.9 + time * 3) * (0.6 + d * 0.035));
    g.drawImage(above, 0, from, w, 1, sway, y, w, 1);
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
}

/** How long the loading screen stays up at least (seconds) */
const MIN_SHOW = 2.2;

export interface LoadingLoop {
  /** How much has really loaded, 0-1 */
  setTarget: (progress: number) => void;
  setWidth: (w: number) => void;
  stop: () => void;
}

/**
 * Shows a small picture drawn in memory on `canvas`, through WebGL. A worker's canvas has to be
 * shown this way: Android's web view can't show one with a 2D context that's in main memory, and
 * when it tries the whole page goes blank. Null if there's no WebGL.
 */
function webglPresenter(canvas: HTMLCanvasElement): ((picture: HTMLCanvasElement) => void) | null {
  const gl = canvas.getContext('webgl', { alpha: false, antialias: false, depth: false });
  if (!gl) return null;
  const program = gl.createProgram()!;
  const sources = [
    [gl.VERTEX_SHADER, 'attribute vec2 p; varying vec2 uv; void main() { uv = vec2(p.x, 1.0 - p.y); gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0); }'],
    [gl.FRAGMENT_SHADER, 'precision mediump float; varying vec2 uv; uniform sampler2D picture; void main() { gl_FragColor = texture2D(picture, uv); }'],
  ] as const;
  for (const [type, source] of sources) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  // One triangle that covers the screen
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 2, 0, 0, 2]), gl.STATIC_DRAW);
  const at = gl.getAttribLocation(program, 'p');
  gl.enableVertexAttribArray(at);
  gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, side, gl.CLAMP_TO_EDGE);
  for (const size of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, size, gl.NEAREST);
  return (picture) => {
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, picture);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
}

/** Keeps drawing the scene until stopped (null if it can't). `onFull` is called once the bar has reached the end. */
export function runLoadingScene(canvas: HTMLCanvasElement, width: number, onFull: () => void): LoadingLoop | null {
  const present = webglPresenter(canvas);
  if (!present) return null;
  let w = width;
  canvas.width = w;
  canvas.height = H;
  const picture = makeCanvas(w, H);
  const g = pen(picture);
  const start = performance.now();
  let last = start;
  let target = 0;
  let shown = 0;
  let full = false;
  let stopped = false;
  const frame = (now: number): void => {
    if (stopped) return;
    // A frame's timestamp can be slightly earlier than the start, so never go below zero
    const t = Math.max(0, (now - start) / 1000);
    const dt = Math.max(0, Math.min(0.1, (now - last) / 1000));
    last = now;
    // The bar never fills faster than the minimum show time allows
    shown += (Math.min(target, t / MIN_SHOW) - shown) * Math.min(1, dt * 6);
    drawLoadingScene(g, w, shown > 0.99 ? 1 : shown, t);
    present(picture);
    if (!full && target >= 1 && shown > 0.99) {
      full = true;
      onFull();
    }
    requestAnimationFrame(frame);
  };
  frame(start);
  return {
    setTarget: (p) => {
      target = Math.max(target, p);
    },
    setWidth: (next) => {
      if (next === w) return;
      w = next;
      canvas.width = w;
      picture.width = w;
      g.imageSmoothingEnabled = false;
    },
    stop: () => {
      stopped = true;
    },
  };
}
