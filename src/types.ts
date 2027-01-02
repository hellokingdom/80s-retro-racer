import type { BackdropId, BackdropSet } from './assets/backdrops';
import type { CarSpriteSet } from './assets/carSprite';
import type { CrashSpriteSet } from './assets/heroCarCrashSprite';
import type { ParResult, TrackPar } from './engine/par';

export interface WorldPoint {
  x: number;
  y: number;
  z: number;
}

export interface CameraPoint {
  x: number;
  y: number;
  z: number;
}

export interface ScreenPoint {
  x: number;
  y: number;
  w: number;
  scale: number;
}

export interface SegmentPoint {
  world: WorldPoint;
  camera: CameraPoint;
  screen: ScreenPoint;
}

export type LandmarkKind =
  | 'sunsetMarquee' | 'forestLookout' | 'boardwalkWheel' | 'sunDial' | 'timberTrestle'
  | 'neonJukebox' | 'marinaSails' | 'jackalGate' | 'autumnMill' | 'mistViaduct'
  | 'canyonNeedle' | 'decoCrown' | 'bridgeTower' | 'bridgeHanger' | 'desertObservatory' | 'surfWave';

/** Gateways over the road at the start of each arcade course (Alpine's is the mistViaduct) */
export type GateKind =
  | 'gateDeco' | 'gateWave' | 'gateCampanile' | 'gateTrestle' | 'gateJackal' | 'gateRock' | 'gateJukebox';

export type RoadsideSpriteKind =
  | LandmarkKind
  | GateKind
  | 'palmLeftUpright'
  | 'palmRightUpright'
  | 'palmLeftArch'
  | 'palmRightArch'
  | 'palmLeftOverhang'
  | 'palmRightOverhang'
  | 'pine'
  | 'cypress'
  | 'jacaranda'
  | 'banyan'
  | 'bush'
  | 'miamiHotel'
  | 'miamiClub'
  | 'miamiTower'
  | 'billboardTurbo'
  | 'billboardSynth'
  | 'billboardBeach'
  | 'chevronLeft'
  | 'chevronRight'
  | 'column'
  | 'forkGantry'
  | 'forkGantryForest'
  | 'forkGantryBeach'
  | 'forkGantryShore'
  | 'forkGantryRuins'
  | 'forkGantryWoods'
  | 'forkGantryNeon'
  | 'startBanner'
  | 'finishBanner'
  | 'beachUmbrella'
  | 'lifeguardTower'
  // Desert
  | 'cactus'
  | 'mesa'
  | 'dryShrub'
  // Neon city
  | 'neonTowerPink'
  | 'neonTowerCyan'
  | 'neonSignArcade'
  | 'neonSignDisco'
  | 'streetLight'
  // Ancient ruins
  | 'ruinColumn'
  | 'ruinColumnBroken'
  | 'ruinArch'
  | 'obelisk'
  | 'ruinStatue'
  | 'ruinTemple'
  | 'ruinPyramid'
  | 'ruinWall'
  | 'ruinBrazier'
  | 'ruinFallenColumn'
  | 'ruinMonolith'
  | 'rubble'
  // Egypt (Valley of Kings)
  | 'egyptPyramid'
  | 'sphinx'
  | 'templePylon'
  | 'lotusColumn'
  | 'anubisShrine'
  | 'pharaohColossus'
  | 'papyrus'
  // Lake District (Patterdale, Kirkstone Pass)
  | 'drystoneWall'
  | 'woodenFence'
  | 'crag'
  | 'waterfall'
  | 'fell'
  | 'kirkstoneInn'
  | 'lakesCottage'
  | 'lakesBarn'
  | 'lakesTerrace'
  | 'herdwick'
  | 'bracken'
  // More tree styles
  | 'royalPalm'
  | 'fanPalm'
  | 'joshuaTree'
  | 'birch'
  | 'autumnMaple'
  | 'umbrellaPine'
  // Beach
  | 'beachHutPink'
  | 'beachHutMint'
  | 'tikiBar'
  | 'surfboards'
  | 'sailboat'
  | 'volleyballNet'
  | 'lighthouse'
  | 'seaRock'
  // Alpine Snow Pass
  | 'snowPine'
  | 'alpineChalet'
  | 'glacierSpire'
  | 'skiSign'
  | 'snowDrift'
  | 'snowCrag'
  // Volcanic Surf Atoll
  | 'tikiTotem'
  | 'volcanicRock'
  | 'lavaCliff'
  | 'tropicalFern'
  | 'outriggerCanoe'
  | 'coralArch'
  // Mojave Neon Strip
  | 'vegasMotel'
  | 'neonDiner'
  | 'vegasSign'
  | 'desertTower'
  | 'routeSign'
  | 'desertPalm'
  // Amalfi / Tuscan Cliffs
  | 'tuscanVilla'
  | 'stoneViaduct'
  | 'bellTower'
  | 'oliveTree'
  | 'lemonGrove'
  | 'terracottaWall'
  // Midnight Expressway
  | 'flyoverPillar'
  | 'sodiumLamp'
  | 'neonBillTower'
  | 'soundBarrier'
  | 'tollBooth'
  | 'metroSign'
  | 'expresswayGantry';

export interface RoadsideSprite {
  kind: RoadsideSpriteKind;
  /** Offset in road-half-width units (e.g. -1.4 is left of the road, +1.4 is right) */
  offset: number;
  /** Visual scale multiplier */
  scale: number;
  /** Which look to use for props that have several (colours, window patterns, signs) */
  variant?: number;
}

/** Music-themed pickups on the road: worth 1, 2 and 5 groove */
export type CollectibleKind = 'note' | 'doubleNote' | 'vinyl';

export interface Collectible {
  /** Unique across the whole track (marks it as collected for the run) */
  id: number;
  kind: CollectibleKind;
  /** Across the road in road-half-width units, from the road centre */
  x: number;
}

export interface RoadSegment {
  index: number;
  p1: SegmentPoint;
  p2: SegmentPoint;
  /** Horizontal bend applied per segment (negative = left, positive = right) */
  curve: number;
  /** Vertical clip line (screen Y) computed during road render for hill occlusion */
  clip: number;
  /** Segment offset along the suspension bridge, from the first tower to the second. */
  bridgeStep?: number;
  /** Alternating stripe parity for classic 80s speed perception */
  isLight: boolean;
  /** Named neighborhood/biome zone for progression feel */
  zoneName: string;
  /** Per-zone alternating ground/verge colors so upcoming zones are visible ahead */
  grassLight: string;
  grassDark: string;
  /** 0..1 how far the road has split into two (0 = single road, 1 = fully forked) */
  fork: number;
  /** Forks: ground colours right of centre, where they differ from the left (grassLight / grassDark) */
  vergeRight?: { light: string; dark: string };
  /** Crash barrels stand here, between the two roads of a fork, under this gantry's name boards */
  divider?: RoadsideSpriteKind;
  /** Sideways shift of the road centre in road-half-width units (used where a branch peels away) */
  lateral: number;
  /** Which side of the road has open sea (0 = none) */
  waterSide: -1 | 0 | 1;
  /** Shoreline distance from the road centre in road half-widths (large = sea far off) */
  waterEdge: number;
  /** Misty forest zone (drives fog overlay) */
  foggy: boolean;
  /** Chequered start/finish line painted across the road */
  checker: boolean;
  /** A floating checkpoint hologram stands across the road here (see renderCheckpointGate) */
  checkpoint?: boolean;
  sprites: RoadsideSprite[];
  /** Music pickups floating over the road on this segment */
  pickups: Collectible[];
}

/**
 * The course is a tree of routes, OutRun style: the shared road forks into forest and
 * beach, and each of those forks again, giving four finishes.
 *
 *   trunk -+- forest -+- ruins   (Ancient Ruins)
 *          |          '- woods   (Deep Forest)
 *          '- beach  -+- neon    (Neon City)
 *                     '- coast  -+- desert (Desert Highway)
 *                                '- surf   (Surf Coast)
 */
export type RouteId =
  | 'trunk'
  | 'forest'
  | 'beach'
  | 'ruins'
  | 'woods'
  | 'neon'
  | 'coast'
  | 'temple'
  | 'autumn'
  | 'mist'
  | 'canyon'
  | 'downtown'
  | 'causeway'
  | 'desert'
  | 'surf';
/** Which road to take at a fork */
export type ForkChoice = 'left' | 'right';

/** Countdown jeopardy mode: 'arcade' (OutRun checkpoint clock) or 'free' (no time limit) */
export type TimerMode = 'arcade' | 'free';

/** Top-level arcade mode: classic branching 'outrun' or curated single-path 'courses' */
export type GameMode = 'outrun' | 'courses';

/** Frame rates over one race (see engine/frameStats.ts) */
export interface FrameReport {
  average: number;
  /** Over the slowest 1% of frames: stutters the average hides */
  low: number;
  zone: { name: string; fps: number } | null;
  /** Size of the screen it was drawn to, such as 1920x1080 (and LOW RES if the game itself was drawn at half size) */
  pixels: string;
}

/** Metadata attached to single-path curated Arcade Courses (see engine/arcadeCourses.ts) */
export interface ArcadeCourseTrackMeta {
  id: string;
  name: string;
  subtitle: string;
  stars: number;
  difficulty: number;
  accent: string;
  lightingArc: readonly [number, number];
  trafficProfile: RouteId;
  /** Segment indices of mid-course checkpoint gates along `trunk` */
  checkpoints: number[];
  /** Stage titles (length = checkpoints.length + 1) */
  stageNames: readonly string[];
}

export interface Route {
  id: RouteId;
  segments: RoadSegment[];
  /** Length in world Z units */
  length: number;
  /** Segment index of the finish line (branches only) */
  finishIndex?: number;
  /** Segment index of the divider in this road's fork: past it you can't change roads */
  dividerIndex?: number;
  /** Song courses: the finish line may move within these segment indices */
  finishRange?: [number, number];
}

export interface Track {
  routes: Record<RouteId, Route>;
  /** PAR for each finish, from the par driver (see engine/par.ts); set before racing */
  par?: TrackPar;
  /** The two roads each forking route splits into */
  children: Partial<Record<RouteId, { left: RouteId; right: RouteId }>>;
  /** The route each route branches off (none for the trunk) */
  parent: Partial<Record<RouteId, RouteId>>;
  /** Segments from the start line's route start to where each route begins */
  offset: Record<RouteId, number>;
  /** How many forks deep each route sits (0 for trunk) */
  depth: Record<RouteId, number>;
  /** Set on curated single-path Arcade Courses (absent on classic branching OutRun courses) */
  arcadeCourse?: ArcadeCourseTrackMeta;
}

/** Microphone beat-sync state */
export type MicStatus = 'off' | 'requesting' | 'on' | 'denied' | 'unsupported';

export interface InputState {
  accelerate: boolean;
  brake: boolean;
  left: boolean;
  right: boolean;
  drift: boolean;
  /** Analog steering from a controller stick, -1 (left) to 1 (right); 0 when not in use */
  steerAxis: number;
  /** Analog throttle 0..1 (RT trigger on a controller, or 0 / 1 for keys, touch and A) */
  throttle: number;
}

export interface DriftParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  kind: 'smoke' | 'spark' | 'dust';
  color: string;
  /** Draw in front of the player car (e.g. rear-tyre smoke trailing toward the chase camera) */
  front?: boolean;
}

export interface SkidMark {
  /** Left & right rear tire screen coordinates */
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  alpha: number;
}

/** A 3D crash rollover or high-energy forward vertical flip in progress */
export interface CrashState {
  /** Seconds since the impact */
  time: number;
  /** Which way the car leans/rolls on screen (-1 left, +1 right): away from the car it hit */
  dir: -1 | 1;
  /** Full 3D rotations it makes in the air (bigger impacts spin more) */
  rolls: number;
  /** 'roll' = sideways 3D barrel roll; 'flip' = high-energy OutRun bonnet-down vertical forward flip */
  mode: 'roll' | 'flip';
  /** True once the touchdown impact burst has fired on landing */
  landedBurst?: boolean;
}

/** Vehicle body style for traffic: agile cars/bikes/police weave past slower lane-holding cruisers */
export type TrafficVehicleKind = 'car' | 'camper' | 'truck' | 'superbike' | 'police' | 'surfWagon';

/** A traffic vehicle driving the course (you can hit it: see collision.ts) */
export interface TrafficCar {
  /** Sports car, camper bus, Turbo Cola box truck, Hang-On superbike, Highway Patrol cruiser, or Woodie surf wagon */
  kind: TrafficVehicleKind;
  route: RouteId;
  /** Distance along its route (world Z units) */
  z: number;
  /** Current lateral position across its road, in road half-widths (-2/3, 0, +2/3) */
  lane: number;
  /** Lane centre it's in, or moving over to */
  targetLane: number;
  /** World units per second */
  speed: number;
  /** Speed it settles at with a clear road */
  cruise: number;
  /** Waiting behind a slower vehicle to overtake it as you arrive */
  eager: boolean;
  /** Indicating to move left (-1) or right (1), and for how long (seconds) */
  signal: -1 | 0 | 1;
  signalTime: number;
  /** Brake lights on */
  braking: boolean;
  /** Superbikes: where they are in their weave (radians) */
  swing?: number;
  /** Which way it goes at each fork, by fork depth (first fork, second, third) */
  choices: ForkChoice[];
  /** Which paint it has: an index into the vehicle's sprite sets (wrapped to how many there are) */
  paint: number;
  /** Still in front of you (used to count overtakes) */
  ahead: boolean;
  /** Touched on this pass, so it can't count as a near miss */
  touched?: boolean;
  /** Closest you've been (centre to centre, road half-widths) while alongside on this pass */
  passDx?: number;
  /** Highway Patrol keeping pace with you (rapid red/blue strobe), and for how long (set once it's begun) */
  pursuit?: boolean;
  pursuitTime?: number;
}

/** What the traffic planner remembers between patterns (see traffic.ts) */
export interface TrafficPlan {
  /** Clear road before the next pattern (segments) */
  gap: number;
  /** The last pattern, so it isn't repeated straight away */
  last: string;
  /** Patterns since the last police */
  sincePolice: number;
}

/**
 * Glowing streak shot back from a rear tyre in super mode. It moves out along a line from a
 * vanishing point through the tyre, speeding up and widening, so it reads as flying back
 * past the camera (screen space).
 */
export interface LightStreak {
  /** Vanishing point the streak radiates from */
  vpX: number;
  vpY: number;
  /** Unit direction away from the vanishing point */
  dirX: number;
  dirY: number;
  /** Distance of the streak's near end from the vanishing point */
  r: number;
  /** Distance at emission (at the tyre), for scaling width */
  r0: number;
  /** Exponential growth rate of r per second (perspective acceleration) */
  growth: number;
  life: number;
  maxLife: number;
  /** 0 = left tyre (pink), 1 = right tyre (cyan) */
  tyre: 0 | 1;
}

/** What the renderer needs to draw the SELECT MUSIC screen */
export interface SelectView {
  /** Your lists, and the one being looked through */
  sourceNames: readonly string[];
  sourceIndex: number;
  /** 1-based position of the selected song, and how many there are */
  position: number;
  total: number;
  /** The selected song (offset 0) and its neighbours (negative = left) */
  cards: Array<{
    offset: number;
    title: string;
    artist: string;
    cover: HTMLCanvasElement | null;
    bpm: number | null;
    durationMs: number;
  }>;
  loading: boolean;
  /** Waiting for Spotify to start the song */
  busy: boolean;
  message: string;
  /** The message is about signing in to Spotify again: it's a button to do so */
  signIn: boolean;
}

/** What the HUD needs to show the now-playing card (filled from Spotify each frame) */
export interface MusicView {
  status: 'not-configured' | 'signed-out' | 'connecting' | 'playing' | 'paused' | 'nothing-playing' | 'error';
  title: string;
  artist: string;
  /** 38x38 pixel-art cover, or null while loading */
  cover: HTMLCanvasElement | null;
  /** 0..1 through the song */
  progress: number;
  /** Seconds since this song started showing (for the NOW PLAYING banner) */
  changedAge: number;
  /** Card shown (N toggles it) */
  visible: boolean;
  /** Short message after pressing N (setup hints, errors), and how long it has shown */
  hint: string;
  hintAge: number;
}

/** One race, as the results tell it */
export interface RaceLog {
  /** Each stage done: its name, how long it took, and how far behind gold's pace you were at its end (- = ahead) */
  splits: Array<{ name: string; time: number; delta: number | null }>;
  /** (km/h) */
  topSpeed: number;
  perfects: number;
  closeCalls: number;
  /** The course's best time before this race */
  best: number | null;
  /** How far short of the line you ran out of time (null if you made it) */
  kmToGo: number | null;
  /** Going again from the results is this same race, not picking another song */
  again: boolean;
  /** What was playing as the race ended */
  song: { title: string; artist: string; cover: HTMLCanvasElement | null } | null;
}

/** Whose buttons a controller has */
export type PadKind = 'xbox' | 'playstation' | 'nintendo';
/** A controller's four main buttons, by where they are (the letters move about between makers) */
export type PadButton = 'bottom' | 'right' | 'left' | 'top';

export interface GameState {
  /** Route the player is currently on */
  routeId: RouteId;
  /** Branch the road ahead will take at the fork (follows which side the player leans to) */
  forkChoice: ForkChoice;
  /** Past the divider: the road at this fork is chosen */
  forkLocked: boolean;
  /** 0..1 smoothed fog amount for misty forest zones */
  fogMix: number;
  /** Player forward distance along the current route (world Z units) */
  position: number;
  /** Normalized lateral position (-1 = left edge, 0 = center, +1 = right edge) */
  playerX: number;
  /** Lateral sliding momentum for smooth arcade drift feel */
  lateralVelocity: number;
  /** Current forward speed (world units / sec) */
  speed: number;
  /** Smoothly ramped steering input (-1..+1) */
  steerAmount: number;
  /** Active drift lock direction (-1 = drifting left, 0 = grip, +1 = drifting right) */
  driftDir: -1 | 0 | 1;
  /** Tail-out slip angle while drifting (-1..+1 of the player car's 42° frames) */
  driftAngle: number;
  /** True when the drift was started with a brake tap (it holds until you counter-steer) */
  driftByBrake: boolean;
  /** Seconds since the brake was last pressed (a tap and steer starts a drift) */
  brakeTapAge: number;
  /** Brake held last frame, for spotting a fresh press */
  brakeWasHeld: boolean;
  /** Seconds the brake has been continuously held (brief taps act as weight-transfer drift kicks) */
  brakeHoldTime: number;
  /** Seconds spent in the current drift (protects fresh brake-tap entries from early lift cancellation) */
  driftAge: number;
  /** Seconds since a quick brake tap was let go (steering then starts a drift) */
  brakeKickAge: number;
  /** The drift button is still held from a drift that ended: let go before it starts another */
  driftButtonSpent: boolean;
  /** The last drift that earned a boost: seconds since, its direction and chain (to link S-bends) */
  driftLinkAge: number;
  driftLinkDir: -1 | 0 | 1;
  driftLinkChain: number;
  /** True after tapping brake mid-drift: opposite stick swaps skid, brake+gas straightens up */
  brakeExitArmed: boolean;
  /** Highest throttle (0..1) applied during the current drift, to spot easing off the gas to straighten up */
  driftPeakThrottle: number;
  /** Seconds spent centred with no brake or throttle at the start of a brake drift before straightening up */
  driftCenterCoastTime: number;
  /** Sustained drift depth (0..1): grows the longer you hold a skid, pulling the car deeper into the track */
  driftDepth: number;
  /** Consecutive skid swaps chained in the current drift (1 = initial drift, 2+ = S-bend chain) */
  driftChain: number;
  /** Seconds since last skid-swap twin exhaust backfire flash */
  driftBackfireAge: number;
  /** Smooth horizon/camera roll angle (radians) leaning into deep skids */
  cameraRoll: number;
  /** Smooth camera zoom punch (1.0 normal, subtle pull on deep skid, punch forward on turbo exit) */
  cameraZoom: number;
  /** How much wider than normal the view is (0 = not at all), and how fast that's changing (see cameraFov.ts) */
  cameraFov: number;
  cameraFovSpeed: number;
  /** Seconds since last mid-skid near-miss bonus */
  nearMissAge: number;
  /** Close passes in a row, each within WEAVE_CHAIN_WINDOW of the last */
  weaveChain: number;
  /** Side (-1 left, +1 right) the near-missed traffic car passed on */
  nearMissSide: -1 | 0 | 1;
  /** Seconds since last drift apex kerb clip bonus */
  apexClipAge: number;
  /** Cooldown (seconds) before another apex clip can trigger */
  apexCooldown: number;
  /** 0..1 OutRun 2 SP slipstream intensity when drafting behind traffic ahead */
  slipstream: number;
  /** Seconds since last on-beat PERFECT BOOST drift release */
  perfectBoostAge: number;
  /** Short arcade callout shown near the car (CHAIN x2!, CLOSE CALL!, APEX CLIP!, PERFECT BOOST!) */
  driftCalloutText: string;
  /** Colour palette hint for the drift callout */
  driftCalloutKind: 'chain' | 'nearMiss' | 'apex' | 'perfectBoost' | 'good' | 'offBeat';
  /** Seconds since the drift callout triggered */
  driftCalloutAge: number;
  /** Spring-smoothed car body yaw (-1..+1 -> -42°..+42°) for accurate 3D rotation */
  visualYaw: number;
  /** Angular velocity for natural chassis settle out of drifts */
  visualYawVel: number;
  /** The player's car frame last drawn (see playerCarPose) */
  carFrame: number;
  /** The frame before that, and when it changed (state.time) */
  carFrameLast: number;
  carFrameAt: number;
  /** How far the player's rear and front wheels have turned (radians) */
  wheelTurn: [rear: number, front: number];
  /** How fast they're turning (radians a second) */
  wheelRate: [rear: number, front: number];
  /** How long they've been braked hard (seconds) */
  wheelBrakeTime: number;
  /** Time between drawn frames, smoothed (seconds) */
  frameTime: number;
  /** Drift charge (0..1) that grants an exit boost when released */
  driftCharge: number;
  /** Remaining post-drift mini-turbo boost duration in seconds */
  boostTimer: number;
  /** Length of the current mini-turbo when it started (for the HUD bar) */
  boostDuration: number;
  /** Top speed of the current boost (x MAX_SPEED), set by how close to the beat it was fired */
  boostTop: number;
  /** Drifts let go PERFECTLY on the beat in a row (GOOD keeps it, off the beat ends it) */
  perfectStreak: number;
  /** Rolling over after a fast crash into traffic (null when driving normally) */
  crash: CrashState | null;
  /** Seconds left after a crash during which traffic can't hit you (the car blinks) */
  ghostTimer: number;
  /** Seconds until another bump can register (stops one touch counting every frame) */
  bumpCooldown: number;
  /** Screen shake strength 0..1, decays each frame */
  shake: number;
  /** Whether brake lights should illuminate */
  isBraking: boolean;
  /** Traffic cars on the course */
  traffic: TrafficCar[];
  trafficPlan: TrafficPlan;
  /** Points this run */
  score: number;
  /** Boost tier: 0 none, 1 SUPER, 2 ULTRA, 3 HYPER (HYPER stays on for the rest of the run) */
  boostTier: number;
  /** Groove meter towards the next tier (0..what the tier needs, see TIERS) */
  groove: number;
  /** Seconds since a missed pickup last cost groove (the meter flashes) */
  grooveIdle: number;
  /** Pickups collected this run, by id */
  collected: Set<number>;
  /** Pickups collected this run (count) */
  pickupCount: number;
  /** Consecutive pickups collected without missing one or crashing */
  pickupStreak: number;
  /** Car's segment index on the current route up to which pickups have been checked */
  pickupCheckedTo: number;
  /** Strength of the boost-mode visuals (0..1): 1 while in a boost tier, fades out after */
  superTimer: number;
  /** Seconds since the boost tier last went up, for the banner */
  superAge: number;
  /** Seconds since the last pickup, for the +points popup and the pickup flash */
  lastPickupAge: number;
  /** Points from the last pickup, for the popup */
  lastPickupPoints: number;
  /** Kind of the last pickup, for the flash colour */
  lastPickupKind: CollectibleKind;
  /** Tyre light streaks shown in super mode */
  lightStreaks: LightStreak[];
  /** Tire smoke, drift sparks, and off-road dust particles */
  particles: DriftParticle[];
  /** Short-lived rubber skid ribbons behind rear tires */
  skidMarks: SkidMark[];
  /** Parallax horizontal offsets for distant mountains & closer hills */
  skyOffset: number;
  mountainOffset: number;
  hillOffset: number;
  /** Elapsed time in seconds for animations */
  time: number;
  /** How far through the race the sky is: 0 day at the start, 1 night at the finish */
  skyProgress: number;
  /** Smoothed frames per second */
  fps: number;
  /** How smoothly the last race ran, shown with its results */
  frameReport: FrameReport | null;
  /**
   * Race flow: main menu, course select, options dashboard, car color showroom, connect Spotify
   * (when not signed in), music select (when Spotify is connected), grid countdown, racing,
   * finished, or timeout (OutRun checkpoint clock expired)
   */
  phase: 'menu' | 'courseSelect' | 'options' | 'carSelect' | 'characterSelect' | 'connect' | 'select' | 'countdown' | 'racing' | 'finished' | 'timeout';
  /** Active top-level mode: branching 'outrun' or curated 'courses' */
  gameMode: GameMode;
  /** Currently selected Arcade Course id when in Courses mode (null in OutRun mode) */
  activeCourseId: string | null;
  /** Next mid-course checkpoint index along `track.arcadeCourse.checkpoints` */
  nextCheckpointIdx: number;
  /** True when the just-finished course run beat the saved best time */
  newBestRecord: boolean;
  /** Playing with the on-screen touch controls */
  touchControls: boolean;
  /** The controller that's connected, if any: hints show its buttons. Without one they say to tap (never keys) */
  pad: PadKind | null;
  /** Seconds spent in the current phase */
  phaseTime: number;
  /** Real seconds since the line (time itself slows down there, see engine/finish.ts), or since stopping out of time */
  finishAge: number;
  /** How far along the road the car was as it took off from the line (null until then) */
  finishLaunch: number | null;
  /** Seconds since you left the results (null until then) */
  finishLeave: number | null;
  /** What happened on the way round, for the results */
  raceLog: RaceLog;
  /** Race clock (seconds since GO) */
  raceTime: number;
  /** Arcade checkpoint timer mode ('arcade' = jeopardy countdown, 'free' = relaxed no-limit cruise) */
  timerMode: TimerMode;
  /** Seconds left on the checkpoint countdown clock (arcade mode) */
  timeRemaining: number;
  /** Micro-time rescue seconds earned in the current stage (capped per stage to prevent farming) */
  stageRescueEarned: number;
  /** Seconds since the last micro-time rescue (+0.5s vinyl / +1.0s beat boost) */
  timeBonusAge: number;
  /** Label for the floating micro-time rescue popup (e.g. "+1.0S BEAT!") */
  timeBonusText: string;
  /** Celebratory checkpoint banner after clearing a fork gate */
  checkpointBanner: {
    age: number;
    stage: number;
    added: number;
    split: number | null;
    routeName: string;
    miracle: boolean;
  } | null;
  /** True once the coast-to-stop grace after 0.0s ends and the TIME OVER card locks in */
  timeoutStopped: boolean;
  /** 0..1 course completion snapshot when TIME OVER locks in */
  timeoutCompletion: number;
  /** The finished run scored against par (gold time, medal, bonus); null until you cross the line */
  parResult: ParResult | null;
  /** Split against gold's pace at the last fork you passed (seconds, negative = ahead), and how long ago */
  parSplit: number | null;
  parSplitAge: number;
  /** The route map, shown before picking a song for an open road race */
  startScreen: { age: number } | null;
  /** The card shown between the menus and the starting grid (menu/titleCard.ts) */
  titleCard: {
    age: number;
    /** (Empty: nothing on the shutters, which are only opening) */
    title: string;
    artist: string;
    cover: HTMLCanvasElement | null;
    coverUrl: string | null;
    bpm: number | null;
    km: number;
    /** The course being raced (null on the open road) */
    course: GameState['activeCourseId'];
    /** On a card that's about the course itself, the song that goes with it */
    song: string | null;
    /** Its road is built: the card holds until then */
    ready: boolean;
    /** Seconds since the menu behind it was swapped for the grid (null before) */
    behind: number | null;
  } | null;
  /** Completed runs; autopilot alternates forest / beach on this */
  runCount: number;
  /** Full-screen course map toggle */
  showMap: boolean;
  /** Y: the race is frozen mid-frame, sound and all */
  paused: boolean;
  /** Highlighted row index on the PixiJS dashboard main menu (0..3) */
  menuIndex: number;
  /** True when the bottom HUD tray (album card + next 2 splits) is slid down out of view (B toggles) */
  hudDrawerHidden: boolean;
  /** 0 = bottom HUD tray fully visible, 1 = slid down off-screen */
  hudDrawerHideT: number;
  /** Roadside scenery bounces on the beat (K toggles; off by default) */
  /** U: rain everywhere, day or night */
  forceRain: boolean;
  /** H: lock the sky to full night */
  forceNight: boolean;
  sceneryBounce: boolean;
  /** 1 on a music beat, decaying to 0 between beats; drives the backdrop pulse */
  beatPulse: number;
  /** Beats so far; seeds the per-beat glitch pattern */
  beatCount: number;
  /** Beat number from the beat clock (index % 4 === 0 starts a bar) */
  beatIndex: number;
  /** 0..1 progress from the last beat to the next (beat clock only) */
  beatPhase: number;
  /** True when the steady beat clock is driving the pulses (not raw mic beats) */
  beatSynced: boolean;
  /** Seconds per beat when there's a steady beat (0 when there isn't) */
  beatPeriod: number;
  /**
   * Beat stripes on the road (course distance in world units), nearest first. They reach the
   * car on their beat (see roadBeats.ts). `crossedAge` is seconds since the car drove over it (-1 until then).
   */
  roadBeats: Array<{ at: number; beat: number; crossedAge: number }>;
  /** Beats of stripes left to show: collecting notes tops it up (0 = none on the road) */
  beatLines: number;
  /** Seconds since the car last drove over a stripe, and how hard it bumped (1 on a downbeat) */
  stripeBumpAge: number;
  stripeBumpSize: number;
  /** Beat number of the last stripe crossed */
  roadBeatLast: number;
  /** Smoothed speed the stripes are spaced for (world units/s) */
  roadBeatPace: number;
  /** 1 on the first beat of each 4-beat bar, decaying; drives the bigger super-mode hits */
  barPulse: number;
  barCount: number;
  /** HUD text for the beat clock, e.g. "128 LOCK" */
  beatLabel: string;
  /** Set on a beat in super mode: the tyres fire an extra burst of streaks */
  streakBurst: number;
  /** Spotify now-playing card */
  music: MusicView;
  /** SELECT MUSIC screen contents (only used in the select phase) */
  select: SelectView | null;
  /** Microphone beat-sync status, for the HUD */
  micStatus: MicStatus;
  /** Bass level heard by the mic (0..1), for the HUD meter */
  micLevel: number;
  /** Bass level a beat currently has to reach (0..1), shown as a marker on the meter */
  micGate: number;
  /** Demo autopilot mode so the undulating road can be previewed hands-free */
  autopilot: boolean;
}

/** The kinds of land that rise beside the road (assets/sides) */
export type SideArt =
  | 'armco'
  | 'crag'
  | 'drop'
  | 'drops'
  | 'falls'
  | 'spray'
  | 'valley'
  | 'village'
  | 'amalfi'
  | 'autumn'
  | 'basalt'
  | 'beachDune'
  | 'blossom'
  | 'dunes'
  | 'fell'
  | 'forest'
  | 'headland'
  | 'jungle'
  | 'miami'
  | 'neon'
  | 'redrock'
  | 'ruins'
  | 'snow'
  | 'tuscany'
  | 'vegas';

export interface SpriteAtlas {
  /** Seamless hillsides, cliffs and streets (see engine/sideTerrain.ts) */
  sides: Record<SideArt, HTMLCanvasElement>;
  /** Their lit windows and signs, added on top at night */
  sideGlow: Partial<Record<SideArt, HTMLCanvasElement>>;
  /** The sea's colours by depth, its swell, and breaking surf (see engine/sea.ts) */
  sea: Record<'ramp' | 'detail' | 'surf', HTMLCanvasElement>;
  /** Road texture sprites sliced scanline-by-scanline to undulate with curves & hills */
  roadLight: HTMLCanvasElement;
  roadDark: HTMLCanvasElement;
  /** Seamless horizontally tileable background layers (default Miami fallback) */
  mountains: HTMLCanvasElement;
  hills: HTMLCanvasElement;
  /** Per-biome classic arcade parallax backdrops (far mountains, midground hills, cumulus clouds) */
  backdrops: Record<BackdropId, BackdropSet>;
  /** Pixel-art crescent moon for the night sky */
  moon: HTMLCanvasElement;
  /** 3D-projected 17-angle × 2-wheel-frame high-detail sports car sprite set */
  car: CarSpriteSet;
  /** 360° barrel-roll crash sprite set */
  carCrash: CrashSpriteSet;
  /** 16-frame full 360° OutRun-style forward vertical bonnet-down flip sprite set */
  carCrashFlip: CrashSpriteSet;
  /** The car for traffic, in each of the TRAFFIC_PAINTS (white, black, yellow...) */
  trafficCars: CarSpriteSet[];
  /** Slower, rarer vintage camper bus traffic sets (classic red + two-tone variants) */
  trafficCampers: CarSpriteSet[];
  /** Rare slow outer-lane 80s Turbo Cola cab-over box truck */
  trafficTruck: CarSpriteSet;
  /** Fast lane-weaving 80s Hang-On style superbike */
  trafficSuperbike: CarSpriteSet;
  /** 80s Highway Patrol police cruiser with flashing red/blue roof lightbar */
  trafficPolice: CarSpriteSet;
  /** 80s Woodie surf station wagon with roof surfboard */
  trafficSurfWagon: CarSpriteSet;
  /** Green Porsche-style car: built (and shown in the gallery) but not in traffic for now */
  trafficCarGreen: CarSpriteSet;
  /** Roadside props */
  props: Record<RoadsideSpriteKind, HTMLCanvasElement>;
  /** Alternate looks for some props (buildings), picked by RoadsideSprite.variant */
  propVariants: Partial<Record<RoadsideSpriteKind, HTMLCanvasElement[]>>;
  /** Lit-window glow for buildings, same indices as propVariants: drawn over them additively at night */
  propGlow: Partial<Record<RoadsideSpriteKind, HTMLCanvasElement[]>>;
  /** Music pickups */
  pickups: Record<CollectibleKind, HTMLCanvasElement>;
}
