import {
  autoDetectRenderer,
  Buffer,
  BufferUsage,
  CanvasSource,
  Color,
  Container,
  Geometry,
  GlProgram,
  Graphics,
  ImageSource,
  Matrix,
  Mesh,
  RenderTexture,
  Shader,
  Texture,
  UniformGroup,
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
  | 'transform'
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
  /** Solid fill from 0-255 channels and 0-1 alpha, without building a colour string */
  fillRGBA(r: number, g: number, b: number, a: number): void;
  /** The 3D scene is all drawn; what follows is the HUD (see setArcadePixels) */
  endWorld(): void;
  /**
   * Whether additive ('lighter') drawing from now on is a light source that blooms. On by
   * default; turn it off for additive drawing that's just colour mixing. A number (0..1)
   * sets how strongly it blooms.
   */
  setEmissive(on: boolean | number): void;
  /** Distance fog for what's drawn next: colour 0-255, amount 0..1 (0 = none) */
  setFog(r: number, g: number, b: number, amount: number): void;
  /**
   * Screen effects for this frame: heat shimmer (0..1) in the air above the road, which
   * starts just below the horizon at `horizonY` (screen units)
   */
  setScreenFx(shimmer: number, horizonY: number, time: number, boostWarp?: number): void;
  setShockwave(x: number, y: number, radius: number, strength: number, r: number, g: number, b: number): void;
  /** Sways, blurs and tints the whole picture as if seen from under water, for this frame only: how much (0..1), and for how long it has (seconds) */
  setUnderwater(amount: number, age: number): void;
  /**
   * Bends the picture behind a chequered pane of light this frame, like looking through glass
   * blocks. The pane is `cols` x `rows` squares between two corners (screen units); nothing
   * below `clipY` bends, and `amount` is 0..1.
   */
  setGlassPane(x0: number, y0: number, x1: number, y1: number, cols: number, rows: number, clipY: number, amount: number): void;
  /** Fills a convex four-cornered shape with the current fill, without building a path */
  fillQuad(x0: number, y0: number, x1: number, y1: number, x2: number, y2: number, x3: number, y3: number): void;
  /**
   * Draws an image stretched over any four corners ([x, y] x 4), each at its own point in the
   * image ([u, v] x 4, 0..1), multiplied by a colour (0..1)
   */
  imageQuad(image: HTMLCanvasElement, corners: readonly number[], uv: readonly number[], r: number, g: number, b: number): void;
  /** Draws an image multiplied by a colour (e.g. 0xff0000 keeps only its red channel) */
  drawTinted(image: ScreenCopy | HTMLCanvasElement, tint: number, dx: number, dy: number, dw: number, dh: number): void;
  /**
   * Colour grade (e.g. night) for everything solid drawn so far this frame. What `draw` fills
   * is a map of the grade: its colour and alpha at each point are what that point is pulled
   * towards. Unlike an overlay it leaves additive light alone, so lamps, neon and stars keep
   * their full brightness. `alpha` is the grade's overall strength, for the few curved shapes
   * that can't sample the map.
   */
  gradeScene(draw: () => void, alpha: number): void;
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

const MAX_COLOURS = 4000;
/** Quads per batch: 4 vertices each, indexed with 16-bit indices */
const MAX_QUADS = 16383;
/** Atlas pages for glyphs and packed sprites */
const GLYPH_PAGE = 1024;
const SPRITE_PAGE = 2048;
/** Sprites bigger than this keep their own texture (the road sprites, 800 wide, fit) */
const PACK_MAX_W = 1024;
const PACK_MAX_H = 512;
/** Baked gradient textures: a strip for linear ones, a square for radial ones */
const LINEAR_SIZE = 256;
const RADIAL_SIZE = 128;
/** uv.x below this means "solid colour, don't sample" */
const SOLID = -1;

/**
 * Pixel-art textures. They're sampled with linear filtering, and the quad shader keeps
 * their texels sharp (antialiasing only the edges between them, see sampleTex).
 */
const crispSources = new WeakSet<TextureSource>();
function crisp<T extends TextureSource>(source: T): T {
  // ?legacy: plain nearest sampling, as before pixel-art filtering
  if (LEGACY_GFX) source.scaleMode = 'nearest';
  else crispSources.add(source);
  return source;
}

/**
 * Pictures seen at a slant and far away (the land beside the road, the sea): the GPU keeps
 * smaller copies to sample, or they'd shimmer and smear in the distance. They repeat sideways.
 */
const slantedImages = new WeakSet<HTMLCanvasElement>();
export function markSlanted(canvas: HTMLCanvasElement): void {
  if (!LEGACY_GFX) slantedImages.add(canvas);
}

/**
 * The simpler graphics path, as before antialiasing: GLSL ES 1 quad shader, nearest
 * sampling, no pixel-art maths and no MSAA. Phones and tablets get it: on mobile Chrome the
 * antialiased path (GLSL ES 3 at high precision, linear sampling, a multisampled frame) made
 * sprites and text read the wrong texture data at times, and tested fine this way.
 * In the page URL, ?legacy forces it and ?modern turns it off (for testing).
 */
const LEGACY_GFX = (() => {
  if (typeof location === 'undefined') return false;
  const params = new URLSearchParams(location.search);
  if (params.has('legacy')) return true;
  if (params.has('modern')) return false;
  return typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches;
})();

/** Textures one batch can sample (WebGL guarantees at least 8 per draw) */
const SLOTS = 8;

const QUAD_VERTEX = /* glsl */ `${LEGACY_GFX ? '' : '#version 300 es'}
in vec2 aPosition;
in vec2 aUV;
in vec4 aColor;
in float aTex;
in vec4 aFog;
out vec2 vUV;
out vec4 vColor;
out float vTex;
out vec4 vFog;
out vec2 vScreen;
uniform mat3 uProjectionMatrix;
uniform mat3 uWorldTransformMatrix;
uniform mat3 uTransformMatrix;
uniform vec2 uScreenSize;
void main(void) {
  mat3 mvp = uProjectionMatrix * uWorldTransformMatrix * uTransformMatrix;
  gl_Position = vec4((mvp * vec3(aPosition, 1.0)).xy, 0.0, 1.0);
  vUV = aUV;
  vColor = aColor;
  vTex = aTex;
  vFog = aFog;
  // Vertices are in game-screen units, so this is where on the screen (0..1) the pixel lands
  vScreen = aPosition / uScreenSize;
}`;

// GLSL ES 3.0 (textureSize, fwidth), at high precision so texel maths holds on 2048 pages
const QUAD_FRAGMENT = /* glsl */ `${LEGACY_GFX ? '' : '#version 300 es'}
in vec2 vUV;
in vec4 vColor;
in float vTex;
in vec4 vFog;
in vec2 vScreen;
${Array.from({ length: 8 }, (_, i) => `uniform sampler2D uTex${i};`).join('\n')}
uniform float uBloom;
uniform float uGrade;
uniform sampler2D uGradeMap;
uniform float uPixelAA;
out vec4 finalColor;
/**
 * Pixel art (crisp textures, sampled with linear filtering): with uPixelAA on, each texel is
 * drawn solid and only blended across its edge, over about one screen pixel, so scaled
 * sprites stay sharp without crawling. Off: snapped to the texel centre, like nearest.
 * Smooth textures (gradients, offscreen canvases) are sampled as they are.
 */
vec4 sampleTex(sampler2D s, vec2 uv, vec2 duv, vec2 dx, vec2 dy, bool crisp) {
  if (${LEGACY_GFX ? 'false' : 'crisp'}) {
    vec2 size = ${LEGACY_GFX ? 'vec2(1.0)' : 'vec2(textureSize(s, 0))'};
    vec2 p = uv * size;
    if (uPixelAA > 0.5) {
      vec2 seam = floor(p + 0.5);
      vec2 w = max(duv * size, vec2(1e-4));
      // (Smaller than a screen pixel there's nothing to keep sharp)
      p = mix(seam + clamp((p - seam) / w, -0.5, 0.5), p, step(1.0, w));
    } else {
      p = floor(p) + 0.5;
    }
    uv = p / size;
  }
  return ${LEGACY_GFX ? 'texture(s, uv)' : 'textureGrad(s, uv, dx, dy)'};
}
void main(void) {
  // Screen-pixel footprint in uv, worked out before any branching (derivatives need that)
  vec2 duv = ${LEGACY_GFX ? 'vec2(0.0)' : 'fwidth(vUV)'};
  vec2 dx = ${LEGACY_GFX ? 'vec2(0.0)' : 'dFdx(vUV)'};
  vec2 dy = ${LEGACY_GFX ? 'vec2(0.0)' : 'dFdy(vUV)'};
  bool crisp = vTex > 9.5;
  float slot = crisp ? vTex - 10.0 : vTex;
  vec4 t;
  if (vUV.x < -0.5) t = vec4(1.0);
${Array.from({ length: 8 }, (_, i) => `  else if (slot < ${i}.5) t = sampleTex(uTex${i}, vUV, duv, dx, dy, crisp);`).join('\n')}
  else t = vec4(1.0);
  vec4 c = t * vColor;
  // Light (additive) quads are flagged by a negative fog red, which also says how strongly
  // they bloom. Zero alpha makes the normal blend add them, so they share batches with solids.
  bool light = vFog.r < -0.5;
  vec3 fogColour = light ? vec3(0.0) : vFog.rgb;
  // Distance fog: towards the fog colour (premultiplied, so it keeps the shape's alpha)
  c.rgb = mix(c.rgb, fogColour * c.a, vFog.a);
  // Colour grade (night) on solid things only: towards the map's colour by its alpha.
  // The map is premultiplied, as is c.
  if (uGrade > 0.5 && !light) {
    vec4 g = texture(uGradeMap, vScreen);
    c.rgb = c.rgb * (1.0 - g.a) + g.rgb * c.a;
  }
  // Redrawn into the bloom (uBloom): lights at their bloom strength, and solid things in
  // black, so they hide the light of anything behind them.
  if (light) finalColor = vec4(c.rgb * (uBloom > 0.5 ? -vFog.r - 1.0 : 1.0), 0.0);
  else finalColor = uBloom > 0.5 ? vec4(0.0, 0.0, 0.0, c.a) : c;
}`;

const CRT_VERTEX = /* glsl */ `
in vec2 aPosition;
in vec2 aUV;
out vec2 vUV;
uniform mat3 uProjectionMatrix;
uniform mat3 uWorldTransformMatrix;
uniform mat3 uTransformMatrix;
void main(void) {
  mat3 mvp = uProjectionMatrix * uWorldTransformMatrix * uTransformMatrix;
  gl_Position = vec4((mvp * vec3(aPosition, 1.0)).xy, 0.0, 1.0);
  vUV = aUV;
}`;

/**
 * Arcade monitor look, applied to the finished frame on its way to the screen:
 * - curved glass: the picture bulges, with rounded black corners
 * - colour fringing: red and blue land slightly apart towards the edges
 * - halation: bright areas glow warmly into their surroundings, through the glass
 * - scanlines: CRT_LINES glowing lines like a real arcade monitor, thicker when bright
 * - aperture grille: fine red / green / blue stripes, like the phosphors on the glass
 * - vignette: the edges of the tube are a bit darker
 * Scanlines and the grille need enough screen pixels per game pixel to show, so they fade
 * out on small screens (uScan and uMask are set from the real screen size).
 */
const CRT_FRAGMENT = /* glsl */ `
in vec2 vUV;
uniform sampler2D uScene;
uniform vec2 uSrcSize;
uniform float uRows;
uniform float uCurve;
uniform float uScan;
uniform float uMask;
uniform float uMaskPx;
uniform float uFringe;
uniform float uGlow;
uniform float uSharp;
uniform float uVignette;
uniform sampler2D uBloom;
uniform float uBloomStrength;
uniform float uShimmer;
uniform float uHorizon;
uniform float uTime;
uniform float uBoostWarp;
uniform vec4 uPane;
uniform vec4 uPaneGrid;
uniform vec4 uShock;
uniform vec3 uShockTint;
uniform vec2 uWater;
out vec4 finalColor;

// Sharp bilinear: game pixels stay crisp squares, only their edges blend (over about one
// screen pixel), so the curved picture doesn't go jagged or blurry
vec3 scene(vec2 uv) {
  vec2 p = uv * uSrcSize;
  vec2 i = floor(p);
  vec2 f = clamp((p - i - 0.5) * uSharp + 0.5, 0.0, 1.0);
  return texture(uScene, (i + f) / uSrcSize).rgb;
}

void main(void) {
  // Curved glass: push points out more the further they are from the centre
  vec2 c = vUV - 0.5;
  vec2 uv = 0.5 + c * (1.0 + dot(c, c) * uCurve) * (1.0 - uCurve * 0.18);
  // Rounded corners and a soft edge where the picture meets the bezel
  vec2 size16 = vec2(uSrcSize.x / uSrcSize.y, 1.0);
  float radius = 0.045 * uVignette;
  vec2 corner = abs(uv - 0.5) * size16 - 0.5 * size16 + radius;
  float outside = length(max(corner, 0.0)) + min(max(corner.x, corner.y), 0.0) - radius;
  float inside = 1.0 - smoothstep(-0.005, 0.0, outside);
  if (inside <= 0.0) {
    finalColor = vec4(0.0, 0.0, 0.0, 1.0);
    return;
  }

  // Heat shimmer: the hot air over the road wobbles sideways, most just below the
  // horizon (where you look through the most of it), fading out towards the car
  if (uShimmer > 0.0) {
    float below = uv.y - uHorizon;
    float band = smoothstep(-0.03, 0.01, below) * (1.0 - smoothstep(0.02, 0.22, below));
    float wobble = sin(uv.y * 340.0 - uTime * 9.0) * 0.6 + sin(uv.y * 130.0 + uTime * 5.0) * 0.4;
    uv.x += wobble * band * uShimmer * 2.2 / uSrcSize.x;
  }

  // Under water (going through a waterfall): the whole picture swells and sways
  vec2 sway = vec2(0.0);
  if (uWater.x > 0.001) {
    float t = uWater.y;
    vec2 w = vec2(uv.x * size16.x, uv.y);
    sway = vec2(sin(w.y * 9.0 + t * 15.0) + 0.35 * sin(w.y * 19.0 - t * 21.0 + w.x * 7.0),
                cos(w.x * 8.0 - t * 13.0) + 0.35 * cos(w.x * 16.0 + t * 19.0 + w.y * 9.0)) * uWater.x;
    // (Drawn a little closer, so the edges don't show)
    uv = clamp(0.5 + (uv - 0.5) * (1.0 - 0.09 * uWater.x) + sway * vec2(0.014, 0.02), 0.001, 0.999);
  }

  // Perfect Boost momentary outer-edge distortion & focus corridor (keeps centre & road 1:1 sharp)
  float edgeRadius = 0.0;
  float boostEdge = 0.0;
  vec2 boostDir = vec2(0.0);
  if (uBoostWarp > 0.001) {
    vec2 focus = vec2(0.5, 0.6);
    vec2 rel = uv - focus;
    edgeRadius = length(vec2(rel.x * 1.15, rel.y));
    boostEdge = smoothstep(0.42, 0.76, edgeRadius) * uBoostWarp;
    boostDir = rel;
    uv = clamp(uv - rel * (boostEdge * 0.016), 0.001, 0.999);
  }

  // Pane of light across the road (checkpoint): each square magnifies what's behind it like a
  // glass block, and ripples run through the lot. The car and top HUD in front stay sharp.
  vec2 paneFringe = vec2(0.0);
  if (uPaneGrid.w > 0.001) {
    vec2 size = uPane.zw - uPane.xy;
    vec2 p = (uv - uPane.xy) / size;
    vec2 rim = smoothstep(vec2(0.0), vec2(0.012, 0.05), p) * smoothstep(vec2(0.0), vec2(0.012, 0.05), 1.0 - p);
    vec2 fromCar = abs(uv - vec2(0.5, 0.86)) - vec2(0.13, 0.13);
    float amount = uPaneGrid.w * rim.x * rim.y * step(uv.y, uPaneGrid.z)
      * smoothstep(0.0, 0.03, max(fromCar.x, fromCar.y)) * smoothstep(0.17, 0.2, uv.y);
    vec2 cell = p * uPaneGrid.xy;
    vec2 q = fract(cell) - 0.5;
    float solid = 1.0 - mod(floor(cell.x) + floor(cell.y), 2.0);
    vec2 square = size / uPaneGrid.xy;
    uv -= q * square * mix(0.22, 0.6, solid) * amount;
    vec2 ripple = vec2(sin(p.y * 24.0 - uTime * 7.0) + 0.5 * sin(p.x * 31.0 + uTime * 5.0), cos(p.x * 26.0 + uTime * 6.0));
    // (Capped, so it doesn't tear the picture apart as the pane fills the screen)
    uv += ripple * min(square * 0.07, vec2(0.004, 0.007)) * amount;
    paneFringe = vec2(min(square.x * 0.05, 0.0018) * amount, 0.0);
  }

  // Shockwave (just through a checkpoint): a ring spreading out from the car bends the picture
  // like a ripple on water, with a fainter one following it. The top of the HUD stays still.
  float shockLight = 0.0;
  if (uShock.w > 0.001) {
    vec2 rel = (uv - uShock.xy) * size16;
    float dist = max(length(rel * vec2(1.0, 1.2)), 0.001);
    float thick = 0.05 + 0.1 * uShock.z;
    float a = (dist - uShock.z) / thick;
    float b = (dist - uShock.z * 0.62) / (thick * 0.7);
    float ringA = exp(-a * a);
    float ringB = exp(-b * b) * 0.45;
    float amount = uShock.w * smoothstep(0.13, 0.24, uv.y);
    vec2 push = rel / dist / size16 * (a * ringA + b * ringB) * amount;
    uv = clamp(uv - push * 0.055, 0.001, 0.999);
    paneFringe += push * 0.012;
    shockLight = (ringA * ringA + ringB * ringB) * amount;
  }

  // Colour fringing, stronger towards the edges (crisp outer-edge RGB speed split on Perfect Boost)
  vec2 fringe = (uv - 0.5) * uFringe / uSrcSize.x + boostDir * (boostEdge * 0.004) + paneFringe + sway * 0.0012;
  vec3 col = vec3(scene(uv + fringe).r, scene(uv).g, scene(uv - fringe).b);
  if (uWater.x > 0.001) {
    // Out of focus, teal, and with light playing over it in a net of bright lines
    vec2 blur = vec2(0.0016, 0.0028) * uWater.x;
    vec3 soft = (scene(uv + blur) + scene(uv - blur) + scene(uv + blur * vec2(1.0, -1.0)) + scene(uv - blur * vec2(1.0, -1.0))) * 0.25;
    soft = soft * 0.5 + (scene(uv + vec2(blur.x * 2.2, 0.0)) + scene(uv - vec2(blur.x * 2.2, 0.0)) + scene(uv + vec2(0.0, blur.y * 2.2)) + scene(uv - vec2(0.0, blur.y * 2.2))) * 0.125;
    col = mix(col, soft, 0.8 * uWater.x);
    float lit = dot(col, vec3(0.299, 0.587, 0.114));
    col = mix(col, vec3(0.02, 0.13, 0.19) + lit * vec3(0.42, 0.9, 1.0), 0.45 * uWater.x);
    vec2 w = vec2(uv.x * size16.x, uv.y);
    float net = abs(sin(w.x * 15.0 + sway.y * 1.6 + uWater.y * 9.0) + sin(w.y * 19.0 + w.x * 6.0 + sway.x * 1.6 - uWater.y * 11.0));
    col += vec3(0.5, 0.85, 0.9) * pow(max(0.0, 1.0 - net * 1.1), 2.0) * 0.16 * uWater.x;
  }

  if (uVignette > 0.0) {
    // From here the light is added up as light (squared), not as screen values, so bright
    // parts glow and thicken the way they do on a tube
    col *= col;

    // Halation: two rings of samples, mostly of the bright parts, added back a little warm
    vec2 px = vec2(uSrcSize.y / (540.0 * uSrcSize.x), 1.0 / 540.0);
    vec3 near = scene(uv + px * vec2(2.0, 0.7)) + scene(uv - px * vec2(2.0, 0.7)) +
                scene(uv + px * vec2(-0.7, 2.0)) + scene(uv - px * vec2(-0.7, 2.0));
    vec3 far = scene(uv + px * vec2(4.5, 4.5)) + scene(uv - px * vec2(4.5, 4.5)) +
               scene(uv + px * vec2(4.5, -4.5)) + scene(uv - px * vec2(4.5, -4.5));
    vec3 halo = near * 0.14 + far * 0.11;
    col += halo * halo * halo * uGlow * vec3(1.0, 0.82, 0.74);

    // Scanlines: a glowing line with dark either side; bright ones spread until they nearly touch
    float luma = clamp(dot(col, vec3(0.299, 0.587, 0.114)), 0.0, 1.0);
    float spread = sqrt(luma);
    float width = mix(0.26, 0.48, spread);
    float d = fract(uv.y * uRows) - 0.5;
    float beam = exp(-d * d / (2.0 * width * width)) / mix(0.62, 0.84, spread);
    col *= mix(1.0, beam, uScan);

    // Aperture grille: stripes of red, green and blue
    float stripe = mod(floor(gl_FragCoord.x / uMaskPx), 3.0);
    vec3 mask = vec3(1.0 - uMask) + uMask * 3.0 * vec3(stripe < 0.5, stripe > 0.5 && stripe < 1.5, stripe > 1.5);
    col *= mask;

    // (A little brighter, for the light the lines and stripes hold back)
    col = sqrt(col * (1.0 + 0.22 * uScan));
  }

  // Bloom: light from the bright and glowing parts spilling across the glass (over the
  // scanlines, so it softens them like a real tube)
  col += texture(uBloom, uv).rgb * uBloomStrength;

  // Vignette + electric purple & blue edge pulse on Perfect Boost
  float v = 16.0 * uv.x * uv.y * (1.0 - uv.x) * (1.0 - uv.y);
  col *= mix(1.0 - 0.42 * uVignette, 1.0, pow(clamp(v, 0.0, 1.0), 0.35));
  if (boostEdge > 0.001) {
    float ang = atan(boostDir.y, boostDir.x);
    float wave = 0.5 + 0.5 * sin(ang * 2.0 - uTime * 9.0 + edgeRadius * 5.0);
    float pulse = 0.78 + 0.22 * sin(uTime * 26.0);
    vec3 neonPurple = vec3(0.64, 0.16, 1.0);
    vec3 neonBlue = vec3(0.14, 0.76, 1.0);
    vec3 edgeTint = mix(neonPurple, neonBlue, wave);
    col += edgeTint * (boostEdge * 0.62 * pulse) * (1.0 - col * 0.4);
  }

  col += uShockTint * (shockLight * 0.34) * (1.0 - col * 0.5);

  finalColor = vec4(col * inside, 1.0);
}`;

/**
 * Arcade pixels: the 3D scene on a coarse grid of about 270 rows, each pixel one flat colour out of
 * the 32,768 that machines of the time could show. It's the average of the four game pixels
 * under it: picking just one of them left outlines and small lettering speckled. Skies and
 * fades are dithered.
 */
const ARCADE_FRAGMENT = /* glsl */ `
in vec2 vUV;
uniform sampler2D uScene;
uniform vec2 uGrid;
out vec4 finalColor;
float bayer2(vec2 p) {
  // 0 2 / 3 1
  return p.x < 0.5 ? (p.y < 0.5 ? 0.0 : 3.0) : (p.y < 0.5 ? 2.0 : 1.0);
}
void main(void) {
  vec2 cell = floor(vUV * uGrid);
  vec3 col = (texture(uScene, (cell + vec2(0.25, 0.25)) / uGrid).rgb +
              texture(uScene, (cell + vec2(0.75, 0.25)) / uGrid).rgb +
              texture(uScene, (cell + vec2(0.25, 0.75)) / uGrid).rgb +
              texture(uScene, (cell + vec2(0.75, 0.75)) / uGrid).rgb) * 0.25;
  float order = bayer2(mod(cell, 2.0)) * 4.0 + bayer2(mod(floor(cell * 0.5), 2.0));
  col = floor(col * 31.0 + (order + 0.5) / 16.0) / 31.0;
  finalColor = vec4(col, 1.0);
}`;

/**
 * Bloom, part 1: what glows, at a quarter of the game's resolution. The glowing things are
 * the ones the game draws additively (neon glows, light streaks, beat stripes, laser fans,
 * tail lights), passed in as uEmissive, plus anything very bright in the frame itself
 * (the sun, headlights, white-hot highlights).
 */
const BLOOM_BRIGHT_FRAGMENT = /* glsl */ `
in vec2 vUV;
uniform sampler2D uScene;
uniform sampler2D uEmissive;
uniform vec2 uSceneTexel;
uniform float uThreshold;
out vec4 finalColor;
void main(void) {
  // Four filtered taps: the average of a 4x4 block of game pixels
  vec3 s = texture(uScene, vUV + vec2(-1.0, -1.0) * uSceneTexel).rgb +
           texture(uScene, vUV + vec2( 1.0, -1.0) * uSceneTexel).rgb +
           texture(uScene, vUV + vec2(-1.0,  1.0) * uSceneTexel).rgb +
           texture(uScene, vUV + vec2( 1.0,  1.0) * uSceneTexel).rgb;
  s *= 0.25;
  // Only near-white light sources (white building fronts and the day sky stay put)
  float luma = dot(s, vec3(0.299, 0.587, 0.114));
  s *= smoothstep(uThreshold, 1.0, luma) * 0.6;
  finalColor = vec4(texture(uEmissive, vUV).rgb + s, 1.0);
}`;

/** Bloom, part 2: a 9-tap Gaussian blur along uDir (5 filtered samples) */
const BLOOM_BLUR_FRAGMENT = /* glsl */ `
in vec2 vUV;
uniform sampler2D uSrc;
uniform vec2 uDir;
out vec4 finalColor;
void main(void) {
  vec3 c = texture(uSrc, vUV).rgb * 0.2270270270;
  c += (texture(uSrc, vUV + uDir * 1.3846153846).rgb + texture(uSrc, vUV - uDir * 1.3846153846).rgb) * 0.3162162162;
  c += (texture(uSrc, vUV + uDir * 3.2307692308).rgb + texture(uSrc, vUV - uDir * 3.2307692308).rgb) * 0.0702702703;
  finalColor = vec4(c, 1.0);
}`;

/** Full-screen quad in game units (960x540), uv 0..1 */
function screenQuad(): Geometry {
  return new Geometry({
    attributes: {
      aPosition: [0, 0, SCREEN_WIDTH, 0, SCREEN_WIDTH, SCREEN_HEIGHT, 0, SCREEN_HEIGHT],
      aUV: [0, 0, 1, 0, 1, 1, 0, 1],
    },
    indexBuffer: [0, 1, 2, 0, 2, 3],
  });
}

/** One full-screen shader pass with its own textures and uniforms */
class ScreenPass {
  readonly stage = new Container();
  readonly shader: Shader;
  constructor(name: string, fragment: string, resources: Record<string, unknown>, precision?: 'highp') {
    const glProgram = new GlProgram({ vertex: CRT_VERTEX, fragment, name, ...(precision && { preferredFragmentPrecision: precision }) });
    this.shader = new Shader({ glProgram, resources });
    this.stage.addChild(new Mesh({ geometry: screenQuad(), shader: this.shader }));
  }
}

/**
 * Bloom: the glowing parts of the frame, blurred wide at quarter resolution (two rounds of
 * horizontal + vertical blur, about 30 game pixels of spread), then added back in the
 * final pass. Five small passes, plus re-drawing the additive layers into `emissive`.
 */
class BloomPass {
  /** Additive layers re-drawn on black, at quarter resolution */
  readonly emissive: RenderTexture;
  private readonly a: RenderTexture;
  private readonly b: RenderTexture;
  private readonly brightU = new UniformGroup({
    uSceneTexel: { value: new Float32Array([1 / SCREEN_WIDTH, 1 / SCREEN_HEIGHT]), type: 'vec2<f32>' },
    uThreshold: { value: 0.9, type: 'f32' },
  });
  private readonly hU = new UniformGroup({ uDir: { value: new Float32Array([0, 0]), type: 'vec2<f32>' } });
  private readonly vU = new UniformGroup({ uDir: { value: new Float32Array([0, 0]), type: 'vec2<f32>' } });
  private readonly bright: ScreenPass;
  private readonly blurH: ScreenPass;
  private readonly blurV: ScreenPass;

  constructor(gameRes: number) {
    const make = (): RenderTexture =>
      RenderTexture.create({ width: SCREEN_WIDTH, height: SCREEN_HEIGHT, resolution: gameRes / 4, scaleMode: 'linear' });
    this.emissive = make();
    this.a = make();
    this.b = make();
    this.bright = new ScreenPass('bloom-bright', BLOOM_BRIGHT_FRAGMENT, {
      uScene: Texture.WHITE.source,
      uEmissive: this.emissive.source,
      bright: this.brightU,
    });
    this.blurH = new ScreenPass('bloom-blur-h', BLOOM_BLUR_FRAGMENT, { uSrc: this.a.source, blur: this.hU });
    this.blurV = new ScreenPass('bloom-blur-v', BLOOM_BLUR_FRAGMENT, { uSrc: this.b.source, blur: this.vU });
    const w = this.a.source.pixelWidth;
    const h = this.a.source.pixelHeight;
    this.hU.uniforms.uDir[0] = 1 / w;
    this.vU.uniforms.uDir[1] = 1 / h;
    this.hU.update();
    this.vU.update();
  }

  /** Builds the bloom from the finished frame (and `emissive`); returns it */
  run(renderer: Renderer, scene: TextureSource): TextureSource {
    const u = this.brightU.uniforms;
    u.uSceneTexel[0] = 1 / scene.pixelWidth;
    u.uSceneTexel[1] = 1 / scene.pixelHeight;
    this.brightU.update();
    if (this.bright.shader.resources.uScene !== scene) this.bright.shader.resources.uScene = scene;
    renderer.render({ container: this.bright.stage, target: this.a, clear: true });
    for (let i = 0; i < 2; i++) {
      renderer.render({ container: this.blurH.stage, target: this.b, clear: true });
      renderer.render({ container: this.blurV.stage, target: this.a, clear: true });
    }
    return this.a.source;
  }

  destroy(): void {
    for (const rt of [this.emissive, this.a, this.b]) rt.destroy(true);
  }
}

/** The final pass to the screen: CRT effect (optional) and bloom, from the finished frame */
class CrtPass {
  readonly stage = new Container();
  readonly uniforms = new UniformGroup({
    uSrcSize: { value: new Float32Array([SCREEN_WIDTH, SCREEN_HEIGHT]), type: 'vec2<f32>' },
    uRows: { value: SCREEN_HEIGHT, type: 'f32' },
    uCurve: { value: 0.11, type: 'f32' },
    uScan: { value: 0.4, type: 'f32' },
    uMask: { value: 0.2, type: 'f32' },
    uMaskPx: { value: 1, type: 'f32' },
    uFringe: { value: 1.4, type: 'f32' },
    uGlow: { value: 0.32, type: 'f32' },
    uSharp: { value: 2, type: 'f32' },
    uVignette: { value: 1, type: 'f32' },
    uBloomStrength: { value: 0, type: 'f32' },
    uShimmer: { value: 0, type: 'f32' },
    uHorizon: { value: 0.5, type: 'f32' },
    uTime: { value: 0, type: 'f32' },
    uBoostWarp: { value: 0, type: 'f32' },
    uPane: { value: new Float32Array(4), type: 'vec4<f32>' },
    uPaneGrid: { value: new Float32Array(4), type: 'vec4<f32>' },
    uShock: { value: new Float32Array(4), type: 'vec4<f32>' },
    uShockTint: { value: new Float32Array(3), type: 'vec3<f32>' },
    uWater: { value: new Float32Array(2), type: 'vec2<f32>' },
  });
  private readonly shader: Shader;

  constructor() {
    const geometry = new Geometry({
      attributes: {
        aPosition: [0, 0, SCREEN_WIDTH, 0, SCREEN_WIDTH, SCREEN_HEIGHT, 0, SCREEN_HEIGHT],
        aUV: [0, 0, 1, 0, 1, 1, 0, 1],
      },
      indexBuffer: [0, 1, 2, 0, 2, 3],
    });
    this.shader = new Shader({
      glProgram: new GlProgram({ vertex: CRT_VERTEX, fragment: CRT_FRAGMENT, name: 'crt' }),
      resources: { uScene: Texture.WHITE.source, uBloom: Texture.WHITE.source, crt: this.uniforms },
    });
    this.stage.addChild(new Mesh({ geometry, shader: this.shader }));
  }

  /**
   * `scene` is the finished frame. `outScale` is screen pixels per game pixel (logical),
   * which decides how much scanline and grille detail the screen can actually show.
   */
  prepare(
    scene: TextureSource,
    outScale: number,
    crt: boolean,
    bloom: TextureSource | null,
    fx: ScreenFx,
    pane: { rect: Float32Array; grid: Float32Array },
    rows = scene.pixelHeight,
  ): void {
    const u = this.uniforms.uniforms;
    u.uPane.set(pane.rect);
    u.uPaneGrid.set(pane.grid);
    u.uShock.set(fx.shock);
    u.uShockTint.set(fx.shockTint);
    u.uWater.set(fx.water);
    u.uShimmer = fx.shimmer;
    u.uHorizon = fx.horizon;
    u.uTime = fx.time % 1000;
    u.uBoostWarp = fx.boostWarp;
    u.uSrcSize[0] = scene.pixelWidth;
    u.uSrcSize[1] = scene.pixelHeight;
    // (Arcade pixels: one line per row of them)
    const lines = Math.min(rows, CRT_LINES);
    u.uRows = lines;
    const pxPerLine = (SCREEN_HEIGHT * outScale) / lines;
    // CRT off (bloom only): flat glass, no scanlines, grille, fringing, halation or vignette
    u.uCurve = crt ? 0.11 : 0;
    u.uScan = crt ? 0.8 * smoothstep(1.8, 3.6, pxPerLine) : 0;
    u.uMask = crt ? 0.16 * smoothstep(1.2, 2, outScale) : 0;
    u.uMaskPx = outScale >= 2.5 ? 2 : 1;
    u.uFringe = crt ? 1.4 : 0;
    u.uGlow = crt ? 0.5 : 0;
    u.uVignette = crt ? 1 : 0;
    u.uBloomStrength = bloom ? BLOOM_STRENGTH : 0;
    // Edge blend about one screen pixel wide (never softer than half a game pixel)
    // A tube's beam blurs a little more, sideways and between its lines
    u.uSharp = Math.max(crt ? 1 : 2, ((crt ? 0.6 : 1) * SCREEN_HEIGHT * outScale) / scene.pixelHeight);
    this.uniforms.update();
    const res = this.shader.resources;
    if (res.uScene !== scene) res.uScene = scene;
    const glow = bloom ?? Texture.WHITE.source;
    if (res.uBloom !== glow) res.uBloom = glow;
  }
}

interface ScreenFx {
  shimmer: number;
  horizon: number;
  time: number;
  boostWarp: number;
  /** Shockwave: centre (0..1 of the screen), radius (screen heights), strength; and its colour */
  shock: Float32Array;
  shockTint: Float32Array;
  /** Under water: how much (0..1), and for how long (seconds) */
  water: Float32Array;
}

const noFx = (): ScreenFx => ({ shimmer: 0, horizon: 0.5, time: 0, boostWarp: 0, shock: new Float32Array(4), shockTint: new Float32Array(3), water: new Float32Array(2) });
/** Screen effects all off */
const NO_FX = noFx();

/** Lines on the CRT effect's tube (an 80s arcade monitor had about 240) */
const CRT_LINES = 270;

/** How much of the blurred glow is added back */
const BLOOM_STRENGTH = 0.7;

function smoothstep(a: number, b: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

/** fillStyle set from numbers (see fillRGBA), so hot loops don't build colour strings */
class NumericFill {
  r = 0;
  g = 0;
  b = 0;
  a = 1;
}

/** Stand-in for a sprite canvas once it's been copied into a packed atlas page */
class PackedImage {
  constructor(
    readonly width: number,
    readonly height: number,
    readonly source: TextureSource,
    readonly x: number,
    readonly y: number,
  ) {}
}

/** Rows of rectangles, left to right, top to bottom */
class ShelfPacker {
  private x = 0;
  private y = 0;
  private rowH = 0;
  constructor(private readonly size: number) {}
  add(w: number, h: number): { x: number; y: number } | null {
    if (w > this.size || h > this.size) return null;
    if (this.x + w > this.size) {
      this.x = 0;
      this.y += this.rowH;
      this.rowH = 0;
    }
    if (this.y + h > this.size) return null;
    const at = { x: this.x, y: this.y };
    this.x += w;
    this.rowH = Math.max(this.rowH, h);
    return at;
  }
}

interface Glyph {
  page: GlyphPage;
  x: number;
  y: number;
  w: number;
  h: number;
  /** The glyph's origin (pen position on the baseline) inside its box */
  ox: number;
  oy: number;
  advance: number;
}

interface GlyphPage {
  canvas: HTMLCanvasElement;
  g: CanvasRenderingContext2D;
  source: CanvasSource;
  packer: ShelfPacker;
  dirty: boolean;
}

interface BakedGradient {
  source: TextureSource;
  frame: number;
}

let indexBuffer: Buffer | null = null;
/** Two triangles per quad, shared by every batch */
function quadIndices(): Buffer {
  if (!indexBuffer) {
    const data = new Uint16Array(MAX_QUADS * 6);
    for (let q = 0, v = 0, i = 0; q < MAX_QUADS; q++, v += 4) {
      data[i++] = v;
      data[i++] = v + 1;
      data[i++] = v + 2;
      data[i++] = v;
      data[i++] = v + 2;
      data[i++] = v + 3;
    }
    indexBuffer = new Buffer({ data, usage: BufferUsage.INDEX | BufferUsage.COPY_DST });
  }
  return indexBuffer;
}

/**
 * A run of quads drawn in one draw call: up to SLOTS textures (any number of solid-colour quads
 * mix in), solid and light (additive) alike. Vertices are already in screen space.
 */
class QuadBatch {
  readonly mesh: Mesh<Geometry, Shader>;
  /** Textures this batch samples, by slot */
  readonly sources: TextureSource[] = [];
  blend: BLEND_MODES = 'normal';
  readonly uniforms = new UniformGroup({
    // 1 while redrawn into the bloom (see QUAD_FRAGMENT)
    uBloom: { value: 0, type: 'f32' },
    // 1: colour graded by the grade map (see gradeScene)
    uGrade: { value: 0, type: 'f32' },
    // 1: pixel art is antialiased at texel edges (see sampleTex)
    uPixelAA: { value: 1, type: 'f32' },
    // Dynamic Hor+ viewport dimensions in logical pixels (960..1400 x 540)
    uScreenSize: { value: new Float32Array([SCREEN_WIDTH, SCREEN_HEIGHT]), type: 'vec2<f32>' },
  });
  quads = 0;
  private pos: Float32Array;
  private uv: Float32Array;
  private col: Float32Array;
  private tex: Float32Array;
  private fog: Float32Array;
  private readonly geometry: Geometry;
  private readonly shader: Shader;

  constructor(program: GlProgram) {
    const capacity = 256;
    this.pos = new Float32Array(capacity * 8);
    this.uv = new Float32Array(capacity * 8);
    this.col = new Float32Array(capacity * 16);
    this.tex = new Float32Array(capacity * 4);
    this.fog = new Float32Array(capacity * 16);
    this.geometry = new Geometry({
      attributes: {
        aPosition: { buffer: this.pos, format: 'float32x2' },
        aUV: { buffer: this.uv, format: 'float32x2' },
        aColor: { buffer: this.col, format: 'float32x4' },
        aTex: { buffer: this.tex, format: 'float32' },
        aFog: { buffer: this.fog, format: 'float32x4' },
      },
      indexBuffer: quadIndices(),
    });
    const resources: Record<string, TextureSource | UniformGroup> = { quads: this.uniforms };
    for (let i = 0; i < SLOTS; i++) resources[`uTex${i}`] = Texture.WHITE.source;
    resources.uGradeMap = Texture.WHITE.source;
    this.shader = new Shader({ glProgram: program, resources });
    this.mesh = new Mesh({ geometry: this.geometry, shader: this.shader });
  }

  reset(blend: BLEND_MODES, pixelAA: boolean): void {
    const aa = pixelAA ? 1 : 0;
    let dirty = false;
    if (this.uniforms.uniforms.uPixelAA !== aa) {
      this.uniforms.uniforms.uPixelAA = aa;
      dirty = true;
    }
    if (this.uniforms.uniforms.uGrade !== 0) {
      this.uniforms.uniforms.uGrade = 0;
      dirty = true;
    }
    const sz = this.uniforms.uniforms.uScreenSize;
    if (sz[0] !== SCREEN_WIDTH || sz[1] !== SCREEN_HEIGHT) {
      sz[0] = SCREEN_WIDTH;
      sz[1] = SCREEN_HEIGHT;
      dirty = true;
    }
    if (dirty) this.uniforms.update();
    // Unbind the grade map: this batch may draw into it this frame, and WebGL skips a draw
    // whose target is also one of its textures
    if (this.shader.resources.uGradeMap !== Texture.WHITE.source) this.shader.resources.uGradeMap = Texture.WHITE.source;
    this.quads = 0;
    this.sources.length = 0;
    this.blend = blend;
    this.mesh.blendMode = blend;
  }

  get full(): boolean {
    return this.quads >= MAX_QUADS;
  }

  /** Colour grade this batch from `map` (see PixiContext.gradeScene) */
  grade(map: TextureSource): void {
    if (this.shader.resources.uGradeMap !== map) this.shader.resources.uGradeMap = map;
    this.uniforms.uniforms.uGrade = 1;
    this.uniforms.update();
  }

  /** Whether it's being redrawn into the bloom */
  setBloom(on: boolean): void {
    this.uniforms.uniforms.uBloom = on ? 1 : 0;
    this.uniforms.update();
  }

  /** Slot for a texture in this batch (adding it if there's room), or -1 */
  slotOf(source: TextureSource): number {
    const i = this.sources.indexOf(source);
    if (i >= 0) return i;
    if (this.sources.length >= SLOTS) return -1;
    this.sources.push(source);
    return this.sources.length - 1;
  }

  /** Texture slot for the next quad pushed, and whether that texture is pixel art */
  slot = 0;
  crisp = false;
  /** Fog for the next quad pushed: colour (0..1) and amount */
  fogR = 0;
  fogG = 0;
  fogB = 0;
  fogA = 0;
  /** Next quad pushed: -1 = solid, else it's light, and how strongly it blooms (0..1) */
  light = -1;

  /** Corners in order (top-left, top-right, bottom-right, bottom-left), colour premultiplied */
  push(
    x0: number, y0: number, x1: number, y1: number, x2: number, y2: number, x3: number, y3: number,
    u0: number, v0: number, u1: number, v1: number, u2: number, v2: number, u3: number, v3: number,
    r: number, g: number, b: number, a: number,
  ): void {
    if (this.quads * 8 >= this.pos.length) this.grow();
    const p = this.quads * 8;
    const pos = this.pos;
    pos[p] = x0; pos[p + 1] = y0; pos[p + 2] = x1; pos[p + 3] = y1;
    pos[p + 4] = x2; pos[p + 5] = y2; pos[p + 6] = x3; pos[p + 7] = y3;
    const uv = this.uv;
    uv[p] = u0; uv[p + 1] = v0; uv[p + 2] = u1; uv[p + 3] = v1;
    uv[p + 4] = u2; uv[p + 5] = v2; uv[p + 6] = u3; uv[p + 7] = v3;
    const col = this.col;
    const ra = r * a;
    const ga = g * a;
    const ba = b * a;
    for (let c = this.quads * 16, k = 0; k < 4; k++, c += 4) {
      col[c] = ra; col[c + 1] = ga; col[c + 2] = ba; col[c + 3] = a;
    }
    const t = this.quads * 4;
    // Pixel art is flagged by adding 10 to the slot (see QUAD_FRAGMENT)
    const slot = this.slot + (this.crisp ? 10 : 0);
    this.tex[t] = slot; this.tex[t + 1] = slot; this.tex[t + 2] = slot; this.tex[t + 3] = slot;
    const fog = this.fog;
    // Light fades out in fog rather than turning fog-coloured, so its fog red is free to flag it
    const red = this.light < 0 ? this.fogR : -1 - this.light;
    for (let c = this.quads * 16, k = 0; k < 4; k++, c += 4) {
      fog[c] = red; fog[c + 1] = this.fogG; fog[c + 2] = this.fogB; fog[c + 3] = this.fogA;
    }
    this.quads += 1;
  }

  private grow(): void {
    const capacity = Math.min(MAX_QUADS, (this.pos.length / 8) * 2);
    const pos = new Float32Array(capacity * 8);
    const uv = new Float32Array(capacity * 8);
    const col = new Float32Array(capacity * 16);
    const tex = new Float32Array(capacity * 4);
    const fog = new Float32Array(capacity * 16);
    fog.set(this.fog);
    pos.set(this.pos);
    uv.set(this.uv);
    col.set(this.col);
    tex.set(this.tex);
    this.pos = pos;
    this.uv = uv;
    this.col = col;
    this.tex = tex;
    this.fog = fog;
    this.geometry.getBuffer('aFog').data = fog;
    this.geometry.getBuffer('aPosition').data = pos;
    this.geometry.getBuffer('aUV').data = uv;
    this.geometry.getBuffer('aColor').data = col;
    this.geometry.getBuffer('aTex').data = tex;
  }

  /** Sends this frame's quads to the GPU (only the part in use) */
  upload(): void {
    const n = this.quads;
    this.geometry.getBuffer('aPosition').setDataWithSize(this.pos, n * 8, true);
    this.geometry.getBuffer('aUV').setDataWithSize(this.uv, n * 8, true);
    this.geometry.getBuffer('aColor').setDataWithSize(this.col, n * 16, true);
    this.geometry.getBuffer('aTex').setDataWithSize(this.tex, n * 4, true);
    this.geometry.getBuffer('aFog').setDataWithSize(this.fog, n * 16, true);
    this.geometry.indexCount = n * 6;
    const resources = this.shader.resources;
    for (let i = 0; i < SLOTS; i++) {
      const source = this.sources[i] ?? Texture.WHITE.source;
      if (resources[`uTex${i}`] !== source) resources[`uTex${i}`] = source;
    }
  }
}

/**
 * Canvas-2D-style drawing on the GPU with PixiJS. Images, solid rectangles, simple
 * polygons, gradient fills and text all become quads in batches drawn with one custom
 * shader, one draw call per run of the same texture and blend mode. Curves and outlines
 * use Pixi Graphics. The frame is sent to the GPU once the current task's drawing is done
 * (a microtask), so callers draw exactly as they would on a canvas.
 */
export class PixiContext implements GpuContext {
  private readonly stage = new Container();
  private items: Container[] = [];
  private readonly program = new GlProgram({
    vertex: QUAD_VERTEX,
    fragment: QUAD_FRAGMENT,
    name: 'game-quads',
    preferredFragmentPrecision: LEGACY_GFX ? 'mediump' : 'highp',
  });
  private readonly batchPool: QuadBatch[] = [];
  private batchesUsed = 0;
  /** How many of them the GPU already has */
  private batchesSent = 0;
  private batch: QuadBatch | null = null;
  private readonly graphicsPool: Graphics[] = [];
  private graphicsUsed = 0;
  /** Graphics currently collecting shapes, and its blend mode */
  private run: Graphics | null = null;
  private runBlend: BLEND_MODES = 'normal';
  private runEmissive = 1;
  /** How strongly additive drawing blooms, 0..1 (see setEmissive) */
  private emissiveOn = 1;
  /** Additive shapes that bloom at less than full strength (0 = not at all) */
  private readonly dimEmissive = new Map<Container, number>();
  /** Each quad batch, by its mesh */
  private readonly meshBatch = new Map<Container, QuadBatch>();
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
  private readonly numeric = new NumericFill();

  private readonly sources = new WeakMap<object, TextureSource>();
  private readonly colours = new Map<string, [number, number, number, number]>();
  private readonly gradients = new Map<string, BakedGradient>();
  private readonly glyphs = new Map<string, Map<string, Glyph | null>>();
  private readonly glyphPages: GlyphPage[] = [];
  private readonly spritePages: HTMLCanvasElement[] = [];
  private readonly measure = document.createElement('canvas').getContext('2d')!;
  private frameNo = 0;
  /** Logical Hor+ viewport width (960 on 16:9, wider on ultrawide phones) */
  private viewWidth = SCREEN_WIDTH;
  /** Game resolution (1 = native logical, 0.5 = half): what the game itself is drawn at */
  private gameRes = 1;
  /** CRT pass on, and the screen's real pixels per game pixel it outputs at */
  /** Off by default; C turns it on */
  private crtOn = false;
  private outScale = 1;
  private crt: CrtPass | null = null;
  /** Off by default; L turns it on */
  private bloomOn = false;
  private bloom: BloomPass | null = null;
  /** Antialiasing: 4x MSAA on the frame plus pixel-art edge filtering (X toggles) */
  private aaOn = !LEGACY_GFX;
  /** The finished frame, before the CRT pass */
  private sceneRT: RenderTexture | null = null;
  /** Replaced render targets, freed once the next frame no longer samples them */
  private retired: RenderTexture[] = [];
  /** Colour grade map for this frame (see gradeScene), at quarter resolution, and what draws it */
  private gradeRT: RenderTexture | null = null;
  private gradeItems: Container[] = [];
  /** Curved shapes graded with a flat tint instead of the map; untinted after the frame */
  private readonly gradedShapes: Graphics[] = [];
  private screenCopies: RenderTexture[] = [];
  /** Off by default (see ARCADE_FRAGMENT) */
  private arcadeOn = false;
  /** Rows of arcade pixels, and how many screen pixels each one is across (see setArcadeGrid) */
  private arcadeRows = SCREEN_HEIGHT / 2;
  private arcadeZoom = 2;
  /** The 3D scene on its own, the same after screen effects, and what turns it into arcade pixels */
  private worldRT: RenderTexture | null = null;
  private worldFxRT: RenderTexture | null = null;
  private worldFx: CrtPass | null = null;
  private arcade: ScreenPass | null = null;
  /** This frame's scene is already in arcade pixels, screen effects included */
  private worldDone = false;
  private copiesUsed = 0;
  /** Draw calls in the last frame (quad batches + shape runs), for profiling */
  drawCalls = 0;

  private constructor(private readonly renderer: Renderer, resolution: number) {
    this.gameRes = resolution;
  }

  static async create(canvas: HTMLCanvasElement, resolution = 1): Promise<PixiContext> {
    const renderer = await autoDetectRenderer({
      canvas,
      width: SCREEN_WIDTH,
      height: SCREEN_HEIGHT,
      resolution,
      autoDensity: false, // the page's CSS sizes the canvas
      antialias: false,
      background: '#000000',
      preference: 'webgl', // the quad shader is GLSL only
      powerPreference: 'high-performance',
      // No garbage collection: Pixi would free any texture, buffer or render target unused
      // for a minute and re-upload it on next use. Biome sprite pages, spare batches and
      // glyph pages go unused that long all the time, and on mobile the re-upload showed as
      // sprites and text briefly turning to blocks. Everything here is made once and kept.
      gcActive: false,
    });
    return new PixiContext(renderer, resolution);
  }

  /** Game resolution (1 = 960x540, 0.5 = 480x270) */
  setResolution(resolution: number): void {
    if (resolution === this.gameRes) return;
    this.gameRes = resolution;
    this.dropTargets();
    this.resizeOutput();
  }

  get resolution(): number {
    return this.gameRes;
  }

  /** The arcade monitor effect (see CRT_FRAGMENT) */
  get crtEnabled(): boolean {
    return this.crtOn;
  }

  setCrt(on: boolean): void {
    if (on === this.crtOn) return;
    this.crtOn = on;
    if (this.arcadeOn) this.dropTargets(); // (the frame's size depends on it)
    this.resizeOutput();
  }

  /** Bright and glowing things bleed light into their surroundings (see BloomPass) */
  get bloomEnabled(): boolean {
    return this.bloomOn;
  }

  setBloom(on: boolean): void {
    this.bloomOn = on;
  }

  /** The 3D scene in big, flat-coloured pixels; the HUD stays sharp on top. No antialiasing or bloom */
  get arcadePixels(): boolean {
    return this.arcadeOn;
  }

  setArcadePixels(on: boolean): void {
    if (on === this.arcadeOn) return;
    this.arcadeOn = on;
    this.dropTargets();
    this.resizeOutput();
  }

  /** Arcade pixels fill the screen exactly: `rows` of them, each `zoom` of its real pixels across */
  setArcadeGrid(rows: number, zoom: number): void {
    if (rows === this.arcadeRows && zoom === this.arcadeZoom) return;
    this.arcadeRows = rows;
    this.arcadeZoom = zoom;
    if (!this.arcadeOn) return;
    this.dropTargets();
    this.resizeOutput();
  }

  /** What the whole frame, HUD included, is drawn at */
  private get frameRes(): number {
    if (!this.arcadeOn) return this.gameRes;
    // The screen's real pixels, so the HUD is sharp; phones make do with two to each arcade pixel
    return (this.arcadeRows * (LEGACY_GFX && !this.crtOn ? 2 : this.arcadeZoom)) / SCREEN_HEIGHT;
  }

  private get useAA(): boolean {
    return this.aaOn && !this.arcadeOn;
  }

  private get useBloom(): boolean {
    return this.bloomOn && !this.arcadeOn;
  }

  get antialiasEnabled(): boolean {
    return this.aaOn;
  }

  /** False on the simpler graphics path (phones and tablets), where antialiasing stays off */
  get antialiasAvailable(): boolean {
    return !LEGACY_GFX;
  }

  setAntialias(on: boolean): void {
    // The simpler graphics path keeps antialiasing off (auto-quality would turn it back on)
    if (LEGACY_GFX) on = false;
    if (on === this.aaOn) return;
    this.aaOn = on;
    // The frame's render target is made with or without multisampling. The final pass still
    // samples the old one, so it's freed after the next frame has moved off it
    if (this.sceneRT) this.retired.push(this.sceneRT);
    this.sceneRT = null;
  }

  /** Updates the dynamic Hor+ logical viewport width (e.g. 960 on 16:9 -> ~1200 on 20:9 Pixel). */
  setViewportWidth(width: number): void {
    if (width === this.viewWidth) return;
    this.viewWidth = width;
    this.dropTargets();
    this.resizeOutput(true);
  }

  /**
   * Size of the canvas on the page (CSS pixels) and the device pixel ratio. With the CRT
   * effect on, the canvas renders at the screen's real pixels (up to 4x the game) so the
   * scanlines and grille are sharp; the game itself still draws at its own resolution.
   */
  setDisplaySize(cssWidth: number, dpr: number): void {
    const scale = Math.min(4, Math.max(1, (cssWidth * dpr) / Math.max(1, this.viewWidth)));
    if (Math.abs(scale - this.outScale) < 0.01) return;
    this.outScale = scale;
    this.resizeOutput();
  }

  /** Remakes the canvas's drawing surface at its current size (after full screen settles) */
  rebuildOutput(): void {
    this.dropTargets();
    this.resizeOutput(true);
  }

  private resizeOutput(force = false): void {
    const res = this.crtOn && !this.arcadeOn ? this.outScale : this.frameRes;
    if (force || Math.abs(this.renderer.resolution - res) > 1e-6 || this.renderer.width !== this.viewWidth) {
      this.renderer.resize(this.viewWidth, SCREEN_HEIGHT, res);
    }
  }

  /** Render textures are sized for the game resolution & viewport width: make new ones after either changes */
  private dropTargets(): void {
    for (const rt of this.screenCopies) rt.destroy(true);
    this.screenCopies = [];
    this.sceneRT?.destroy(true);
    this.sceneRT = null;
    this.gradeRT?.destroy(true);
    this.gradeRT = null;
    this.worldRT?.destroy(true);
    this.worldRT = null;
    this.worldFxRT?.destroy(true);
    this.worldFxRT = null;
    this.worldFx = null;
    this.arcade = null;
    this.bloom?.destroy();
    this.bloom = null;
    this.crt = null;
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

  /** Solid fill from 0-255 channels and 0-1 alpha, without building a colour string */
  fillRGBA(r: number, g: number, b: number, a: number): void {
    const n = this.numeric;
    n.r = r / 255;
    n.g = g / 255;
    n.b = b / 255;
    n.a = a;
    this.s.fillStyle = n as unknown as string;
  }

  fillQuad(x0: number, y0: number, x1: number, y1: number, x2: number, y2: number, x3: number, y3: number): void {
    const c = this.solid(this.s.fillStyle);
    if (!c) {
      this.beginPath();
      this.moveTo(x0, y0);
      this.lineTo(x1, y1);
      this.lineTo(x2, y2);
      this.lineTo(x3, y3);
      this.closePath();
      this.fill();
      return;
    }
    const m = this.s.matrix;
    this.batchFor(null).push(
      m.a * x0 + m.c * y0 + m.tx, m.b * x0 + m.d * y0 + m.ty,
      m.a * x1 + m.c * y1 + m.tx, m.b * x1 + m.d * y1 + m.ty,
      m.a * x2 + m.c * y2 + m.tx, m.b * x2 + m.d * y2 + m.ty,
      m.a * x3 + m.c * y3 + m.tx, m.b * x3 + m.d * y3 + m.ty,
      SOLID, SOLID, SOLID, SOLID, SOLID, SOLID, SOLID, SOLID,
      c[0], c[1], c[2], c[3],
    );
  }

  setEmissive(on: boolean | number): void {
    this.emissiveOn = on === true ? 1 : on === false ? 0 : Math.max(0, Math.min(1, on));
  }

  private fog = { r: 0, g: 0, b: 0, a: 0 };
  setFog(r: number, g: number, b: number, amount: number): void {
    const f = this.fog;
    f.r = r / 255;
    f.g = g / 255;
    f.b = b / 255;
    f.a = Math.min(1, Math.max(0, amount));
  }

  /** Glass pane for the final pass: corners (0..1 of the screen), and columns, rows, clip, amount */
  private pane = { rect: new Float32Array(4), grid: new Float32Array(4) };
  setGlassPane(x0: number, y0: number, x1: number, y1: number, cols: number, rows: number, clipY: number, amount: number): void {
    this.pane.rect.set([x0 / SCREEN_WIDTH, y0 / SCREEN_HEIGHT, x1 / SCREEN_WIDTH, y1 / SCREEN_HEIGHT]);
    this.pane.grid.set([cols, rows, clipY / SCREEN_HEIGHT, amount]);
  }

  /** A ring that bends the picture, for this frame only: its centre and radius in game pixels, strength 0..1 */
  setShockwave(x: number, y: number, radius: number, strength: number, r: number, g: number, b: number): void {
    this.screenFx.shock.set([x / SCREEN_WIDTH, y / SCREEN_HEIGHT, radius / SCREEN_HEIGHT, strength]);
    this.screenFx.shockTint.set([r / 255, g / 255, b / 255]);
  }

  setUnderwater(amount: number, age: number): void {
    this.screenFx.water.set([Math.min(1, Math.max(0, amount)), age]);
  }

  private readonly screenFx = noFx();
  setScreenFx(shimmer: number, horizonY: number, time: number, boostWarp = 0): void {
    this.screenFx.shimmer = shimmer;
    this.screenFx.horizon = horizonY / SCREEN_HEIGHT;
    this.screenFx.time = time;
    this.screenFx.boostWarp = Math.max(0, Math.min(1, boostWarp));
  }

  save(): void {
    const s = this.s;
    // A numeric fill is one shared object: store its values, not the reference
    const fill = s.fillStyle instanceof NumericFill ? Object.assign(new NumericFill(), s.fillStyle) : s.fillStyle;
    this.stack.push({ ...s, fillStyle: fill, matrix: s.matrix.clone() });
  }

  restore(): void {
    const prev = this.stack.pop();
    if (!prev) return;
    if (prev.fillStyle instanceof NumericFill) {
      Object.assign(this.numeric, prev.fillStyle);
      prev.fillStyle = this.numeric as unknown as string;
    }
    this.s = prev;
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

  transform(a: number, b: number, c: number, d: number, e: number, f: number): void {
    this.prepend(a, b, c, d, e, f);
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

  // --- Colours ---------------------------------------------------------------------------

  /** CSS colour -> [r, g, b, a], all 0..1 */
  private colourOf(css: string): [number, number, number, number] {
    let c = this.colours.get(css);
    if (!c) {
      if (this.colours.size > MAX_COLOURS) this.colours.clear();
      const parsed = Color.shared.setValue(css);
      const [r, g, b, a] = parsed.toArray();
      c = [r, g, b, a];
      this.colours.set(css, c);
    }
    return c;
  }

  /** Solid fill colour (with globalAlpha applied), or null for gradients / nothing to draw */
  private solid(style: DrawState['fillStyle']): [number, number, number, number] | null {
    let r: number;
    let g: number;
    let b: number;
    let a: number;
    if (typeof style === 'string') [r, g, b, a] = this.colourOf(style);
    else if (style instanceof NumericFill) ({ r, g, b, a } = style);
    else return null;
    a *= this.s.globalAlpha;
    return a > 0 ? [r, g, b, a] : null;
  }

  // --- Quads -----------------------------------------------------------------------------

  /**
   * The batch to add a quad to (with its texture slot set): the current one unless shapes
   * came in between, the blend mode changed (solid and light share one), or it already
   * samples SLOTS other textures
   */
  private batchFor(source: TextureSource | null): QuadBatch {
    const mode = BLENDS[this.s.globalCompositeOperation] ?? 'normal';
    const blend = mode === 'add' ? 'normal' : mode;
    const light = mode === 'add' ? this.emissiveOn : -1;
    const b = this.batch;
    if (b && b.blend === blend && !b.full) {
      const slot = source ? b.slotOf(source) : 0;
      if (slot >= 0) {
        b.slot = slot;
        b.light = light;
        b.crisp = source !== null && crispSources.has(source);
        this.applyFog(b);
        return b;
      }
    }
    this.beginFrame();
    this.run = null;
    let next = this.batchPool[this.batchesUsed];
    if (!next) {
      next = new QuadBatch(this.program);
      this.batchPool.push(next);
    }
    this.batchesUsed += 1;
    // (Arcade pixels: only the HUD is smoothed to fit the screen)
    next.reset(blend, this.aaOn && (!this.arcadeOn || this.worldDone));
    next.light = light;
    this.meshBatch.set(next.mesh, next);
    next.slot = source ? next.slotOf(source) : 0;
    next.crisp = source !== null && crispSources.has(source);
    this.applyFog(next);
    this.items.push(next.mesh);
    this.batch = next;
    return next;
  }

  private applyFog(b: QuadBatch): void {
    const f = this.fog;
    b.fogR = f.r;
    b.fogG = f.g;
    b.fogB = f.b;
    b.fogA = f.a;
  }

  /** Axis-aligned rectangle (before the transform) with a uv rectangle */
  private rectQuad(
    source: TextureSource | null,
    x: number, y: number, w: number, h: number,
    u0: number, v0: number, u1: number, v1: number,
    r: number, g: number, b: number, a: number,
  ): void {
    const m = this.s.matrix;
    const x1 = x + w;
    const y1 = y + h;
    this.batchFor(source).push(
      m.a * x + m.c * y + m.tx, m.b * x + m.d * y + m.ty,
      m.a * x1 + m.c * y + m.tx, m.b * x1 + m.d * y + m.ty,
      m.a * x1 + m.c * y1 + m.tx, m.b * x1 + m.d * y1 + m.ty,
      m.a * x + m.c * y1 + m.tx, m.b * x + m.d * y1 + m.ty,
      u0, v0, u1, v0, u1, v1, u0, v1,
      r, g, b, a,
    );
  }

  // --- Shapes ----------------------------------------------------------------------------

  fillRect(x: number, y: number, w: number, h: number): void {
    if (w === 0 || h === 0) return;
    if (w < 0) { x += w; w = -w; }
    if (h < 0) { y += h; h = -h; }
    const style = this.s.fillStyle;
    const c = this.solid(style);
    if (c) {
      this.rectQuad(null, x, y, w, h, SOLID, SOLID, SOLID, SOLID, c[0], c[1], c[2], c[3]);
      return;
    }
    const m = this.s.matrix;
    this.gradientQuad(style as Gradient, [x, y, x + w, y, x + w, y + h, x, y + h], m);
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
    if (this.path.length === 0) return;
    // Triangles and convex four-sided shapes (road bands, beams) go in the quad batch
    const corners = this.simplePolygon();
    const style = this.s.fillStyle;
    if (corners) {
      const c = this.solid(style);
      const m = this.pathMatrix;
      if (c) {
        const p = transformed(corners, m);
        this.batchFor(null).push(
          p[0], p[1], p[2], p[3], p[4], p[5], p[6], p[7],
          SOLID, SOLID, SOLID, SOLID, SOLID, SOLID, SOLID, SOLID,
          c[0], c[1], c[2], c[3],
        );
        return;
      }
      if (typeof style !== 'string' && !(style instanceof NumericFill)) {
        this.gradientQuad(style as Gradient, corners, m);
        return;
      }
      return;
    }
    const fill = this.graphicsFill(style);
    if (fill) this.tracePath(this.graphics()).fill(fill);
  }

  stroke(): void {
    const style = this.strokeOf();
    if (!style || this.path.length === 0) return;
    this.tracePath(this.graphics()).stroke(style);
  }

  /**
   * The path as 4 corners (a triangle repeats its last corner) if it's a single convex
   * polygon of 3 or 4 straight sides, else null.
   */
  private simplePolygon(): number[] | null {
    const path = this.path;
    if (path.length < 3 || path.length > 6 || path[0][0] !== 0) return null;
    const pts: number[] = [];
    for (let i = 1; i < path.length; i++) {
      const op = path[i];
      if (op[0] === 2) {
        if (i !== path.length - 1) return null;
      } else if (op[0] === 1) {
        pts.push(op[1], op[2]);
      } else {
        return null;
      }
    }
    pts.unshift((path[0] as [0, number, number])[1], (path[0] as [0, number, number])[2]);
    if (pts.length === 6) pts.push(pts[4], pts[5]);
    if (pts.length !== 8) return null;
    // Convex: every turn the same way (zero-length sides are fine)
    let sign = 0;
    for (let i = 0; i < 4; i++) {
      const ax = pts[((i + 1) % 4) * 2] - pts[i * 2];
      const ay = pts[((i + 1) % 4) * 2 + 1] - pts[i * 2 + 1];
      const bx = pts[((i + 2) % 4) * 2] - pts[((i + 1) % 4) * 2];
      const by = pts[((i + 2) % 4) * 2 + 1] - pts[((i + 1) % 4) * 2 + 1];
      const cross = ax * by - ay * bx;
      if (cross === 0) continue;
      const s = cross > 0 ? 1 : -1;
      if (sign !== 0 && s !== sign) return null;
      sign = s;
    }
    return pts;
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

  /** The Graphics run to add shapes to (a new one after quads or a blend change) */
  private graphics(): Graphics {
    const blend = BLENDS[this.s.globalCompositeOperation] ?? 'normal';
    if (this.run && this.runBlend === blend && this.runEmissive === this.emissiveOn) return this.run;
    this.beginFrame();
    this.batch = null;
    let g = this.graphicsPool[this.graphicsUsed];
    if (!g) {
      g = new Graphics();
      this.graphicsPool.push(g);
    }
    this.graphicsUsed += 1;
    g.clear();
    g.blendMode = blend;
    this.items.push(g);
    if (this.emissiveOn < 1) this.dimEmissive.set(g, this.emissiveOn);
    this.run = g;
    this.runBlend = blend;
    this.runEmissive = this.emissiveOn;
    return g;
  }

  /** Pixi fill style for shapes Graphics draws (curves); gradients aren't used on those */
  private graphicsFill(style: DrawState['fillStyle']) {
    const c = this.solid(style);
    if (!c) return null;
    return { color: (Math.round(c[0] * 255) << 16) | (Math.round(c[1] * 255) << 8) | Math.round(c[2] * 255), alpha: c[3] };
  }

  private strokeOf() {
    const fill = this.graphicsFill(this.s.strokeStyle);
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
   * Fills 4 corners (before `m`) with a gradient: its colours are baked once into a small
   * texture, and each corner gets the texture position the gradient has there. Gradients
   * are linear in position, so the quad's interpolation reproduces them exactly.
   */
  private gradientQuad(g: Gradient, corners: number[], m: Matrix): void {
    if (!g || !g.stops?.length) return;
    const baked = this.bake(g);
    if (!baked) return;
    const { type, x0, y0, x1, y1, r1 } = g.geometry;
    const uv: number[] = [];
    if (type === 'linear') {
      const dx = x1 - x0;
      const dy = y1 - y0;
      const len2 = dx * dx + dy * dy || 1;
      const scale = (LINEAR_SIZE - 1) / LINEAR_SIZE;
      for (let i = 0; i < 8; i += 2) {
        const t = ((corners[i] - x0) * dx + (corners[i + 1] - y0) * dy) / len2;
        uv.push(0.5 / LINEAR_SIZE + t * scale, 0.5);
      }
    } else {
      for (let i = 0; i < 8; i += 2) {
        uv.push(0.5 + (corners[i] - x0) / (2 * r1), 0.5 + (corners[i + 1] - y0) / (2 * r1));
      }
    }
    const p = transformed(corners, m);
    const a = baked.peak * this.s.globalAlpha;
    this.batchFor(baked.source).push(
      p[0], p[1], p[2], p[3], p[4], p[5], p[6], p[7],
      uv[0], uv[1], uv[2], uv[3], uv[4], uv[5], uv[6], uv[7],
      1, 1, 1, a,
    );
  }

  /**
   * The gradient's colours as a texture, shared by all gradients with the same colours.
   * Fading ones bake at full strength and fade by alpha, so they share one texture.
   */
  private bake(g: Gradient): { source: TextureSource; peak: number } | null {
    const parsed = g.stops.map(({ offset, color }) => ({ offset, c: this.colourOf(color) }));
    let peak = 0;
    for (const p of parsed) peak = Math.max(peak, p.c[3]);
    if (peak <= 0) return null;
    const { type, r0, r1 } = g.geometry;
    const ratio = type === 'radial' ? Math.round((r0 / Math.max(1e-6, r1)) * 64) / 64 : 0;
    const stops = parsed.map(({ offset, c }) => ({
      offset,
      color: `rgba(${Math.round(c[0] * 255)}, ${Math.round(c[1] * 255)}, ${Math.round(c[2] * 255)}, ${Math.round((c[3] / peak) * 32) / 32})`,
    }));
    let key = `${type}${ratio}`;
    for (const st of stops) key += `|${st.offset}:${st.color}`;
    let baked = this.gradients.get(key);
    if (!baked) {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d')!;
      let gradient: CanvasGradient;
      if (type === 'linear') {
        canvas.width = LINEAR_SIZE;
        canvas.height = 1;
        gradient = ctx.createLinearGradient(0.5, 0, LINEAR_SIZE - 0.5, 0);
      } else {
        canvas.width = RADIAL_SIZE;
        canvas.height = RADIAL_SIZE;
        const c = RADIAL_SIZE / 2;
        gradient = ctx.createRadialGradient(c, c, ratio * c, c, c, c);
      }
      for (const st of stops) gradient.addColorStop(Math.min(1, Math.max(0, st.offset)), st.color);
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      const source = new CanvasSource({ resource: canvas, scaleMode: 'linear', addressMode: 'clamp-to-edge' });
      baked = { source, frame: this.frameNo };
      this.gradients.set(key, baked);
    }
    baked.frame = this.frameNo;
    return { source: baked.source, peak };
  }

  // --- Images ----------------------------------------------------------------------------

  drawImage(image: CanvasImageSource | ScreenCopy | PackedImage, ...args: number[]): void {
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
    this.image(image, sx, sy, sw, sh, dx, dy, dw, dh, 1, 1, 1);
  }

  drawCopy(copy: ScreenCopy, sx: number, sy: number, sw: number, sh: number, dx: number, dy: number, dw: number, dh: number): void {
    this.image(copy, sx, sy, sw, sh, dx, dy, dw, dh, 1, 1, 1);
  }

  drawTinted(image: ScreenCopy | HTMLCanvasElement, tint: number, dx: number, dy: number, dw: number, dh: number): void {
    this.image(image, 0, 0, image.width, image.height, dx, dy, dw, dh, ((tint >> 16) & 255) / 255, ((tint >> 8) & 255) / 255, (tint & 255) / 255);
  }

  imageQuad(image: HTMLCanvasElement, corners: readonly number[], uv: readonly number[], r: number, g: number, b: number): void {
    const a = this.s.globalAlpha;
    const source = a > 0 ? this.sourceOf(image) : null;
    if (!source) return;
    // Packed sprites sit somewhere on a shared page
    const packed = (image as unknown) instanceof PackedImage ? (image as unknown as PackedImage) : null;
    const u = (k: number): number => ((packed?.x ?? 0) + uv[k] * image.width) / source.width;
    const v = (k: number): number => ((packed?.y ?? 0) + uv[k] * image.height) / source.height;
    const m = this.s.matrix;
    const x = (k: number): number => m.a * corners[k] + m.c * corners[k + 1] + m.tx;
    const y = (k: number): number => m.b * corners[k] + m.d * corners[k + 1] + m.ty;
    this.batchFor(source).push(
      x(0), y(0), x(2), y(2), x(4), y(4), x(6), y(6),
      u(0), v(1), u(2), v(3), u(4), v(5), u(6), v(7),
      r, g, b, a,
    );
  }

  private image(
    image: CanvasImageSource | ScreenCopy | PackedImage,
    sx: number, sy: number, sw: number, sh: number,
    dx: number, dy: number, dw: number, dh: number,
    r: number, g: number, b: number,
  ): void {
    const a = this.s.globalAlpha;
    if (a <= 0 || sw === 0 || sh === 0) return;
    const source = this.sourceOf(image);
    if (!source) return;
    // Clip the source rectangle to the image, shrinking the destination with it
    const iw = (image as { width: number }).width;
    const ih = (image as { height: number }).height;
    const kx = dw / sw;
    const ky = dh / sh;
    if (sx < 0) { dx -= sx * kx; sw += sx; sx = 0; }
    if (sy < 0) { dy -= sy * ky; sh += sy; sy = 0; }
    if (sx + sw > iw) sw = iw - sx;
    if (sy + sh > ih) sh = ih - sy;
    if (sw <= 0 || sh <= 0) return;
    // Packed sprites sit somewhere on a shared page
    if (image instanceof PackedImage) {
      sx += image.x;
      sy += image.y;
    }
    const W = source.width;
    const H = source.height;
    this.rectQuad(source, dx, dy, sw * kx, sh * ky, sx / W, sy / H, (sx + sw) / W, (sy + sh) / H, r, g, b, a);
  }

  private sourceOf(image: CanvasImageSource | ScreenCopy | PackedImage): TextureSource | null {
    if (image instanceof PackedImage) return image.source;
    if (image instanceof ScreenCopy) return image.texture.source;
    let source = this.sources.get(image);
    if (image instanceof HTMLCanvasElement) {
      if (source && (source.pixelWidth !== image.width || source.pixelHeight !== image.height)) {
        source.destroy();
        source = undefined;
      }
      if (!source) {
        source = crisp(
          new CanvasSource({
            resource: image,
            scaleMode: 'linear',
            ...(slantedImages.has(image) && { autoGenerateMipmaps: true, maxAnisotropy: 8, addressModeU: 'repeat' }),
          }),
        );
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
        source = crisp(new ImageSource({ resource: image, scaleMode: 'linear' }));
        this.sources.set(image, source);
      }
      return source;
    }
    return null;
  }

  /**
   * Copies the sprite canvases found in `atlas` (up to PACK_MAX_W x PACK_MAX_H) onto a few big pages,
   * so scenery, cars and pickups mostly share a texture and draw in long batches. Each
   * packed canvas in `atlas` is swapped for a stand-in with the same width and height
   * (drawImage on this context understands it), which lets the originals be freed.
   * Only for images drawn through this context, never into a real 2D canvas.
   */
  packImages(atlas: object, skip: ReadonlySet<unknown> = new Set()): void {
    const found: HTMLCanvasElement[] = [];
    const seen = new Set<unknown>();
    const slanted: HTMLCanvasElement[] = [];
    const collect = (value: unknown, depth: number): void => {
      if (!value || typeof value !== 'object' || seen.has(value) || depth > 6 || skip.has(value)) return;
      seen.add(value);
      if (value instanceof HTMLCanvasElement) {
        // (These need a texture of their own, for its smaller copies)
        if (slantedImages.has(value)) slanted.push(value);
        else if (value.width > 0 && value.height > 0 && value.width <= PACK_MAX_W && value.height <= PACK_MAX_H) found.push(value);
        return;
      }
      for (const child of Object.values(value)) collect(child, depth + 1);
    };
    collect(atlas, 0);
    found.sort((a, b) => b.height - a.height || b.width - a.width);

    const placed = new Map<HTMLCanvasElement, PackedImage>();
    type Page = { canvas: HTMLCanvasElement; g: CanvasRenderingContext2D; packer: ShelfPacker; source: CanvasSource };
    let page: Page | null = null;
    const pages: Page[] = [];
    for (const canvas of found) {
      // 1px gap so neighbours never bleed in
      let at = page?.packer.add(canvas.width + 1, canvas.height + 1) ?? null;
      if (!at) {
        const pageCanvas = document.createElement('canvas');
        pageCanvas.width = SPRITE_PAGE;
        pageCanvas.height = SPRITE_PAGE;
        const g = pageCanvas.getContext('2d')!;
        const fresh: Page = {
          canvas: pageCanvas,
          g,
          packer: new ShelfPacker(SPRITE_PAGE),
          source: crisp(new CanvasSource({ resource: pageCanvas, scaleMode: 'linear' })),
        };
        pages.push(fresh);
        page = fresh;
        at = fresh.packer.add(canvas.width + 1, canvas.height + 1)!;
      }
      const current: Page = page!;
      current.g.drawImage(canvas, at.x, at.y);
      placed.set(canvas, new PackedImage(canvas.width, canvas.height, current.source, at.x, at.y));
    }
    for (const p of pages) {
      // Upload now (loading screen) rather than on first sight mid-race
      p.source.update();
      this.renderer.texture.initSource(p.source);
      this.spritePages.push(p.canvas);
    }

    for (const canvas of slanted) this.renderer.texture.initSource(this.sourceOf(canvas)!);

    // Swap the originals for their stand-ins
    const swapped = new Set<unknown>();
    const swap = (value: unknown, depth: number): void => {
      if (!value || typeof value !== 'object' || swapped.has(value) || depth > 6 || value instanceof HTMLCanvasElement) return;
      swapped.add(value);
      const obj = value as Record<string, unknown>;
      for (const key of Object.keys(obj)) {
        const child = obj[key];
        const stand = child instanceof HTMLCanvasElement ? placed.get(child) : undefined;
        if (stand) obj[key] = stand;
        else swap(child, depth + 1);
      }
    };
    swap(atlas, 0);
  }

  // --- Text ------------------------------------------------------------------------------

  measureText(text: string): TextMetrics {
    this.measure.font = this.s.font;
    return this.measure.measureText(text);
  }

  /** Text from a glyph atlas: one tinted quad per character, nothing uploaded per string */
  fillText(text: string, x: number, y: number, maxWidth?: number): void {
    if (!text) return;
    const c = this.solid(this.s.fillStyle);
    if (!c) return;
    const { font, textBaseline, textAlign } = this.s;
    const fontKey = `${font}|${textBaseline}`;
    let glyphs = this.glyphs.get(fontKey);
    if (!glyphs) {
      glyphs = new Map();
      this.glyphs.set(fontKey, glyphs);
    }
    let width = 0;
    for (const ch of text) {
      let glyph = glyphs.get(ch);
      if (glyph === undefined) {
        glyph = this.makeGlyph(ch, font, textBaseline);
        glyphs.set(ch, glyph);
      }
      width += glyph ? glyph.advance : this.advanceOf(ch, font);
    }
    const squash = maxWidth !== undefined && width > maxWidth ? maxWidth / width : 1;
    let pen =
      textAlign === 'center' ? x - (width * squash) / 2 : textAlign === 'right' || textAlign === 'end' ? x - width * squash : x;
    for (const ch of text) {
      const glyph = glyphs.get(ch);
      if (!glyph) {
        pen += this.advanceOf(ch, font) * squash;
        continue;
      }
      const src = glyph.page.source;
      const W = src.width;
      const H = src.height;
      this.rectQuad(
        src,
        pen - glyph.ox * squash, y - glyph.oy, glyph.w * squash, glyph.h,
        glyph.x / W, glyph.y / H, (glyph.x + glyph.w) / W, (glyph.y + glyph.h) / H,
        c[0], c[1], c[2], c[3],
      );
      pen += glyph.advance * squash;
    }
  }

  private advanceOf(ch: string, font: string): number {
    this.measure.font = font;
    return this.measure.measureText(ch).width;
  }

  /** Draws a character white into the glyph atlas (null for blank ones like spaces) */
  private makeGlyph(ch: string, font: string, baseline: CanvasTextBaseline): Glyph | null {
    const m = this.measure;
    m.font = font;
    m.textAlign = 'left';
    m.textBaseline = baseline;
    const metrics = m.measureText(ch);
    const left = Math.ceil(metrics.actualBoundingBoxLeft);
    const right = Math.ceil(metrics.actualBoundingBoxRight);
    const ascent = Math.ceil(metrics.actualBoundingBoxAscent);
    const descent = Math.ceil(metrics.actualBoundingBoxDescent);
    if (left + right <= 0 || ascent + descent <= 0) return null;
    const pad = 2;
    const w = left + right + pad * 2;
    const h = ascent + descent + pad * 2;
    let page = this.glyphPages[this.glyphPages.length - 1];
    let at = page?.packer.add(w + 1, h + 1) ?? null;
    if (!at) {
      const canvas = document.createElement('canvas');
      canvas.width = GLYPH_PAGE;
      canvas.height = GLYPH_PAGE;
      const g = canvas.getContext('2d')!;
      page = {
        canvas,
        g,
        source: new CanvasSource({ resource: canvas, scaleMode: 'linear' }),
        packer: new ShelfPacker(GLYPH_PAGE),
        dirty: true,
      };
      this.glyphPages.push(page);
      at = page.packer.add(w + 1, h + 1);
      if (!at) return null; // bigger than a page
    }
    const g = page.g;
    g.font = font;
    g.textAlign = 'left';
    g.textBaseline = baseline;
    g.fillStyle = '#fff';
    g.fillText(ch, at.x + pad + left, at.y + pad + ascent);
    page.dirty = true;
    return { page, x: at.x, y: at.y, w, h, ox: pad + left, oy: pad + ascent, advance: metrics.width };
  }

  // --- Screen copies (GPU-side effects) --------------------------------------------------

  gradeScene(draw: () => void, alpha: number): void {
    this.beginFrame();
    this.gradeRT ??= RenderTexture.create({
      width: SCREEN_WIDTH,
      height: SCREEN_HEIGHT,
      resolution: this.gameRes / 4,
      scaleMode: 'linear',
    });
    const map = this.gradeRT.source;
    const shade = Math.round(255 * Math.max(0, Math.min(1, 1 - alpha)));
    const tint = (shade << 16) | (shade << 8) | shade;
    for (const item of this.items) {
      if (item.blendMode !== 'normal') continue;
      const batch = this.meshBatch.get(item);
      if (batch) batch.grade(map);
      else if (item instanceof Graphics) {
        item.tint = tint;
        this.gradedShapes.push(item);
      }
    }
    // Whatever `draw` fills goes into the grade map, not the frame
    const frameItems = this.items;
    this.items = this.gradeItems;
    this.batch = null;
    this.run = null;
    this.save();
    this.s.globalCompositeOperation = 'source-over';
    this.s.globalAlpha = 1;
    this.s.matrix.identity();
    draw();
    this.restore();
    this.gradeItems = this.items;
    this.items = frameItems;
    this.batch = null;
    this.run = null;
  }

  copyScreen(): ScreenCopy {
    this.beginFrame();
    // Two textures used in turn, so a copy never draws into itself
    const index = this.copiesUsed++ % 2;
    let rt = this.screenCopies[index];
    if (!rt) {
      rt = RenderTexture.create({
        width: SCREEN_WIDTH,
        height: SCREEN_HEIGHT,
        resolution: this.gameRes,
        scaleMode: 'linear',
      });
      crisp(rt.source);
      this.screenCopies[index] = rt;
    }
    this.renderItems(rt);
    const copy = new ScreenCopy(rt);
    // The copy now stands in for everything drawn so far
    const saved = this.s.matrix.clone();
    const op = this.s.globalCompositeOperation;
    const alpha = this.s.globalAlpha;
    this.s.matrix.identity();
    this.s.globalCompositeOperation = 'source-over';
    this.s.globalAlpha = 1;
    this.rectQuad(rt.source, 0, 0, SCREEN_WIDTH, SCREEN_HEIGHT, 0, 0, 1, 1, 1, 1, 1, 1);
    this.s.matrix.copyFrom(saved);
    this.s.globalCompositeOperation = op;
    this.s.globalAlpha = alpha;
    return copy;
  }

  endWorld(): void {
    if (!this.arcadeOn) return;
    this.beginFrame();
    const perUnit = this.arcadeRows / SCREEN_HEIGHT;
    // Two by two for each arcade pixel
    const make = (): RenderTexture =>
      RenderTexture.create({ width: SCREEN_WIDTH, height: SCREEN_HEIGHT, resolution: perUnit * 2, scaleMode: 'nearest' });
    this.worldRT ??= make();
    this.renderItems(this.worldRT);
    let scene = this.worldRT.source;
    const fresh = !this.worldFx;
    // Heat shimmer, boost warp and the checkpoint's glass bend the scene before it's put on the grid
    // (and once at the start, so the first boost doesn't wait for it to be set up)
    if (this.hasScreenFx || fresh) {
      this.worldFxRT ??= make();
      this.worldFx ??= new CrtPass();
      this.worldFx.prepare(scene, 1, false, null, this.screenFx, this.pane);
      this.renderer.render({ container: this.worldFx.stage, target: this.worldFxRT, clear: true });
      this.drawCalls += 1;
      scene = this.worldFxRT.source;
    }
    this.arcade ??= new ScreenPass(
      'arcade-pixels',
      ARCADE_FRAGMENT,
      {
        uScene: scene,
        arcade: new UniformGroup({
          uGrid: { value: new Float32Array([SCREEN_WIDTH * perUnit, this.arcadeRows]), type: 'vec2<f32>' },
        }),
      },
      'highp',
    );
    if (this.arcade.shader.resources.uScene !== scene) this.arcade.shader.resources.uScene = scene;
    this.items.push(this.arcade.stage);
    this.worldDone = true;
  }

  private get hasScreenFx(): boolean {
    return this.screenFx.shimmer > 0 || this.screenFx.boostWarp > 0.001 || this.screenFx.shock[3] > 0.001 || this.screenFx.water[0] > 0.001 || this.pane.grid[3] > 0;
  }

  // --- Frames ----------------------------------------------------------------------------

  private beginFrame(): void {
    if (this.presentQueued) return;
    this.presentQueued = true;
    queueMicrotask(() => this.present());
  }

  private renderItems(target?: RenderTexture, emissive?: RenderTexture): void {
    for (const page of this.glyphPages) {
      if (page.dirty) {
        page.dirty = false;
        page.source.update();
      }
    }
    for (; this.batchesSent < this.batchesUsed; this.batchesSent++) this.batchPool[this.batchesSent].upload();
    if (this.gradeItems.length && this.gradeRT) {
      this.stage.addChild(...this.gradeItems);
      this.renderer.render({ container: this.stage, target: this.gradeRT, clear: true, clearColor: [0, 0, 0, 0] });
      this.stage.removeChildren();
      this.drawCalls += this.gradeItems.length;
      this.gradeItems = [];
    }
    this.drawCalls += this.items.length;
    if (this.items.length) this.stage.addChild(...this.items);
    this.renderer.render({ container: this.stage, target, clear: true });
    if (emissive) {
      // Again on black: the light the additive layers add is what glows. Solid things are
      // drawn too, in black, so light behind them (the sun's halo behind a hill of road, a
      // building's glow behind a nearer one) stays hidden instead of glowing through.
      for (const item of this.items) {
        const batch = this.meshBatch.get(item);
        if (item.blendMode === 'normal') {
          if (batch) batch.setBloom(true);
          else item.tint = 0x000000;
        } else if (item.blendMode === 'add') {
          const k = this.dimEmissive.get(item) ?? 1;
          item.visible = k > 0;
          item.alpha = k;
        } else item.visible = false;
      }
      this.renderer.render({ container: this.stage, target: emissive, clear: true, clearColor: [0, 0, 0, 1] });
      for (const item of this.items) {
        item.visible = true;
        const batch = this.meshBatch.get(item);
        if (batch) batch.setBloom(false);
        else {
          item.tint = 0xffffff;
          item.alpha = 1;
        }
      }
      this.drawCalls += this.items.length;
    }
    this.stage.removeChildren();
    this.dimEmissive.clear();
    for (const g of this.gradedShapes) g.tint = 0xffffff;
    this.gradedShapes.length = 0;
    this.items = [];
    this.run = null;
    this.batch = null;
  }

  /** Sends the frame to the GPU and recycles everything for the next one */
  private present(): void {
    this.presentQueued = false;
    this.drawCalls = 0;
    const bloomOn = this.useBloom;
    const fx = this.worldDone ? NO_FX : this.screenFx;
    if (this.worldDone) this.pane.grid[3] = 0;
    if (this.crtOn || bloomOn || this.useAA || (this.hasScreenFx && !this.worldDone)) {
      // Draw the frame at game resolution (4x multisampled with antialiasing on), then
      // through the final pass (CRT and / or bloom) at screen resolution
      this.sceneRT ??= RenderTexture.create({
        width: SCREEN_WIDTH,
        height: SCREEN_HEIGHT,
        resolution: this.frameRes,
        scaleMode: 'linear',
        antialias: this.useAA,
      });
      if (bloomOn) this.bloom ??= new BloomPass(this.gameRes);
      this.renderItems(this.sceneRT, bloomOn ? this.bloom!.emissive : undefined);
      const glow = bloomOn ? this.bloom!.run(this.renderer, this.sceneRT.source) : null;
      this.crt ??= new CrtPass();
      this.crt.prepare(this.sceneRT.source, this.crtOn && !this.arcadeOn ? this.outScale : this.frameRes, this.crtOn, glow, fx, this.pane, this.worldDone ? this.arcadeRows : undefined);
      this.renderer.render({ container: this.crt.stage, clear: true });
      this.drawCalls += bloomOn ? 6 : 1;
      for (const rt of this.retired) rt.destroy(true);
      this.retired.length = 0;
    } else {
      this.renderItems();
    }
    this.pane.grid[3] = 0;
    this.screenFx.shock[3] = 0;
    this.screenFx.water[0] = 0;
    this.graphicsUsed = 0;
    this.batchesUsed = 0;
    this.batchesSent = 0;
    this.worldDone = false;
    this.copiesUsed = 0;
    this.frameNo += 1;
    // Free gradient colours not used for a couple of seconds
    for (const [key, entry] of this.gradients) {
      if (this.frameNo - entry.frame > 120) {
        entry.source.destroy();
        this.gradients.delete(key);
      }
    }
  }
}

/** Corners (x, y pairs) through a matrix */
function transformed(p: number[], m: Matrix): number[] {
  const out = new Array<number>(p.length);
  for (let i = 0; i < p.length; i += 2) {
    out[i] = m.a * p[i] + m.c * p[i + 1] + m.tx;
    out[i + 1] = m.b * p[i] + m.d * p[i + 1] + m.ty;
  }
  return out;
}
