/** Base 16:9 design resolution (960x540); SCREEN_WIDTH expands dynamically on ultrawide displays (Hor+) */
export const BASE_SCREEN_WIDTH = 960;
export const MAX_SCREEN_WIDTH = 1400;
export let SCREEN_WIDTH = BASE_SCREEN_WIDTH;
export const SCREEN_HEIGHT = 540;

/** Safe-area insets in logical canvas pixels (clears Pixel camera hole-punch & rounded corners) */
export let HUD_SAFE_LEFT = 0;
export let HUD_SAFE_RIGHT = 0;
export let HUD_SAFE_TOP = 0;
export let HUD_SAFE_BOTTOM = 0;

/** Updates the live Hor+ logical viewport width and safe-area insets on resize / orientation change. */
export function setViewportMetrics(
  width: number,
  safeLeft = 0,
  safeRight = 0,
  safeTop = 0,
  safeBottom = 0,
): void {
  const clamped = Math.max(BASE_SCREEN_WIDTH, Math.min(MAX_SCREEN_WIDTH, Math.round(width / 2) * 2));
  SCREEN_WIDTH = clamped;
  HUD_SAFE_LEFT = Math.max(0, Math.round(safeLeft));
  HUD_SAFE_RIGHT = Math.max(0, Math.round(safeRight));
  HUD_SAFE_TOP = Math.max(0, Math.round(safeTop));
  HUD_SAFE_BOTTOM = Math.max(0, Math.round(safeBottom));
}

/** Fixed simulation step (60 Hz) */
export const FIXED_DT = 1 / 60;

/** Camera perspective presets: 'low' (classic OutRun), 'med' (halfway), 'high' (original sweeping cam) */
export type CameraPerspective = 'low' | 'med' | 'high';
export let CAMERA_PERSPECTIVE: CameraPerspective = 'low';
export let FOV_DEGREES = 58;
export let BASE_HORIZON_SHIFT = 72; // shifts flat-road horizon to y = 342 (~63% down)
export let CAMERA_HEIGHT = 1000 * ((SCREEN_HEIGHT / 2 - BASE_HORIZON_SHIFT) / (SCREEN_HEIGHT / 2));
export let CAMERA_DEPTH = 1 / Math.tan(((FOV_DEGREES / 2) * Math.PI) / 180);
// Exact world Z where the flat road meets the bottom of the screen (keeps scale = 1/1000 at car)
export let PLAYER_Z = 1000 * CAMERA_DEPTH;
export let SHADOW_CAM_DIST_M = 9.5;

/** Switches the live 3D road camera perspective between low (OutRun), med (halfway), and high (original). */
export function setCameraPerspective(mode: CameraPerspective): void {
  CAMERA_PERSPECTIVE = mode;
  if (mode === 'low') {
    FOV_DEGREES = 58;
    BASE_HORIZON_SHIFT = 72;
    SHADOW_CAM_DIST_M = 9.5;
  } else if (mode === 'med') {
    FOV_DEGREES = 79;
    BASE_HORIZON_SHIFT = 36;
    SHADOW_CAM_DIST_M = 7.45;
  } else {
    FOV_DEGREES = 100;
    BASE_HORIZON_SHIFT = 0;
    SHADOW_CAM_DIST_M = 5.4;
  }
  CAMERA_HEIGHT = 1000 * ((SCREEN_HEIGHT / 2 - BASE_HORIZON_SHIFT) / (SCREEN_HEIGHT / 2));
  CAMERA_DEPTH = 1 / Math.tan(((FOV_DEGREES / 2) * Math.PI) / 180);
  PLAYER_Z = 1000 * CAMERA_DEPTH;
}

/** Road geometry constants (wide classic OutRun-style 3-lane arcade boulevard) */
export const ROAD_HALF_WIDTH = 2480;
export const SEGMENT_LENGTH = 200;
export const RUMBLE_LENGTH = 4; // crisp fast-whipping OutRun light/dark stripe bands
export const DRAW_DISTANCE = 220; // visible segments ahead

/**
 * World-to-screen scale factor for roadside sprites, calibrated against
 * ROAD_HALF_WIDTH and 960x540 screen resolution.
 */
export const SPRITE_WORLD_SCALE = 3750;

/**
 * Total width multiplier covered by the road sprite relative to ROAD_HALF_WIDTH.
 * The road asphalt spans [-1, +1]; rumble strips & shoulders extend out to [-1.25, +1.25].
 */
export const ROAD_SPRITE_WIDTH_RATIO = 1.25;

/** Driving physics */
export const MAX_SPEED = SEGMENT_LENGTH * 158; // ~31,600 world units/sec (blistering arcade pace; HUD maps to 320 km/h)
/** Boost top speed (x MAX_SPEED) by how close to a beat the drift was let go */
export const BOOST_TOP = { off: 1.12, good: 1.2, perfect: 1.28 } as const;
export const BOOST_MAX_SPEED = MAX_SPEED * BOOST_TOP.perfect; // ~410 km/h on a PERFECT boost
export const ACCEL = MAX_SPEED / 3.6;
export const BOOST_ACCEL = MAX_SPEED / 1.35;
export const BRAKING = -MAX_SPEED * 1.2;
export const DECEL = -MAX_SPEED / 5.5;
export const OFF_ROAD_DECEL = -MAX_SPEED / 2.2;
export const OFF_ROAD_LIMIT = MAX_SPEED / 3.6;
/**
 * How hard bends push the car outward (road half-widths per second, per unit of curve, at
 * top speed). Steering alone (STEER_SPEED) holds bends up to a curve of about 3 flat out, so
 * most bends want real steering and the sharper ones a lift, a brake, or a drift.
 */
export const CENTRIFUGAL_FORCE = 0.96;
/** Sideways speed at full lock (road half-widths per second, at top speed) */
export const STEER_SPEED = 3.85;

/**
 * Arcade drifting, after OutRun 2 (tap the brake and steer to throw the car sideways, then
 * steer to hold the angle) with Mario Kart's mini-turbo on the way out.
 *
 * Start a drift at speed by steering with the drift button held, or by quickly tapping the
 * brake and steering within DRIFT_KICK_WINDOW. A button drift lasts while the button is held; a
 * brake drift lasts until the tyres catch under counter-steer or a second brake tap breaks it out.
 *
 * Counter-steering never flips a drift by itself, so you can dodge with it. To chain S-bends,
 * tap the brake and steer the other way (keeps the charge), or let go and press drift again
 * the other way within DRIFT_LINK_WINDOW.
 *
 * In the drift, steering sets the slip angle and the line together: steer into the bend for
 * a deep angle and a tighter line, let go to hold about DRIFT_NEUTRAL_ANGLE and the line, or
 * counter-steer to straighten up and run wide. The slide cancels most of the bend's outward
 * push, so a drift takes bends flat out that grip can only take by braking.
 */
export const DRIFT_MIN_SPEED_RATIO = 0.42;
/** Steering needed to start or swap a drift */
export const DRIFT_ENTRY_STEER = 0.24;
/** Mid-drift: a brake press this recent (seconds) plus opposite steering swaps skid direction */
export const DRIFT_BRAKE_TAP_WINDOW = 0.45;
/** Only a brake tap this short (seconds) can start a drift; holding it longer is just braking */
export const DRIFT_KICK_MAX_HOLD = 0.2;
/** Steering within this long (seconds) of letting go of a brake tap starts the drift */
export const DRIFT_KICK_WINDOW = 0.3;
/** Letting go of one drift and throwing the car the other way within this (seconds) keeps the chain */
export const DRIFT_LINK_WINDOW = 0.6;
/** Brief window (seconds) after tapping brake mid-drift to detect an opposite-stick swap before breaking out */
export const DRIFT_BRAKE_SWAP_GRACE = 0.14;
/** Max wait (seconds) after a mid-drift brake tap before straightening up when coasting */
export const DRIFT_BRAKE_BREAKOUT_MAX = 0.24;
/** Slip angle (share of the car's 42° frames) with the steering centred, at full lock in, and at full counter */
export const DRIFT_NEUTRAL_ANGLE = 0.78;
export const DRIFT_MAX_ANGLE = 1.0;
export const DRIFT_MIN_ANGLE = 0.1;
/** Slip angle below which counter-steering causes the rear tyres to cleanly hook back up into grip */
export const DRIFT_CATCH_ANGLE = 0.28;
/** Steering deadband around centre where easing off the throttle snaps the car straight out of a skid */
export const DRIFT_STRAIGHTEN_STEER = 0.18;
/** Throttle ceiling (0..1) below which a centred stick snaps out of a drift (e.g. lifting RT a little) */
export const DRIFT_STRAIGHTEN_THROTTLE = 0.84;
/** Minimum throttle drop from peak drift throttle needed to register easing off an analog trigger */
export const DRIFT_STRAIGHTEN_DROP = 0.14;
/** Seconds centred off-gas with no brake before a brake-entry drift without gas straightens itself up */
export const DRIFT_COAST_STRAIGHTEN_TIME = 0.16;
/** Brief brake tap duration (seconds) treated as a light weight-transfer kick rather than heavy braking */
export const DRIFT_BRAKE_KICK_TIME = 0.18;
export interface DriftProfile {
  carveBias: number;
  inwardGain: number;
  counterGain: number;
  steerMult: number;
  centrifugalMult: number;
  centrifugalFloor: number;
  catchAngle: number;
  catchSteer: number;
}

/**
 * Single tuned OutRun 2 drift profile:
 * - Virtually lane-holding at neutral stick (whisper of apex bias without veering on entry)
 * - Inward carving (0.5) gentle enough to hold full steer through a bend without diving off the inside
 * - Strong, angle-coupled counter-steer (1.1) to dodge outward around traffic mid-drift, that unwinds the nose cleanly before sliding wide (no crab-sliding)
 * - Almost total centrifugal cancellation on matching bends so drifting carves hairpins flat-out
 */
export const DRIFT_PROFILE: DriftProfile = {
  carveBias: 0.05,
  inwardGain: 0.5,
  counterGain: 1.1,
  steerMult: 1.12,
  centrifugalMult: 0.08,
  centrifugalFloor: 0,
  catchAngle: 0.28,
  catchSteer: 0.45,
};

/** Neutral drift holds your lane cleanly with a whisper of apex guidance */
export const DRIFT_CARVE_BIAS = DRIFT_PROFILE.carveBias;
/** Sideways speed scale inside a drift, as a multiple of STEER_SPEED */
export const DRIFT_STEER_MULT = DRIFT_PROFILE.steerMult;
/** Baseline centrifugal multiplier during a drift */
export const DRIFT_CENTRIFUGAL_MULT = DRIFT_PROFILE.centrifugalMult;
/** Sharp-curve threshold above which gripping cars begin to understeer wide so hairpins reward drifting */
export const GRIP_UNDERSTEER_CURVE = 2.35;
/** Speed scrubbed at deep inward lock on straights (matching a curve sheds drag cleanly!) */
export const DRIFT_DRAG = -MAX_SPEED / 15;

/**
 * Gentle high-speed grip weighting: normal sweeping roads stay crisp and responsive on grip,
 * while true hairpins (> 2.35) stiffen slightly so kicking the tail into a drift feels faster.
 */
export function gripSteerScale(speedFactor: number, curve: number): number {
  const highSpeed = Math.min(1, Math.max(0, (speedFactor - 0.65) / 0.35));
  const tightBend = Math.min(1, Math.max(0, (Math.abs(curve) - 2.0) / 2.0));
  return 1 - highSpeed * (0.06 + tightBend * 0.12);
}

/**
 * Outward centrifugal push while gripping: gentle & medium sweepers stay effortless to carve,
 * while true hairpins (> GRIP_UNDERSTEER_CURVE) ramp outward push to reward OutRun brake-drifting.
 */
export function gripCentrifugal(curve: number, speedFactor: number): number {
  const absC = Math.abs(curve);
  const sharpExtra = Math.max(0, absC - GRIP_UNDERSTEER_CURVE) * 0.42;
  return speedFactor * speedFactor * Math.sign(curve) * (absC + sharpExtra) * CENTRIFUGAL_FORCE;
}

/** 0..1 how strongly the current road curve matches the active drift direction */
export function driftCurveMatch(curve: number, driftDir: -1 | 0 | 1): number {
  if (driftDir === 0) return 0;
  return Math.min(1, Math.max(0, (curve * driftDir - 0.3) / 1.7));
}

/** Centrifugal multiplier while drifting: drops to 0 when carving a matching bend */
export function driftCentrifugalMult(curve: number, driftDir: -1 | 0 | 1): number {
  return DRIFT_PROFILE.centrifugalMult - driftCurveMatch(curve, driftDir) * (DRIFT_PROFILE.centrifugalMult - DRIFT_PROFILE.centrifugalFloor);
}
/** Charge per beat, sideways through a matching bend: levels at 1, 2 and 4 beats (DRIFT_LEVELS) */
export const DRIFT_CHARGE_PER_BEAT = 0.25;
/** Share of that rate on a straight, or drifting against the bend */
export const DRIFT_CHARGE_STRAIGHT = 0.12;
/** Beat length (seconds) to charge by when there's no beat, and its limits for very fast or slow songs */
const DEFAULT_BEAT = 0.5;
const MIN_CHARGE_BEAT = 0.36;
const MAX_CHARGE_BEAT = 0.7;

/** Drift charge per second: from the slip angle and how well the drift fits the bend, not steering lock */
export function driftChargeRate(driftAngle: number, curve: number, driftDir: -1 | 0 | 1, beatPeriod: number): number {
  const beat = beatPeriod > 0 ? Math.min(MAX_CHARGE_BEAT, Math.max(MIN_CHARGE_BEAT, beatPeriod)) : DEFAULT_BEAT;
  const slip = Math.min(1, Math.max(0, (Math.abs(driftAngle) - 0.25) / 0.4));
  const bend = Math.min(1, Math.max(0, (curve * driftDir - 0.3) / 1.2));
  return (DRIFT_CHARGE_PER_BEAT / beat) * slip * (DRIFT_CHARGE_STRAIGHT + (1 - DRIFT_CHARGE_STRAIGHT) * bend);
}
/** Groove for releasing a drift at each mini-turbo level (feeds the score tiers) */
export const DRIFT_GROOVE = [4, 8, 14] as const;
/** Letting go of a drift within this many seconds of a beat is PERFECT, or GOOD */
export const BEAT_PERFECT_WINDOW = 0.05;
export const BEAT_GOOD_WINDOW = 0.1;

/** Drift lateral line curve for steering input into the drift (-1 full counter .. +1 full lock in) */
export function driftLine(intoDrift: number): number {
  return intoDrift >= 0
    ? DRIFT_PROFILE.carveBias + intoDrift * DRIFT_PROFILE.inwardGain
    : DRIFT_PROFILE.carveBias + intoDrift * DRIFT_PROFILE.counterGain;
}

/** Exact inverse of driftLine(intoDrift), used by the racing-line autopilot */
export function invertDriftLine(line: number): number {
  return line >= DRIFT_PROFILE.carveBias
    ? (line - DRIFT_PROFILE.carveBias) / DRIFT_PROFILE.inwardGain
    : (line - DRIFT_PROFILE.carveBias) / DRIFT_PROFILE.counterGain;
}

/** Slip angle for a steering input into the drift (-1..+1), holding an immediate ~40–45° OutRun 2 slide */
export function driftTargetAngle(intoDrift: number, driftDepth = 0): number {
  const d = Math.min(1, Math.max(0, driftDepth));
  const neutral = DRIFT_NEUTRAL_ANGLE + d * 0.12; // 0.78 -> 0.90 (bold OutRun 2 sideways posture!)
  const maxAng = 0.95 + d * (DRIFT_MAX_ANGLE - 0.95); // 0.95 -> 1.00 (full 42–45° outer frames!)
  // Counter-steering smoothly modulates the nose angle on the fly; full counter unwinds toward tyre hook-up
  if (intoDrift >= 0) {
    return neutral + (maxAng - neutral) * intoDrift;
  }
  const c = -intoDrift; // 0..1 counter-steer magnitude
  const curved = c * c * 0.5 + c * 0.5;
  return neutral - (neutral - DRIFT_MIN_ANGLE) * curved;
}

/**
 * The player car's frames go out to 42°, traffic's to 28°. In grip the body turns as it
 * always did, so grip yaw is scaled down to the wider frames by this.
 */
export const GRIP_YAW_SCALE = 28 / 42;
/** Screen pixels the car shifts sideways (opposite yaw) at full drift so its nose dives ~45° into the apex */
export const CAR_YAW_SHIFT = 64;
/** Perspective pull-back during a drift (0 = car stays full constant scale while drifting) */
export const CAR_DRIFT_YAW_DEPTH = 0;
export const CAR_DRIFT_HOLD_DEPTH = 0;
/**
 * Mini-turbo levels, like Mario Kart's blue / orange / pink sparks: hold the drift through
 * more of the bend for a longer boost on release.
 */
export const DRIFT_LEVELS: ReadonlyArray<{ charge: number; boost: number; colour: string; name: string }> = [
  { charge: 0.25, boost: 0.6, colour: '#2cf6ff', name: 'TURBO' },
  { charge: 0.5, boost: 1.0, colour: '#ff9a2e', name: 'SUPER' },
  { charge: 1.0, boost: 1.8, colour: '#ff2a85', name: 'ULTRA' },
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
 * Player car sprite scale: heroic classic 80s/90s OutRun / Ridge Racer presence on screen
 * (also keeps traffic vehicles cleanly proportioned to the wider road).
 */
export const CAR_WIDTH_SCALE = 1.12;
export const CAR_HEIGHT_SCALE = CAR_WIDTH_SCALE;

/**
 * Screen placement of the player car for a given visual yaw (-1..+1) and sustained driftDepth (0..1):
 * - Shifts opposite the turn direction (OutRun 2 chase-cam offset) so drifting right
 *   puts the car slightly left of centre with its nose aimed inward into the apex.
 * - Pulls deeper down the vanishing perspective of the road (smaller scale + higher ground line
 *   in exact perspective lockstep toward the horizon) both as yaw swings out and even deeper
 *   the longer a skid is held.
 */
export function playerCarPlacement(
  visualYaw: number,
  driftDepth: number,
  spriteW: number,
  spriteH: number,
): { x: number; groundY: number; w: number; h: number; scaleX: number; scaleY: number } {
  const holdPull = Math.min(1, Math.max(0, driftDepth));
  const scaleX = CAR_WIDTH_SCALE;
  const scaleY = CAR_HEIGHT_SCALE;
  const w = spriteW * scaleX;
  const h = spriteH * scaleY;
  const shiftX = -visualYaw * (CAR_YAW_SHIFT + holdPull * 12);
  const x = Math.round(SCREEN_WIDTH / 2 - w / 2 + shiftX);
  const bottomY = SCREEN_HEIGHT + 18;
  const groundY = Math.round(bottomY - h);
  return { x, groundY, w, h, scaleX, scaleY };
}

/**
 * Fork: at full split the two roads' centre lines sit this many road-half-widths either
 * side of the trunk centre line (roads are 1 half-width each, so the gap between them is
 * 2 * (FORK_SEPARATION - 1)).
 */
export const FORK_SEPARATION = 1.7;

/** Default distance of the shoreline from the road centre, in road half-widths */
export const SEA_EDGE = 3.4;

/** Burnout-into-grid arrival duration before the 3-2-1 countdown starts, in seconds */
export const INTRO_BURNOUT_SECONDS = 1.05;
/** Grid countdown before GO, in seconds */
export const COUNTDOWN_SECONDS = 3;
/** Sonic-esque track title card timing: slam in over track select -> hold -> part to reveal burnout */
export const TITLE_CARD_SWAP_AT = 0.44;
export const TITLE_CARD_REVEAL_AT = 2.15;
export const TITLE_CARD_DURATION = 2.75;

export interface IntroBurnoutPose {
  active: boolean;
  /** Normalized progress 0..1 across the burnout arrival */
  t: number;
  /** Visual yaw (-1..+1) for the powerslide & counter-whip into the starting box */
  yaw: number;
  /** Screen-space X offset (pixels) from centre grid */
  offsetX: number;
  /** Screen-space Y offset (pixels) from centre grid */
  offsetY: number;
  /** Scale multiplier (>1 starts closer in the foreground, settles to 1.0) */
  scaleMult: number;
  /** Suspension squat in pixels */
  squat: number;
  /** Whether brake lights flash while hooking into the starting box */
  braking: boolean;
  /** Intensity (0..1) of tire smoke / screech */
  smoke: number;
}

const INACTIVE_BURNOUT: IntroBurnoutPose = {
  active: false,
  t: 1,
  yaw: 0,
  offsetX: 0,
  offsetY: 0,
  scaleMult: 1,
  squat: 0,
  braking: false,
  smoke: 0,
};

/**
 * Shared burnout-into-grid choreography used by both simulation (particles, skid marks, audio)
 * and renderer (car sprite & ground contact) so tires, smoke, and rubber lock to the exact pixel.
 */
export function introBurnoutPose(
  phase: string,
  phaseTime: number,
  startScreenOpen: boolean,
): IntroBurnoutPose {
  if (phase !== 'countdown' || startScreenOpen || phaseTime >= 0) return INACTIVE_BURNOUT;
  const t = Math.min(1, Math.max(0, (phaseTime + INTRO_BURNOUT_SECONDS) / INTRO_BURNOUT_SECONDS));
  const inv = 1 - t;
  const easeOut = 1 - inv * inv * inv;
  // Smooth S-curve powerslide from +0.76 -> counter-whip -0.18 around t=0.76 -> settle to 0
  let yaw: number;
  if (t < 0.62) {
    const u = t / 0.62;
    yaw = 0.76 - 0.44 * (u * u * (3 - 2 * u));
  } else if (t < 0.84) {
    const u = (t - 0.62) / 0.22;
    yaw = 0.32 - 0.50 * (u * u * (3 - 2 * u));
  } else {
    const u = (t - 0.84) / 0.16;
    yaw = -0.18 * (1 - u * u * (3 - 2 * u));
  }
  const offsetX = -215 * (1 - easeOut) + Math.sin(t * Math.PI) * 14;
  const offsetY = 26 * (1 - easeOut);
  const scaleMult = 1 + 0.14 * (1 - easeOut);
  const squat = 4.2 * (1 - t * 0.85) + (t > 0.66 && t < 0.9 ? 1.8 : 0);
  const braking = t > 0.66 && t < 0.92;
  const smoke = t < 0.94 ? Math.min(1, 0.35 + (1 - t) * 0.95) : 0;
  return { active: true, t, yaw, offsetX, offsetY, scaleMult, squat, braking, smoke };
}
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
 * 3D-rotated vanishing point for the super-mode coloured tyre beams & beat streaks.
 * Shifts horizontally along the horizon with the car's yaw angle (`±42°`) so the beams
 * rotate cleanly in 3D perspective behind the tyres during a drift.
 */
export function streakVanishingPoint(
  lx: number,
  ly: number,
  rx: number,
  ry: number,
  visualYaw: number,
): { vpX: number; vpY: number } {
  const yawRad = visualYaw * ((42 * Math.PI) / 180);
  const vpX = (lx + rx) / 2 + Math.tan(yawRad) * 185;
  const vpY = Math.min(ly, ry) - (STREAK_VP_ABOVE + Math.abs(visualYaw) * 32);
  return { vpX, vpY };
}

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
