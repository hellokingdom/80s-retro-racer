import {
  autoDetectRenderer,
  CanvasSource,
  Color,
  Container,
  FillGradient,
  Graphics,
  ImageSource,
  Matrix,
  Rectangle,
  RenderTexture,
  Sprite,
  Texture,
} from 'pixi.js';
import type { BLEND_MODES, Renderer, TextureSource } from 'pixi.js';
import { SCREEN_HEIGHT, SCREEN_WIDTH } from './constants';

/**
 * The part of the Canvas 2D API the game draws with. A real CanvasRenderingContext2D fits
 * it too, so drawing helpers typed with it work on offscreen canvases as well.
 */
export type DrawContext = Pick<
  CanvasRenderingContext2D,
  | 'fillStyle'
  | 'strokeStyle'
  | 'globalAlpha'
  | 'globalCompositeOperation'
  | 'lineWidth'
  | 'lineCap'
  | 'lineJoin'
  | 'font'
  | 'textAlign'
  | 'textBaseline'
  | 'imageSmoothingEnabled'
  | 'save'
  | 'restore'
  | 'translate'
  | 'rotate'
  | 'scale'
  | 'setTransform'
  | 'fillRect'
  | 'strokeRect'
  | 'beginPath'
  | 'moveTo'
  | 'lineTo'
  | 'closePath'
  | 'arc'
  | 'ellipse'
  | 'fill'
  | 'stroke'
  | 'drawImage'
  | 'fillText'
  | 'measureText'
  | 'createLinearGradient'
  | 'createRadialGradient'
>;

/** A copy of what's been drawn so far this frame; draw it with drawImage or drawTinted */
export class ScreenCopy {
  readonly width = SCREEN_WIDTH;
  readonly height = SCREEN_HEIGHT;
  constructor(readonly texture: Texture) {}
}

/** Extra GPU-only drawing on top of the Canvas 2D subset */
export interface GpuContext extends DrawContext {
  /** Everything drawn so far this frame, as an image (for screen-space effects) */
  copyScreen(): ScreenCopy;
  /** Draws part of a screen copy, like drawImage's 9-argument form */
  drawCopy(copy: ScreenCopy, sx: number, sy: number, sw: number, sh: number, dx: number, dy: number, dw: number, dh: number): void;
  /** Draws an image multiplied by a colour (e.g. 0xff0000 keeps only its red channel) */
  drawTinted(image: ScreenCopy | HTMLCanvasElement, tint: number, dx: number, dy: number, dw: number, dh: number): void;
}

/** Canvases redrawn after they were first drawn; their GPU copy re-uploads next time */
const changedCanvases = new WeakSet<HTMLCanvasElement>();
/** Call after redrawing an offscreen canvas that has been drawn to the game screen before */
export function canvasChanged(canvas: HTMLCanvasElement): void {
  changedCanvases.add(canvas);
}

const BLENDS: Partial<Record<GlobalCompositeOperation, BLEND_MODES>> = {
  'source-over': 'normal',
  lighter: 'add',
  multiply: 'multiply',
  screen: 'screen',
  'destination-out': 'erase',
};

type PathOp =
  | [0, number, number] // moveTo
  | [1, number, number] // lineTo
  | [2] // closePath
  | [3, number, number, number, number, number, boolean] // arc
  | [4, number, number, number, number]; // ellipse

interface Gradient extends CanvasGradient {
  geometry: { type: 'linear' | 'radial'; x0: number; y0: number; x1: number; y1: number; r0: number; r1: number };
  stops: Array<{ offset: number; color: string }>;
}

/** Width of baked gradient textures */
const GRADIENT_SIZE = 256;

interface TextEntry {
  texture: Texture;
  /** Where the text's anchor point (x, y in fillText) sits inside the texture */
  ox: number;
  oy: number;
  width: number;
}

interface DrawState {
  fillStyle: string | CanvasGradient | CanvasPattern;
  strokeStyle: string | CanvasGradient | CanvasPattern;
  globalAlpha: number;
  globalCompositeOperation: GlobalCompositeOperation;
  lineWidth: number;
  lineCap: CanvasLineCap;
  lineJoin: CanvasLineJoin;
  font: string;
  textAlign: CanvasTextAlign;
  textBaseline: CanvasTextBaseline;
  imageSmoothingEnabled: boolean;
  matrix: Matrix;
}

const MAX_TEXT_ENTRIES = 1500;
const MAX_FRAMES_PER_IMAGE = 4000;
const MAX_COLOURS = 4000;

/**
 * Canvas-2D-style drawing on the GPU with PixiJS. Each draw call becomes a pooled Pixi
 * object (a Graphics run for shapes, a Sprite for images and text) in draw order. The frame
 * is sent to the GPU in one go once the current task's drawing is done (a microtask), so
 * callers draw exactly as they would on a canvas.
 */
export class PixiContext implements GpuContext {
  private readonly stage = new Container();
  private items: Container[] = [];
  private readonly graphicsPool: Graphics[] = [];
  private graphicsUsed = 0;
  private readonly spritePool: Array<{ sprite: Sprite }> = [];
  private spritesUsed = 0;
  /** Graphics currently collecting shapes, and its blend mode */
  private run: Graphics | null = null;
  private runBlend: BLEND_MODES = 'normal';
  private presentQueued = false;

  private s: DrawState = {
    fillStyle: '#000',
    strokeStyle: '#000',
    globalAlpha: 1,
    globalCompositeOperation: 'source-over',
    lineWidth: 1,
    lineCap: 'butt',
    lineJoin: 'miter',
    font: '10px sans-serif',
    textAlign: 'start',
    textBaseline: 'alphabetic',
    imageSmoothingEnabled: true,
    matrix: new Matrix(),
  };
  private readonly stack: DrawState[] = [];
  private path: PathOp[] = [];
  private pathMatrix = new Matrix();

  private readonly sources = new WeakMap<object, TextureSource>();
  private readonly frames = new WeakMap<TextureSource, Map<string, Texture>>();
  private readonly colours = new Map<string, [number, number]>();
  private readonly gradients = new Map<string, { fill: FillGradient; frame: number }>();
  private readonly texts = new Map<string, TextEntry>();
  private readonly measure = document.createElement('canvas').getContext('2d')!;
  private frameNo = 0;
  private screenCopies: RenderTexture[] = [];
  private copiesUsed = 0;
  private readonly tmp = new Matrix();

  private constructor(private readonly renderer: Renderer) {}

  static async create(canvas: HTMLCanvasElement, resolution = 1): Promise<PixiContext> {
    const renderer = await autoDetectRenderer({
      canvas,
      width: SCREEN_WIDTH,
      height: SCREEN_HEIGHT,
      resolution,
      autoDensity: false, // the page's CSS sizes the canvas
      antialias: false,
      background: '#000000',
      preference: 'webgl',
      powerPreference: 'high-performance',
    });
    return new PixiContext(renderer);
  }

  /** Backing-store scale (1 = 960x540) */
  setResolution(resolution: number): void {
    this.renderer.resize(SCREEN_WIDTH, SCREEN_HEIGHT, resolution);
    for (const rt of this.screenCopies) rt.destroy(true);
    this.screenCopies = [];
  }

  // --- State -----------------------------------------------------------------------------

  get fillStyle() { return this.s.fillStyle; }
  set fillStyle(v) { this.s.fillStyle = v; }
  get strokeStyle() { return this.s.strokeStyle; }
  set strokeStyle(v) { this.s.strokeStyle = v; }
  get globalAlpha() { return this.s.globalAlpha; }
  set globalAlpha(v) { this.s.globalAlpha = v; }
  get globalCompositeOperation() { return this.s.globalCompositeOperation; }
  set globalCompositeOperation(v) { this.s.globalCompositeOperation = v; }
  get lineWidth() { return this.s.lineWidth; }
  set lineWidth(v) { this.s.lineWidth = v; }
  get lineCap() { return this.s.lineCap; }
  set lineCap(v) { this.s.lineCap = v; }
  get lineJoin() { return this.s.lineJoin; }
  set lineJoin(v) { this.s.lineJoin = v; }
  get font() { return this.s.font; }
  set font(v) { this.s.font = v; }
  get textAlign() { return this.s.textAlign; }
  set textAlign(v) { this.s.textAlign = v; }
  get textBaseline() { return this.s.textBaseline; }
  set textBaseline(v) { this.s.textBaseline = v; }
  get imageSmoothingEnabled() { return this.s.imageSmoothingEnabled; }
  set imageSmoothingEnabled(v) { this.s.imageSmoothingEnabled = v; }

  save(): void {
    this.stack.push({ ...this.s, matrix: this.s.matrix.clone() });
  }

  restore(): void {
    const prev = this.stack.pop();
    if (prev) this.s = prev;
  }

  translate(x: number, y: number): void {
    this.prepend(1, 0, 0, 1, x, y);
  }

  rotate(angle: number): void {
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    this.prepend(c, s, -s, c, 0, 0);
  }

  scale(x: number, y: number): void {
    this.prepend(x, 0, 0, y, 0, 0);
  }

  setTransform(a?: number | DOMMatrix2DInit, b?: number, c?: number, d?: number, e?: number, f?: number): void {
    if (typeof a === 'number') this.s.matrix.set(a, b!, c!, d!, e!, f!);
    else this.s.matrix.set(1, 0, 0, 1, 0, 0);
  }

  /** current = current x [a b c d e f] (what canvas transform calls do) */
  private prepend(a: number, b: number, c: number, d: number, e: number, f: number): void {
    const m = this.s.matrix;
    const na = m.a * a + m.c * b;
    const nb = m.b * a + m.d * b;
    const nc = m.a * c + m.c * d;
    const nd = m.b * c + m.d * d;
    const ntx = m.a * e + m.c * f + m.tx;
    const nty = m.b * e + m.d * f + m.ty;
    m.set(na, nb, nc, nd, ntx, nty);
  }

  // --- Shapes ----------------------------------------------------------------------------

  fillRect(x: number, y: number, w: number, h: number): void {
    if (w === 0 || h === 0) return;
    const fill = this.s.fillStyle;
    if (typeof fill === 'string') {
      // Solid colour: a stretched white pixel, tinted. Batches with the images and needs
      // no shape building, which matters for the hundreds of 1px ground rows per frame
      const [color, alpha] = this.colourOf(fill);
      const a = alpha * this.s.globalAlpha;
      if (a <= 0) return;
      const { sprite } = this.nextSprite();
      if (sprite.texture !== Texture.WHITE) sprite.texture = Texture.WHITE;
      this.place(sprite, Math.min(x, x + w), Math.min(y, y + h), Math.abs(w), Math.abs(h), color);
      sprite.alpha = a;
      return;
    }
    const style = this.fillOf(fill);
    if (!style) return;
    const g = this.graphics();
    const m = this.s.matrix;
    g.beginPath();
    g.setTransform(m.a, m.b, m.c, m.d, m.tx, m.ty);
    g.rect(Math.min(x, x + w), Math.min(y, y + h), Math.abs(w), Math.abs(h));
    g.fill(style);
  }

  strokeRect(x: number, y: number, w: number, h: number): void {
    const style = this.strokeOf();
    if (!style) return;
    const g = this.graphics();
    const m = this.s.matrix;
    g.beginPath();
    g.setTransform(m.a, m.b, m.c, m.d, m.tx, m.ty);
    g.rect(x, y, w, h);
    g.stroke(style);
  }

  beginPath(): void {
    this.path = [];
    this.pathMatrix.copyFrom(this.s.matrix);
  }

  moveTo(x: number, y: number): void {
    if (this.path.length === 0) this.pathMatrix.copyFrom(this.s.matrix);
    this.path.push([0, x, y]);
  }

  lineTo(x: number, y: number): void {
    this.path.push([1, x, y]);
  }

  closePath(): void {
    this.path.push([2]);
  }

  arc(x: number, y: number, r: number, start: number, end: number, ccw = false): void {
    if (this.path.length === 0) this.pathMatrix.copyFrom(this.s.matrix);
    this.path.push([3, x, y, r, start, end, ccw]);
  }

  ellipse(x: number, y: number, rx: number, ry: number): void {
    if (this.path.length === 0) this.pathMatrix.copyFrom(this.s.matrix);
    this.path.push([4, x, y, rx, ry]);
  }

  fill(): void {
    const style = this.fillOf(this.s.fillStyle);
    if (!style || this.path.length === 0) return;
    this.tracePath(this.graphics()).fill(style);
  }

  stroke(): void {
    const style = this.strokeOf();
    if (!style || this.path.length === 0) return;
    this.tracePath(this.graphics()).stroke(style);
  }

  private tracePath(g: Graphics): Graphics {
    const m = this.pathMatrix;
    g.beginPath();
    g.setTransform(m.a, m.b, m.c, m.d, m.tx, m.ty);
    for (const op of this.path) {
      switch (op[0]) {
        case 0: g.moveTo(op[1], op[2]); break;
        case 1: g.lineTo(op[1], op[2]); break;
        case 2: g.closePath(); break;
        case 3: g.arc(op[1], op[2], op[3], op[4], op[5], op[6]); break;
        case 4: g.ellipse(op[1], op[2], op[3], op[4]); break;
      }
    }
    return g;
  }

  /** The Graphics run to add shapes to (a new one after an image or a blend change) */
  private graphics(): Graphics {
    const blend = BLENDS[this.s.globalCompositeOperation] ?? 'normal';
    if (this.run && this.runBlend === blend) return this.run;
    this.beginFrame();
    let g = this.graphicsPool[this.graphicsUsed];
    if (!g) {
      g = new Graphics();
      this.graphicsPool.push(g);
    }
    this.graphicsUsed += 1;
    g.clear();
    g.blendMode = blend;
    this.items.push(g);
    this.run = g;
    this.runBlend = blend;
    return g;
  }

  private colourOf(css: string): [number, number] {
    let c = this.colours.get(css);
    if (!c) {
      if (this.colours.size > MAX_COLOURS) this.colours.clear();
      const parsed = Color.shared.setValue(css);
      c = [parsed.toNumber(), parsed.alpha];
      this.colours.set(css, c);
    }
    return c;
  }

  private fillOf(style: DrawState['fillStyle']) {
    const a = this.s.globalAlpha;
    if (typeof style === 'string') {
      const [color, alpha] = this.colourOf(style);
      return alpha * a > 0 ? { color, alpha: alpha * a } : null;
    }
    const gradient = this.gradientOf(style as Gradient);
    return gradient ? { fill: gradient.fill, alpha: a * gradient.alpha } : null;
  }

  private strokeOf() {
    const fill = this.fillOf(this.s.strokeStyle);
    if (!fill) return null;
    return { ...fill, width: this.s.lineWidth, cap: this.s.lineCap, join: this.s.lineJoin };
  }

  // --- Gradients -------------------------------------------------------------------------

  createLinearGradient(x0: number, y0: number, x1: number, y1: number): CanvasGradient {
    return this.makeGradient({ type: 'linear', x0, y0, x1, y1, r0: 0, r1: 0 });
  }

  /** Concentric radial gradients only (all the game uses) */
  createRadialGradient(x0: number, y0: number, r0: number, _x1: number, _y1: number, r1: number): CanvasGradient {
    return this.makeGradient({ type: 'radial', x0, y0, x1: x0, y1: y0, r0, r1 });
  }

  private makeGradient(geometry: Gradient['geometry']): Gradient {
    const stops: Gradient['stops'] = [];
    return {
      geometry,
      stops,
      addColorStop(offset: number, color: string) {
        stops.push({ offset, color });
      },
    };
  }

  /**
   * A Pixi gradient bakes its colours into a texture. Bake once per set of colours (alpha
   * rounded so fading ones reuse a few textures) and place it per use, since the game
   * makes new gradients every frame at moving positions.
   */
  private gradientOf(g: Gradient): { fill: FillGradient; alpha: number } | null {
    if (!g || !g.stops) return null;
    const { type, x0, y0, x1, y1, r0, r1 } = g.geometry;
    // Fading gradients: bake at full strength and fade with the fill's alpha instead
    const parsed = g.stops.map(({ offset, color }) => [offset, ...this.colourOf(color)] as const);
    const peak = Math.max(...parsed.map((p) => p[2]));
    if (peak <= 0) return null;
    const stops = parsed.map(([offset, rgb, alpha]) => ({
      offset,
      color: `rgba(${rgb >> 16}, ${(rgb >> 8) & 255}, ${rgb & 255}, ${Math.round((alpha / peak) * 32) / 32})`,
    }));
    const ratio = type === 'radial' ? Math.round((r0 / Math.max(1e-6, r1)) * 64) / 64 : 0;
    const key = `${type}${ratio}|${stops.map((st) => `${st.offset}:${st.color}`).join('|')}`;
    let baked = this.gradients.get(key);
    if (baked) {
      baked.frame = this.frameNo;
    } else {
      const size = GRADIENT_SIZE;
      const fill =
        type === 'linear'
          ? new FillGradient({ type: 'linear', start: { x: 0, y: 0 }, end: { x: size, y: 0 }, colorStops: stops, textureSpace: 'global', textureSize: size })
          : new FillGradient({ type: 'radial', center: { x: size / 2, y: size / 2 }, innerRadius: (ratio * size) / 2, outerCenter: { x: size / 2, y: size / 2 }, outerRadius: size / 2, colorStops: stops, textureSpace: 'global', textureSize: size });
      fill.buildGradient();
      baked = { fill, frame: this.frameNo };
      this.gradients.set(key, baked);
    }
    // Same baked texture, own placement: maps texture pixels to this gradient's position
    const use = Object.create(baked.fill) as FillGradient;
    const m = new Matrix();
    if (type === 'linear') {
      const dx = x1 - x0;
      const dy = y1 - y0;
      m.scale(Math.hypot(dx, dy) / GRADIENT_SIZE, 1);
      m.rotate(Math.atan2(dy, dx));
      m.translate(x0, y0);
    } else {
      m.scale((r1 * 2) / GRADIENT_SIZE, (r1 * 2) / GRADIENT_SIZE);
      m.translate(x0 - r1, y0 - r1);
    }
    use.transform = m;
    return { fill: use, alpha: peak };
  }

  // --- Images ----------------------------------------------------------------------------

  drawImage(image: CanvasImageSource | ScreenCopy, ...args: number[]): void {
    let sx = 0;
    let sy = 0;
    let sw: number;
    let sh: number;
    let dx: number;
    let dy: number;
    let dw: number;
    let dh: number;
    const iw = (image as { width: number }).width;
    const ih = (image as { height: number }).height;
    if (!iw || !ih) return;
    if (args.length >= 8) {
      [sx, sy, sw, sh, dx, dy, dw, dh] = args;
    } else {
      sw = iw;
      sh = ih;
      dx = args[0];
      dy = args[1];
      dw = args.length >= 4 ? args[2] : iw;
      dh = args.length >= 4 ? args[3] : ih;
    }
    this.image(image, sx, sy, sw, sh, dx, dy, dw, dh, 0xffffff);
  }

  drawCopy(copy: ScreenCopy, sx: number, sy: number, sw: number, sh: number, dx: number, dy: number, dw: number, dh: number): void {
    this.image(copy, sx, sy, sw, sh, dx, dy, dw, dh, 0xffffff);
  }

  drawTinted(image: ScreenCopy | HTMLCanvasElement, tint: number, dx: number, dy: number, dw: number, dh: number): void {
    this.image(image, 0, 0, image.width, image.height, dx, dy, dw, dh, tint);
  }

  private image(
    image: CanvasImageSource | ScreenCopy,
    sx: number, sy: number, sw: number, sh: number,
    dx: number, dy: number, dw: number, dh: number,
    tint: number,
  ): void {
    const source = this.sourceOf(image);
    if (!source || this.s.globalAlpha <= 0) return;
    // Clip the source rectangle to the image, shrinking the destination with it
    const W = source.width;
    const H = source.height;
    const kx = dw / sw;
    const ky = dh / sh;
    if (sx < 0) { dx -= sx * kx; sw += sx; sx = 0; }
    if (sy < 0) { dy -= sy * ky; sh += sy; sy = 0; }
    if (sx + sw > W) sw = W - sx;
    if (sy + sh > H) sh = H - sy;
    if (sw <= 0 || sh <= 0) return;

    const { sprite } = this.nextSprite();
    const texture = this.frameOf(source, sx, sy, sw, sh);
    if (sprite.texture !== texture) sprite.texture = texture;
    this.place(sprite, dx, dy, kx, ky, tint);
  }

  /**
   * A texture for part of an image, kept for reuse: the same parts get drawn every frame
   * (whole sprites, and the road sprite's rows), so this mostly hits
   */
  private frameOf(source: TextureSource, sx: number, sy: number, sw: number, sh: number): Texture {
    let frames = this.frames.get(source);
    if (!frames) {
      frames = new Map();
      this.frames.set(source, frames);
    }
    const key = `${sx},${sy},${sw},${sh}`;
    let texture = frames.get(key);
    if (!texture) {
      if (frames.size > MAX_FRAMES_PER_IMAGE) {
        for (const t of frames.values()) t.destroy(false);
        frames.clear();
      }
      texture = new Texture({ source, frame: new Rectangle(sx, sy, sw, sh) });
      frames.set(key, texture);
    }
    return texture;
  }

  private sourceOf(image: CanvasImageSource | ScreenCopy): TextureSource | null {
    if (image instanceof ScreenCopy) return image.texture.source;
    let source = this.sources.get(image);
    if (image instanceof HTMLCanvasElement) {
      if (source && (source.pixelWidth !== image.width || source.pixelHeight !== image.height)) {
        source.destroy();
        source = undefined;
      }
      if (!source) {
        source = new CanvasSource({ resource: image, scaleMode: 'nearest' });
        this.sources.set(image, source);
        changedCanvases.delete(image);
      } else if (changedCanvases.has(image)) {
        changedCanvases.delete(image);
        source.update();
      }
      return source;
    }
    if (image instanceof HTMLImageElement) {
      if (!image.complete) return null;
      if (!source) {
        source = new ImageSource({ resource: image, scaleMode: 'nearest' });
        this.sources.set(image, source);
      }
      return source;
    }
    return null;
  }

  private nextSprite(): { sprite: Sprite } {
    this.beginFrame();
    this.run = null; // shapes after this go in a new run, on top
    let slot = this.spritePool[this.spritesUsed];
    if (!slot) {
      slot = { sprite: new Sprite() };
      this.spritePool.push(slot);
    }
    this.spritesUsed += 1;
    this.items.push(slot.sprite);
    return slot;
  }

  /** Sprite at (x, y) scaled by (kx, ky), through the current transform */
  private place(sprite: Sprite, x: number, y: number, kx: number, ky: number, tint: number): void {
    const m = this.s.matrix;
    const t = this.tmp;
    t.set(m.a * kx, m.b * kx, m.c * ky, m.d * ky, m.a * x + m.c * y + m.tx, m.b * x + m.d * y + m.ty);
    sprite.setFromMatrix(t);
    sprite.alpha = this.s.globalAlpha;
    sprite.tint = tint;
    sprite.blendMode = BLENDS[this.s.globalCompositeOperation] ?? 'normal';
  }

  // --- Text ------------------------------------------------------------------------------

  measureText(text: string): TextMetrics {
    this.measure.font = this.s.font;
    return this.measure.measureText(text);
  }

  /** Text is drawn white once into a small texture and tinted to the fill colour */
  fillText(text: string, x: number, y: number, maxWidth?: number): void {
    if (!text || typeof this.s.fillStyle !== 'string') return;
    const [color, alpha] = this.colourOf(this.s.fillStyle);
    if (alpha * this.s.globalAlpha <= 0) return;
    const entry = this.textOf(text);
    const squash = maxWidth !== undefined && entry.width > maxWidth ? maxWidth / entry.width : 1;
    const { sprite } = this.nextSprite();
    sprite.texture = entry.texture;
    // Anchor: scale around the text's own x so maxWidth squashes it in place
    this.place(sprite, x - entry.ox * squash, y - entry.oy, squash, 1, color);
    sprite.alpha = alpha * this.s.globalAlpha;
  }

  private textOf(text: string): TextEntry {
    const { font, textAlign, textBaseline } = this.s;
    const key = `${font}|${textAlign}|${textBaseline}|${text}`;
    const hit = this.texts.get(key);
    if (hit) {
      // Most recently used last, for eviction
      this.texts.delete(key);
      this.texts.set(key, hit);
      return hit;
    }
    this.measure.font = font;
    const width = this.measure.measureText(text).width;
    const px = Number(/(\d+(?:\.\d+)?)px/.exec(font)?.[1] ?? 16);
    const pad = 4;
    const canvas = document.createElement('canvas');
    canvas.width = Math.ceil(width) + pad * 2;
    canvas.height = Math.ceil(px * 2.8) + pad * 2;
    const g = canvas.getContext('2d')!;
    const ox =
      textAlign === 'center' ? pad + width / 2 : textAlign === 'right' || textAlign === 'end' ? pad + width : pad;
    const oy = pad + Math.ceil(px * 1.4);
    g.font = font;
    g.textAlign = textAlign;
    g.textBaseline = textBaseline;
    g.fillStyle = '#fff';
    g.fillText(text, ox, oy);
    const texture = new Texture({ source: new CanvasSource({ resource: canvas }) });
    const entry = { texture, ox, oy, width };
    this.texts.set(key, entry);
    return entry;
  }

  // --- Screen copies (GPU-side effects) --------------------------------------------------

  copyScreen(): ScreenCopy {
    this.beginFrame();
    // Two textures used in turn, so a copy never draws into itself
    const index = this.copiesUsed++ % 2;
    let rt = this.screenCopies[index];
    if (!rt) {
      rt = RenderTexture.create({
        width: SCREEN_WIDTH,
        height: SCREEN_HEIGHT,
        resolution: this.renderer.resolution,
        scaleMode: 'nearest',
      });
      this.screenCopies[index] = rt;
    }
    this.renderItems(rt);
    const copy = new ScreenCopy(rt);
    // The copy now stands in for everything drawn so far
    const { sprite } = this.nextSprite();
    sprite.texture = rt;
    sprite.setFromMatrix(this.tmp.identity());
    sprite.alpha = 1;
    sprite.tint = 0xffffff;
    sprite.blendMode = 'normal';
    return copy;
  }

  // --- Frames ----------------------------------------------------------------------------

  private beginFrame(): void {
    if (this.presentQueued) return;
    this.presentQueued = true;
    queueMicrotask(() => this.present());
  }

  private renderItems(target?: RenderTexture): void {
    if (this.items.length) this.stage.addChild(...this.items);
    this.renderer.render({ container: this.stage, target, clear: true });
    this.stage.removeChildren();
    this.items = [];
    this.run = null;
  }

  /** Sends the frame to the GPU and recycles everything for the next one */
  private present(): void {
    this.presentQueued = false;
    this.renderItems();
    this.graphicsUsed = 0;
    this.spritesUsed = 0;
    this.copiesUsed = 0;
    this.frameNo += 1;
    // Free gradients not used for a couple of frames, and the oldest text
    for (const [key, entry] of this.gradients) {
      if (this.frameNo - entry.frame > 120) {
        entry.fill.destroy();
        this.gradients.delete(key);
      }
    }
    while (this.texts.size > MAX_TEXT_ENTRIES) {
      const [key, entry] = this.texts.entries().next().value as [string, TextEntry];
      entry.texture.destroy(true);
      this.texts.delete(key);
    }
  }
}
