import type { CarSpriteSet } from './assets/carSprite';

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

export type RoadsideSpriteKind =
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
  | 'column';

export interface RoadsideSprite {
  kind: RoadsideSpriteKind;
  /** Offset in road-half-width units (e.g. -1.4 is left of the road, +1.4 is right) */
  offset: number;
  /** Visual scale multiplier */
  scale: number;
}

export interface RoadSegment {
  index: number;
  p1: SegmentPoint;
  p2: SegmentPoint;
  /** Horizontal bend applied per segment (negative = left, positive = right) */
  curve: number;
  /** Vertical clip line (screen Y) computed during road render for hill occlusion */
  clip: number;
  /** Alternating stripe parity for classic 80s speed perception */
  isLight: boolean;
  /** Named neighborhood/biome zone for progression feel */
  zoneName: string;
  /** Per-zone alternating ground/verge colors so upcoming zones are visible ahead */
  grassLight: string;
  grassDark: string;
  sprites: RoadsideSprite[];
}

export interface Track {
  segments: RoadSegment[];
  length: number;
}

export interface InputState {
  accelerate: boolean;
  brake: boolean;
  left: boolean;
  right: boolean;
  drift: boolean;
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
}

export interface SkidMark {
  /** Normalized horizontal offset on screen relative to car center */
  x1: number;
  x2: number;
  y: number;
  alpha: number;
}

export interface GameState {
  /** Player forward distance along the track (world Z units) */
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
  /** Visual tail-out slip angle (-1..+1) */
  driftAngle: number;
  /** Spring-smoothed car body yaw (-1..+1 -> -28°..+28°) for accurate 3D rotation */
  visualYaw: number;
  /** Angular velocity for natural chassis settle out of drifts */
  visualYawVel: number;
  /** Drift charge (0..1) that grants an exit boost when released */
  driftCharge: number;
  /** Remaining post-drift mini-turbo boost duration in seconds */
  boostTimer: number;
  /** Whether brake lights should illuminate */
  isBraking: boolean;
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
  /** Smoothed frames per second */
  fps: number;
  /** Completed laps */
  lap: number;
  /** Demo autopilot mode so the undulating road can be previewed hands-free */
  autopilot: boolean;
}

export interface SpriteAtlas {
  /** Road texture sprites sliced scanline-by-scanline to undulate with curves & hills */
  roadLight: HTMLCanvasElement;
  roadDark: HTMLCanvasElement;
  /** Seamless horizontally tileable background layers */
  mountains: HTMLCanvasElement;
  hills: HTMLCanvasElement;
  /** 3D-projected 17-angle × 2-wheel-frame high-detail sports car sprite set */
  car: CarSpriteSet;
  /** Roadside props */
  props: Record<RoadsideSpriteKind, HTMLCanvasElement>;
}
