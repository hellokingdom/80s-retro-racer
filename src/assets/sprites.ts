import type { CollectibleKind, RoadsideSpriteKind, SpriteAtlas } from '../types';
import { AUTUMN_TREE_KINDS, ROAD_SPRITE_WIDTH_RATIO } from '../engine/constants';
import { ROUTE_SIGN_COLOURS } from '../engine/route';
import { buildAllBackdrops } from './backdrops';
import {
  buildPaintedCarSpriteSets,
  TRAFFIC_PAINTS,
} from './carSprite';
import { loadCamperHighSpriteSets, loadCamperSpriteSets } from './camperSprite';
import { loadColaTruckHighSpriteSet, loadColaTruckSpriteSet } from './colaTruckSprite';
import { loadPoliceHighSpriteSet, loadPoliceSpriteSet } from './policeSprite';
import { loadSuperbikeHighSpriteSet, loadSuperbikeSpriteSet } from './superbikeSprite';
import { loadSurfWagonHighSpriteSet, loadSurfWagonSpriteSet } from './surfWagonSprite';
import { attachTrafficShadows } from './trafficShadow';
import { loadFerrariHighSpriteSet, loadFerrariSpriteSet, sliceTrafficFerrariSpriteSet } from './ferrariSprite';
import { loadFerrariCrashFlipSet, loadFerrariCrashRollSet } from './ferrariCrashSprite';
import { loadMiamiHdSprites, MIAMI_PALM_MIRROR_PAIRS, mirrorSpriteCanvas } from './miamiSprites';
import { loadWorldHdSprites } from './worldSprites';
import { buildGreenPorscheSpriteSet } from './porscheSprite';
import {
  createAnubisShrineSprite,
  createEgyptPyramidSprite,
  createLotusColumnSprite,
  createPapyrusSprite,
  createPharaohColossusSprite,
  createSphinxSprite,
  createTemplePylonSprite,
} from './sprites/egypt';
import {
  createBrackenSprite,
  createCragSprite,
  createDrystoneWallSprite,
  createFellSprite,
  createHerdwickSprite,
  createKirkstoneInnSprite,
  createWaterfallSprite,
  createWoodenFenceSprite,
} from './sprites/lakes';
import { coastalLandmarks } from './sprites/coastalLandmarks';
import { inlandLandmarks } from './sprites/inlandLandmarks';
import { createBeachHutSprite, createBeachUmbrellaSprite, createLifeguardTowerSprite, createSurfboardsSprite, createTikiBarSprite, createVolleyballNetSprite } from './sprites/beach';
import { NEON_TOWER_COLOURS, NEON_TOWER_STYLES, createColumnSprite, createForkGantrySprite, createNeonSignSprite, createNeonTowerSprite, createStreetLightSprite } from './sprites/city';
import { createObeliskSprite, createRubbleSprite, createRuinArchSprite, createRuinBrazierSprite, createRuinColumnSprite, createRuinFallenColumnSprite, createRuinMonolithSprite, createRuinPyramidSprite, createRuinStatueSprite, createRuinTempleSprite, createRuinWallSprite } from './sprites/ruins';
import { createAutumnMapleSprite, createBanyanSprite, createBirchSprite, createCypressSprite, createJacarandaSprite, createPineSprite, createUmbrellaPineSprite } from './sprites/trees';
import { createCactusSprite, createDryShrubSprite, createFanPalmSprite, createJoshuaTreeSprite, createLighthouseSprite, createMesaSprite, createSailboatSprite, createSeaRockSprite } from './sprites/wild';
import {
  bakeGlow,
  beginGlow,
  chromeText,
  createCanvas,
  drawPalmFrond,
  endGlow,
  fillLeafClump,
  fillPoly,
  filterGlow,
  glowRect,
  hash2,
  neonTube,
  pixelLine,
  shadeHex,
  stripedSun,
  stuccoGrain,
  tintSprite,
  windowLit,
  type Tint,
} from './spriteKit';

/**
 * Generates a tileable cross-section road sprite (light or dark stripe band).
 * The renderer slices 1px horizontal strips from this sprite and shifts/scales
 * each strip to produce the classic undulating 80s raster road.
 *
 * Detail runs mostly across the road (it is stretched per row and the rows change with
 * distance, so texture along the road is kept faint to avoid shimmer): fine aggregate in
 * the asphalt, darker polished wheel tracks in each lane, bevelled rumble strips, gravel
 * on the shoulders, worn painted lines and cat's-eye reflectors on the lane dividers.
 */
function createRoadSprite(isLight: boolean): HTMLCanvasElement {
  const width = 1024;
  const height = 64;
  const [canvas, ctx] = createCanvas(width, height);
  const rect = (x: number, y: number, w: number, h: number, c: string): void => {
    ctx.fillStyle = c;
    ctx.fillRect(x, y, w, h);
  };

  const totalUnits = ROAD_SPRITE_WIDTH_RATIO * 2;
  const shoulderUnits = ROAD_SPRITE_WIDTH_RATIO - 1;
  const roadLeft = Math.round((shoulderUnits / totalUnits) * width);
  const roadRight = width - roadLeft;
  const roadWidth = roadRight - roadLeft;
  const rumbleWidth = Math.round(roadWidth * 0.088);
  const seed = isLight ? 11 : 53;

  ctx.clearRect(0, 0, width, height);

  // Outer gravel / packed-earth shoulder with crisp bevel and fine pebbles
  const shoulderL = roadLeft - Math.round(rumbleWidth * 1.25);
  const shoulderW = roadWidth + Math.round(rumbleWidth * 2.5);
  rect(shoulderL, 0, shoulderW, height, isLight ? '#5d4a66' : '#4a3a54');
  // Subtle dark verge lip at outermost edge
  rect(shoulderL, 0, 3, height, 'rgba(18, 10, 26, 0.45)');
  rect(shoulderL + shoulderW - 3, 0, 3, height, 'rgba(18, 10, 26, 0.45)');
  for (const [x0, x1] of [[shoulderL + 3, roadLeft - rumbleWidth], [roadRight + rumbleWidth, shoulderL + shoulderW - 3]]) {
    for (let x = x0; x < x1; x++) {
      const n = hash2(x, 0, seed);
      if (n > 0.52) rect(x, 0, 1, height, n > 0.78 ? 'rgba(255, 238, 255, 0.11)' : 'rgba(0, 0, 0, 0.14)');
    }
    for (let i = 0; i < 34; i++) {
      const x = x0 + Math.floor(hash2(i, 3, seed) * Math.max(1, x1 - x0 - 2));
      const y = Math.floor(hash2(i, 5, seed) * (height - 2));
      rect(x, y, 2, 2, hash2(i, 7, seed) > 0.5 ? '#7c6a8a' : '#2e2238');
    }
  }

  // Rumble strips: classic vivid SEGA Super Scaler red & bright-white bevelled kerb blocks
  for (const rx of [roadLeft - rumbleWidth, roadRight]) {
    rect(rx, 0, rumbleWidth, height, isLight ? '#ff2c52' : '#f9f7ff');
    // Sunlit top bevel + deeper bottom bevel for chunky 3D kerb blocks
    rect(rx, 0, rumbleWidth, 7, isLight ? '#ff8599' : '#ffffff');
    rect(rx, height - 9, rumbleWidth, 9, isLight ? '#b81736' : '#c4bedb');
    // Vertical drainage grooves & outer curb edge highlight
    for (let k = 1; k < 4; k++) {
      rect(rx + Math.round((rumbleWidth * k) / 4), 0, 1, height, isLight ? 'rgba(90, 0, 20, 0.28)' : 'rgba(60, 50, 90, 0.2)');
    }
    // Crisp dark gutter seam where the kerb meets the asphalt
    rect(rx === roadRight ? rx : rx + rumbleWidth - 3, 0, 3, height, 'rgba(16, 8, 28, 0.45)');
  }

  // Asphalt base with richer tonal gradient (slightly crowned sunlit center, darker edges)
  const asphaltGrad = ctx.createLinearGradient(roadLeft, 0, roadRight, 0);
  if (isLight) {
    asphaltGrad.addColorStop(0, '#464159');
    asphaltGrad.addColorStop(0.22, '#504b64');
    asphaltGrad.addColorStop(0.5, '#59536e');
    asphaltGrad.addColorStop(0.78, '#504b64');
    asphaltGrad.addColorStop(1, '#464159');
  } else {
    asphaltGrad.addColorStop(0, '#3a354a');
    asphaltGrad.addColorStop(0.22, '#433e56');
    asphaltGrad.addColorStop(0.5, '#4b455f');
    asphaltGrad.addColorStop(0.78, '#433e56');
    asphaltGrad.addColorStop(1, '#3a354a');
  }
  ctx.fillStyle = asphaltGrad;
  ctx.fillRect(roadLeft, 0, roadWidth, height);

  // Subtle patchy longitudinal aggregate bands (holds still without shimmer)
  for (let x = roadLeft; x < roadRight; x += 6) {
    const n = hash2(Math.floor(x / 6), 1, seed);
    if (n > 0.74) rect(x, 0, 6, height, 'rgba(255, 255, 255, 0.026)');
    else if (n < 0.26) rect(x, 0, 6, height, 'rgba(0, 0, 0, 0.04)');
  }
  // Fine horizontal asphalt aggregate flecks
  for (let y = 0; y < height; y++) {
    for (let i = 0; i < 18; i++) {
      const gx = roadLeft + Math.floor(hash2(y, i, seed) * (roadWidth - 6));
      rect(gx, y, 4, 1, i % 2 === 0 ? 'rgba(255, 255, 255, 0.04)' : 'rgba(0, 0, 0, 0.065)');
    }
  }
  // Polished wheel tracks in each of the three wide lanes
  const laneW = roadWidth / 3;
  for (let lane = 0; lane < 3; lane++) {
    for (const f of [0.27, 0.73]) {
      const cx = Math.round(roadLeft + laneW * (lane + f));
      rect(cx - 18, 0, 36, height, 'rgba(10, 6, 20, 0.13)');
      rect(cx - 10, 0, 20, height, 'rgba(10, 6, 20, 0.08)');
      rect(cx - 2, 0, 4, height, 'rgba(255, 255, 255, 0.035)');
    }
  }

  // Crisp outer white boundary lines (classic wide arcade double-bevel edge)
  for (const lx of [roadLeft + 9, roadRight - 21]) {
    rect(lx - 1, 0, 14, height, 'rgba(16, 12, 28, 0.35)');
    rect(lx, 0, 12, height, '#f4f2ff');
    rect(lx + 2, 0, 6, height, '#ffffff');
    rect(lx, 0, 1, height, 'rgba(130, 120, 165, 0.55)');
    rect(lx + 11, 0, 1, height, 'rgba(130, 120, 165, 0.55)');
  }

  // Bold golden-amber dashed lane dividers with bright cat's-eye reflectors
  if (isLight) {
    for (const lane of [Math.round(roadLeft + laneW), Math.round(roadLeft + laneW * 2)]) {
      rect(lane - 6, 0, 12, height, 'rgba(16, 12, 28, 0.32)');
      rect(lane - 5, 0, 10, height, '#ffe659');
      rect(lane - 5, 0, 1, height, '#c49d28');
      rect(lane + 4, 0, 1, height, '#c49d28');
      rect(lane - 2, 0, 4, height, '#fff9c4');
      // Cat's-eye reflector housing & glowing crystal stud at the head of each dash
      rect(lane - 4, 2, 8, 6, '#231e33');
      rect(lane - 3, 3, 6, 4, '#ffffff');
      rect(lane - 2, 4, 4, 2, '#9cf8ff');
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
 *
 * The trunk is ringed with old leaf scars and lit from one side; the crown has drooping
 * fronds with leaflets, a dead brown frond hanging under it, and a coconut cluster.
 */
function createPalmSprite(flip: boolean, cfg: PalmVariantConfig): HTMLCanvasElement {
  const { width, height, baseX, leanX, curvePower, crownTilt } = cfg;
  const [canvas, ctx] = createCanvas(width, height);

  if (flip) {
    ctx.translate(width, 0);
    ctx.scale(-1, 1);
  }

  const crownY = 48;
  const trunkSpan = height - crownY - 6;
  const rows = Math.round(trunkSpan / 3);
  let tipX = baseX;
  let tipY = crownY;

  // Trunk: built from the ground up in thin rows, each ring of leaf scars a little darker
  for (let i = 0; i < rows; i++) {
    const t = i / (rows - 1);
    const bend = Math.sin(t * Math.PI * 0.52) ** curvePower;
    const x = Math.round(baseX + bend * leanX);
    const y = Math.round(height - 6 - t * trunkSpan);
    // Slight swelling at the foot
    const w = Math.max(5, Math.round(13.5 - t * 8 + Math.max(0, 0.12 - t) * 30));
    const ring = i % 3;
    ctx.fillStyle = '#2b170f';
    ctx.fillRect(x - 1, y, w + 2, 4);
    ctx.fillStyle = ring === 0 ? '#5e3622' : ring === 1 ? '#8a5638' : '#7a4a30';
    ctx.fillRect(x, y, w, 3);
    // Sunlit side and shaded side
    ctx.fillStyle = ring === 0 ? '#9c6a48' : '#c08a62';
    ctx.fillRect(x + 1, y, Math.max(1, Math.floor(w * 0.3)), 3);
    ctx.fillStyle = '#4a2a1a';
    ctx.fillRect(x + w - Math.max(1, Math.floor(w * 0.25)), y, Math.max(1, Math.floor(w * 0.25)), 3);
    // Leaf scar notches
    if (ring === 0 && hash2(i, 3, baseX) > 0.4) {
      ctx.fillStyle = '#3a2116';
      ctx.fillRect(x + Math.floor(w * 0.4), y + 1, Math.max(1, Math.floor(w * 0.3)), 1);
    }
    if (i === rows - 1) {
      tipX = x + Math.round(w / 2);
      tipY = y;
    }
  }
  // Root flare at the ground
  ctx.fillStyle = '#3a2116';
  ctx.fillRect(baseX - 3, height - 6, 20, 3);
  ctx.fillStyle = '#5e3622';
  ctx.fillRect(baseX - 2, height - 6, 18, 2);

  const cx = tipX;
  const cy = tipY;

  // Back fronds (darker, behind the crown)
  const back: Array<[number, number, number, string]> = [
    [-40, -16 - crownTilt * 4, 18, '#0b5a3c'],
    [36 + crownTilt * 6, -18 + crownTilt * 4, 18, '#0b5a3c'],
    [-12, -34, 12, '#0e6a46'],
    [14 + crownTilt * 6, -32, 12, '#0e6a46'],
  ];
  for (const [dx, dy, droop, c] of back) drawPalmFrond(ctx, cx, cy, dx, dy, droop, c, 6);

  // Dead frond hanging under the crown
  for (let k = 0; k < 16; k++) {
    const t = k / 15;
    const x = cx - 4 - t * 8 + Math.sin(t * 3) * 2;
    const y = cy + 6 + t * 26;
    ctx.fillStyle = k % 2 ? '#7a5a2e' : '#9c7a42';
    ctx.fillRect(Math.round(x), Math.round(y), 2, 2);
    if (k > 3 && k % 2 === 0) {
      ctx.fillStyle = '#6a4a26';
      ctx.fillRect(Math.round(x) - 3, Math.round(y) + 1, 3, 1);
      ctx.fillRect(Math.round(x) + 2, Math.round(y) + 1, 3, 1);
    }
  }

  // Coconuts: a cluster with highlights, under the leaf bases
  const nuts: Array<[number, number]> = [[-6, 2], [1, 3], [-2, 7], [5, 7], [-8, 7]];
  for (const [nx, ny] of nuts) {
    ctx.fillStyle = '#2b1609';
    ctx.fillRect(cx + nx - 1, cy + ny - 1, 7, 7);
    ctx.fillStyle = '#5a3418';
    ctx.fillRect(cx + nx, cy + ny, 5, 5);
    ctx.fillStyle = '#8a5a2a';
    ctx.fillRect(cx + nx + 1, cy + ny + 1, 2, 2);
  }
  // Leaf bases where the fronds meet
  ctx.fillStyle = '#4f6a2a';
  ctx.fillRect(cx - 5, cy - 2, 10, 4);
  ctx.fillStyle = '#6f8a3a';
  ctx.fillRect(cx - 4, cy - 2, 4, 2);

  // Front fronds radiating from the tilted crown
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
  for (const [dx, dy, droop, colour] of fronds) drawPalmFrond(ctx, cx, cy, dx, dy, droop, colour, 8);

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
  egyptPyramid: SAND_TINTS, sphinx: STONE_TINTS, templePylon: STONE_TINTS, lotusColumn: STONE_TINTS,
  pharaohColossus: STONE_TINTS, papyrus: TREE_TINTS,
  drystoneWall: STONE_TINTS, crag: STONE_TINTS, fell: GREEN_SHADES, bracken: AUTUMN_TINTS,
  beachHutPink: BRIGHT_TINTS, beachHutMint: BRIGHT_TINTS, tikiBar: BRIGHT_TINTS,
  beachUmbrella: BRIGHT_TINTS, surfboards: BRIGHT_TINTS, volleyballNet: BRIGHT_TINTS,
  lifeguardTower: BRIGHT_TINTS, billboardTurbo: BRIGHT_TINTS, billboardSynth: BRIGHT_TINTS,
  billboardBeach: BRIGHT_TINTS, neonSignArcade: BRIGHT_TINTS, neonSignDisco: BRIGHT_TINTS,
};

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

/**
 * South Beach Art Deco hotel (Ocean Drive style): a symmetrical stucco facade with a stepped
 * ziggurat crown, a tall vertical neon name sign up the middle, eyebrow sunshades casting
 * shadows over casement windows, fluted pilasters, racing stripes on the wings, and a
 * striped awning over a lit lobby with a HOTEL marquee. Lit windows and the neon are noted
 * for the night glow.
 */
function createMiamiHotelSprite(st: HotelStyle = HOTEL_STYLES[0]): HTMLCanvasElement {
  const width = 152;
  const height = 216;
  const [canvas, ctx] = createCanvas(width, height);
  const OUTLINE = '#1b0d29';
  const rect = (x: number, y: number, w: number, h: number, c: string): void => {
    ctx.fillStyle = c;
    ctx.fillRect(x, y, w, h);
  };
  const neon = (x: number, y: number, w: number, h: number, c: string): void => neonTube(ctx, x, y, w, h, c);

  const FACADE_L = 8;
  const FACADE_R = 144;
  const ROOF = 36;
  const MID = width / 2;

  // ---- Silhouette: main block, stepped crown, sign blade ----
  rect(FACADE_L - 2, ROOF - 2, FACADE_R - FACADE_L + 4, height - ROOF + 2, OUTLINE);
  rect(32, 22, 88, 16, OUTLINE);
  rect(46, 12, 60, 12, OUTLINE);

  // Stucco: wings in the lighter trim colour, the centre in the body colour
  rect(FACADE_L, ROOF, FACADE_R - FACADE_L, height - ROOF, st.body);
  rect(FACADE_L, ROOF, 33, height - ROOF, st.wing);
  rect(FACADE_R - 33, ROOF, 33, height - ROOF, st.wing);

  // Stepped ziggurat crown with fluting
  rect(34, 24, 84, 13, st.crown);
  rect(48, 14, 56, 11, shadeHex(st.crown, 0.35));
  for (let x = 38; x < 114; x += 6) {
    if (x > 62 && x < 88) continue;
    rect(x, 26, 2, 10, st.fin);
  }
  for (let x = 52; x < 100; x += 5) {
    if (x > 62 && x < 88) continue;
    rect(x, 16, 1, 8, st.fin);
  }
  // Crown shadow under each step
  rect(34, 36, 84, 1, st.shade);
  rect(48, 24, 56, 1, st.shade);

  // Neon outlining the roofline and the crown steps
  neon(FACADE_L, ROOF, FACADE_R - FACADE_L, 2, st.neonA);
  neon(34, 24, 84, 1, st.neonB);
  neon(48, 14, 56, 1, st.neonA);

  // Fluted pilasters between wings and centre
  for (const px of [41, 107]) {
    rect(px, ROOF + 2, 4, 102, st.crown);
    rect(px + 1, ROOF + 2, 1, 102, st.fin);
    rect(px + 3, ROOF + 2, 1, 102, st.shade);
  }

  // Racing stripes round the wing corners (Streamline Moderne)
  for (const [x0, x1] of [[FACADE_L, 11], [FACADE_R - 3, FACADE_R]] as const) {
    for (let y = ROOF + 6; y < 136; y += 24) {
      rect(x0, y, x1 - x0, 1, st.fin);
      rect(x0, y + 2, x1 - x0, 1, st.fin);
      rect(x0, y + 4, x1 - x0, 1, st.fin);
    }
  }

  // ---- Four floors of casement windows under eyebrow sunshades ----
  const COLS = [11, 26, 49, 90, 113, 128];
  for (let row = 0; row < 4; row++) {
    const wy = 48 + row * 24;
    // Eyebrow: bright top lip, the shade itself, and its shadow over the window head
    rect(FACADE_L + 2, wy - 6, FACADE_R - FACADE_L - 4, 1, '#fff7f2');
    rect(FACADE_L + 2, wy - 5, FACADE_R - FACADE_L - 4, 2, shadeHex(st.wing, -0.06));
    rect(FACADE_L + 2, wy - 3, FACADE_R - FACADE_L - 4, 1, st.shade);
    for (let col = 0; col < COLS.length; col++) {
      const wx = COLS[col];
      const lit = windowLit(st.pattern, row, col);
      rect(wx - 1, wy - 1, 15, 18, '#24183d');
      if (lit) {
        // Warm room light, brighter at the bottom, with the blind half drawn on some
        const g = ctx.createLinearGradient(0, wy, 0, wy + 16);
        g.addColorStop(0, shadeHex(st.lit, -0.25));
        g.addColorStop(1, st.lit);
        ctx.fillStyle = g;
        ctx.fillRect(wx, wy, 13, 16);
        if ((row + col * 3) % 4 === 0) {
          for (let b = 0; b < 6; b += 2) rect(wx, wy + b, 13, 1, shadeHex(st.lit, -0.35));
        }
        glowRect(wx, wy, 13, 16, st.lit);
      } else {
        // Dark glass reflecting the sunset sky
        const g = ctx.createLinearGradient(0, wy, 0, wy + 16);
        g.addColorStop(0, shadeHex(st.dark, -0.3));
        g.addColorStop(0.65, st.dark);
        g.addColorStop(1, '#c25a8a');
        ctx.fillStyle = g;
        ctx.fillRect(wx, wy, 13, 16);
        // Diagonal glint
        for (let k = 0; k < 4; k++) rect(wx + 2 + k, wy + 7 - k * 2, 1, 2, st.darkGlint);
      }
      // Shade's shadow on the glass, mullion and transom
      rect(wx, wy, 13, 2, 'rgba(20, 8, 40, 0.45)');
      rect(wx + 6, wy, 1, 16, shadeHex(st.wing, -0.15));
      rect(wx, wy + 5, 13, 1, shadeHex(st.wing, -0.15));
      // Sill
      rect(wx - 1, wy + 16, 15, 1, '#fff7f2');
      rect(wx - 1, wy + 17, 15, 1, st.shade);
    }
  }

  // Glass-block strip up the centre bay, behind the sign
  for (let y = ROOF + 4; y < 136; y += 4) {
    for (const gx of [64, 85]) {
      rect(gx, y, 3, 3, shadeHex(st.darkGlint, 0.3));
      rect(gx, y + 3, 3, 1, st.shade);
    }
  }

  // ---- Vertical neon name sign up the middle ----
  const BLADE_X = 67;
  const BLADE_W = 18;
  const BLADE_TOP = 2;
  const BLADE_BOTTOM = 134;
  rect(BLADE_X - 1, BLADE_TOP - 1, BLADE_W + 2, BLADE_BOTTOM - BLADE_TOP + 2, OUTLINE);
  rect(BLADE_X, BLADE_TOP, BLADE_W, BLADE_BOTTOM - BLADE_TOP, '#1a0f33');
  // Side tubes
  neon(BLADE_X + 1, BLADE_TOP + 1, 2, BLADE_BOTTOM - BLADE_TOP - 2, st.neonA);
  neon(BLADE_X + BLADE_W - 3, BLADE_TOP + 1, 2, BLADE_BOTTOM - BLADE_TOP - 2, st.neonA);
  // Letters, stacked
  // The marquee already says HOTEL, so the sign carries just the name
  const letters = (st.name.replace(/\s*HOTEL\s*/, '').trim() || st.name).split('');
  const space = Math.min(12, (BLADE_BOTTOM - BLADE_TOP - 10) / letters.length);
  const lettersTop = BLADE_TOP + 5 + ((BLADE_BOTTOM - BLADE_TOP - 10) - space * letters.length) / 2;
  ctx.font = 'bold 10px ui-monospace, Menlo, Consolas, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  letters.forEach((ch, i) => {
    if (ch === ' ') return;
    const y = Math.round(lettersTop + space * (i + 0.5));
    ctx.fillStyle = st.neonB;
    ctx.fillText(ch, MID, y);
  });
  // Finial and red aviation light on top
  rect(MID - 1, 0, 2, BLADE_TOP, OUTLINE);
  neon(MID - 1, 0, 2, 2, '#ff3b3b');
  // Brackets fixing the sign to the wall
  for (const by of [44, 92, 128]) {
    rect(BLADE_X - 3, by, 2, 2, OUTLINE);
    rect(BLADE_X + BLADE_W + 1, by, 2, 2, OUTLINE);
  }

  // ---- Ground floor: marquee, striped awning, lobby ----
  // HOTEL marquee
  rect(36, 136, 80, 13, OUTLINE);
  rect(37, 137, 78, 11, '#1a0f33');
  neon(37, 137, 78, 1, st.neonB);
  neon(37, 147, 78, 1, st.neonB);
  ctx.font = 'bold 10px ui-monospace, Menlo, Consolas, monospace';
  ctx.fillStyle = st.neonA;
  ctx.fillText('H O T E L', MID, 143);

  // Awning with stripes and a scalloped edge
  rect(12, 150, 128, 9, OUTLINE);
  for (let x = 13; x < 139; x += 8) {
    rect(x, 151, 4, 7, st.neonB);
    rect(x + 4, 151, 4, 7, '#fff5ec');
  }
  for (let x = 13; x < 139; x += 4) rect(x + 1, 158, 2, 2, (x - 13) % 8 < 4 ? st.neonB : '#fff5ec');
  rect(13, 151, 126, 1, 'rgba(255, 255, 255, 0.5)');

  // Lobby: lit interior behind glass, columns, doors and steps
  rect(14, 160, 124, 50, OUTLINE);
  const lobby = ctx.createLinearGradient(0, 161, 0, 210);
  lobby.addColorStop(0, shadeHex(st.lobby, -0.35));
  lobby.addColorStop(1, st.lobby);
  ctx.fillStyle = lobby;
  ctx.fillRect(15, 161, 122, 49);
  // Awning shadow
  rect(15, 161, 122, 3, 'rgba(20, 8, 40, 0.5)');
  // Side windows with warm light and plant silhouettes
  for (const wx of [20, 104]) {
    rect(wx, 168, 28, 24, '#1a0f33');
    rect(wx + 1, 169, 26, 22, st.lit);
    glowRect(wx + 1, 169, 26, 22, st.lit);
    rect(wx + 13, 169, 1, 22, shadeHex(st.lit, -0.4));
    // A palm frond in the window
    for (let k = 0; k < 6; k++) rect(wx + 4 + k * 2, 182 - Math.abs(k - 2.5) * 2, 2, 2, '#1f5a3a');
    rect(wx + 9, 182, 1, 9, '#3a2a1a');
  }
  // Columns
  for (const cx of [16, 50, 98, 132]) {
    rect(cx, 161, 4, 49, st.wing);
    rect(cx + 3, 161, 1, 49, st.shade);
  }
  // Doors
  rect(58, 168, 36, 42, OUTLINE);
  rect(60, 170, 32, 40, '#ffe985');
  glowRect(60, 170, 32, 40, '#ffe985');
  rect(75, 170, 2, 40, OUTLINE);
  rect(66, 186, 2, 6, OUTLINE);
  rect(84, 186, 2, 6, OUTLINE);
  // Transom fan over the doors
  for (let k = -3; k <= 3; k++) rect(MID + k * 4, 168 - (3 - Math.abs(k)), 1, 2 + (3 - Math.abs(k)), st.neonA);

  // Terrazzo plinth and front steps
  rect(FACADE_L, 210, FACADE_R - FACADE_L, 6, shadeHex(st.wing, -0.1));
  rect(FACADE_L, 210, FACADE_R - FACADE_L, 1, '#fff7f2');
  rect(54, 212, 44, 2, '#fff7f2');
  rect(50, 214, 52, 2, shadeHex(st.wing, -0.2));

  // Planters with shrubs by the steps
  for (const px of [36, 104]) {
    rect(px, 203, 12, 7, st.fin);
    rect(px, 203, 12, 1, '#fff7f2');
    for (let k = 0; k < 5; k++) rect(px + k * 2 + 1, 197 + (k % 2) * 2, 3, 6, k % 2 ? '#1f6a44' : '#2f8a54');
  }

  // ---- Light and texture ----
  // Sun from the upper left: the facade darkens towards the ground and the right edge
  const shadeV = ctx.createLinearGradient(0, ROOF, 0, height);
  shadeV.addColorStop(0, 'rgba(255, 220, 200, 0.10)');
  shadeV.addColorStop(0.6, 'rgba(0, 0, 0, 0)');
  shadeV.addColorStop(1, 'rgba(40, 10, 60, 0.22)');
  ctx.globalCompositeOperation = 'source-atop';
  ctx.fillStyle = shadeV;
  ctx.fillRect(FACADE_L, ROOF, FACADE_R - FACADE_L, height - ROOF);
  rect(FACADE_R - 6, ROOF, 6, height - ROOF, 'rgba(40, 10, 60, 0.18)');
  rect(FACADE_L, ROOF, 3, height - ROOF, 'rgba(255, 255, 255, 0.12)');
  ctx.globalCompositeOperation = 'source-over';

  stuccoGrain(ctx, width, height, st.pattern);

  return canvas;
}

/**
 * Streamline Moderne Miami beach club / diner: a rounded left corner, three neon speed
 * stripes wrapping the frieze, porthole windows, a finned neon tower on the roof, a marquee
 * edged with chasing bulbs, glass-block corner columns, a scalloped striped awning, and a lit
 * lounge with blinds and a porthole door. Neon and lit windows are noted for the night glow.
 */
function createMiamiClubSprite(st: ClubStyle = CLUB_STYLES[0]): HTMLCanvasElement {
  const width = 172;
  const height = 166;
  const [canvas, ctx] = createCanvas(width, height);
  const OUTLINE = '#190b29';
  const rect = (x: number, y: number, w: number, h: number, c: string): void => {
    ctx.fillStyle = c;
    ctx.fillRect(x, y, w, h);
  };
  const neon = (x: number, y: number, w: number, h: number, c: string): void => neonTube(ctx, x, y, w, h, c);
  const L = 6;
  const R = 166;
  const TOP = 52;
  const RADIUS = 16;

  // ---- Finned neon tower on the roof (left) ----
  rect(22, 4, 22, 50, OUTLINE);
  rect(25, 7, 16, 47, st.blade);
  rect(36, 7, 5, 47, shadeHex(st.blade, -0.3));
  rect(27, 7, 3, 47, st.bladeGlint);
  // Horizontal fins across it
  for (let y = 14; y < 50; y += 9) {
    rect(20, y, 26, 3, OUTLINE);
    rect(21, y, 24, 2, st.frieze);
    rect(21, y + 1, 24, 1, shadeHex(st.frieze, -0.25));
  }
  neon(24, 6, 1, 47, st.stripeB);
  neon(41, 6, 1, 47, st.stripeB);
  // Star on top
  rect(32, 0, 2, 6, OUTLINE);
  neon(30, 2, 6, 2, st.stripeC);
  neon(32, 0, 2, 6, st.stripeC);

  // ---- Body with a rounded left end ----
  rect(L, TOP, R - L, height - TOP, OUTLINE);
  rect(L + 3, TOP + 3, R - L - 6, height - TOP - 3, st.body);
  // Rounded corner: cut the top-left into a curve, then shade it like a cylinder
  for (let y = 0; y < RADIUS; y++) {
    const inset = Math.round(RADIUS - Math.sqrt(RADIUS * RADIUS - (RADIUS - y) ** 2));
    ctx.clearRect(L, TOP + y, inset, 1);
    rect(L + inset, TOP + y, 3, 1, OUTLINE);
  }
  for (let x = 0; x < 22; x++) {
    const shade = Math.cos((x / 22) * Math.PI * 0.5);
    rect(L + 3 + x, TOP + 3, 1, height - TOP - 3, `rgba(40, 10, 60, ${(0.28 * shade * shade).toFixed(3)})`);
  }
  ctx.globalCompositeOperation = 'source-atop';
  rect(L + 18, TOP + 3, 3, height - TOP, 'rgba(255, 255, 255, 0.25)');
  ctx.globalCompositeOperation = 'source-over';

  // Frieze band and three neon speed stripes wrapping the corner
  ctx.globalCompositeOperation = 'source-atop';
  rect(L + 3, TOP + 3, R - L - 6, 26, st.frieze);
  ctx.globalCompositeOperation = 'source-over';
  neon(L + 8, TOP + 4, R - L - 12, 2, st.stripeA);
  neon(L + 4, TOP + 9, R - L - 8, 2, st.stripeB);
  neon(L + 3, TOP + 26, R - L - 6, 2, st.stripeC);
  // Portholes in the frieze
  for (const px of [58, 82, 106, 130]) {
    ctx.fillStyle = OUTLINE;
    ctx.beginPath();
    ctx.arc(px, TOP + 18, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = shadeHex(st.frieze, -0.2);
    ctx.beginPath();
    ctx.arc(px, TOP + 18, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = st.glassLit;
    ctx.beginPath();
    ctx.arc(px, TOP + 18, 3, 0, Math.PI * 2);
    ctx.fill();
    rect(px - 2, TOP + 16, 2, 1, '#ffffff');
    glowRect(px - 2, TOP + 16, 4, 4, st.glassLit);
  }
  // Eyebrow ledge under the frieze
  rect(L + 3, TOP + 29, R - L - 6, 2, '#fff7f2');
  rect(L + 3, TOP + 31, R - L - 6, 2, 'rgba(30, 10, 50, 0.35)');

  // ---- Marquee above the roof, edged with bulbs ----
  rect(46, 22, 110, 32, OUTLINE);
  rect(48, 24, 106, 28, '#170a2b');
  neon(49, 25, 104, 1, st.sign);
  neon(49, 50, 104, 1, st.sign);
  neon(49, 25, 1, 26, st.sign);
  neon(152, 25, 1, 26, st.sign);
  for (let x = 52; x < 151; x += 6) {
    const on = (x / 6) % 2 < 1;
    rect(x, 28, 2, 2, on ? '#fff3a8' : '#8a7a3a');
    rect(x, 46, 2, 2, on ? '#8a7a3a' : '#fff3a8');
    if (on) glowRect(x, 28, 2, 2, '#ffe96b');
    else glowRect(x, 46, 2, 2, '#ffe96b');
  }
  ctx.font = 'bold 14px ui-monospace, Menlo, Consolas, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  // Dark sign text (meant for a lit board) would vanish on the dark marquee: use the sign colour
  const textLum = parseInt(st.signText.slice(1, 3), 16) + parseInt(st.signText.slice(3, 5), 16) + parseInt(st.signText.slice(5, 7), 16);
  const textColour = textLum < 240 ? st.sign : st.signText;
  ctx.fillStyle = shadeHex(textColour, -0.5);
  ctx.fillText(st.name, 101, 39);
  ctx.fillStyle = textColour;
  ctx.fillText(st.name, 100, 38);
  // Marquee legs onto the roof
  rect(60, 52, 3, 3, OUTLINE);
  rect(140, 52, 3, 3, OUTLINE);

  // ---- Glass-block corner columns ----
  for (const gx of [14, 142]) {
    rect(gx - 1, 85, 18, 81, OUTLINE);
    rect(gx, 86, 16, 80, st.glass);
    for (let by = 88; by < 164; by += 6) {
      for (const bx of [gx + 1, gx + 8]) {
        rect(bx, by, 6, 5, st.glassLit);
        rect(bx, by, 6, 1, shadeHex(st.glassLit, 0.5));
        rect(bx + 5, by, 1, 5, shadeHex(st.glassLit, -0.3));
      }
    }
  }

  // ---- Scalloped striped awning ----
  const AW = 90;
  rect(34, AW - 1, 104, 16, OUTLINE);
  for (let i = 0; i < 13; i++) {
    const x = 35 + i * 8;
    rect(x, AW, 8, 12, i % 2 === 0 ? st.awningA : st.awningB);
    // Scallop
    rect(x + 1, AW + 12, 6, 2, i % 2 === 0 ? st.awningA : st.awningB);
    rect(x + 2, AW + 14, 4, 1, i % 2 === 0 ? st.awningA : st.awningB);
  }
  rect(35, AW, 102, 2, 'rgba(255, 255, 255, 0.45)');
  rect(35, AW + 9, 102, 3, 'rgba(30, 10, 50, 0.2)');

  // ---- Lounge front ----
  rect(34, 106, 104, 60, OUTLINE);
  rect(36, 108, 100, 58, '#1e1036');
  rect(36, 108, 100, 3, 'rgba(0, 0, 0, 0.4)');
  // Windows with venetian blinds and a palm frond silhouette
  for (const [wx, c] of [[40, st.win1], [106, st.win2]] as const) {
    rect(wx, 114, 28, 32, c);
    const g = ctx.createLinearGradient(0, 114, 0, 146);
    g.addColorStop(0, 'rgba(255, 255, 255, 0.35)');
    g.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(wx, 114, 28, 32);
    for (let y = 115; y < 132; y += 3) rect(wx, y, 28, 1, shadeHex(c, -0.35));
    for (let k = 0; k < 7; k++) rect(wx + 6 + k * 2, 140 - Math.abs(k - 3) * 2, 2, 2, 'rgba(20, 40, 30, 0.75)');
    rect(wx + 12, 140, 1, 6, 'rgba(20, 40, 30, 0.75)');
    rect(wx + 13, 114, 1, 32, OUTLINE);
    rect(wx - 1, 146, 30, 2, '#fff7f2');
    glowRect(wx + 5, 118, 18, 22, c);
  }
  // Small neon OPEN sign in the left window
  rect(43, 133, 16, 6, '#170a2b');
  ctx.font = 'bold 5px ui-monospace, Menlo, Consolas, monospace';
  ctx.fillStyle = st.stripeB;
  ctx.fillText('OPEN', 51, 136);
  glowRect(44, 134, 14, 4, st.stripeB);
  // Double doors with portholes, and a step
  rect(71, 115, 30, 51, OUTLINE);
  rect(72, 116, 28, 50, st.door);
  rect(85, 116, 2, 50, OUTLINE);
  for (const px of [78, 93]) {
    ctx.fillStyle = OUTLINE;
    ctx.beginPath();
    ctx.arc(px, 128, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(px, 128, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  rect(82, 140, 2, 6, OUTLINE);
  rect(88, 140, 2, 6, OUTLINE);
  glowRect(75, 136, 22, 26, st.door);
  rect(68, 163, 36, 3, '#fff7f2');

  // ---- Light and texture ----
  const shadeV = ctx.createLinearGradient(0, TOP, 0, height);
  shadeV.addColorStop(0, 'rgba(255, 220, 200, 0.08)');
  shadeV.addColorStop(1, 'rgba(40, 10, 60, 0.2)');
  ctx.globalCompositeOperation = 'source-atop';
  ctx.fillStyle = shadeV;
  ctx.fillRect(0, TOP, width, height - TOP);
  rect(R - 8, TOP, 8, height - TOP, 'rgba(40, 10, 60, 0.18)');
  ctx.globalCompositeOperation = 'source-over';
  stuccoGrain(ctx, width, height, st.name.length * 7);

  return canvas;
}

/**
 * 1980s Miami beachfront condo tower (Brickell / Arquitectonica style): a glass curtain wall
 * that reflects the sunset, white wraparound balcony slabs with railings and a rounded
 * corner, a darker side face, a sky court punched through the building with a palm in it
 * (you see the real sky through it), a neon triangle on the roof with an antenna and red
 * aviation light, and a double-height lit lobby. Lit flats and neon glow at night.
 */
function createMiamiTowerSprite(st: TowerStyle = TOWER_STYLES[0]): HTMLCanvasElement {
  const width = 136;
  const height = 272;
  const [canvas, ctx] = createCanvas(width, height);
  const OUTLINE = '#190b29';
  const rect = (x: number, y: number, w: number, h: number, c: string): void => {
    ctx.fillStyle = c;
    ctx.fillRect(x, y, w, h);
  };
  const neon = (x: number, y: number, w: number, h: number, c: string): void => neonTube(ctx, x, y, w, h, c);

  const FRONT_L = 10;
  const FRONT_R = 106; // front face; the side face runs from here to SIDE_R
  const SIDE_R = 126;
  const ROOF = 44;
  const LOBBY = 232; // top of the lobby
  const BASE = height;

  // ---- Silhouette ----
  rect(FRONT_L - 2, ROOF - 2, SIDE_R - FRONT_L + 4, BASE - ROOF + 2, OUTLINE);

  // ---- Roof: mechanical penthouse, neon triangle, antenna ----
  rect(26, 26, 64, 18, OUTLINE);
  rect(28, 28, 60, 16, st.crown);
  rect(88, 30, 14, 14, OUTLINE);
  rect(88, 32, 12, 12, st.side);
  // Louvres on the penthouse
  for (let y = 31; y < 43; y += 3) rect(30, y, 22, 1, st.slabShade);
  // Big triangle on the roof, outlined in neon
  ctx.fillStyle = OUTLINE;
  ctx.beginPath();
  ctx.moveTo(58, 8);
  ctx.lineTo(84, 44);
  ctx.lineTo(32, 44);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = st.roofStripe;
  ctx.beginPath();
  ctx.moveTo(58, 12);
  ctx.lineTo(80, 42);
  ctx.lineTo(36, 42);
  ctx.closePath();
  ctx.fill();
  // Shaded right half of the triangle
  ctx.fillStyle = 'rgba(30, 8, 50, 0.3)';
  ctx.beginPath();
  ctx.moveTo(58, 12);
  ctx.lineTo(80, 42);
  ctx.lineTo(58, 42);
  ctx.closePath();
  ctx.fill();
  // Neon edges of the triangle, as short tubes stepping along each side
  for (let k = 0; k <= 15; k++) {
    const t = k / 15;
    neonTube(ctx, Math.round(58 - 22 * t), Math.round(12 + 30 * t), 2, 2, st.rim);
    neonTube(ctx, Math.round(57 + 22 * t), Math.round(12 + 30 * t), 2, 2, st.rim);
  }
  // Antenna and aviation light
  rect(57, 0, 2, 12, st.spire);
  rect(55, 6, 6, 1, st.spire);
  neon(56, 0, 3, 2, '#ff3b3b');
  // Roof rim neon
  neon(FRONT_L, ROOF, SIDE_R - FRONT_L, 2, st.rim);

  // ---- Walls ----
  rect(FRONT_L, ROOF + 2, FRONT_R - FRONT_L, LOBBY - ROOF - 2, st.facade);
  rect(FRONT_R, ROOF + 2, SIDE_R - FRONT_R, BASE - ROOF - 2, st.side);
  // Corner where the faces meet
  rect(FRONT_R, ROOF + 2, 1, BASE - ROOF - 2, shadeHex(st.side, 0.25));

  // Curtain wall glass, reflecting the sky: deep at the top, sunset pink towards the ground
  const glass = ctx.createLinearGradient(0, ROOF, 0, LOBBY);
  glass.addColorStop(0, shadeHex(st.cool, -0.35));
  glass.addColorStop(0.55, st.cool);
  glass.addColorStop(1, '#c75a8c');

  // ---- Floors ----
  const pitch = Math.floor((LOBBY - ROOF - 6) / st.floors);
  const bays = st.cols * 2;
  const bayW = (FRONT_R - FRONT_L - 6) / bays;
  // Sky court: a hole through the middle floors
  const courtFloor = Math.max(1, Math.floor(st.floors * 0.4));
  const courtTop = ROOF + 6 + courtFloor * pitch;
  const courtBottom = courtTop + pitch * 2;
  const COURT_L = 40;
  const COURT_R = 78;

  for (let floor = 0; floor < st.floors; floor++) {
    const fy = ROOF + 6 + floor * pitch;
    const glassH = pitch - 7;
    // Glass band
    ctx.fillStyle = glass;
    ctx.fillRect(FRONT_L + 3, fy, FRONT_R - FRONT_L - 6, glassH);
    // Lit flats: each bay is one flat's window
    for (let b = 0; b < bays; b++) {
      const bx = Math.round(FRONT_L + 3 + b * bayW);
      const bw = Math.round(FRONT_L + 3 + (b + 1) * bayW) - bx;
      if (!windowLit(st.pattern, floor, b)) continue;
      const g = ctx.createLinearGradient(0, fy, 0, fy + glassH);
      g.addColorStop(0, shadeHex(st.warm, -0.3));
      g.addColorStop(1, st.warm);
      ctx.fillStyle = g;
      ctx.fillRect(bx + 1, fy + 1, bw - 2, glassH - 1);
      // Curtains drawn to the sides
      rect(bx + 1, fy + 1, 2, glassH - 1, shadeHex(st.warm, -0.25));
      rect(bx + bw - 3, fy + 1, 2, glassH - 1, shadeHex(st.warm, -0.25));
      // Glow from the middle of the window only, so neighbouring flats don't merge into one wash
      glowRect(bx + 4, fy + 3, Math.max(2, bw - 8), Math.max(2, glassH - 6), st.warm);
    }
    // Mullions every few pixels, heavier between flats
    for (let x = FRONT_L + 3; x < FRONT_R - 3; x += 4) rect(x, fy, 1, glassH, 'rgba(25, 12, 45, 0.35)');
    for (let b = 1; b < bays; b++) rect(Math.round(FRONT_L + 3 + b * bayW), fy, 1, glassH, OUTLINE);
    // Sky glint running diagonally across the glass
    const gx = FRONT_L + 8 + ((floor * 13) % 60);
    for (let k = 0; k < 4; k++) rect(gx + k * 2, fy + glassH - 2 - k, 2, 1, st.coolGlint);
    // Ceiling shadow from the slab above
    rect(FRONT_L + 3, fy, FRONT_R - FRONT_L - 6, 2, 'rgba(20, 8, 40, 0.45)');

    // Balcony: railing with balusters, then the white slab with a rounded left corner
    const ry = fy + glassH;
    rect(FRONT_L, ry, FRONT_R - FRONT_L, 1, st.slab);
    for (let x = FRONT_L + 1; x < FRONT_R; x += 3) rect(x, ry + 1, 1, 2, st.slabShade);
    rect(FRONT_L + 1, ry + 3, FRONT_R - FRONT_L - 1, 3, st.slab);
    rect(FRONT_L, ry + 4, 1, 1, st.slab);
    rect(FRONT_L + 1, ry + 3, FRONT_R - FRONT_L - 1, 1, '#ffffff');
    rect(FRONT_L + 1, ry + 6, FRONT_R - FRONT_L - 1, 1, st.slabShade);
    // The slab wraps round the corner onto the side face
    rect(FRONT_R, ry + 3, SIDE_R - FRONT_R, 3, shadeHex(st.slab, -0.25));

    // Side face: narrow windows
    const lit = windowLit(st.pattern + 3, floor, 9);
    for (const sx of [FRONT_R + 4, FRONT_R + 12]) {
      rect(sx - 1, fy - 1, 7, glassH + 1, OUTLINE);
      rect(sx, fy, 5, glassH, lit ? shadeHex(st.warm, -0.15) : shadeHex(st.cool, -0.3));
      if (lit) glowRect(sx, fy, 5, glassH, st.warm);
    }
  }

  // Sky court: cut through (the sky shows through), with its back wall, floor and a palm
  ctx.clearRect(COURT_L, courtTop, COURT_R - COURT_L, courtBottom - courtTop);
  // ...and drop the night glow of the flats it cut away
  filterGlow((r) => r.x + r.w <= COURT_L || r.x >= COURT_R || r.y + r.h <= courtTop || r.y >= courtBottom);
  rect(COURT_L - 1, courtTop - 1, COURT_R - COURT_L + 2, 1, OUTLINE);
  rect(COURT_L - 1, courtTop - 1, 1, courtBottom - courtTop + 1, OUTLINE);
  // Inner left wall seen in perspective, and the soffit above
  rect(COURT_L, courtTop, 5, courtBottom - courtTop, shadeHex(st.side, 0.1));
  rect(COURT_L, courtTop, COURT_R - COURT_L, 3, shadeHex(st.side, -0.15));
  // Court floor: the slab, with railing
  rect(COURT_L, courtBottom - 4, COURT_R - COURT_L, 4, st.slab);
  rect(COURT_L, courtBottom - 4, COURT_R - COURT_L, 1, '#ffffff');
  for (let x = COURT_L + 6; x < COURT_R; x += 3) rect(x, courtBottom - 7, 1, 3, st.slabShade);
  rect(COURT_L + 5, courtBottom - 8, COURT_R - COURT_L - 5, 1, st.slab);
  // Palm growing in the court
  const palmX = COURT_L + 20;
  const trunkTop = courtTop + 10;
  for (let y = trunkTop; y < courtBottom - 4; y++) {
    const x = palmX + Math.round(Math.sin((y - trunkTop) * 0.12) * 1.5);
    rect(x, y, 2, 1, (y % 3 === 0) ? '#6b4a32' : '#8a6644');
  }
  const fronds: Array<[number, number]> = [[-9, 3], [-6, -2], [0, -4], [6, -2], [9, 3], [-4, 5], [4, 5]];
  for (const [dx, dy] of fronds) {
    for (let k = 0; k <= 4; k++) {
      const t = k / 4;
      rect(Math.round(palmX + dx * t), Math.round(trunkTop + dy * t + t * t * 2), 2, 1, k % 2 ? '#1f7a4a' : '#2fa35e');
    }
  }
  // Uplight at the foot of the palm, lit at night
  rect(palmX - 2, courtBottom - 6, 6, 2, st.rim);
  glowRect(palmX - 2, courtBottom - 6, 6, 2, st.rim);

  // ---- Lobby: double-height glass, canopy, planters ----
  rect(FRONT_L, LOBBY, FRONT_R - FRONT_L, BASE - LOBBY, OUTLINE);
  const lobby = ctx.createLinearGradient(0, LOBBY, 0, BASE);
  lobby.addColorStop(0, shadeHex(st.warm, -0.2));
  lobby.addColorStop(1, st.warmGlint);
  ctx.fillStyle = lobby;
  ctx.fillRect(FRONT_L + 2, LOBBY + 2, FRONT_R - FRONT_L - 4, BASE - LOBBY - 6);
  glowRect(FRONT_L + 2, LOBBY + 8, FRONT_R - FRONT_L - 4, BASE - LOBBY - 12, st.warm);
  // Mullions and a mezzanine line
  for (let x = FRONT_L + 2; x < FRONT_R - 2; x += 12) rect(x, LOBBY + 2, 1, BASE - LOBBY - 6, OUTLINE);
  rect(FRONT_L + 2, LOBBY + 16, FRONT_R - FRONT_L - 4, 1, OUTLINE);
  // Pillars
  for (const px of [FRONT_L, FRONT_R - 4]) rect(px, LOBBY, 4, BASE - LOBBY, st.slab);
  // Entrance canopy with a neon edge
  rect(32, LOBBY + 18, 52, 4, st.slab);
  rect(32, LOBBY + 22, 52, 1, st.slabShade);
  neon(32, LOBBY + 18, 52, 1, st.roofStripe);
  // Doors
  rect(46, LOBBY + 24, 24, BASE - LOBBY - 28, OUTLINE);
  rect(47, LOBBY + 25, 22, BASE - LOBBY - 29, '#fff3c8');
  rect(57, LOBBY + 25, 2, BASE - LOBBY - 29, OUTLINE);
  // Planters with low palms either side
  for (const px of [18, 80]) {
    rect(px, BASE - 10, 16, 6, st.slabShade);
    rect(px, BASE - 10, 16, 1, st.slab);
    for (let k = 0; k < 6; k++) rect(px + 1 + k * 2.4, BASE - 16 + (k % 2) * 2, 3, 7, k % 2 ? '#1f6a44' : '#2f8a54');
  }
  // Plinth
  rect(FRONT_L, BASE - 4, SIDE_R - FRONT_L, 4, st.slabShade);
  rect(FRONT_L, BASE - 4, SIDE_R - FRONT_L, 1, st.slab);
  // Side face at lobby level
  rect(FRONT_R + 4, LOBBY + 6, 14, 20, OUTLINE);
  rect(FRONT_R + 5, LOBBY + 7, 12, 18, shadeHex(st.warm, -0.2));

  // ---- Light and texture ----
  const shadeV = ctx.createLinearGradient(0, ROOF, 0, BASE);
  shadeV.addColorStop(0, 'rgba(255, 220, 200, 0.10)');
  shadeV.addColorStop(0.6, 'rgba(0, 0, 0, 0)');
  shadeV.addColorStop(1, 'rgba(40, 10, 60, 0.2)');
  ctx.globalCompositeOperation = 'source-atop';
  ctx.fillStyle = shadeV;
  ctx.fillRect(0, ROOF, width, BASE - ROOF);
  rect(FRONT_L, ROOF, 3, BASE - ROOF, 'rgba(255, 255, 255, 0.12)');
  rect(SIDE_R - 4, ROOF, 4, BASE - ROOF, 'rgba(30, 8, 50, 0.25)');
  ctx.globalCompositeOperation = 'source-over';
  stuccoGrain(ctx, width, height, st.pattern + 11);

  return canvas;
}

/** Low tropical hibiscus shrub: layered leafy clumps lit from above, with flowers and buds */
function createBushSprite(): HTMLCanvasElement {
  const width = 48;
  const height = 30;
  const [canvas, ctx] = createCanvas(width, height);

  // Ground shadow and stems
  ctx.fillStyle = '#082a20';
  ctx.fillRect(6, 27, 36, 3);
  ctx.fillStyle = '#3a2a1a';
  ctx.fillRect(18, 24, 2, 4);
  ctx.fillRect(28, 24, 2, 4);

  // Back, middle and front clumps
  const clumps: Array<[number, number, number, string]> = [
    [12, 20, 9, '#0a4a38'],
    [36, 20, 9, '#0a4a38'],
    [24, 15, 11, '#0d5742'],
    [16, 19, 8, '#137556'],
    [32, 19, 8, '#137556'],
    [24, 18, 8, '#198f64'],
    [20, 13, 6, '#1fa673'],
    [29, 13, 5, '#24b67c'],
  ];
  for (const [x, y, r, c] of clumps) fillLeafClump(ctx, x, y, r, c);

  // Leaf highlights on the upper edges, and shadow in the gaps
  for (let i = 0; i < 40; i++) {
    const x = 6 + Math.floor(hash2(i, 1, 7) * 36);
    const y = 6 + Math.floor(hash2(i, 2, 7) * 18);
    const p = ctx.getImageData(x, y, 1, 1).data;
    if (p[3] === 0) continue;
    ctx.fillStyle = y < 15 ? '#4fe0a0' : i % 3 ? '#2ed18a' : '#073a2c';
    ctx.fillRect(x, y, 2, 1);
  }

  // Hibiscus flowers: five petals round a yellow centre
  const flowers: Array<[number, number, string]> = [
    [13, 15, '#ff4fa3'], [27, 10, '#ff2a6a'], [35, 16, '#ff6fb8'], [21, 19, '#ff4fa3'],
  ];
  for (const [fx, fy, c] of flowers) {
    ctx.fillStyle = shadeHex(c, -0.35);
    ctx.fillRect(fx - 1, fy, 5, 3);
    ctx.fillStyle = c;
    ctx.fillRect(fx, fy - 1, 3, 5);
    ctx.fillRect(fx - 1, fy, 5, 2);
    ctx.fillStyle = shadeHex(c, 0.45);
    ctx.fillRect(fx, fy - 1, 1, 1);
    ctx.fillStyle = '#ffe96b';
    ctx.fillRect(fx + 1, fy + 1, 1, 1);
  }
  // Buds
  ctx.fillStyle = '#ff6fb8';
  ctx.fillRect(9, 20, 1, 2);
  ctx.fillRect(40, 19, 1, 2);
  ctx.fillRect(31, 21, 1, 2);

  return canvas;
}

/**
 * Roadside billboard structure shared by the boardings: I-beam posts with cross-bracing and
 * footings, a catwalk with railing under the board, two lamps on arms over the top, and a
 * bevelled frame. `paint` draws the artwork into the face (x, y, w, h).
 */
function drawBillboard(
  frame: string,
  paint: (ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) => void,
): HTMLCanvasElement {
  const width = 96;
  const height = 68;
  const [canvas, ctx] = createCanvas(width, height);
  const rect = (x: number, y: number, w: number, h: number, c: string): void => {
    ctx.fillStyle = c;
    ctx.fillRect(x, y, w, h);
  };
  // Posts with flanges, bracing between them, footings
  for (const px of [18, 72]) {
    rect(px - 1, 44, 8, 24, '#150c24');
    rect(px, 44, 6, 24, '#3a3254');
    rect(px + 2, 44, 2, 24, '#5a5080');
    rect(px, 44, 1, 24, '#6a5f94');
    rect(px - 2, 65, 10, 3, '#4a4262');
  }
  pixelLine(ctx, 24, 48, 72, 62, '#2a2240');
  pixelLine(ctx, 24, 62, 72, 48, '#2a2240');
  rect(24, 55, 48, 1, '#2a2240');
  // Catwalk and railing
  rect(6, 44, 84, 3, '#150c24');
  rect(7, 44, 82, 1, '#5a5080');
  for (let x = 8; x < 89; x += 5) rect(x, 41, 1, 3, '#3a3254');
  // Board: dark outline, bevelled frame, face
  rect(2, 3, 92, 42, '#150a26');
  rect(4, 5, 88, 38, frame);
  rect(4, 5, 88, 1, shadeHex(frame, 0.5));
  rect(4, 5, 1, 38, shadeHex(frame, 0.3));
  rect(4, 42, 88, 1, shadeHex(frame, -0.4));
  rect(91, 5, 1, 38, shadeHex(frame, -0.3));
  rect(6, 7, 84, 34, '#150a26');
  ctx.save();
  ctx.beginPath();
  ctx.rect(7, 8, 82, 32);
  ctx.clip();
  paint(ctx, 7, 8, 82, 32);
  // Lamp light washing down the top of the face
  for (const lx of [22, 70]) {
    const g = ctx.createRadialGradient(lx, 6, 0, lx, 6, 26);
    g.addColorStop(0, 'rgba(255, 245, 210, 0.28)');
    g.addColorStop(1, 'rgba(255, 245, 210, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(7, 8, 82, 32);
  }
  ctx.restore();
  // Lamps on arms
  for (const lx of [22, 70]) {
    rect(lx - 1, 0, 2, 4, '#3a3254');
    rect(lx - 4, 0, 8, 2, '#150c24');
    rect(lx - 3, 2, 6, 1, '#fff6c8');
  }
  return canvas;
}

/** TURBO 86 boarding: a red sports car racing past a sunset, with chrome lettering */
function createBillboardTurboSprite(): HTMLCanvasElement {
  return drawBillboard('#2cf6ff', (ctx, x, y, w, h) => {
    const sky = ctx.createLinearGradient(0, y, 0, y + h);
    sky.addColorStop(0, '#1a0638');
    sky.addColorStop(0.6, '#7a1a6a');
    sky.addColorStop(1, '#ff6a5a');
    ctx.fillStyle = sky;
    ctx.fillRect(x, y, w, h);
    stripedSun(ctx, x + 64, y + 24, 8, '#7a1a6a');
    // Road and speed lines
    ctx.fillStyle = '#20102e';
    ctx.fillRect(x, y + 26, w, 6);
    ctx.fillStyle = '#ffe96b';
    for (let k = 0; k < 5; k++) ctx.fillRect(x + 2 + k * 16, y + 29, 8, 1);
    // Car (side view): body, cabin, wheels, light streaks behind
    ctx.fillStyle = '#ff2a85';
    for (let k = 0; k < 3; k++) ctx.fillRect(x + 2, y + 21 + k * 2, 14 - k * 3, 1);
    ctx.fillStyle = '#12081f';
    ctx.fillRect(x + 16, y + 19, 30, 7);
    ctx.fillStyle = '#e8243c';
    ctx.fillRect(x + 17, y + 20, 28, 5);
    ctx.fillRect(x + 24, y + 17, 12, 3);
    ctx.fillStyle = '#7ae6ff';
    ctx.fillRect(x + 26, y + 18, 9, 2);
    ctx.fillStyle = '#ff8a9a';
    ctx.fillRect(x + 18, y + 20, 26, 1);
    ctx.fillStyle = '#12081f';
    ctx.fillRect(x + 20, y + 24, 5, 4);
    ctx.fillRect(x + 37, y + 24, 5, 4);
    ctx.fillStyle = '#c8c0d8';
    ctx.fillRect(x + 21, y + 25, 2, 2);
    ctx.fillRect(x + 38, y + 25, 2, 2);
    chromeText(ctx, 'TURBO 86', x + w / 2, y + 8, 13, '#2cf6ff', '#ff2a85');
  });
}

/** SUNSET FM boarding: striped sun over a neon grid with a palm, chrome station name */
function createBillboardSynthSprite(): HTMLCanvasElement {
  return drawBillboard('#ff2a85', (ctx, x, y, w, h) => {
    const sky = ctx.createLinearGradient(0, y, 0, y + h * 0.62);
    sky.addColorStop(0, '#12052e');
    sky.addColorStop(1, '#b8256a');
    ctx.fillStyle = sky;
    ctx.fillRect(x, y, w, h);
    stripedSun(ctx, x + 17, y + 17, 10, '#b8256a');
    // Grid floor
    const hy = y + 20;
    ctx.fillStyle = '#1a0630';
    ctx.fillRect(x, hy, w, h - 20);
    ctx.fillStyle = '#ff2a85';
    ctx.fillRect(x, hy, w, 1);
    for (const gy of [3, 7, 12]) ctx.fillRect(x, hy + gy, w, 1);
    for (let k = -6; k <= 6; k++) pixelLine(ctx, x + w / 2 + k * 4, hy, x + w / 2 + k * 14, y + h, '#a01a6a');
    // Palm silhouette
    ctx.fillStyle = '#12052e';
    for (let k = 0; k < 14; k++) ctx.fillRect(x + 73 + Math.round(Math.sin(k * 0.2) * 2), y + 6 + k, 2, 1);
    for (const [dx, dy] of [[-9, 3], [-6, -2], [0, -4], [6, -2], [9, 3]]) pixelLine(ctx, x + 74, y + 6, x + 74 + dx, y + 6 + dy + 3, '#12052e');
    chromeText(ctx, 'SUNSET', x + 31, y + 9, 12, '#2cf6ff', '#ff8ad0', 'left');
    ctx.font = 'bold 7px ui-monospace, Menlo, Consolas, monospace';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffe96b';
    ctx.fillText('FM 88.5', x + 31, y + 18);
  });
}

/** SUNSET BAY boarding: the sun setting over the sea, a palm and a sail, resort lettering */
function createBillboardBeachSprite(): HTMLCanvasElement {
  return drawBillboard('#ffe96b', (ctx, x, y, w, h) => {
    const sky = ctx.createLinearGradient(0, y, 0, y + 20);
    sky.addColorStop(0, '#ff6a8a');
    sky.addColorStop(1, '#ffb35a');
    ctx.fillStyle = sky;
    ctx.fillRect(x, y, w, h);
    // Sun half under the horizon, with its reflection on the water
    const hy = y + 21;
    ctx.fillStyle = '#fff2a0';
    ctx.beginPath();
    ctx.arc(x + 40, hy, 8, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#0e6a8a';
    ctx.fillRect(x, hy, w, h - 21);
    ctx.fillStyle = '#2cc6e6';
    for (let k = 0; k < 4; k++) ctx.fillRect(x, hy + 2 + k * 3, w, 1);
    ctx.fillStyle = '#fff2a0';
    for (let k = 0; k < 4; k++) ctx.fillRect(x + 34 + k, hy + 1 + k * 3, 12 - k * 2, 1);
    // Sailboat
    ctx.fillStyle = '#ffffff';
    for (let k = 0; k < 6; k++) ctx.fillRect(x + 14, hy - 7 + k, 1 + k, 1);
    ctx.fillStyle = '#3a1a2a';
    ctx.fillRect(x + 11, hy - 1, 10, 2);
    // Palm on the right
    ctx.fillStyle = '#3a1a2a';
    for (let k = 0; k < 24; k++) ctx.fillRect(x + 72 + Math.round(Math.sin(k * 0.12) * 3), y + 6 + k, 2, 1);
    for (const [dx, dy] of [[-11, 4], [-8, -2], [0, -5], [8, -2], [11, 4], [-4, 6]]) {
      pixelLine(ctx, x + 73, y + 6, x + 73 + dx, y + 6 + dy + 3, '#1f5a3a', 2);
    }
    chromeText(ctx, 'SUNSET BAY', x + 36, y + 7, 11, '#ffffff', '#ff2a85');
    ctx.font = 'bold 6px ui-monospace, Menlo, Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.fillText('RESORT & SPA', x + 36, y + 15);
  });
}

/**
 * Curve warning chevron: a reflective yellow board with a black border, bolts and a sheen,
 * on a post with a red-and-white reflector band and a concrete footing.
 */
function createChevronSprite(direction: 'left' | 'right'): HTMLCanvasElement {
  const width = 34;
  const height = 56;
  const [canvas, ctx] = createCanvas(width, height);
  const rect = (x: number, y: number, w: number, h: number, c: string): void => {
    ctx.fillStyle = c;
    ctx.fillRect(x, y, w, h);
  };

  // Post, reflector band, footing
  rect(14, 30, 6, 24, '#1a1428');
  rect(15, 30, 4, 24, '#5a5478');
  rect(15, 30, 1, 24, '#8a84a8');
  for (let k = 0; k < 3; k++) rect(15, 36 + k * 4, 4, 2, k % 2 ? '#ffffff' : '#e8243c');
  rect(11, 53, 12, 3, '#6a6478');
  rect(11, 53, 12, 1, '#9a94a8');

  // Board: border, reflective face with a sheen
  rect(2, 4, 30, 28, '#140c1f');
  const face = ctx.createLinearGradient(4, 6, 30, 30);
  face.addColorStop(0, '#fff6a0');
  face.addColorStop(0.45, '#ffe94d');
  face.addColorStop(1, '#e0b81e');
  ctx.fillStyle = face;
  ctx.fillRect(4, 6, 26, 24);
  rect(5, 7, 24, 1, 'rgba(255, 255, 255, 0.6)');
  rect(4, 29, 26, 1, '#b8901a');

  // Bold chevron arrow pointing into the curve, with a lighter edge
  const arrow: Array<[number, number]> =
    direction === 'right'
      ? [[9, 9], [17, 9], [26, 18], [17, 27], [9, 27], [18, 18]]
      : [[25, 9], [17, 9], [8, 18], [17, 27], [25, 27], [16, 18]];
  fillPoly(ctx, arrow, '#140c1f');
  const edge = direction === 'right' ? 1 : -1;
  pixelLine(ctx, arrow[0][0] + edge, arrow[0][1] + 1, arrow[5][0] + edge, arrow[5][1], '#4a3a1a');

  // Bolts
  for (const [bx, by] of [[6, 8], [27, 8], [6, 27], [27, 27]]) {
    rect(bx, by, 2, 2, '#6a5a2a');
    rect(bx, by, 1, 1, '#ffffff');
  }
  return canvas;
}

/**
 * Start / finish gantry across the road: lattice truss legs on concrete footings with sponsor
 * panels, a truss beam carrying floodlights over a chequered banner, and the label in neon
 * tube lettering between chevrons. The legs stay where they were (the road runs between them).
 */
function createLineBannerSprite(label: string, accent: string): HTMLCanvasElement {
  const width = 780;
  const height = 430;
  const [canvas, ctx] = createCanvas(width, height);
  const rect = (x: number, y: number, w: number, h: number, c: string): void => {
    ctx.fillStyle = c;
    ctx.fillRect(x, y, w, h);
  };
  const STEEL_DARK = '#1a1230';
  const STEEL = '#4a3a78';
  const STEEL_LIGHT = '#7a6aa8';

  // ---- Truss legs ----
  for (const lx of [10, width - 46]) {
    // Two chords
    for (const cx of [lx, lx + 28]) {
      rect(cx, 14, 8, height - 40, STEEL_DARK);
      rect(cx + 1, 14, 6, height - 40, STEEL);
      rect(cx + 1, 14, 2, height - 40, STEEL_LIGHT);
    }
    // Zig-zag bracing between them
    for (let y = 20; y < height - 34; y += 28) {
      pixelLine(ctx, lx + 7, y, lx + 28, y + 14, STEEL_DARK, 3);
      pixelLine(ctx, lx + 28, y + 14, lx + 7, y + 28, STEEL_DARK, 3);
      pixelLine(ctx, lx + 8, y, lx + 28, y + 13, STEEL, 1);
      pixelLine(ctx, lx + 28, y + 15, lx + 8, y + 28, STEEL, 1);
    }
    // Sponsor panel bolted to the leg: a striped sun
    const py = 250;
    rect(lx - 8, py, 52, 64, '#0a0618');
    rect(lx - 6, py + 2, 48, 60, '#1a0a34');
    rect(lx - 6, py + 2, 48, 3, accent);
    rect(lx - 6, py + 59, 48, 3, accent);
    stripedSun(ctx, lx + 18, py + 30, 15, '#1a0a34');
    ctx.font = 'bold 10px ui-monospace, Menlo, Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffffff';
    ctx.fillText('BEAT', lx + 18, py + 52);
    // Concrete footing with a neon band
    rect(lx - 8, height - 26, 52, 26, '#3a344a');
    rect(lx - 8, height - 26, 52, 3, '#6a6478');
    rect(lx - 8, height - 14, 52, 5, accent);
    rect(lx - 8, height - 13, 52, 2, '#ffffff');
    for (const bx of [lx - 4, lx + 36]) rect(bx, height - 22, 4, 4, '#1a1428');
  }

  // ---- Truss beam over the banner, with floodlights ----
  rect(10, 2, width - 20, 14, STEEL_DARK);
  rect(12, 3, width - 24, 3, STEEL);
  rect(12, 12, width - 24, 3, STEEL);
  rect(12, 3, width - 24, 1, STEEL_LIGHT);
  for (let x = 14; x < width - 24; x += 20) pixelLine(ctx, x, 6, x + 10, 12, STEEL, 2);
  const LAMPS = [120, 250, 390, 530, 660];

  // ---- Banner board ----
  const bx = 20;
  const by = 20;
  const bw = width - 40;
  const bh = 190;
  rect(bx - 6, by - 6, bw + 12, bh + 12, '#0a0618');
  rect(bx - 4, by - 4, bw + 8, 2, '#3a2a5a');

  // Chequered bands, with a sheen across the top of each
  const sq = 22;
  for (const y0 of [by, by + bh - sq * 2]) {
    for (let r = 0; r < 2; r++) {
      for (let c = 0; c * sq < bw; c++) {
        ctx.fillStyle = (r + c) % 2 === 0 ? '#f8f6ff' : '#14101f';
        ctx.fillRect(bx + c * sq, y0 + r * sq, Math.min(sq, bw - c * sq), sq);
      }
    }
    const sheen = ctx.createLinearGradient(0, y0, 0, y0 + sq * 2);
    sheen.addColorStop(0, 'rgba(255, 255, 255, 0.18)');
    sheen.addColorStop(0.5, 'rgba(255, 255, 255, 0)');
    sheen.addColorStop(1, 'rgba(20, 10, 40, 0.25)');
    ctx.fillStyle = sheen;
    ctx.fillRect(bx, y0, bw, sq * 2);
  }

  // Centre panel: deep gradient with faint scan lines
  const py = by + sq * 2;
  const ph = bh - sq * 4;
  const panel = ctx.createLinearGradient(0, py, 0, py + ph);
  panel.addColorStop(0, '#0e0620');
  panel.addColorStop(1, '#2a0c48');
  ctx.fillStyle = panel;
  ctx.fillRect(bx, py, bw, ph);
  for (let y = py + 2; y < py + ph; y += 4) rect(bx, y, bw, 1, 'rgba(255, 255, 255, 0.03)');
  rect(bx, py, bw, 4, accent);
  rect(bx, py + 1, bw, 1, '#ffffff');
  rect(bx, py + ph - 4, bw, 4, accent);
  rect(bx, py + ph - 3, bw, 1, '#ffffff');

  // Chevrons pointing in at the label
  for (const side of [-1, 1]) {
    for (let k = 0; k < 3; k++) {
      const cx = width / 2 + side * (250 + k * 36);
      const pts: Array<[number, number]> = [
        [cx + side * 12, py + 22], [cx, py + 22], [cx - side * 16, py + ph / 2], [cx, py + ph - 22],
        [cx + side * 12, py + ph - 22], [cx - side * 4, py + ph / 2],
      ];
      fillPoly(ctx, pts, k === 0 ? accent : shadeHex(accent, -0.35 * k));
    }
  }

  // Label in neon tube lettering: wide soft colour, the tube, then a white-hot core
  ctx.font = 'bold 84px ui-monospace, Menlo, Consolas, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  const ty = py + ph / 2 + 2;
  ctx.globalAlpha = 0.35;
  ctx.strokeStyle = accent;
  ctx.lineWidth = 14;
  ctx.strokeText(label, width / 2, ty);
  ctx.globalAlpha = 1;
  ctx.lineWidth = 6;
  ctx.strokeText(label, width / 2, ty);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(label, width / 2, ty);

  // Floodlights on the beam, washing light down over the top band
  for (const lx of LAMPS) {
    const g = ctx.createRadialGradient(lx, by, 0, lx, by, 90);
    g.addColorStop(0, 'rgba(255, 250, 220, 0.35)');
    g.addColorStop(1, 'rgba(255, 250, 220, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(lx - 90, by, 180, 90);
    rect(lx - 12, 4, 24, 12, '#0a0618');
    rect(lx - 10, 6, 20, 6, '#3a3254');
    rect(lx - 9, 12, 18, 3, '#fff8d8');
  }

  return canvas;
}

/**
 * Pixel-art crescent moon: a pale disc with dark maria, shaded craters with lit rims, and
 * a soft terminator, with an offset disc cut away to leave the crescent (the cut-out shows
 * the sky behind it).
 */
function createMoonSprite(): HTMLCanvasElement {
  const size = 56;
  const r = 24;
  const c = size / 2;
  const [canvas, ctx] = createCanvas(size, size);

  const disc = ctx.createRadialGradient(c - 8, c - 6, 2, c, c, r);
  disc.addColorStop(0, '#fffdf2');
  disc.addColorStop(0.6, '#f2eaff');
  disc.addColorStop(0.9, '#cfc0f0');
  disc.addColorStop(1, '#a894d8');
  ctx.fillStyle = disc;
  ctx.beginPath();
  ctx.arc(c, c, r, 0, Math.PI * 2);
  ctx.fill();

  // Maria: soft darker plains
  for (const [x, y, mr] of [[c - 12, c + 2, 7], [c - 6, c + 12, 5], [c - 16, c - 8, 4]]) {
    const m = ctx.createRadialGradient(x, y, 0, x, y, mr);
    m.addColorStop(0, 'rgba(160, 140, 205, 0.5)');
    m.addColorStop(1, 'rgba(160, 140, 205, 0)');
    ctx.fillStyle = m;
    ctx.fillRect(x - mr, y - mr, mr * 2, mr * 2);
  }
  // Craters: shaded bowl, lit lower-right rim
  for (const [x, y, cr] of [
    [c - 9, c - 4, 4],
    [c - 3, c + 9, 3],
    [c - 13, c + 6, 2],
    [c - 2, c - 12, 2],
    [c - 18, c - 1, 2],
    [c - 10, c + 15, 1.5],
    [c - 6, c - 16, 1.5],
  ]) {
    ctx.fillStyle = 'rgba(130, 108, 185, 0.6)';
    ctx.beginPath();
    ctx.arc(x, y, cr, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(100, 80, 160, 0.55)';
    ctx.beginPath();
    ctx.arc(x - cr * 0.25, y - cr * 0.25, cr * 0.65, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.6)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(x, y, cr, 0, Math.PI * 0.6);
    ctx.stroke();
  }
  // Bright limb along the lit edge
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.7)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(c, c, r - 1, Math.PI * 0.55, Math.PI * 1.35);
  ctx.stroke();

  // Cut the crescent, then soften the inner edge (the terminator)
  ctx.globalCompositeOperation = 'destination-out';
  ctx.beginPath();
  ctx.arc(c + 13, c - 6, r - 1, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalCompositeOperation = 'source-atop';
  const term = ctx.createRadialGradient(c + 13, c - 6, r - 2, c + 13, c - 6, r + 7);
  term.addColorStop(0, 'rgba(120, 96, 180, 0.7)');
  term.addColorStop(1, 'rgba(120, 96, 180, 0)');
  ctx.fillStyle = term;
  ctx.fillRect(0, 0, size, size);
  ctx.globalCompositeOperation = 'source-over';
  return canvas;
}

// ---------------------------------------------------------------------------
// Desert
// ---------------------------------------------------------------------------

// ---------------------------------------------------------------------------
// Neon city
// ---------------------------------------------------------------------------

// ---------------------------------------------------------------------------
// Ancient ruins
// ---------------------------------------------------------------------------

// ---------------------------------------------------------------------------
// More tree styles
// ---------------------------------------------------------------------------

/**
 * Royal palm (Roystonea, the boulevard palm of Miami): a smooth pale-grey trunk with a swollen
 * base and a slight bulge up the middle, faint growth rings, a glossy green crown shaft, and a
 * full crown of long arching fronds, the lowest drooping well below the shaft.
 */
function createRoyalPalmSprite(): HTMLCanvasElement {
  const width = 110;
  const height = 330;
  const [canvas, ctx] = createCanvas(width, height);
  const cx = 55;
  const SHAFT_TOP = 46;
  const TRUNK_TOP = 76;

  // Trunk
  for (let y = TRUNK_TOP; y < height; y++) {
    const t = (y - TRUNK_TOP) / (height - TRUNK_TOP);
    const bulge = Math.exp(-(((t - 0.45) / 0.25) ** 2)) * 2 + Math.max(0, t - 0.9) * 40;
    const w = Math.round(10 + t * 5 + bulge);
    const x0 = Math.round(cx - w / 2);
    ctx.fillStyle = '#4a4458';
    ctx.fillRect(x0 - 1, y, w + 2, 1);
    ctx.fillStyle = '#b4aec2';
    ctx.fillRect(x0, y, w, 1);
    ctx.fillStyle = '#e2dcec';
    ctx.fillRect(x0 + 1, y, Math.max(1, Math.round(w * 0.25)), 1);
    ctx.fillStyle = '#8a8499';
    ctx.fillRect(x0 + w - Math.round(w * 0.3), y, Math.round(w * 0.3), 1);
    // Growth rings, closer together near the top
    const spacing = 7 + Math.round(t * 6);
    if (y % spacing === 0) {
      ctx.fillStyle = '#958fa4';
      ctx.fillRect(x0, y, w, 1);
    }
    // Weathering streaks
    if (hash2(Math.floor(y / 9), 1, 5) > 0.7) {
      ctx.fillStyle = '#a49eb2';
      ctx.fillRect(x0 + Math.round(w * 0.55), y, 1, 1);
    }
  }
  // Root collar
  ctx.fillStyle = '#6a6478';
  ctx.fillRect(cx - 13, height - 3, 26, 3);

  // Back fronds
  const back: Array<[number, number, number, string]> = [
    [-46, -24, 16, '#0b5a3c'], [44, -26, 16, '#0b5a3c'], [-18, -44, 12, '#0e6a46'], [20, -44, 12, '#0e6a46'],
  ];
  for (const [dx, dy, droop, c] of back) drawPalmFrond(ctx, cx, SHAFT_TOP + 2, dx, dy, droop, c, 7);

  // Crown shaft: glossy green, a highlight down the lit side
  ctx.fillStyle = '#123f2a';
  ctx.fillRect(cx - 8, SHAFT_TOP, 16, TRUNK_TOP - SHAFT_TOP + 2);
  ctx.fillStyle = '#2e8f5a';
  ctx.fillRect(cx - 7, SHAFT_TOP, 14, TRUNK_TOP - SHAFT_TOP + 1);
  ctx.fillStyle = '#5fd48f';
  ctx.fillRect(cx - 5, SHAFT_TOP + 2, 2, TRUNK_TOP - SHAFT_TOP - 4);
  ctx.fillStyle = '#1f6a44';
  ctx.fillRect(cx + 3, SHAFT_TOP, 4, TRUNK_TOP - SHAFT_TOP + 1);
  // Where the shaft meets the trunk
  ctx.fillStyle = '#7a8a5a';
  ctx.fillRect(cx - 7, TRUNK_TOP, 14, 2);

  // Front fronds, the lowest ones drooping past the shaft
  const fronds: Array<[number, number, number, string]> = [
    [-50, 8, 18, '#0d6e4a'], [-46, -18, 16, '#179e65'], [-22, -40, 14, '#24cf80'], [2, -46, 10, '#34e890'],
    [26, -38, 14, '#24cf80'], [48, -16, 16, '#179e65'], [50, 10, 18, '#0d6e4a'],
    [-32, 26, 16, '#127d52'], [34, 28, 16, '#127d52'], [-10, 34, 10, '#0d6e4a'], [12, 34, 10, '#0d6e4a'],
  ];
  for (const [dx, dy, droop, c] of fronds) drawPalmFrond(ctx, cx, SHAFT_TOP + 2, dx, dy, droop, c, 8);
  return canvas;
}

// ---------------------------------------------------------------------------
// Beach props
// ---------------------------------------------------------------------------

// Music pickups

/**
 * Chunky pixel sprite from a per-pixel colour function (null = empty), scaled up `px`
 * times over a soft neon glow. Each pixel block gets a bevel (a lighter top-left edge and a
 * darker bottom-right where the shape ends), a dark outline is added round the shape with a
 * drop shadow below it, and a few sparkles twinkle in the glow.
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
  // Soft glow behind, with a brighter core
  const cx = (gw * px) / 2;
  const cy = (gh * px) / 2;
  const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, (Math.max(gw, gh) * px) / 2);
  g.addColorStop(0, glow);
  g.addColorStop(0.5, glow.replace(/[\d.]+\)$/, '0.25)'));
  g.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, gw * px, gh * px);
  // Drop shadow one pixel down and right
  for (let y = 0; y < gh; y++) {
    for (let x = 0; x < gw; x++) {
      if (!filled(x, y) || filled(x + 1, y + 1)) continue;
      ctx.fillStyle = 'rgba(10, 2, 24, 0.55)';
      ctx.fillRect((x + 1) * px, (y + 1) * px, px, px);
    }
  }
  for (let y = 0; y < gh; y++) {
    for (let x = 0; x < gw; x++) {
      let c = grid[y * gw + x];
      if (!c && (filled(x - 1, y) || filled(x + 1, y) || filled(x, y - 1) || filled(x, y + 1))) c = '#1a0630';
      if (!c) continue;
      ctx.fillStyle = c;
      ctx.fillRect(x * px, y * px, px, px);
      if (!filled(x, y)) continue;
      // Bevel where the shape ends
      if (!filled(x, y - 1) || !filled(x - 1, y)) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
        ctx.fillRect(x * px, y * px, px, 1);
        ctx.fillRect(x * px, y * px, 1, px);
      }
      if (!filled(x, y + 1) || !filled(x + 1, y)) {
        ctx.fillStyle = 'rgba(30, 0, 40, 0.3)';
        ctx.fillRect(x * px, (y + 1) * px - 1, px, 1);
        ctx.fillRect((x + 1) * px - 1, y * px, 1, px);
      }
    }
  }
  // Sparkles in the glow: little four-point stars
  for (const [sx, sy, s] of [[1, 2, 1], [gw - 2, gh - 4, 1], [gw - 3, 1, 1]]) {
    if (filled(sx, sy)) continue;
    const x = sx * px + Math.floor(px / 2);
    const y = sy * px + Math.floor(px / 2);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x - s * 2, y, s * 4 + 1, 1);
    ctx.fillRect(x, y - s * 2, 1, s * 4 + 1);
    ctx.fillRect(x - 1, y - 1, 3, 3);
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

/** Vinyl record with a pink label, worth 5: grooves with a rotating sheen, a lead-in rim and a printed label */
function createVinylSprite(): HTMLCanvasElement {
  const r = 10;
  return createPixelPickup(21, 21, 3, 'rgba(255, 60, 160, 0.6)', (x, y) => {
    const dx = x + 0.5 - 10.5;
    const dy = y + 0.5 - 10.5;
    const d = Math.hypot(dx, dy);
    if (d > r) return null;
    if (d < 1.2) return null; // spindle hole
    if (d < 3.6) {
      if (d < 2.2) return '#ffe96b';
      // Label: pink with a lighter top half and a printed stripe
      if (Math.abs(dy) < 0.6) return '#fff0f8';
      return dy < 0 ? '#ff4fa3' : '#d81e6a';
    }
    if (d > r - 0.8) return '#3a3058'; // rim
    // Sheen: two bright wedges either side, fading towards their edges
    const ang = Math.atan2(dy, dx);
    for (const [a0, c0, c1] of [[-2.2, '#c8bcf0', '#8a7cc0'], [0.95, '#9a8cd0', '#5e5090']] as const) {
      const off = Math.abs(ang - a0);
      if (off < 0.14 && d > 4.5 && d < 9.2) return c0;
      if (off < 0.3 && d > 4.2 && d < 9.4) return c1;
    }
    // Grooves, with a smooth band between the tracks
    if (Math.abs(d - 6.8) < 0.4) return '#24203a';
    return Math.round(d) % 2 === 0 ? '#2e2448' : '#15101f';
  });
}

function buildPickupSprites(): Record<CollectibleKind, HTMLCanvasElement> {
  return { note: createNoteSprite(), doubleNote: createDoubleNoteSprite(), vinyl: createVinylSprite() };
}

/** A freestanding Googie marquee for the opening drive. */
function sunsetMarquee(): HTMLCanvasElement {
  const [canvas, ctx] = createCanvas(244, 244);
  fillPoly(ctx, [[114, 244], [140, 244], [143, 66], [130, 54]], '#492843');
  fillPoly(ctx, [[119, 238], [125, 238], [139, 66], [135, 66]], '#65d7cd');
  stripedSun(ctx, 144, 69, 60, '#702749');
  fillPoly(ctx, [[3, 98], [233, 62], [213, 144], [39, 156]], '#381731');
  fillPoly(ctx, [[9, 99], [228, 66], [209, 138], [42, 150]], '#fa7191');
  fillPoly(ctx, [[15, 102], [222, 71], [204, 132], [45, 143]], '#214851');
  ctx.save();
  ctx.translate(119, 109);
  ctx.rotate(-0.13);
  chromeText(ctx, 'OCEAN DRIVE', 0, 0, 24, '#fff5bd', '#53e5df');
  ctx.restore();
  ctx.fillStyle = '#562543';
  ctx.fillRect(96, 238, 62, 6);
  return canvas;
}

/**
 * Build all retro sprites on offscreen canvases (loading Nano Banana 3 HD sprite sheets).
 * `onProgress` hears how much of the sheets is ready, 0-1.
 */
export async function buildSpriteAtlas(onProgress?: (done: number) => void): Promise<SpriteAtlas> {
  let ready = 0;
  const step = async <T>(sheet: Promise<T>): Promise<T> => {
    const result = await sheet;
    ready++;
    onProgress?.(ready / 16);
    return result;
  };
  const [
    car,
    carHigh,
    carCrash,
    carCrashFlip,
    trafficCampers,
    trafficCampersHigh,
    trafficTruck,
    trafficTruckHigh,
    trafficSuperbike,
    trafficSuperbikeHigh,
    trafficPolice,
    trafficPoliceHigh,
    trafficSurfWagon,
    trafficSurfWagonHigh,
    miamiHd,
    worldHd,
  ] = await Promise.all([
    step(loadFerrariSpriteSet()),
    step(loadFerrariHighSpriteSet()),
    step(loadFerrariCrashRollSet()),
    step(loadFerrariCrashFlipSet()),
    step(loadCamperSpriteSets()),
    step(loadCamperHighSpriteSets()),
    step(loadColaTruckSpriteSet()),
    step(loadColaTruckHighSpriteSet()),
    step(loadSuperbikeSpriteSet()),
    step(loadSuperbikeHighSpriteSet()),
    step(loadPoliceSpriteSet()),
    step(loadPoliceHighSpriteSet()),
    step(loadSurfWagonSpriteSet()),
    step(loadSurfWagonHighSpriteSet()),
    step(loadMiamiHdSprites()),
    step(loadWorldHdSprites()),
  ]);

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
      beginGlow();
      const canvas = make();
      propGlow[kind]!.push(bakeGlow(canvas.width, canvas.height, endGlow()));
      propVariants[kind]!.push(canvas);
    }
  };
  if (miamiHd.hotels.length > 0) {
    propVariants.miamiHotel = miamiHd.hotels;
    propGlow.miamiHotel = miamiHd.hotelGlows;
  } else {
    addBuildings('miamiHotel', HOTEL_STYLES.map((st) => () => createMiamiHotelSprite(st)));
  }
  if (miamiHd.clubs.length > 0) {
    propVariants.miamiClub = miamiHd.clubs;
    propGlow.miamiClub = miamiHd.clubGlows;
  } else {
    addBuildings('miamiClub', CLUB_STYLES.map((st) => () => createMiamiClubSprite(st)));
  }
  if (miamiHd.towers.length > 0) {
    propVariants.miamiTower = miamiHd.towers;
    propGlow.miamiTower = miamiHd.towerGlows;
  } else {
    addBuildings('miamiTower', TOWER_STYLES.map((st) => () => createMiamiTowerSprite(st)));
  }
  if (miamiHd.jacarandas.length > 0) {
    propVariants.jacaranda = miamiHd.jacarandas.flatMap((j) =>
      [NO_TINT, [8, 1.04, 1.04], [-8, 1.04, 0.94]].map((t) => (t === NO_TINT ? j : tintSprite(j, t as Tint))),
    );
  }
  // Keep handcrafted Nano Banana 3 Miami billboards crisp in their native artwork (no wild hue rotation)
  propVariants.billboardTurbo = [miamiHd.singles.billboardTurbo];
  propVariants.billboardSynth = [miamiHd.singles.billboardSynth];
  propVariants.billboardBeach = [miamiHd.singles.billboardBeach];
  const neonMakers = (first: number): Array<() => HTMLCanvasElement> =>
    NEON_TOWER_STYLES.map((st, i) => () => {
      const [neon, accent] = NEON_TOWER_COLOURS[(i + first) % NEON_TOWER_COLOURS.length];
      return createNeonTowerSprite(neon, accent, st);
    });
  if (worldHd.variants.neonTowerPink) {
    propVariants.neonTowerPink = worldHd.variants.neonTowerPink;
    propGlow.neonTowerPink = worldHd.glows.neonTowerPink;
  } else {
    addBuildings('neonTowerPink', neonMakers(0));
  }
  if (worldHd.variants.neonTowerCyan) {
    propVariants.neonTowerCyan = worldHd.variants.neonTowerCyan;
    propGlow.neonTowerCyan = worldHd.glows.neonTowerCyan;
  } else {
    addBuildings('neonTowerCyan', neonMakers(1));
  }
  for (const [k, list] of Object.entries(worldHd.variants)) {
    const kind = k as RoadsideSpriteKind;
    if (list && !propVariants[kind]) propVariants[kind] = list;
  }
  for (const [k, list] of Object.entries(worldHd.glows)) {
    const kind = k as RoadsideSpriteKind;
    if (list && !propGlow[kind]) propGlow[kind] = list;
  }

  const props: Record<RoadsideSpriteKind, HTMLCanvasElement> = {
    ...coastalLandmarks(), ...inlandLandmarks(), sunsetMarquee: miamiHd.singles.sunsetMarquee ?? sunsetMarquee(),
    palmLeftUpright: miamiHd.singles.palmLeftUpright ?? createPalmSprite(false, uprightPalm),
    palmRightUpright: miamiHd.singles.palmRightUpright ?? createPalmSprite(true, uprightPalm),
    palmLeftArch: miamiHd.singles.palmLeftArch ?? createPalmSprite(false, archPalm),
    palmRightArch: miamiHd.singles.palmRightArch ?? createPalmSprite(true, archPalm),
    palmLeftOverhang: miamiHd.singles.palmLeftOverhang ?? createPalmSprite(false, overhangPalm),
    palmRightOverhang: miamiHd.singles.palmRightOverhang ?? createPalmSprite(true, overhangPalm),
    pine: createPineSprite(),
    cypress: createCypressSprite(),
    jacaranda: miamiHd.jacarandas[0] ?? createJacarandaSprite(),
    banyan: createBanyanSprite(),
    bush: miamiHd.singles.bush ?? createBushSprite(),
    miamiHotel: miamiHd.hotels[0] ?? createMiamiHotelSprite(),
    miamiClub: miamiHd.clubs[0] ?? createMiamiClubSprite(),
    miamiTower: miamiHd.towers[0] ?? createMiamiTowerSprite(),
    billboardTurbo: miamiHd.singles.billboardTurbo ?? createBillboardTurboSprite(),
    billboardSynth: miamiHd.singles.billboardSynth ?? createBillboardSynthSprite(),
    billboardBeach: miamiHd.singles.billboardBeach ?? createBillboardBeachSprite(),
    chevronLeft: miamiHd.singles.chevronLeft ?? createChevronSprite('left'),
    chevronRight: miamiHd.singles.chevronRight ?? createChevronSprite('right'),
    column: miamiHd.singles.column ?? createColumnSprite(),
    forkGantry: createForkGantrySprite('FOREST', ROUTE_SIGN_COLOURS.forest, 'BEACH', ROUTE_SIGN_COLOURS.beach),
    forkGantryForest: createForkGantrySprite('RUINS', ROUTE_SIGN_COLOURS.ruins, 'DEEP FOREST', ROUTE_SIGN_COLOURS.woods),
    forkGantryBeach: createForkGantrySprite('NEON CITY', ROUTE_SIGN_COLOURS.neon, 'COAST HWY', ROUTE_SIGN_COLOURS.coast),
    forkGantryShore: createForkGantrySprite('CYPRESS', ROUTE_SIGN_COLOURS.canyon, 'SURF COAST', ROUTE_SIGN_COLOURS.surf),
    forkGantryRuins: createForkGantrySprite('TEMPLE', ROUTE_SIGN_COLOURS.temple, 'DESERT', ROUTE_SIGN_COLOURS.desert),
    forkGantryWoods: createForkGantrySprite('ALPINE PASS', ROUTE_SIGN_COLOURS.mist, 'AUTUMN', ROUTE_SIGN_COLOURS.autumn),
    forkGantryNeon: createForkGantrySprite('DOWNTOWN', ROUTE_SIGN_COLOURS.downtown, 'CAUSEWAY', ROUTE_SIGN_COLOURS.causeway),
    startBanner: miamiHd.singles.startBanner ?? createLineBannerSprite('START', '#2cf6ff'),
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
    egyptPyramid: createEgyptPyramidSprite(),
    sphinx: createSphinxSprite(),
    templePylon: createTemplePylonSprite(),
    lotusColumn: createLotusColumnSprite(),
    anubisShrine: createAnubisShrineSprite(),
    pharaohColossus: createPharaohColossusSprite(),
    papyrus: createPapyrusSprite(),
    drystoneWall: createDrystoneWallSprite(),
    woodenFence: createWoodenFenceSprite(),
    crag: createCragSprite(),
    waterfall: createWaterfallSprite(),
    fell: createFellSprite(),
    kirkstoneInn: createKirkstoneInnSprite(),
    herdwick: createHerdwickSprite(),
    bracken: createBrackenSprite(),
    royalPalm: miamiHd.singles.royalPalm ?? createRoyalPalmSprite(),
    fanPalm: miamiHd.singles.fanPalm ?? createFanPalmSprite(),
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
    gateDeco: worldHd.props.gateDeco!,
    gateWave: worldHd.props.gateWave!,
    gateCampanile: worldHd.props.gateCampanile!,
    gateTrestle: worldHd.props.gateTrestle!,
    gateJackal: worldHd.props.gateJackal!,
    gateRock: worldHd.props.gateRock!,
    gateJukebox: worldHd.props.gateJukebox!,
    snowPine: worldHd.props.snowPine!,
    alpineChalet: worldHd.props.alpineChalet!,
    glacierSpire: worldHd.props.glacierSpire!,
    skiSign: worldHd.props.skiSign!,
    snowDrift: worldHd.props.snowDrift!,
    snowCrag: worldHd.props.snowCrag!,
    tikiTotem: worldHd.props.tikiTotem!,
    volcanicRock: worldHd.props.volcanicRock!,
    lavaCliff: worldHd.props.lavaCliff!,
    tropicalFern: worldHd.props.tropicalFern!,
    outriggerCanoe: worldHd.props.outriggerCanoe!,
    coralArch: worldHd.props.coralArch!,
    vegasMotel: worldHd.props.vegasMotel!,
    neonDiner: worldHd.props.neonDiner!,
    vegasSign: worldHd.props.vegasSign!,
    desertTower: worldHd.props.desertTower!,
    routeSign: worldHd.props.routeSign!,
    desertPalm: worldHd.props.desertPalm!,
    tuscanVilla: worldHd.props.tuscanVilla!,
    stoneViaduct: worldHd.props.stoneViaduct!,
    bellTower: worldHd.props.bellTower!,
    oliveTree: worldHd.props.oliveTree!,
    lemonGrove: worldHd.props.lemonGrove!,
    terracottaWall: worldHd.props.terracottaWall!,
    flyoverPillar: worldHd.props.flyoverPillar!,
    sodiumLamp: worldHd.props.sodiumLamp!,
    neonBillTower: worldHd.props.neonBillTower!,
    soundBarrier: worldHd.props.soundBarrier!,
    tollBooth: worldHd.props.tollBooth!,
    metroSign: worldHd.props.metroSign!,
    expresswayGantry: worldHd.props.expresswayGantry!,
    lakesCottage: worldHd.props.lakesCottage!,
    lakesBarn: worldHd.props.lakesBarn!,
    lakesTerrace: worldHd.props.lakesTerrace!,
    ...worldHd.props,
  };

  // Everything else gets recoloured copies (the first is the original).
  // Right-leaning palms mirror their already-tinted left variants so we halve startup tinting work.
  const rightPalmSet = new Set<RoadsideSpriteKind>(MIAMI_PALM_MIRROR_PAIRS.map(([, r]) => r));
  for (const kind of Object.keys(PROP_TINTS) as RoadsideSpriteKind[]) {
    if (propVariants[kind] || rightPalmSet.has(kind)) continue;
    propVariants[kind] = PROP_TINTS[kind]!.map((t) => (t === NO_TINT ? props[kind] : tintSprite(props[kind], t)));
    // Trees that can appear in Autumn Roads also get the autumn colours, after the green shades
    if (AUTUMN_TREE_KINDS.has(kind)) {
      propVariants[kind]!.push(...AUTUMN_LEAVES.map((t) => tintSprite(props[kind], t)));
    }
  }
  for (const [leftKind, rightKind] of MIAMI_PALM_MIRROR_PAIRS) {
    if (propVariants[leftKind] && !propVariants[rightKind]) {
      propVariants[rightKind] = propVariants[leftKind]!.map(mirrorSpriteCanvas);
    }
  }

  // Traffic reuses the same Ferrari sprite art (inner yaw angles), in other paints
  const trafficBase = sliceTrafficFerrariSpriteSet(car);
  const trafficBaseHigh = sliceTrafficFerrariSpriteSet(carHigh);
  const trafficCars = buildPaintedCarSpriteSets(trafficBase, TRAFFIC_PAINTS);
  const trafficCarsHigh = buildPaintedCarSpriteSets(trafficBaseHigh, TRAFFIC_PAINTS);
  const trafficCarGreen = buildGreenPorscheSpriteSet();

  // Pre-bake pixel-exact feathered contact shadows from each vehicle's actual wheel silhouette
  // (shared across paint variants and packed onto the GPU sprite atlas pages alongside the cars)
  attachTrafficShadows(trafficCars, 'car');
  attachTrafficShadows(trafficCarsHigh, 'car');
  attachTrafficShadows(trafficCampers, 'camper');
  attachTrafficShadows(trafficCampersHigh, 'camper');
  attachTrafficShadows(trafficTruck, 'truck');
  attachTrafficShadows(trafficTruckHigh, 'truck');
  attachTrafficShadows(trafficSuperbike, 'superbike');
  attachTrafficShadows(trafficSuperbikeHigh, 'superbike');
  attachTrafficShadows(trafficPolice, 'police');
  attachTrafficShadows(trafficPoliceHigh, 'police');
  attachTrafficShadows(trafficSurfWagon, 'surfWagon');
  attachTrafficShadows(trafficSurfWagonHigh, 'surfWagon');
  attachTrafficShadows(trafficCarGreen, 'car');

  const backdrops = buildAllBackdrops();

  return {
    roadLight: createRoadSprite(true),
    roadDark: createRoadSprite(false),
    mountains: backdrops.miami.mountains,
    moon: createMoonSprite(),
    hills: backdrops.miami.hills,
    backdrops,
    car,
    carHigh,
    carCrash,
    carCrashFlip,
    trafficCars,
    trafficCarsHigh,
    trafficCampers,
    trafficCampersHigh,
    trafficTruck,
    trafficTruckHigh,
    trafficSuperbike,
    trafficSuperbikeHigh,
    trafficPolice,
    trafficPoliceHigh,
    trafficSurfWagon,
    trafficSurfWagonHigh,
    trafficCarGreen,
    props,
    propVariants,
    propGlow,
    sides: worldHd.sides,
    sideGlow: worldHd.sideGlow,
    sea: worldHd.sea,
    pickups: worldHd.pickups ?? buildPickupSprites(),
  };
}
