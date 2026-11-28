import type { RoadsideSpriteKind, SpriteAtlas } from '../types';
import { ROAD_SPRITE_WIDTH_RATIO, SCREEN_WIDTH } from '../engine/constants';
import { buildCarSpriteSet } from './carSprite';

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

/** Seamless horizontally-wrapping distant synthwave mountain range */
function createMountainsSprite(): HTMLCanvasElement {
  const width = SCREEN_WIDTH;
  const height = 148;
  const [canvas, ctx] = createCanvas(width, height);

  const ridge = (x: number, phase: number, amp1: number, amp2: number, base: number): number => {
    const t = (x / width) * Math.PI * 2;
    const h =
      Math.abs(Math.sin(t * 2 + phase)) * amp1 +
      Math.abs(Math.cos(t * 5 - phase)) * amp2 +
      Math.sin(t * 9 + phase) * 6;
    return Math.round(base - h);
  };

  ctx.fillStyle = '#3c1659';
  ctx.beginPath();
  ctx.moveTo(0, height);
  for (let x = 0; x <= width; x += 2) {
    ctx.lineTo(x, ridge(x, 0.4, 68, 28, height - 20));
  }
  ctx.lineTo(width, height);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#250e42';
  ctx.beginPath();
  ctx.moveTo(0, height);
  for (let x = 0; x <= width; x += 2) {
    ctx.lineTo(x, ridge(x, 2.1, 48, 24, height - 8));
  }
  ctx.lineTo(width, height);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#ff4fa3';
  for (let x = 0; x < width; x += 2) {
    const y = ridge(x, 2.1, 48, 24, height - 8);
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

/** Towering OutRun-style leaning coastal palm tree sprite */
function createPalmSprite(flip: boolean): HTMLCanvasElement {
  const width = 88;
  const height = 176;
  const [canvas, ctx] = createCanvas(width, height);

  if (flip) {
    ctx.translate(width, 0);
    ctx.scale(-1, 1);
  }

  // Tall, gracefully curved segmented palm trunk
  const segments = 28;
  for (let i = 0; i < segments; i++) {
    const t = i / (segments - 1);
    const x = Math.round(36 + Math.sin(t * 1.45) * 14);
    const y = Math.round(height - 6 - i * 4.9);
    const w = Math.max(4, Math.round(11 - t * 6));
    // Dark outline + warm sunlit/shaded trunk rings
    ctx.fillStyle = '#331c14';
    ctx.fillRect(x - 1, y, w + 2, 6);
    ctx.fillStyle = i % 2 === 0 ? '#8c5638' : '#693d26';
    ctx.fillRect(x, y, w, 5);
    ctx.fillStyle = '#b3754f';
    ctx.fillRect(x + 1, y, Math.max(2, Math.floor(w * 0.35)), 4);
  }

  // Coconuts tucked under the crown
  const cx = 50;
  const cy = 36;
  ctx.fillStyle = '#472515';
  ctx.fillRect(cx - 5, cy + 2, 5, 5);
  ctx.fillRect(cx + 1, cy + 3, 5, 5);
  ctx.fillRect(cx - 2, cy + 5, 5, 5);

  // Sweeping layered palm fronds radiating from crown
  const fronds: Array<[number, number, number, string]> = [
    [-38, -8, 16, '#0d6e4a'],
    [-42, 8, 18, '#179e65'],
    [-32, 22, 16, '#127d52'],
    [-26, -24, 14, '#24cf80'],
    [-6, -30, 12, '#34e890'],
    [16, -26, 14, '#24cf80'],
    [32, -12, 16, '#179e65'],
    [34, 8, 18, '#127d52'],
    [22, 22, 16, '#0d6e4a'],
  ];

  for (const [dx, dy, droop, color] of fronds) {
    ctx.fillStyle = color;
    for (let s = 0; s <= 15; s++) {
      const t = s / 15;
      const fx = Math.round(cx + dx * t);
      const fy = Math.round(cy + dy * t + t * t * droop);
      const thickness = Math.max(2, Math.round((1 - t * 0.78) * 6));
      ctx.fillRect(fx, fy, thickness + 3, thickness);
      // Leaflets hanging slightly below frond spine
      if (s > 3 && s % 2 === 0) {
        ctx.fillRect(fx, fy + thickness, 2, Math.max(2, Math.round((1 - t) * 5)));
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

/** Build all procedural retro sprites synchronously on offscreen canvases */
export function buildSpriteAtlas(): SpriteAtlas {
  const props: Record<RoadsideSpriteKind, HTMLCanvasElement> = {
    palmLeft: createPalmSprite(false),
    palmRight: createPalmSprite(true),
    pine: createPineSprite(),
    bush: createBushSprite(),
    billboardTurbo: createBillboardTurboSprite(),
    billboardSynth: createBillboardSynthSprite(),
    billboardBeach: createBillboardBeachSprite(),
    chevronLeft: createChevronSprite('left'),
    chevronRight: createChevronSprite('right'),
    column: createColumnSprite(),
  };

  const car = buildCarSpriteSet();

  return {
    roadLight: createRoadSprite(true),
    roadDark: createRoadSprite(false),
    mountains: createMountainsSprite(),
    hills: createHillsSprite(),
    car,
    props,
  };
}
