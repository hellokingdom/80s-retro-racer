import type { BackdropId } from '../assets/backdrops';

type RGB = [number, number, number];

export interface Atmosphere {
  phaseName: 'SUNSET' | 'NIGHT' | 'SUNRISE' | 'DAY';
  skyTop: string;
  skyMid: string;
  skyLow: string;
  skyHorizon: string;
  /** Luminous horizon glow colour blended over the lower sky band */
  horizonGlow: string;
  sunTop: string;
  sunMid: string;
  sunBottom: string;
  /** -1 fully below horizon, 0 sitting on horizon, 1 high in the sky */
  sunAltitude: number;
  starAlpha: number;
  /** Visibility of stylized arcade clouds (bright in day/sunset, subtle at night) */
  cloudAlpha: number;
  /** Colour overlay applied over the whole scene (below the HUD) */
  tint: string;
  /** The same overlay as numbers: r, g, b (0-255) and alpha (0-1) */
  tintRgba: [number, number, number, number];
}

interface SkyStop {
  skyTop: RGB;
  skyMid: RGB;
  skyLow: RGB;
  skyHorizon: RGB;
  horizonGlow: RGB;
  sunTop: RGB;
  sunMid: RGB;
  sunBottom: RGB;
}

interface BiomeSkyPalette {
  day: SkyStop;
  sunset: SkyStop;
  night: SkyStop;
}

const hex = (h: string): RGB => [
  parseInt(h.slice(1, 3), 16),
  parseInt(h.slice(3, 5), 16),
  parseInt(h.slice(5, 7), 16),
];

const stop = (
  skyTop: string,
  skyMid: string,
  skyLow: string,
  skyHorizon: string,
  horizonGlow: string,
  sunTop: string,
  sunMid: string,
  sunBottom: string,
): SkyStop => ({
  skyTop: hex(skyTop),
  skyMid: hex(skyMid),
  skyLow: hex(skyLow),
  skyHorizon: hex(skyHorizon),
  horizonGlow: hex(horizonGlow),
  sunTop: hex(sunTop),
  sunMid: hex(sunMid),
  sunBottom: hex(sunBottom),
});

/**
 * Rich, colourful 80s/90s arcade skies per biome (OutRun / Hang-On / Chase HQ / Cruis'n):
 * high-saturation cobalt/turquoise zeniths sweeping into warm peach, coral, gold, sakura,
 * or magenta horizons so every course feels iconic at day, sunset, and night.
 */
const BIOME_SKIES: Record<BackdropId, BiomeSkyPalette> = {
  miami: {
    day: stop('#0a4ee0', '#20a8ff', '#72ebff', '#ffe2c7', '#ffb5d8', '#ffffff', '#fff7b0', '#ffca6b'),
    sunset: stop('#160845', '#6b1482', '#e82c88', '#ff9947', '#ff5ea8', '#fff88a', '#ff7b3b', '#ff2a85'),
    night: stop('#040214', '#0f0738', '#2a1060', '#5e1a78', '#ff2a85', '#fff275', '#ff7b3b', '#ff2a85'),
  },
  beach: {
    day: stop('#0048e8', '#14bfff', '#6ef7ff', '#fff0c4', '#ffd88a', '#ffffff', '#fff8ba', '#ffd45e'),
    sunset: stop('#1b0c54', '#7a1c8c', '#ff3b88', '#ffb347', '#ff6e9c', '#fff994', '#ff8c3b', '#ff2e7a'),
    night: stop('#03061c', '#091542', '#172969', '#2f3d8a', '#2cf6ff', '#fff275', '#ff7b3b', '#ff2a85'),
  },
  coast: {
    day: stop('#0e49cf', '#2d9cf5', '#87e3ff', '#ffe2ad', '#ffc987', '#ffffff', '#fff4b0', '#ffca66'),
    sunset: stop('#17104a', '#6e2173', '#de4368', '#ffab52', '#ff7b52', '#fff79e', '#ff8b3d', '#ff3868'),
    night: stop('#030517', '#0b143d', '#192a66', '#334282', '#64b8ff', '#fff275', '#ff7b3b', '#ff2a85'),
  },
  neon: {
    // Even by day, Neon City runs in vivid electric twilight-arcade colours!
    day: stop('#161670', '#4f24b5', '#c738a8', '#ff8a6b', '#ff47b8', '#fff8a8', '#ff8259', '#ff2a85'),
    sunset: stop('#0c0433', '#4c0d7d', '#db1d8c', '#ff6e54', '#2cf6ff', '#fff782', '#ff6642', '#ff1c84'),
    night: stop('#02010d', '#0b052b', '#210c54', '#4a1275', '#ff2a85', '#fff275', '#ff7b3b', '#ff2a85'),
  },
  expressway: {
    // Sleek Tokyo/Miami Midnight Expressway: deep indigo zenith with electric cyan & sodium-amber city glow
    day: stop('#101566', '#3d1fa8', '#a82c9e', '#ff8a5c', '#2cf6ff', '#fff8a8', '#ff8259', '#ff2a85'),
    sunset: stop('#08042b', '#360d70', '#b81d82', '#ff6b4a', '#2cf6ff', '#fff782', '#ff6642', '#ff1c84'),
    night: stop('#01010a', '#060624', '#160d4a', '#3b1566', '#2cf6ff', '#fff275', '#ff7b3b', '#ff2a85'),
  },
  causeway: {
    // Panoramic Biscayne Bay twilight: luminous cyan-magenta bay reflections
    day: stop('#0a3ec4', '#2b88f0', '#9670ff', '#ff9ec8', '#2cf6ff', '#ffffff', '#fff6a6', '#ff82b8'),
    sunset: stop('#120842', '#52148a', '#d9288f', '#ff8566', '#2cf6ff', '#fff88f', '#ff7847', '#ff2488'),
    night: stop('#020414', '#08123b', '#172666', '#32357a', '#2cf6ff', '#fff275', '#ff7b3b', '#ff2a85'),
  },
  blossom: {
    day: stop('#1654e0', '#4eb2ff', '#ffbce6', '#fff0c9', '#ff9cd6', '#ffffff', '#fff7ba', '#ffbf85'),
    sunset: stop('#210e54', '#85248a', '#f24c94', '#ffb86e', '#ff7ab8', '#fff8a6', '#ff8e52', '#ff3d85'),
    night: stop('#050317', '#140b3b', '#2e165c', '#542473', '#ff7ac8', '#fff275', '#ff7b3b', '#ff2a85'),
  },
  woods: {
    day: stop('#0f4a9e', '#249ec4', '#84e8dc', '#e8f7d0', '#96f2e2', '#ffffff', '#fff8c4', '#ffd87a'),
    sunset: stop('#141442', '#52296e', '#c44b75', '#ffa65c', '#ff8278', '#fff5a6', '#ff8c47', '#e83c6b'),
    night: stop('#020714', '#081a30', '#12334a', '#214f5e', '#48e0c4', '#fff275', '#ff7b3b', '#ff2a85'),
  },
  lakes: {
    day: stop('#1445ad', '#4292e8', '#a8b8f5', '#ffe8b8', '#ffd294', '#ffffff', '#fff5ba', '#ffc96e'),
    sunset: stop('#1a1247', '#662875', '#cf4a78', '#ffaa59', '#ff8266', '#fff6a6', '#ff8847', '#e6396e'),
    night: stop('#030617', '#0c1336', '#1c2654', '#343f70', '#8fa8ff', '#fff275', '#ff7b3b', '#ff2a85'),
  },
  alpine: {
    // Crisp glacier cobalt -> sunlit alpenglow rose-pink -> icy aurora night!
    day: stop('#0b42c4', '#3ba8f5', '#b8ecff', '#fff2f7', '#cceeff', '#ffffff', '#fffbe0', '#ffd4a3'),
    sunset: stop('#181054', '#69248f', '#eb4b9a', '#ffbe99', '#ff8cc8', '#fff9c4', '#ff9975', '#ff3d85'),
    night: stop('#02061c', '#091a47', '#133b6e', '#256b85', '#6effd8', '#fff275', '#ff7b3b', '#ff2a85'),
  },
  cliffs: {
    // High summer: deep blue, clearing to pale blue over the valley
    day: stop('#0a3fc2', '#2f9df2', '#9fe2ff', '#dff3ff', '#eaf7ff', '#ffffff', '#fffbe0', '#ffd98a'),
    sunset: stop('#1a1256', '#6a2c92', '#ee5f86', '#ffc27d', '#ff9f8a', '#fff9c4', '#ffa35c', '#ff4b7a'),
    night: stop('#02061c', '#0a1a48', '#1a3a70', '#3a5f8c', '#8fc8ff', '#fff275', '#ff7b3b', '#ff2a85'),
  },
  canyon: {
    day: stop('#0f52cc', '#38aaf2', '#ffd187', '#ffaa66', '#ffbf6e', '#ffffff', '#fff5a8', '#ffad4d'),
    sunset: stop('#1c0d4a', '#7d206b', '#e64545', '#ffb347', '#ff7a3d', '#fff794', '#ff7b33', '#ff2e55'),
    night: stop('#050314', '#140c33', '#2d184f', '#522563', '#ff9a4d', '#fff275', '#ff7b3b', '#ff2a85'),
  },
  amalfi: {
    // Sun-drenched Mediterranean Riviera: azure zenith melting into warm Tuscan peach & honey gold
    day: stop('#0a4ee0', '#29b3ff', '#9cf0ff', '#ffe8b8', '#ffd287', '#ffffff', '#fff8ba', '#ffc863'),
    sunset: stop('#1a1052', '#70247d', '#e85175', '#ffba66', '#ff8c59', '#fff89e', '#ff9447', '#ff3b6b'),
    night: stop('#04061a', '#0f1642', '#232c6b', '#453e85', '#ffad73', '#fff275', '#ff7b3b', '#ff2a85'),
  },
  autumn: {
    day: stop('#1442bd', '#448ce8', '#ffa67a', '#ffe07d', '#ff9954', '#ffffff', '#fff59e', '#ffaa47'),
    sunset: stop('#240a45', '#871d61', '#eb4738', '#ffc447', '#ff7838', '#fff88f', '#ff7a2e', '#ff2947'),
    night: stop('#060314', '#170a2e', '#361545', '#5e2352', '#ff8547', '#fff275', '#ff7b3b', '#ff2a85'),
  },
  ruins: {
    day: stop('#0b4bc4', '#2ea4eb', '#9ce8e8', '#ffe3a3', '#ffd485', '#ffffff', '#fff6b0', '#ffc45e'),
    sunset: stop('#1b0e4a', '#752470', '#db4660', '#ffb554', '#ff8552', '#fff799', '#ff873d', '#eb345e'),
    night: stop('#030617', '#0e1438', '#222859', '#403c73', '#b8a8ff', '#fff275', '#ff7b3b', '#ff2a85'),
  },
  egypt: {
    day: stop('#0a4cb8', '#24b0de', '#ffcb6e', '#ff964d', '#ffba52', '#ffffff', '#fff79e', '#ffa63b'),
    sunset: stop('#1f0742', '#82146e', '#f03262', '#ffaa3b', '#ff5947', '#fff98a', '#ff7529', '#ff1f5e'),
    night: stop('#040317', '#100c3b', '#28195e', '#4f2970', '#ffbe59', '#fff275', '#ff7b3b', '#ff2a85'),
  },
  desert: {
    day: stop('#0b3dc4', '#2ea4f5', '#ffa673', '#ff7e47', '#ff9c59', '#ffffff', '#fff59c', '#ff9b3d'),
    sunset: stop('#1a0645', '#7d1273', '#ed2e52', '#ffa638', '#ff4d3b', '#fff987', '#ff6e24', '#ff1c57'),
    night: stop('#040214', '#120833', '#2c1152', '#521e63', '#ff6e54', '#fff275', '#ff7b3b', '#ff2a85'),
  },
  mojave: {
    // Retro 80s Vegas/Mojave desert twilight: electric violet-magenta sky glowing over red-rock silhouettes
    day: stop('#1236ba', '#4285f5', '#ff96a8', '#ffb36b', '#ff68c4', '#ffffff', '#fff6a6', '#ff8c47'),
    sunset: stop('#180542', '#751285', '#f2247d', '#ff9b42', '#ff47b8', '#fff88a', '#ff7333', '#ff1c78'),
    night: stop('#030112', '#100638', '#2c0f66', '#61197d', '#ff38a8', '#fff275', '#ff7b3b', '#ff2a85'),
  },
  volcanic: {
    // Electric Pacific turquoise zenith plunging into blazing volcanic coral-gold & caldera glow!
    day: stop('#0048d4', '#18b8e8', '#78f2e8', '#ffbe82', '#ff7d59', '#ffffff', '#fff7a8', '#ff9c47'),
    sunset: stop('#1c0640', '#7a126e', '#f22c5e', '#ff9c3b', '#ff5238', '#fff88a', '#ff7324', '#ff1c52'),
    night: stop('#050214', '#140836', '#330f4f', '#661c45', '#ff5e38', '#fff275', '#ff7b3b', '#ff2a85'),
  },
};

const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
const mixRgbVec = (a: RGB, b: RGB, t: number): RGB => [
  mix(a[0], b[0], t),
  mix(a[1], b[1], t),
  mix(a[2], b[2], t),
];
const toRgbStr = (c: RGB): string =>
  `rgb(${Math.round(c[0])}, ${Math.round(c[1])}, ${Math.round(c[2])})`;

function sampleSkyStop(id: BackdropId, q: number): SkyStop {
  const pal = BIOME_SKIES[id] ?? BIOME_SKIES.miami;
  // q in [0, 0.5]: day -> sunset; q in [0.5, 1]: sunset -> night
  const isFirstHalf = q <= 0.5;
  const f = isFirstHalf ? q * 2 : (q - 0.5) * 2;
  const t = f * f * (3 - 2 * f);
  const a = isFirstHalf ? pal.day : pal.sunset;
  const b = isFirstHalf ? pal.sunset : pal.night;
  return {
    skyTop: mixRgbVec(a.skyTop, b.skyTop, t),
    skyMid: mixRgbVec(a.skyMid, b.skyMid, t),
    skyLow: mixRgbVec(a.skyLow, b.skyLow, t),
    skyHorizon: mixRgbVec(a.skyHorizon, b.skyHorizon, t),
    horizonGlow: mixRgbVec(a.horizonGlow, b.horizonGlow, t),
    sunTop: mixRgbVec(a.sunTop, b.sunTop, t),
    sunMid: mixRgbVec(a.sunMid, b.sunMid, t),
    sunBottom: mixRgbVec(a.sunBottom, b.sunBottom, t),
  };
}

function blendSkyStops(a: SkyStop, b: SkyStop, t: number): SkyStop {
  return {
    skyTop: mixRgbVec(a.skyTop, b.skyTop, t),
    skyMid: mixRgbVec(a.skyMid, b.skyMid, t),
    skyLow: mixRgbVec(a.skyLow, b.skyLow, t),
    skyHorizon: mixRgbVec(a.skyHorizon, b.skyHorizon, t),
    horizonGlow: mixRgbVec(a.horizonGlow, b.horizonGlow, t),
    sunTop: mixRgbVec(a.sunTop, b.sunTop, t),
    sunMid: mixRgbVec(a.sunMid, b.sunMid, t),
    sunBottom: mixRgbVec(a.sunBottom, b.sunBottom, t),
  };
}

/**
 * Sky for how far through the race you are (0 at the start line, 1 at the finish),
 * styled with the active biome's vibrant 80s/90s arcade palette (crossfading smoothly
 * between `fromId` and `toId` when entering a new course).
 */
export function getRaceAtmosphere(
  progress: number,
  fromId: BackdropId = 'miami',
  toId: BackdropId = fromId,
  biomeMix = 1,
): Atmosphere {
  // Direct 0..1 biome mood lighting (0 = bright day, 0.5 = golden sunset, 1 = electric night)
  const q = Math.min(1, Math.max(0, progress));
  const sA = sampleSkyStop(fromId, q);
  const sky = fromId === toId || biomeMix >= 0.999 ? sA : blendSkyStops(sA, sampleSkyStop(toId, q), biomeMix);

  // Day (q=0) -> Sunset (q=0.5) -> Night (q=1)
  const isFirstHalf = q <= 0.5;
  const f = isFirstHalf ? q * 2 : (q - 0.5) * 2;
  const t = f * f * (3 - 2 * f);

  const sunAltitude = isFirstHalf ? mix(1, 0, t) : mix(0, -1, t);
  const starAlpha = isFirstHalf ? mix(0, 0.2, t) : mix(0.2, 1, t);
  const cloudAlpha = isFirstHalf ? mix(0.95, 0.85, t) : mix(0.85, 0.24, t);

  const dayTint: [number, number, number, number] = [0, 0, 0, 0];
  const sunsetTint: [number, number, number, number] = [255, 84, 52, 0.08];
  const nightTint: [number, number, number, number] = [10, 10, 48, 0.68];
  const tintA = isFirstHalf ? dayTint : sunsetTint;
  const tintB = isFirstHalf ? sunsetTint : nightTint;
  const tint = tintA.map((v, i) => mix(v, tintB[i], t));

  const phaseName: Atmosphere['phaseName'] =
    q < 0.25 ? 'DAY' : q < 0.75 ? 'SUNSET' : 'NIGHT';

  return {
    phaseName,
    skyTop: toRgbStr(sky.skyTop),
    skyMid: toRgbStr(sky.skyMid),
    skyLow: toRgbStr(sky.skyLow),
    skyHorizon: toRgbStr(sky.skyHorizon),
    horizonGlow: toRgbStr(sky.horizonGlow),
    sunTop: toRgbStr(sky.sunTop),
    sunMid: toRgbStr(sky.sunMid),
    sunBottom: toRgbStr(sky.sunBottom),
    sunAltitude,
    starAlpha,
    cloudAlpha,
    tint: `rgba(${Math.round(tint[0])}, ${Math.round(tint[1])}, ${Math.round(tint[2])}, ${tint[3].toFixed(3)})`,
    tintRgba: [Math.round(tint[0]), Math.round(tint[1]), Math.round(tint[2]), tint[3]],
  };
}
