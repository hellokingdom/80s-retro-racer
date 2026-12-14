import { DAY_UNTIL, NIGHT_BY } from './constants';

type RGB = [number, number, number];

export interface Atmosphere {
  phaseName: 'SUNSET' | 'NIGHT' | 'SUNRISE' | 'DAY';
  skyTop: string;
  skyMid: string;
  skyLow: string;
  skyHorizon: string;
  sunTop: string;
  sunMid: string;
  sunBottom: string;
  /** -1 fully below horizon, 0 sitting on horizon, 1 high in the sky */
  sunAltitude: number;
  starAlpha: number;
  /** Colour overlay applied over the whole scene (below the HUD) */
  tint: string;
  /** The same overlay as numbers: r, g, b (0-255) and alpha (0-1) */
  tintRgba: [number, number, number, number];
}

interface Keyframe {
  skyTop: RGB;
  skyMid: RGB;
  skyLow: RGB;
  skyHorizon: RGB;
  sunTop: RGB;
  sunMid: RGB;
  sunBottom: RGB;
  sunAltitude: number;
  starAlpha: number;
  tint: [number, number, number, number];
}

const hex = (h: string): RGB => [
  parseInt(h.slice(1, 3), 16),
  parseInt(h.slice(3, 5), 16),
  parseInt(h.slice(5, 7), 16),
];

/** Evenly spaced keyframes; the cycle starts at sunset (the original look). */
const KEYFRAMES: Keyframe[] = [
  {
    // sunset
    skyTop: hex('#0d0424'),
    skyMid: hex('#3b0e57'),
    skyLow: hex('#b8256a'),
    skyHorizon: hex('#ff884d'),
    sunTop: hex('#fff275'),
    sunMid: hex('#ff7b3b'),
    sunBottom: hex('#ff2a85'),
    sunAltitude: 0,
    starAlpha: 0.15,
    tint: [255, 90, 40, 0.07],
  },
  {
    // night
    skyTop: hex('#02010a'),
    skyMid: hex('#080520'),
    skyLow: hex('#150a3a'),
    skyHorizon: hex('#2a1050'),
    sunTop: hex('#fff275'),
    sunMid: hex('#ff7b3b'),
    sunBottom: hex('#ff2a85'),
    sunAltitude: -1,
    starAlpha: 1,
    tint: [8, 10, 50, 0.75],
  },
  {
    // sunrise
    skyTop: hex('#1a1245'),
    skyMid: hex('#7a3a8a'),
    skyLow: hex('#ff7a8a'),
    skyHorizon: hex('#ffc27a'),
    sunTop: hex('#fff7b0'),
    sunMid: hex('#ffb04a'),
    sunBottom: hex('#ff6a7a'),
    sunAltitude: 0,
    starAlpha: 0.15,
    tint: [255, 140, 150, 0.08],
  },
  {
    // day
    skyTop: hex('#2a7de1'),
    skyMid: hex('#5fb4f0'),
    skyLow: hex('#9bdcf5'),
    skyHorizon: hex('#d8f4ff'),
    sunTop: hex('#ffffff'),
    sunMid: hex('#fff6b0'),
    sunBottom: hex('#ffe070'),
    sunAltitude: 1,
    starAlpha: 0,
    tint: [0, 0, 0, 0],
  },
];

const PHASE_NAMES: Atmosphere['phaseName'][] = ['SUNSET', 'NIGHT', 'SUNRISE', 'DAY'];

const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
const mixRgb = (a: RGB, b: RGB, t: number): string =>
  `rgb(${Math.round(mix(a[0], b[0], t))}, ${Math.round(mix(a[1], b[1], t))}, ${Math.round(mix(a[2], b[2], t))})`;

/**
 * Sky for how far through the race you are (0 at the start line, 1 at the finish):
 * day, then sunset, then night by the finish.
 */
export function getRaceAtmosphere(progress: number): Atmosphere {
  const q = Math.min(1, Math.max(0, (progress - DAY_UNTIL) / (NIGHT_BY - DAY_UNTIL)));
  // Keyframe cycle: 0.75 is day, 1.0 sunset, 1.25 night
  return atmosphereAt(0.75 + 0.5 * q);
}

function atmosphereAt(cyclePos: number): Atmosphere {
  const cycle = ((cyclePos % 1) + 1) % 1;
  const scaled = cycle * KEYFRAMES.length;
  const index = Math.floor(scaled) % KEYFRAMES.length;
  const a = KEYFRAMES[index];
  const b = KEYFRAMES[(index + 1) % KEYFRAMES.length];
  const f = scaled - Math.floor(scaled);
  const t = f * f * (3 - 2 * f); // smoothstep

  const tint = a.tint.map((v, i) => mix(v, b.tint[i], t));

  return {
    // Phase label switches halfway through each transition
    phaseName: PHASE_NAMES[Math.round(scaled) % PHASE_NAMES.length],
    skyTop: mixRgb(a.skyTop, b.skyTop, t),
    skyMid: mixRgb(a.skyMid, b.skyMid, t),
    skyLow: mixRgb(a.skyLow, b.skyLow, t),
    skyHorizon: mixRgb(a.skyHorizon, b.skyHorizon, t),
    sunTop: mixRgb(a.sunTop, b.sunTop, t),
    sunMid: mixRgb(a.sunMid, b.sunMid, t),
    sunBottom: mixRgb(a.sunBottom, b.sunBottom, t),
    sunAltitude: mix(a.sunAltitude, b.sunAltitude, t),
    starAlpha: mix(a.starAlpha, b.starAlpha, t),
    tint: `rgba(${Math.round(tint[0])}, ${Math.round(tint[1])}, ${Math.round(tint[2])}, ${tint[3].toFixed(3)})`,
    tintRgba: [Math.round(tint[0]), Math.round(tint[1]), Math.round(tint[2]), tint[3]],
  };
}
