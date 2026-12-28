import finishBannerUrl from './finishBanner.webp';
import forkGantryBaseUrl from './forkGantryBase.webp';
import bridgeTowerUrl from './bridgeTower.webp';
import beachSheetUrl from './beachSheet.webp';
import treesSheetUrl from './treesSheet.webp';
import neonCitySheetUrl from './neonCitySheet.webp';
import desertEgyptSheetUrl from './desertEgyptSheet.webp';
import lakesSheetUrl from './lakesSheet.webp';
import ruinsSheetUrl from './ruinsSheet.webp';
import landmarksSheetUrl from './landmarksSheet.webp';
import alpineSheetUrl from './alpineSheet.webp';
import volcanicSheetUrl from './volcanicSheet.webp';
import mojaveSheetUrl from './mojaveSheet.webp';
import amalfiSheetUrl from './amalfiSheet.webp';
import expresswaySheetUrl from './expresswaySheet.webp';
import expresswayGantryUrl from './expresswayGantry.webp';
import type { CollectibleKind, RoadsideSpriteKind } from '../types';

type Rect = readonly [x: number, y: number, w: number, h: number];

export interface WorldHdSprites {
  props: Partial<Record<RoadsideSpriteKind, HTMLCanvasElement>>;
  variants: Partial<Record<RoadsideSpriteKind, HTMLCanvasElement[]>>;
  glows: Partial<Record<RoadsideSpriteKind, HTMLCanvasElement[]>>;
  pickups: Record<CollectibleKind, HTMLCanvasElement>;
}

const BEACH_RECTS: Readonly<Record<string, Rect>> = {
  lighthouse: [8, 8, 116, 380],
  lifeguardTower: [132, 8, 307, 280],
  tikiBar: [447, 8, 282, 260],
  sailboat: [737, 8, 239, 260],
  beachHutPink: [984, 8, 228, 220],
  beachHutMint: [8, 396, 194, 220],
  beachUmbrella: [210, 396, 225, 220],
  surfboards: [443, 396, 220, 220],
  volleyballNet: [671, 396, 441, 180],
  seaRock: [8, 624, 280, 180],
};

const TREE_RECTS: Readonly<Record<string, Rect>> = {
  cypress: [8, 8, 109, 380],
  birch: [125, 8, 225, 360],
  pine: [358, 8, 233, 340],
  autumnMaple: [599, 8, 404, 340],
  umbrellaPine: [1011, 8, 378, 340],
  banyan: [8, 396, 481, 320],
};

const NEON_RECTS: Readonly<Record<string, Rect>> = {
  neonTowerPink0: [8, 8, 126, 520],
  neonTowerCyan0: [142, 8, 163, 520],
  neonTowerPink1: [313, 8, 152, 520],
  neonSignArcade: [473, 8, 96, 280],
  neonSignDisco: [577, 8, 96, 280],
  streetLight: [681, 8, 156, 280],
};

const DESERT_EGYPT_RECTS: Readonly<Record<string, Rect>> = {
  pharaohColossus: [8, 8, 144, 380],
  lotusColumn: [160, 8, 138, 360],
  templePylon: [306, 8, 598, 320],
  cactus: [912, 8, 218, 300],
  joshuaTree: [8, 396, 393, 300],
  egyptPyramid: [409, 396, 558, 300],
  mesa: [8, 704, 550, 280],
  anubisShrine: [566, 704, 184, 280],
  sphinx: [758, 704, 417, 250],
  papyrus: [1183, 704, 146, 240],
  dryShrub: [8, 992, 171, 140],
};

const LAKES_RECTS: Readonly<Record<string, Rect>> = {
  waterfall: [8, 8, 434, 320],
  fell: [450, 8, 518, 260],
  kirkstoneInn: [8, 336, 465, 260],
  crag: [481, 336, 374, 220],
  drystoneWall: [863, 336, 288, 150],
  woodenFence: [8, 604, 286, 150],
  bracken: [302, 604, 265, 150],
  herdwick: [575, 604, 171, 140],
};

const RUINS_RECTS: Readonly<Record<string, Rect>> = {
  ruinStatue: [8, 8, 148, 380],
  obelisk: [164, 8, 88, 360],
  ruinTemple: [260, 8, 400, 320],
  ruinPyramid: [668, 8, 487, 320],
  ruinArch: [8, 396, 316, 320],
  ruinColumn: [332, 396, 119, 320],
  ruinMonolith: [459, 396, 154, 320],
  ruinColumnBroken: [621, 396, 136, 300],
  ruinBrazier: [765, 396, 118, 260],
  ruinWall: [8, 724, 535, 240],
  ruinFallenColumn: [551, 724, 325, 140],
  rubble: [884, 724, 270, 140],
};

const LANDMARK_RECTS: Readonly<Record<string, Rect>> = {
  boardwalkWheel: [8, 8, 366, 360],
  neonJukebox: [382, 8, 333, 360],
  decoCrown: [723, 8, 255, 360],
  forestLookout: [986, 8, 274, 360],
  canyonNeedle: [8, 376, 409, 360],
  marinaSails: [425, 376, 368, 340],
  surfWave: [801, 376, 409, 340],
  jackalGate: [1218, 376, 279, 340],
  autumnMill: [8, 744, 424, 320],
  sunDial: [440, 744, 232, 300],
  desertObservatory: [680, 744, 370, 300],
  mistViaduct: [1058, 744, 517, 280],
  timberTrestle: [8, 1072, 472, 260],
  bridgeHanger: [488, 1072, 520, 240],
};

const PICKUP_RECTS: Readonly<Record<CollectibleKind, Rect>> = {
  note: [1016, 1072, 69, 96],
  doubleNote: [1093, 1072, 82, 96],
  vinyl: [1183, 1072, 96, 96],
};

const ALPINE_RECTS: Readonly<Record<string, Rect>> = {
  snowPine: [8, 8, 237, 360],
  glacierSpire: [253, 8, 313, 360],
  alpineChalet: [574, 8, 397, 320],
  skiSign: [979, 8, 156, 240],
  snowCrag: [8, 376, 311, 240],
  snowDrift: [327, 376, 321, 160],
};

const VOLCANIC_RECTS: Readonly<Record<string, Rect>> = {
  tikiTotem: [8, 8, 275, 340],
  lavaCliff: [291, 8, 392, 340],
  coralArch: [691, 8, 444, 300],
  volcanicRock: [8, 356, 320, 280],
  outriggerCanoe: [336, 356, 303, 240],
  tropicalFern: [647, 356, 244, 200],
};

const MOJAVE_RECTS: Readonly<Record<string, Rect>> = {
  desertTower: [8, 8, 136, 380],
  vegasSign: [152, 8, 221, 360],
  desertPalm: [381, 8, 346, 360],
  vegasMotel: [735, 8, 476, 320],
  neonDiner: [8, 396, 568, 300],
  routeSign: [584, 396, 161, 260],
};

const AMALFI_RECTS: Readonly<Record<string, Rect>> = {
  bellTower: [8, 8, 136, 380],
  tuscanVilla: [152, 8, 560, 340],
  oliveTree: [720, 8, 388, 320],
  stoneViaduct: [8, 396, 478, 300],
  lemonGrove: [494, 396, 255, 220],
  terracottaWall: [757, 396, 411, 170],
};

const EXPRESSWAY_RECTS: Readonly<Record<string, Rect>> = {
  neonBillTower: [8, 8, 255, 440],
  flyoverPillar: [271, 8, 267, 420],
  sodiumLamp: [546, 8, 375, 320],
  tollBooth: [929, 8, 329, 280],
  metroSign: [8, 456, 235, 280],
  soundBarrier: [251, 456, 340, 200],
};

/** Large, high-contrast eye-level highway signboard panels mounted across `src/assets/forkGantryBase.webp` (1280×350) */
const FORK_LEFT_BOARD: Rect = [118, 20, 484, 152];
const FORK_RIGHT_BOARD: Rect = [678, 20, 484, 152];

const FORK_GANTRY_SPECS: ReadonlyArray<{
  kind: RoadsideSpriteKind;
  leftLabel: string;
  leftColor: string;
  rightLabel: string;
  rightColor: string;
}> = [
  { kind: 'forkGantry', leftLabel: 'FOREST', leftColor: '#128550', rightLabel: 'BEACH', rightColor: '#0ca4d4' },
  { kind: 'forkGantryForest', leftLabel: 'RUINS', leftColor: '#9c8344', rightLabel: 'DEEP FOREST', rightColor: '#136e48' },
  { kind: 'forkGantryBeach', leftLabel: 'NEON CITY', leftColor: '#9226a8', rightLabel: 'COAST HWY', rightColor: '#0ca4d4' },
  { kind: 'forkGantryShore', leftLabel: 'CYPRESS', leftColor: '#2c7d4b', rightLabel: 'SURF COAST', rightColor: '#0ca4d4' },
  { kind: 'forkGantryRuins', leftLabel: 'TEMPLE', leftColor: '#9c8344', rightLabel: 'DESERT', rightColor: '#cc6032' },
  { kind: 'forkGantryWoods', leftLabel: 'ALPINE PASS', leftColor: '#1f70b8', rightLabel: 'AUTUMN', rightColor: '#d4621c' },
  { kind: 'forkGantryNeon', leftLabel: 'DOWNTOWN', leftColor: '#9226a8', rightLabel: 'CAUSEWAY', rightColor: '#2266c4' },
];

/** Kinds that receive an automatic nighttime emissive glow map extracted from their neon/lit pixels */
const GLOW_KINDS: ReadonlySet<RoadsideSpriteKind> = new Set([
  'neonTowerPink',
  'neonTowerCyan',
  'neonSignArcade',
  'neonSignDisco',
  'streetLight',
  'tikiBar',
  'lighthouse',
  'kirkstoneInn',
  'ruinBrazier',
  'obelisk',
  'ruinMonolith',
  'neonJukebox',
  'desertObservatory',
  'alpineChalet',
  'tikiTotem',
  'lavaCliff',
  'vegasMotel',
  'neonDiner',
  'vegasSign',
  'desertTower',
  'routeSign',
  'flyoverPillar',
  'sodiumLamp',
  'neonBillTower',
  'soundBarrier',
  'tollBooth',
  'metroSign',
  'expresswayGantry',
  'forkGantry',
  'forkGantryForest',
  'forkGantryBeach',
  'forkGantryShore',
  'forkGantryRuins',
  'forkGantryWoods',
  'forkGantryNeon',
]);

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load HD sprite sheet: ${url}`));
    img.src = url;
  });
}

function sliceRect(img: HTMLImageElement, [x, y, w, h]: Rect): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  if (!ctx) throw new Error('Could not acquire 2D context for HD sprite slice');
  ctx.drawImage(img, x, y, w, h, 0, 0, w, h);
  return c;
}

function sliceScaled(img: HTMLImageElement, [x, y, w, h]: Rect, outW: number, outH: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = outW;
  c.height = outH;
  const ctx = c.getContext('2d');
  if (!ctx) throw new Error('Could not acquire 2D context for HD pickup');
  const scale = Math.min(outW / w, outH / h);
  const dw = Math.round(w * scale);
  const dh = Math.round(h * scale);
  ctx.drawImage(img, x, y, w, h, Math.round((outW - dw) / 2), Math.round((outH - dh) / 2), dw, dh);
  return c;
}

/** Extracts a soft additive night-glow map from bright neon tubes, flames, runes, and lit windows */
function extractEmissiveGlow(src: HTMLCanvasElement): HTMLCanvasElement {
  const w = src.width;
  const h = src.height;
  const raw = document.createElement('canvas');
  raw.width = w;
  raw.height = h;
  const rctx = raw.getContext('2d', { willReadFrequently: true });
  if (!rctx) throw new Error('Could not acquire 2D context for emissive glow');
  rctx.drawImage(src, 0, 0);
  const img = rctx.getImageData(0, 0, w, h);
  const d = img.data;

  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] < 180) {
      d[i + 3] = 0;
      continue;
    }
    const r = d[i];
    const g = d[i + 1];
    const b = d[i + 2];
    const warm = r > 225 && g > 155 && r - b > 60;
    const cyan = g > 200 && b > 205 && g - r > 45;
    const pink = r > 215 && b > 140 && r - g > 60;
    const brightWhite = r > 240 && g > 235 && b > 235;
    if (warm) {
      d[i] = 255;
      d[i + 1] = 205;
      d[i + 2] = 95;
      d[i + 3] = 190;
    } else if (cyan) {
      d[i] = 65;
      d[i + 1] = 248;
      d[i + 2] = 255;
      d[i + 3] = 230;
    } else if (pink) {
      d[i] = 255;
      d[i + 1] = 75;
      d[i + 2] = 180;
      d[i + 3] = 230;
    } else if (brightWhite) {
      d[i] = 255;
      d[i + 1] = 248;
      d[i + 2] = 225;
      d[i + 3] = 160;
    } else {
      d[i + 3] = 0;
    }
  }
  rctx.putImageData(img, 0, 0);

  const out = document.createElement('canvas');
  out.width = w;
  out.height = h;
  const octx = out.getContext('2d');
  if (!octx) throw new Error('Could not acquire 2D context for glow blur');
  octx.filter = 'blur(5px)';
  octx.drawImage(raw, 0, 0);
  octx.filter = 'none';
  octx.globalAlpha = 0.65;
  octx.drawImage(raw, 0, 0);
  octx.globalAlpha = 1;
  return out;
}

/** Stamps huge, ultra-legible, high-contrast highway signboards onto the lowered HD Fork Gantry */
function composeForkGantry(
  base: HTMLImageElement,
  leftLabel: string,
  leftColor: string,
  rightLabel: string,
  rightColor: string,
): HTMLCanvasElement {
  const w = base.naturalWidth;
  const h = base.naturalHeight;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  if (!ctx) throw new Error('Could not acquire 2D context for fork gantry');
  ctx.drawImage(base, 0, 0);

  const paintBoard = ([bx, by, bw, bh]: Rect, label: string, colour: string, side: 'left' | 'right'): void => {
    // Heavy dark steel casing frame
    ctx.fillStyle = '#0b1020';
    ctx.fillRect(bx - 6, by - 6, bw + 12, bh + 12);

    // Vivid, saturated retro highway signboard face (high contrast against any sky!)
    const grad = ctx.createLinearGradient(bx, by, bx, by + bh);
    grad.addColorStop(0, colour);
    grad.addColorStop(0.7, colour);
    grad.addColorStop(1, '#0c1428');
    ctx.fillStyle = grad;
    ctx.fillRect(bx, by, bw, bh);

    // Crisp reflective double white highway-sign border
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 6;
    ctx.strokeRect(bx + 7, by + 7, bw - 14, bh - 14);

    // Subtle warm overhead floodlight wash from the mounted gantry lamps
    for (const fx of [0.22, 0.5, 0.78]) {
      const lg = ctx.createRadialGradient(bx + bw * fx, by + 4, 4, bx + bw * fx, by + 18, 95);
      lg.addColorStop(0, 'rgba(255, 250, 215, 0.22)');
      lg.addColorStop(1, 'rgba(255, 250, 215, 0)');
      ctx.fillStyle = lg;
      ctx.fillRect(bx + 4, by + 4, bw - 8, bh - 8);
    }

    // Chunky pure-white highway directional arrow along top half
    const ax = bx + bw / 2;
    const ay = by + 46;
    const drawArrow = (dx: number, dy: number, fill: string): void => {
      ctx.fillStyle = fill;
      ctx.beginPath();
      if (side === 'left') {
        ctx.moveTo(ax - 74 + dx, ay + dy);
        ctx.lineTo(ax - 28 + dx, ay - 24 + dy);
        ctx.lineTo(ax - 28 + dx, ay - 10 + dy);
        ctx.lineTo(ax + 72 + dx, ay - 10 + dy);
        ctx.lineTo(ax + 72 + dx, ay + 10 + dy);
        ctx.lineTo(ax - 28 + dx, ay + 10 + dy);
        ctx.lineTo(ax - 28 + dx, ay + 24 + dy);
      } else {
        ctx.moveTo(ax + 74 + dx, ay + dy);
        ctx.lineTo(ax + 28 + dx, ay - 24 + dy);
        ctx.lineTo(ax + 28 + dx, ay - 10 + dy);
        ctx.lineTo(ax - 72 + dx, ay - 10 + dy);
        ctx.lineTo(ax - 72 + dx, ay + 10 + dy);
        ctx.lineTo(ax + 28 + dx, ay + 10 + dy);
        ctx.lineTo(ax + 28 + dx, ay + 24 + dy);
      }
      ctx.closePath();
      ctx.fill();
    };
    drawArrow(4, 4, 'rgba(8, 10, 22, 0.65)');
    drawArrow(0, 0, '#ffffff');

    // Huge, ultra-crisp pure-white highway destination text with thick dark outline
    let fontSize = 54;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `900 ${fontSize}px "Arial Black", Impact, ui-sans-serif, system-ui, sans-serif`;
    while (fontSize > 30 && ctx.measureText(label).width > bw - 48) {
      fontSize -= 2;
      ctx.font = `900 ${fontSize}px "Arial Black", Impact, ui-sans-serif, system-ui, sans-serif`;
    }
    const ty = by + 108;
    ctx.lineJoin = 'round';
    ctx.lineWidth = 10;
    ctx.strokeStyle = '#090d1a';
    ctx.strokeText(label, ax, ty);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(label, ax, ty);
  };

  paintBoard(FORK_LEFT_BOARD, leftLabel, leftColor, 'left');
  paintBoard(FORK_RIGHT_BOARD, rightLabel, rightColor, 'right');
  return c;
}

/** Loads all remaining biome, gantry, landmark, and pickup HD Nano Banana 3 sprite sheets in parallel */
export async function loadWorldHdSprites(): Promise<WorldHdSprites> {
  const [
    finishImg,
    forkBaseImg,
    bridgeTowerImg,
    beachImg,
    treesImg,
    neonImg,
    desertEgyptImg,
    lakesImg,
    ruinsImg,
    landmarksImg,
    alpineImg,
    volcanicImg,
    mojaveImg,
    amalfiImg,
    expresswayImg,
    expresswayGantryImg,
  ] = await Promise.all([
    loadImage(finishBannerUrl),
    loadImage(forkGantryBaseUrl),
    loadImage(bridgeTowerUrl),
    loadImage(beachSheetUrl),
    loadImage(treesSheetUrl),
    loadImage(neonCitySheetUrl),
    loadImage(desertEgyptSheetUrl),
    loadImage(lakesSheetUrl),
    loadImage(ruinsSheetUrl),
    loadImage(landmarksSheetUrl),
    loadImage(alpineSheetUrl),
    loadImage(volcanicSheetUrl),
    loadImage(mojaveSheetUrl),
    loadImage(amalfiSheetUrl),
    loadImage(expresswaySheetUrl),
    loadImage(expresswayGantryUrl),
  ]);

  const props: Partial<Record<RoadsideSpriteKind, HTMLCanvasElement>> = {};
  const variants: Partial<Record<RoadsideSpriteKind, HTMLCanvasElement[]>> = {};
  const glows: Partial<Record<RoadsideSpriteKind, HTMLCanvasElement[]>> = {};

  // Single hero banners, bridge tower & midnight expressway portal gantry
  props.finishBanner = sliceRect(finishImg, [0, 0, finishImg.naturalWidth, finishImg.naturalHeight]);
  props.bridgeTower = sliceRect(bridgeTowerImg, [0, 0, bridgeTowerImg.naturalWidth, bridgeTowerImg.naturalHeight]);
  props.expresswayGantry = sliceRect(expresswayGantryImg, [0, 0, expresswayGantryImg.naturalWidth, expresswayGantryImg.naturalHeight]);

  // All 7 Fork Gantries composited on the HD truss frame
  for (const spec of FORK_GANTRY_SPECS) {
    props[spec.kind] = composeForkGantry(forkBaseImg, spec.leftLabel, spec.leftColor, spec.rightLabel, spec.rightColor);
  }

  // Slice standard single-entry sheets
  const addSheet = (img: HTMLImageElement, rects: Readonly<Record<string, Rect>>): void => {
    for (const [k, rect] of Object.entries(rects)) {
      props[k as RoadsideSpriteKind] = sliceRect(img, rect);
    }
  };
  addSheet(beachImg, BEACH_RECTS);
  addSheet(treesImg, TREE_RECTS);
  addSheet(desertEgyptImg, DESERT_EGYPT_RECTS);
  addSheet(lakesImg, LAKES_RECTS);
  addSheet(ruinsImg, RUINS_RECTS);
  addSheet(landmarksImg, LANDMARK_RECTS);
  addSheet(alpineImg, ALPINE_RECTS);
  addSheet(volcanicImg, VOLCANIC_RECTS);
  addSheet(mojaveImg, MOJAVE_RECTS);
  addSheet(amalfiImg, AMALFI_RECTS);
  addSheet(expresswayImg, EXPRESSWAY_RECTS);

  // Neon City towers (multiple distinct skyscraper designs) & signs
  const pink0 = sliceRect(neonImg, NEON_RECTS.neonTowerPink0);
  const pink1 = sliceRect(neonImg, NEON_RECTS.neonTowerPink1);
  const cyan0 = sliceRect(neonImg, NEON_RECTS.neonTowerCyan0);
  props.neonTowerPink = pink0;
  props.neonTowerCyan = cyan0;
  variants.neonTowerPink = [pink0, pink1];
  variants.neonTowerCyan = [cyan0, pink1];
  props.neonSignArcade = sliceRect(neonImg, NEON_RECTS.neonSignArcade);
  props.neonSignDisco = sliceRect(neonImg, NEON_RECTS.neonSignDisco);
  props.streetLight = sliceRect(neonImg, NEON_RECTS.streetLight);

  // Preserve crisp native artwork for detailed handcrafted beach/neon props instead of garish 60° rainbow shifts
  for (const kind of [
    'beachHutPink',
    'beachHutMint',
    'tikiBar',
    'lifeguardTower',
    'surfboards',
    'volleyballNet',
    'neonSignArcade',
    'neonSignDisco',
    'alpineChalet',
    'skiSign',
    'tikiTotem',
    'lavaCliff',
    'outriggerCanoe',
    'vegasMotel',
    'neonDiner',
    'vegasSign',
    'desertTower',
    'routeSign',
    'tuscanVilla',
    'bellTower',
    'stoneViaduct',
    'flyoverPillar',
    'sodiumLamp',
    'neonBillTower',
    'soundBarrier',
    'tollBooth',
    'metroSign',
    'expresswayGantry',
  ] as const) {
    const base = props[kind];
    if (base) variants[kind] = [base];
  }

  // Auto-generate nighttime emissive glow maps for all lit buildings, neon signs, flames & glowing runes
  for (const kind of GLOW_KINDS) {
    const list = variants[kind] ?? (props[kind] ? [props[kind]!] : null);
    if (!list) continue;
    variants[kind] = list;
    glows[kind] = list.map(extractEmissiveGlow);
  }

  // HD Music Pickups (64×64 crisp jewel sprites matching pickup scale!)
  const pickups: Record<CollectibleKind, HTMLCanvasElement> = {
    note: sliceScaled(landmarksImg, PICKUP_RECTS.note, 64, 64),
    doubleNote: sliceScaled(landmarksImg, PICKUP_RECTS.doubleNote, 64, 64),
    vinyl: sliceScaled(landmarksImg, PICKUP_RECTS.vinyl, 64, 64),
  };

  return { props, variants, glows, pickups };
}
