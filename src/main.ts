import './style.css';
import {
  buildPaintedCarSpriteSet,
  CAR_CANVAS_HEIGHT,
  CAR_CANVAS_WIDTH,
  PLAYER_CAR_PAINTS,
  type CarSpriteSet,
  type PlayerCarPaint,
} from './assets/carSprite';
import { buildPaintedCrashSpriteSet, type CrashSpriteSet } from './assets/heroCarCrashSprite';
import { loadRoadster } from './assets/roadsterSprite';
import { PLAYER_CARS, type PlayerCarArt, type PlayerCarId } from './assets/playerCars';
import { buildSpriteAtlas } from './assets/sprites';
import { startLoadingScreen } from './assets/loadingScreen';
import { loadMenuArt, menuView } from './menu/menuArt';
import { createCarSelectScreen, type CarSelectScreen } from './carSelectScreen';
import { createCharacterSelectScreen, type CharacterSelectScreen } from './characterSelectScreen';
import { DRIVERS, driverView, loadDrivers } from './menu/drivers';
import { readyDriverCam } from './engine/driverCam';
import { announceDrivers, driverChosen, driverSetsOff, introduceDriver } from './engine/driverVoices';
import { createCourseSelectScreen, type CourseSelectScreen } from './courseSelectScreen';
import {
  arcadeCourseKm,
  courseById,
  regradeCourseRecords,
  loadCourseRecords,
  saveCourseRecord,
  type ArcadeCourseDef,
  type ArcadeCourseId,
} from './engine/arcadeCourses';
import { createGuide } from './guide';
import {
  createMainMenuController,
  hitTestMainMenu,
  type MainMenuController,
} from './menuScreen';
import { createOptionsScreen, type OptionItem, type OptionsScreen } from './optionsScreen';
import {
  BASE_SCREEN_WIDTH,
  MAX_SCREEN_WIDTH,
  ACCEL,
  BAR_PULSE_DECAY,
  BEAT_PULSE_DECAY,
  BOOST_ACCEL,
  BOOST_MAX_SPEED,
  BOOST_TOP,
  BRAKING,
  CAMERA_DEPTH,
  CENTRIFUGAL_FORCE,
  COUNTDOWN_SECONDS,
  DECEL,
  DRIFT_BRAKE_BREAKOUT_MAX,
  DRIFT_BRAKE_KICK_TIME,
  DRIFT_BRAKE_SWAP_GRACE,
  DRIFT_BRAKE_TAP_WINDOW,
  DRIFT_COAST_STRAIGHTEN_TIME,
  DRIFT_KICK_MAX_HOLD,
  DRIFT_KICK_WINDOW,
  DRIFT_LINK_WINDOW,
  driftChargeRate,
  DRIFT_ENTRY_STEER,
  DRIFT_GROOVE,
  DRIFT_LEVELS,
  DRIFT_MAX_ANGLE,
  DRIFT_PROFILE,
  DRIFT_STRAIGHTEN_DROP,
  DRIFT_STRAIGHTEN_STEER,
  DRIFT_STRAIGHTEN_THROTTLE,
  driftCentrifugalMult,
  driftCurveMatch,
  driftLine,
  driftTargetAngle,
  gripCentrifugal,
  gripSteerScale,
  GRIP_UNDERSTEER_CURVE,
  GRIP_YAW_SCALE,
  driftLevel,
  DRIFT_DRAG,
  DRIFT_MIN_SPEED_RATIO,
  FINISH_HOLD_SECONDS,
  FIXED_DT,
  FORK_SEPARATION,
  INTRO_BURNOUT_SECONDS,
  introBurnoutPose,
  MAX_SPEED,
  OFF_ROAD_DECEL,
  OFF_ROAD_LIMIT,
  PLAYER_Z,
  playerCarPlacement,
  SCREEN_HEIGHT,
  SCREEN_WIDTH,
  SEGMENT_LENGTH,
  setViewportMetrics,
  STEER_SPEED,
  streakVanishingPoint,
  TITLE_CARD_DURATION,
  TITLE_CARD_REVEAL_AT,
  TITLE_CARD_SWAP_AT,
  TITLE_CARD_WARM,
} from './engine/constants';
import { computeAutopilot } from './engine/autopilot';
import { HYPER_TIER, resetScore, scoreDrift, tierMultiplier, updateScore } from './engine/score';
import {
  clockAfterCheckpoint,
  courseCompletionRatio,
  finishRoutesOf,
  PAR_TRACE_STEP,
  goldDelta,
  medalFor,
  parFor,
  parResult,
  stageTime,
  type TrackPar,
  goldFor,
  kmToGo,
} from './engine/par';
import {
  cancelQueuedRouteCallout,
  playApexClipSfx,
  playBeatLineSfx,
  playCheckpointExtend,
  playCountdownTick,
  playEngineCut,
  playNearMissSfx,
  playPerfectBoostSfx,
  playPickupSfx,
  playRouteCallout,
  playSkidSwapBackfire,
  playSplashSfx,
  playTierUpSfx,
  playTimeOver,
  playTimeRescue,
  playVocalCallout,
  preloadRouteVocals,
  isVocalPlaying,
  holdAudio,
  preloadVocals,
  silenceCarAudio,
  updateCarAudio,
} from './engine/sfx';
import { collectPickups } from './engine/pickups';
import { newTrafficPlan, spawnTraffic, updateTraffic } from './engine/traffic';
import { MicBeat } from './engine/beat';
import { BeatClock } from './engine/beatClock';
import { LOCAL_SONGS, LocalTrackPlayer } from './engine/localMusic';
import { MenuMusic } from './engine/menuMusic';
import { fetchTempo, type SongTempo } from './spotify/tempo';
import { hasAllScopes } from './spotify/auth';
import { createConnectScreen } from './spotify/connectScreen';
import { createMusicSelectScreen } from './musicSelectScreen';
import { createRouteScreen } from './routeScreen';
import { TouchControls, setUpControlsToggle, setUpFullscreen, type TouchMode } from './touchControls';
import { PadUi } from './padUi';
import { MusicSelect } from './spotify/musicSelect';
import { SpotifyNowPlaying } from './spotify/nowPlaying';
import { BIOME_LIGHTING, choicesTo, forkOffset, isOffRoad, nextRouteId, ROUTE_NAMES } from './engine/route';
import { checkNearMiss, checkTrafficCollisions, computeCrashPose, computeSlipstream, DIVIDER_HALF_WIDTH, hitDivider, updateCrash } from './engine/collision';
import { beatOffset, extendBoost, rateBeat, startBoost } from './engine/boost';
import { resetRoadBeats, updateRoadBeats } from './engine/roadBeats';
import type { Impact } from './engine/collision';
import { IS_APP, devSwitch, setUpApp } from './app';
import { START_LINE_SEGMENT } from './engine/course';
import { FrameStats } from './engine/frameStats';
import { InputController } from './engine/input';
import { clamp } from './engine/projection';
import { playerCarPose } from './engine/carPose';
import { updateWheels, wheelsBiting } from './engine/wheels';
import { updateCameraFov } from './engine/cameraFov';
import { FramePacer } from './engine/framePacer';
import { renderFrame } from './engine/renderer';
import { PixiContext } from './engine/pixiContext';
import { courseKm, generateCourse, type SongShape } from './engine/courseGen';
import { routeMapFor } from './engine/routeMap';
import { railLimit, throughFalls } from './engine/tunnel';
import { RESULTS_AT, RESULTS_IN, RESULTS_OUT, RESULT_CUES, LAUNCH_AT, finishPace, raceOver } from './engine/finish';
import { TWINKLE_AFTER } from './engine/finishFx';
import { menuTone } from './menu/menuButtons';
import { resultsShut } from './menu/results';
import { createResultsScreen } from './resultsScreen';
import { runInSlices, runNow } from './engine/slices';
import { buildArcadeCourseTrack, buildDemoTrack, buildRoad, setParFinish } from './engine/track';
import type { GameState,
  RaceLog, InputState, RouteId, SpriteAtlas, TimerMode, Track } from './types';

/** Max micro-time rescue seconds earnable per stage from vinyls & perfect beat boosts */
const STAGE_RESCUE_CAP = 4.0;
const VINYL_TIME_RESCUE = 0.5;
const PERFECT_BEAT_TIME_RESCUE = 1.0;

/** Boost seconds for a near miss, and extra for each one before it in the chain (up to a limit) */
const NEAR_MISS_BOOST = 0.35;
const NEAR_MISS_BOOST_PER_LINK = 0.1;
const WEAVE_CHAIN_MAX = 5;
/** Another near miss within this long (seconds) carries the chain on */
const WEAVE_CHAIN_WINDOW = 3;
/** Extra boost time for each PERFECT release in a row, and how many count */
const PERFECT_STREAK_BONUS = 0.15;
const PERFECT_STREAK_MAX = 4;

function awardTimeRescue(state: GameState, rawSeconds: number, label: string): void {
  if (
    state.timerMode !== 'arcade' ||
    state.autopilot ||
    state.phase !== 'racing' ||
    state.timeRemaining <= 0
  ) {
    return;
  }
  const room = Math.max(0, STAGE_RESCUE_CAP - state.stageRescueEarned);
  const gain = Math.min(rawSeconds, room);
  if (gain <= 0.01) return;
  state.timeRemaining += gain;
  state.stageRescueEarned += gain;
  state.timeBonusAge = 0;
  state.timeBonusText = label;
}

/** AUDIO DELAY choices in Options (milliseconds) */
const AUDIO_DELAYS_MS: readonly number[] = [0, 50, 100, 150, 200, 250];

async function bootstrap(): Promise<void> {
  const canvas = document.getElementById('game-canvas') as HTMLCanvasElement | null;
  const bezel = document.querySelector<HTMLElement>('.crt-bezel');
  if (!canvas) {
    throw new Error('Missing #game-canvas element');
  }

  const RESOLUTION_SCALES = { high: 1, low: 0.5 } as const;
  let resolution: keyof typeof RESOLUTION_SCALES = 'high';

  // Drawn on the GPU with PixiJS, through a Canvas-2D-style context (see pixiContext.ts)
  const ctx = await PixiContext.create(canvas, RESOLUTION_SCALES[resolution]);

  /** Resize the backing store; the game keeps drawing at 540px vertical with dynamic Hor+ ultrawide width. */
  const applyResolution = (): void => {
    ctx.setResolution(menuSharpness || RESOLUTION_SCALES[resolution]);
  };
  /**
   * The menus are drawn at the screen's own sharpness, up to twice the race's (0: racing).
   * In half steps, so the width always comes out as whole pixels.
   */
  let menuSharpness = 0;
  const sharpenMenus = (on: boolean): void => {
    const scale = ((canvas.clientWidth || BASE_SCREEN_WIDTH) * (window.devicePixelRatio || 1)) / SCREEN_WIDTH;
    menuSharpness = on ? Math.max(1, Math.min(2, Math.ceil(scale * 2 - 0.05) / 2)) : 0;
    applyResolution();
  };
  // Hidden CSS probe to read real OS safe-area insets (Pixel camera hole-punch & gesture bar) in px
  const safeProbe = document.createElement('div');
  safeProbe.style.cssText =
    'position:fixed;inset:0;pointer-events:none;visibility:hidden;z-index:-1;' +
    'padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px);';
  document.body.appendChild(safeProbe);

  ctx.setArcadePixels(localStorage.getItem('beatRacer.arcadePixels') === '1');
  ctx.setCrt(localStorage.getItem('beatRacer.crt') === '1');

  /**
   * Arcade pixels: picks how many rows of them there are (about 270), so each covers a whole
   * number of the screen's own pixels and they fill the height, and sizes the canvas to match.
   * Returns the game's width, and the sliver left over at the canvas's left and top (CSS pixels).
   */
  const fitArcadePixels = (): { width: number; left: number; top: number } | null => {
    const style = canvas.style;
    if (!bezel || !ctx.arcadePixels) {
      style.position = style.left = style.top = style.width = style.height = '';
      return null;
    }
    const dpr = window.devicePixelRatio || 1;
    const boxW = bezel.clientWidth * dpr;
    const boxH = bezel.clientHeight * dpr;
    const zoom = Math.max(1, Math.round(boxH / (SCREEN_HEIGHT / 2)));
    const rows = Math.max(1, Math.floor(boxH / zoom + 0.01));
    const scale = (rows * zoom) / SCREEN_HEIGHT; // screen pixels per game unit
    const width = Math.max(BASE_SCREEN_WIDTH, Math.min(MAX_SCREEN_WIDTH, Math.floor(boxW / scale / 2 + 0.01) * 2));
    const w = Math.round(width * scale);
    const h = rows * zoom;
    // Start on a whole screen pixel, wherever the bezel itself landed
    const box = bezel.getBoundingClientRect();
    const snap = (edge: number, gap: number): number => Math.round(edge * dpr + gap / 2) / dpr - edge;
    const left = snap(box.left + bezel.clientLeft, boxW - w);
    const top = snap(box.top + bezel.clientTop, boxH - h);
    style.position = 'absolute';
    style.left = `${left}px`;
    style.top = `${top}px`;
    style.width = `${w / dpr}px`;
    style.height = `${h / dpr}px`;
    ctx.setArcadeGrid(rows, zoom);
    return { width, left, top };
  };

  const syncDisplaySize = (): void => {
    const fit = fitArcadePixels();
    const cssW = canvas.clientWidth || BASE_SCREEN_WIDTH;
    const cssH = canvas.clientHeight || SCREEN_HEIGHT;
    const aspect = cssW / Math.max(1, cssH);
    // Expand Hor+ logical width cleanly on ultrawide displays (>16:9), keeping height fixed at 540px
    const targetW = fit
      ? fit.width
      : aspect > 16 / 9 + 0.02
        ? Math.round((SCREEN_HEIGHT * aspect) / 2) * 2
        : BASE_SCREEN_WIDTH;
    const cs = getComputedStyle(safeProbe);
    const toLogical = SCREEN_HEIGHT / Math.max(1, cssH);
    const safeL = Math.max(0, parseFloat(cs.paddingLeft || '0') - (fit?.left ?? 0)) * toLogical;
    const safeR = Math.max(0, parseFloat(cs.paddingRight || '0') - (fit?.left ?? 0)) * toLogical;
    const safeT = Math.max(0, parseFloat(cs.paddingTop || '0') - (fit?.top ?? 0)) * toLogical;
    const safeB = Math.max(0, parseFloat(cs.paddingBottom || '0') - (fit?.top ?? 0)) * toLogical;
    setViewportMetrics(targetW, safeL, safeR, safeT, safeB);
    ctx.setViewportWidth(SCREEN_WIDTH);
    ctx.setDisplaySize(cssW, window.devicePixelRatio || 1);
  };
  syncDisplaySize();
  // (The probe's content box changes with the safe-area insets, which can arrive after the resize)
  const sizeObserver = new ResizeObserver(syncDisplaySize);
  sizeObserver.observe(canvas);
  if (bezel) sizeObserver.observe(bezel);
  sizeObserver.observe(safeProbe);
  // Going in or out of full screen animates through several sizes: once it has settled, undo
  // any scroll it left behind, measure again and rebuild the drawing surface at the final size
  let settleTimer = 0;
  const settleDisplay = (): void => {
    clearTimeout(settleTimer);
    settleTimer = window.setTimeout(() => {
      window.scrollTo(0, 0);
      for (const el of [document.body, document.querySelector('.arcade-shell'), bezel]) el?.scrollTo(0, 0);
      syncDisplaySize();
      ctx.rebuildOutput();
    }, 250);
  };
  for (const type of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(type, settleDisplay);
  window.addEventListener('resize', settleDisplay);
  window.addEventListener('orientationchange', settleDisplay);
  window.visualViewport?.addEventListener('resize', syncDisplaySize);
  matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`).addEventListener('change', syncDisplaySize);

  // Loading screen while the sprites and course are built (each step gets a frame to paint first)
  const loading = startLoadingScreen(bezel ?? document.body);
  const nextFrame = (): Promise<void> => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));
  await loading.ready;
  loading.setProgress(0.15);
  await nextFrame();
  const menuArtReady = loadMenuArt();
  const sprites = await buildSpriteAtlas((done) => loading.setProgress(0.15 + done * 0.5));
  // Keep factory player car & 3D crash canvases unpacked so runtime paint selection can recolor them cleanly
  const beatCar: PlayerCarArt = { car: sprites.car, roll: sprites.carCrash, flip: sprites.carCrashFlip };
  const carArt = new Map<PlayerCarId, PlayerCarArt>([['beat', beatCar]]);
  // The convertible is only fetched once it's wanted, so it doesn't slow the start
  let roadsterLoading: Promise<void> | null = null;
  const fetchRoadster = (): Promise<void> => {
    roadsterLoading ??= loadRoadster().then(
      (art) => void carArt.set('roadster', art),
      (error) => {
        console.warn('Could not load the convertible', error);
        roadsterLoading = null; // (so it can be tried again)
      },
    );
    return roadsterLoading;
  };
  const paintedCars = new Map<CarSpriteSet, Map<string, CarSpriteSet>>();
  const paintedCrashes = new Map<CrashSpriteSet, Map<string, CrashSpriteSet>>();
  /** `build`'s painted version of `base`, made once */
  const painted = <T>(
    cache: Map<T, Map<string, T>>,
    base: T,
    paint: PlayerCarPaint,
    build: (base: T, paint: PlayerCarPaint) => T,
  ): T => {
    let byPaint = cache.get(base);
    if (!byPaint) cache.set(base, (byPaint = new Map()));
    let set = byPaint.get(paint.id);
    if (!set) byPaint.set(paint.id, (set = build(base, paint)));
    return set;
  };
  /** The car's sprites (null until its art has loaded) */
  const getPlayerCarSprites = (carId: PlayerCarId, paint: PlayerCarPaint): CarSpriteSet | null => {
    const art = carArt.get(carId);
    return art ? painted(paintedCars, art.car, paint, buildPaintedCarSpriteSet) : null;
  };
  let activeCar: PlayerCarId =
    PLAYER_CARS.find((c) => c.id === localStorage.getItem('beatRacer.car'))?.id ?? PLAYER_CARS[0].id;
  if (activeCar === 'roadster') await fetchRoadster();
  if (!carArt.has(activeCar)) activeCar = 'beat';
  const savedPaintId = localStorage.getItem('beatRacer.carPaint') ?? PLAYER_CAR_PAINTS[0].id;
  let activePaint =
    PLAYER_CAR_PAINTS.find((p) => p.id === savedPaintId) ?? PLAYER_CAR_PAINTS[0];
  const syncPlayerCar = (): void => {
    const art = carArt.get(activeCar);
    const car = getPlayerCarSprites(activeCar, activePaint);
    if (!art || !car) return;
    sprites.car = car;
    sprites.carCrash = painted(paintedCrashes, art.roll, activePaint, buildPaintedCrashSpriteSet);
    sprites.carCrashFlip = painted(paintedCrashes, art.flip, activePaint, buildPaintedCrashSpriteSet);
  };
  const applyPlayerCar = (carId: PlayerCarId, paint: PlayerCarPaint): void => {
    activeCar = carId;
    activePaint = paint;
    localStorage.setItem('beatRacer.car', carId);
    localStorage.setItem('beatRacer.carPaint', paint.id);
    if (carArt.has(carId)) syncPlayerCar();
    else void fetchRoadster().then(syncPlayerCar);
  };
  syncPlayerCar();
  menuView.car = activeCar;
  menuView.paint = activePaint;
  menuView.rear = (car) => getPlayerCarSprites(car, activePaint);
  driverView.id = DRIVERS.find((d) => d.id === localStorage.getItem('beatRacer.driver'))?.id ?? DRIVERS[0].id;
  await menuArtReady;
  // (Nothing waits for these: they're first seen on CHARACTER SELECT or setting off)
  void loadDrivers().then(readyDriverCam);

  // Most sprites onto a few shared GPU pages so they draw in long batches (backdrop layers
  // stay separate: they're also copied into offscreen canvases for beat RGB split/glitch)
  ctx.packImages(
    sprites,
    new Set<unknown>([
      sprites.mountains,
      sprites.hills,
      sprites.backdrops,
      ...[...carArt.values()].flatMap((art) => Object.values(art)),
      sprites.car,
      sprites.carCrash,
      sprites.carCrashFlip,
    ]),
  );
  loading.setProgress(0.7);
  await nextFrame();
  // The hand-made course, used when no song was picked; song courses replace it per race
  const defaultTrack = buildDemoTrack();
  loading.setProgress(1);
  await loading.finish();
  let track = defaultTrack;

  const savedTimerMode: TimerMode =
    localStorage.getItem('beatRacer.timerMode') === 'free' ? 'free' : 'arcade';
  // How late you hear the music (Bluetooth headphones can be 100-250 ms): beats wait for it
  const savedDelay = Number(localStorage.getItem('beatRacer.audioDelay'));
  let audioDelay = AUDIO_DELAYS_MS.includes(savedDelay) ? savedDelay / 1000 : 0;
  let performanceMode = localStorage.getItem('beatRacer.perfMode') === '1';

  const state: GameState = {
    routeId: 'trunk',
    forkChoice: 'right',
    forkLocked: false,
    fogMix: 0,
    position: 0,
    playerX: 0,
    lateralVelocity: 0,
    speed: 0,
    steerAmount: 0,
    driftDir: 0,
    driftAngle: 0,
    driftByBrake: false,
    brakeTapAge: 99,
    brakeWasHeld: false,
    brakeHoldTime: 0,
    driftAge: 0,
    brakeKickAge: 99,
    driftButtonSpent: false,
    driftLinkAge: 99,
    driftLinkDir: 0,
    driftLinkChain: 0,
    brakeExitArmed: false,
    driftPeakThrottle: 0,
    driftCenterCoastTime: 0,
    driftDepth: 0,
    driftChain: 0,
    driftBackfireAge: 99,
    cameraRoll: 0,
    cameraZoom: 1,
    cameraFov: 0,
    cameraFovSpeed: 0,
    nearMissAge: 99,
    weaveChain: 0,
    nearMissSide: 0,
    apexClipAge: 99,
    apexCooldown: 0,
    slipstream: 0,
    perfectBoostAge: 99,
    driftCalloutText: '',
    driftCalloutKind: 'chain',
    driftCalloutAge: 99,
    visualYaw: 0,
    visualYawVel: 0,
    carFrame: 0,
    carFrameLast: 0,
    carFrameAt: -1,
    wheelTurn: [0, 0],
    wheelRate: [0, 0],
    wheelBrakeTime: 0,
    frameTime: FIXED_DT,
    driftCharge: 0,
    boostTimer: 0,
    boostDuration: 0,
    boostTop: 1,
    beatPeriod: 0,
    roadBeats: [],
    beatLines: 0,
    roadBeatLast: -Infinity,
    roadBeatPace: MAX_SPEED,
    stripeBumpAge: Infinity,
    stripeBumpSize: 0,
    perfectStreak: 0,
    crash: null,
    ghostTimer: 0,
    bumpCooldown: 0,
    shake: 0,
    isBraking: false,
    traffic: [],
    trafficPlan: newTrafficPlan(),
    score: 0,
    boostTier: 0,
    groove: 0,
    grooveIdle: 0,
    collected: new Set<number>(),
    pickupCount: 0,
    pickupStreak: 0,
    pickupCheckedTo: 0,
    superTimer: 0,
    superAge: 99,
    lastPickupAge: 99,
    lastPickupPoints: 0,
    lastPickupKind: 'note',
    lightStreaks: [],
    particles: [],
    skidMarks: [],
    skyOffset: 0,
    mountainOffset: 0,
    hillOffset: 0,
    time: 0,
    skyProgress: 0,
    fps: 60,
    frameReport: null,
    phase: 'countdown',
    gameMode: 'outrun',
    activeCourseId: null,
    nextCheckpointIdx: 0,
    newBestRecord: false,
    phaseTime: 0,
    finishAge: 0,
    finishLaunch: null,
    finishLeave: null,
    raceLog: newRaceLog(),
    raceTime: 0,
    timerMode: savedTimerMode,
    timeRemaining: stageTime(track, 'trunk'),
    stageRescueEarned: 0,
    timeBonusAge: 99,
    timeBonusText: '',
    checkpointBanner: null,
    timeoutStopped: false,
    timeoutCompletion: 0,
    parResult: null,
    parSplit: null,
    parSplitAge: 99,
    startScreen: null,
    titleCard: null,
    runCount: 0,
    showMap: false,
    paused: false,
    menuIndex: 0,
    hudDrawerHidden: false,
    hudDrawerHideT: 0,
    sceneryBounce: false,
    forceNight: false,
    forceRain: false,
    beatPulse: 0,
    beatCount: 0,
    beatIndex: 0,
    beatPhase: 0,
    beatSynced: false,
    barPulse: 0,
    barCount: 0,
    beatLabel: '',
    streakBurst: 0,
    micStatus: 'off',
    select: null,
    music: {
      status: 'not-configured',
      title: '',
      artist: '',
      cover: null,
      progress: 0,
      changedAge: 99,
      visible: true,
      hint: '',
      hintAge: 99,
    },
    micLevel: 0,
    micGate: 0,
    autopilot: true,
    touchControls: false,
    pad: null,
  };
  const coarsePointer = matchMedia('(pointer: coarse)');

  spawnTraffic(state, track);
  preloadVocals();
  const mic = new MicBeat();
  const clock = new BeatClock();
  /** Super-mode fallback beat when there's nothing to follow */
  const FALLBACK_BPM = 120;
  /** Seconds without a mic beat before the fallback may take over */
  const FALLBACK_AFTER = 2;
  let fallbackPhase = 0.999;
  let lastMicBeatAt = -Infinity;
  // Which song the beat clock's tempo belongs to
  let tempoTrackId = '';
  const spotify = new SpotifyNowPlaying();
  const spotifyReady = spotify.start();
  const localMusic = new LocalTrackPlayer();
  const menuMusic = new MenuMusic();
  const musicSelect = new MusicSelect(LOCAL_SONGS, localMusic.song.id);
  /** PLAY pressed and the song is being started (Spotify takes a moment) */
  let startingSong = false;
  let lastCountdownSpoken = 0;
  /** Where the car was last frame, to hear it go through a waterfall */
  let splashFrom = 0;
  let launchCalloutDone = false;
  let forkWarnedRoute: RouteId | null = null;
  /** "Fork ahead" is called this many segments before the road splits (2 seconds flat out) */
  const FORK_CALL_AHEAD = Math.round((2 * MAX_SPEED) / SEGMENT_LENGTH);
  let lowTimeSpoken = false;

  /** True while the title card is still covering the grid before the car slide-in reveal */
  const isTitleCardHolding = (): boolean =>
    state.titleCard !== null && state.titleCard.age < TITLE_CARD_REVEAL_AT;

  /** The course picked, or null on the open road */
  const courseInPlay = (): ArcadeCourseDef | null =>
    state.gameMode === 'courses' && state.activeCourseId ? courseById(state.activeCourseId) : null;

  /** Starts a song's title card over the current screen (music select or the route map) */
  const launchTitleCard = (info: {
    title: string;
    artist: string;
    cover: HTMLCanvasElement | null;
    coverUrl: string | null;
    bpm: number | null;
    durationMs: number;
  }): void => {
    const course = courseInPlay();
    state.titleCard = {
      age: 0,
      title: info.title,
      artist: info.artist,
      cover: info.cover,
      coverUrl: info.coverUrl,
      bpm: info.bpm,
      km: course ? arcadeCourseKm(course) : courseKm(info.durationMs),
      course: course?.id ?? null,
      song: null,
      ready: false,
      behind: null,
    };
    if (sfxEnabled) playTierUpSfx(false);
  };

  /** Starts a course's title card, racing to one of the game's own songs */
  const launchCourseCard = (course: ArcadeCourseDef): void => {
    state.titleCard = {
      age: 0,
      title: course.name,
      artist: course.subtitle,
      cover: localMusic.song.cover,
      coverUrl: null,
      bpm: localMusic.song.bpm,
      km: arcadeCourseKm(course),
      course: course.id,
      song: localMusic.song.title,
      ready: false,
      behind: null,
    };
    if (sfxEnabled) playTierUpSfx(false);
  };

  /** MUSIC SELECT: the game's own songs and, signed in to Spotify, yours */
  const openMusicSelect = (): void => {
    connectScreen?.hide();
    localMusic.stop();
    state.titleCard = null;
    resetToGrid(state);
    spawnTraffic(state, track);
    state.phase = 'select';
    musicSelect.open(spotifyEnabled && spotifyReadyToPick());
  };

  /** Roads already built for the game's own songs (the same every time) */
  const ownSongRoads = new Map<string, Track>();

  /** Builds the branching road for a song, a piece at a time: shaped by its tempo and mood, as long as it lasts */
  function* songRoad(shape: SongShape): Generator<void, Track> {
    const course = generateCourse(shape);
    yield;
    const road = yield* buildRoad(course);
    // PAR is the song: each finish goes where a very good run is when the song ends
    yield* findPar(road, state, sprites, course.raceSeconds);
    return road;
  }

  /**
   * Starts the chosen song (on your Spotify app, unless it's one of the game's own) and its
   * title card, then builds the road to race it on behind the card's closed shutters.
   */
  const confirmMusic = async (): Promise<void> => {
    const snap = musicSelect.selectedSnapshot();
    if (!snap || state.phase !== 'select' || state.titleCard || startingSong) return;
    const picked = snap.track;
    const own = LOCAL_SONGS.find((song) => song.id === picked.id);
    let features: SongTempo | null = null;
    if (own) {
      void spotify.hold(true);
      localMusic.choose(own.id);
      localMusic.start();
    } else {
      localMusic.stop();
      startingSong = true;
      const [played, found] = await Promise.all([
        musicSelect.confirm(snap),
        fetchTempo(picked.id).catch(() => null),
      ]);
      startingSong = false;
      if (!played) return;
      spotify.expect(picked);
      features = found;
    }
    const bpm = own?.bpm ?? features?.bpm ?? musicSelect.bpmOf(picked.id);
    // The beat clock can use the song's BPM straight away
    tempoTrackId = picked.id;
    clock.setSong(bpm);
    if (state.phase !== 'select') return;

    const course = courseInPlay();
    if (own && course) launchCourseCard(course);
    else {
      launchTitleCard({
        title: picked.title,
        artist: picked.artist,
        cover: musicSelect.coverOf(picked.coverUrl) ?? spotify.cover,
        coverUrl: picked.coverUrl,
        bpm,
        durationMs: picked.durationMs,
      });
    }
    const card = state.titleCard as GameState['titleCard'];
    if (!card) return;

    let road = course ? getArcadeCourseTrack(course) : ownSongRoads.get(picked.id);
    if (!road) {
      const shape: SongShape = {
        id: picked.id,
        durationMs: picked.durationMs,
        bpm,
        energy: own?.feel.energy ?? features?.energy ?? null,
        danceability: own?.feel.danceability ?? features?.danceability ?? null,
        valence: own?.feel.valence ?? features?.valence ?? null,
      };
      const built = await runInSlices(songRoad(shape), () => {
        if (state.titleCard !== card) return 'stop'; // left for the menu
        if (card.age < TITLE_CARD_SWAP_AT) return 0; // the shutters are still closing
        // Slow device, and the card has been up as long as usual: get on with it
        return card.age < TITLE_CARD_REVEAL_AT - 0.01 ? 11 : 24;
      });
      if (!built || state.titleCard !== card) return;
      if (own) ownSongRoads.set(own.id, built);
      road = built;
    }
    track = road;
    card.ready = true;
  };

  /** ROUTE MAP, before picking a song for the open road (every song's road has the same forks and goals) */
  const showRoutePreview = (): void => {
    track = defaultTrack;
    localMusic.stop();
    state.titleCard = null;
    resetToGrid(state);
    spawnTraffic(state, track);
    routeMapFor(track, sprites); // draw it now rather than on the first frame
    state.startScreen = { age: 0 };
    state.phase = 'countdown';
    state.phaseTime = -INTRO_BURNOUT_SECONDS;
  };

  /** On from the route map, to pick a song */
  const leaveRouteMap = (): void => {
    if (!state.startScreen || state.titleCard) return;
    state.startScreen = null;
    openStartScreen(false);
  };
  /** The same race again, from the grid */
  const raceAgain = (): void => {
    resetToGrid(state);
    spawnTraffic(state, track);
    state.phase = 'countdown';
    state.phaseTime = -INTRO_BURNOUT_SECONDS;
    if (localMusic.active) localMusic.start();
  };

  /** What to do once the results have cleared */
  let afterResults: (() => void) | null = null;
  const leaveResults = (next: () => void): void => {
    if (state.finishLeave !== null) return;
    state.finishLeave = 0;
    afterResults = next;
  };
  /** Fast-forwarding through the results (jumping to the end would draw it all for the first time in one frame) */
  let hurrying = false;
  /** Gets on with the finish: straight to the results, then quickly through them. False when there's nothing left to hurry */
  const hurryFinish = (): boolean => {
    const all = RESULTS_AT + RESULTS_IN;
    if (state.finishLeave !== null || state.finishAge >= all) return false;
    if (state.finishAge >= RESULTS_AT) hurrying = true;
    else if (state.finishAge > 0.5) state.finishAge = RESULTS_AT;
    return true;
  };
  /** From the results: the same race again, or another song for the open road */
  const goFromResults = (): void =>
    leaveResults(() => {
      if (state.phase === 'finished') state.runCount += 1;
      if (state.raceLog.again) raceAgain();
      else openStartScreen(false);
    });
  const backFromResults = (): void => leaveResults(() => (state.gameMode === 'courses' ? openCourseSelect() : openMainMenu()));

  /** The results' clock: their sounds, then out through the shutters to whatever's next */
  const runResults = (was: number, dt: number): void => {
    if (state.finishLeave !== null) {
      state.finishLeave += dt;
      if (state.finishLeave < RESULTS_OUT) return;
      afterResults?.();
      afterResults = null;
      // The shutters open on it (the grid needs a moment to get ready behind them)
      state.titleCard = {
        age: TITLE_CARD_REVEAL_AT - 0.001,
        title: '',
        artist: '',
        cover: null,
        coverUrl: null,
        bpm: null,
        km: 0,
        course: null,
        song: null,
        ready: true,
        behind: state.phase === 'countdown' ? 0 : 1,
      };
      return;
    }
    const now = state.finishAge;
    if (state.autopilot && now > RESULTS_AT + FINISH_HOLD_SECONDS) {
      leaveResults(() => {
        state.runCount += 1;
        raceAgain();
      });
      return;
    }
    if (!sfxEnabled || hurrying) return;
    const cue = (at: number): boolean => was < RESULTS_AT + at && now >= RESULTS_AT + at;
    if (state.finishLaunch !== null && cue(LAUNCH_AT + TWINKLE_AFTER - RESULTS_AT)) menuTone(2300, 3400, 0.3, 0.06);
    const c = RESULT_CUES;
    if (cue(0)) playTierUpSfx(false);
    const counting = now - RESULTS_AT - c.time;
    if (counting > 0 && counting < c.timeDone - c.time && Math.floor(now / 0.05) !== Math.floor(was / 0.05)) menuTone(900 + counting * 900, 1100, 0.03, 0.025);
    const made = state.phase === 'finished';
    if (cue(c.timeDone)) menuTone(made ? 1320 : 520, made ? 1760 : 260, 0.16, 0.08);
    state.raceLog.splits.forEach((_, i) => {
      if (cue(c.splits + i * c.split + 0.05)) menuTone(520 + i * 90, 700 + i * 90, 0.07, 0.05);
    });
    for (let i = 0; i < 6; i++) if (cue(c.stats + i * c.stat + 0.05)) menuTone(1000, 1200, 0.03, 0.03);
    const medal = state.parResult?.medal;
    if (medal && cue(c.medal + 0.1)) {
      if (medal === 'gold') playTierUpSfx(true);
      else playPerfectBoostSfx();
      playVocalCallout([medal === 'gold' ? 'awesome' : 'oh_yeah'], 'priority');
    }
  };

  const showHint = (text: string): void => {
    state.music.hint = text;
    state.music.hintAge = 0;
  };

  /** Sends you to Spotify sign-in (or says why it can't); `report` shows the reason */
  const connectSpotify = (report: (text: string) => void): void => {
    if (spotify.status === 'not-configured') {
      report('ADD VITE_SPOTIFY_CLIENT_ID TO .env.local');
    } else if (location.hostname === 'localhost') {
      // Spotify only accepts 127.0.0.1 (not "localhost") as a local redirect address
      report(`OPEN http://127.0.0.1:${location.port}/ FOR SPOTIFY`);
    } else if (spotify.signedIn) {
      // Signed in before music select existed: ask for the extra permissions
      report('RECONNECTING FOR MUSIC SELECT…');
      void spotify.reconnect();
    } else {
      report('CONNECTING TO SPOTIFY…');
      void spotify.connect();
    }
  };

  /** From MUSIC SELECT's message about it */
  const signInAgain = (): void => connectSpotify((text) => musicSelect.say(text));

  // Direct PixiJS canvas pointer interaction for the dashboard Main Menu (hover + click/tap)
  canvas.addEventListener('pointermove', (event) => {
    if (state.phase !== 'menu') {
      if (canvas.style.cursor) canvas.style.cursor = '';
      return;
    }
    const idx = hitTestMainMenu(canvas, event.clientX, event.clientY);
    canvas.style.cursor = idx >= 0 ? 'pointer' : '';
    if (idx >= 0) {
      menuController.setIndex(idx, false);
      state.menuIndex = menuController.index;
    }
  });
  canvas.addEventListener('pointerdown', (event) => {
    if (state.phase === 'menu') {
      const idx = hitTestMainMenu(canvas, event.clientX, event.clientY);
      if (idx >= 0) {
        event.preventDefault();
        event.stopPropagation();
        menuController.setIndex(idx, false);
        state.menuIndex = menuController.index;
        menuController.confirm();
      }
      return;
    }
  });

  // Tap or click anywhere while the title card is holding to carry on
  window.addEventListener('pointerdown', (event) => {
    if (
      (event.target as Element | null)?.closest(
        'button, a, input, .menu-overlay, .guide',
      )
    )
      return;
    if (state.titleCard && state.titleCard.age >= 0.75 && state.titleCard.age < TITLE_CARD_REVEAL_AT) {
      state.titleCard.age = TITLE_CARD_REVEAL_AT;
    }
  });

  const touchRoot = document.querySelector<HTMLElement>('.touch-controls');
  let optionsScreen: OptionsScreen | null = null;
  let carSelectScreen: CarSelectScreen | null = null;
  let characterSelectScreen: CharacterSelectScreen | null = null;
  let carSelectReturnPhase: GameState['phase'] | null = null;
  let courseSelectScreen: CourseSelectScreen | null = null;
  const arcadeCourseTrackCache = new Map<ArcadeCourseId, Track>();
  const getArcadeCourseTrack = (course: ArcadeCourseDef): Track => {
    let cached = arcadeCourseTrackCache.get(course.id);
    if (!cached) {
      cached = buildArcadeCourseTrack(course);
      computePar(cached, state, sprites, null);
      arcadeCourseTrackCache.set(course.id, cached);
    }
    return cached;
  };
  // Medals won when gold was easier to get: graded again from each course's best time, once
  regradeCourseRecords((id, time) => {
    const course = getArcadeCourseTrack(courseById(id));
    const par = course.par?.seconds.trunk;
    return par === undefined ? null : medalFor(course, time, par);
  });
  let savedCourseId = localStorage.getItem('beatRacer.lastCourse') ?? 'miamiSunrise';
  const controlsToggle = setUpControlsToggle(coarsePointer.matches, () => optionsScreen?.refresh());
  const fullscreenApi = setUpFullscreen(
    document.getElementById('fullscreen-button'),
    () => coarsePointer.matches,
    () => optionsScreen?.refresh(),
  );

  // SFX controls game sound effects only (engine, drift, boost, pickups, UI, announcer).
  // Spotify ON/OFF independently switches between Spotify and the built-in in-game soundtrack.
  let sfxEnabled = localStorage.getItem('beatRacer.sfx') !== '0';
  let spotifyEnabled =
    localStorage.getItem('beatRacer.music') === null
      ? spotify.status !== 'not-configured'
      : localStorage.getItem('beatRacer.music') === '1';
  localMusic.setMuted(false);
  let optionsReturnPhase: GameState['phase'] | null = null;

  const connectScreen = bezel
    ? createConnectScreen(bezel, {
        onConnect: () => connectSpotify(connectScreen!.setNote),
        onSkip: () => skipConnect(),
      })
    : null;
  const skipConnect = (): void => {
    connectScreen?.hide();
    if (state.phase === 'connect') openMusicSelect();
  };
  /** Back from music select without a song */
  const leaveMusicSelect = (): void => {
    if (state.gameMode === 'courses') openCourseSelect();
    else showRoutePreview();
  };
  const musicScreen = bezel
    ? createMusicSelectScreen(bezel, musicSelect, { onPlay: () => void confirmMusic(), onBack: leaveMusicSelect, onSignIn: signInAgain, isSfxEnabled: () => sfxEnabled })
    : null;
  const resultsScreen = bezel ? createResultsScreen(bezel, { onHurry: () => void hurryFinish(), onGo: goFromResults, onBack: backFromResults }) : null;
  const routeScreen = bezel ? createRouteScreen(bezel, { onGo: leaveRouteMap, onBack: () => openMainMenu() }) : null;
  /** Ready for SELECT MUSIC: signed in with every permission it needs */
  const spotifyReadyToPick = (): boolean => spotify.signedIn && hasAllScopes();

  /**
   * On to picking a song: MUSIC SELECT, or CONNECT SPOTIFY first if it's on but isn't ready.
   * Run again once a sign-in redirect is sorted (`recheck`).
   */
  const openStartScreen = (recheck: boolean): void => {
    if (recheck && state.phase !== 'connect') return;
    if (!spotifyEnabled || spotifyReadyToPick() || !connectScreen) {
      openMusicSelect();
      return;
    }
    localMusic.stop();
    resetToGrid(state);
    state.phase = 'connect';
    connectScreen.setConnectEnabled(spotify.status !== 'not-configured');
    connectScreen.setNote(
      spotify.status === 'not-configured'
        ? 'SPOTIFY ISN’T SET UP: ADD VITE_SPOTIFY_CLIENT_ID TO .env.local'
        : spotify.signedIn
          ? 'SIGN IN AGAIN TO LET THE GAME PICK SONGS'
          : '',
    );
    connectScreen.show();
  };

  const openMainMenu = (): void => {
    optionsScreen?.hide();
    carSelectScreen?.hide();
    characterSelectScreen?.hide();
    courseSelectScreen?.hide();
    connectScreen?.hide();
    guide?.hide();
    localMusic.stop();
    silenceCarAudio();
    state.titleCard = null;
    resetToGrid(state);
    state.startScreen = null;
    state.menuIndex = menuController.index;
    state.phase = 'menu';
  };

  const openCourseSelect = (): void => {
    if (!courseSelectScreen) return;
    canvas.style.cursor = '';
    optionsScreen?.hide();
    carSelectScreen?.hide();
    characterSelectScreen?.hide();
    connectScreen?.hide();
    guide?.hide();
    localMusic.stop();
    silenceCarAudio();
    state.titleCard = null;
    state.startScreen = null;
    state.gameMode = 'courses';
    resetToGrid(state);
    state.phase = 'courseSelect';
    courseSelectScreen.setCourseId(savedCourseId);
    courseSelectScreen.show();
  };

  const launchArcadeCourse = (course: ArcadeCourseDef): void => {
    courseSelectScreen?.hide();
    savedCourseId = course.id;
    localStorage.setItem('beatRacer.lastCourse', course.id);
    state.gameMode = 'courses';
    state.activeCourseId = course.id;
    track = getArcadeCourseTrack(course);
    openStartScreen(false);
  };

  const closeOptions = (): void => {
    optionsScreen?.hide();
    const backTo = optionsReturnPhase;
    optionsReturnPhase = null;
    if (backTo && backTo !== 'menu') {
      if (state.startScreen) {
        showRoutePreview();
        return;
      }
      if (backTo === 'select' || backTo === 'connect') {
        openStartScreen(false);
        return;
      }
      state.phase = backTo;
      return;
    }
    openMainMenu();
  };

  const guide = bezel ? createGuide(bezel) : null;

  const openOptions = (fromRace: boolean): void => {
    if (!optionsScreen) return;
    canvas.style.cursor = '';
    carSelectScreen?.hide();
    characterSelectScreen?.hide();
    courseSelectScreen?.hide();
    connectScreen?.hide();
    guide?.hide();
    optionsReturnPhase = fromRace && state.phase !== 'options' && state.phase !== 'characterSelect' ? state.phase : 'menu';
    if (!fromRace) resetToGrid(state);
    state.phase = 'options';
    optionsScreen.show();
  };

  const openCarSelect = (fromRace: boolean): void => {
    if (!carSelectScreen) return;
    canvas.style.cursor = '';
    optionsScreen?.hide();
    characterSelectScreen?.hide();
    courseSelectScreen?.hide();
    connectScreen?.hide();
    guide?.hide();
    carSelectReturnPhase = fromRace && state.phase !== 'carSelect' && state.phase !== 'characterSelect' ? state.phase : 'menu';
    if (!fromRace) resetToGrid(state);
    state.phase = 'carSelect';
    void fetchRoadster();
    carSelectScreen.show();
  };

  const closeCarSelect = (): void => {
    carSelectScreen?.hide();
    const backTo = carSelectReturnPhase;
    carSelectReturnPhase = null;
    if (backTo && backTo !== 'menu') {
      state.phase = backTo;
      return;
    }
    openMainMenu();
  };

  const openCharacterSelect = (): void => {
    if (!characterSelectScreen) return;
    canvas.style.cursor = '';
    guide?.hide();
    resetToGrid(state);
    driverView.at = state.time;
    state.phase = 'characterSelect';
    characterSelectScreen.show();
    if (sfxEnabled) announceDrivers();
  };

  const menuController: MainMenuController = createMainMenuController({
    onSelect: (action) => {
      canvas.style.cursor = '';
      if (action === 'outrun') {
        state.gameMode = 'outrun';
        state.activeCourseId = null;
        showRoutePreview();
      } else if (action === 'courses') {
        openCourseSelect();
      } else if (action === 'options') {
        openOptions(false);
      } else if (action === 'characterSelect') {
        openCharacterSelect();
      } else if (action === 'carSelect') {
        openCarSelect(false);
      }
    },
    isSfxEnabled: () => sfxEnabled,
  });

  courseSelectScreen = bezel
    ? createCourseSelectScreen(bezel, {
        now: () => state.time,
        details: (course) => {
          const road = getArcadeCourseTrack(course);
          return { track: road, gold: goldFor(road, state) };
        },
        onConfirm: (course) => launchArcadeCourse(course),
        onBack: () => openMainMenu(),
        isSfxEnabled: () => sfxEnabled,
      })
    : null;

  carSelectScreen = bezel
    ? createCarSelectScreen(bezel, activeCar, activePaint.id, {
        onSelect: (carId, paint) => {
          if (carId !== menuView.car) {
            menuView.carAt = state.time;
            const order = (id: PlayerCarId): number => PLAYER_CARS.findIndex((c) => c.id === id);
            menuView.carDir = order(carId) > order(menuView.car) ? 1 : -1;
          }
          if (paint !== menuView.paint) menuView.paintAt = state.time;
          menuView.car = carId;
          menuView.paint = paint;
          applyPlayerCar(carId, paint);
        },
        onConfirm: (carId, paint) => {
          applyPlayerCar(carId, paint);
          closeCarSelect();
        },
        onBack: () => closeCarSelect(),
        isSfxEnabled: () => sfxEnabled,
      })
    : null;

  characterSelectScreen = bezel
    ? createCharacterSelectScreen(bezel, driverView.id, {
        onSelect: (driver, direction) => {
          driverView.id = driver;
          driverView.at = state.time;
          driverView.dir = direction;
          localStorage.setItem('beatRacer.driver', driver);
          readyDriverCam();
          if (sfxEnabled) introduceDriver(driver);
        },
        onConfirm: (driver) => {
          if (sfxEnabled) driverChosen(driver);
          openMainMenu();
        },
        onBack: () => openMainMenu(),
        isSfxEnabled: () => sfxEnabled,
      })
    : null;

  optionsScreen = bezel
    ? createOptionsScreen(
        bezel,
        // (The app is always full screen and has no Spotify)
        ([
          {
            id: 'fullscreen',
            label: 'FULL SCREEN',
            about: 'FILL THE WHOLE SCREEN',
            get: () => fullscreenApi.isFullscreen(),
            set: (on) => fullscreenApi.setFullscreen(on),
            disabled: () => !fullscreenApi.supported,
          },
          {
            id: 'touchControls',
            label: 'ON SCREEN CONTROLS',
            about: 'BUTTONS TO DRIVE BY TOUCH',
            get: () => controlsToggle.isShown(),
            set: (on) => controlsToggle.setShown(on),
          },
          {
            id: 'music',
            label: 'SPOTIFY',
            about: 'RACE TO YOUR OWN SONGS',
            get: () => spotifyEnabled,
            set: (on) => {
              spotifyEnabled = on;
              localStorage.setItem('beatRacer.music', on ? '1' : '0');
              if (on) {
                // Hand music control over to Spotify immediately
                localMusic.stop();
              } else {
                // Switch straight to the built-in in-game soundtrack if actively in a race
                if (
                  !state.startScreen &&
                  (optionsReturnPhase === 'racing' ||
                    optionsReturnPhase === 'countdown' ||
                    optionsReturnPhase === 'finished')
                ) {
                  localMusic.start();
                }
              }
            },
          },
          {
            id: 'sfx',
            label: 'SFX',
            about: 'ENGINE, TYRES AND CRASHES',
            get: () => sfxEnabled,
            set: (on) => {
              sfxEnabled = on;
              localStorage.setItem('beatRacer.sfx', on ? '1' : '0');
              if (!on) silenceCarAudio();
            },
          },
          {
            id: 'audioDelay',
            label: 'AUDIO LAG',
            about: 'MILLISECONDS YOUR HEADPHONES ARE LATE',
            choices: AUDIO_DELAYS_MS.map(String),
            get: () => audioDelay > 0,
            set: () => {},
            getIndex: () => Math.max(0, AUDIO_DELAYS_MS.indexOf(Math.round(audioDelay * 1000))),
            setIndex: (index) => {
              const ms = AUDIO_DELAYS_MS[index] ?? 0;
              audioDelay = ms / 1000;
              localStorage.setItem('beatRacer.audioDelay', String(ms));
            },
          },
          {
            id: 'crt',
            label: 'CRT MODE',
            about: 'GLOW AND SCANLINES OF AN OLD TV',
            get: () => ctx.crtEnabled,
            set: (on) => {
              ctx.setCrt(on);
              localStorage.setItem('beatRacer.crt', on ? '1' : '0');
              autoQuality.manual = true;
            },
          },
          {
            id: 'arcadePixels',
            label: 'ARCADE PIXELS',
            about: 'BIG SQUARE PIXELS, AS IN 1986',
            get: () => ctx.arcadePixels,
            set: (on) => {
              ctx.setArcadePixels(on);
              syncDisplaySize();
              localStorage.setItem('beatRacer.arcadePixels', on ? '1' : '0');
            },
          },
          {
            id: 'timerMode',
            label: 'CHECKPOINT TIMER',
            about: 'RACE THE CLOCK, OR JUST DRIVE',
            onLabel: 'ARCADE',
            offLabel: 'FREE RUN',
            get: () => state.timerMode === 'arcade',
            set: (on) => {
              state.timerMode = on ? 'arcade' : 'free';
              localStorage.setItem('beatRacer.timerMode', state.timerMode);
            },
          },
          {
            id: 'performanceMode',
            label: 'PERFORMANCE MODE',
            about: 'LESS DETAIL IF THE GAME GETS SLOW',
            get: () => performanceMode,
            set: (on) => {
              performanceMode = on;
              localStorage.setItem('beatRacer.perfMode', on ? '1' : '0');
              autoQuality.manual = false;
              autoQuality.best = 0;
              autoQuality.slowSince = 0;
              autoQuality.fastSince = 0;
              autoQuality.raisedAt = -Infinity;
              if (!on) {
                setQualityStep(0);
              }
            },
          },
          {
            id: 'devServer',
            label: 'LOAD GAME FROM',
            about: 'FOR TESTING: THE MAC OR THIS PHONE',
            onLabel: 'MAC',
            offLabel: 'PHONE',
            get: () => devSwitch?.isOn() ?? false,
            set: (on) => devSwitch?.setOn(on),
          },
        ] as OptionItem[]).filter((o) => {
          if (o.id === 'devServer') return devSwitch !== undefined;
          return !IS_APP || (o.id !== 'fullscreen' && o.id !== 'music');
        }),
        {
          onConfirm: () => closeOptions(),
          onBack: () => closeOptions(),
          isSfxEnabled: () => sfxEnabled,
        },
      )
    : null;

  // Coming back from Spotify sign-in, finish token exchange directly; otherwise open the PixiJS dashboard Main Menu
  if (new URLSearchParams(location.search).has('code')) {
    state.phase = 'connect';
    connectScreen?.setNote('SIGNING IN…');
    connectScreen?.show();
  } else {
    openMainMenu();
  }
  void spotifyReady.then(() => {
    if (spotifyReadyToPick() && localStorage.getItem('beatRacer.music') === null) {
      spotifyEnabled = true;
      optionsScreen?.refresh();
    }
    openStartScreen(true);
  }).catch(() => {});

  document.getElementById('menu-button')?.addEventListener('click', (e) => {
    openMainMenu();
    (e.currentTarget as HTMLElement).blur();
  });
  document.getElementById('options-button')?.addEventListener('click', (e) => {
    if (state.phase === 'options') closeOptions();
    else openOptions(true);
    (e.currentTarget as HTMLElement).blur();
  });
  document.getElementById('car-select-button')?.addEventListener('click', (e) => {
    if (state.phase === 'carSelect') closeCarSelect();
    else openCarSelect(true);
    (e.currentTarget as HTMLElement).blur();
  });
  document.getElementById('guide-button')?.addEventListener('click', (e) => {
    guide?.toggle();
    (e.currentTarget as HTMLElement).blur(); // so Space / Enter keep driving and restarting
  });

  // Footer keys (and touch buttons) that are switches show filled while their option is on
  // No antialiasing on the simpler graphics path (phones and tablets): hide its controls
  if (!ctx.antialiasAvailable) {
    document.querySelectorAll<HTMLElement>('[data-key="aa"]').forEach((el) => (el.hidden = true));
  }
  const footerKeys = new Map<string, { els: Element[]; on: boolean }>();
  document.querySelectorAll('[data-key]').forEach((el) => {
    const key = el.getAttribute('data-key')!;
    if (!footerKeys.has(key)) footerKeys.set(key, { els: [], on: false });
    footerKeys.get(key)!.els.push(el);
  });
  // Its switches press the key they stand for
  document.querySelector('.controls-bar')?.addEventListener('click', (e) => {
    const button = (e.target as Element).closest<HTMLElement>('[data-code]');
    if (!button) return;
    input.press(button.dataset.code!);
    input.release(button.dataset.code!);
    button.blur();
  });
  const syncFooterKeys = (): void => {
    const now: Record<string, boolean> = {
      autopilot: state.autopilot,
      pause: state.paused,
      crt: ctx.crtEnabled,
      bloom: ctx.bloomEnabled,
      bounce: state.sceneryBounce,
      night: state.forceNight,
      rain: state.forceRain,
      aa: ctx.antialiasEnabled,
      menu: state.phase === 'menu',
      options: state.phase === 'options',
      carSelect: state.phase === 'carSelect',
      guide: guide?.isOpen() ?? false,
    };
    for (const [key, entry] of footerKeys) {
      if (key in now && entry.on !== now[key]) {
        entry.on = now[key];
        for (const el of entry.els) el.classList.toggle('on', entry.on);
      }
    }
  };

  // Set up once the touch controls are found (below); the callbacks only run after that
  let padUi: PadUi | null = null;
  /** The phase the race was paused in: leaving it (menu, options, restart) carries on */
  let pausedPhase = state.phase;
  const setPaused = (paused: boolean): void => {
    const racing = state.phase === 'racing' || (state.phase === 'timeout' && !state.timeoutStopped) || (state.phase === 'countdown' && !state.startScreen && !isTitleCardHolding());
    if (paused === state.paused || (paused && !racing)) return;
    state.paused = paused;
    pausedPhase = state.phase;
    holdAudio(paused);
    localMusic.hold(paused);
    if (!localMusic.active) void spotify.hold(paused);
  };
  const input = new InputController({
    onPadUi: (action) => {
      // B on the connect screen plays without music, as before
      if (action === 'back' && state.phase === 'connect') skipConnect();
      else padUi?.handle(action);
    },
    onToggleGuide: () => guide?.toggle(),
    onToggleMenu: () => {
      if (state.phase === 'menu') return;
      openMainMenu();
    },
    onToggleOptions: () => {
      if (state.phase === 'options') closeOptions();
      else openOptions(true);
    },
    onToggleCarSelect: () => {
      if (state.phase === 'carSelect') closeCarSelect();
      else openCarSelect(true);
    },
    onTogglePause: () => setPaused(!state.paused),
    onToggleAutopilot: () => {
      state.autopilot = !state.autopilot;
    },
    onToggleBloom: () => {
      ctx.setBloom(!ctx.bloomEnabled);
      autoQuality.manual = true;
      showHint(ctx.bloomEnabled ? 'BLOOM ON' : 'BLOOM OFF');
    },
    onToggleScanlines: () => {
      ctx.setCrt(!ctx.crtEnabled);
      localStorage.setItem('beatRacer.crt', ctx.crtEnabled ? '1' : '0');
      // Your choice from now on: automatic quality stops
      autoQuality.manual = true;
      optionsScreen?.refresh();
      showHint(ctx.crtEnabled ? 'CRT EFFECT ON' : 'CRT EFFECT OFF');
    },
    onToggleResolution: () => {
      resolution = resolution === 'high' ? 'low' : 'high';
      applyResolution();
      // Your choice from now on: automatic quality stops
      autoQuality.manual = true;
      showHint(resolution === 'high' ? 'HIGH RESOLUTION' : 'LOW RESOLUTION');
    },
    onToggleSceneryBounce: () => {
      state.sceneryBounce = !state.sceneryBounce;
      showHint(state.sceneryBounce ? 'SCENERY BOUNCE ON' : 'SCENERY BOUNCE OFF');
    },
    onToggleAntialias: () => {
      ctx.setAntialias(!ctx.antialiasEnabled);
      // Your choice from now on: automatic quality stops
      autoQuality.manual = true;
      showHint(ctx.antialiasEnabled ? 'ANTIALIASING ON' : 'ANTIALIASING OFF');
    },
    onToggleRain: () => {
      state.forceRain = !state.forceRain;
      showHint(state.forceRain ? 'RAIN ON' : 'RAIN OFF');
    },
    onToggleNight: () => {
      state.forceNight = !state.forceNight;
      showHint(state.forceNight ? 'FULL NIGHT ON' : 'FULL NIGHT OFF');
    },
    onToggleMap: () => {
      state.hudDrawerHidden = !state.hudDrawerHidden;
    },
    onToggleBeat: () => {
      void mic.toggle();
    },
    onTap: (shift) => {
      if (shift) {
        clock.clear();
        showHint('BEAT CLOCK RESET');
        return;
      }
      clock.tap(performance.now() / 1000);
      if (!clock.period) showHint('KEEP TAPPING ON THE BEAT');
    },
    onSpotify: (shift) => {
      if (IS_APP) return;
      if (shift) {
        spotify.disconnect();
        showHint('SPOTIFY DISCONNECTED');
      } else if (state.phase === 'connect') {
        connectSpotify((text) => connectScreen?.setNote(text));
      } else if (spotify.status === 'not-configured' || spotify.status === 'signed-out' || !hasAllScopes()) {
        connectSpotify(showHint);
      } else {
        state.music.visible = !state.music.visible;
      }
    },
    onRestart: () => {
      if (state.titleCard) {
        if (state.titleCard.age >= 0.75 && state.titleCard.age < TITLE_CARD_REVEAL_AT) {
          state.titleCard.age = TITLE_CARD_REVEAL_AT;
        }
        return;
      }
      if (state.phase === 'menu') {
        menuController.confirm();
        return;
      }
      if (state.phase === 'courseSelect') {
        courseSelectScreen?.confirm();
        return;
      }
      if (state.startScreen) {
        leaveRouteMap();
        return;
      }
      if (state.phase === 'options') {
        optionsScreen?.confirm();
        return;
      }
      if (state.phase === 'carSelect') {
        carSelectScreen?.confirm();
        return;
      }
      if (state.phase === 'characterSelect') {
        characterSelectScreen?.confirm();
        return;
      }
      if (state.phase === 'connect') {
        connectSpotify((text) => connectScreen?.setNote(text));
        return;
      }
      if (state.phase === 'select') {
        void confirmMusic();
        return;
      }
      if (state.phase === 'timeout' && !state.timeoutStopped) return;
      setPaused(false);
      if (raceOver(state)) {
        // (Out of time you'll want another go: no need to see it all first)
        const enough = state.phase === 'timeout' && state.finishAge > RESULTS_AT + RESULT_CUES.shut;
        if (enough || !hurryFinish()) goFromResults();
        return;
      }
      // The same race again, or with a Spotify song back to picking one
      if (courseInPlay() || localMusic.active) raceAgain();
      else openStartScreen(false);
    },
    onMenu: (direction) => {
      if (state.phase === 'menu') {
        if (direction === 'up' || direction === 'left') menuController.move(-1);
        else menuController.move(1);
        state.menuIndex = menuController.index;
        return;
      }
      if (state.phase === 'courseSelect') {
        if (direction === 'left' || direction === 'up') courseSelectScreen?.move(-1);
        else courseSelectScreen?.move(1);
        return;
      }
      if (state.phase === 'options') {
        if (direction === 'up') optionsScreen?.move(-1);
        else if (direction === 'down') optionsScreen?.move(1);
        else optionsScreen?.toggleSelected(direction === 'left' ? -1 : 1);
        return;
      }
      if (state.phase === 'carSelect') {
        if (direction === 'left') carSelectScreen?.switchCar(-1);
        else if (direction === 'right') carSelectScreen?.switchCar(1);
        else carSelectScreen?.move(direction === 'up' ? -1 : 1);
        return;
      }
      if (state.phase === 'characterSelect') {
        characterSelectScreen?.move(direction === 'left' || direction === 'up' ? -1 : 1);
        return;
      }
      if (state.phase !== 'select' || state.titleCard) return;
      if (direction === 'left') musicScreen?.move(-1);
      else if (direction === 'right') musicScreen?.move(1);
      else musicScreen?.switchList(direction === 'up' ? -1 : 1);
    },
    onMenuToggle: () => {
      if (state.titleCard) {
        if (state.titleCard.age >= 0.75 && state.titleCard.age < TITLE_CARD_REVEAL_AT) {
          state.titleCard.age = TITLE_CARD_REVEAL_AT;
        }
        return;
      }
      if (state.phase === 'menu') menuController.confirm();
      else if (state.phase === 'courseSelect') courseSelectScreen?.confirm();
      else if (state.phase === 'options') optionsScreen?.toggleSelected();
      else if (state.phase === 'carSelect') carSelectScreen?.confirm();
      else if (state.phase === 'characterSelect') characterSelectScreen?.confirm();
      else if (state.phase === 'select') {
        if (musicSelect.view().signIn) signInAgain();
        else void confirmMusic();
      } else if (state.startScreen) leaveRouteMap();
    },
    onBack: () => {
      if (state.titleCard) return;
      if (state.startScreen) {
        openMainMenu();
        return;
      }
      guide?.hide();
      if (state.phase === 'courseSelect') courseSelectScreen?.back();
      else if (state.phase === 'options') optionsScreen?.back();
      else if (state.phase === 'carSelect') carSelectScreen?.back();
      else if (state.phase === 'characterSelect') characterSelectScreen?.back();
      else if (state.phase === 'connect') skipConnect();
      else if (state.phase === 'select') leaveMusicSelect();
      else if (raceOver(state)) {
        if (state.finishAge < RESULTS_AT) hurryFinish();
        else backFromResults();
      }
    },
  });

  const touchControls = touchRoot && new TouchControls(touchRoot, input);
  /** Driving by touch: no controller, on the road and not paused */
  let touchDriving = false;
  const syncTouchControls = (): void => {
    state.touchControls = coarsePointer.matches && !input.hasGamepad;
    state.pad = input.padKind;
    const moving = state.phase === 'racing' || (state.phase === 'timeout' && !state.timeoutStopped);
    const onRoad = moving || (state.phase === 'countdown' && !state.startScreen && !isTitleCardHolding());
    let mode: TouchMode = '';
    if (state.touchControls) {
      if (state.paused) mode = 'pause';
      else if (onRoad) mode = controlsToggle.isShown() ? 'drive' : '';
    }
    touchDriving = mode === 'drive';
    if (touchRoot && touchRoot.dataset.phase !== state.phase) touchRoot.dataset.phase = state.phase;
    touchControls?.setMode(mode);
    input.setAutoGas(touchDriving && state.phase === 'racing');
    if (touchDriving) touchControls?.setCharge(state.driftCharge, driftLevel(state.driftCharge) > 0);
  };

  // Paused: a tap (or a click on the game) anywhere carries on
  window.addEventListener(
    'pointerdown',
    (event) => {
      if (!state.paused) return;
      const target = event.target as Element | null;
      if (target?.closest('.touch-controls button, .guide')) return;
      if (event.pointerType === 'mouse' && (event.button !== 0 || !target?.closest('.crt-bezel'))) return;
      event.preventDefault();
      event.stopPropagation();
      setPaused(false);
    },
    { capture: true },
  );
  void setUpApp(
    () => {
      if (state.phase === 'menu') return false;
      const onRoad = state.phase === 'racing' || state.phase === 'countdown' || (state.phase === 'timeout' && !state.timeoutStopped);
      // In a race the first press pauses, and the next one leaves
      if (onRoad && state.paused) openMainMenu();
      else if (onRoad && !state.startScreen) setPaused(true);
      else for (const type of ['keydown', 'keyup']) window.dispatchEvent(new KeyboardEvent(type, { code: 'Escape' }));
      return true;
    },
    () => setPaused(true),
  );
  padUi = new PadUi(input, touchRoot);

  /**
   * Automatic quality (only active when PERFORMANCE MODE is turned ON in Options):
   * steps down from full resolution + AA -> AA off -> low resolution when FPS stays below
   * AUTO_LOW_FPS, and steps back up after sustained full speed. When PERFORMANCE MODE is OFF
   * (default), full resolution and AA stay locked. Pressing L, C, R or X stops auto-stepping.
   */
  const AUTO_LOW_FPS = 50;
  const AUTO_DROP_AFTER = 1500;
  const AUTO_RETRY_AFTER = 20000;
  const QUALITY_STEPS = [
    { aa: true, resolution: 'high', hint: '' },
    { aa: false, resolution: 'high', hint: 'ANTIALIASING OFF FOR SMOOTHER FRAMES' },
    { aa: false, resolution: 'low', hint: 'LOW RESOLUTION FOR SMOOTHER FRAMES' },
  ] as const;
  const autoQuality = { manual: false, step: 0, best: 0, slowSince: 0, fastSince: 0, raisedAt: -Infinity };
  const setQualityStep = (step: number): void => {
    autoQuality.step = step;
    const q = QUALITY_STEPS[step];
    ctx.setAntialias(q.aa);
    resolution = q.resolution;
    applyResolution();
    if (q.hint) showHint(q.hint);
  };
  const updateAutoQuality = (now: number): void => {
    const q = autoQuality;
    // Only judge while Performance Mode is on and the race is on screen
    if (
      !performanceMode ||
      q.manual ||
      document.hidden ||
      state.phase === 'menu' ||
      state.phase === 'courseSelect' ||
      state.phase === 'connect' ||
      state.phase === 'options' ||
      state.phase === 'carSelect' ||
      state.phase === 'characterSelect'
    )
      return;
    const slow = state.fps < AUTO_LOW_FPS;
    q.slowSince = slow ? q.slowSince || now : 0;
    q.fastSince = slow ? 0 : q.fastSince || now;
    if (q.step < QUALITY_STEPS.length - 1 && q.slowSince && now - q.slowSince >= AUTO_DROP_AFTER) {
      // Just stepped up and it was still too slow: this is as good as it gets
      if (now - q.raisedAt < AUTO_RETRY_AFTER) q.best = q.step + 1;
      setQualityStep(q.step + 1);
      q.slowSince = 0;
      q.fastSince = 0;
    } else if (q.step > q.best && q.fastSince && now - q.fastSince >= AUTO_RETRY_AFTER) {
      setQualityStep(q.step - 1);
      q.raisedAt = now;
      q.slowSince = 0;
      q.fastSince = 0;
    }
  };

  let lastTimestamp = performance.now();
  let accumulator = 0;
  const pacer = new FramePacer();
  let fpsFrameCount = 0;
  let fpsLastSample = lastTimestamp;
  const frameStats = new FrameStats();
  // Time away from the game isn't a slow frame
  let wasHidden = false;
  document.addEventListener('visibilitychange', () => {
    wasHidden = true;
  });
  const recordFrame = (ms: number): void => {
    if (state.phase === 'countdown') {
      frameStats.reset();
      state.frameReport = null;
    } else if (state.phase === 'racing') {
      const segs = track.routes[state.routeId].segments;
      const seg = segs[Math.min(segs.length - 1, Math.floor(state.position / SEGMENT_LENGTH))];
      if (!state.paused && !wasHidden) frameStats.add(ms, seg.zoneName);
      state.frameReport = null;
    } else if (!state.frameReport && (state.phase === 'finished' || state.phase === 'timeout')) {
      state.frameReport = frameStats.report(`${canvas.width}x${canvas.height}${resolution === 'low' ? ' LOW RES' : ''}`);
    }
    wasHidden = false;
  };

  const MENU_PHASES: ReadonlySet<GameState['phase']> = new Set(['menu', 'courseSelect', 'options', 'carSelect', 'characterSelect', 'connect', 'select']);
  /** On a menu (not one opened over a race), with nothing else playing */
  const wantsMenuMusic = (): boolean => {
    const over = state.phase === 'options' ? optionsReturnPhase : state.phase === 'carSelect' ? carSelectReturnPhase : null;
    return (
      (MENU_PHASES.has(state.phase) || state.startScreen !== null) &&
      (!over || MENU_PHASES.has(over)) &&
      !state.titleCard &&
      !startingSong &&
      !localMusic.active &&
      spotify.status !== 'playing'
    );
  };
  const drawFrame = (): void => {
    sharpenMenus(MENU_PHASES.has(state.phase) || state.startScreen !== null || isTitleCardHolding() || resultsShut(state));
    renderFrame(ctx, track, state, sprites);
  };
  const frame = (now: number): void => {
    recordFrame(now - lastTimestamp);
    // (The first frame can be stamped a touch before the loop was started)
    const rawDt = Math.min(0.1, Math.max(0, now - lastTimestamp) / 1000);
    lastTimestamp = now;
    accumulator += pacer.steady(rawDt);
    state.frameTime += (Math.min(0.05, rawDt) - state.frameTime) * 0.1;

    fpsFrameCount += 1;
    const fpsElapsed = now - fpsLastSample;
    if (fpsElapsed >= 250) {
      state.fps = Math.round((fpsFrameCount * 1000) / fpsElapsed);
      fpsFrameCount = 0;
      fpsLastSample = now;
      updateAutoQuality(now);
    }

    // Smoothly animate bottom HUD tray (album card + next 2 splits) sliding down/up when B is toggled
    // (On a phone held sideways the driving controls are there instead)
    const trayTarget = state.hudDrawerHidden || (touchDriving && innerWidth > innerHeight) ? 1 : 0;
    const trayDiff = trayTarget - state.hudDrawerHideT;
    if (Math.abs(trayDiff) < 0.004) state.hudDrawerHideT = trayTarget;
    else state.hudDrawerHideT += trayDiff * Math.min(1, rawDt * 12);

    // Controller: read it once a frame (on the menus its d-pad and A / B drive the menu)
    // The controller cursor is always on over the connect screen's buttons
    padUi?.force(state.phase === 'connect', connectScreen?.first());
    input.pollGamepads(
      state.phase === 'menu' ||
        state.phase === 'courseSelect' ||
        state.phase === 'select' ||
        state.phase === 'options' ||
        state.phase === 'carSelect' ||
    state.phase === 'characterSelect' ||
        state.startScreen !== null ||
        isTitleCardHolding(),
      raceOver(state),
      padUi?.active ?? false,
    );

    // Paused: the same frame again and again, until Y or something else moves the game on
    if (state.paused && state.phase !== pausedPhase) setPaused(false);
    syncTouchControls();
    menuMusic.update(wantsMenuMusic(), rawDt, isVocalPlaying());
    if (state.paused) {
      accumulator = 0;
      drawFrame();
      syncFooterKeys();
      requestAnimationFrame(frame);
      return;
    }

    // Fill in the title card's cover if it finishes downloading mid-animation
    if (state.titleCard && !state.titleCard.cover) {
      state.titleCard.cover = musicSelect.coverOf(state.titleCard.coverUrl) ?? spotify.cover;
    }

    // (Browsing any menu with the arrows shouldn't take over from the demo driver)
    if (
      state.autopilot &&
      state.phase !== 'menu' &&
      state.phase !== 'courseSelect' &&
      state.phase !== 'select' &&
      state.phase !== 'connect' &&
      state.phase !== 'options' &&
      state.phase !== 'carSelect' &&
      state.phase !== 'characterSelect' &&
      input.hasDrivingInput()
    ) {
      state.autopilot = false;
    }

    // Any course raced without a par yet (the hand-made one): the par driver times it on the grid
    if (state.phase === 'countdown' && !state.startScreen && !track.par) {
      computePar(track, state, sprites, null);
      state.timeRemaining = stageTime(track, 'trunk');
    }

    const finishAgeWas = state.finishAge;
    // (A hair under a full step counts, or rounding could hold one back a frame)
    while (accumulator >= FIXED_DT - 1e-6) {
      const prevPhase = state.phase;
      const prevRouteId = state.routeId;
      const prevPickups = state.pickupCount;
      const prevTier = state.boostTier;
      const prevBoostTimer = state.boostTimer;
      const prevCrash = state.crash;
      const prevTimeRemaining = state.timeRemaining;
      const prevTimeoutStopped = state.timeoutStopped;
      const prevRescueEarned = state.stageRescueEarned;
      const prevCheckpointBanner = state.checkpointBanner;
      let pace = 1;
      if (state.phase === 'finished') pace = finishPace(state.finishAge);
      hurrying &&= raceOver(state) && state.finishAge < RESULTS_AT + RESULTS_IN;
      if (raceOver(state)) state.finishAge += FIXED_DT * (hurrying ? 8 : 1);
      if (state.phase === 'finished') {
        // (Back onto the road, if you crossed on the verge)
        const onRoad = clamp(state.playerX, -0.6, 0.6);
        state.playerX += (onRoad - state.playerX) * Math.min(1, FIXED_DT * 4);
      }
      if (state.phase === 'finished' && state.finishLaunch === null && state.finishAge >= LAUNCH_AT && state.finishAge < RESULTS_AT) {
        // The camera's stopped: away it goes
        state.finishLaunch = state.position + PLAYER_Z;
        state.boostTimer = state.boostDuration = 1.4;
        state.shake = Math.max(state.shake, 0.6);
        if (sfxEnabled) playPerfectBoostSfx();
      }
      stepSimulation(state, track, input.state, sprites, FIXED_DT * pace);
      if (state.phase !== 'countdown') lastCountdownSpoken = 0;
      if (state.phase !== 'racing') {
        launchCalloutDone = false;
        forkWarnedRoute = null;
        lowTimeSpoken = false;
        cancelQueuedRouteCallout();
      } else if (state.timeRemaining > 12) {
        lowTimeSpoken = false;
      }
      if (sfxEnabled) {
        // 3 - 2 - 1 countdown voice synced to the on-screen digits (after burnout arrival)
        if (state.phase === 'countdown' && !state.startScreen && !isTitleCardHolding() && state.phaseTime >= 0) {
          const digit = Math.ceil(COUNTDOWN_SECONDS - state.phaseTime);
          if (digit >= 1 && digit <= 3 && digit !== lastCountdownSpoken) {
            lastCountdownSpoken = digit;
            state.driftBackfireAge = 0;
            playVocalCallout(
              [digit === 3 ? 'count_3' : digit === 2 ? 'count_2' : 'count_1'],
              'force',
            );
          }
        }
        // GO! right as the race begins
        if (prevPhase === 'countdown' && state.phase === 'racing') {
          playVocalCallout(['count_go'], 'force');
        }
        // Arcade countdown urgency ticks during the final 10 seconds + low-time vocal warning
        if (
          state.phase === 'racing' &&
          !state.autopilot &&
          state.timerMode === 'arcade' &&
          state.timeRemaining > 0 &&
          state.timeRemaining <= 10
        ) {
          if (!lowTimeSpoken && prevTimeRemaining > 10) {
            lowTimeSpoken = true;
            playVocalCallout(['time_low'], 'priority');
          }
          if (Math.ceil(prevTimeRemaining) > Math.ceil(state.timeRemaining)) {
            playCountdownTick(Math.ceil(state.timeRemaining));
          }
        }
        // Engine power-down cut + "Time's up!" callout when countdown hits 0.0 (grace coast begins)
        if (prevPhase === 'racing' && state.phase === 'timeout') {
          playEngineCut();
          playVocalCallout(['time_up'], 'force');
        }
        // Time Over sting + "Game over!" callout once the coasting car rolls to a halt
        if (state.phase === 'timeout' && !prevTimeoutStopped && state.timeoutStopped) {
          playTimeOver();
          playVocalCallout(['time_over'], 'force');
        }
        // Micro-time rescue chime + "Extra time!" vocal on Perfect Beat Boost (+1.0s)
        const rescuedOnBeat =
          state.stageRescueEarned > prevRescueEarned + 0.01 && state.timeBonusText.includes('BEAT');
        if (state.stageRescueEarned > prevRescueEarned + 0.01) {
          playTimeRescue(rescuedOnBeat);
          if (rescuedOnBeat) {
            playVocalCallout(['extra_time'], 'priority');
          }
        }
        // Your driver has something to say as you pull away off the line
        if (state.phase === 'racing' && !launchCalloutDone && state.raceTime >= 1.05 && state.speed > 400) {
          launchCalloutDone = true;
          driverSetsOff(driverView.id);
        }
        // Finish celebration crossing the checkered line (including miracle coast finishes!)
        if ((prevPhase === 'racing' || prevPhase === 'timeout') && state.phase === 'finished') {
          playCheckpointExtend(false);
          playVocalCallout(['finish_drive', 'checkered_flag'], 'force');
        }
        // Crash callout
        if (!prevCrash && state.crash && state.phase === 'racing') {
          playVocalCallout(['watch_the_paint'], 'priority');
        }
        // Heads-up approaching a fork in the road (also prefetches both destination callouts)
        if (state.phase === 'racing' && track.children[state.routeId] && forkWarnedRoute !== state.routeId) {
          const route = track.routes[state.routeId];
          const segIdx = Math.floor(state.position / SEGMENT_LENGTH);
          const lookSeg = route.segments[Math.min(route.segments.length - 1, segIdx + FORK_CALL_AHEAD)];
          if (lookSeg && lookSeg.fork > 0) {
            forkWarnedRoute = state.routeId;
            const kids = track.children[state.routeId];
            if (kids) preloadRouteVocals([kids.left, kids.right]);
            playVocalCallout(['fork_ahead'], 'priority');
          }
        }
        // Checkpoint fanfare + vocal ("Checkpoint!" / "Just in time!"), then staggered route shoutout
        const hitCheckpoint = Boolean(state.checkpointBanner && state.checkpointBanner !== prevCheckpointBanner);
        if (hitCheckpoint && state.checkpointBanner) {
          lowTimeSpoken = false;
          playCheckpointExtend(state.checkpointBanner.miracle);
          playVocalCallout(
            [state.checkpointBanner.miracle ? 'miracle_save' : 'checkpoint'],
            'force',
          );
          if (state.phase === 'racing' && state.routeId !== prevRouteId) {
            playRouteCallout(state.routeId, state.checkpointBanner.miracle ? 2950 : 1150);
          }
        } else if (state.phase === 'racing' && state.routeId !== prevRouteId) {
          playRouteCallout(state.routeId);
        }
        if (state.pickupCount > prevPickups) {
          playPickupSfx(state.lastPickupKind, state.pickupCount);
          // Arcade announcer callouts on note streaks & vinyl finishers
          const streak = state.pickupStreak;
          if (state.lastPickupKind === 'vinyl' && streak >= 3) {
            playVocalCallout(['party_time', 'feel_the_beat', 'oh_yeah']);
          } else if (streak >= 5 && streak % 5 === 0) {
            if (streak >= 15) {
              playVocalCallout(['party_time', 'feel_the_beat', 'awesome']);
            } else if (streak >= 10) {
              playVocalCallout(['awesome', 'feel_the_beat', 'oh_yeah']);
            } else {
              playVocalCallout(['oh_yeah', 'awesome']);
            }
          }
        }
        if (state.boostTier > prevTier) {
          const isHyperTier = state.boostTier >= HYPER_TIER;
          playTierUpSfx(isHyperTier);
          if (isHyperTier) {
            playVocalCallout(['hyper_mode'], 'priority');
          } else if (state.boostTier === 2) {
            playVocalCallout(['ultra_groove'], 'priority');
          } else {
            playVocalCallout(['super_mode'], 'priority');
          }
        }
        if (state.stripeBumpAge === 0) {
          // (The thump on every beat is saved for SUPER mode)
          if (state.superTimer > 0) playBeatLineSfx(((state.roadBeatLast % 4) + 4) % 4 === 0);
        }
        // Skid-swap twin exhaust backfire + chain hype
        if (state.driftBackfireAge === 0) {
          playSkidSwapBackfire(state.driftChain);
          if (state.driftChain >= 3) {
            playVocalCallout(['triple_chain', 'chain_drift'], 'priority');
          } else if (state.driftChain === 2) {
            playVocalCallout(['double_drift', 'chain_drift']);
          }
        }
        if (throughFalls(track.routes[state.routeId], splashFrom, state.position)) playSplashSfx();
        splashFrom = state.position;
        // Mid-skid near-miss whoosh + bonus ding
        if (state.nearMissAge === 0) {
          playNearMissSfx();
          playVocalCallout(['close_call', 'too_close']);
        }
        // Inside-kerb apex clip rumble + golden chime
        if (state.apexClipAge === 0) {
          playApexClipSfx();
        }
        // On-beat PERFECT BOOST chord stab + hype (skip duplicate vocal if "Extra time!" just fired)
        if (state.perfectBoostAge === 0) {
          playPerfectBoostSfx();
          if (!rescuedOnBeat) {
            playVocalCallout(
              state.perfectStreak >= 3 ? ['feel_the_beat', 'party_time'] : ['perfect_boost', 'on_beat_turbo'],
              'priority',
            );
          }
        }
        // Big drift exit turbo (SUPER / ULTRA drift levels)
        if (state.phase === 'racing' && state.boostTimer > prevBoostTimer + 0.1 && state.perfectBoostAge > 0.05 && state.nearMissAge > 0) {
          if (state.boostDuration >= 1.5) {
            playVocalCallout(['turbo_boost', 'sick_drift']);
          } else if (state.boostDuration >= 0.95) {
            playVocalCallout(['sick_drift', 'oh_yeah', 'awesome']);
          }
        }
      }
      accumulator -= FIXED_DT;
      // Keep beat timing exact when a frame runs several steps (the clock sets it again below)
      if (state.beatPeriod > 0) state.beatPhase += FIXED_DT / state.beatPeriod;
    }

    if (raceOver(state)) {
      if (finishAgeWas === 0) {
        // (What's playing may move on once the song's over)
        const { title, artist, cover } = state.music;
        if (title) state.raceLog.song = { title, artist, cover };
        state.raceLog.again = courseInPlay() !== null || (state.phase === 'timeout' && localMusic.active);
      }
      runResults(finishAgeWas, rawDt);
    }

    // Continuous engine, tire skidding & off-road gravel audio (muted on menus / SFX off)
    {
      const route = track.routes[state.routeId];
      const seg = route.segments[Math.floor(state.position / SEGMENT_LENGTH) % route.segments.length];
      const inRace =
        state.phase === 'countdown' ||
        state.phase === 'racing' ||
        state.phase === 'finished' ||
        (state.phase === 'timeout' && !state.timeoutStopped);
      const gridHold = Boolean(state.startScreen) || isTitleCardHolding();
      const burnout = introBurnoutPose(state.phase, state.phaseTime, gridHold);
      const countdownRevBlip =
        state.phase === 'countdown' && !gridHold && state.phaseTime >= 0 && (state.phaseTime % 1) < 0.24;
      const launchScreech = state.phase === 'racing' && state.raceTime < 0.55;
      const throttle =
        state.phase === 'timeout'
          ? 0
          : burnout.active
            ? 0.92
            : state.phase === 'countdown'
              ? input.state.accelerate
                ? 1
                : countdownRevBlip
                  ? 0.72
                  : 0.12
              : state.autopilot || state.phase === 'finished'
                ? 0.85
                : input.state.accelerate
                  ? 1
                  : 0;
      const audioAbsDrift = burnout.active
        ? 0.78 * burnout.smoke
        : launchScreech
          ? 0.58 * (1 - state.raceTime / 0.55)
          : Math.abs(state.driftAngle);
      updateCarAudio({
        enabled: sfxEnabled,
        active: inRace && !gridHold && state.finishAge < RESULTS_AT,
        countdown: state.phase === 'countdown',
        speedRatio: burnout.active ? 0.32 * (1 - burnout.t * 0.4) : (state.speed / MAX_SPEED) * (state.phase !== 'finished' ? 1 : state.finishLaunch === null ? 0.45 + 0.55 * finishPace(state.finishAge) : Math.max(0.3, 1 - 0.55 * (state.finishAge - LAUNCH_AT))),
        throttle,
        braking: burnout.active ? burnout.braking : !state.autopilot && input.state.brake,
        absDrift: audioAbsDrift,
        driftDepth: burnout.active ? 0.55 : state.driftDepth,
        driftTier: driftLevel(state.driftCharge),
        offRoad: seg ? isOffRoad(state.playerX, seg) : false,
        boosting: state.boostTimer > 0 || (state.phase === 'racing' && state.raceTime < 0.35),
        crashed: state.crash !== null,
        dt: rawDt,
      });
    }

    // --- Music beat sync ---
    const nowS = now / 1000;
    if (localMusic.active) {
      if (tempoTrackId !== localMusic.song.id) {
        tempoTrackId = localMusic.song.id;
        clock.setSong(localMusic.song.bpm);
      }
      const start = localMusic.songStartSec(nowS);
      clock.setSongStart(start === null ? null : start + audioDelay);
    } else {
      // Song tempo: look it up when the Spotify track changes
      const trackId = spotify.track?.id ?? '';
      if (trackId !== tempoTrackId) {
        tempoTrackId = trackId;
        clock.setSong(null);
        if (trackId) {
          fetchTempo(trackId)
            .then((tempo) => {
              if (tempoTrackId === trackId) clock.setSong(tempo?.bpm ?? null);
            })
            .catch(() => {
              // Lookup failed (offline?): the mic or taps can still set the tempo
            });
        }
      }
      clock.setSongStart(
        spotify.status === 'playing' && spotify.track ? nowS - spotify.positionMs(now) / 1000 + audioDelay : null,
      );
    }

    const micBeat = mic.update(rawDt);
    if (micBeat) clock.micBeat(nowS);
    const tick = clock.update(nowS);
    state.beatSynced = clock.active;
    state.beatLabel = clock.label;

    // The steady clock drives the pulses when it's running; otherwise raw mic beats do.
    // If super mode starts with no beat to follow at all (mic off or hearing nothing, and
    // no BPM for the song), it keeps its own 120 BPM beat so the scenery still animates.
    if (micBeat) lastMicBeatAt = nowS;
    const noBeatSource = !clock.active && nowS - lastMicBeatAt > FALLBACK_AFTER;
    let fallbackBeat = false;
    // (Also while racing, so there are always beat lines to boost on)
    const usingFallback = noBeatSource && (state.superTimer > 0 || state.phase === 'racing');
    if (usingFallback) {
      fallbackPhase += rawDt / (60 / FALLBACK_BPM);
      if (fallbackPhase >= 1) {
        fallbackPhase -= Math.floor(fallbackPhase);
        fallbackBeat = true;
      }
    } else {
      fallbackPhase = 0.999; // first fallback beat lands as soon as it's needed
    }
    const beat = clock.active ? tick.beat : micBeat || fallbackBeat;
    state.beatPulse *= Math.exp(-rawDt * BEAT_PULSE_DECAY);
    state.barPulse *= Math.exp(-rawDt * BAR_PULSE_DECAY);
    if (clock.active) {
      state.beatPhase = tick.phase;
      state.beatPeriod = clock.period;
    } else if (usingFallback) {
      state.beatPhase = fallbackPhase;
      state.beatPeriod = 60 / FALLBACK_BPM;
      state.beatSynced = true; // a steady beat, so the road wave can time itself to it
      state.beatLabel = `${FALLBACK_BPM} AUTO`;
    } else {
      state.beatPhase = 0;
      state.beatPeriod = 0;
    }
    if (beat) {
      state.beatPulse = 1;
      state.beatCount += 1;
      state.beatIndex = clock.active ? tick.index : state.beatIndex + 1;
      if (((state.beatIndex % 4) + 4) % 4 === 0) {
        state.barPulse = 1;
        state.barCount += 1;
      }
      if (state.boostTimer > 0 && state.driftDir === 0) state.streakBurst = 1;
    }
    state.micStatus = mic.status;
    state.micLevel = mic.level;
    state.micGate = mic.gate;

    // Now-playing card (one of the game's own songs, otherwise Spotify)
    const music = state.music;
    if (localMusic.active) {
      music.status = localMusic.isPlaying ? 'playing' : 'paused';
      music.title = localMusic.song.title;
      music.artist = localMusic.song.artist;
      music.cover = localMusic.song.cover;
      music.progress = localMusic.progress;
      music.changedAge = (now - localMusic.changedAt) / 1000;
    } else {
      music.status = spotify.status;
      music.title = spotify.track?.title ?? '';
      music.artist = spotify.track?.artist ?? '';
      music.cover = spotify.cover;
      music.progress = spotify.track ? spotify.positionMs(now) / Math.max(1, spotify.track.durationMs) : 0;
      music.changedAge = (now - spotify.changedAt) / 1000;
    }
    music.hintAge += rawDt;
    state.select = state.phase === 'select' ? musicSelect.view() : null;
    musicScreen?.sync(state.phase === 'select' && !state.titleCard);
    routeScreen?.sync(state.startScreen !== null && !state.titleCard);
    resultsScreen?.sync(raceOver(state) && state.finishAge > RESULTS_AT + 0.5 && state.finishLeave === null);

    // Screen shake after a hit: jolt the whole frame (zoomed in a touch so no edge shows)
    if (state.shake > 0) {
      const amount = state.shake * state.shake * 9;
      ctx.save();
      ctx.translate(SCREEN_WIDTH / 2, SCREEN_HEIGHT / 2);
      ctx.scale(1.025, 1.025);
      ctx.translate(-SCREEN_WIDTH / 2 + (Math.random() - 0.5) * 2 * amount, -SCREEN_HEIGHT / 2 + (Math.random() - 0.5) * 2 * amount);
      drawFrame();
      ctx.restore();
    } else {
      drawFrame();
    }
    syncFooterKeys();
    requestAnimationFrame(frame);
  };

  requestAnimationFrame(frame);
}

const newRaceLog = (): RaceLog => ({ splits: [], topSpeed: 0, perfects: 0, closeCalls: 0, best: null, kmToGo: null, again: false, song: null });

/** Notes down a stage that's just been finished, for the results */
function logStage(state: GameState, name: string, delta: number | null): void {
  const { splits } = state.raceLog;
  splits.push({ name, time: state.raceTime - splits.reduce((sum, s) => sum + s.time, 0), delta });
}

/** Puts the car back on the starting grid for a new run. */
/** The par driver gives up after this long on the hand-made course (it should finish well inside it) */
const PAR_MAX_SECONDS = 15 * 60;

/**
 * Works out PAR for a track (see engine/par.ts). The par driver (the autopilot, on its
 * own: no traffic, no effects) drives to each finish with the game's physics, starting
 * from GO, and its progress is kept for the HUD.
 *
 * - `raceSeconds` set (a song's course): par is that for every finish, and each finish
 *   line is moved to where the par driver is when it runs out.
 * - `raceSeconds` null (the hand-made course): the finish lines stay, and par is how long
 *   the par driver took to each.
 */
const computePar = (track: Track, template: GameState, sprites: SpriteAtlas, raceSeconds: number | null): void =>
  runNow(findPar(track, template, sprites, raceSeconds));

/** computePar a piece at a time (see engine/slices.ts) */
function* findPar(track: Track, live: GameState, sprites: SpriteAtlas, raceSeconds: number | null): Generator<void, void> {
  const template = { ...live }; // (the game carries on between pieces)
  const par: TrackPar = { seconds: {}, traces: {} };
  const idle: InputState = {
    accelerate: false,
    brake: false,
    left: false,
    right: false,
    drift: false,
    steerAxis: 0,
    throttle: 0,
  };
  const songCourse = raceSeconds !== null;
  // On a song course the par driver mustn't stop at the provisional finish lines
  const provisional = new Map<RouteId, number | undefined>();
  const finishes = finishRoutesOf(track);
  if (songCourse) {
    for (const id of finishes) {
      provisional.set(id, track.routes[id].finishIndex);
      track.routes[id].finishIndex = undefined;
    }
  }
  const limit = raceSeconds ?? PAR_MAX_SECONDS;
  const steps = Math.ceil(limit / FIXED_DT);
  const sampleEvery = Math.round(PAR_TRACE_STEP / FIXED_DT);

  for (const finish of finishes) {
    // Fork choices to this finish, as the autopilot reads them (bit n = right at fork n)
    const runCount = choicesTo(track, finish).reduce((bits, c, depth) => bits | ((c === 'right' ? 1 : 0) << depth), 0);
    const sim: GameState = {
      ...template,
      traffic: [],
      particles: [],
      skidMarks: [],
      lightStreaks: [],
      collected: new Set(),
      roadBeats: [],
      crash: null,
    };
    resetToGrid(sim, true);
    sim.autopilot = true;
    sim.runCount = runCount;
    sim.phase = 'racing';
    sim.phaseTime = 0;
    sim.beatSynced = false;
    sim.beatPeriod = 0; // par shouldn't depend on what's playing

    const trace: number[] = [];
    for (let step = 0; step <= steps; step++) {
      if (step % sampleEvery === 0) trace.push(track.offset[sim.routeId] + sim.position / SEGMENT_LENGTH);
      if (step === steps || (sim.phase as GameState['phase']) === 'finished') break;
      stepSimulation(sim, track, idle, sprites, FIXED_DT, true);
      if (step % 60 === 59) yield;
    }
    par.traces[finish] = Float32Array.from(trace);

    if (songCourse) {
      const route = track.routes[finish];
      const range = route.finishRange ?? [0, route.segments.length - 2];
      const reached = sim.routeId === finish ? Math.floor(sim.position / SEGMENT_LENGTH) : range[0];
      route.finishIndex = provisional.get(finish);
      setParFinish(route, Math.min(range[1], Math.max(range[0], reached)));
      par.seconds[finish] = raceSeconds;
    } else {
      par.seconds[finish] = sim.raceTime;
    }
  }
  track.par = par;
}

/**
 * Shuffled bag of all 8 fork-choice bitmasks (0..7) for live autopilot runs so auto mode
 * explores both left and right branches across every intersection instead of always going
 * left-left-left on run 0.
 */
const autoRouteBag: number[] = [];
function nextAutoRouteBits(): number {
  if (autoRouteBag.length === 0) {
    const fresh = [0, 1, 2, 3, 4, 5, 6, 7];
    for (let i = fresh.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [fresh[i], fresh[j]] = [fresh[j], fresh[i]];
    }
    // Avoid starting the very first demo run on all-left (0) or all-right (7)
    if (fresh[fresh.length - 1] === 0 || fresh[fresh.length - 1] === 7) {
      const swapIdx = fresh.findIndex((b) => b !== 0 && b !== 7);
      [fresh[fresh.length - 1], fresh[swapIdx]] = [fresh[swapIdx], fresh[fresh.length - 1]];
    }
    autoRouteBag.push(...fresh);
  }
  return autoRouteBag.pop()!;
}

function resetToGrid(state: GameState, headless = false): void {
  if (!headless) {
    state.runCount = nextAutoRouteBits();
  }
  state.routeId = 'trunk';
  state.forkChoice = state.runCount & 1 ? 'right' : 'left';
  state.position = 0;
  state.playerX = 0;
  state.lateralVelocity = 0;
  state.speed = 0;
  state.steerAmount = 0;
  state.driftDir = 0;
  state.driftAngle = 0;
  state.driftByBrake = false;
  state.brakeTapAge = 99;
  state.brakeWasHeld = false;
  state.brakeHoldTime = 0;
  state.driftAge = 0;
  state.brakeKickAge = 99;
  state.driftButtonSpent = false;
  state.driftLinkAge = 99;
  state.driftLinkDir = 0;
  state.driftLinkChain = 0;
  state.brakeExitArmed = false;
  state.driftPeakThrottle = 0;
  state.driftCenterCoastTime = 0;
  state.driftDepth = 0;
  state.driftChain = 0;
  state.driftBackfireAge = 99;
  state.cameraRoll = 0;
  state.cameraZoom = 1;
  state.cameraFov = 0;
  state.cameraFovSpeed = 0;
  state.nearMissAge = 99;
  state.weaveChain = 0;
  state.nearMissSide = 0;
  state.apexClipAge = 99;
  state.apexCooldown = 0;
  state.slipstream = 0;
  state.perfectBoostAge = 99;
  state.driftCalloutText = '';
  state.driftCalloutAge = 99;
  state.visualYaw = 0;
  state.visualYawVel = 0;
  state.driftCharge = 0;
  state.boostTimer = 0;
  state.boostTop = 1;
  state.perfectStreak = 0;
  state.crash = null;
  state.ghostTimer = 0;
  resetRoadBeats(state);
  state.forkLocked = false;
  state.bumpCooldown = 0;
  state.shake = 0;
  state.particles.length = 0;
  state.skidMarks.length = 0;
  state.phase = 'countdown';
  state.phaseTime = headless ? 0 : -INTRO_BURNOUT_SECONDS;
  state.finishAge = 0;
  state.finishLaunch = null;
  state.finishLeave = null;
  state.raceLog = newRaceLog();
  state.raceTime = 0;
  state.nextCheckpointIdx = 0;
  state.newBestRecord = false;
  state.stageRescueEarned = 0;
  state.timeBonusAge = 99;
  state.timeBonusText = '';
  state.checkpointBanner = null;
  state.timeoutStopped = false;
  state.timeoutCompletion = 0;
  state.parResult = null;
  state.parSplit = null;
  state.parSplitAge = 99;
  state.startScreen = null;
  state.skyProgress = 0;
  resetScore(state);
}

/**
 * Sky lighting follows each Biome's signature mood (BIOME_LIGHTING in route.ts) instead of
 * forcing every Stage 4 finish into pitch night: Autumn Valley glows in warm golden hour,
 * Alpine Pass shines in rose alpenglow, Desert sweeps into starlit Vegas neon, and
 * Downtown/Causeway plunge into rainy electric midnight. Smoothly eases both up and down!
 */
function updateSky(state: GameState, track: Track, dt: number): void {
  const arcadeArc = track.arcadeCourse?.lightingArc;
  if (
    state.phase === 'menu' ||
    state.phase === 'courseSelect' ||
    state.phase === 'options' ||
    state.phase === 'carSelect' ||
    state.phase === 'characterSelect' ||
    state.phase === 'connect' ||
    state.phase === 'select'
  ) {
    state.skyProgress = 0;
    return;
  }
  if (state.phase === 'countdown') {
    state.skyProgress = arcadeArc ? arcadeArc[0] : 0;
    return;
  }
  const route = track.routes[state.routeId];
  const [startLight, endLight] = arcadeArc ?? BIOME_LIGHTING[state.routeId];
  if (state.phase === 'finished') {
    state.skyProgress += (endLight - state.skyProgress) * Math.min(1, dt * 1.2);
    return;
  }
  const startOffset = state.routeId === 'trunk' ? START_LINE_SEGMENT * SEGMENT_LENGTH : 0;
  const endOffset =
    route.finishIndex !== undefined ? route.finishIndex * SEGMENT_LENGTH : route.length;
  const span = Math.max(SEGMENT_LENGTH, endOffset - startOffset);
  const localT = clamp((state.position - startOffset) / span, 0, 1);
  const target = startLight + (endLight - startLight) * localT;
  state.skyProgress += (target - state.skyProgress) * Math.min(1, dt * 0.9);
}

function stepSimulation(
  state: GameState,
  track: Track,
  input: InputState,
  sprites: SpriteAtlas,
  dt: number,
  /** The par driver: physics only, no traffic, effects or scoring against par */
  headless = false,
): void {
  state.time += dt;
  state.parSplitAge += dt;
  // Title card: shuts over the menu -> swap cleanly to 3D grid -> reveal burnout!
  if (!headless && state.titleCard) {
    const card = state.titleCard;
    card.age += dt;
    if (card.behind !== null) card.behind += dt;
    else if (card.ready && card.age >= TITLE_CARD_SWAP_AT) {
      card.behind = 0;
      resetToGrid(state);
      spawnTraffic(state, track);
      state.titleCard = card;
      state.startScreen = null;
      state.phase = 'countdown';
      state.phaseTime = -INTRO_BURNOUT_SECONDS;
      state.visualYaw = 0.76;
      state.visualYawVel = 0;
    }
    // Stays shut until the grid has been got ready behind it
    if ((card.behind ?? 0) <= TITLE_CARD_WARM) card.age = Math.min(card.age, TITLE_CARD_REVEAL_AT - 0.001);
    if (state.titleCard.age < TITLE_CARD_REVEAL_AT) {
      state.phaseTime = -INTRO_BURNOUT_SECONDS - dt;
    } else if (state.titleCard.age >= TITLE_CARD_DURATION) {
      state.titleCard = null;
    }
  }
  // On the start screen the grid waits: the burnout & countdown start when you advance
  if (state.startScreen) {
    state.startScreen.age += dt;
    state.phaseTime = -INTRO_BURNOUT_SECONDS - dt;
  }
  const prevPhaseTime = state.phaseTime;
  state.phaseTime += dt;
  state.driftBackfireAge += dt;
  state.nearMissAge += dt;
  state.apexClipAge += dt;
  state.apexCooldown = Math.max(0, state.apexCooldown - dt);
  state.perfectBoostAge += dt;
  state.driftCalloutAge += dt;
  state.timeBonusAge += dt;
  if (state.checkpointBanner) {
    state.checkpointBanner.age += dt;
    if (state.checkpointBanner.age > 3.1) state.checkpointBanner = null;
  }

  // --- 0. Race flow: grid countdown -> racing -> finished/timeout -> back to the grid ---
  if (state.phase === 'countdown' && !headless) {
    state.timeRemaining = stageTime(track, 'trunk');
  }
  if (state.phase === 'countdown' && state.phaseTime >= COUNTDOWN_SECONDS) {
    state.phase = 'racing';
    state.phaseTime = 0;
    if (!headless) {
      state.timeRemaining = stageTime(track, 'trunk');
      state.stageRescueEarned = 0;
      state.timeoutStopped = false;
      state.timeoutCompletion = 0;
    }
  } else if (state.phase === 'racing') {
    state.raceTime += dt;
    state.raceLog.topSpeed = Math.max(state.raceLog.topSpeed, (state.speed / MAX_SPEED) * 320);
    if (!headless && !state.autopilot && state.timerMode === 'arcade') {
      state.timeRemaining = Math.max(0, state.timeRemaining - dt);
      if (state.timeRemaining <= 0) {
        state.phase = 'timeout';
        state.phaseTime = 0;
        state.boostTimer = 0;
        state.timeoutStopped = false;
      }
    }
  }

  const route = track.routes[state.routeId];
  const segIndex = Math.floor(state.position / SEGMENT_LENGTH) % route.segments.length;
  const currentSegment = route.segments[segIndex];

  // At a fork the road ahead follows whichever side the player leans to. In auto mode,
  // commit the planned branch for this depth up front so steering & projection agree smoothly.
  if (track.children[state.routeId] && !state.forkLocked) {
    if (state.autopilot) {
      state.forkChoice = (state.runCount >> track.depth[state.routeId]) & 1 ? 'right' : 'left';
    } else if (currentSegment.fork > 0.05) {
      if (state.playerX < -0.25) {
        state.forkChoice = 'left';
      } else if (state.playerX > 0.25) {
        state.forkChoice = 'right';
      }
    }
  }
  state.fogMix += ((currentSegment.foggy ? 1 : 0) - state.fogMix) * Math.min(1, dt * 1.5);
  const speedRatio = clamp(state.speed / MAX_SPEED, 0, 1.2);
  const offRoad = isOffRoad(state.playerX, currentSegment);

  // --- 1. Determine Effective Controls (Manual vs. Stylish Autopilot) ---
  let rawSteer = 0;
  let wantsDrift = false;
  let wantsGas = false;
  let throttle = 0;
  let wantsBrake = false;
  let autopilotTargetSpeed = MAX_SPEED;
  // Rolling over after a crash: no controls until the car is back on its wheels
  const crashed = updateCrash(state, dt, forkOffset(currentSegment));

  if (crashed) {
    // Hands off
  } else if (state.phase === 'finished') {
    // Straight on down the run-off
    wantsGas = true;
    throttle = 1;
  } else if (state.autopilot) {
    const command = computeAutopilot(state, track);
    wantsGas = true;
    throttle = 1;
    rawSteer = command.steer;
    wantsDrift = command.drift;
    autopilotTargetSpeed = command.targetSpeed;
  } else {
    // A controller stick steers by how far it's pushed; keys, touch and d-pad are full lock
    rawSteer = input.steerAxis !== 0 ? input.steerAxis : (input.right ? 1 : 0) - (input.left ? 1 : 0);
    wantsDrift = input.drift;
    wantsGas = input.accelerate;
    throttle = input.throttle;
    wantsBrake = input.brake;
  }

  state.isBraking = wantsBrake && state.speed > 200;

  // Crisp steering ramp for agile, connected handling across sweeping high-speed bends
  const steerLerpRate = rawSteer === 0 || rawSteer * state.steerAmount < 0
    ? 26
    : 22 - 3 * Math.min(speedRatio, 1);
  state.steerAmount += (rawSteer - state.steerAmount) * Math.min(1, dt * steerLerpRate);
  if (Math.abs(state.steerAmount) < 0.01 && rawSteer === 0) {
    state.steerAmount = 0;
  }

  // --- 2. OutRun 2 Drift State Machine ---
  // Stick freely controls the line inside a skid without cancelling it.
  // Tapping brake + back on gas either swaps skid direction (with opposite stick) or breaks out straight!
  const canDrift = !offRoad && speedRatio >= DRIFT_MIN_SPEED_RATIO && !crashed;
  const freshBrakePress = wantsBrake && !state.brakeWasHeld;
  if (freshBrakePress) state.brakeTapAge = 0;
  else state.brakeTapAge += dt;
  // Letting go of a quick tap is the kick that starts a drift; a longer press is just braking
  if (!wantsBrake && state.brakeWasHeld && state.brakeHoldTime <= DRIFT_KICK_MAX_HOLD) state.brakeKickAge = 0;
  else state.brakeKickAge += dt;
  state.brakeHoldTime = wantsBrake ? state.brakeHoldTime + dt : 0;
  state.brakeWasHeld = wantsBrake;
  const brakeTap = state.brakeTapAge < DRIFT_BRAKE_TAP_WINDOW;
  const brakeKick = !wantsBrake && state.brakeKickAge < DRIFT_KICK_WINDOW;
  if (!wantsDrift) state.driftButtonSpent = false;
  const driftPressed = wantsDrift && !state.driftButtonSpent;
  state.driftLinkAge += dt;

  const profile = DRIFT_PROFILE;

  if (state.driftDir === 0) {
    state.brakeExitArmed = false;
    state.driftChain = 0;
    state.driftAge = 0;
    state.driftPeakThrottle = 0;
    state.driftCenterCoastTime = 0;
    if (canDrift && (driftPressed || brakeKick) && Math.abs(rawSteer) >= DRIFT_ENTRY_STEER) {
      const dir = rawSteer > 0 ? 1 : -1;
      state.driftDir = dir;
      // Straight out of one drift and into the other way: the chain carries on
      const linked = state.driftLinkAge < DRIFT_LINK_WINDOW && state.driftLinkDir === -dir;
      state.driftChain = linked ? state.driftLinkChain + 1 : 1;
      state.driftAge = 0;
      state.driftByBrake = !driftPressed;
      state.brakeKickAge = 99;
      state.brakeExitArmed = false;
      state.driftPeakThrottle = throttle;
      state.driftCenterCoastTime = 0;
      state.brakeTapAge = 99;
      // Smooth OutRun 2 weight-transfer kick so the Ferrari sweeps cleanly through all the yaw frames
      state.driftDepth = Math.max(state.driftDepth, 0.25);
      state.driftAngle = dir * Math.max(Math.abs(state.driftAngle), 0.36);
      state.visualYawVel = dir * 3.8;
      // Gently damp entry lateral momentum so kicking into a drift holds your lane without yanking off-line
      state.lateralVelocity *= 0.45;
    }
  } else {
    state.driftAge += dt;
    const oppSteer = -rawSteer * state.driftDir;
    state.driftPeakThrottle = Math.max(state.driftPeakThrottle, throttle);
    // Pressing the drift button mid-drift hands it over to the button
    if (wantsDrift) {
      state.driftByBrake = false;
      state.brakeExitArmed = false;
    }

    // A fresh brake press mid-drift arms either a skid-direction swap or a brake+gas breakout
    if (freshBrakePress && !state.autopilot) {
      state.brakeExitArmed = true;
    }

    // Brake-tap direction swap: press brake + push stick the other way (before/while hitting gas).
    // Counter-steering alone never swaps, so it's free for dodging.
    const brakeSwap =
      !state.autopilot && canDrift && (state.brakeExitArmed || brakeTap) && oppSteer >= DRIFT_ENTRY_STEER;

    if (brakeSwap) {
      const nextDir: -1 | 1 = state.driftDir > 0 ? -1 : 1;
      state.driftDir = nextDir;
      state.driftChain = Math.max(2, state.driftChain + 1);
      state.driftBackfireAge = 0;
      state.driftByBrake = !wantsDrift;
      state.brakeExitArmed = false;
      state.driftCenterCoastTime = 0;
      state.brakeTapAge = 99;
      // Keep charge + reward chaining real S-bends (not wiggling on a straight) with extra charge
      state.driftCharge = clamp(
        state.driftCharge * 0.92 + 0.14 * driftCurveMatch(currentSegment.curve, nextDir),
        0,
        1,
      );
      state.driftDepth = Math.max(state.driftDepth * 0.82, 0.22);
      // Whip the tail cleanly across centre through every yaw frame into the new direction
      state.driftAngle = nextDir * Math.max(0.45, Math.abs(state.driftAngle) * 0.55);
      state.visualYawVel = nextDir * 5.2;
      state.lateralVelocity *= 0.25;
      if (state.phase === 'racing') {
        state.driftCalloutText = `CHAIN X${state.driftChain}!`;
        state.driftCalloutKind = 'chain';
        state.driftCalloutAge = 0;
      }
    } else {
      // Three natural ways to straighten out of a drift (all fire your earned mini-turbo):
      // 1. Center the stick + ease off the throttle a little -> instant crisp snap back straight!
      // 2. Brake + gas (without pushing stick opposite) -> instant on-demand breakout (great for on-beat boost!)
      // 3. Ridge Racer tyre hook-up -> holding committed counter-steer unwinds the tail until the rear tyres catch!
      const stickCentered = Math.abs(rawSteer) <= DRIFT_STRAIGHTEN_STEER;
      const hadThrottle = state.driftPeakThrottle >= 0.35;
      const throttleLifted =
        hadThrottle &&
        (throttle <= 0.05 ||
          throttle <= Math.min(DRIFT_STRAIGHTEN_THROTTLE, state.driftPeakThrottle - DRIFT_STRAIGHTEN_DROP));
      const coastCentered = !hadThrottle && stickCentered && !wantsBrake;
      state.driftCenterCoastTime = coastCentered ? state.driftCenterCoastTime + dt : 0;
      const throttleStraighten =
        !state.autopilot &&
        !wantsBrake &&
        state.driftAge >= 0.28 &&
        stickCentered &&
        (throttleLifted || state.driftCenterCoastTime >= DRIFT_COAST_STRAIGHTEN_TIME);

      const brakeBreakOut =
        state.driftByBrake &&
        state.brakeExitArmed &&
        !wantsBrake &&
        ((wantsGas && state.brakeTapAge >= DRIFT_BRAKE_SWAP_GRACE) ||
          state.brakeTapAge >= DRIFT_BRAKE_BREAKOUT_MAX);
      const tyreCatch =
        state.driftByBrake &&
        !state.brakeExitArmed &&
        !brakeTap &&
        oppSteer >= profile.catchSteer &&
        Math.abs(state.driftAngle) <= profile.catchAngle;

      const held = !throttleStraighten && (state.driftByBrake ? !(brakeBreakOut || tyreCatch) : wantsDrift);
      if (!(canDrift && held)) {
        const prevDir = state.driftDir;
        // Out of the drift on the road: boost and groove by the mini-turbo level reached,
        // boosted by S-bend chain multiplier AND an on-beat PERFECT BOOST bonus!
        const level = !offRoad && !crashed ? driftLevel(state.driftCharge) : 0;
        if (level > 0) {
          // Judged at the moment you acted: a brake tap or a coast takes a moment to break out
          const actedAgo = brakeBreakOut
            ? state.brakeTapAge
            : throttleStraighten && !throttleLifted
              ? state.driftCenterCoastTime
              : 0;
          const timed = state.phase === 'racing' && !state.autopilot;
          const offset = timed ? beatOffset(state, actedAgo) : null;
          const rating = rateBeat(offset);
          const perfectBeat = rating === 'perfect';
          if (perfectBeat) state.perfectStreak += 1;
          else if (rating === 'off') state.perfectStreak = 0;
          const chainLinks = Math.max(0, state.driftChain - 1);
          const chainGrooveMult = 1 + chainLinks * 0.4;
          const chainBoostMult = 1 + Math.min(0.6, chainLinks * 0.15);
          const streakMult =
            1 + PERFECT_STREAK_BONUS * Math.min(PERFECT_STREAK_MAX, Math.max(0, state.perfectStreak - 1));
          startBoost(state, DRIFT_LEVELS[level - 1].boost * chainBoostMult * streakMult, BOOST_TOP[rating]);
          state.driftLinkAge = 0;
          state.driftLinkDir = state.driftDir;
          state.driftLinkChain = state.driftChain;
          // Slingshot exit surge when straightening cleanly out of a corner (especially on snap-straight!)
          if (throttleStraighten || Math.abs(currentSegment.curve) < 1.8) {
            state.speed = Math.max(
              state.speed,
              Math.min(MAX_SPEED * state.boostTop, Math.max(state.speed, MAX_SPEED) + MAX_SPEED * (0.04 + 0.025 * level)),
            );
            if (level >= 2 || perfectBeat) {
              state.driftBackfireAge = 0;
            }
          }
          if (state.phase === 'racing') {
            scoreDrift(state, Math.round(DRIFT_GROOVE[level - 1] * chainGrooveMult * (perfectBeat ? 1.5 : 1.0)));
            const chainText = state.driftChain >= 2 ? ` CHAIN X${state.driftChain}` : '';
            state.driftCalloutAge = 0;
            if (perfectBeat) {
              state.perfectBoostAge = 0;
              state.raceLog.perfects += 1;
              state.driftCalloutText = chainText
                ? `PERFECT${chainText}!`
                : state.perfectStreak >= 2
                  ? `PERFECT X${state.perfectStreak}!`
                  : 'PERFECT BOOST!';
              state.driftCalloutKind = 'perfectBoost';
              if (!headless) {
                awardTimeRescue(state, PERFECT_BEAT_TIME_RESCUE, '+1.0S BEAT!');
              }
            } else if (offset !== null) {
              state.driftCalloutText = `${rating === 'good' ? 'GOOD' : offset < 0 ? 'EARLY' : 'LATE'}${chainText}`;
              state.driftCalloutKind = rating === 'good' ? 'good' : 'offBeat';
            } else if (chainText) {
              state.driftCalloutText = `CHAIN X${state.driftChain} BOOST!`;
              state.driftCalloutKind = 'chain';
            } else {
              state.driftCalloutAge = 99;
            }
          }
        }
        state.driftDir = 0;
        state.driftCharge = 0;
        state.driftChain = 0;
        state.driftAge = 0;
        state.driftByBrake = false;
        state.driftButtonSpent = wantsDrift && !state.autopilot;
        state.brakeExitArmed = false;
        state.driftPeakThrottle = 0;
        state.driftCenterCoastTime = 0;
        state.brakeTapAge = 99;
        if (throttleStraighten || tyreCatch) {
          // Crisp snap back straight: kill lingering sideways slide and pull the chassis squarely back to centre
          state.lateralVelocity *= throttleStraighten ? 0.22 : 0.45;
          state.driftAngle *= throttleStraighten ? 0.25 : 0.4;
          state.driftDepth *= 0.35;
          if (throttleStraighten) {
            state.visualYawVel = -prevDir * Math.max(3.2, Math.abs(state.visualYaw) * 6.5);
          }
        }
      }
    }
  }

  // Steering into the drift (-1 full counter .. +1 full lock in) sets the slip angle & sustained depth
  const intoDrift = state.driftDir !== 0 ? clamp(state.steerAmount * state.driftDir, -1, 1) : 0;
  const curveMatch = driftCurveMatch(currentSegment.curve, state.driftDir);
  if (state.driftDir !== 0) {
    const targetDriftAngle = state.driftDir * driftTargetAngle(intoDrift, state.driftDepth);
    const countering = intoDrift < -0.15;
    const strongCounter = intoDrift < -0.45;
    const depthRate = strongCounter
      ? -(1.3 + Math.max(0, -intoDrift - 0.45) * 0.9)
      : countering
        ? -0.55
        : 0.48 + Math.max(0, intoDrift) * 0.4 + curveMatch * 0.22;
    state.driftDepth = clamp(state.driftDepth + depthRate * dt, 0, 1);
    // Counter-steering briskly unwinds the Ferrari's nose back toward 0° so angle always matches tyre grip
    const angleRate =
      countering && Math.abs(targetDriftAngle) < Math.abs(state.driftAngle)
        ? 8.5 + Math.max(0, -intoDrift - 0.2) * 5.0
        : 8.5;
    state.driftAngle += (targetDriftAngle - state.driftAngle) * Math.min(1, dt * angleRate);

    // Reward real corner drifting: charge builds in beats while sideways through a matching bend
    const chargeRate = driftChargeRate(state.driftAngle, currentSegment.curve, state.driftDir, state.beatPeriod);
    state.driftCharge = clamp(state.driftCharge + chargeRate * dt, 0, 1);
  } else {
    // Snappy straighten-up & smooth forward slingshot back toward the camera
    state.driftAngle += (0 - state.driftAngle) * Math.min(1, dt * 12.5);
    if (Math.abs(state.driftAngle) < 0.01) {
      state.driftAngle = 0;
    }
    state.driftDepth += (0 - state.driftDepth) * Math.min(1, dt * 5.8);
    if (state.driftDepth < 0.005) {
      state.driftDepth = 0;
    }
  }

  // --- 3. Longitudinal Speed, OutRun 2 SP Slipstreaming & Drift Exit Boost ---
  // The grass kills a boost
  state.boostTimer = offRoad ? 0 : Math.max(0, state.boostTimer - dt);

  // Smooth OutRun 2 SP slipstream intensity behind traffic ahead (adds up to +24 km/h top-end power!)
  const rawSlipstream = headless ? 0 : computeSlipstream(state, track);
  state.slipstream += (rawSlipstream - state.slipstream) * Math.min(1, dt * (rawSlipstream > state.slipstream ? 6.5 : 4.2));
  if (state.slipstream < 0.01 && rawSlipstream === 0) state.slipstream = 0;

  const boosting = state.boostTimer > 0;
  const slipstreamTop = MAX_SPEED * (1 + 0.075 * state.slipstream);
  // OutRun 2 SP drift-carry: drifting through a bend holds on to overspeed much longer
  // (sliding down a straight doesn't, or wiggling would beat cornering)
  const overspeedBleed = 0.35 - 0.29 * curveMatch;
  const topSpeed = Math.max(
    boosting ? MAX_SPEED * state.boostTop : slipstreamTop,
    state.speed - MAX_SPEED * overspeedBleed * dt,
  );
  // Brief brake tap while turning acts as an OutRun 2 weight-transfer kick instead of slamming speed down
  const isWeightTransferTap =
    wantsBrake &&
    state.brakeHoldTime <= DRIFT_BRAKE_KICK_TIME &&
    (Math.abs(rawSteer) >= DRIFT_ENTRY_STEER || state.driftDir !== 0);

  if (
    state.phase === 'countdown' ||
    state.phase === 'courseSelect' ||
    state.phase === 'select' ||
    state.phase === 'connect' ||
    state.phase === 'menu' ||
    state.phase === 'options' ||
    state.phase === 'carSelect' ||
    state.phase === 'characterSelect'
  ) {
    state.speed = 0;
  } else if (state.phase === 'finished') {
    // Up to speed however slowly it got here, then flat out and more down the run-off
    const top = MAX_SPEED * (state.finishLaunch === null ? 0.95 : 1.4);
    state.speed += Math.max(0, top - state.speed) * Math.min(1, dt * 25);
  } else if (state.phase === 'timeout') {
    // Engine cut: OutRun grace coast (momentum can still carry you across a checkpoint or finish!)
    if (state.timeoutStopped) {
      state.speed = 0;
    } else {
      state.speed = Math.max(0, state.speed - MAX_SPEED * 0.62 * dt);
    }
  } else if (crashed) {
    // updateCrash scrubs the speed off
  } else if (state.autopilot) {
    state.speed += (autopilotTargetSpeed - state.speed) * Math.min(1, dt * 2.2);
  } else if (wantsBrake) {
    state.speed += BRAKING * (isWeightTransferTap ? 0.18 : 1.0) * dt;
  } else if (boosting) {
    state.speed += BOOST_ACCEL * dt;
  } else if (wantsGas) {
    state.speed += ACCEL * (1 + 0.45 * state.slipstream) * dt;
  } else {
    state.speed += DECEL * dt;
  }

  // Sharp-corner grip understeer scrubs speed when ploughing through a tight bend without drifting;
  // drifting a matching curve carries full speed cleanly (only straight-line over-locking scrubs)!
  if (!boosting && !crashed) {
    if (
      state.driftDir === 0 &&
      Math.abs(currentSegment.curve) > GRIP_UNDERSTEER_CURVE &&
      state.steerAmount * currentSegment.curve > 0.35
    ) {
      const scrub = clamp((Math.abs(currentSegment.curve) - GRIP_UNDERSTEER_CURVE) / 1.8, 0, 1);
      state.speed += (-MAX_SPEED / 9) * scrub * dt;
      // Subtle OutRun 2 steering-limit chassis tremor telling you pure grip is saturating
      if (!headless && scrub > 0.25) {
        state.shake = Math.max(state.shake, 0.055 * scrub);
      }
    } else if (state.driftDir !== 0 && intoDrift > 0.35 && curveMatch < 0.25) {
      const deep = Math.max(0, Math.abs(state.driftAngle) - 0.68) / Math.max(0.05, DRIFT_MAX_ANGLE - 0.68);
      state.speed += DRIFT_DRAG * deep * intoDrift * dt;
    }
  }

  if (offRoad) {
    state.driftCharge = Math.max(0, state.driftCharge - dt * 1.6);
    if (state.speed > OFF_ROAD_LIMIT) {
      state.speed += OFF_ROAD_DECEL * dt;
    }
  }

  state.speed = clamp(state.speed, 0, topSpeed);

  state.position += state.speed * dt;
  while (state.position >= track.routes[state.routeId].length) {
    const next = nextRouteId(track, state.routeId, state.forkChoice);
    if (!next) {
      // End of the run-off: park at the end of the road
      state.position = track.routes[state.routeId].length - 1;
      state.speed = 0;
      break;
    }
    state.position -= track.routes[state.routeId].length;
    state.pickupCheckedTo -= track.routes[state.routeId].segments.length;
    state.routeId = next;
    state.forkLocked = false;
    // New road's centre line may be shifted sideways; keep the car where it is in the world
    state.playerX -= track.routes[state.routeId].segments[0].lateral;
    // Through a fork: split time against the par driver + OutRun checkpoint time extension
    const coastingTimeout = state.phase === 'timeout' && !state.timeoutStopped;
    if (!headless && (state.phase === 'racing' || coastingTimeout)) {
      state.parSplit = goldDelta(track, state);
      state.parSplitAge = 0;
      logStage(state, ROUTE_NAMES[track.parent[next] ?? 'trunk'], state.parSplit);
      if (state.timerMode === 'arcade' && !state.autopilot) {
        const miracle = coastingTimeout;
        if (miracle) {
          state.phase = 'racing';
          state.phaseTime = 0;
          state.timeoutStopped = false;
        }
        const before = state.timeRemaining;
        state.timeRemaining = clockAfterCheckpoint(track, next, 0, before);
        state.stageRescueEarned = 0;
        state.checkpointBanner = {
          age: 0,
          stage: track.depth[next] + 1,
          added: state.timeRemaining - before,
          split: state.parSplit,
          routeName: ROUTE_NAMES[next],
          miracle,
        };
      }
    }
  }

  // Mid-course checkpoint gates on linear Arcade Courses (Courses mode)
  if (track.arcadeCourse && !headless) {
    const cpSeg = track.arcadeCourse.checkpoints[state.nextCheckpointIdx];
    const canCrossCp = state.phase === 'racing' || (state.phase === 'timeout' && !state.timeoutStopped);
    if (canCrossCp && cpSeg !== undefined && state.position >= cpSeg * SEGMENT_LENGTH) {
      state.nextCheckpointIdx += 1;
      state.parSplit = goldDelta(track, state);
      state.parSplitAge = 0;
      logStage(state, track.arcadeCourse.stageNames[state.nextCheckpointIdx - 1] ?? `STAGE ${state.nextCheckpointIdx}`, state.parSplit);
      if (state.timerMode === 'arcade' && !state.autopilot) {
        const miracle = state.phase === 'timeout';
        if (miracle) {
          state.phase = 'racing';
          state.phaseTime = 0;
          state.timeoutStopped = false;
        }
        const before = state.timeRemaining;
        state.timeRemaining = clockAfterCheckpoint(track, 'trunk', state.nextCheckpointIdx, before);
        state.stageRescueEarned = 0;
        state.checkpointBanner = {
          age: 0,
          stage: state.nextCheckpointIdx + 1,
          added: state.timeRemaining - before,
          split: state.parSplit,
          routeName: track.arcadeCourse.stageNames[state.nextCheckpointIdx] ?? track.arcadeCourse.name,
          miracle,
        };
      }
    }
  }

  updateSky(state, track, dt);

  const finishIndex = track.routes[state.routeId].finishIndex;
  const canCrossFinish = state.phase === 'racing' || (state.phase === 'timeout' && !state.timeoutStopped);
  if (
    canCrossFinish &&
    finishIndex !== undefined &&
    state.position + PLAYER_Z >= finishIndex * SEGMENT_LENGTH
  ) {
    state.phase = 'finished';
    state.phaseTime = 0;
    state.boostTimer = 0;
    state.timeoutStopped = false;
    // Score the run: medal, and a bonus for every second under par
    const par = headless ? null : parFor(track, state);
    if (par !== null) {
      state.parResult = parResult(track, state.raceTime, par, tierMultiplier(state));
      state.score += state.parResult.bonus;
    }
    // (Whatever's still about would hide the moment: it goes in the flash)
    state.traffic = [];
    if (!headless) {
      const stage = track.arcadeCourse?.stageNames[state.nextCheckpointIdx];
      logStage(state, track.arcadeCourse ? (stage ?? 'FINAL STAGE') : ROUTE_NAMES[state.routeId], state.parResult?.delta ?? null);
      if (track.arcadeCourse) state.raceLog.best = loadCourseRecords()[track.arcadeCourse.id as ArcadeCourseId]?.bestTime ?? null;
    }
    if (!headless && !state.autopilot && track.arcadeCourse) {
      state.newBestRecord = saveCourseRecord(
        track.arcadeCourse.id as ArcadeCourseId,
        state.raceTime,
        state.parResult?.medal ?? null,
      );
    }
  } else if (state.phase === 'timeout' && !state.timeoutStopped && state.speed <= 15) {
    state.speed = 0;
    state.timeoutStopped = true;
    state.phaseTime = 0;
    state.timeoutCompletion = courseCompletionRatio(track, state);
    state.raceLog.kmToGo = kmToGo(track, state);
  }

  // --- 4. Lateral Steering, Drift Arc & Centrifugal Momentum ---
  const activeSpeedFactor = clamp(state.speed / MAX_SPEED, 0, 1.15);

  let targetLatVel: number;
  if (state.driftDir !== 0) {
    const baseDriftLat = state.driftDir * driftLine(intoDrift) * STEER_SPEED * profile.steerMult * activeSpeedFactor;
    if (intoDrift >= 0) {
      // Brief 0.14s ease-in prevents sudden entry yank while delivering immediate apex-tucking bite
      const entryT = clamp(state.driftAge / 0.14, 0, 1);
      const entryEase = 0.55 + 0.45 * (entryT * entryT * (3 - 2 * entryT));
      targetLatVel = baseDriftLat * entryEase;
    } else {
      // Counter-steering unwinds the nose first instead of crab-sliding against steeply rotated tyres,
      // opening outward lateral control smoothly as the car straightens!
      const straightness = clamp(1 - (Math.abs(state.driftAngle) - 0.28) / 0.72, 0.55, 1.0);
      targetLatVel = baseDriftLat * straightness;
    }
    // Tyres bite near the inside kerb: ease off the last of the dive so full lock skims the
    // apex instead of dropping the car on the grass (not at forks, where the edge moves)
    const inside = state.playerX * state.driftDir;
    if (currentSegment.fork === 0 && targetLatVel * state.driftDir > 0 && inside > 0.55) {
      targetLatVel *= clamp((0.98 - inside) / 0.43, 0, 1);
    }
  } else {
    // Crisp high-speed grip through sweeping bends; tighter hairpins reward kicking into a drift
    targetLatVel =
      state.steerAmount * STEER_SPEED * gripSteerScale(activeSpeedFactor, currentSegment.curve) * activeSpeedFactor;
  }

  const centrifugal =
    state.driftDir !== 0
      ? activeSpeedFactor *
        activeSpeedFactor *
        currentSegment.curve *
        CENTRIFUGAL_FORCE *
        driftCentrifugalMult(currentSegment.curve, state.driftDir)
      : gripCentrifugal(currentSegment.curve, activeSpeedFactor);

  const responseRate = state.driftDir !== 0 ? 20 : 24;
  // While crashed the car just slides where the impact threw it
  if (!crashed) {
    state.lateralVelocity += (targetLatVel - centrifugal - state.lateralVelocity) * Math.min(1, dt * responseRate);
  }

  const xLimit = 2.0 + FORK_SEPARATION * currentSegment.fork;
  state.playerX = clamp(state.playerX + state.lateralVelocity * dt, -xLimit, xLimit);
  // Steel barriers along a drop, and tunnel walls: the car scrapes along them, never through
  const railSide = state.playerX < 0 ? -1 : 1;
  const rail = railLimit(currentSegment, railSide);
  if (Math.abs(state.playerX) > rail) {
    state.playerX = railSide * rail;
    const hit = state.lateralVelocity * railSide;
    if (hit > 0) state.lateralVelocity *= -0.25;
    state.speed *= 1 - 0.5 * dt;
    if (!headless && state.speed > MAX_SPEED * 0.12) spawnRailSparks(state, railSide, hit);
  }
  if (Math.abs(state.playerX) >= xLimit - 0.01) {
    state.lateralVelocity *= 0.4;
  }

  // Past a fork's divider there's no changing roads, and hitting it head on is a crash
  const divider = route.dividerIndex;
  if (divider !== undefined && state.routeId === route.id && (state.position + PLAYER_Z) / SEGMENT_LENGTH >= divider) {
    if (!state.forkLocked) {
      state.forkLocked = true;
      if (!state.autopilot) state.forkChoice = state.playerX < 0 ? 'left' : 'right';
      if (!headless && hitDivider(state)) spawnImpactEffects(state, 'crash');
    }
    const side = state.forkChoice === 'left' ? -1 : 1;
    if (state.playerX * side < DIVIDER_HALF_WIDTH) {
      state.playerX = side * DIVIDER_HALF_WIDTH;
      if (state.lateralVelocity * side < 0) state.lateralVelocity = 0;
    }
  }

  // --- 5. Physically Grounded Spring-Damped 3D Car Yaw ---
  const gridHold = Boolean(state.startScreen) || (state.titleCard !== null && state.titleCard.age < TITLE_CARD_REVEAL_AT);
  const burnout = introBurnoutPose(state.phase, state.phaseTime, gridHold);
  if (burnout.active) {
    state.visualYaw = burnout.yaw;
    state.visualYawVel = 0;
    state.isBraking = burnout.braking;
    const prevT = clamp((prevPhaseTime + INTRO_BURNOUT_SECONDS) / INTRO_BURNOUT_SECONDS, 0, 1);
    if ((prevT < 0.24 && burnout.t >= 0.24) || (prevT < 0.72 && burnout.t >= 0.72)) {
      state.driftBackfireAge = 0;
    }
  } else {
    const headingFromSteer = state.steerAmount * 0.38 * clamp(0.35 + activeSpeedFactor, 0, 1);
    const slipFromLateral = clamp(state.lateralVelocity * 0.11, -0.25, 0.25);
    // Grip turns the body as far as it always did; a drift unlocks the full ±42° sideways powerslide!
    const targetYaw =
      state.driftDir !== 0
        ? clamp(state.driftAngle + state.steerAmount * 0.06, -1, 1)
        : clamp((headingFromSteer + slipFromLateral) * GRIP_YAW_SCALE, -0.52 * GRIP_YAW_SCALE, 0.52 * GRIP_YAW_SCALE);

    // Smooth critically-damped yaw spring so every intermediate rotation frame reads cleanly
    const stiffness = state.driftDir !== 0 ? 74 : 92;
    const damping = state.driftDir !== 0 ? 15.0 : 18.0;
    const yawAccel = (targetYaw - state.visualYaw) * stiffness - state.visualYawVel * damping;
    state.visualYawVel += yawAccel * dt;
    state.visualYaw = clamp(state.visualYaw + state.visualYawVel * dt, -1, 1);
    if (Math.abs(targetYaw) < 0.005 && Math.abs(state.visualYaw) < 0.005 && Math.abs(state.visualYawVel) < 0.01) {
      state.visualYaw = 0;
      state.visualYawVel = 0;
    }
  }

  // Keep the 3D world locked 1:1 to the native pixel grid at all speeds and boosts
  // (no 2D canvas zoom/roll resampling that softens pixels or cracks 1px road scanlines;
  // speed & boost rush comes from crisp 3D perspective FOV widening in renderer.ts).
  state.cameraRoll = 0;
  state.cameraZoom = 1;
  updateCameraFov(state, dt);

  // --- 6. Parallax Scroll ---
  const curveScroll = currentSegment.curve * activeSpeedFactor * dt * 152;
  state.skyOffset += curveScroll * 0.4;
  state.mountainOffset += curveScroll * 1.1;
  state.hillOffset += curveScroll * 2.2;

  // The par driver only needs the physics (and the pickups, which steer the autopilot)
  if (headless) {
    collectPickups(state, track);
    return;
  }

  // --- 7. Traffic: drive it on, check hits, and reward near misses ---
  if (state.phase === 'racing' || state.phase === 'finished' || state.phase === 'timeout') {
    updateTraffic(state, track, dt);
  }
  if (state.phase !== 'finished') spawnImpactEffects(state, checkTrafficCollisions(state, track));
  updateCrashEffects(state);
  const nearMissSide = checkNearMiss(state, track);
  if (nearMissSide !== 0) {
    state.weaveChain = state.nearMissAge < WEAVE_CHAIN_WINDOW ? state.weaveChain + 1 : 1;
    const links = Math.min(WEAVE_CHAIN_MAX, state.weaveChain) - 1;
    extendBoost(state, NEAR_MISS_BOOST + NEAR_MISS_BOOST_PER_LINK * links);
    state.nearMissAge = 0;
    if (state.phase === 'racing') state.raceLog.closeCalls += 1;
    state.nearMissSide = nearMissSide;
    if (state.driftDir !== 0) state.driftCharge = clamp(state.driftCharge + 0.12, 0, 1);
    scoreDrift(state, 3 + links);
    state.driftCalloutText = state.weaveChain >= 2 ? `CLOSE CALL X${state.weaveChain}!` : 'CLOSE CALL!';
    state.driftCalloutKind = 'nearMiss';
    state.driftCalloutAge = 0;
    const nmPlace = playerCarPlacement(state.visualYaw, state.driftDepth, CAR_CANVAS_WIDTH, CAR_CANVAS_HEIGHT);
    const sx = nmPlace.x + (nearMissSide < 0 ? nmPlace.w * 0.14 : nmPlace.w * 0.86);
    const sy = nmPlace.groundY + nmPlace.h * 0.62;
    for (let k = 0; k < 14; k++) {
      state.particles.push({
        x: sx + (Math.random() - 0.5) * 14,
        y: sy + (Math.random() - 0.5) * 18,
        vx: -nearMissSide * (70 + Math.random() * 110) + (Math.random() - 0.5) * 40,
        vy: -55 + Math.random() * 90,
        size: 3 + Math.random() * 3,
        life: 0,
        maxLife: 0.22 + Math.random() * 0.18,
        kind: 'spark',
        color: k % 2 === 0 ? '#2cf6ff' : '#ffe96b',
      });
    }
  }
  // Apex Kerb Clip bonus: skimming the inside rumble strip while drifting a sharp bend!
  if (
    state.phase === 'racing' &&
    !crashed &&
    !offRoad &&
    state.driftDir !== 0 &&
    currentSegment.fork === 0 &&
    state.apexCooldown <= 0 &&
    curveMatch >= 0.35
  ) {
    const insideReach = state.playerX * state.driftDir;
    if (insideReach >= 0.76 && insideReach <= 1.03) {
      state.apexClipAge = 0;
      state.apexCooldown = 1.35;
      state.driftCharge = clamp(state.driftCharge + 0.22, 0, 1);
      state.speed = Math.min(BOOST_MAX_SPEED, state.speed + MAX_SPEED * 0.035);
      scoreDrift(state, 6);
      state.driftCalloutText = 'APEX CLIP!';
      state.driftCalloutKind = 'apex';
      state.driftCalloutAge = 0;
      const apPlace = playerCarPlacement(state.visualYaw, state.driftDepth, CAR_CANVAS_WIDTH, CAR_CANVAS_HEIGHT);
      const ax = apPlace.x + (state.driftDir > 0 ? apPlace.w * 0.82 : apPlace.w * 0.18);
      const ay = apPlace.groundY + apPlace.h * 0.78;
      for (let k = 0; k < 16; k++) {
        state.particles.push({
          x: ax + (Math.random() - 0.5) * 14,
          y: ay + (Math.random() - 0.5) * 8,
          vx: -state.driftDir * (90 + Math.random() * 140) + (Math.random() - 0.5) * 45,
          vy: -65 - Math.random() * 95,
          size: 3.5 + Math.random() * 3,
          life: 0,
          maxLife: 0.2 + Math.random() * 0.18,
          kind: 'spark',
          color: k % 3 === 0 ? '#ffffff' : '#ffe96b',
        });
      }
    }
  }
  updateRoadBeats(state, track, dt);

  // --- 7b. Music pickups: fill the groove meter, which drives the boost tiers ---
  const { vinyls } = collectPickups(state, track);
  if (!headless && vinyls > 0) {
    const rescueSec = vinyls * VINYL_TIME_RESCUE;
    awardTimeRescue(
      state,
      rescueSec,
      vinyls > 1 ? `+${rescueSec.toFixed(1)}S VINYLS` : '+0.5S VINYL',
    );
  }
  updateScore(state, dt);

  // --- 8. Update Drift Smoke, Sparks, Off-Road Dust & Skid Marks ---
  updateDriftEffects(state, sprites, dt, offRoad, activeSpeedFactor, currentSegment.curve, throttle);
}

/** Sparks and smoke where the car hit: a big burst for a crash, a few sparks for a bump. */
function spawnImpactEffects(state: GameState, impact: Impact): void {
  if (!impact) return;
  const x = SCREEN_WIDTH / 2;
  const y = SCREEN_HEIGHT - 95;
  const sparks = impact === 'crash' ? 34 : 10;
  for (let i = 0; i < sparks; i++) {
    const a = -Math.PI * Math.random();
    const v = (impact === 'crash' ? 260 : 160) + Math.random() * 260;
    state.particles.push({
      x: x + (Math.random() - 0.5) * 120,
      y: y + (Math.random() - 0.5) * 30,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v,
      size: 4 + Math.random() * 4,
      life: 0,
      maxLife: 0.25 + Math.random() * 0.3,
      kind: 'spark',
      color: Math.random() < 0.5 ? '#ffe96b' : Math.random() < 0.5 ? '#ff9a2e' : '#ffffff',
    });
  }
  if (impact === 'crash') {
    for (let i = 0; i < 16; i++) {
      state.particles.push({
        x: x + (Math.random() - 0.5) * 160,
        y: y + (Math.random() - 0.5) * 40,
        vx: (Math.random() - 0.5) * 160,
        vy: -30 - Math.random() * 80,
        size: 12 + Math.random() * 14,
        life: 0,
        maxLife: 0.6 + Math.random() * 0.6,
        kind: 'smoke',
        color: Math.random() < 0.5 ? '#e8e4f7' : '#8d86a8',
      });
    }
  }
}

/** Sparks off the barrier, from the side of the car that's against it; a shower for a hard hit */
function spawnRailSparks(state: GameState, side: -1 | 1, hit: number): void {
  for (let i = 0; i < (hit > 0.5 ? 12 : 2); i++) {
    const v = 140 + Math.random() * 240;
    const a = Math.random() * 1.1;
    state.particles.push({
      x: SCREEN_WIDTH / 2 + side * (88 + Math.random() * 14),
      y: SCREEN_HEIGHT - 70 - Math.random() * 34,
      vx: -side * Math.cos(a) * v * (Math.random() < 0.7 ? 0.6 : -0.3),
      vy: -Math.sin(a) * v,
      size: 3 + Math.random() * 3,
      life: 0,
      maxLife: 0.18 + Math.random() * 0.25,
      kind: 'spark',
      color: Math.random() < 0.5 ? '#ffe96b' : Math.random() < 0.5 ? '#ff9a2e' : '#ffffff',
    });
  }
}

/** Midair smoke/spark trail during a 3D crash flip, plus a touchdown slam burst back on the wheels */
function updateCrashEffects(state: GameState): void {
  const c = state.crash;
  if (!c) return;
  const pose = computeCrashPose(c);
  const depthZoom = PLAYER_Z / (PLAYER_Z + pose.worldZ);
  const horizonY = SCREEN_HEIGHT * 0.5;
  const groundX = SCREEN_WIDTH / 2 + pose.screenDx * depthZoom;
  const groundY = horizonY + (SCREEN_HEIGHT - 30 - horizonY) * depthZoom;
  const airPx = pose.worldY * (CAMERA_DEPTH / (PLAYER_Z + pose.worldZ)) * (SCREEN_HEIGHT / 2);

  if (pose.phase === 'air') {
    if (Math.random() < 0.55) {
      state.particles.push({
        x: groundX + (Math.random() - 0.5) * 90 * depthZoom,
        y: groundY - airPx - 20 * depthZoom + (Math.random() - 0.5) * 40 * depthZoom,
        vx: -c.dir * (30 + Math.random() * 50) + (Math.random() - 0.5) * 40,
        vy: 30 + Math.random() * 50,
        size: (8 + Math.random() * 8) * depthZoom,
        life: 0,
        maxLife: 0.35 + Math.random() * 0.25,
        kind: 'smoke',
        color: Math.random() < 0.5 ? '#ded8ee' : '#8a82a6',
      });
    }
    if (Math.random() < 0.45) {
      state.particles.push({
        x: groundX + (Math.random() - 0.5) * 80 * depthZoom,
        y: groundY - airPx - 16 * depthZoom + (Math.random() - 0.5) * 35 * depthZoom,
        vx: (Math.random() - 0.5) * 180,
        vy: -40 + Math.random() * 110,
        size: 3.5 + Math.random() * 2.5,
        life: 0,
        maxLife: 0.2 + Math.random() * 0.16,
        kind: 'spark',
        color: Math.random() < 0.5 ? '#ffe96b' : '#ff8a36',
      });
    }
  } else if (!c.landedBurst) {
    // Touchdown slam! Suspension compresses, screen thumps, sparks & dust ring fly out from under the tires
    c.landedBurst = true;
    state.shake = Math.max(state.shake, 0.55);
    for (let i = 0; i < 22; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      state.particles.push({
        x: groundX + side * (20 + Math.random() * 65) * depthZoom,
        y: groundY - 4,
        vx: side * (100 + Math.random() * 190),
        vy: -35 - Math.random() * 95,
        size: 3.5 + Math.random() * 3.5,
        life: 0,
        maxLife: 0.24 + Math.random() * 0.22,
        kind: 'spark',
        color: i % 3 === 0 ? '#ffffff' : i % 2 === 0 ? '#ffe96b' : '#ff7b29',
      });
    }
    for (let i = 0; i < 14; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      state.particles.push({
        x: groundX + side * (15 + Math.random() * 75) * depthZoom,
        y: groundY,
        vx: side * (55 + Math.random() * 95),
        vy: -12 - Math.random() * 35,
        size: 10 + Math.random() * 10,
        life: 0,
        maxLife: 0.45 + Math.random() * 0.35,
        kind: 'smoke',
        color: Math.random() < 0.5 ? '#eae6f7' : '#a8a0c2',
      });
    }
  }
}

/** Streaks emitted per tyre per second in super mode */
const STREAK_RATE = 120;
const MAX_STREAKS = 320;
/** Extra streaks per tyre fired on each beat in super mode */
const STREAK_BURST = 16;

/**
 * Super mode: glowing streaks fly back from each rear tyre towards the camera. They move
 * out along a line from a vanishing point above the car through the tyre, accelerating and
 * widening like something rushing past you.
 */
function updateLightStreaks(
  state: GameState,
  lx: number,
  ly: number,
  rx: number,
  ry: number,
  dt: number,
  speedRatio: number,
): void {
  if (state.driftDir !== 0) {
    state.lightStreaks.length = 0;
    state.streakBurst = 0;
    return;
  }

  for (let i = state.lightStreaks.length - 1; i >= 0; i--) {
    const s = state.lightStreaks[i];
    s.r *= Math.exp(s.growth * dt);
    s.life -= dt;
    if (s.life <= 0) state.lightStreaks.splice(i, 1);
  }

  if (state.boostTimer <= 0 || speedRatio < 0.15) return;
  const { vpX, vpY } = streakVanishingPoint(lx, ly, rx, ry, state.visualYaw);
  const tyres: Array<[number, number, 0 | 1]> = [
    [lx, ly, 0],
    [rx, ry, 1],
  ];
  // On each beat in super mode, the tyres fire an extra burst
  const burst = state.streakBurst > 0 ? STREAK_BURST : 0;
  state.streakBurst = 0;
  for (const [x, y, tyre] of tyres) {
    const baseAngle = Math.atan2(y - vpY, x - vpX);
    const r0 = Math.hypot(x - vpX, y - vpY);
    const count = Math.floor(STREAK_RATE * dt + Math.random()) + burst;
    for (let k = 0; k < count && state.lightStreaks.length < MAX_STREAKS; k++) {
      // Fan tightly around the 3D-rotated tyre beam line
      const angle = baseAngle + (Math.random() - 0.5) * 0.28;
      const life = 0.3 + Math.random() * 0.25;
      state.lightStreaks.push({
        vpX,
        vpY,
        dirX: Math.cos(angle),
        dirY: Math.sin(angle),
        r: r0 * (0.9 + Math.random() * 0.15),
        r0,
        growth: (2.2 + Math.random() * 1.6) * (0.5 + 0.5 * speedRatio),
        life,
        maxLife: life,
        tyre,
      });
    }
  }
}

function updateDriftEffects(
  state: GameState,
  sprites: SpriteAtlas,
  dt: number,
  offRoad: boolean,
  speedRatio: number,
  roadCurve: number,
  throttle: number,
): void {
  const { anchors } = playerCarPose(state, sprites.car);
  const basePlace = playerCarPlacement(state.visualYaw, state.driftDepth, CAR_CANVAS_WIDTH, CAR_CANVAS_HEIGHT);
  const gridHold = Boolean(state.startScreen) || (state.titleCard !== null && state.titleCard.age < TITLE_CARD_REVEAL_AT);
  const burnout = introBurnoutPose(state.phase, state.phaseTime, gridHold);
  updateWheels(state, throttle, burnout.active, dt);
  const scaleX = basePlace.scaleX * burnout.scaleMult;
  const scaleY = basePlace.scaleY * burnout.scaleMult;
  const placeW = CAR_CANVAS_WIDTH * scaleX;
  const placeH = CAR_CANVAS_HEIGHT * scaleY;
  const place = {
    x: basePlace.x + (basePlace.w - placeW) * 0.5 + burnout.offsetX,
    groundY: basePlace.groundY + (basePlace.h - placeH) + burnout.offsetY,
    scaleX,
    scaleY,
  };

  const leftWheelX = place.x + anchors.leftTire.x * place.scaleX;
  const leftWheelY = place.groundY + anchors.leftTire.y * place.scaleY;
  const rightWheelX = place.x + anchors.rightTire.x * place.scaleX;
  const rightWheelY = place.groundY + anchors.rightTire.y * place.scaleY;

  updateLightStreaks(state, leftWheelX, leftWheelY, rightWheelX, rightWheelY, dt, speedRatio);

  const horizonY = SCREEN_HEIGHT * 0.5;
  const cx = SCREEN_WIDTH / 2;
  const moving = speedRatio > 0.01;
  const baseDy = moving ? (230 + speedRatio * 360) * dt : 0;
  const lateralSweep = moving ? (state.lateralVelocity * 38 + roadCurve * speedRatio * 26) * dt : 0;
  const fadeRate = moving ? 1.65 : 0.22;
  for (let i = state.skidMarks.length - 1; i >= 0; i--) {
    const mark = state.skidMarks[i];
    if (moving) {
      // Perspective expansion: marks closer to the camera move faster and widen outward from road centre
      const k1 = 1 + baseDy / Math.max(40, mark.y1 - horizonY);
      const k2 = 1 + baseDy / Math.max(40, mark.y2 - horizonY);
      mark.y1 += baseDy * (0.85 + 0.3 * clamp((mark.y1 - horizonY) / (SCREEN_HEIGHT - horizonY), 0, 1));
      mark.y2 += baseDy * (0.85 + 0.3 * clamp((mark.y2 - horizonY) / (SCREEN_HEIGHT - horizonY), 0, 1));
      mark.x1 = cx + (mark.x1 - cx) * k1 - lateralSweep;
      mark.x2 = cx + (mark.x2 - cx) * k2 - lateralSweep;
    }
    mark.alpha -= dt * fadeRate;
    if (mark.alpha <= 0 || (mark.y1 > SCREEN_HEIGHT + 12 && mark.y2 > SCREEN_HEIGHT + 12)) {
      state.skidMarks.splice(i, 1);
    }
  }

  // Burnout-into-grid intro: thick billowing tire smoke, curving rubber tracks & hot exhaust sparks
  if (burnout.active && burnout.smoke > 0.05) {
    state.skidMarks.push({
      x1: leftWheelX,
      y1: leftWheelY,
      x2: rightWheelX,
      y2: rightWheelY,
      alpha: 0.56 * burnout.smoke,
    });
    for (const [wx, wy] of [
      [leftWheelX, leftWheelY],
      [rightWheelX, rightWheelY],
    ] as const) {
      for (let k = 0; k < 2; k++) {
        if (Math.random() < burnout.smoke) {
          state.particles.push({
            x: wx + (Math.random() - 0.5) * 20,
            y: wy + (Math.random() - 0.5) * 8,
            vx: -75 - Math.random() * 65 + (Math.random() - 0.5) * 45,
            vy: -14 - Math.random() * 28,
            size: 14 + Math.random() * 11,
            life: 0,
            maxLife: 0.62 + Math.random() * 0.42,
            kind: 'smoke',
            color: Math.random() > 0.4 ? '#f2eefc' : '#c6bedb',
            front: true,
          });
        }
      }
      if (Math.random() < 0.28 * burnout.smoke) {
        state.particles.push({
          x: wx + (Math.random() - 0.5) * 12,
          y: wy - 2,
          vx: -90 - Math.random() * 110,
          vy: -35 - Math.random() * 65,
          size: 3.5 + Math.random() * 2.5,
          life: 0,
          maxLife: 0.16 + Math.random() * 0.14,
          kind: 'spark',
          color: Math.random() > 0.35 ? '#ffe96b' : '#ff8a2e',
        });
      }
    }
  } else if (state.phase === 'countdown' && !gridHold && state.phaseTime >= 0) {
    // Staging on the grid: warm wisps rising lazily off the freshly-heated rear tires
    for (const [wx, wy] of [
      [leftWheelX, leftWheelY],
      [rightWheelX, rightWheelY],
    ] as const) {
      if (Math.random() < 0.22) {
        state.particles.push({
          x: wx + (Math.random() - 0.5) * 16,
          y: wy - 2,
          vx: (Math.random() - 0.5) * 24,
          vy: -22 - Math.random() * 24,
          size: 8 + Math.random() * 7,
          life: 0,
          maxLife: 0.5 + Math.random() * 0.35,
          kind: 'smoke',
          color: '#e6e0f5',
        });
      }
    }
  }

  // Explosive GO! launch burnout smoke & twin straight rubber strips off the starting line
  if (state.phase === 'racing' && state.raceTime < 0.72 && state.speed > 180) {
    const launchFade = 1 - state.raceTime / 0.72;
    state.skidMarks.push({
      x1: leftWheelX,
      y1: leftWheelY,
      x2: rightWheelX,
      y2: rightWheelY,
      alpha: 0.62 * launchFade,
    });
    for (const [wx, wy] of [
      [leftWheelX, leftWheelY],
      [rightWheelX, rightWheelY],
    ] as const) {
      if (Math.random() < 0.92 * launchFade + 0.15) {
        state.particles.push({
          x: wx + (Math.random() - 0.5) * 18,
          y: wy + (Math.random() - 0.5) * 6,
          vx: (wx < SCREEN_WIDTH / 2 ? -1 : 1) * (35 + Math.random() * 65),
          vy: 12 + Math.random() * 32,
          size: 14 + Math.random() * 10 * launchFade,
          life: 0,
          maxLife: 0.48 + Math.random() * 0.28,
          kind: 'smoke',
          color: Math.random() > 0.35 ? '#f0ecfa' : '#beb6d6',
          front: true,
        });
      }
    }
  }

  // Hard braking: a puff and a short dark streak as the tyres bite
  if (!offRoad && wheelsBiting(state)) {
    state.skidMarks.push({ x1: leftWheelX, y1: leftWheelY, x2: rightWheelX, y2: rightWheelY, alpha: 0.4 });
    for (const [wx, wy] of [[leftWheelX, leftWheelY], [rightWheelX, rightWheelY]]) {
      if (Math.random() > 0.45) continue;
      state.particles.push({
        x: wx + (Math.random() - 0.5) * 14,
        y: wy + 2,
        vx: (Math.random() - 0.5) * 40,
        vy: 14 + Math.random() * 22,
        size: 8 + Math.random() * 6,
        life: 0,
        maxLife: 0.3 + Math.random() * 0.2,
        kind: 'smoke',
        color: '#dcd8e8',
        front: true,
      });
    }
  }

  const isSliding = !offRoad && Math.abs(state.driftAngle) > 0.19 && speedRatio > 0.35;
  if (isSliding) {
    state.skidMarks.push({
      x1: leftWheelX,
      y1: leftWheelY,
      x2: rightWheelX,
      y2: rightWheelY,
      alpha: Math.min(0.78, 0.26 + Math.abs(state.driftAngle) * 0.56),
    });

    // OutRun 2 volumetric twin-wheel billowing tyre smoke streams trailing behind the car,
    // rising upward and expanding into large clouds as they roll back toward the camera!
    const wheelCoords: Array<[number, number, number, boolean]> = [
      [leftWheelX, leftWheelY, 1.0, true],
      [rightWheelX, rightWheelY, 1.0, true],
    ];
    if (anchors.frontTire && Math.abs(state.driftAngle) > 0.55) {
      wheelCoords.push([
        place.x + anchors.frontTire.x * place.scaleX,
        place.groundY + anchors.frontTire.y * place.scaleY,
        0.72,
        false,
      ]);
    }
    const chargeTier = driftLevel(state.driftCharge);
    const slipIntensity = clamp((Math.abs(state.driftAngle) - 0.18) / 0.72, 0.25, 1);
    const smokeScale = 0.72 + slipIntensity * 0.28 + state.driftDepth * 0.16;
    // Trailing wake behind the sideways tail + road curve sweep
    const tailWakeX = -state.visualYaw * (105 + speedRatio * 85);
    const smokeSweepX = -state.lateralVelocity * 32 - roadCurve * speedRatio * 22;
    for (const [wx, wy, weight, isRear] of wheelCoords) {
      if (Math.random() < (0.36 + slipIntensity * 0.24) * weight) {
        const outward = (wx - cx) * 0.4;
        state.particles.push({
          x: wx - state.visualYaw * (isRear ? 8 : 2) + (Math.random() - 0.5) * 10,
          y: wy + (isRear ? 4 : 2) + (Math.random() - 0.5) * 5,
          vx: tailWakeX + outward + smokeSweepX * 0.65 + (Math.random() - 0.5) * 42,
          // Pulls slightly behind the tyre first, then upward buoyancy lifts it into rising clouds
          vy: (isRear ? 22 : 8) + Math.random() * 26,
          size: (11 + Math.random() * 7) * smokeScale * weight,
          life: 0,
          maxLife: 0.44 + Math.random() * 0.22 + state.driftDepth * 0.08,
          kind: 'smoke',
          color:
            chargeTier >= 3 && Math.random() < 0.18
              ? '#ffe0f1'
              : Math.random() > 0.4
                ? '#f2f1f8'
                : '#cfd0dc',
          front: isRear,
        });
      }
    }

    // Twin-pipe exhaust backfire sparks when whipping into a skid swap
    if (state.driftBackfireAge < 0.14) {
      for (const ex of anchors.exhausts) {
        const exX = place.x + ex.x * place.scaleX;
        const exY = place.groundY + ex.y * place.scaleY;
        for (let b = 0; b < 2; b++) {
          state.particles.push({
            x: exX + (Math.random() - 0.5) * 6,
            y: exY + (Math.random() - 0.5) * 4,
            vx: (Math.random() - 0.5) * 70 - state.visualYaw * 40,
            vy: 65 + Math.random() * 80,
            size: 3.5 + Math.random() * 3.5,
            life: 0,
            maxLife: 0.14 + Math.random() * 0.12,
            kind: 'spark',
            color: b === 0 ? '#ffe96b' : '#ff6b2b',
          });
        }
      }
    }

    if (state.driftCharge > 0.15) {
      // Spark colour shows the mini-turbo level: white while charging, then blue, orange, pink
      const level = driftLevel(state.driftCharge);
      const charged = level > 0;
      const deepSweet = Math.abs(state.driftAngle) >= 0.76;
      const sparkCount = level + (deepSweet ? 2 : 1);
      const [outerX, outerY] =
        state.visualYaw > 0 ? [leftWheelX, leftWheelY] : [rightWheelX, rightWheelY];
      const [innerX, innerY] =
        state.visualYaw > 0 ? [rightWheelX, rightWheelY] : [leftWheelX, leftWheelY];
      for (let s = 0; s < sparkCount; s++) {
        const useInner = deepSweet && s === sparkCount - 1;
        const sx = useInner ? innerX : outerX;
        const sy = useInner ? innerY : outerY;
        const sparkColor = charged
          ? Math.random() > 0.3
            ? DRIFT_LEVELS[level - 1].colour
            : '#ffe96b'
          : deepSweet
            ? '#ffe96b'
            : '#e8e4f7';
        state.particles.push({
          x: sx + (Math.random() - 0.5) * 10,
          y: sy - 2,
          vx: -Math.sign(state.visualYaw || 1) * (115 + Math.random() * 155),
          vy: -55 - Math.random() * 95,
          size: charged || deepSweet ? 5.2 : 4,
          life: 0,
          maxLife: 0.16 + Math.random() * 0.15,
          kind: 'spark',
          color: sparkColor,
        });
      }
    }
  }

  if (offRoad && speedRatio > 0.2) {
    for (const [wx, wy] of [
      [leftWheelX, leftWheelY],
      [rightWheelX, rightWheelY],
    ]) {
      if (Math.random() < 0.7) {
        state.particles.push({
          x: wx + (Math.random() - 0.5) * 14,
          y: wy,
          vx: (Math.random() - 0.5) * 70,
          vy: -30 + Math.random() * 50,
          size: 6 + Math.random() * 6,
          life: 0,
          maxLife: 0.24 + Math.random() * 0.18,
          kind: 'dust',
          color: Math.random() > 0.5 ? '#26787a' : '#7a5a4d',
        });
      }
    }
  }

  for (let i = state.particles.length - 1; i >= 0; i--) {
    const p = state.particles[i];
    p.life += dt;
    if (p.life >= p.maxLife) {
      state.particles.splice(i, 1);
      continue;
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.kind === 'spark') {
      p.vy += 340 * dt;
    } else if (p.kind === 'smoke') {
      // Gently rise and expand as the wispy smoke trails behind the car
      p.vy = Math.max(p.vy - 135 * dt, -85);
      p.size += dt * (28 + Math.min(58, p.size * 0.95));
      p.vx *= Math.exp(-0.9 * dt);
    } else {
      p.size += dt * 14;
    }
  }

  if (state.particles.length > 240) {
    state.particles.splice(0, state.particles.length - 240);
  }
}

void bootstrap();
