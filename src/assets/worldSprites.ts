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
import gatesSheetUrl from './gatesSheet.webp';
import alpineSheetUrl from './alpineSheet.webp';
import volcanicSheetUrl from './volcanicSheet.webp';
import mojaveSheetUrl from './mojaveSheet.webp';
import amalfiSheetUrl from './amalfiSheet.webp';
import expresswaySheetUrl from './expresswaySheet.webp';
import lakesVillageSheetUrl from './lakesVillageSheet.webp';
import expresswayGantryUrl from './expresswayGantry.webp';
import { markSlanted } from '../engine/pixiContext';
import { shadeHex } from './spriteKit';
import { ROUTE_COLOURS, ROUTE_SIGN_COLOURS } from '../engine/route';
import type { CollectibleKind, GateKind, RoadsideSpriteKind, RouteId, SpriteAtlas } from '../types';

type Rect = readonly [x: number, y: number, w: number, h: number];

export interface WorldHdSprites {
  props: Partial<Record<RoadsideSpriteKind, HTMLCanvasElement>>;
  variants: Partial<Record<RoadsideSpriteKind, HTMLCanvasElement[]>>;
  glows: Partial<Record<RoadsideSpriteKind, HTMLCanvasElement[]>>;
  pickups: Record<CollectibleKind, HTMLCanvasElement>;
  sides: SpriteAtlas['sides'];
  sideGlow: SpriteAtlas['sideGlow'];
  sea: SpriteAtlas['sea'];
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

/** Whitewashed, slate and cream cottages, a barn, a terrace of three, and a waterfall */
const LAKES_VILLAGE_RECTS: Readonly<Record<string, Rect>> = {
  lakesTerrace: [4, 4, 953, 260],
  lakesCottage: [4, 268, 465, 260],
  lakesBarn: [473, 532, 465, 260],
  waterfall: [4, 796, 434, 320],
};
const LAKES_COTTAGE_RECTS: readonly Rect[] = [LAKES_VILLAGE_RECTS.lakesCottage, [473, 268, 465, 260], [4, 532, 465, 260]];

const LAKES_RECTS: Readonly<Record<string, Rect>> = {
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

const GATE_RECTS: Readonly<Record<GateKind, Rect>> = {
  gateDeco: [8, 8, 560, 400],
  gateCampanile: [576, 8, 556, 380],
  gateJukebox: [8, 416, 333, 360],
  gateJackal: [349, 416, 351, 340],
  gateWave: [8, 784, 466, 304],
  gateRock: [482, 784, 550, 280],
  gateTrestle: [8, 1096, 472, 260],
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

/** Exact signboard cutout panels behind the riveted steel frames of `src/assets/forkGantryBase.webp` (1280×477) */
const FORK_LEFT_BOARD: Rect = [224, 58, 352, 178];
const FORK_RIGHT_BOARD: Rect = [706, 58, 352, 178];

const FORK_GANTRY_SPECS: ReadonlyArray<{
  kind: RoadsideSpriteKind;
  leftRoute: RouteId;
  leftLabel: string;
  rightRoute: RouteId;
  rightLabel: string;
}> = [
  { kind: 'forkGantry', leftRoute: 'forest', leftLabel: 'FOREST', rightRoute: 'beach', rightLabel: 'BEACH' },
  { kind: 'forkGantryForest', leftRoute: 'ruins', leftLabel: 'RUINS', rightRoute: 'woods', rightLabel: 'DEEP FOREST' },
  { kind: 'forkGantryBeach', leftRoute: 'neon', leftLabel: 'NEON CITY', rightRoute: 'coast', rightLabel: 'COAST HWY' },
  { kind: 'forkGantryShore', leftRoute: 'canyon', leftLabel: 'CYPRESS', rightRoute: 'surf', rightLabel: 'SURF COAST' },
  { kind: 'forkGantryRuins', leftRoute: 'temple', leftLabel: 'TEMPLE', rightRoute: 'desert', rightLabel: 'DESERT' },
  { kind: 'forkGantryWoods', leftRoute: 'mist', leftLabel: 'ALPINE PASS', rightRoute: 'autumn', rightLabel: 'AUTUMN' },
  { kind: 'forkGantryNeon', leftRoute: 'downtown', leftLabel: 'DOWNTOWN', rightRoute: 'causeway', rightLabel: 'CAUSEWAY' },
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
  'lakesCottage',
  'lakesTerrace',
  'ruinBrazier',
  'obelisk',
  'ruinMonolith',
  'neonJukebox',
  'gateJukebox',
  'gateDeco',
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

/** Every texture in assets/sides, by file name */
const LANDSCAPE_URLS = import.meta.glob<string>('./sides/*.webp', { eager: true, import: 'default', query: '?url' });

async function loadLandscapes(): Promise<Pick<WorldHdSprites, 'sides' | 'sideGlow' | 'sea'>> {
  const pictures = Object.fromEntries(
    await Promise.all(
      Object.entries(LANDSCAPE_URLS).map(async ([path, url]) => {
        const img = await loadImage(url);
        return [path.slice('./sides/'.length, -'.webp'.length), sliceRect(img, [0, 0, img.naturalWidth, img.naturalHeight])];
      }),
    ),
  ) as Record<string, HTMLCanvasElement>;
  const { seaRamp, seaDetail, seaSurf, ...sides } = pictures;
  const sideGlow: SpriteAtlas['sideGlow'] = {};
  for (const city of ['miami', 'neon', 'vegas'] as const) sideGlow[city] = extractEmissiveGlow(sides[city]);
  for (const picture of [...Object.values(pictures), ...Object.values(sideGlow)]) markSlanted(picture);
  return { sides: sides as SpriteAtlas['sides'], sideGlow, sea: { ramp: seaRamp, detail: seaDetail, surf: seaSurf } };
}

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
  const ctx = c.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('Could not acquire 2D context for HD sprite slice');
  ctx.drawImage(img, x, y, w, h, 0, 0, w, h);
  return c;
}

/** The sodium lamp is drawn with solid yellow discs for halos: swap them for a soft glow */
function softenLampHalos(lamp: HTMLCanvasElement): void {
  const ctx = lamp.getContext('2d', { willReadFrequently: true })!;
  const { width, height } = lamp;
  const img = ctx.getImageData(0, 0, width, height);
  const d = img.data;
  const seen = new Uint8Array(width * height);
  // Spread out from inside each disc; the lamp's dark outline and the bulb's orange rim stop it
  const todo = [100 * width + 75, 100 * width + width - 75];
  while (todo.length > 0) {
    const p = todo.pop()!;
    if (p < 0 || p >= seen.length || seen[p]) continue;
    seen[p] = 1;
    const [r, g, b, a] = d.subarray(p * 4, p * 4 + 4);
    if (a === 0 || r < 125 || g < r * 0.69 || b > g * 0.75) continue;
    d[p * 4 + 3] = 0;
    todo.push(p - 1, p + 1, p - width, p + width);
  }
  ctx.putImageData(img, 0, 0);
  ctx.globalCompositeOperation = 'destination-over';
  for (const x of [0.195, 0.805]) {
    const cx = width * x;
    const cy = height * 0.12;
    const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, 38);
    glow.addColorStop(0, 'rgba(255, 200, 110, 0.6)');
    glow.addColorStop(0.5, 'rgba(255, 170, 70, 0.18)');
    glow.addColorStop(1, 'rgba(255, 160, 60, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(cx - 38, 0, 76, cy + 38);
  }
  ctx.globalCompositeOperation = 'source-over';
}

function sliceScaled(img: HTMLImageElement, [x, y, w, h]: Rect, outW: number, outH: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = outW;
  c.height = outH;
  const ctx = c.getContext('2d', { willReadFrequently: true });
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
  const octx = out.getContext('2d', { willReadFrequently: true });
  if (!octx) throw new Error('Could not acquire 2D context for glow blur');
  octx.filter = 'blur(5px)';
  octx.drawImage(raw, 0, 0);
  octx.filter = 'none';
  octx.globalAlpha = 0.65;
  octx.drawImage(raw, 0, 0);
  octx.globalAlpha = 1;
  return out;
}

/**
 * Composites route-coloured baked-enamel overhead highway signboards physically tucked behind
 * the riveted Nano Banana steel gantry cutouts, with lighting & frame shadows layered OVER
 * the screen-printed reflective white highway text so each panel sits naturally on the metal frame.
 */
function composeForkGantry(
  base: HTMLImageElement,
  leftLabel: string,
  leftColour: string,
  leftAccent: string,
  rightLabel: string,
  rightColour: string,
  rightAccent: string,
): HTMLCanvasElement {
  const w = base.naturalWidth;
  const h = base.naturalHeight;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('Could not acquire 2D context for fork gantry');

  const paintBoard = ([bx, by, bw, bh]: Rect, label: string, colour: string, accent: string): void => {
    // 1. Baked-enamel route-matched highway sheet with subtle top-lit gradation
    const grad = ctx.createLinearGradient(bx, by, bx, by + bh);
    grad.addColorStop(0, shadeHex(colour, 0.14));
    grad.addColorStop(0.55, colour);
    grad.addColorStop(1, shadeHex(colour, -0.34));
    ctx.fillStyle = grad;
    ctx.fillRect(bx, by, bw, bh);

    // Subtle vertical bolted aluminium panel seams across the signboard backing
    for (let sx = bx + 58; sx < bx + bw - 20; sx += 58) {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
      ctx.fillRect(sx, by, 2, bh);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
      ctx.fillRect(sx + 2, by, 1, bh);
    }

    // 2. Classic reflective off-white rounded highway border inset cleanly inside the riveted steel frame
    ctx.strokeStyle = '#f0f6f3';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.roundRect(bx + 14, by + 14, bw - 28, bh - 28, 10);
    ctx.stroke();

    // Sleek route-colour accent bar along the lower rim inside the border (echoes the HUD/map route colour)
    const barX = bx + 26;
    const barW = bw - 52;
    const barY = by + bh - 28;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.32)';
    ctx.fillRect(barX, barY + 2, barW, 5);
    ctx.fillStyle = accent;
    ctx.fillRect(barX, barY, barW, 5);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
    ctx.fillRect(barX, barY, barW, 1.5);

    // 3. Screen-printed Highway Gothic bold white lettering at one uniform size across every sign
    const words = label.split(' ');
    const SIGN_FONT_SIZE = 44;
    const LINE_GAP = 46;
    const cx = bx + bw / 2;
    const cy = by + bh / 2 - 4;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `800 ${SIGN_FONT_SIZE}px "Helvetica Neue", "Arial Narrow", Arial, ui-sans-serif, system-ui, sans-serif`;

    const drawPrintedLine = (text: string, y: number): void => {
      // Subtle 2px embossed paint shadow (no thick black sticker outline)
      ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
      ctx.fillText(text, cx + 2, y + 2);
      ctx.fillStyle = '#f4f8f6';
      ctx.fillText(text, cx, y);
    };

    if (words.length === 2) {
      drawPrintedLine(words[0], cy - LINE_GAP / 2);
      drawPrintedLine(words[1], cy + LINE_GAP / 2);
    } else {
      drawPrintedLine(label, cy);
    }

    // 4. LAYER LIGHTING & HARDWARE SHADOWS *OVER* THE PAINTED TEXT so it looks physically on the metal sign!
    // Soft shadow cast downward by the overhanging steel bezel & floodlight bar
    const topShadow = ctx.createLinearGradient(bx, by, bx, by + 28);
    topShadow.addColorStop(0, 'rgba(4, 8, 14, 0.5)');
    topShadow.addColorStop(1, 'rgba(4, 8, 14, 0)');
    ctx.fillStyle = topShadow;
    ctx.fillRect(bx, by, bw, 28);

    // Subtle bottom recess shadow inside the lower steel channel
    const botShadow = ctx.createLinearGradient(bx, by + bh - 20, bx, by + bh);
    botShadow.addColorStop(0, 'rgba(4, 8, 14, 0)');
    botShadow.addColorStop(1, 'rgba(4, 8, 14, 0.42)');
    ctx.fillStyle = botShadow;
    ctx.fillRect(bx, by + bh - 20, bw, 20);

    // Subtle inner side bezel shadows so the metal sign sits recessed behind the riveted steel frame
    const leftShadow = ctx.createLinearGradient(bx, by, bx + 12, by);
    leftShadow.addColorStop(0, 'rgba(4, 8, 14, 0.34)');
    leftShadow.addColorStop(1, 'rgba(4, 8, 14, 0)');
    ctx.fillStyle = leftShadow;
    ctx.fillRect(bx, by, 12, bh);

    const rightShadow = ctx.createLinearGradient(bx + bw - 12, by, bx + bw, by);
    rightShadow.addColorStop(0, 'rgba(4, 8, 14, 0)');
    rightShadow.addColorStop(1, 'rgba(4, 8, 14, 0.34)');
    ctx.fillStyle = rightShadow;
    ctx.fillRect(bx + bw - 12, by, 12, bh);

    // Warm golden-white halogen floodlight cones washing across BOTH the coloured enamel & white text!
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    for (const fx of [0.19, 0.5, 0.81]) {
      const lg = ctx.createRadialGradient(bx + bw * fx, by + 4, 6, bx + bw * fx, by + 46, 118);
      lg.addColorStop(0, 'rgba(255, 244, 196, 0.32)');
      lg.addColorStop(0.55, 'rgba(255, 238, 178, 0.11)');
      lg.addColorStop(1, 'rgba(255, 238, 178, 0)');
      ctx.fillStyle = lg;
      ctx.fillRect(bx, by, bw, bh);
    }
    // Subtle retro-reflective diagonal highway enamel sheen across the whole panel
    const sheen = ctx.createLinearGradient(bx, by, bx + bw * 0.75, by + bh);
    sheen.addColorStop(0, 'rgba(255, 255, 255, 0.08)');
    sheen.addColorStop(0.45, 'rgba(255, 255, 255, 0)');
    sheen.addColorStop(0.55, 'rgba(255, 255, 255, 0.05)');
    sheen.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = sheen;
    ctx.fillRect(bx, by, bw, bh);
    ctx.restore();
  };

  // Paint boards FIRST, then composite the riveted Nano Banana steel frame & lamps physically ON TOP!
  paintBoard(FORK_LEFT_BOARD, leftLabel, leftColour, leftAccent);
  paintBoard(FORK_RIGHT_BOARD, rightLabel, rightColour, rightAccent);
  ctx.drawImage(base, 0, 0);
  return c;
}

/** Loads all remaining biome, gantry, landmark, and pickup HD Nano Banana 3 sprite sheets in parallel */
export async function loadWorldHdSprites(): Promise<WorldHdSprites> {
  const landscapes = loadLandscapes();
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
    lakesVillageImg,
    gatesImg,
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
    loadImage(lakesVillageSheetUrl),
    loadImage(gatesSheetUrl),
  ]);

  const props: Partial<Record<RoadsideSpriteKind, HTMLCanvasElement>> = {};
  const variants: Partial<Record<RoadsideSpriteKind, HTMLCanvasElement[]>> = {};
  const glows: Partial<Record<RoadsideSpriteKind, HTMLCanvasElement[]>> = {};

  // Single hero banners, bridge tower & midnight expressway portal gantry
  props.finishBanner = sliceRect(finishImg, [0, 0, finishImg.naturalWidth, finishImg.naturalHeight]);
  props.bridgeTower = sliceRect(bridgeTowerImg, [0, 0, bridgeTowerImg.naturalWidth, bridgeTowerImg.naturalHeight]);
  props.expresswayGantry = sliceRect(expresswayGantryImg, [0, 0, expresswayGantryImg.naturalWidth, expresswayGantryImg.naturalHeight]);

  // All 7 Fork Gantries composited on the HD truss frame with route-matched signboard colours
  const signAccent = (route: RouteId): string => (route === 'mist' ? '#7ce6ff' : ROUTE_COLOURS[route]);
  for (const spec of FORK_GANTRY_SPECS) {
    props[spec.kind] = composeForkGantry(
      forkBaseImg,
      spec.leftLabel,
      ROUTE_SIGN_COLOURS[spec.leftRoute],
      signAccent(spec.leftRoute),
      spec.rightLabel,
      ROUTE_SIGN_COLOURS[spec.rightRoute],
      signAccent(spec.rightRoute),
    );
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
  addSheet(lakesVillageImg, LAKES_VILLAGE_RECTS);
  variants.lakesCottage = LAKES_COTTAGE_RECTS.map((r) => sliceRect(lakesVillageImg, r));
  addSheet(ruinsImg, RUINS_RECTS);
  addSheet(landmarksImg, LANDMARK_RECTS);
  addSheet(gatesImg, GATE_RECTS);
  addSheet(alpineImg, ALPINE_RECTS);
  addSheet(volcanicImg, VOLCANIC_RECTS);
  addSheet(mojaveImg, MOJAVE_RECTS);
  addSheet(amalfiImg, AMALFI_RECTS);
  addSheet(expresswayImg, EXPRESSWAY_RECTS);
  softenLampHalos(props.sodiumLamp!);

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

  return { props, variants, glows, pickups, ...(await landscapes) };
}
