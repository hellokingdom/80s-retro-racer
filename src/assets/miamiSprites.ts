import miamiHotelsSheetUrl from './miamiHotelsSheet.webp';
import miamiClubsSheetUrl from './miamiClubsSheet.webp';
import miamiTowersSheetUrl from './miamiTowersSheet.webp';
import miamiPalmsSheetUrl from './miamiPalmsSheet.webp';
import miamiPropsSheetUrl from './miamiPropsSheet.webp';
import startBannerUrl from './startBanner.webp';
import type { RoadsideSpriteKind } from '../types';

export type MiamiSingleSpriteKind =
  | 'palmLeftUpright'
  | 'palmRightUpright'
  | 'palmLeftArch'
  | 'palmRightArch'
  | 'palmLeftOverhang'
  | 'palmRightOverhang'
  | 'royalPalm'
  | 'fanPalm'
  | 'bush'
  | 'billboardTurbo'
  | 'billboardSynth'
  | 'billboardBeach'
  | 'sunsetMarquee'
  | 'column'
  | 'chevronLeft'
  | 'chevronRight'
  | 'startBanner';

export interface MiamiHdSprites {
  hotels: HTMLCanvasElement[];
  hotelGlows: HTMLCanvasElement[];
  clubs: HTMLCanvasElement[];
  clubGlows: HTMLCanvasElement[];
  towers: HTMLCanvasElement[];
  towerGlows: HTMLCanvasElement[];
  jacarandas: HTMLCanvasElement[];
  singles: Record<MiamiSingleSpriteKind, HTMLCanvasElement>;
}

const HOTEL_COLS = 2;
const HOTEL_CELL_W = 440;
const HOTEL_CELL_H = 340;
const HOTEL_COUNT = 4;

const CLUB_CELL_W = 420;
const CLUB_CELL_H = 270;
const CLUB_COUNT = 3;

const TOWER_CELL_W = 360;
const TOWER_CELL_H = 480;
const TOWER_COUNT = 3;

/** Exact tightly-cropped source rects inside `src/assets/miamiPalmsSheet.webp` (1140×840) */
const PALM_RECTS: ReadonlyArray<{
  kind: 'palmLeftUpright' | 'palmLeftArch' | 'palmLeftOverhang' | 'royalPalm' | 'fanPalm' | 'bush';
  x: number;
  y: number;
  w: number;
  h: number;
  mirrorTo?: 'palmRightUpright' | 'palmRightArch' | 'palmRightOverhang';
}> = [
  { kind: 'palmLeftUpright', x: 31, y: 12, w: 317, h: 408, mirrorTo: 'palmRightUpright' },
  { kind: 'palmLeftArch', x: 405, y: 12, w: 329, h: 408, mirrorTo: 'palmRightArch' },
  { kind: 'palmLeftOverhang', x: 766, y: 99, w: 368, h: 321, mirrorTo: 'palmRightOverhang' },
  { kind: 'royalPalm', x: 24, y: 432, w: 331, h: 408 },
  { kind: 'fanPalm', x: 424, y: 530, w: 291, h: 310 },
  { kind: 'bush', x: 810, y: 695, w: 280, h: 145 },
];

/** Exact tightly-cropped source rects inside `src/assets/miamiPropsSheet.webp` (1440×640) */
const PROP_RECTS: ReadonlyArray<{
  kind: 'billboardTurbo' | 'billboardSynth' | 'billboardBeach' | 'sunsetMarquee' | 'column' | 'chevronLeft';
  x: number;
  y: number;
  w: number;
  h: number;
  mirrorTo?: 'chevronRight';
}> = [
  { kind: 'billboardTurbo', x: 6, y: 25, w: 348, h: 295 },
  { kind: 'billboardSynth', x: 366, y: 25, w: 348, h: 295 },
  { kind: 'billboardBeach', x: 726, y: 25, w: 348, h: 295 },
  { kind: 'sunsetMarquee', x: 1140, y: 12, w: 240, h: 308 },
  { kind: 'column', x: 152, y: 380, w: 56, h: 260 },
  { kind: 'chevronLeft', x: 478, y: 380, w: 123, h: 260, mirrorTo: 'chevronRight' },
];

const JACARANDA_RECTS: ReadonlyArray<{ x: number; y: number; w: number; h: number }> = [
  { x: 732, y: 332, w: 336, h: 308 },
  { x: 1099, y: 332, w: 322, h: 308 },
];

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load Miami sprite sheet: ${url}`));
    img.src = url;
  });
}

function sliceCanvas(
  img: HTMLImageElement,
  sx: number,
  sy: number,
  sw: number,
  sh: number,
  flipX = false,
): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = sw;
  c.height = sh;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('Could not create 2D context for Miami HD sprite');
  if (flipX) {
    ctx.translate(sw, 0);
    ctx.scale(-1, 1);
  }
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
  return c;
}

/**
 * Extracts a soft nighttime emissive glow map from a Nano Banana 3 Art Deco building sprite:
 * catches glowing neon signs (vivid cyan / hot-pink / gold) and warm lit golden windows so
 * Miami hotels, clubs, and waterfront towers illuminate the dusk and night skyline naturally.
 */
function buildBuildingGlowMap(building: HTMLCanvasElement): HTMLCanvasElement {
  const w = building.width;
  const h = building.height;
  const raw = document.createElement('canvas');
  raw.width = w;
  raw.height = h;
  const rctx = raw.getContext('2d', { willReadFrequently: true });
  if (!rctx) throw new Error('Could not create 2D context for building glow');
  rctx.drawImage(building, 0, 0);
  const img = rctx.getImageData(0, 0, w, h);
  const d = img.data;

  for (let i = 0; i < d.length; i += 4) {
    const a = d[i + 3];
    if (a < 180) {
      d[i + 3] = 0;
      continue;
    }
    const r = d[i];
    const g = d[i + 1];
    const b = d[i + 2];
    const warmWindow = r > 225 && g > 175 && r - b > 62 && g - b > 26;
    const cyanNeon = g > 205 && b > 210 && g - r > 52;
    const pinkNeon = r > 220 && b > 145 && r - g > 65;

    if (warmWindow) {
      d[i] = 255;
      d[i + 1] = 212;
      d[i + 2] = 108;
      d[i + 3] = 175;
    } else if (cyanNeon) {
      d[i] = 70;
      d[i + 1] = 248;
      d[i + 2] = 255;
      d[i + 3] = 225;
    } else if (pinkNeon) {
      d[i] = 255;
      d[i + 1] = 75;
      d[i + 2] = 165;
      d[i + 3] = 225;
    } else {
      d[i + 3] = 0;
    }
  }
  rctx.putImageData(img, 0, 0);

  const out = document.createElement('canvas');
  out.width = w;
  out.height = h;
  const octx = out.getContext('2d', { willReadFrequently: true });
  if (!octx) throw new Error('Could not create building glow output context');
  octx.filter = 'blur(5px)';
  octx.drawImage(raw, 0, 0);
  octx.filter = 'none';
  octx.globalAlpha = 0.65;
  octx.drawImage(raw, 0, 0);
  octx.globalAlpha = 1;
  return out;
}

/** Horizontally mirrors a sprite canvas (used so right-leaning palms reuse tinted left variants) */
export function mirrorSpriteCanvas(src: HTMLCanvasElement): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = src.width;
  c.height = src.height;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('Could not create mirrored sprite canvas');
  ctx.translate(c.width, 0);
  ctx.scale(-1, 1);
  ctx.drawImage(src, 0, 0);
  return c;
}

export const MIAMI_PALM_MIRROR_PAIRS: ReadonlyArray<[RoadsideSpriteKind, RoadsideSpriteKind]> = [
  ['palmLeftUpright', 'palmRightUpright'],
  ['palmLeftArch', 'palmRightArch'],
  ['palmLeftOverhang', 'palmRightOverhang'],
];

/** All roadside sprite kinds rendered from Nano Banana 3 HD sprite sheets (100% upgraded!) */
export const NANO_BANANA_PROP_KINDS: ReadonlySet<RoadsideSpriteKind> = new Set([
  // Miami (21)
  'miamiHotel', 'miamiClub', 'miamiTower', 'palmLeftUpright', 'palmRightUpright',
  'palmLeftArch', 'palmRightArch', 'palmLeftOverhang', 'palmRightOverhang',
  'royalPalm', 'fanPalm', 'bush', 'billboardTurbo', 'billboardSynth', 'billboardBeach',
  'sunsetMarquee', 'column', 'chevronLeft', 'chevronRight', 'startBanner', 'jacaranda',
  // Banners & Fork Gantries (8)
  'finishBanner', 'forkGantry', 'forkGantryForest', 'forkGantryBeach',
  'forkGantryShore', 'forkGantryRuins', 'forkGantryWoods', 'forkGantryNeon',
  // Beach & Coastal (10)
  'beachHutPink', 'beachHutMint', 'tikiBar', 'beachUmbrella', 'lifeguardTower',
  'surfboards', 'volleyballNet', 'sailboat', 'lighthouse', 'seaRock',
  // Forest & Autumn Trees (6)
  'pine', 'cypress', 'banyan', 'birch', 'autumnMaple', 'umbrellaPine',
  // Neon City (5)
  'neonTowerPink', 'neonTowerCyan', 'neonSignArcade', 'neonSignDisco', 'streetLight',
  // Desert (4)
  'cactus', 'mesa', 'dryShrub', 'joshuaTree',
  // Ancient Ruins (12)
  'ruinColumn', 'ruinColumnBroken', 'ruinArch', 'obelisk', 'ruinStatue', 'ruinTemple',
  'ruinPyramid', 'ruinWall', 'ruinBrazier', 'ruinFallenColumn', 'ruinMonolith', 'rubble',
  // Egypt (7)
  'egyptPyramid', 'sphinx', 'templePylon', 'lotusColumn', 'anubisShrine', 'pharaohColossus', 'papyrus',
  // Lake District (11)
  'drystoneWall', 'woodenFence', 'crag', 'waterfall', 'fell', 'kirkstoneInn', 'lakesCottage', 'lakesBarn', 'lakesTerrace', 'herdwick', 'bracken',
  // Alpine Snow Pass (6)
  'snowPine', 'alpineChalet', 'glacierSpire', 'skiSign', 'snowDrift', 'snowCrag',
  // Volcanic Surf Atoll (6)
  'tikiTotem', 'volcanicRock', 'lavaCliff', 'tropicalFern', 'outriggerCanoe', 'coralArch',
  // Mojave Neon Strip (6)
  'vegasMotel', 'neonDiner', 'vegasSign', 'desertTower', 'routeSign', 'desertPalm',
  // Amalfi / Tuscan Cliffs (6)
  'tuscanVilla', 'stoneViaduct', 'bellTower', 'oliveTree', 'lemonGrove', 'terracottaWall',
  // Midnight Expressway (7)
  'flyoverPillar', 'sodiumLamp', 'neonBillTower', 'soundBarrier', 'tollBooth', 'metroSign', 'expresswayGantry',
  // Unique Route Landmarks (15)
  'forestLookout', 'boardwalkWheel', 'sunDial', 'timberTrestle', 'neonJukebox',
  'marinaSails', 'jackalGate', 'autumnMill', 'mistViaduct', 'canyonNeedle',
  'decoCrown', 'bridgeTower', 'bridgeHanger', 'desertObservatory', 'surfWave',
]);

export const NANO_BANANA_PICKUPS_DONE = true;

/** Loads all Nano Banana 3 HD Miami sprite sheets (hotels, clubs, towers, palms, billboards, marquee, start banner, jacarandas) */
export async function loadMiamiHdSprites(): Promise<MiamiHdSprites> {
  const [hotelsImg, clubsImg, towersImg, palmsImg, propsImg, startBannerImg] = await Promise.all([
    loadImage(miamiHotelsSheetUrl),
    loadImage(miamiClubsSheetUrl),
    loadImage(miamiTowersSheetUrl),
    loadImage(miamiPalmsSheetUrl),
    loadImage(miamiPropsSheetUrl),
    loadImage(startBannerUrl),
  ]);

  const hotels: HTMLCanvasElement[] = [];
  const hotelGlows: HTMLCanvasElement[] = [];
  for (let i = 0; i < HOTEL_COUNT; i++) {
    const col = i % HOTEL_COLS;
    const row = Math.floor(i / HOTEL_COLS);
    const hotel = sliceCanvas(hotelsImg, col * HOTEL_CELL_W, row * HOTEL_CELL_H, HOTEL_CELL_W, HOTEL_CELL_H);
    hotels.push(hotel);
    hotelGlows.push(buildBuildingGlowMap(hotel));
  }

  const clubs: HTMLCanvasElement[] = [];
  const clubGlows: HTMLCanvasElement[] = [];
  for (let i = 0; i < CLUB_COUNT; i++) {
    const club = sliceCanvas(clubsImg, i * CLUB_CELL_W, 0, CLUB_CELL_W, CLUB_CELL_H);
    clubs.push(club);
    clubGlows.push(buildBuildingGlowMap(club));
  }

  const towers: HTMLCanvasElement[] = [];
  const towerGlows: HTMLCanvasElement[] = [];
  for (let i = 0; i < TOWER_COUNT; i++) {
    const tower = sliceCanvas(towersImg, i * TOWER_CELL_W, 0, TOWER_CELL_W, TOWER_CELL_H);
    towers.push(tower);
    towerGlows.push(buildBuildingGlowMap(tower));
  }

  const singles = {} as Record<MiamiSingleSpriteKind, HTMLCanvasElement>;
  for (const entry of PALM_RECTS) {
    const canvas = sliceCanvas(palmsImg, entry.x, entry.y, entry.w, entry.h, false);
    singles[entry.kind] = canvas;
    if (entry.mirrorTo) singles[entry.mirrorTo] = mirrorSpriteCanvas(canvas);
  }
  for (const entry of PROP_RECTS) {
    const canvas = sliceCanvas(propsImg, entry.x, entry.y, entry.w, entry.h, false);
    singles[entry.kind] = canvas;
    if (entry.mirrorTo) singles[entry.mirrorTo] = mirrorSpriteCanvas(canvas);
  }
  singles.startBanner = sliceCanvas(startBannerImg, 0, 0, startBannerImg.naturalWidth, startBannerImg.naturalHeight);

  const jacarandas = JACARANDA_RECTS.map((r) => sliceCanvas(propsImg, r.x, r.y, r.w, r.h, false));

  return { hotels, hotelGlows, clubs, clubGlows, towers, towerGlows, jacarandas, singles };
}
