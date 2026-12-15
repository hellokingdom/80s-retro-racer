/** Internal retro canvas resolution (crisp 960x540 16:9 arcade Super Scaler) */
export const SCREEN_WIDTH = 960;
export const SCREEN_HEIGHT = 540;

/** Fixed simulation step (60 Hz) */
export const FIXED_DT = 1 / 60;

/** Perspective camera setup */
export const FOV_DEGREES = 100;
export const CAMERA_HEIGHT = 1000;
export const CAMERA_DEPTH = 1 / Math.tan(((FOV_DEGREES / 2) * Math.PI) / 180);
export const PLAYER_Z = CAMERA_HEIGHT * CAMERA_DEPTH;

/** Road geometry constants */
export const ROAD_HALF_WIDTH = 2000;
export const SEGMENT_LENGTH = 200;
export const RUMBLE_LENGTH = 6; // segments per light/dark stripe band
export const DRAW_DISTANCE = 180; // visible segments ahead

/**
 * World-to-screen scale factor for roadside sprites, calibrated against
 * ROAD_HALF_WIDTH and 960x540 screen resolution.
 */
export const SPRITE_WORLD_SCALE = 3500;

/**
 * Total width multiplier covered by the road sprite relative to ROAD_HALF_WIDTH.
 * The road asphalt spans [-1, +1]; rumble strips & shoulders extend out to [-1.25, +1.25].
 */
export const ROAD_SPRITE_WIDTH_RATIO = 1.25;

/** Driving physics */
export const MAX_SPEED = SEGMENT_LENGTH * 124; // ~24,800 world units/sec (2x the original 62 segments/sec; HUD still maps it to 290)
export const BOOST_MAX_SPEED = MAX_SPEED * 1.16; // ~336 km/h during drift exit boost
export const ACCEL = MAX_SPEED / 5.0;
export const BOOST_ACCEL = MAX_SPEED / 1.8;
export const BRAKING = -MAX_SPEED * 1.1;
export const DECEL = -MAX_SPEED / 5.5;
export const OFF_ROAD_DECEL = -MAX_SPEED / 2.2;
export const OFF_ROAD_LIMIT = MAX_SPEED / 3.6;
/**
 * How hard bends push the car outward (road half-widths per second, per unit of curve, at
 * top speed). Steering alone (STEER_SPEED) holds bends up to a curve of about 3 flat out, so
 * most bends want real steering and the sharper ones a lift, a brake, or a drift.
 */
export const CENTRIFUGAL_FORCE = 1.0;
/** Sideways speed at full lock (road half-widths per second, at top speed) */
export const STEER_SPEED = 3.0;

/** Arcade drifting & mini-turbo tuning (Mario Kart style) */
export const DRIFT_MIN_SPEED_RATIO = 0.42;
export const DRIFT_STEER_MULT = 1.38;
/** Drifting cancels most of the outward push, so a drift holds a line grip can't */
export const DRIFT_CENTRIFUGAL_MULT = 0.3;
export const DRIFT_DRAG = -MAX_SPEED / 18; // Slight speed scrub while sliding
/** Charge per second (scaled 0.65x neutral to 1.3x steering into the drift) */
export const DRIFT_CHARGE_RATE = 0.6;
/**
 * Mini-turbo levels, like Mario Kart's blue / orange / pink sparks: hold the drift longer
 * (and steer into it to charge faster) for a longer boost on release.
 */
export const DRIFT_LEVELS: ReadonlyArray<{ charge: number; boost: number; colour: string; name: string }> = [
  { charge: 0.35, boost: 0.55, colour: '#2cf6ff', name: 'TURBO' },
  { charge: 0.7, boost: 1.0, colour: '#ff9a2e', name: 'SUPER' },
  { charge: 1.0, boost: 1.6, colour: '#ff2a85', name: 'ULTRA' },
];
/** Minimum charge for any mini-turbo */
export const DRIFT_BOOST_THRESHOLD = DRIFT_LEVELS[0].charge;

/** Highest mini-turbo level reached at this charge (0 = none yet) */
export function driftLevel(charge: number): number {
  let level = 0;
  for (let i = 0; i < DRIFT_LEVELS.length; i++) if (charge >= DRIFT_LEVELS[i].charge - 1e-6) level = i + 1;
  return level;
}

/**
 * Sky over a race: full day until this share of the way to the finish, then the sun sets
 * and it's fully night by NIGHT_BY (share of the way to the finish line).
 */
export const DAY_UNTIL = 0.25;
export const NIGHT_BY = 0.95;

/**
 * Player car sprite scale. 0.9 width = 10% smaller overall; height is 0.9 x 1.15,
 * i.e. 15% taller than its own width ratio (was 30%), for a flatter look.
 */
export const CAR_WIDTH_SCALE = 0.9;
export const CAR_HEIGHT_SCALE = 0.9 * 1.15;

/**
 * Fork: at full split the two roads' centre lines sit this many road-half-widths either
 * side of the trunk centre line (roads are 1 half-width each, so the gap between them is
 * 2 * (FORK_SEPARATION - 1)).
 */
export const FORK_SEPARATION = 1.7;

/** Default distance of the shoreline from the road centre, in road half-widths */
export const SEA_EDGE = 3.4;

/** Grid countdown before GO, in seconds */
export const COUNTDOWN_SECONDS = 3;
/** Results card stays up this long before the demo restarts on its own */
export const FINISH_HOLD_SECONDS = 6;

/** How fast the music-beat pulse fades (per second; ~7 = gone in about a third of a second) */
export const BEAT_PULSE_DECAY = 7;
/** The bigger once-a-bar hit fades more slowly */
export const BAR_PULSE_DECAY = 3;

/**
 * Super-mode tyre streaks radiate from a vanishing point this many pixels above the rear
 * tyres. Lower = flatter, longer streaks; higher = steeper, shorter ones.
 */
export const STREAK_VP_ABOVE = 70;

/**
 * Tree sprites have two sets of looks: green shades (variants 0..TREE_SHADES-1) for most
 * biomes, then autumn colours (the next TREE_AUTUMN variants) for the Autumn Roads biome.
 */
export const TREE_SHADES = 5;
export const TREE_AUTUMN = 5;
/** Tree kinds that have the autumn set as well as green shades */
export const AUTUMN_TREE_KINDS: ReadonlySet<string> = new Set([
  'palmLeftUpright', 'palmRightUpright', 'palmLeftArch', 'palmRightArch', 'palmLeftOverhang',
  'palmRightOverhang', 'royalPalm', 'fanPalm', 'pine', 'cypress', 'banyan', 'umbrellaPine',
  'birch', 'bush',
]);
