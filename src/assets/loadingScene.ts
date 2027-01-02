import { SCREEN_HEIGHT } from '../engine/constants';
import type { DrawContext } from '../engine/pixiContext';
import { LOGO, SHARP, bake, glassPicture, glintPicture } from '../menu/bake';
import { neonText } from '../menu/neonType';
import { makeCanvas } from '../pixelUi';
import { PLAYER_CAR_PAINTS, buildPaintLut, isCarBodyRedPixel, LAMP_ALPHA } from './carSprite';
import { SCENE_SHADER } from './loadingShader';
import gtUrl from './menu/gtRear.webp';
import logoUrl from './menu/logo.webp';
import roadsterUrl from './menu/roadsterRear.webp';
import type { PlayerCarId } from './playerCars';

/**
 * Loading screen: your car on a causeway at dusk, driving at a sun that's a gold record, past a
 * city that's a graphic equaliser. The sun climbs and the city lights up as the game loads.
 *
 * The view is a shader (loadingShader.ts), so it's there at once, sharp on any screen and no work
 * for a phone's processor. The logo and the car are small pictures: they arrive a moment later.
 * It normally runs in a worker (see loadingScreen.ts), so nothing here can use the page.
 */

const BPM = 125;
/** How long the loading screen stays up at least (seconds) */
const MIN_SHOW = 2.2;
/** The most rows of pixels it's drawn with, and the fewest if the device can't keep up */
const MAX_ROWS = 1080;
const MIN_ROWS = 540;

/** The car picture's size, where its tyres meet the road, and how far down the picture they are */
const CAR = { w: 320, h: 162, tyres: 424, foot: 0.775 };
/** The logo's size and top while loading (a share of the title screen's, which it grows to at the end) */
const LOGO_SMALL = { size: 0.73, top: 30 };
const BAR = { w: 448, h: 30, y: 485, slant: 13, blocks: 32 };

/** What's being loaded, up to each share of the way */
const STEPS: ReadonlyArray<readonly [number, string]> = [[0.16, 'STARTING ENGINE'], [0.68, 'PAINTING SCENERY'], [0.99, 'LAYING ROADS'], [2, 'READY']];

export interface LoadingOptions {
  /** The screen's width in game units, and its height in its own pixels */
  width: number;
  rows: number;
  car: PlayerCarId;
  paint: string;
}

export interface LoadingLoop {
  /** How much has really loaded, 0-1 */
  setTarget: (progress: number) => void;
  setSize: (width: number, rows: number) => void;
  stop: () => void;
}

const QUAD_VERTEX = `
attribute vec2 corner;
uniform vec2 size;
uniform vec4 to;  // where it goes: middle of the screen is x 0
varying vec2 uv;
varying vec2 at;
void main() {
  at = corner;
  uv = corner;
  vec2 p = to.xy + corner * to.zw;
  gl_Position = vec4(p.x / size.x * 2.0, 1.0 - p.y / size.y * 2.0, 0.0, 1.0);
}`;

const QUAD_FRAGMENT = `
precision mediump float;
uniform sampler2D picture;
uniform float alpha;
uniform float light;  // 1: adds its light to what's behind
uniform float sweep;  // where a band of light is as it crosses
uniform vec2 cut;     // how much of its width to show, and how far the cut leans
varying vec2 uv;
varying vec2 at;
void main() {
  vec4 c = texture2D(picture, uv);
  float band = abs(at.x + (at.y - 0.5) * 0.092 - sweep);
  c.rgb += c.a * (0.55 * smoothstep(0.04, 0.0, band));
  gl_FragColor = vec4(c.rgb, c.a * (1.0 - light)) * alpha * step(at.x - cut.y * (1.0 - at.y), cut.x);
}`;

const SCENE_VERTEX = `
attribute vec2 corner;
varying vec2 uv;
void main() {
  uv = corner;
  gl_Position = vec4(corner.x * 2.0 - 1.0, 1.0 - corner.y * 2.0, 0.0, 1.0);
}`;

interface Program {
  use: () => void;
  set: (name: string, ...v: number[]) => void;
}

/** Null if the device can't run it */
function makeProgram(gl: WebGLRenderingContext, vertex: string, fragment: string): Program | null {
  const program = gl.createProgram()!;
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.bindAttribLocation(program, 0, 'corner');
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.warn('Loading screen:', gl.getProgramInfoLog(program));
    return null;
  }
  const places = new Map<string, WebGLUniformLocation | null>();
  return {
    use: () => gl.useProgram(program),
    set: (name, ...v) => {
      if (!places.has(name)) places.set(name, gl.getUniformLocation(program, name));
      const at = places.get(name)!;
      if (v.length === 1) gl.uniform1f(at, v[0]);
      else if (v.length === 2) gl.uniform2f(at, v[0], v[1]);
      else gl.uniform4f(at, v[0], v[1], v[2], v[3]);
    },
  };
}

async function loadPicture(url: string): Promise<HTMLCanvasElement> {
  const picture = await createImageBitmap(await (await fetch(url)).blob());
  const c = makeCanvas(picture.width, picture.height);
  c.getContext('2d', { willReadFrequently: true })!.drawImage(picture, 0, 0);
  return c;
}

/** The chosen car from behind, in its chosen colour */
async function loadCar(car: PlayerCarId, paintId: string): Promise<HTMLCanvasElement> {
  const c = await loadPicture(car === 'roadster' ? roadsterUrl : gtUrl);
  const paint = PLAYER_CAR_PAINTS.find((p) => p.id === paintId);
  if (!paint || paint.original) return c;
  const g = c.getContext('2d')!;
  const pixels = g.getImageData(0, 0, c.width, c.height);
  const d = pixels.data;
  const lut = buildPaintLut(paint);
  for (let p = 0; p < d.length; p += 4) {
    if (d[p + 3] === 0 || d[p + 3] === LAMP_ALPHA || !isCarBodyRedPixel(d[p], d[p + 1], d[p + 2])) continue;
    const tone = Math.min(510, d[p] + d[p + 1]) * 3;
    d.set(lut.subarray(tone, tone + 3), p);
  }
  g.putImageData(pixels, 0, 0);
  return c;
}

/** The progress bar's blocks, all lit: cyan to pink, leaning like the letters */
function barBlocks(w: number, h: number): HTMLCanvasElement {
  const c = makeCanvas(w * SHARP, h * SHARP);
  const g = c.getContext('2d')!;
  g.scale(SHARP, SHARP);
  const lean = (BAR.slant * h) / BAR.h;
  const step = (w - lean) / BAR.blocks;
  const along = g.createLinearGradient(0, 0, w, 0);
  for (const [at, colour] of [[0, '#3fe6e0'], [0.34, '#6fb4f4'], [0.55, '#b47cf0'], [0.78, '#ff62c0'], [1, '#ff5f8e']] as const) along.addColorStop(at, colour);
  const down = g.createLinearGradient(0, 0, 0, h);
  for (const [at, colour] of [[0, 'rgba(255,255,255,0.62)'], [0.14, 'rgba(255,255,255,0.3)'], [0.48, 'rgba(255,255,255,0.16)'], [0.5, 'rgba(10,0,50,0.06)'], [1, 'rgba(10,0,50,0.16)']] as const) down.addColorStop(at, colour);
  for (const fill of [along, down]) {
    g.fillStyle = fill;
    for (let i = 0; i < BAR.blocks; i++) {
      const x = i * step + 1;
      g.beginPath();
      g.moveTo(x + lean, 0);
      g.lineTo(x + lean + step - 2, 0);
      g.lineTo(x + step - 2, h);
      g.lineTo(x, h);
      g.fill();
    }
  }
  return c;
}

/** Milliseconds without a frame before the loading screen carries on without one */
const LATE_MS = 120;

/** Keeps drawing the scene until stopped (null if it can't). `onFull` is called once the bar has reached the end. */
export function runLoadingScene(canvas: HTMLCanvasElement, options: LoadingOptions, onFull: () => void): LoadingLoop | null {
  const gl = canvas.getContext('webgl', { alpha: false, antialias: false, depth: false });
  if (!gl) return null;
  const scene = makeProgram(gl, SCENE_VERTEX, SCENE_SHADER);
  const quads = makeProgram(gl, QUAD_VERTEX, QUAD_FRAGMENT);
  if (!scene || !quads) return null;
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, 1);

  let width = options.width;
  let rows = Math.max(MIN_ROWS, Math.min(MAX_ROWS, options.rows));
  const resize = (): void => {
    canvas.width = Math.round((width * rows) / SCREEN_HEIGHT);
    canvas.height = rows;
  };
  resize();

  const upload = (picture: HTMLCanvasElement, into = gl.createTexture()): WebGLTexture => {
    gl.bindTexture(gl.TEXTURE_2D, into);
    for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, side, gl.CLAMP_TO_EDGE);
    for (const size of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, size, gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, picture);
    return into!;
  };
  /** Draws a picture: x from the middle of the screen. `part` is how much of its width to show, cut off leaning by `lean` */
  const put = (texture: WebGLTexture, x: number, y: number, w: number, h: number, { alpha = 1, light = 0, sweep = -1, part = 2, lean = 0 } = {}): void => {
    gl.bindTexture(gl.TEXTURE_2D, texture);
    quads.set('to', x, y, w, h);
    quads.set('cut', part, lean);
    quads.set('alpha', alpha);
    quads.set('light', light);
    quads.set('sweep', sweep);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };

  // Words are drawn on a strip, redrawn only when they change. Its middle is the screen's
  const strip = { w: 640, h: 44 };
  const makeStrip = (): { show: (key: string, y: number, draw: (g: DrawContext) => void, size?: number) => void } => {
    const c = makeCanvas(strip.w * SHARP, strip.h * SHARP);
    const g = c.getContext('2d')!;
    const texture = gl.createTexture()!;
    let last = '';
    return {
      show: (key, y, draw, size = 1) => {
        if (key !== last) {
          last = key;
          g.setTransform(1, 0, 0, 1, 0, 0);
          g.clearRect(0, 0, c.width, c.height);
          g.setTransform(SHARP, 0, 0, SHARP, (strip.w / 2) * SHARP, 0);
          draw(g as unknown as DrawContext);
          upload(c, texture);
        }
        put(texture, (-strip.w / 2) * size, y, strip.w * size, strip.h * size);
      },
    };
  };
  const tagline = makeStrip();
  const status = makeStrip();

  const { panel, pad } = glassPicture('bar', BAR.w, BAR.h, [BAR.slant, 0, BAR.w, 0, BAR.w - BAR.slant, BAR.h, 0, BAR.h], {
    line: ['#63eef0', '#f264d8'], fill: 'rgba(12, 10, 40, 0.82)', round: 2, thick: 2, glow: 8, inner: 'rgba(150, 200, 255, 0.3)',
  });
  const frameArt = upload(panel);
  const inset = 5.5;
  const blocksW = BAR.w - inset * 2 - 4;
  const blocksH = BAR.h - inset * 2;
  const blocks = upload(barBlocks(blocksW, blocksH));
  const glint = upload(glintPicture());
  const lamp = (on: boolean): WebGLTexture =>
    upload(
      bake(`lamp${on}`, 16, 16, (g) => {
        g.beginPath();
        g.arc(8, 8, 4, 0, Math.PI * 2);
        g.fillStyle = on ? '#c8fbff' : 'rgba(20, 16, 60, 0.7)';
        g.fill();
        g.strokeStyle = '#7fe6f6';
        g.lineWidth = 1.2;
        g.stroke();
      }),
    );
  const lampOn = lamp(true);
  const lampOff = lamp(false);

  const start = performance.now();
  /** The logo and car, and when each arrived (seconds) */
  let logo: { texture: WebGLTexture; h: number; at: number } | null = null;
  let car: { texture: WebGLTexture; at: number } | null = null;
  let stopped = false;
  const seconds = (): number => (performance.now() - start) / 1000;
  loadPicture(logoUrl)
    .catch(() => {
      // Lettering drawn here instead
      const c = makeCanvas(LOGO.w * SHARP, 104 * SHARP);
      const g = c.getContext('2d')!;
      g.scale(SHARP, SHARP);
      neonText(g as unknown as DrawContext, 'BEAT RACER', LOGO.w / 2, 10, 76, 'chrome', 'title', 'center');
      return c;
    })
    .then((c) => {
      if (!stopped) logo = { texture: upload(c), h: (LOGO.w * c.height) / c.width, at: seconds() };
    })
    .catch(() => {});
  loadCar(options.car, options.paint)
    .then((c) => {
      if (!stopped) car = { texture: upload(c), at: seconds() };
    })
    .catch(() => {});

  let last = start;
  let target = 0;
  let shown = 0;
  let full = false;
  let slow = 0;
  /** How far the logo has grown to its place on the title screen */
  let grown = 0;

  // Android can stop giving a worker frames as the app opens. The bar has to fill for the game to
  // start, so a timer steps in when one is late
  let raf = 0;
  let late: ReturnType<typeof setTimeout> | undefined;
  const nextFrame = (): void => {
    raf = requestAnimationFrame(frame);
    late = setTimeout(() => frame(performance.now()), LATE_MS);
  };
  const frame = (now: number): void => {
    cancelAnimationFrame(raf);
    clearTimeout(late);
    if (stopped) return;
    // A frame's timestamp can be slightly earlier than the start, so never go below zero
    const t = Math.max(0, (now - start) / 1000);
    const dt = Math.max(0, Math.min(0.1, (now - last) / 1000));
    last = now;
    // Too much for this device: fewer pixels
    slow = Math.max(0, slow + (dt > 0.024 ? 1 : -0.5));
    if (slow > 10 && rows > MIN_ROWS) {
      rows = Math.max(MIN_ROWS, Math.round(rows * 0.7));
      slow = 0;
      resize();
    }
    // The bar never fills faster than the minimum show time allows
    shown += (Math.min(target, t / MIN_SHOW) - shown) * Math.min(1, dt * 6);
    if (shown > 0.99) shown = 1;
    const beats = (t * BPM) / 60;
    const pulse = 1 - (beats % 1);

    const come = car ? Math.min(1, (t - car.at) / 0.9) : 0;
    const drive = (1 - come) ** 3 * 230;
    const sway = Math.sin(t * 1.3) * 5;
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.disable(gl.BLEND);
    scene.use();
    scene.set('size', width, SCREEN_HEIGHT);
    scene.set('px', SCREEN_HEIGHT / rows);
    scene.set('time', t);
    scene.set('beats', beats);
    scene.set('load', shown);
    scene.set('car', sway, CAR.tyres + drive);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    gl.enable(gl.BLEND);
    quads.use();
    quads.set('size', width, SCREEN_HEIGHT);
    if (car) {
      const bump = Math.floor(t * 11) % 5 === 0 ? 0.8 : 0;
      put(car.texture, sway - CAR.w / 2, CAR.tyres + drive - CAR.h * CAR.foot - bump, CAR.w, CAR.h);
    }
    if (shown > 0.9 && target >= 1) grown = Math.min(1, grown + dt / 0.45);
    const grow = grown * grown * (3 - 2 * grown);
    const size = LOGO_SMALL.size + (1 - LOGO_SMALL.size) * grow;
    const top = LOGO_SMALL.top + (LOGO.top - LOGO_SMALL.top) * grow;
    if (logo) {
      const w = LOGO.w * size;
      const h = logo.h * size;
      const show = Math.min(1, (t - logo.at) / 0.3);
      const y = top + Math.sin(t * 1.4) * 1.5;
      put(logo.texture, -w / 2, y, w, h, { alpha: show, sweep: (t - logo.at - 0.25) * 1.3 });
      for (const [u, v, at] of LOGO.glints) {
        const amount = show * Math.max(0, Math.sin(t * 2 + at + 1)) ** 3;
        const s = 74 * (0.6 + 0.4 * amount);
        put(glint, (u - 0.5) * w - s / 2, y + v * h - s / 2, s, s, { alpha: amount, light: 1 });
      }
    }
    tagline.show('tagline', top + (LOGO.tagline - LOGO.top - 6) * size, (g) => neonText(g, 'DRIVE TO THE BEAT', 0, 6, 19, 'pink', 'label', 'center'), size);

    // How far it's got
    const percent = Math.round(shown * 100);
    const doing = STEPS.find(([until]) => shown < until)![1];
    status.show(`${percent}${doing}`, BAR.y - 38, (g) => {
      neonText(g, `LOADING ${percent}%`, 0, 9, 18, 'ice', 'label', 'center');
      neonText(g, doing, BAR.w / 2 - 2, 16, 9, 'white', 'plain', 'right');
    });
    const x = -BAR.w / 2;
    put(frameArt, x - pad, BAR.y - pad, BAR.w + pad * 2, BAR.h + pad * 2);
    const lit = Math.floor(shown * BAR.blocks + 0.001);
    const lean = (BAR.slant * blocksH) / BAR.h / blocksW;
    put(blocks, x + inset + 2, BAR.y + inset, blocksW, blocksH, { part: (lit / BAR.blocks) * (1 - lean), lean, alpha: 0.9 + 0.1 * pulse });
    // Four lamps counting the beat
    for (let i = 0; i < 4; i++) {
      const on = Math.floor(beats) % 4 === i;
      put(on ? lampOn : lampOff, x + 13 + i * 15, BAR.y - 25, 16, 16);
      if (on) put(glint, x + 21 + i * 15 - 22, BAR.y - 39, 44, 44, { alpha: pulse, light: 1 });
    }

    if (!full && target >= 1 && shown >= 1) {
      full = true;
      onFull();
    }
    nextFrame();
  };
  frame(start);
  return {
    setTarget: (p) => {
      target = Math.max(target, p);
    },
    setSize: (w, r) => {
      if (w === width) return;
      width = w;
      rows = Math.max(MIN_ROWS, Math.min(rows, r));
      resize();
    },
    stop: () => {
      stopped = true;
    },
  };
}
