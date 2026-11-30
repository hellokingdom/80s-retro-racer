import type { CollectibleKind, RoadsideSpriteKind, SpriteAtlas } from '../types';
import { AUTUMN_TREE_KINDS, ROAD_SPRITE_WIDTH_RATIO, SCREEN_WIDTH } from '../engine/constants';
import { buildCarSpriteSet, buildWhiteCarSpriteSet, TRAFFIC_CAR_CAM_Z } from './carSprite';
import { buildGreenPorscheSpriteSet } from './porscheSprite';

function createCanvas(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not acquire 2D rendering context for sprite generation');
  }
  ctx.imageSmoothingEnabled = false;
  return [canvas, ctx];
}

function fillPoly(
  ctx: CanvasRenderingContext2D,
  points: ReadonlyArray<[number, number]>,
  color: string,
): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(Math.round(points[0][0]), Math.round(points[0][1]));
  for (let i = 1; i < points.length; i++) {
    ctx.lineTo(Math.round(points[i][0]), Math.round(points[i][1]));
  }
  ctx.closePath();
  ctx.fill();
}

/**
 * Generates a tileable cross-section road sprite (light or dark stripe band).
 * The renderer slices 1px horizontal strips from this sprite and shifts/scales
 * each strip to produce the classic undulating 80s raster road.
 */
function createRoadSprite(isLight: boolean): HTMLCanvasElement {
  const width = 800;
  const height = 64;
  const [canvas, ctx] = createCanvas(width, height);

  const totalUnits = ROAD_SPRITE_WIDTH_RATIO * 2;
  const shoulderUnits = ROAD_SPRITE_WIDTH_RATIO - 1;
  const roadLeft = Math.round((shoulderUnits / totalUnits) * width);
  const roadRight = width - roadLeft;
  const roadWidth = roadRight - roadLeft;
  const rumbleWidth = Math.round(roadWidth * 0.085);

  ctx.clearRect(0, 0, width, height);

  // Subtle shoulder dirt strip
  ctx.fillStyle = isLight ? '#55415f' : '#43334c';
  ctx.fillRect(
    roadLeft - Math.round(rumbleWidth * 1.15),
    0,
    roadWidth + Math.round(rumbleWidth * 2.3),
    height,
  );

  // Classic red & white arcade rumble strips
  ctx.fillStyle = isLight ? '#ff3355' : '#f7f5ff';
  ctx.fillRect(roadLeft - rumbleWidth, 0, rumbleWidth, height);
  ctx.fillRect(roadRight, 0, rumbleWidth, height);

  // Asphalt surface
  ctx.fillStyle = isLight ? '#4b465c' : '#403b50';
  ctx.fillRect(roadLeft, 0, roadWidth, height);

  // Subtle asphalt grain
  for (let y = 0; y < height; y++) {
    for (let i = 0; i < 40; i++) {
      const hash = ((y * 73 + i * 197 + (isLight ? 11 : 53)) % 997) / 997;
      const gx = roadLeft + Math.floor(hash * (roadWidth - 6));
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.09)';
      ctx.fillRect(gx, y, 5, 1);
    }
  }

  // Crisp outer white road edge lines
  ctx.fillStyle = '#e7e4f8';
  ctx.fillRect(roadLeft + 6, 0, 8, height);
  ctx.fillRect(roadRight - 14, 0, 8, height);

  // Dashed lane dividers
  if (isLight) {
    ctx.fillStyle = '#ffe96b';
    const lane1 = Math.round(roadLeft + roadWidth / 3);
    const lane2 = Math.round(roadLeft + (roadWidth * 2) / 3);
    ctx.fillRect(lane1 - 4, 0, 8, height);
    ctx.fillRect(lane2 - 4, 0, 8, height);
  }

  return canvas;
}

/**
 * A leafy clump instead of a smooth circle: a ragged outline of pointed leaf tufts, a few
 * of them hanging lower at the bottom edge, so crowns read as foliage, not clouds.
 */
function fillLeafClump(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  color: string,
): void {
  const tufts = Math.max(8, Math.round(r * 0.45));
  const pts: Array<[number, number]> = [];
  for (let i = 0; i < tufts * 2; i++) {
    const a = (i / (tufts * 2)) * Math.PI * 2;
    // Deterministic jitter so every copy of a sprite is the same
    const n = Math.abs(Math.sin(cx * 12.9898 + cy * 78.233 + i * 37.719) * 43758.5453) % 1;
    const tip = i % 2 === 0;
    let rad = r * (tip ? 0.98 + n * 0.1 : 0.86 + n * 0.08);
    // Tufts droop a little on the underside
    if (tip && Math.sin(a) > 0.35) rad *= 1.05;
    pts.push([cx + Math.cos(a) * rad, cy + Math.sin(a) * rad * 0.92]);
  }
  fillPoly(ctx, pts, color);
}

/** Seamless horizontally-wrapping distant synthwave mountain range */
function createMountainsSprite(): HTMLCanvasElement {
  const width = SCREEN_WIDTH;
  const height = 148;
  const [canvas, ctx] = createCanvas(width, height);

  // Jagged ridge lines: midpoint displacement on a wrapping array (so the range tiles),
  // joined with straight lines so the peaks come out sharp and angular
  const makeRidge = (seed: number, amp: number, base: number): ((x: number) => number) => {
    const N = 64;
    let s = seed;
    const rnd = (): number => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
    const h = new Array<number>(N).fill(0);
    for (let i = 0; i < N; i += 16) h[i] = rnd();
    let disp = 0.5;
    for (let step = 8; step >= 1; step /= 2) {
      for (let i = 0; i < N; i += step * 2) {
        const a = h[i];
        const b = h[(i + step * 2) % N];
        h[i + step] = (a + b) / 2 + (rnd() - 0.5) * 2 * disp;
      }
      disp *= 0.72;
    }
    // Ridged: fold the values so every summit is a sharp point and every valley a sharp notch
    for (let i = 0; i < N; i++) h[i] = 1 - Math.abs(h[i] * 2 - 1);
    const lo = Math.min(...h);
    const hi = Math.max(...h);
    return (x: number): number => {
      const f = ((x / width) * N) % N;
      const i = Math.floor(f);
      const v = h[i] + (h[(i + 1) % N] - h[i]) * (f - i);
      return Math.round(base - ((v - lo) / (hi - lo)) * amp);
    };
  };
  const backRidge = makeRidge(7, 96, height - 18);
  const frontRidge = makeRidge(31, 70, height - 6);

  ctx.fillStyle = '#3c1659';
  ctx.beginPath();
  ctx.moveTo(0, height);
  for (let x = 0; x <= width; x += 2) {
    ctx.lineTo(x, backRidge(x));
  }
  ctx.lineTo(width, height);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#250e42';
  ctx.beginPath();
  ctx.moveTo(0, height);
  for (let x = 0; x <= width; x += 2) {
    ctx.lineTo(x, frontRidge(x));
  }
  ctx.lineTo(width, height);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#ff4fa3';
  for (let x = 0; x < width; x += 2) {
    const y = frontRidge(x);
    ctx.fillRect(x, y, 2, 2);
  }

  return canvas;
}

/** Seamless closer parallax hills + distant coastal skyline silhouettes */
function createHillsSprite(): HTMLCanvasElement {
  const width = SCREEN_WIDTH;
  const height = 88;
  const [canvas, ctx] = createCanvas(width, height);

  ctx.fillStyle = '#141736';
  ctx.beginPath();
  ctx.moveTo(0, height);
  for (let x = 0; x <= width; x += 2) {
    const t = (x / width) * Math.PI * 2;
    const y = Math.round(height - 24 - Math.sin(t * 3) * 16 - Math.cos(t * 7) * 8);
    ctx.lineTo(x, y);
  }
  ctx.lineTo(width, height);
  ctx.closePath();
  ctx.fill();

  for (let i = 0; i < 20; i++) {
    const bx = Math.round((i / 20) * width + ((i * 29) % 19));
    const bw = 14 + ((i * 11) % 18);
    const bh = 18 + ((i * 23) % 34);
    const by = height - bh;
    ctx.fillStyle = '#0d1029';
    ctx.fillRect(bx, by, bw, bh);

    ctx.fillStyle = i % 2 === 0 ? '#2cf6ff' : '#ff4fa3';
    for (let wy = by + 4; wy < height - 5; wy += 5) {
      for (let wx = bx + 3; wx < bx + bw - 3; wx += 5) {
        if ((wx + wy + i) % 3 !== 0) {
          ctx.fillRect(wx, wy, 2, 2);
        }
      }
    }
  }

  return canvas;
}

interface PalmVariantConfig {
  width: number;
  height: number;
  baseX: number;
  leanX: number;
  curvePower: number;
  crownTilt: number;
}

/**
 * Towering double-height OutRun-style coastal palm tree sprite generator
 * supporting upright, arched, and dramatic road-overhanging silhouettes.
 * `flip = false` leans rightward (for the LEFT side of the road overhanging inward).
 * `flip = true` leans leftward (for the RIGHT side of the road overhanging inward).
 */
function createPalmSprite(flip: boolean, cfg: PalmVariantConfig): HTMLCanvasElement {
  const { width, height, baseX, leanX, curvePower, crownTilt } = cfg;
  const [canvas, ctx] = createCanvas(width, height);

  if (flip) {
    ctx.translate(width, 0);
    ctx.scale(-1, 1);
  }

  // Soaring, gracefully curved segmented palm trunk
  const crownY = 48;
  const trunkSpan = height - crownY - 6;
  const segments = Math.round(trunkSpan / 4.8);
  let tipX = baseX;
  let tipY = crownY;

  for (let i = 0; i < segments; i++) {
    const t = i / (segments - 1);
    // Smooth outward-curving arc that bends more strongly toward the upper trunk
    const bend = Math.sin(t * Math.PI * 0.52) ** curvePower;
    const x = Math.round(baseX + bend * leanX);
    const y = Math.round(height - 6 - t * trunkSpan);
    const w = Math.max(5, Math.round(13.5 - t * 8));

    ctx.fillStyle = '#331c14';
    ctx.fillRect(x - 1, y, w + 2, 6);
    ctx.fillStyle = i % 2 === 0 ? '#8c5638' : '#693d26';
    ctx.fillRect(x, y, w, 5);
    ctx.fillStyle = '#b3754f';
    ctx.fillRect(x + 1, y, Math.max(2, Math.floor(w * 0.35)), 4);

    if (i === segments - 1) {
      tipX = x + Math.round(w / 2);
      tipY = y;
    }
  }

  // Coconuts tucked under the crown
  const cx = tipX;
  const cy = tipY;
  ctx.fillStyle = '#472515';
  ctx.fillRect(cx - 6, cy + 2, 6, 6);
  ctx.fillRect(cx + 1, cy + 3, 6, 6);
  ctx.fillRect(cx - 2, cy + 6, 6, 6);

  // Sweeping layered palm fronds radiating from the tilted crown
  const fronds: Array<[number, number, number, string]> = [
    [-44, -8 - crownTilt * 4, 20, '#0d6e4a'],
    [-48, 10 - crownTilt * 3, 22, '#179e65'],
    [-36, 26 - crownTilt * 2, 20, '#127d52'],
    [-28, -28 - crownTilt * 2, 17, '#24cf80'],
    [-4 + crownTilt * 8, -36, 15, '#34e890'],
    [22 + crownTilt * 6, -28 + crownTilt * 4, 18, '#24cf80'],
    [40 + crownTilt * 6, -12 + crownTilt * 6, 21, '#179e65'],
    [44 + crownTilt * 4, 10 + crownTilt * 8, 24, '#127d52'],
    [28 + crownTilt * 4, 28 + crownTilt * 6, 21, '#0d6e4a'],
  ];

  for (const [dx, dy, droop, color] of fronds) {
    ctx.fillStyle = color;
    for (let s = 0; s <= 17; s++) {
      const t = s / 17;
      const fx = Math.round(cx + dx * t);
      const fy = Math.round(cy + dy * t + t * t * droop);
      const thickness = Math.max(2, Math.round((1 - t * 0.78) * 7));
      ctx.fillRect(fx, fy, thickness + 3, thickness);
      if (s > 3 && s % 2 === 0) {
        ctx.fillRect(fx, fy + thickness, 2, Math.max(2, Math.round((1 - t) * 6)));
      }
    }
  }

  return canvas;
}

/** Towering tiered coastal pine / cypress tree sprite */
function createPineSprite(): HTMLCanvasElement {
  const width = 72;
  const height = 160;
  const [canvas, ctx] = createCanvas(width, height);

  // Tall sturdy trunk
  ctx.fillStyle = '#361d14';
  ctx.fillRect(30, 118, 12, 42);
  ctx.fillStyle = '#5c3324';
  ctx.fillRect(32, 118, 8, 42);
  ctx.fillStyle = '#7d4935';
  ctx.fillRect(33, 118, 3, 42);

  // Six lush evergreen tiers soaring high into the sky
  const tiers = [
    { y: 124, halfW: 32, h: 28 },
    { y: 102, halfW: 28, h: 27 },
    { y: 81, halfW: 24, h: 26 },
    { y: 61, halfW: 20, h: 25 },
    { y: 42, halfW: 15, h: 24 },
    { y: 24, halfW: 10, h: 22 },
  ];

  for (const tier of tiers) {
    fillPoly(
      ctx,
      [
        [36, tier.y - tier.h],
        [36 + tier.halfW, tier.y],
        [36 - tier.halfW, tier.y],
      ],
      '#094235',
    );
    fillPoly(
      ctx,
      [
        [36, tier.y - tier.h + 2],
        [36 + tier.halfW - 4, tier.y - 2],
        [36 - tier.halfW + 3, tier.y - 2],
      ],
      '#127557',
    );
    fillPoly(
      ctx,
      [
        [36, tier.y - tier.h + 2],
        [36 + Math.round(tier.halfW * 0.45), tier.y - 6],
        [36 - Math.round(tier.halfW * 0.55), tier.y - 5],
      ],
      '#26bd80',
    );
  }

  return canvas;
}

/** Slender Mediterranean / Miami coastal cypress tree */
function createCypressSprite(): HTMLCanvasElement {
  const width = 44;
  const height = 196;
  const [canvas, ctx] = createCanvas(width, height);

  // Trunk
  ctx.fillStyle = '#381e15';
  ctx.fillRect(18, 162, 8, 34);
  ctx.fillStyle = '#5e3424';
  ctx.fillRect(20, 162, 4, 34);

  // Tall tapered columnar evergreen crown
  const clusters: Array<[number, number, number, number]> = [
    [22, 152, 16, 18],
    [22, 128, 15, 22],
    [22, 100, 13, 24],
    [22, 72, 11, 24],
    [22, 46, 8, 22],
    [22, 24, 5, 18],
  ];

  for (const [cx, cy, rx, ry] of clusters) {
    ctx.fillStyle = '#073b32';
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#0f614e';
    ctx.beginPath();
    ctx.ellipse(cx - 2, cy - 2, Math.max(2, rx - 3), Math.max(4, ry - 3), 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#1f9c73';
    ctx.beginPath();
    ctx.ellipse(cx - 4, cy - 5, Math.max(1, rx * 0.45), Math.max(3, ry * 0.55), 0, 0, Math.PI * 2);
    ctx.fill();
  }

  return canvas;
}

/** Vibrant Miami flowering jacaranda / bougainvillea canopy tree */
function createJacarandaSprite(): HTMLCanvasElement {
  const width = 124;
  const height = 156;
  const [canvas, ctx] = createCanvas(width, height);

  // Forked woody trunk & branches
  ctx.fillStyle = '#3b211a';
  ctx.fillRect(55, 86, 14, 70);
  ctx.fillStyle = '#63382b';
  ctx.fillRect(57, 86, 6, 70);
  fillPoly(ctx, [[56, 100], [34, 72], [41, 68], [62, 92]], '#4a2920');
  fillPoly(ctx, [[68, 100], [90, 72], [83, 68], [62, 92]], '#4a2920');

  // Deep shadow canopy base
  const shadowBlobs: Array<[number, number, number]> = [
    [32, 66, 26],
    [92, 66, 26],
    [62, 48, 34],
    [42, 44, 24],
    [82, 44, 24],
  ];
  ctx.fillStyle = '#5c1452';
  for (const [x, y, r] of shadowBlobs) {
    fillLeafClump(ctx, x, y, r, ctx.fillStyle);
  }

  // Lush midtone magenta/violet foliage
  const midBlobs: Array<[number, number, number]> = [
    [34, 60, 22],
    [88, 60, 22],
    [62, 42, 30],
    [44, 38, 20],
    [80, 38, 20],
  ];
  ctx.fillStyle = '#b82585';
  for (const [x, y, r] of midBlobs) {
    fillLeafClump(ctx, x, y, r, ctx.fillStyle);
  }

  // Sunlit bright pink/lavender blossom clusters
  const topBlobs: Array<[number, number, number, string]> = [
    [58, 30, 18, '#ff4fa8'],
    [38, 42, 14, '#ff4fa8'],
    [80, 42, 14, '#e63d97'],
    [52, 24, 10, '#ff9ad0'],
    [72, 32, 9, '#ff9ad0'],
    [34, 52, 9, '#ff73bd'],
  ];
  for (const [x, y, r, color] of topBlobs) {
    ctx.fillStyle = color;
    fillLeafClump(ctx, x, y, r, ctx.fillStyle);
  }

  return canvas;
}

/** Broad leafy tropical banyan / coastal shade tree */
function createBanyanSprite(): HTMLCanvasElement {
  const width = 136;
  const height = 164;
  const [canvas, ctx] = createCanvas(width, height);

  // Broad gnarled trunk + hanging aerial roots
  ctx.fillStyle = '#3b2218';
  ctx.fillRect(58, 86, 20, 78);
  ctx.fillStyle = '#69402e';
  ctx.fillRect(61, 86, 8, 78);
  // Aerial roots
  ctx.fillStyle = '#4f2f22';
  ctx.fillRect(42, 82, 3, 74);
  ctx.fillRect(49, 88, 3, 66);
  ctx.fillRect(88, 84, 3, 72);
  ctx.fillRect(94, 90, 2, 62);

  // Wide umbrella canopy layers
  const layers: Array<[number, number, number, string]> = [
    [34, 72, 28, '#094537'],
    [102, 72, 28, '#094537'],
    [68, 58, 38, '#094537'],
    [36, 65, 24, '#117554'],
    [100, 65, 24, '#117554'],
    [68, 48, 34, '#168c62'],
    [48, 42, 22, '#24b87a'],
    [88, 44, 20, '#1fa36c'],
    [66, 32, 22, '#34d68c'],
    [54, 30, 12, '#6df0a8'],
  ];
  for (const [x, y, r, color] of layers) {
    ctx.fillStyle = color;
    fillLeafClump(ctx, x, y, r, ctx.fillStyle);
  }

  return canvas;
}

/** A recolour: hue turn in degrees, then saturation and lightness multipliers */
type Tint = [hue: number, sat: number, light: number, greensOnly?: boolean];

/** Copy of a sprite with every pixel's colour shifted (alpha kept). Done once at startup. */
function tintSprite(src: HTMLCanvasElement, [hue, sat, light, greensOnly]: Tint): HTMLCanvasElement {
  const [canvas, ctx] = createCanvas(src.width, src.height);
  ctx.drawImage(src, 0, 0);
  const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] === 0) continue;
    const r = d[i] / 255, g = d[i + 1] / 255, b = d[i + 2] / 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    let l = (max + min) / 2;
    const c = max - min;
    let h = 0, sl = 0;
    if (c > 0) {
      sl = c / (1 - Math.abs(2 * l - 1));
      h = max === r ? ((g - b) / c + 6) % 6 : max === g ? (b - r) / c + 2 : (r - g) / c + 4;
      h *= 60;
    }
    // Leaves only: trunks, flowers and outlines keep their colour
    if (greensOnly && !(c > 0.05 && h >= 70 && h <= 200)) continue;
    h = (h + hue + 360) % 360;
    sl = Math.min(1, sl * sat);
    l = Math.min(1, l * light);
    const c2 = (1 - Math.abs(2 * l - 1)) * sl;
    const x = c2 * (1 - Math.abs(((h / 60) % 2) - 1));
    const m = l - c2 / 2;
    const [r2, g2, b2] = h < 60 ? [c2, x, 0] : h < 120 ? [x, c2, 0] : h < 180 ? [0, c2, x] : h < 240 ? [0, x, c2] : h < 300 ? [x, 0, c2] : [c2, 0, x];
    d[i] = Math.round((r2 + m) * 255);
    d[i + 1] = Math.round((g2 + m) * 255);
    d[i + 2] = Math.round((b2 + m) * 255);
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

const NO_TINT: Tint = [0, 1, 1];
/** Recolours for the other props: how far each kind may drift and still look right */
/** Trees only change shade: a little lighter, darker or warmer or cooler green (leaves only) */
const GREEN_SHADES: Tint[] = [NO_TINT, [8, 1.05, 1.08, true], [-8, 1, 0.92, true], [14, 0.9, 1, true], [-14, 1.1, 0.88, true]];
/** The Autumn Roads set: leaves turn gold, orange and red (leaves only) */
const AUTUMN_LEAVES: Tint[] = [[-100, 1.05, 1.1, true], [-122, 1.1, 1, true], [-142, 1.1, 0.95, true], [-132, 1, 0.85, true], [-112, 0.95, 1.05, true]];
const TREE_TINTS = GREEN_SHADES;
/** Flowering and autumn trees: shades of their own colour */
const BLOSSOM_TINTS: Tint[] = [NO_TINT, [6, 1, 1.1], [-6, 1.05, 0.92], [10, 0.9, 1.05], [-10, 1, 0.88]];
const AUTUMN_TINTS: Tint[] = [NO_TINT, [-6, 1, 1.08], [6, 1.05, 0.93], [10, 0.95, 1.05], [-10, 1, 0.9]];
const SAND_TINTS: Tint[] = [NO_TINT, [-12, 1, 1.05], [10, 0.9, 1.1], [-22, 1.1, 0.95]];
const STONE_TINTS: Tint[] = [NO_TINT, [10, 0.7, 1.05], [-15, 0.8, 0.92], [25, 0.6, 1]];
const BRIGHT_TINTS: Tint[] = [NO_TINT, [60, 1, 1], [120, 1, 1], [180, 1, 1], [240, 1, 1], [300, 1, 1]];
const PROP_TINTS: Partial<Record<RoadsideSpriteKind, Tint[]>> = {
  palmLeftUpright: TREE_TINTS, palmRightUpright: TREE_TINTS, palmLeftArch: TREE_TINTS,
  palmRightArch: TREE_TINTS, palmLeftOverhang: TREE_TINTS, palmRightOverhang: TREE_TINTS,
  royalPalm: TREE_TINTS, fanPalm: TREE_TINTS, pine: TREE_TINTS, cypress: TREE_TINTS,
  banyan: TREE_TINTS, umbrellaPine: TREE_TINTS, bush: TREE_TINTS, joshuaTree: TREE_TINTS,
  cactus: TREE_TINTS, dryShrub: SAND_TINTS, birch: TREE_TINTS, jacaranda: BLOSSOM_TINTS,
  autumnMaple: AUTUMN_TINTS, mesa: SAND_TINTS, seaRock: STONE_TINTS, rubble: STONE_TINTS,
  ruinColumn: STONE_TINTS, ruinColumnBroken: STONE_TINTS, ruinArch: STONE_TINTS, obelisk: STONE_TINTS,
  ruinStatue: STONE_TINTS, ruinTemple: STONE_TINTS, ruinPyramid: STONE_TINTS, ruinWall: STONE_TINTS,
  ruinFallenColumn: STONE_TINTS, ruinMonolith: STONE_TINTS,
  beachHutPink: BRIGHT_TINTS, beachHutMint: BRIGHT_TINTS, tikiBar: BRIGHT_TINTS,
  beachUmbrella: BRIGHT_TINTS, surfboards: BRIGHT_TINTS, volleyballNet: BRIGHT_TINTS,
  lifeguardTower: BRIGHT_TINTS, billboardTurbo: BRIGHT_TINTS, billboardSynth: BRIGHT_TINTS,
  billboardBeach: BRIGHT_TINTS, neonSignArcade: BRIGHT_TINTS, neonSignDisco: BRIGHT_TINTS,
};

/**
 * Night glow for buildings: while a building sprite is drawn, its lit windows are noted here
 * (see glowRect), then baked into a second sprite of soft halos. At night the renderer draws
 * that one over the building additively, so the glow costs one extra drawImage per building.
 */
interface GlowRect { x: number; y: number; w: number; h: number; colour: string }
let glowSink: GlowRect[] | null = null;
function glowRect(x: number, y: number, w: number, h: number, colour: string): void {
  glowSink?.push({ x, y, w, h, colour });
}

/** Soft halos and bright cores for the noted lit windows, on a transparent sprite the size of the building */
function bakeGlow(width: number, height: number, rects: GlowRect[]): HTMLCanvasElement {
  const [canvas, ctx] = createCanvas(width, height);
  for (const r of rects) {
    const cx = r.x + r.w / 2;
    const cy = r.y + r.h / 2;
    const reach = Math.max(r.w, r.h) * 1.1 + 4;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(Math.max(r.w / reach, 0.6) * 1.1, Math.max(r.h / reach, 0.6) * 1.1);
    const halo = ctx.createRadialGradient(0, 0, 0, 0, 0, reach);
    halo.addColorStop(0, r.colour);
    halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.globalAlpha = 0.75;
    ctx.fillStyle = halo;
    ctx.fillRect(-reach, -reach, reach * 2, reach * 2);
    ctx.restore();
    ctx.globalAlpha = 1;
    ctx.fillStyle = r.colour;
    ctx.fillRect(r.x, r.y, r.w, r.h);
  }
  return canvas;
}

/** Which windows are lit, by pattern: gives each building its own look (0..WINDOW_PATTERNS-1) */
const WINDOW_PATTERNS = 7;
function windowLit(pattern: number, row: number, col: number): boolean {
  const h = Math.abs(Math.sin((row * 12.9898 + col * 78.233) * 3.1) * 43758.5453) % 1;
  switch (pattern % WINDOW_PATTERNS) {
    case 1: return (row + col) % 2 === 0; // checkerboard
    case 2: return col % 2 === 0; // lit columns
    case 3: return row % 2 === 0; // lit floors
    case 4: return h > 0.18; // nearly all lit
    case 5: return h > 0.62; // sparse, late at night
    case 6: return (row + col) % 3 !== 0; // diagonal gaps
    default: return (row * 5 + col) % 3 !== 0;
  }
}

interface HotelStyle {
  body: string; wing: string; crown: string; fin: string; shade: string; lobby: string;
  neonA: string; neonB: string; lit: string; glint: string; dark: string; darkGlint: string;
  name: string; pattern: number;
}
const HOTEL_STYLES: HotelStyle[] = [
  { body: '#f2b8c9', wing: '#fff0e8', crown: '#ffd9e4', fin: '#d989a6', shade: '#c9859f', lobby: '#24a8b8', neonA: '#2cf6ff', neonB: '#ff2a85', lit: '#ffcf6b', glint: '#fff5b8', dark: '#266d85', darkGlint: '#6be6ff', name: 'PALM HOTEL', pattern: 0 },
  { body: '#9cf0e8', wing: '#effff9', crown: '#c8fff2', fin: '#4fb5a8', shade: '#3f9a98', lobby: '#e0657f', neonA: '#ff2a85', neonB: '#ffe96b', lit: '#ffb36b', glint: '#ffe6b8', dark: '#3b4f8c', darkGlint: '#8aa6ff', name: 'AQUA INN', pattern: 1 },
  { body: '#fff0a8', wing: '#fffbe6', crown: '#fff6c4', fin: '#d9b84a', shade: '#bfa04a', lobby: '#8a5ad6', neonA: '#b86bff', neonB: '#2cf6ff', lit: '#ff8fb8', glint: '#ffd6e6', dark: '#4f3f8c', darkGlint: '#b9a6ff', name: 'SUNRAY', pattern: 2 },
  { body: '#c9b3ff', wing: '#f0e8ff', crown: '#ddd0ff', fin: '#8a6ad0', shade: '#7a5fb0', lobby: '#ff8f5a', neonA: '#ffe96b', neonB: '#ff2a85', lit: '#6bffd0', glint: '#c8fff0', dark: '#2a4f7a', darkGlint: '#6bb8ff', name: 'LAVENDER', pattern: 3 },
  { body: '#ffb59a', wing: '#fff0e6', crown: '#ffd0bc', fin: '#d9755a', shade: '#bf6a52', lobby: '#2a9a8a', neonA: '#2cf6ff', neonB: '#ffe96b', lit: '#fff08a', glint: '#ffffd0', dark: '#2a5a7a', darkGlint: '#6bd6ff', name: 'CORAL REEF', pattern: 4 },
  { body: '#a8d8ff', wing: '#eef8ff', crown: '#cfe9ff', fin: '#5a9ad0', shade: '#4a7fb0', lobby: '#ff6b9d', neonA: '#ff2a85', neonB: '#2cf6ff', lit: '#ffd06b', glint: '#fff0b8', dark: '#3a3f8c', darkGlint: '#8a9bff', name: 'BLUE LAGOON', pattern: 5 },
  { body: '#b8f0b0', wing: '#f2fff0', crown: '#d4ffcc', fin: '#5ab86a', shade: '#4a9a58', lobby: '#d6457f', neonA: '#ff4fa3', neonB: '#6bffd0', lit: '#ffe06b', glint: '#fff6b8', dark: '#2a6a5a', darkGlint: '#6bf0c8', name: 'MINT BAY', pattern: 6 },
  { body: '#ffd0e8', wing: '#fff4fa', crown: '#ffe3f2', fin: '#d070a0', shade: '#b8608a', lobby: '#4a5ad6', neonA: '#6bf0ff', neonB: '#b86bff', lit: '#ffb86b', glint: '#ffe3b8', dark: '#2a3f8c', darkGlint: '#6b8aff', name: 'FLAMINGO', pattern: 1 },
];

interface ClubStyle {
  body: string; frieze: string; blade: string; bladeGlint: string; stripeA: string; stripeB: string; stripeC: string;
  glass: string; glassLit: string; sign: string; signText: string; awningA: string; awningB: string;
  win1: string; door: string; win2: string; name: string;
}
const CLUB_STYLES: ClubStyle[] = [
  { body: '#9cf0e8', frieze: '#fff5ec', blade: '#ff2a85', bladeGlint: '#fff2f7', stripeA: '#ff2a85', stripeB: '#2cf6ff', stripeC: '#ffe96b', glass: '#1c536e', glassLit: '#75f7ff', sign: '#2cf6ff', signText: '#ff4fa3', awningA: '#ff5978', awningB: '#fff7f2', win1: '#ff6b9d', door: '#ffe985', win2: '#2cf6ff', name: 'CLUB 86' },
  { body: '#ffb59a', frieze: '#fff0e6', blade: '#2cf6ff', bladeGlint: '#e6ffff', stripeA: '#b86bff', stripeB: '#ffe96b', stripeC: '#2cf6ff', glass: '#5a1c4e', glassLit: '#ff8fd0', sign: '#ffe96b', signText: '#ff2a85', awningA: '#2cb8c8', awningB: '#fff7f2', win1: '#b86bff', door: '#fff08a', win2: '#ff6b9d', name: 'TIKI ROOM' },
  { body: '#c9b3ff', frieze: '#f6f0ff', blade: '#ffe96b', bladeGlint: '#fffbe0', stripeA: '#2cf6ff', stripeB: '#ff2a85', stripeC: '#fff5ec', glass: '#2a2a6e', glassLit: '#9ab0ff', sign: '#ff2a85', signText: '#ffe96b', awningA: '#8a5ad6', awningB: '#fff7f2', win1: '#2cf6ff', door: '#ffcf6b', win2: '#ff6b9d', name: 'DISCO 84' },
  { body: '#fff0a8', frieze: '#fffbe6', blade: '#b86bff', bladeGlint: '#f4e6ff', stripeA: '#ff8f5a', stripeB: '#2cf6ff', stripeC: '#ff2a85', glass: '#1c5e4e', glassLit: '#8affc8', sign: '#b86bff', signText: '#fff5ec', awningA: '#2a9a8a', awningB: '#fff7f2', win1: '#ff8f5a', door: '#fff6c4', win2: '#6bffd0', name: 'DINER' },
  { body: '#a8d8ff', frieze: '#eef8ff', blade: '#ff8f5a', bladeGlint: '#fff0e6', stripeA: '#ff2a85', stripeB: '#ffe96b', stripeC: '#6bffd0', glass: '#3a1c6e', glassLit: '#b89aff', sign: '#ff8f5a', signText: '#2a1a4a', awningA: '#d6457f', awningB: '#eef8ff', win1: '#ffe96b', door: '#ff9fc8', win2: '#6bf0ff', name: 'SURF BAR' },
  { body: '#ffd0e8', frieze: '#fff4fa', blade: '#6bffd0', bladeGlint: '#e6fff6', stripeA: '#2cf6ff', stripeB: '#b86bff', stripeC: '#ffe96b', glass: '#6e1c4e', glassLit: '#ffa6d6', sign: '#6bffd0', signText: '#d6457f', awningA: '#4a5ad6', awningB: '#fff7f2', win1: '#6bffd0', door: '#ffe985', win2: '#b86bff', name: 'LOUNGE' },
];

interface TowerStyle {
  facade: string; side: string; slab: string; slabShade: string; crown: string; rim: string; roofStripe: string; spire: string;
  warm: string; warmGlint: string; cool: string; coolGlint: string; cols: number; pattern: number; floors: number;
}
const TOWER_STYLES: TowerStyle[] = [
  { facade: '#f7c3b2', side: '#c47b8c', slab: '#fff5f0', slabShade: '#d197a6', crown: '#ffd0b8', rim: '#2cf6ff', roofStripe: '#ff2a85', spire: '#2cf6ff', warm: '#ffd973', warmGlint: '#fff8c4', cool: '#2f8fa8', coolGlint: '#82f2ff', cols: 3, pattern: 0, floors: 8 },
  { facade: '#b8ece0', side: '#5a9ab0', slab: '#f0fffb', slabShade: '#7ab8b8', crown: '#d4fff4', rim: '#ff2a85', roofStripe: '#ffe96b', spire: '#ff2a85', warm: '#ff9ac8', warmGlint: '#ffd6ea', cool: '#3a5a9c', coolGlint: '#8aa6ff', cols: 3, pattern: 1, floors: 9 },
  { facade: '#ffe9a0', side: '#c9a45a', slab: '#fffbe6', slabShade: '#d9bf7a', crown: '#fff2c0', rim: '#b86bff', roofStripe: '#2cf6ff', spire: '#b86bff', warm: '#ff8f5a', warmGlint: '#ffd0b0', cool: '#4a3f8c', coolGlint: '#a99bff', cols: 2, pattern: 2, floors: 8 },
  { facade: '#d4c0ff', side: '#8a6ab8', slab: '#f6f0ff', slabShade: '#a58ad0', crown: '#e6dcff', rim: '#ffe96b', roofStripe: '#ff2a85', spire: '#ffe96b', warm: '#6bffd0', warmGlint: '#d0fff0', cool: '#2a4f8c', coolGlint: '#6bb8ff', cols: 3, pattern: 4, floors: 10 },
  { facade: '#a8c8f0', side: '#4a6a9c', slab: '#eef6ff', slabShade: '#6a8ab8', crown: '#cfe0ff', rim: '#ffe96b', roofStripe: '#6bffd0', spire: '#ff8f5a', warm: '#ffd06b', warmGlint: '#fff0b8', cool: '#2a2f6e', coolGlint: '#7a8aff', cols: 2, pattern: 5, floors: 9 },
  { facade: '#ffb0a0', side: '#b8607a', slab: '#fff0ea', slabShade: '#d08a96', crown: '#ffcfc0', rim: '#6bffd0', roofStripe: '#b86bff', spire: '#6bffd0', warm: '#fff08a', warmGlint: '#ffffd0', cool: '#2a6a7a', coolGlint: '#6bf0e0', cols: 3, pattern: 6, floors: 7 },
];

/** South Beach pastel pink & cream Art Deco Hotel facade */
function createMiamiHotelSprite(st: HotelStyle = HOTEL_STYLES[0]): HTMLCanvasElement {
  const width = 152;
  const height = 216;
  const [canvas, ctx] = createCanvas(width, height);

  // Dark outline & stepped Art Deco silhouette
  ctx.fillStyle = '#1b0d29';
  ctx.fillRect(6, 36, 140, 180);
  ctx.fillRect(28, 16, 96, 24);
  ctx.fillRect(54, 4, 44, 16);

  // Main pastel blush-pink stucco facade + cream vertical side wings
  ctx.fillStyle = st.body;
  ctx.fillRect(9, 39, 134, 177);
  ctx.fillStyle = st.wing;
  ctx.fillRect(9, 39, 26, 177);
  ctx.fillRect(117, 39, 26, 177);

  // Stepped Art Deco crown & central racing fin tower
  ctx.fillStyle = st.crown;
  ctx.fillRect(31, 19, 90, 22);
  ctx.fillStyle = '#fff5f0';
  ctx.fillRect(57, 7, 38, 16);
  // Vertical Deco fluted speed fins
  ctx.fillStyle = st.fin;
  ctx.fillRect(68, 7, 4, 34);
  ctx.fillRect(74, 7, 4, 34);
  ctx.fillRect(80, 7, 4, 34);

  // Glowing cyan & hot-pink neon roofline accents
  ctx.fillStyle = st.neonA;
  ctx.fillRect(9, 39, 134, 3);
  ctx.fillRect(31, 19, 90, 3);
  ctx.fillStyle = st.neonB;
  ctx.fillRect(9, 44, 134, 2);
  ctx.fillRect(57, 7, 38, 2);

  // Recessed Art Deco window grid with eyebrow sunshades & warm sunset glow
  for (let row = 0; row < 4; row++) {
    const wy = 56 + row * 28;
    // Horizontal pastel Deco eyebrow ledge
    ctx.fillStyle = '#fff7f2';
    ctx.fillRect(14, wy - 4, 124, 3);
    ctx.fillStyle = st.shade;
    ctx.fillRect(14, wy - 1, 124, 2);

    for (let col = 0; col < 5; col++) {
      const wx = 18 + col * 24;
      const lit = windowLit(st.pattern, row, col);
      ctx.fillStyle = '#24183d';
      ctx.fillRect(wx, wy, 18, 17);
      ctx.fillStyle = lit ? st.lit : st.dark;
      ctx.fillRect(wx + 2, wy + 2, 14, 13);
      if (lit) glowRect(wx + 2, wy + 2, 14, 13, st.lit);
      // Window reflection highlight
      ctx.fillStyle = lit ? st.glint : st.darkGlint;
      ctx.fillRect(wx + 3, wy + 3, 5, 4);
    }
  }

  // Ground-floor pastel turquoise lobby & curved Art Deco awning
  ctx.fillStyle = '#1b0d29';
  ctx.fillRect(16, 168, 120, 48);
  ctx.fillStyle = st.lobby;
  ctx.fillRect(19, 171, 114, 45);
  // Glowing glass entrance doors
  ctx.fillStyle = '#ffe985';
  ctx.fillRect(54, 184, 44, 32);
  glowRect(54, 184, 44, 32, '#ffe985');
  ctx.fillStyle = '#201433';
  ctx.fillRect(75, 184, 2, 32);

  // Neon HOTEL marquee overhang
  ctx.fillStyle = '#180a2b';
  ctx.fillRect(32, 158, 88, 22);
  ctx.fillStyle = st.neonB;
  ctx.fillRect(34, 160, 84, 18);
  ctx.fillStyle = '#180a2b';
  ctx.fillRect(36, 162, 80, 14);
  ctx.font = 'bold 12px ui-monospace, Menlo, Consolas, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = st.neonA;
  ctx.fillText(st.name, width / 2, 169);

  return canvas;
}

/** Streamline Moderne Miami neon beach club & diner facade */
function createMiamiClubSprite(st: ClubStyle = CLUB_STYLES[0]): HTMLCanvasElement {
  const width = 172;
  const height = 166;
  const [canvas, ctx] = createCanvas(width, height);

  // Soaring hot-pink neon vertical blade fin on the left roof
  ctx.fillStyle = '#190b29';
  ctx.fillRect(22, 4, 22, 56);
  ctx.fillStyle = st.blade;
  ctx.fillRect(25, 7, 16, 50);
  ctx.fillStyle = st.bladeGlint;
  ctx.fillRect(31, 11, 4, 42);

  // Main Streamline Moderne pastel mint/aqua stucco body
  ctx.fillStyle = '#190b29';
  ctx.fillRect(6, 52, 160, 114);
  ctx.fillStyle = st.body;
  ctx.fillRect(9, 55, 154, 111);
  // Cream upper frieze band
  ctx.fillStyle = st.frieze;
  ctx.fillRect(9, 55, 154, 24);

  // Triple wraparound neon speed stripes
  ctx.fillStyle = st.stripeA;
  ctx.fillRect(9, 55, 154, 4);
  ctx.fillStyle = st.stripeB;
  ctx.fillRect(9, 61, 154, 3);
  ctx.fillStyle = st.stripeC;
  ctx.fillRect(9, 77, 154, 3);

  // Illuminated glass-block corner columns
  for (const gx of [14, 142]) {
    ctx.fillStyle = st.glass;
    ctx.fillRect(gx, 84, 16, 82);
    for (let by = 86; by < 162; by += 8) {
      ctx.fillStyle = st.glassLit;
      ctx.fillRect(gx + 2, by, 5, 6);
      ctx.fillRect(gx + 9, by, 5, 6);
    }
  }

  // Bold neon CLUB 86 marquee sign
  ctx.fillStyle = '#180a2e';
  ctx.fillRect(46, 26, 108, 30);
  ctx.fillStyle = st.sign;
  ctx.fillRect(48, 28, 104, 26);
  ctx.fillStyle = '#180a2e';
  ctx.fillRect(51, 31, 98, 20);
  glowRect(51, 31, 98, 20, st.sign);
  ctx.font = 'bold 14px ui-monospace, Menlo, Consolas, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = st.signText;
  ctx.fillText(st.name, 100, 41);

  // Striped coral & white beach club awning
  const awningY = 92;
  for (let i = 0; i < 10; i++) {
    ctx.fillStyle = i % 2 === 0 ? st.awningA : st.awningB;
    ctx.fillRect(36 + i * 10, awningY, 10, 14);
  }
  ctx.fillStyle = '#190b29';
  ctx.fillRect(36, awningY + 14, 100, 3);

  // Warm neon-lit lounge windows & entrance underneath awning
  ctx.fillStyle = '#1e1036';
  ctx.fillRect(36, 109, 100, 57);
  ctx.fillStyle = st.win1;
  ctx.fillRect(40, 114, 28, 32);
  glowRect(40, 114, 28, 32, st.win1);
  ctx.fillStyle = st.door;
  ctx.fillRect(72, 118, 28, 48);
  glowRect(72, 118, 28, 48, st.door);
  ctx.fillStyle = st.win2;
  ctx.fillRect(104, 114, 28, 32);
  glowRect(104, 114, 28, 32, st.win2);

  return canvas;
}

/** Tall sunset pastel coral & glass Miami beachfront condo tower */
function createMiamiTowerSprite(st: TowerStyle = TOWER_STYLES[0]): HTMLCanvasElement {
  const width = 136;
  const height = 272;
  const [canvas, ctx] = createCanvas(width, height);

  // Rooftop antenna spire & penthouse crown
  ctx.fillStyle = st.spire;
  ctx.fillRect(66, 2, 4, 22);
  ctx.fillStyle = '#190b29';
  ctx.fillRect(28, 22, 80, 22);
  ctx.fillStyle = st.crown;
  ctx.fillRect(31, 25, 74, 19);
  ctx.fillStyle = st.roofStripe;
  ctx.fillRect(31, 25, 74, 3);

  // Main towering coral-cream facade with darker right-side depth bevel
  ctx.fillStyle = '#190b29';
  ctx.fillRect(8, 42, 120, 230);
  ctx.fillStyle = st.facade;
  ctx.fillRect(11, 45, 92, 227);
  ctx.fillStyle = st.side;
  ctx.fillRect(103, 45, 22, 227);

  // Neon cyan rooftop rim
  ctx.fillStyle = st.rim;
  ctx.fillRect(11, 45, 114, 3);

  // 8 stories of wraparound white Deco balconies & tinted sunset glass
  for (let floor = 0; floor < st.floors; floor++) {
    const fy = 56 + floor * Math.floor(208 / st.floors);
    // Tinted glass windows
    for (let col = 0; col < st.cols; col++) {
      const cw = st.cols === 2 ? 38 : 22;
      const wx = 17 + col * (st.cols === 2 ? 46 : 28);
      const warm = windowLit(st.pattern, floor, col);
      ctx.fillStyle = '#22163b';
      ctx.fillRect(wx, fy, cw, 14);
      ctx.fillStyle = warm ? st.warm : st.cool;
      ctx.fillRect(wx + 2, fy + 2, cw - 4, 10);
      if (warm) glowRect(wx + 2, fy + 2, cw - 4, 10, st.warm);
      ctx.fillStyle = warm ? st.warmGlint : st.coolGlint;
      ctx.fillRect(wx + 3, fy + 3, 6, 3);
    }
    // Side bevel window slit
    ctx.fillStyle = floor % 2 === 0 ? st.warm : st.cool;
    ctx.fillRect(108, fy + 2, 12, 10);

    // Crisp white concrete balcony slab + shadow underside
    ctx.fillStyle = st.slab;
    ctx.fillRect(11, fy + 14, 92, 5);
    ctx.fillStyle = st.slabShade;
    ctx.fillRect(11, fy + 19, 92, 2);
  }

  return canvas;
}

/** Low lush tropical roadside bush */
function createBushSprite(): HTMLCanvasElement {
  const width = 48;
  const height = 30;
  const [canvas, ctx] = createCanvas(width, height);

  const blobs: Array<[number, number, number, string]> = [
    [13, 21, 9, '#0d5742'],
    [35, 21, 9, '#0d5742'],
    [24, 17, 12, '#137556'],
    [15, 19, 7, '#1fa673'],
    [32, 19, 7, '#198f64'],
    [23, 14, 7, '#2ed18a'],
  ];

  for (const [x, y, r, color] of blobs) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Vibrant coastal hibiscus blossoms
  ctx.fillStyle = '#ff4fa3';
  ctx.fillRect(14, 16, 3, 2);
  ctx.fillRect(28, 13, 3, 2);
  ctx.fillStyle = '#ffe96b';
  ctx.fillRect(22, 18, 2, 2);

  return canvas;
}

/** Neon 80s roadside billboard — style 1: TURBO */
function createBillboardTurboSprite(): HTMLCanvasElement {
  const width = 96;
  const height = 68;
  const [canvas, ctx] = createCanvas(width, height);

  // Steel posts & shadow
  ctx.fillStyle = '#262038';
  ctx.fillRect(16, 42, 6, 26);
  ctx.fillRect(74, 42, 6, 26);
  ctx.fillStyle = '#4f466e';
  ctx.fillRect(17, 42, 2, 26);
  ctx.fillRect(75, 42, 2, 26);

  // Outer neon frame
  ctx.fillStyle = '#150a26';
  ctx.fillRect(2, 2, 92, 44);
  ctx.fillStyle = '#2cf6ff';
  ctx.fillRect(4, 4, 88, 40);
  ctx.fillStyle = '#170a2e';
  ctx.fillRect(7, 7, 82, 34);

  // Hot pink speed stripe
  ctx.fillStyle = '#ff2a85';
  ctx.fillRect(9, 10, 78, 8);
  ctx.fillStyle = '#ffe96b';
  ctx.fillRect(9, 32, 78, 4);

  // Bold arcade label
  ctx.font = 'bold 14px ui-monospace, Menlo, Consolas, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('TURBO 86', width / 2, 24);

  return canvas;
}

/** Neon 80s roadside billboard — style 2: SYNTHWAVE SUNSET */
function createBillboardSynthSprite(): HTMLCanvasElement {
  const width = 96;
  const height = 68;
  const [canvas, ctx] = createCanvas(width, height);

  ctx.fillStyle = '#262038';
  ctx.fillRect(18, 42, 6, 26);
  ctx.fillRect(72, 42, 6, 26);

  ctx.fillStyle = '#150a26';
  ctx.fillRect(2, 2, 92, 44);
  ctx.fillStyle = '#ff2a85';
  ctx.fillRect(4, 4, 88, 40);

  // Sunset gradient face
  const grad = ctx.createLinearGradient(0, 7, 0, 41);
  grad.addColorStop(0, '#2a0845');
  grad.addColorStop(0.55, '#b8256a');
  grad.addColorStop(1, '#ff9a3c');
  ctx.fillStyle = grad;
  ctx.fillRect(7, 7, 82, 34);

  // Mini glowing sun emblem
  ctx.fillStyle = '#fff275';
  ctx.beginPath();
  ctx.arc(24, 24, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#b8256a';
  ctx.fillRect(15, 25, 18, 2);
  ctx.fillRect(15, 29, 18, 2);

  // Chrome label
  ctx.font = 'bold 12px ui-monospace, Menlo, Consolas, monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#170a2e';
  ctx.fillText('OUTRUN', 38, 21);
  ctx.fillStyle = '#2cf6ff';
  ctx.fillText('OUTRUN', 37, 20);
  ctx.fillStyle = '#ffe96b';
  ctx.font = 'bold 9px ui-monospace, Menlo, Consolas, monospace';
  ctx.fillText('FM STEREO', 37, 32);

  return canvas;
}

/** Neon 80s roadside billboard — style 3: PACIFIC COAST */
function createBillboardBeachSprite(): HTMLCanvasElement {
  const width = 96;
  const height = 68;
  const [canvas, ctx] = createCanvas(width, height);

  ctx.fillStyle = '#262038';
  ctx.fillRect(16, 42, 6, 26);
  ctx.fillRect(74, 42, 6, 26);

  ctx.fillStyle = '#150a26';
  ctx.fillRect(2, 2, 92, 44);
  ctx.fillStyle = '#ffe96b';
  ctx.fillRect(4, 4, 88, 40);
  ctx.fillStyle = '#0e4d5e';
  ctx.fillRect(7, 7, 82, 34);

  // Ocean waves strip
  ctx.fillStyle = '#2cf6ff';
  ctx.fillRect(7, 31, 82, 10);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(11, 34, 20, 2);
  ctx.fillRect(45, 36, 28, 2);

  ctx.font = 'bold 12px ui-monospace, Menlo, Consolas, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffe96b';
  ctx.fillText('SUNSET BAY', width / 2, 19);

  return canvas;
}

/** Classic arcade yellow/black curve warning chevron sign */
function createChevronSprite(direction: 'left' | 'right'): HTMLCanvasElement {
  const width = 34;
  const height = 56;
  const [canvas, ctx] = createCanvas(width, height);

  // Post
  ctx.fillStyle = '#3c3554';
  ctx.fillRect(14, 30, 6, 26);
  ctx.fillStyle = '#675e8a';
  ctx.fillRect(15, 30, 2, 26);

  // High-contrast yellow reflective sign board
  ctx.fillStyle = '#140c1f';
  ctx.fillRect(2, 4, 30, 28);
  ctx.fillStyle = '#ffe94d';
  ctx.fillRect(4, 6, 26, 24);

  // Bold chevron arrow pointing into the curve
  if (direction === 'right') {
    fillPoly(
      ctx,
      [
        [10, 9],
        [18, 9],
        [26, 18],
        [18, 27],
        [10, 27],
        [18, 18],
      ],
      '#140c1f',
    );
  } else {
    fillPoly(
      ctx,
      [
        [24, 9],
        [16, 9],
        [8, 18],
        [16, 27],
        [24, 27],
        [16, 18],
      ],
      '#140c1f',
    );
  }

  return canvas;
}

/** Retro neon milepost / archway pillar */
function createColumnSprite(): HTMLCanvasElement {
  const width = 28;
  const height = 72;
  const [canvas, ctx] = createCanvas(width, height);

  ctx.fillStyle = '#352b4f';
  ctx.fillRect(6, 8, 16, 64);
  ctx.fillStyle = '#5b4b82';
  ctx.fillRect(8, 8, 5, 64);

  ctx.fillStyle = '#ff2a85';
  ctx.fillRect(5, 14, 18, 5);
  ctx.fillStyle = '#2cf6ff';
  ctx.fillRect(5, 26, 18, 4);
  ctx.fillStyle = '#ffe96b';
  ctx.fillRect(4, 4, 20, 6);

  return canvas;
}


/** Overhead highway gantry spanning both fork roads with a sign over each */
function createForkGantrySprite(
  leftLabel: string,
  leftColour: string,
  rightLabel: string,
  rightColour: string,
): HTMLCanvasElement {
  const width = 1760;
  const height = 460;
  const [canvas, ctx] = createCanvas(width, height);

  // Support legs
  for (const lx of [24, width - 64]) {
    ctx.fillStyle = '#1a1230';
    ctx.fillRect(lx, 20, 40, height - 20);
    ctx.fillStyle = '#4a3a78';
    ctx.fillRect(lx + 6, 20, 12, height - 20);
    ctx.fillStyle = '#ff2a85';
    ctx.fillRect(lx - 6, height - 26, 52, 26);
  }

  // Top beam
  ctx.fillStyle = '#1a1230';
  ctx.fillRect(24, 14, width - 48, 34);
  ctx.fillStyle = '#4a3a78';
  ctx.fillRect(24, 14, width - 48, 10);

  const panel = (x: number, w: number, bg: string, label: string, arrowLeft: boolean): void => {
    ctx.fillStyle = '#0a0618';
    ctx.fillRect(x - 8, 48, w + 16, 232);
    ctx.fillStyle = '#f5f3ff';
    ctx.fillRect(x - 3, 53, w + 6, 222);
    ctx.fillStyle = bg;
    ctx.fillRect(x + 3, 59, w - 6, 210);

    const cy = 120;
    const ax = x + w / 2;
    if (arrowLeft) {
      fillPoly(ctx, [[ax - 90, cy], [ax - 20, cy - 44], [ax - 20, cy - 16], [ax + 90, cy - 16], [ax + 90, cy + 16], [ax - 20, cy + 16], [ax - 20, cy + 44]], '#ffffff');
    } else {
      fillPoly(ctx, [[ax + 90, cy], [ax + 20, cy - 44], [ax + 20, cy - 16], [ax - 90, cy - 16], [ax - 90, cy + 16], [ax + 20, cy + 16], [ax + 20, cy + 44]], '#ffffff');
    }

    ctx.font = 'bold 64px ui-monospace, Menlo, Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(label, ax, 212);
  };

  // Panels sit over the centre line of each fork road (about 1.5 half-widths either side)
  const panelW = 520;
  const offsetPx = 411;
  panel(width / 2 - offsetPx - panelW / 2, panelW, leftColour, leftLabel, true);
  panel(width / 2 + offsetPx - panelW / 2, panelW, rightColour, rightLabel, false);

  return canvas;
}

/**
 * Overhead start / finish banner spanning one road (legs sit just outside the kerbs).
 * Same scale as the fork gantry: ~242 px per road half-width.
 */
function createLineBannerSprite(label: string, accent: string): HTMLCanvasElement {
  const width = 780;
  const height = 430;
  const [canvas, ctx] = createCanvas(width, height);

  // Legs with neon bases
  for (const lx of [10, width - 46]) {
    ctx.fillStyle = '#1a1230';
    ctx.fillRect(lx, 30, 36, height - 30);
    ctx.fillStyle = '#4a3a78';
    ctx.fillRect(lx + 6, 30, 10, height - 30);
    ctx.fillStyle = accent;
    ctx.fillRect(lx - 6, height - 24, 48, 24);
  }

  // Banner board
  const bx = 20;
  const by = 20;
  const bw = width - 40;
  const bh = 190;
  ctx.fillStyle = '#0a0618';
  ctx.fillRect(bx - 6, by - 6, bw + 12, bh + 12);

  // Chequered top and bottom bands
  const sq = 22;
  for (const [y0, rows] of [[by, 2], [by + bh - sq * 2, 2]] as const) {
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c * sq < bw; c++) {
        ctx.fillStyle = (r + c) % 2 === 0 ? '#f8f6ff' : '#14101f';
        ctx.fillRect(bx + c * sq, y0 + r * sq, Math.min(sq, bw - c * sq), sq);
      }
    }
  }

  // Centre panel with neon text
  const py = by + sq * 2;
  const ph = bh - sq * 4;
  ctx.fillStyle = '#160b2a';
  ctx.fillRect(bx, py, bw, ph);
  ctx.fillStyle = accent;
  ctx.fillRect(bx, py, bw, 4);
  ctx.fillRect(bx, py + ph - 4, bw, 4);

  ctx.font = 'bold 84px ui-monospace, Menlo, Consolas, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = accent;
  ctx.fillText(label, width / 2 + 4, py + ph / 2 + 4);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(label, width / 2, py + ph / 2);

  return canvas;
}

/** Striped beach umbrella on a towel */
function createBeachUmbrellaSprite(): HTMLCanvasElement {
  const width = 96;
  const height = 104;
  const [canvas, ctx] = createCanvas(width, height);

  // Towel
  ctx.fillStyle = '#2cf6ff';
  ctx.fillRect(10, 92, 76, 10);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(10, 96, 76, 3);

  // Pole
  ctx.fillStyle = '#6b4a35';
  ctx.fillRect(46, 28, 4, 68);

  // Canopy wedges
  const colors = ['#ff2a85', '#fff5f8', '#ff2a85', '#fff5f8', '#ff2a85', '#fff5f8'];
  const wedge = 80 / colors.length;
  for (let i = 0; i < colors.length; i++) {
    const x0 = 8 + i * wedge;
    fillPoly(ctx, [[48, 6], [x0, 38], [x0 + wedge, 38]], colors[i]);
  }
  ctx.fillStyle = '#ffe96b';
  ctx.fillRect(46, 2, 4, 6);

  return canvas;
}

/** Pastel Miami lifeguard tower on stilts */
function createLifeguardTowerSprite(): HTMLCanvasElement {
  const width = 110;
  const height = 150;
  const [canvas, ctx] = createCanvas(width, height);

  // Stilts + cross brace
  ctx.fillStyle = '#7a5a46';
  ctx.fillRect(22, 78, 6, 72);
  ctx.fillRect(82, 78, 6, 72);
  fillPoly(ctx, [[24, 148], [28, 148], [86, 84], [82, 84]], '#7a5a46');

  // Stairs
  fillPoly(ctx, [[84, 150], [100, 150], [88, 96], [82, 96]], '#d9c3a0');

  // Cabin
  ctx.fillStyle = '#1b0d29';
  ctx.fillRect(10, 30, 90, 52);
  ctx.fillStyle = '#ff8fb8';
  ctx.fillRect(13, 33, 84, 46);
  ctx.fillStyle = '#9cf0e8';
  ctx.fillRect(22, 42, 30, 22);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(60, 42, 28, 6);
  ctx.fillRect(60, 56, 28, 6);

  // Roof
  fillPoly(ctx, [[4, 32], [106, 32], [92, 14], [18, 14]], '#2cf6ff');
  ctx.fillStyle = '#fff5ec';
  ctx.fillRect(18, 14, 74, 4);

  // Flag
  ctx.fillStyle = '#d9d2ee';
  ctx.fillRect(54, 0, 2, 16);
  fillPoly(ctx, [[56, 1], [74, 6], [56, 11]], '#ff2a85');

  return canvas;
}

/**
 * Pixel-art crescent moon: a pale disc with craters, with an offset disc cut away to
 * leave the crescent (the cut-out shows the sky behind it).
 */
function createMoonSprite(): HTMLCanvasElement {
  const size = 56;
  const r = 24;
  const c = size / 2;
  const [canvas, ctx] = createCanvas(size, size);

  const disc = ctx.createRadialGradient(c - 6, c - 6, 2, c, c, r);
  disc.addColorStop(0, '#fffdf2');
  disc.addColorStop(0.7, '#efe6ff');
  disc.addColorStop(1, '#c9b8ef');
  ctx.fillStyle = disc;
  ctx.beginPath();
  ctx.arc(c, c, r, 0, Math.PI * 2);
  ctx.fill();

  // Craters
  for (const [x, y, cr] of [
    [c - 9, c - 4, 4],
    [c - 3, c + 9, 3],
    [c - 13, c + 6, 2],
    [c - 2, c - 12, 2],
  ]) {
    ctx.fillStyle = 'rgba(150, 128, 200, 0.55)';
    ctx.beginPath();
    ctx.arc(x, y, cr, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
    ctx.fillRect(x - cr * 0.6, y - cr * 0.7, Math.max(1, cr * 0.6), 1);
  }

  // Cut the crescent
  ctx.globalCompositeOperation = 'destination-out';
  ctx.beginPath();
  ctx.arc(c + 13, c - 6, r - 1, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalCompositeOperation = 'source-over';
  return canvas;
}

// ---------------------------------------------------------------------------
// Desert
// ---------------------------------------------------------------------------

/** Tall saguaro cactus with two arms */
function createCactusSprite(): HTMLCanvasElement {
  const width = 70;
  const height = 160;
  const [canvas, ctx] = createCanvas(width, height);
  const dark = '#1f5c3a';
  const mid = '#2f8a52';
  const light = '#57c47a';

  const column = (x: number, y: number, w: number, h: number): void => {
    ctx.fillStyle = dark;
    ctx.fillRect(x, y + w / 2, w, h - w / 2);
    ctx.beginPath();
    ctx.arc(x + w / 2, y + w / 2, w / 2, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = mid;
    ctx.fillRect(x + 3, y + w / 2, w - 8, h - w / 2);
    ctx.fillStyle = light;
    ctx.fillRect(x + 5, y + w / 2 + 2, 2, h - w / 2 - 4);
    // Ribs
    ctx.fillStyle = dark;
    for (let ry = y + w; ry < y + h; ry += 6) ctx.fillRect(x + w - 6, ry, 2, 3);
  };

  // Trunk
  column(26, 6, 18, 154);
  // Left arm: out then up
  ctx.fillStyle = dark;
  ctx.fillRect(10, 78, 18, 12);
  ctx.fillStyle = mid;
  ctx.fillRect(10, 80, 18, 8);
  column(6, 42, 14, 48);
  // Right arm
  ctx.fillStyle = dark;
  ctx.fillRect(42, 96, 16, 12);
  ctx.fillStyle = mid;
  ctx.fillRect(42, 98, 16, 8);
  column(52, 60, 14, 48);
  // Flower on top
  ctx.fillStyle = '#ff4fa3';
  ctx.fillRect(32, 4, 6, 4);
  ctx.fillStyle = '#ffe96b';
  ctx.fillRect(34, 5, 2, 2);
  return canvas;
}

/** Layered red-rock mesa for the desert horizon */
function createMesaSprite(): HTMLCanvasElement {
  const width = 260;
  const height = 140;
  const [canvas, ctx] = createCanvas(width, height);

  fillPoly(ctx, [[0, 140], [20, 60], [50, 40], [200, 34], [228, 58], [260, 140]], '#7a2e2a');
  fillPoly(ctx, [[14, 140], [30, 70], [56, 52], [196, 46], [220, 70], [246, 140]], '#b0452f');
  // Sun-lit cap and strata
  fillPoly(ctx, [[50, 40], [200, 34], [206, 44], [56, 50]], '#e98447');
  const strata = ['#c95a36', '#a43f2d', '#d86f3e', '#9a3a2b'];
  strata.forEach((colour, i) => {
    ctx.fillStyle = colour;
    const y = 64 + i * 16;
    ctx.fillRect(28 + i * 3, y, 200 - i * 4, 5);
  });
  // Shadowed right face
  fillPoly(ctx, [[200, 34], [228, 58], [260, 140], [222, 140], [206, 46]], 'rgba(40, 10, 30, 0.45)');
  return canvas;
}

/** Dry desert scrub with a little tumbleweed tangle */
function createDryShrubSprite(): HTMLCanvasElement {
  const width = 48;
  const height = 30;
  const [canvas, ctx] = createCanvas(width, height);
  ctx.strokeStyle = '#8a6a3a';
  ctx.lineWidth = 2;
  for (let i = 0; i < 9; i++) {
    const a = Math.PI * (0.1 + (i / 8) * 0.8);
    ctx.beginPath();
    ctx.moveTo(24, 29);
    ctx.lineTo(24 - Math.cos(a) * (14 + (i % 3) * 5), 29 - Math.sin(a) * (16 + (i % 2) * 6));
    ctx.stroke();
  }
  ctx.fillStyle = '#b39257';
  for (const [x, y] of [[10, 14], [36, 12], [22, 8], [30, 18], [16, 20]]) ctx.fillRect(x, y, 3, 3);
  return canvas;
}

// ---------------------------------------------------------------------------
// Neon city
// ---------------------------------------------------------------------------

/** Tall dark skyscraper with lit windows, neon outline stripes and a rooftop beacon */
function createNeonTowerSprite(neon: string, accent: string, st: NeonTowerStyle = NEON_TOWER_STYLES[0]): HTMLCanvasElement {
  const width = 150;
  const height = 400;
  const [canvas, ctx] = createCanvas(width, height);

  // Antenna + beacon
  ctx.fillStyle = '#2a2342';
  ctx.fillRect(72, 0, 6, 40);
  ctx.fillStyle = accent;
  ctx.fillRect(70, 0, 10, 6);

  // Stepped tower silhouette
  ctx.fillStyle = st.body;
  ctx.fillRect(40, 36, 70, 30);
  ctx.fillRect(20, 62, 110, 40);
  ctx.fillRect(8, 98, 134, 302);

  // Windows: rows of lit / dark panes, with the grid size, colours and pattern set by the style
  const cell = st.cell;
  for (let y = 110, row = 0; y < 392; y += cell, row++) {
    for (let x = 16, col = 0; x < 134; x += cell, col++) {
      const lit = windowLit(st.pattern, row, col);
      ctx.fillStyle = lit ? st.lit[(row + col * 2) % st.lit.length] : st.unlit;
      ctx.fillRect(x, y, cell - 5, st.tall ? cell - 4 : 6);
      if (lit) glowRect(x, y, cell - 5, st.tall ? cell - 4 : 6, st.lit[(row + col * 2) % st.lit.length]);
    }
  }
  for (let y = 70, row = 0; y < 98; y += 10, row++) {
    for (let x = 28, col = 0; x < 124; x += 12, col++) {
      ctx.fillStyle = windowLit(st.pattern + 1, row, col) ? st.lit[0] : st.unlit;
      ctx.fillRect(x, y, 7, 5);
    }
  }

  // Neon outlines
  ctx.fillStyle = neon;
  ctx.fillRect(8, 98, 134, 3);
  ctx.fillRect(20, 62, 110, 3);
  ctx.fillRect(40, 36, 70, 3);
  ctx.fillRect(8, 98, 3, 302);
  ctx.fillRect(139, 98, 3, 302);
  ctx.fillStyle = accent;
  ctx.fillRect(8, 200, 134, 2);
  ctx.fillRect(8, 300, 134, 2);
  return canvas;
}

interface NeonTowerStyle {
  body: string; unlit: string; lit: string[]; cell: number; tall: boolean; pattern: number;
}
const NEON_TOWER_STYLES: NeonTowerStyle[] = [
  { body: '#120c24', unlit: '#1e1838', lit: ['#6be6ff', '#6be6ff', '#ffd56b'], cell: 12, tall: false, pattern: 0 },
  { body: '#1a0c2a', unlit: '#2a1840', lit: ['#ff6bd0', '#ffd56b'], cell: 14, tall: true, pattern: 2 },
  { body: '#0c1a28', unlit: '#14283a', lit: ['#6bffd0', '#6be6ff'], cell: 10, tall: false, pattern: 4 },
  { body: '#221018', unlit: '#34202c', lit: ['#ff9a5a', '#ffd56b'], cell: 12, tall: true, pattern: 1 },
  { body: '#140c30', unlit: '#221848', lit: ['#b89aff', '#6be6ff', '#ff6bd0'], cell: 14, tall: false, pattern: 3 },
  { body: '#0c2024', unlit: '#183438', lit: ['#fff08a'], cell: 10, tall: true, pattern: 5 },
  { body: '#1c1020', unlit: '#2c1c34', lit: ['#6be6ff', '#ff6bd0'], cell: 12, tall: false, pattern: 6 },
];
/** Neon outline and stripe colours for the towers, to mix with the styles above */
const NEON_TOWER_COLOURS: Array<[string, string]> = [
  ['#ff2a85', '#2cf6ff'], ['#2cf6ff', '#ffe96b'], ['#b86bff', '#6bffd0'], ['#ff8f2a', '#ff2a85'],
  ['#6bffd0', '#b86bff'], ['#ffe96b', '#ff2a85'],
];

/** Vertical neon sign on a bracket (big glowing letters, one per row) */
function createNeonSignSprite(label: string, bg: string, glow: string): HTMLCanvasElement {
  const width = 56;
  const rows = label.length;
  const height = 28 + rows * 30;
  const [canvas, ctx] = createCanvas(width, height);
  ctx.fillStyle = '#2a2342';
  ctx.fillRect(24, height - 16, 8, 16);
  ctx.fillStyle = '#0a0618';
  ctx.fillRect(2, 2, width - 4, height - 18);
  ctx.fillStyle = glow;
  ctx.fillRect(5, 5, width - 10, height - 24);
  ctx.fillStyle = bg;
  ctx.fillRect(8, 8, width - 16, height - 30);
  ctx.font = 'bold 24px ui-monospace, Menlo, Consolas, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let i = 0; i < rows; i++) {
    ctx.fillStyle = glow;
    ctx.fillText(label[i], width / 2 + 1, 24 + i * 30 + 1);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(label[i], width / 2, 24 + i * 30);
  }
  return canvas;
}

/** Street light with a glowing neon head, leaning over the road */
function createStreetLightSprite(): HTMLCanvasElement {
  const width = 60;
  const height = 150;
  const [canvas, ctx] = createCanvas(width, height);
  ctx.fillStyle = '#3a3158';
  ctx.fillRect(8, 20, 6, 130);
  ctx.fillRect(8, 18, 40, 5);
  ctx.fillStyle = '#5c4f8a';
  ctx.fillRect(9, 20, 2, 130);
  // Lamp head + glow
  const glow = ctx.createRadialGradient(46, 26, 2, 46, 26, 16);
  glow.addColorStop(0, 'rgba(255, 255, 255, 1)');
  glow.addColorStop(0.35, 'rgba(255, 42, 133, 0.9)');
  glow.addColorStop(1, 'rgba(255, 42, 133, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(28, 8, 32, 34);
  ctx.fillStyle = '#ff2a85';
  ctx.fillRect(38, 22, 16, 5);
  return canvas;
}

// ---------------------------------------------------------------------------
// Ancient ruins
// ---------------------------------------------------------------------------

/** Weathered fluted stone column, optionally broken off at the top */
function createRuinColumnSprite(broken: boolean): HTMLCanvasElement {
  const width = 60;
  const height = 170;
  const [canvas, ctx] = createCanvas(width, height);
  const top = broken ? 40 : 14;

  // Base
  ctx.fillStyle = '#8a7f68';
  ctx.fillRect(4, height - 16, 52, 16);
  ctx.fillStyle = '#a89c80';
  ctx.fillRect(4, height - 16, 52, 4);
  // Shaft with flutes
  ctx.fillStyle = '#b8ac8e';
  ctx.fillRect(12, top, 36, height - 16 - top);
  for (let x = 14; x < 46; x += 7) {
    ctx.fillStyle = '#968a70';
    ctx.fillRect(x, top, 2, height - 16 - top);
    ctx.fillStyle = '#d6cbad';
    ctx.fillRect(x + 2, top, 1, height - 16 - top);
  }
  if (broken) {
    // Jagged broken top
    fillPoly(ctx, [[12, top], [20, top - 10], [28, top - 4], [36, top - 16], [48, top - 2], [48, top + 4], [12, top + 4]], '#b8ac8e');
    fillPoly(ctx, [[36, top - 16], [48, top - 2], [44, top - 2]], '#968a70');
  } else {
    // Capital
    ctx.fillStyle = '#a89c80';
    ctx.fillRect(6, 4, 48, 12);
    ctx.fillStyle = '#d6cbad';
    ctx.fillRect(6, 4, 48, 3);
  }
  // Cracks and moss
  // Zigzag crack
  ctx.fillStyle = '#5e5546';
  ctx.fillRect(26, top + 30, 2, 6);
  ctx.fillRect(28, top + 36, 2, 6);
  ctx.fillRect(26, top + 42, 2, 6);
  ctx.fillRect(28, top + 48, 2, 5);
  ctx.fillStyle = '#4f7a3a';
  ctx.fillRect(12, height - 40, 8, 6);
  ctx.fillRect(40, height - 28, 8, 5);
  ctx.fillStyle = '#6fa34c';
  ctx.fillRect(14, height - 42, 4, 3);
  return canvas;
}

/** Ruined stone archway: two pillars and a cracked lintel with a missing chunk */
function createRuinArchSprite(): HTMLCanvasElement {
  const width = 220;
  const height = 180;
  const [canvas, ctx] = createCanvas(width, height);
  const stone = '#a89c80';
  const dark = '#7d725d';
  for (const x of [16, 170]) {
    ctx.fillStyle = dark;
    ctx.fillRect(x, 40, 36, 140);
    ctx.fillStyle = stone;
    ctx.fillRect(x + 3, 40, 28, 140);
    for (let y = 56; y < 180; y += 22) {
      ctx.fillStyle = dark;
      ctx.fillRect(x + 3, y, 28, 2);
    }
  }
  // Lintel (broken on the right)
  fillPoly(ctx, [[8, 24], [150, 24], [158, 32], [150, 44], [8, 44]], stone);
  ctx.fillStyle = dark;
  ctx.fillRect(8, 40, 142, 4);
  // Glyphs
  ctx.fillStyle = '#5e5546';
  for (let x = 24; x < 140; x += 18) {
    ctx.fillRect(x, 30, 8, 2);
    ctx.fillRect(x + 3, 33, 2, 5);
  }
  // Fallen block at the foot
  fillPoly(ctx, [[150, 180], [160, 160], [196, 164], [204, 180]], dark);
  // Vines
  ctx.fillStyle = '#4f7a3a';
  ctx.fillRect(20, 44, 3, 40);
  ctx.fillRect(48, 44, 3, 26);
  ctx.fillRect(70, 44, 3, 18);
  return canvas;
}

/** Tall obelisk with carved glyphs and a gold cap */
function createObeliskSprite(): HTMLCanvasElement {
  const width = 54;
  const height = 210;
  const [canvas, ctx] = createCanvas(width, height);
  fillPoly(ctx, [[10, 210], [16, 30], [38, 30], [44, 210]], '#9b8f74');
  fillPoly(ctx, [[27, 30], [38, 30], [44, 210], [27, 210]], '#7d725d');
  fillPoly(ctx, [[16, 30], [27, 6], [38, 30]], '#ffd56b');
  fillPoly(ctx, [[27, 6], [38, 30], [27, 30]], '#d9a73e');
  ctx.fillStyle = '#4f4637';
  for (let y = 46; y < 196; y += 16) {
    ctx.fillRect(20, y, 6, 2);
    ctx.fillRect(22, y + 4, 2, 6);
    ctx.fillRect(30, y + 2, 6, 6);
  }
  return canvas;
}

/** Tumbled stone blocks */
function createRubbleSprite(): HTMLCanvasElement {
  const width = 80;
  const height = 34;
  const [canvas, ctx] = createCanvas(width, height);
  fillPoly(ctx, [[2, 34], [6, 18], [30, 14], [34, 34]], '#8a7f68');
  fillPoly(ctx, [[26, 34], [32, 10], [58, 6], [62, 34]], '#a89c80');
  fillPoly(ctx, [[54, 34], [58, 20], [76, 22], [78, 34]], '#7d725d');
  ctx.fillStyle = '#4f7a3a';
  ctx.fillRect(34, 10, 10, 3);
  ctx.fillRect(8, 18, 6, 2);
  return canvas;
}

/** Colossal robed guardian statue on a plinth, worn and mossy */
function createRuinStatueSprite(): HTMLCanvasElement {
  const width = 90;
  const height = 250;
  const [canvas, ctx] = createCanvas(width, height);
  const stone = '#a89c80';
  const dark = '#7d725d';
  // Plinth
  ctx.fillStyle = dark;
  ctx.fillRect(8, 206, 74, 44);
  ctx.fillStyle = stone;
  ctx.fillRect(8, 206, 74, 6);
  ctx.fillRect(14, 218, 62, 32);
  // Robed body, shaded on the right
  fillPoly(ctx, [[24, 206], [30, 86], [60, 86], [66, 206]], stone);
  fillPoly(ctx, [[46, 86], [60, 86], [66, 206], [46, 206]], dark);
  ctx.fillStyle = '#968a70';
  for (let x = 32; x < 62; x += 8) ctx.fillRect(x, 110, 2, 94);
  // Arms folded over a staff
  ctx.fillStyle = dark;
  ctx.fillRect(40, 96, 10, 100);
  ctx.fillStyle = '#ffd56b';
  ctx.fillRect(43, 80, 4, 8);
  // Head with a tall crown, one eye socket chipped away
  ctx.fillStyle = stone;
  ctx.fillRect(36, 54, 18, 32);
  ctx.fillStyle = dark;
  ctx.fillRect(46, 54, 8, 32);
  fillPoly(ctx, [[32, 54], [38, 14], [52, 14], [58, 54]], stone);
  ctx.fillStyle = '#ffd56b';
  ctx.fillRect(34, 46, 22, 5);
  ctx.fillStyle = '#4f4637';
  ctx.fillRect(40, 64, 3, 4);
  ctx.fillRect(48, 64, 3, 4);
  // Moss
  ctx.fillStyle = '#4f7a3a';
  ctx.fillRect(10, 238, 14, 6);
  ctx.fillRect(28, 150, 6, 10);
  return canvas;
}

/** Temple front: broad steps, four columns and a triangular pediment with a missing corner */
function createRuinTempleSprite(): HTMLCanvasElement {
  const width = 240;
  const height = 190;
  const [canvas, ctx] = createCanvas(width, height);
  const stone = '#b0a488';
  const dark = '#7d725d';
  // Steps
  ctx.fillStyle = dark;
  ctx.fillRect(0, 176, 240, 14);
  ctx.fillStyle = stone;
  ctx.fillRect(10, 164, 220, 12);
  ctx.fillRect(0, 176, 240, 3);
  // Dark doorway between the middle columns
  ctx.fillStyle = '#1a1424';
  ctx.fillRect(100, 70, 40, 94);
  ctx.fillStyle = '#2cf6ff';
  ctx.fillRect(116, 118, 8, 8);
  // Columns
  for (const x of [22, 70, 150, 198]) {
    ctx.fillStyle = dark;
    ctx.fillRect(x, 60, 22, 104);
    ctx.fillStyle = stone;
    ctx.fillRect(x + 2, 60, 15, 104);
    ctx.fillStyle = '#968a70';
    ctx.fillRect(x + 7, 64, 2, 98);
    ctx.fillRect(x + 12, 64, 2, 98);
    ctx.fillStyle = '#d6cbad';
    ctx.fillRect(x - 3, 54, 28, 8);
  }
  // Entablature and pediment (right end broken off)
  ctx.fillStyle = dark;
  ctx.fillRect(10, 46, 220, 10);
  fillPoly(ctx, [[10, 46], [120, 4], [186, 28], [176, 46]], stone);
  fillPoly(ctx, [[120, 4], [186, 28], [176, 46], [120, 46]], '#968a70');
  ctx.fillStyle = stone;
  ctx.fillRect(10, 44, 150, 4);
  // Carved band
  ctx.fillStyle = '#5e5546';
  for (let x = 20; x < 170; x += 14) ctx.fillRect(x, 50, 6, 2);
  // Fallen block and vines
  fillPoly(ctx, [[192, 164], [204, 146], [228, 150], [236, 164]], dark);
  ctx.fillStyle = '#4f7a3a';
  ctx.fillRect(26, 64, 3, 34);
  ctx.fillRect(74, 64, 3, 22);
  return canvas;
}

/** Stepped ziggurat with a stairway and a glowing beacon on top */
function createRuinPyramidSprite(): HTMLCanvasElement {
  const width = 240;
  const height = 200;
  const [canvas, ctx] = createCanvas(width, height);
  const tiers: Array<[number, number, number]> = [[0, 200, 54], [24, 176, 48], [48, 152, 44], [72, 128, 40]];
  let y = 200;
  for (const [x0, x1, h] of tiers) {
    ctx.fillStyle = '#a89c80';
    ctx.fillRect(x0, y - h, x1 - x0, h);
    ctx.fillStyle = '#7d725d';
    ctx.fillRect(x0 + (x1 - x0) * 0.62, y - h, (x1 - x0) * 0.38, h);
    ctx.fillStyle = '#d6cbad';
    ctx.fillRect(x0, y - h, x1 - x0, 4);
    y -= h;
  }
  // Stairway up the front
  ctx.fillStyle = '#c9bd9c';
  ctx.fillRect(100, 52, 40, 148);
  ctx.fillStyle = '#7d725d';
  for (let sy = 56; sy < 200; sy += 8) ctx.fillRect(100, sy, 40, 2);
  // Shrine and beacon
  ctx.fillStyle = '#7d725d';
  ctx.fillRect(100, 34, 40, 20);
  ctx.fillStyle = '#1a1424';
  ctx.fillRect(112, 40, 16, 14);
  ctx.fillStyle = '#ff2a85';
  ctx.fillRect(116, 14, 8, 20);
  ctx.fillStyle = '#ffe96b';
  ctx.fillRect(118, 6, 4, 10);
  // Moss
  ctx.fillStyle = '#4f7a3a';
  ctx.fillRect(8, 188, 22, 6);
  ctx.fillRect(196, 134, 14, 5);
  return canvas;
}

/** Long crumbling stone wall with a doorway and a worn top edge */
function createRuinWallSprite(): HTMLCanvasElement {
  const width = 200;
  const height = 110;
  const [canvas, ctx] = createCanvas(width, height);
  const stone = '#a89c80';
  const dark = '#7d725d';
  fillPoly(ctx, [[0, 110], [0, 40], [30, 34], [60, 50], [80, 20], [120, 20], [124, 110]], stone);
  fillPoly(ctx, [[150, 110], [150, 60], [176, 52], [200, 70], [200, 110]], stone);
  // Brick courses
  ctx.fillStyle = dark;
  for (let by = 50; by < 110; by += 14) {
    ctx.fillRect(0, by, 124, 2);
    if (by > 66) ctx.fillRect(150, by, 50, 2);
  }
  for (let by = 50, r = 0; by < 110; by += 14, r++) {
    for (let bx = (r % 2) * 10; bx < 124; bx += 20) ctx.fillRect(bx, by, 2, 14);
  }
  // Doorway
  ctx.fillStyle = '#1a1424';
  ctx.fillRect(86, 54, 28, 56);
  ctx.fillStyle = dark;
  ctx.fillRect(82, 50, 36, 6);
  // Fallen stones and moss
  fillPoly(ctx, [[124, 110], [130, 96], [146, 98], [150, 110]], dark);
  ctx.fillStyle = '#4f7a3a';
  ctx.fillRect(4, 38, 16, 5);
  ctx.fillRect(160, 54, 12, 4);
  return canvas;
}

/** Stone brazier on a pillar with a flickering flame */
function createRuinBrazierSprite(): HTMLCanvasElement {
  const width = 50;
  const height = 120;
  const [canvas, ctx] = createCanvas(width, height);
  ctx.fillStyle = '#7d725d';
  ctx.fillRect(8, 104, 34, 16);
  ctx.fillStyle = '#a89c80';
  ctx.fillRect(16, 52, 18, 54);
  ctx.fillStyle = '#7d725d';
  ctx.fillRect(26, 52, 8, 54);
  // Bowl
  fillPoly(ctx, [[4, 40], [46, 40], [38, 56], [12, 56]], '#a89c80');
  ctx.fillStyle = '#d6cbad';
  ctx.fillRect(4, 38, 42, 4);
  // Flame
  fillPoly(ctx, [[12, 40], [18, 18], [24, 30], [26, 4], [32, 26], [38, 16], [40, 40]], '#ff8a2a');
  fillPoly(ctx, [[20, 40], [25, 22], [30, 40]], '#ffe96b');
  return canvas;
}

/** A column lying on its side in two pieces */
function createRuinFallenColumnSprite(): HTMLCanvasElement {
  const width = 150;
  const height = 40;
  const [canvas, ctx] = createCanvas(width, height);
  ctx.fillStyle = '#a89c80';
  ctx.fillRect(0, 12, 92, 26);
  ctx.fillStyle = '#7d725d';
  ctx.fillRect(0, 30, 92, 8);
  ctx.fillStyle = '#d6cbad';
  ctx.fillRect(0, 12, 92, 3);
  ctx.fillStyle = '#968a70';
  for (let x = 6; x < 90; x += 12) ctx.fillRect(x, 15, 2, 20);
  ctx.fillStyle = '#a89c80';
  ctx.fillRect(100, 18, 46, 20);
  ctx.fillStyle = '#7d725d';
  ctx.fillRect(100, 32, 46, 6);
  ctx.fillStyle = '#4f7a3a';
  ctx.fillRect(30, 10, 14, 4);
  return canvas;
}

/** Tall standing stone with a glowing rune */
function createRuinMonolithSprite(): HTMLCanvasElement {
  const width = 56;
  const height = 170;
  const [canvas, ctx] = createCanvas(width, height);
  fillPoly(ctx, [[8, 170], [6, 40], [20, 10], [40, 16], [50, 44], [48, 170]], '#8a7f68');
  fillPoly(ctx, [[34, 170], [30, 14], [40, 16], [50, 44], [48, 170]], '#6b6150');
  ctx.fillStyle = '#2cf6ff';
  ctx.fillRect(22, 56, 4, 30);
  ctx.fillRect(16, 66, 16, 4);
  ctx.fillRect(20, 96, 8, 4);
  ctx.fillRect(22, 104, 4, 14);
  ctx.fillStyle = '#4f7a3a';
  ctx.fillRect(8, 150, 12, 8);
  return canvas;
}

// ---------------------------------------------------------------------------
// More tree styles
// ---------------------------------------------------------------------------

/** Tall royal palm: straight smooth pale trunk with a green crown shaft and a tidy crown */
function createRoyalPalmSprite(): HTMLCanvasElement {
  const width = 110;
  const height = 330;
  const [canvas, ctx] = createCanvas(width, height);
  const cx = 55;
  // Trunk tapering slightly, with faint rings
  for (let y = 70; y < height; y++) {
    const w = 10 + Math.round(((y - 70) / (height - 70)) * 6);
    ctx.fillStyle = '#a9a3b6';
    ctx.fillRect(cx - w / 2, y, w, 1);
    ctx.fillStyle = '#d8d2e4';
    ctx.fillRect(cx - w / 2 + 2, y, 2, 1);
    if (y % 14 === 0) {
      ctx.fillStyle = '#857f93';
      ctx.fillRect(cx - w / 2, y, w, 1);
    }
  }
  // Green crown shaft
  ctx.fillStyle = '#2e8f5a';
  ctx.fillRect(cx - 6, 48, 12, 26);
  ctx.fillStyle = '#4fc47f';
  ctx.fillRect(cx - 4, 48, 3, 26);
  // Arching fronds
  const fronds: Array<[number, number, string]> = [
    [-50, 10, '#0d6e4a'], [-44, -18, '#179e65'], [-20, -40, '#24cf80'], [4, -46, '#34e890'],
    [26, -38, '#24cf80'], [46, -16, '#179e65'], [50, 12, '#0d6e4a'], [-30, 26, '#127d52'], [32, 28, '#127d52'],
  ];
  for (const [dx, dy, colour] of fronds) {
    ctx.fillStyle = colour;
    for (let k = 0; k <= 14; k++) {
      const t = k / 14;
      const th = Math.max(2, Math.round((1 - t * 0.75) * 6));
      ctx.fillRect(Math.round(cx + dx * t), Math.round(50 + dy * t + t * t * 16), th + 2, th);
    }
  }
  return canvas;
}

/** Short bushy fan palm with a stout trunk */
function createFanPalmSprite(): HTMLCanvasElement {
  const width = 100;
  const height = 130;
  const [canvas, ctx] = createCanvas(width, height);
  const cx = 50;
  for (let y = 56; y < height; y += 5) {
    ctx.fillStyle = '#5c3a24';
    ctx.fillRect(cx - 8, y, 16, 5);
    ctx.fillStyle = y % 10 === 0 ? '#8c5638' : '#6d4429';
    ctx.fillRect(cx - 7, y, 14, 4);
  }
  // Fan of stiff leaves
  for (let i = 0; i < 13; i++) {
    const a = Math.PI * (1.05 + (i / 12) * 0.9);
    const len = 38 + (i % 3) * 6;
    ctx.strokeStyle = i % 2 === 0 ? '#1fa673' : '#2ed18a';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(cx, 58);
    ctx.lineTo(cx + Math.cos(a) * len, 58 + Math.sin(a) * len * 0.9);
    ctx.stroke();
  }
  ctx.fillStyle = '#0d6e4a';
  ctx.beginPath();
  ctx.arc(cx, 58, 10, 0, Math.PI * 2);
  ctx.fill();
  return canvas;
}

/** Spiky desert Joshua tree */
function createJoshuaTreeSprite(): HTMLCanvasElement {
  const width = 110;
  const height = 150;
  const [canvas, ctx] = createCanvas(width, height);
  ctx.strokeStyle = '#6b4a35';
  ctx.lineCap = 'round';
  const branch = (x1: number, y1: number, x2: number, y2: number, w: number): void => {
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  };
  branch(55, 150, 55, 80, 12);
  branch(55, 92, 30, 56, 8);
  branch(30, 56, 22, 30, 6);
  branch(55, 84, 82, 50, 8);
  branch(82, 50, 92, 26, 6);
  branch(55, 80, 58, 40, 7);
  const tuft = (x: number, y: number): void => {
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      ctx.strokeStyle = i % 2 === 0 ? '#5a8a3c' : '#7fb04e';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(a) * 12, y + Math.sin(a) * 12);
      ctx.stroke();
    }
  };
  tuft(22, 28);
  tuft(92, 24);
  tuft(58, 38);
  return canvas;
}

/** White-barked birch with a light, airy crown */
function createBirchSprite(): HTMLCanvasElement {
  const width = 80;
  const height = 210;
  const [canvas, ctx] = createCanvas(width, height);
  ctx.fillStyle = '#e9e6ef';
  ctx.fillRect(36, 70, 9, 140);
  ctx.fillStyle = '#2a2433';
  for (let y = 80; y < 205; y += 13) ctx.fillRect(36 + ((y * 7) % 5), y, 5, 2);
  const blobs: Array<[number, number, number, string]> = [
    [40, 64, 26, '#6cbf4e'], [26, 50, 18, '#8fd65e'], [54, 46, 20, '#7fcb55'], [40, 30, 20, '#a6e06c'],
    [24, 76, 14, '#5aa842'], [58, 74, 15, '#5aa842'],
  ];
  for (const [x, y, r, c] of blobs) {
    ctx.fillStyle = c;
    fillLeafClump(ctx, x, y, r, ctx.fillStyle);
  }
  return canvas;
}

/** Autumn maple: warm orange and red crown */
function createAutumnMapleSprite(): HTMLCanvasElement {
  const width = 150;
  const height = 190;
  const [canvas, ctx] = createCanvas(width, height);
  ctx.fillStyle = '#4a2a1c';
  ctx.fillRect(68, 100, 14, 90);
  ctx.fillRect(56, 110, 14, 6);
  ctx.fillRect(80, 104, 16, 6);
  const blobs: Array<[number, number, number, string]> = [
    [75, 84, 46, '#b8332a'], [44, 74, 30, '#e0582e'], [106, 72, 32, '#d9472b'], [75, 44, 36, '#f07a34'],
    [50, 44, 22, '#ffb04a'], [100, 40, 22, '#ff9a3c'], [75, 20, 18, '#ffc36b'],
  ];
  for (const [x, y, r, c] of blobs) {
    ctx.fillStyle = c;
    fillLeafClump(ctx, x, y, r, ctx.fillStyle);
  }
  return canvas;
}

/** Mediterranean stone pine: tall bare trunk with a flat umbrella crown */
function createUmbrellaPineSprite(): HTMLCanvasElement {
  const width = 190;
  const height = 210;
  const [canvas, ctx] = createCanvas(width, height);
  ctx.fillStyle = '#5c3a24';
  fillPoly(ctx, [[90, 210], [100, 210], [104, 70], [92, 70]], '#5c3a24');
  fillPoly(ctx, [[96, 110], [100, 104], [140, 72], [134, 70]], '#5c3a24');
  ctx.fillStyle = '#8c5638';
  ctx.fillRect(92, 80, 3, 130);
  const layers: Array<[number, number, number, number, string]> = [
    [95, 70, 88, 26, '#14523a'], [95, 58, 80, 22, '#1d6e4a'], [95, 48, 64, 18, '#2a8a5a'], [120, 66, 40, 14, '#1d6e4a'],
  ];
  for (const [x, y, rx, ry, c] of layers) {
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  return canvas;
}

// ---------------------------------------------------------------------------
// Beach props
// ---------------------------------------------------------------------------

/** Pastel striped beach hut on short legs */
function createBeachHutSprite(body: string, stripe: string): HTMLCanvasElement {
  const width = 90;
  const height = 100;
  const [canvas, ctx] = createCanvas(width, height);
  ctx.fillStyle = '#7a5a46';
  ctx.fillRect(12, 84, 6, 16);
  ctx.fillRect(72, 84, 6, 16);
  ctx.fillStyle = '#1b0d29';
  ctx.fillRect(6, 36, 78, 50);
  for (let x = 9; x < 81; x += 12) {
    ctx.fillStyle = body;
    ctx.fillRect(x, 39, 6, 46);
    ctx.fillStyle = stripe;
    ctx.fillRect(x + 6, 39, 6, 46);
  }
  fillPoly(ctx, [[0, 40], [45, 6], [90, 40]], '#1b0d29');
  fillPoly(ctx, [[6, 38], [45, 10], [84, 38]], '#fff5ec');
  ctx.fillStyle = '#2c1a3a';
  ctx.fillRect(34, 54, 22, 32);
  ctx.fillStyle = '#ffe96b';
  ctx.fillRect(38, 58, 14, 10);
  return canvas;
}

/** Thatched tiki bar with neon sign and stools */
function createTikiBarSprite(): HTMLCanvasElement {
  const width = 150;
  const height = 120;
  const [canvas, ctx] = createCanvas(width, height);
  ctx.fillStyle = '#5c3a24';
  ctx.fillRect(14, 40, 8, 80);
  ctx.fillRect(128, 40, 8, 80);
  fillPoly(ctx, [[0, 46], [75, 6], [150, 46], [140, 52], [10, 52]], '#c9a050');
  for (let x = 4; x < 146; x += 7) {
    ctx.fillStyle = x % 14 === 4 ? '#a8833c' : '#e0bb63';
    ctx.fillRect(x, 44, 4, 10);
  }
  ctx.fillStyle = '#6d4429';
  ctx.fillRect(20, 78, 110, 34);
  ctx.fillStyle = '#8c5638';
  ctx.fillRect(16, 74, 118, 6);
  ctx.fillStyle = '#ff2a85';
  ctx.fillRect(44, 58, 62, 14);
  ctx.font = 'bold 11px ui-monospace, Menlo, Consolas, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('TIKI BAR', 75, 65);
  for (const x of [34, 66, 98]) {
    ctx.fillStyle = '#2cf6ff';
    ctx.fillRect(x, 104, 14, 4);
    ctx.fillStyle = '#5c3a24';
    ctx.fillRect(x + 5, 108, 4, 12);
  }
  return canvas;
}

/** Rack of colourful surfboards stuck in the sand */
function createSurfboardsSprite(): HTMLCanvasElement {
  const width = 100;
  const height = 110;
  const [canvas, ctx] = createCanvas(width, height);
  const boards = ['#ff2a85', '#2cf6ff', '#ffe96b', '#5cff9d', '#ff9b4a'];
  boards.forEach((c, i) => {
    const x = 12 + i * 17;
    const h = 80 + (i % 2) * 18;
    ctx.fillStyle = '#1b0d29';
    ctx.beginPath();
    ctx.ellipse(x, 110 - h / 2, 8, h / 2, (i - 2) * 0.08, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.ellipse(x, 110 - h / 2, 6, h / 2 - 2, (i - 2) * 0.08, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x - 1, 110 - h + 8, 2, h - 16);
  });
  return canvas;
}

/** Sailboat out on the water */
function createSailboatSprite(): HTMLCanvasElement {
  const width = 90;
  const height = 110;
  const [canvas, ctx] = createCanvas(width, height);
  fillPoly(ctx, [[44, 10], [44, 84], [10, 84]], '#fff5ec');
  fillPoly(ctx, [[48, 22], [48, 84], [78, 84]], '#ff2a85');
  ctx.fillStyle = '#3a3158';
  ctx.fillRect(44, 6, 4, 82);
  fillPoly(ctx, [[4, 88], [86, 88], [74, 102], [16, 102]], '#1b0d29');
  fillPoly(ctx, [[8, 88], [82, 88], [72, 98], [18, 98]], '#2cf6ff');
  ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
  ctx.fillRect(10, 104, 70, 2);
  return canvas;
}

/** Beach volleyball net between two poles */
function createVolleyballNetSprite(): HTMLCanvasElement {
  const width = 160;
  const height = 80;
  const [canvas, ctx] = createCanvas(width, height);
  ctx.fillStyle = '#d9d2ee';
  ctx.fillRect(8, 10, 5, 70);
  ctx.fillRect(147, 10, 5, 70);
  ctx.fillStyle = '#1b0d29';
  ctx.fillRect(12, 14, 136, 3);
  ctx.strokeStyle = 'rgba(27, 13, 41, 0.6)';
  ctx.lineWidth = 1;
  for (let x = 14; x < 148; x += 8) {
    ctx.beginPath();
    ctx.moveTo(x, 17);
    ctx.lineTo(x, 40);
    ctx.stroke();
  }
  for (let y = 21; y < 41; y += 6) {
    ctx.beginPath();
    ctx.moveTo(12, y);
    ctx.lineTo(148, y);
    ctx.stroke();
  }
  ctx.fillStyle = '#ffe96b';
  ctx.beginPath();
  ctx.arc(110, 6, 5, 0, Math.PI * 2);
  ctx.fill();
  return canvas;
}

/** Striped lighthouse with a glowing lamp room */
function createLighthouseSprite(): HTMLCanvasElement {
  const width = 80;
  const height = 260;
  const [canvas, ctx] = createCanvas(width, height);
  // Tapered striped tower
  for (let y = 60; y < height; y++) {
    const t = (y - 60) / (height - 60);
    const w = 22 + t * 22;
    ctx.fillStyle = Math.floor((y - 60) / 28) % 2 === 0 ? '#f8f3ff' : '#ff2a85';
    ctx.fillRect(40 - w / 2, y, w, 1);
  }
  ctx.fillStyle = 'rgba(40, 20, 60, 0.25)';
  fillPoly(ctx, [[40, 60], [51, 60], [62, 260], [40, 260]], 'rgba(40, 20, 60, 0.25)');
  // Gallery + lamp
  ctx.fillStyle = '#1b0d29';
  ctx.fillRect(22, 54, 36, 8);
  ctx.fillRect(28, 26, 24, 28);
  const glow = ctx.createRadialGradient(40, 40, 2, 40, 40, 30);
  glow.addColorStop(0, 'rgba(255, 245, 180, 1)');
  glow.addColorStop(0.4, 'rgba(255, 233, 107, 0.8)');
  glow.addColorStop(1, 'rgba(255, 233, 107, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(10, 10, 60, 60);
  ctx.fillStyle = '#1b0d29';
  fillPoly(ctx, [[26, 26], [40, 8], [54, 26]], '#1b0d29');
  return canvas;
}

/** Dark sea rocks with surf around them */
function createSeaRockSprite(): HTMLCanvasElement {
  const width = 110;
  const height = 60;
  const [canvas, ctx] = createCanvas(width, height);
  fillPoly(ctx, [[4, 56], [18, 20], [40, 8], [60, 24], [72, 14], [96, 30], [106, 56]], '#3a3158');
  fillPoly(ctx, [[18, 20], [40, 8], [48, 18], [30, 30]], '#5c4f8a');
  fillPoly(ctx, [[72, 14], [96, 30], [84, 32]], '#5c4f8a');
  ctx.fillStyle = '#f2fdff';
  ctx.fillRect(0, 54, 110, 4);
  ctx.fillRect(10, 50, 20, 3);
  ctx.fillRect(70, 50, 26, 3);
  return canvas;
}

// Music pickups

/**
 * Chunky pixel sprite from a per-pixel colour function (null = empty), with a dark outline
 * added around the shape, scaled up `px` times, over a soft neon glow.
 */
function createPixelPickup(
  w: number,
  h: number,
  px: number,
  glow: string,
  colourAt: (x: number, y: number) => string | null,
): HTMLCanvasElement {
  const pad = 3;
  const gw = w + pad * 2;
  const gh = h + pad * 2;
  const grid: Array<string | null> = [];
  for (let y = 0; y < gh; y++) {
    for (let x = 0; x < gw; x++) grid.push(colourAt(x - pad, y - pad));
  }
  const filled = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < gw && y < gh && grid[y * gw + x] !== null;
  const [canvas, ctx] = createCanvas(gw * px, gh * px);
  // Soft glow behind
  const cx = (gw * px) / 2;
  const cy = (gh * px) / 2;
  const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, (Math.max(gw, gh) * px) / 2);
  g.addColorStop(0, glow);
  g.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, gw * px, gh * px);
  for (let y = 0; y < gh; y++) {
    for (let x = 0; x < gw; x++) {
      let c = grid[y * gw + x];
      if (!c && (filled(x - 1, y) || filled(x + 1, y) || filled(x, y - 1) || filled(x, y + 1))) c = '#1a0630';
      if (!c) continue;
      ctx.fillStyle = c;
      ctx.fillRect(x * px, y * px, px, px);
    }
  }
  return canvas;
}

/** Inside an ellipse tilted like a written note head */
const inNoteHead = (x: number, y: number, cx: number, cy: number): boolean => {
  const dx = x + 0.5 - cx;
  const dy = y + 0.5 - cy;
  const a = -0.45;
  const u = dx * Math.cos(a) - dy * Math.sin(a);
  const v = dx * Math.sin(a) + dy * Math.cos(a);
  return (u * u) / 16 + (v * v) / 7 <= 1;
};

/** Gold eighth note */
function createNoteSprite(): HTMLCanvasElement {
  const gold = '#ffe96b';
  const shade = '#ffb03a';
  const shine = '#fffbe0';
  return createPixelPickup(14, 20, 3, 'rgba(255, 220, 90, 0.55)', (x, y) => {
    if (inNoteHead(x, y, 5, 16)) return x < 4 && y < 16 ? shine : y > 16 ? shade : gold;
    if (x >= 8 && x <= 9 && y >= 1 && y <= 15) return x === 8 ? gold : shade;
    // Flag curling down from the top of the stem
    const fy = y - 1;
    if (fy >= 0 && fy <= 9 && x >= 10 && x <= 13) {
      const reach = fy < 3 ? 1 + fy : fy < 6 ? 4 : 4 - (fy - 5);
      if (x - 10 < reach && x - 10 >= Math.max(0, reach - 2)) return '#ff6fb0';
    }
    return null;
  });
}

/** Cyan double note (two beamed eighths), worth 2 */
function createDoubleNoteSprite(): HTMLCanvasElement {
  const cyan = '#2cf6ff';
  const shade = '#18a8d8';
  const shine = '#e6feff';
  return createPixelPickup(20, 20, 3, 'rgba(60, 230, 255, 0.55)', (x, y) => {
    for (const [hx, hy] of [
      [4, 16],
      [15, 14],
    ]) {
      if (inNoteHead(x, y, hx, hy)) return x < hx - 1 && y < hy ? shine : y > hy ? shade : cyan;
    }
    if (x >= 7 && x <= 8 && y >= 3 && y <= 15) return x === 7 ? cyan : shade;
    if (x >= 18 && x <= 19 && y >= 1 && y <= 13) return x === 18 ? cyan : shade;
    // Slanted beam joining the stems
    const beamTop = 3 - ((x - 7) * 2) / 12;
    if (x >= 7 && x <= 19 && y >= Math.round(beamTop) && y <= Math.round(beamTop) + 2) return '#ff6fb0';
    return null;
  });
}

/** Vinyl record with a pink label, worth 5 */
function createVinylSprite(): HTMLCanvasElement {
  const r = 10;
  return createPixelPickup(21, 21, 3, 'rgba(255, 60, 160, 0.6)', (x, y) => {
    const dx = x + 0.5 - 10.5;
    const dy = y + 0.5 - 10.5;
    const d = Math.hypot(dx, dy);
    if (d > r) return null;
    if (d < 1.2) return null; // spindle hole
    if (d < 3.6) return d < 2.2 ? '#ffe96b' : '#ff2a85';
    // Shine across the grooves
    const ang = Math.atan2(dy, dx);
    if (Math.abs(ang + 2.2) < 0.25 && d > 4.5 && d < 9) return '#9b8cc8';
    if (Math.abs(ang - 0.95) < 0.18 && d > 5 && d < 8.5) return '#6a5c98';
    return Math.round(d) % 2 === 0 ? '#2e2448' : '#15101f';
  });
}

function buildPickupSprites(): Record<CollectibleKind, HTMLCanvasElement> {
  return { note: createNoteSprite(), doubleNote: createDoubleNoteSprite(), vinyl: createVinylSprite() };
}

/** Build all procedural retro sprites synchronously on offscreen canvases */
export function buildSpriteAtlas(): SpriteAtlas {
  const uprightPalm: PalmVariantConfig = {
    width: 112,
    height: 360,
    baseX: 46,
    leanX: 16,
    curvePower: 1.0,
    crownTilt: 0.15,
  };
  const archPalm: PalmVariantConfig = {
    width: 152,
    height: 350,
    baseX: 38,
    leanX: 54,
    curvePower: 1.25,
    crownTilt: 0.6,
  };
  const overhangPalm: PalmVariantConfig = {
    width: 196,
    height: 340,
    baseX: 34,
    leanX: 94,
    curvePower: 1.45,
    crownTilt: 1.0,
  };

  // Building variants: other colours, window patterns and signs. A sprite picks one by its
  // `variant` number (see RoadsideSprite), so a street is not made of identical copies.
  const propVariants: Partial<Record<RoadsideSpriteKind, HTMLCanvasElement[]>> = {};
  const propGlow: Partial<Record<RoadsideSpriteKind, HTMLCanvasElement[]>> = {};
  const addBuildings = (kind: RoadsideSpriteKind, makers: Array<() => HTMLCanvasElement>): void => {
    propVariants[kind] = [];
    propGlow[kind] = [];
    for (const make of makers) {
      glowSink = [];
      const canvas = make();
      propGlow[kind]!.push(bakeGlow(canvas.width, canvas.height, glowSink));
      glowSink = null;
      propVariants[kind]!.push(canvas);
    }
  };
  addBuildings('miamiHotel', HOTEL_STYLES.map((st) => () => createMiamiHotelSprite(st)));
  addBuildings('miamiClub', CLUB_STYLES.map((st) => () => createMiamiClubSprite(st)));
  addBuildings('miamiTower', TOWER_STYLES.map((st) => () => createMiamiTowerSprite(st)));
  const neonMakers = (first: number): Array<() => HTMLCanvasElement> =>
    NEON_TOWER_STYLES.map((st, i) => () => {
      const [neon, accent] = NEON_TOWER_COLOURS[(i + first) % NEON_TOWER_COLOURS.length];
      return createNeonTowerSprite(neon, accent, st);
    });
  addBuildings('neonTowerPink', neonMakers(0));
  addBuildings('neonTowerCyan', neonMakers(1));

  const props: Record<RoadsideSpriteKind, HTMLCanvasElement> = {
    palmLeftUpright: createPalmSprite(false, uprightPalm),
    palmRightUpright: createPalmSprite(true, uprightPalm),
    palmLeftArch: createPalmSprite(false, archPalm),
    palmRightArch: createPalmSprite(true, archPalm),
    palmLeftOverhang: createPalmSprite(false, overhangPalm),
    palmRightOverhang: createPalmSprite(true, overhangPalm),
    pine: createPineSprite(),
    cypress: createCypressSprite(),
    jacaranda: createJacarandaSprite(),
    banyan: createBanyanSprite(),
    bush: createBushSprite(),
    miamiHotel: createMiamiHotelSprite(),
    miamiClub: createMiamiClubSprite(),
    miamiTower: createMiamiTowerSprite(),
    billboardTurbo: createBillboardTurboSprite(),
    billboardSynth: createBillboardSynthSprite(),
    billboardBeach: createBillboardBeachSprite(),
    chevronLeft: createChevronSprite('left'),
    chevronRight: createChevronSprite('right'),
    column: createColumnSprite(),
    forkGantry: createForkGantrySprite('FOREST', '#0b6a3f', 'BEACH', '#0a8fb8'),
    forkGantryForest: createForkGantrySprite('RUINS', '#7a6a3a', 'DEEP FOREST', '#0d4f34'),
    forkGantryBeach: createForkGantrySprite('NEON CITY', '#6a1b7a', 'COAST HWY', '#0a8fb8'),
    forkGantryShore: createForkGantrySprite('DESERT', '#b0552f', 'SURF COAST', '#0a8fb8'),
    forkGantryRuins: createForkGantrySprite('TEMPLE', '#7a6a3a', 'AUTUMN', '#b0552f'),
    forkGantryWoods: createForkGantrySprite('MISTY HOLLOW', '#0d4f34', 'CYPRESS', '#2f6a4a'),
    forkGantryNeon: createForkGantrySprite('DOWNTOWN', '#6a1b7a', 'CAUSEWAY', '#1b4f9a'),
    startBanner: createLineBannerSprite('START', '#2cf6ff'),
    finishBanner: createLineBannerSprite('FINISH', '#ff2a85'),
    beachUmbrella: createBeachUmbrellaSprite(),
    lifeguardTower: createLifeguardTowerSprite(),
    cactus: createCactusSprite(),
    mesa: createMesaSprite(),
    dryShrub: createDryShrubSprite(),
    neonTowerPink: createNeonTowerSprite('#ff2a85', '#2cf6ff'),
    neonTowerCyan: createNeonTowerSprite('#2cf6ff', '#ffe96b'),
    neonSignArcade: createNeonSignSprite('ARCADE', '#3b0e57', '#ff2a85'),
    neonSignDisco: createNeonSignSprite('DISCO', '#06343f', '#2cf6ff'),
    streetLight: createStreetLightSprite(),
    ruinColumn: createRuinColumnSprite(false),
    ruinColumnBroken: createRuinColumnSprite(true),
    ruinArch: createRuinArchSprite(),
    obelisk: createObeliskSprite(),
    ruinStatue: createRuinStatueSprite(),
    ruinTemple: createRuinTempleSprite(),
    ruinPyramid: createRuinPyramidSprite(),
    ruinWall: createRuinWallSprite(),
    ruinBrazier: createRuinBrazierSprite(),
    ruinFallenColumn: createRuinFallenColumnSprite(),
    ruinMonolith: createRuinMonolithSprite(),
    rubble: createRubbleSprite(),
    royalPalm: createRoyalPalmSprite(),
    fanPalm: createFanPalmSprite(),
    joshuaTree: createJoshuaTreeSprite(),
    birch: createBirchSprite(),
    autumnMaple: createAutumnMapleSprite(),
    umbrellaPine: createUmbrellaPineSprite(),
    beachHutPink: createBeachHutSprite('#ff8fb8', '#fff5ec'),
    beachHutMint: createBeachHutSprite('#9cf0e8', '#fff5ec'),
    tikiBar: createTikiBarSprite(),
    surfboards: createSurfboardsSprite(),
    sailboat: createSailboatSprite(),
    volleyballNet: createVolleyballNetSprite(),
    lighthouse: createLighthouseSprite(),
    seaRock: createSeaRockSprite(),
  };

  // Everything else gets recoloured copies (the first is the original)
  for (const kind of Object.keys(PROP_TINTS) as RoadsideSpriteKind[]) {
    if (propVariants[kind]) continue;
    propVariants[kind] = PROP_TINTS[kind]!.map((t) => (t === NO_TINT ? props[kind] : tintSprite(props[kind], t)));
    // Trees that can appear in Autumn Roads also get the autumn colours, after the green shades
    if (AUTUMN_TREE_KINDS.has(kind)) {
      propVariants[kind]!.push(...AUTUMN_LEAVES.map((t) => tintSprite(props[kind], t)));
    }
  }

  const car = buildCarSpriteSet();

  return {
    roadLight: createRoadSprite(true),
    roadDark: createRoadSprite(false),
    mountains: createMountainsSprite(),
    moon: createMoonSprite(),
    hills: createHillsSprite(),
    car,
    trafficCar: buildWhiteCarSpriteSet(buildCarSpriteSet(TRAFFIC_CAR_CAM_Z)),
    trafficCarGreen: buildGreenPorscheSpriteSet(),
    props,
    propVariants,
    propGlow,
    pickups: buildPickupSprites(),
  };
}
