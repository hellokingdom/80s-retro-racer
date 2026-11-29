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
export const CENTRIFUGAL_FORCE = 0.34;
export const STEER_SPEED = 2.25;

/** Arcade drifting & mini-turbo tuning */
export const DRIFT_MIN_SPEED_RATIO = 0.42;
export const DRIFT_STEER_MULT = 1.38;
export const DRIFT_CENTRIFUGAL_MULT = 0.62; // Drifting bites into curves better than raw grip
export const DRIFT_DRAG = -MAX_SPEED / 18; // Slight speed scrub while sliding
export const DRIFT_CHARGE_RATE = 0.85; // Seconds to full charge ≈ 1.15s
export const DRIFT_BOOST_THRESHOLD = 0.55; // Minimum charge required for exit mini-turbo
export const DRIFT_BOOST_DURATION = 1.05; // Seconds of boost burst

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
