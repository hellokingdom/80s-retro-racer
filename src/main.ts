import './style.css';
import {
  CAR_CANVAS_HEIGHT,
  CAR_CANVAS_WIDTH,
  yawToFrameIndex,
} from './assets/carSprite';
import { buildSpriteAtlas } from './assets/sprites';
import {
  ACCEL,
  BOOST_ACCEL,
  BOOST_MAX_SPEED,
  BRAKING,
  CENTRIFUGAL_FORCE,
  DECEL,
  DRIFT_BOOST_DURATION,
  DRIFT_BOOST_THRESHOLD,
  DRIFT_CENTRIFUGAL_MULT,
  DRIFT_CHARGE_RATE,
  DRIFT_DRAG,
  DRIFT_MIN_SPEED_RATIO,
  DRIFT_STEER_MULT,
  FIXED_DT,
  MAX_SPEED,
  OFF_ROAD_DECEL,
  OFF_ROAD_LIMIT,
  SCREEN_HEIGHT,
  SCREEN_WIDTH,
  SEGMENT_LENGTH,
  STEER_SPEED,
} from './engine/constants';
import { InputController } from './engine/input';
import { clamp } from './engine/projection';
import { renderFrame } from './engine/renderer';
import { buildDemoTrack } from './engine/track';
import type { GameState, InputState, SpriteAtlas, Track } from './types';

function bootstrap(): void {
  const canvas = document.getElementById('game-canvas') as HTMLCanvasElement | null;
  const bezel = document.querySelector('.crt-bezel');
  if (!canvas) {
    throw new Error('Missing #game-canvas element');
  }

  const RESOLUTION_SCALES = { high: 1, low: 0.5 } as const;
  let resolution: keyof typeof RESOLUTION_SCALES = 'high';

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not initialize 2D context');
  }

  /** Resize the backing store; the game keeps drawing in 960x540 logical units. */
  const applyResolution = (): void => {
    const scale = RESOLUTION_SCALES[resolution];
    canvas.width = Math.round(SCREEN_WIDTH * scale);
    canvas.height = Math.round(SCREEN_HEIGHT * scale);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.imageSmoothingEnabled = false;
  };
  applyResolution();

  const sprites = buildSpriteAtlas();
  const track = buildDemoTrack();

  const state: GameState = {
    position: 0,
    playerX: 0,
    lateralVelocity: 0,
    speed: MAX_SPEED * 0.65,
    steerAmount: 0,
    driftDir: 0,
    driftAngle: 0,
    visualYaw: 0,
    visualYawVel: 0,
    driftCharge: 0,
    boostTimer: 0,
    isBraking: false,
    particles: [],
    skidMarks: [],
    skyOffset: 0,
    mountainOffset: 0,
    hillOffset: 0,
    time: 0,
    fps: 60,
    lap: 1,
    autopilot: true,
  };

  const input = new InputController({
    onToggleAutopilot: () => {
      state.autopilot = !state.autopilot;
    },
    onToggleScanlines: () => {
      bezel?.classList.toggle('no-scanlines');
    },
    onToggleResolution: () => {
      resolution = resolution === 'high' ? 'low' : 'high';
      applyResolution();
    },
  });

  let lastTimestamp = performance.now();
  let accumulator = 0;
  let fpsFrameCount = 0;
  let fpsLastSample = lastTimestamp;

  const frame = (now: number): void => {
    const rawDt = Math.min(0.1, (now - lastTimestamp) / 1000);
    lastTimestamp = now;
    accumulator += rawDt;

    fpsFrameCount += 1;
    const fpsElapsed = now - fpsLastSample;
    if (fpsElapsed >= 250) {
      state.fps = Math.round((fpsFrameCount * 1000) / fpsElapsed);
      fpsFrameCount = 0;
      fpsLastSample = now;
    }

    if (state.autopilot && input.hasDrivingInput()) {
      state.autopilot = false;
    }

    while (accumulator >= FIXED_DT) {
      stepSimulation(state, track, input.state, sprites, FIXED_DT);
      accumulator -= FIXED_DT;
    }

    renderFrame(ctx, track, state, sprites);
    requestAnimationFrame(frame);
  };

  requestAnimationFrame(frame);
}

function stepSimulation(
  state: GameState,
  track: Track,
  input: InputState,
  sprites: SpriteAtlas,
  dt: number,
): void {
  state.time += dt;

  const segIndex = Math.floor(state.position / SEGMENT_LENGTH) % track.segments.length;
  const currentSegment = track.segments[segIndex];
  const lookAheadSegment = track.segments[(segIndex + 10) % track.segments.length];
  const speedRatio = clamp(state.speed / MAX_SPEED, 0, 1.2);
  const offRoad = Math.abs(state.playerX) > 1.03;

  // --- 1. Determine Effective Controls (Manual vs. Stylish Autopilot) ---
  let rawSteer = 0;
  let wantsDrift = false;
  let wantsGas = false;
  let wantsBrake = false;

  if (state.autopilot) {
    wantsGas = true;
    const curve = currentSegment.curve;
    const aheadCurve = lookAheadSegment.curve;
    const targetX = clamp(-aheadCurve * 0.14, -0.52, 0.52);
    rawSteer = clamp((targetX - state.playerX) * 2.8 + curve * 0.14, -1, 1);
    wantsDrift = Math.abs(curve) > 1.9 && speedRatio > 0.55;
  } else {
    rawSteer = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    wantsDrift = input.drift;
    wantsGas = input.accelerate;
    wantsBrake = input.brake;
  }

  state.isBraking = wantsBrake && state.speed > 200;

  // Smooth steering ramp for responsive, non-twitchy handling
  const steerLerpRate = rawSteer !== 0 ? 9.5 : 11.0;
  state.steerAmount += (rawSteer - state.steerAmount) * Math.min(1, dt * steerLerpRate);
  if (Math.abs(state.steerAmount) < 0.01 && rawSteer === 0) {
    state.steerAmount = 0;
  }

  // --- 2. Drift State Machine (Manual Handbrake OR High-Speed Auto-Slide) ---
  const highSpeedCurveSlide =
    !offRoad &&
    speedRatio > 0.76 &&
    Math.abs(currentSegment.curve) > 2.2 &&
    Math.abs(state.steerAmount) > 0.65 &&
    Math.sign(state.steerAmount) === Math.sign(currentSegment.curve);

  const canDrift = !offRoad && speedRatio >= DRIFT_MIN_SPEED_RATIO;

  if (state.driftDir === 0) {
    if (canDrift && (wantsDrift || highSpeedCurveSlide) && Math.abs(state.steerAmount) > 0.22) {
      state.driftDir = state.steerAmount > 0 ? 1 : -1;
    }
  } else {
    const keepDrifting = canDrift && (wantsDrift || highSpeedCurveSlide);
    if (!keepDrifting) {
      if (state.driftCharge >= DRIFT_BOOST_THRESHOLD) {
        state.boostTimer = DRIFT_BOOST_DURATION;
      }
      state.driftDir = 0;
      state.driftCharge = 0;
    }
  }

  // Build drift charge & visual slip angle while sliding
  if (state.driftDir !== 0) {
    const intoDrift = state.steerAmount * state.driftDir; // -1 (counter) to +1 (deep)
    const targetDriftAngle = state.driftDir * clamp(0.64 + intoDrift * 0.36, 0.34, 1.0);
    state.driftAngle += (targetDriftAngle - state.driftAngle) * Math.min(1, dt * 8.0);

    const chargeRate = DRIFT_CHARGE_RATE * (0.65 + Math.max(0, intoDrift) * 0.65);
    state.driftCharge = clamp(state.driftCharge + chargeRate * dt, 0, 1);
  } else {
    state.driftAngle += (0 - state.driftAngle) * Math.min(1, dt * 8.5);
    if (Math.abs(state.driftAngle) < 0.01) {
      state.driftAngle = 0;
    }
  }

  // --- 3. Longitudinal Speed & Drift Exit Boost ---
  if (state.boostTimer > 0) {
    state.boostTimer = Math.max(0, state.boostTimer - dt);
  }

  const boosting = state.boostTimer > 0;
  const topSpeed = boosting ? BOOST_MAX_SPEED : MAX_SPEED;

  if (state.autopilot) {
    const targetSpeed = boosting ? BOOST_MAX_SPEED * 0.96 : MAX_SPEED * 0.84;
    state.speed += (targetSpeed - state.speed) * Math.min(1, dt * 2.2);
  } else if (boosting) {
    state.speed += BOOST_ACCEL * dt;
  } else if (wantsGas) {
    state.speed += ACCEL * dt;
  } else if (wantsBrake) {
    state.speed += BRAKING * dt;
  } else {
    state.speed += DECEL * dt;
  }

  if (state.driftDir !== 0 && !boosting) {
    state.speed += DRIFT_DRAG * Math.abs(state.driftAngle) * dt;
  }

  if (offRoad) {
    state.driftCharge = Math.max(0, state.driftCharge - dt * 1.6);
    if (state.speed > OFF_ROAD_LIMIT) {
      state.speed += OFF_ROAD_DECEL * dt;
    }
  }

  if (!boosting && state.speed > MAX_SPEED) {
    state.speed = Math.max(MAX_SPEED, state.speed - MAX_SPEED * 0.35 * dt);
  }
  state.speed = clamp(state.speed, 0, topSpeed);

  state.position += state.speed * dt;
  while (state.position >= track.length) {
    state.position -= track.length;
    state.lap += 1;
  }

  // --- 4. Lateral Steering, Drift Arc & Centrifugal Momentum ---
  const activeSpeedFactor = clamp(state.speed / MAX_SPEED, 0, 1.15);

  let targetLatVel: number;
  if (state.driftDir !== 0) {
    const arcInput = state.driftDir * 0.55 + state.steerAmount * 0.72;
    targetLatVel = arcInput * STEER_SPEED * DRIFT_STEER_MULT * activeSpeedFactor;
  } else {
    targetLatVel = state.steerAmount * STEER_SPEED * activeSpeedFactor;
  }

  const centrifugalMult = state.driftDir !== 0 ? DRIFT_CENTRIFUGAL_MULT : 1.0;
  const centrifugal =
    activeSpeedFactor * activeSpeedFactor * currentSegment.curve * CENTRIFUGAL_FORCE * centrifugalMult;

  const responseRate = state.driftDir !== 0 ? 5.2 : 10.5;
  state.lateralVelocity += (targetLatVel - centrifugal - state.lateralVelocity) * Math.min(1, dt * responseRate);

  state.playerX = clamp(state.playerX + state.lateralVelocity * dt, -2.0, 2.0);
  if (Math.abs(state.playerX) >= 1.99) {
    state.lateralVelocity *= 0.4;
  }

  // --- 5. Physically Grounded Spring-Damped 3D Car Yaw ---
  const headingFromSteer = state.steerAmount * 0.38 * clamp(0.35 + activeSpeedFactor, 0, 1);
  const slipFromLateral = clamp(state.lateralVelocity * 0.11, -0.25, 0.25);
  const targetYaw =
    state.driftDir !== 0
      ? clamp(state.driftAngle * 0.92 + state.steerAmount * 0.14, -1, 1)
      : clamp(headingFromSteer + slipFromLateral, -0.52, 0.52);

  const stiffness = state.driftDir !== 0 ? 78 : 115;
  const damping = state.driftDir !== 0 ? 14 : 17;
  const yawAccel = (targetYaw - state.visualYaw) * stiffness - state.visualYawVel * damping;
  state.visualYawVel += yawAccel * dt;
  state.visualYaw = clamp(state.visualYaw + state.visualYawVel * dt, -1, 1);
  if (Math.abs(targetYaw) < 0.005 && Math.abs(state.visualYaw) < 0.005 && Math.abs(state.visualYawVel) < 0.01) {
    state.visualYaw = 0;
    state.visualYawVel = 0;
  }

  // --- 6. Parallax Scroll ---
  const curveScroll = currentSegment.curve * activeSpeedFactor * dt * 76;
  state.skyOffset += curveScroll * 0.4;
  state.mountainOffset += curveScroll * 1.1;
  state.hillOffset += curveScroll * 2.2;

  // --- 7. Update Drift Smoke, Sparks, Off-Road Dust & Skid Marks ---
  updateDriftEffects(state, sprites, dt, offRoad, activeSpeedFactor);
}

function updateDriftEffects(
  state: GameState,
  sprites: SpriteAtlas,
  dt: number,
  offRoad: boolean,
  speedRatio: number,
): void {
  const frameIdx = yawToFrameIndex(state.visualYaw, sprites.car.count);
  const anchors = sprites.car.anchors[frameIdx];
  const driftScreenShift = state.visualYaw * 30;
  const carLeft = SCREEN_WIDTH / 2 - CAR_CANVAS_WIDTH / 2 + driftScreenShift;
  const carTop = SCREEN_HEIGHT - CAR_CANVAS_HEIGHT + 8;

  const leftWheelX = carLeft + anchors.leftTire.x;
  const leftWheelY = carTop + anchors.leftTire.y;
  const rightWheelX = carLeft + anchors.rightTire.x;
  const rightWheelY = carTop + anchors.rightTire.y;
  const wheelY = (leftWheelY + rightWheelY) / 2;

  for (let i = state.skidMarks.length - 1; i >= 0; i--) {
    const mark = state.skidMarks[i];
    mark.y += (230 + speedRatio * 360) * dt;
    mark.x1 -= state.lateralVelocity * 36 * dt;
    mark.x2 -= state.lateralVelocity * 36 * dt;
    mark.alpha -= dt * 2.4;
    if (mark.alpha <= 0 || mark.y > SCREEN_HEIGHT + 8) {
      state.skidMarks.splice(i, 1);
    }
  }

  const isSliding = !offRoad && Math.abs(state.driftAngle) > 0.28 && speedRatio > 0.35;
  if (isSliding) {
    state.skidMarks.push({
      x1: leftWheelX,
      x2: rightWheelX,
      y: wheelY,
      alpha: Math.min(0.62, Math.abs(state.driftAngle) * 0.68),
    });

    const wheelCoords: Array<[number, number]> = [
      [leftWheelX, leftWheelY],
      [rightWheelX, rightWheelY],
    ];
    for (const [wx, wy] of wheelCoords) {
      if (Math.random() < 0.78) {
        const pushOut = -Math.sign(state.visualYaw || 1) * (48 + Math.random() * 52);
        state.particles.push({
          x: wx + (Math.random() - 0.5) * 14,
          y: wy + (Math.random() - 0.5) * 6,
          vx: pushOut + (Math.random() - 0.5) * 28,
          vy: 28 + Math.random() * 40,
          size: 6 + Math.random() * 7,
          life: 0,
          maxLife: 0.28 + Math.random() * 0.22,
          kind: 'smoke',
          color: Math.random() > 0.45 ? '#e8e4f7' : '#b7b0cf',
        });
      }
    }

    if (state.driftCharge > 0.25) {
      const charged = state.driftCharge >= DRIFT_BOOST_THRESHOLD;
      const sparkCount = charged ? 3 : 1;
      const [outerX, outerY] =
        state.visualYaw > 0 ? [leftWheelX, leftWheelY] : [rightWheelX, rightWheelY];
      for (let s = 0; s < sparkCount; s++) {
        const sparkColor = charged
          ? Math.random() > 0.45
            ? '#ffe96b'
            : '#ff2a85'
          : '#2cf6ff';
        state.particles.push({
          x: outerX + (Math.random() - 0.5) * 10,
          y: outerY - 2,
          vx: -Math.sign(state.visualYaw || 1) * (110 + Math.random() * 145),
          vy: -50 - Math.random() * 90,
          size: charged ? 5 : 4,
          life: 0,
          maxLife: 0.16 + Math.random() * 0.14,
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
    } else {
      p.size += dt * 14;
    }
  }

  if (state.particles.length > 110) {
    state.particles.splice(0, state.particles.length - 110);
  }
}

bootstrap();
