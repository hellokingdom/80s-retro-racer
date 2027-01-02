import type { CarWheels } from './carWheels';
export interface CarAnchors {
  /** Relative to the car sprite's top-left corner */
  leftTire: { x: number; y: number };
  rightTire: { x: number; y: number };
  /** Exposed front tire ground contact point on turned frames */
  frontTire?: { x: number; y: number };
  leftLight: { x: number; y: number; w: number; h: number };
  rightLight: { x: number; y: number; w: number; h: number };
  /** Red clearance marker lights along the top roof edge (box trucks) */
  roofLights?: Array<{ x: number; y: number }>;
  exhausts: Array<{ x: number; y: number }>;
  /** How far the car is really turned in this frame (radians), where that's been measured */
  yaw?: number;
}

/** A turn's path for one part of the car: a + b * turn + c * turn^2, turn 0 (straight) to 1 (full) */
type TurnPath = readonly [number, number, number];
/** The smooth turn a car's frames are fitted to (see tools/hero-car/shape.py) */
export type CarTurn = Readonly<Record<'near' | 'far' | 'span' | 'lamp' | 'roof' | 'tilt', TurnPath>>;

export interface CarSpriteSet {
  /** Number of discrete yaw frames (odd number, centered at 0 rad) */
  count: number;
  /** Maximum absolute yaw angle in radians */
  maxYawRad: number;
  /** [yawIndex][wheelFrame] */
  frames: Array<[HTMLCanvasElement, HTMLCanvasElement]>;
  /** Precomputed 3D-projected anchor positions for each yaw frame */
  anchors: CarAnchors[];
  /** Lets the player's car glide between frames (see playerCarPose) */
  turn?: CarTurn;
  /** Lets the player's car's wheels roll smoothly (without them, the two wheel frames swap) */
  wheels?: CarWheels;
  /** Traffic only: pre-baked pixel-exact feathered contact shadow per yaw frame */
  shadows?: HTMLCanvasElement[];
  /** Player only: per-yaw glass and fender masks, pink and cyan stacked vertically. */
  reflectionMasks?: HTMLCanvasElement[];
  /**
   * Player only: per-yaw light on the car, stacked vertically: on the bottom of it in pink and
   * blue (beat lines), then from above in pink and
   * amber lamplight.
   */
  lightMasks?: HTMLCanvasElement[];
  /** Tail lamps of their own shape, lit up: [yawIndex][left, right], each filling its anchor box */
  litLamps?: Array<[HTMLCanvasElement, HTMLCanvasElement]>;
  /**
   * Older art whose tail lights aren't marked with LAMP_ALPHA: repainting leaves their anchor
   * boxes alone, and reads each pixel's shade from its red only
   */
  boxedLamps?: boolean;
}

export const CAR_CANVAS_WIDTH = 340;
export const CAR_CANVAS_HEIGHT = 172;
export const CAR_YAW_STEPS = 17; // -28° to +28° in crisp 3.5° steps
export const CAR_MAX_YAW_RAD = (28 * Math.PI) / 180;
/**
 * The player's car turns further, so a drift can swing the tail right out. Same 3.5° steps
 * as traffic, out to 42° (traffic never needs more than 28°, so it keeps fewer frames).
 */
export const PLAYER_YAW_STEPS = 17;
export const PLAYER_MAX_YAW_RAD = (42 * Math.PI) / 180;

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface Vec2 {
  x: number;
  y: number;
  scale: number;
}

/**
 * True 3D perspective projector for the car chassis.
 * Local coordinates:
 *  +X = right side of car, +Y = up from road, +Z = forward (nose)
 *  yawRad > 0 rotates nose RIGHT (+X) and tail LEFT (-X), exposing the RIGHT flank.
 *  yawRad < 0 rotates nose LEFT (-X) and tail RIGHT (+X), exposing the LEFT flank.
 */
/** Camera distance behind the player's car sprite (close, strong perspective) */
export const PLAYER_CAR_CAM_Z = -265;
/**
 * Camera distance for traffic sprites. Traffic is seen from much further away, so a flatter
 * perspective is closer to the truth: the front of the car isn't shrunk behind the rear, and
 * the flank and front wheels come into view as the car turns.
 */
export const TRAFFIC_CAR_CAM_Z = -900;

export function makeProjector(yawRad: number, camZ = PLAYER_CAR_CAM_Z): (p: Vec3) => Vec2 {
  const cosY = Math.cos(yawRad);
  const sinY = Math.sin(yawRad);

  // Subtle realistic suspension body roll (leaning slightly away from the turn)
  const rollRad = -yawRad * 0.11;
  const cosR = Math.cos(rollRad);
  const sinR = Math.sin(rollRad);

  // Pivot slightly behind center (around rear-mid engine balance) so tail kicks out authentically
  const pivotZ = -12;
  const camY = 26;
  // Focal length scaled with camera distance so the tail stays the same size on screen
  const focal = 390 * ((-70 - camZ) / (-70 - PLAYER_CAR_CAM_Z));
  const originX = CAR_CANVAS_WIDTH / 2;
  const originY = 90;

  return (p: Vec3): Vec2 => {
    // 1. Subtle suspension roll around longitudinal axis (above wheel height)
    const ry0 = p.y - 12;
    const xRolled = p.x * cosR - ry0 * sinR;
    const yRolled = p.x * sinR + ry0 * cosR + 12;

    // 2. Yaw around vertical pivot axis
    const dz = p.z - pivotZ;
    const rx = xRolled * cosY + dz * sinY;
    const rz = -xRolled * sinY + dz * cosY + pivotZ;

    // 3. Perspective projection to 2D canvas
    const depth = Math.max(40, rz - camZ);
    const scale = focal / depth;
    return {
      x: originX + rx * scale,
      y: originY - (yRolled - camY) * scale * 0.96,
      scale,
    };
  };
}

export function drawQuad(
  ctx: CanvasRenderingContext2D,
  pts: ReadonlyArray<Vec2>,
  fill: string | CanvasGradient,
  stroke?: string,
  lineWidth = 1.5,
): void {
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) {
    ctx.lineTo(pts[i].x, pts[i].y);
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    ctx.lineJoin = 'round';
    ctx.stroke();
  }
}

export function drawWheel3D(
  ctx: CanvasRenderingContext2D,
  proj: (p: Vec3) => Vec2,
  side: -1 | 1,
  zCenter: number,
  width: number,
  radius: number,
  wheelFrame: 0 | 1,
  steerAngleRad: number,
  showRimFace: boolean,
): void {
  // Tire corners in local car space (inner & outer walls, with optional front steering angle)
  const cosS = Math.cos(steerAngleRad);
  const sinS = Math.sin(steerAngleRad);
  const xCenter = side * 46;

  const toWorld = (lx: number, ly: number, lz: number): Vec3 => ({
    x: xCenter + lx * cosS + lz * sinS,
    y: ly,
    z: zCenter - lx * sinS + lz * cosS,
  });

  const hw = width / 2;
  const r = radius;

  // Build octagonal tire tread & sidewall silhouette
  const outerRing: Vec2[] = [];
  const innerRing: Vec2[] = [];
  const steps = 10;
  for (let i = 0; i < steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    const ly = r + Math.sin(a) * r;
    const lz = Math.cos(a) * r;
    outerRing.push(proj(toWorld(side * hw, ly, lz)));
    innerRing.push(proj(toWorld(-side * hw, ly, lz)));
  }

  // Draw rear-facing rubber tread band between inner and outer rings
  for (let i = 0; i < steps; i++) {
    const next = (i + 1) % steps;
    const isRearFacing = i >= 2 && i <= 7;
    if (!isRearFacing) continue;
    const treadShade = (i + wheelFrame) % 2 === 0 ? '#1b1728' : '#2b253d';
    drawQuad(
      ctx,
      [innerRing[i], outerRing[i], outerRing[next], innerRing[next]],
      treadShade,
      '#0b0812',
      1,
    );
  }

  // Crisp rubber tread grooves across the back face of the tire
  const backTopInner = proj(toWorld(-side * hw, r * 1.85, -r * 0.55));
  const backTopOuter = proj(toWorld(side * hw, r * 1.85, -r * 0.55));
  const backBotInner = proj(toWorld(-side * hw, 1, -r * 0.55));
  const backBotOuter = proj(toWorld(side * hw, 1, -r * 0.55));
  drawQuad(ctx, [backTopInner, backTopOuter, backBotOuter, backBotInner], '#171324', '#09070f', 1.5);

  // Rolling horizontal tread lugs
  ctx.strokeStyle = '#322b47';
  ctx.lineWidth = 2;
  for (let k = 0; k < 4; k++) {
    const t = (k * 0.25 + wheelFrame * 0.125) % 1;
    const y = 2 + t * (r * 1.7);
    const pL = proj(toWorld(-side * hw * 0.85, y, -r * 0.6));
    const pR = proj(toWorld(side * hw * 0.85, y, -r * 0.6));
    ctx.beginPath();
    ctx.moveTo(pL.x, pL.y);
    ctx.lineTo(pR.x, pR.y);
    ctx.stroke();
  }

  // Tread blocks either side of a centre groove, staggered so they read as a pattern
  ctx.fillStyle = '#3a3252';
  for (let k = 0; k < 6; k++) {
    const t = (k / 6 + wheelFrame / 12) % 1;
    const y = 2.5 + t * (r * 1.7);
    for (const lane of [-0.55, 0.55]) {
      const off = lane * (k % 2 ? 1.12 : 0.88);
      const p = proj(toWorld(side * hw * off, y, -r * 0.62));
      const q = proj(toWorld(side * hw * (off + 0.18 * Math.sign(lane)), y, -r * 0.62));
      ctx.fillRect(Math.min(p.x, q.x), p.y - 0.6, Math.max(1, Math.abs(q.x - p.x)), 1.2);
    }
  }
  // Centre groove and the rounded sidewall shoulders catching the light
  for (const [lx, c, w] of [[0, '#0b0812', 1.4], [-0.92, '#3d3556', 1], [0.92, '#2a2440', 1]] as const) {
    const top = proj(toWorld(side * hw * lx, r * 1.8, -r * 0.6));
    const bot = proj(toWorld(side * hw * lx, 1.5, -r * 0.6));
    ctx.strokeStyle = c;
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(top.x, top.y);
    ctx.lineTo(bot.x, bot.y);
    ctx.stroke();
  }

  // Visible outer sidewall & 5-spoke deep-dish alloy rim when turned!
  if (showRimFace) {
    drawQuad(ctx, outerRing, '#191526', '#0a0710', 1.5);

    // Metallic rim barrel
    const rimRing: Vec2[] = [];
    const hub = proj(toWorld(side * (hw + 0.5), r, 0));
    for (let i = 0; i < steps; i++) {
      const a = (i / steps) * Math.PI * 2;
      rimRing.push(proj(toWorld(side * (hw + 0.3), r + Math.sin(a) * r * 0.62, Math.cos(a) * r * 0.62)));
    }
    drawQuad(ctx, rimRing, '#9aaac9', '#252136', 1.2);
    // Polished lip on the upper half of the rim
    ctx.strokeStyle = '#eef4ff';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 5; i <= 9; i++) {
      const q = rimRing[i % steps];
      if (i === 5) ctx.moveTo(q.x, q.y);
      else ctx.lineTo(q.x, q.y);
    }
    ctx.stroke();

    // Dark inner wheel dish
    const innerRim: Vec2[] = [];
    for (let i = 0; i < steps; i++) {
      const a = (i / steps) * Math.PI * 2;
      innerRim.push(proj(toWorld(side * (hw + 0.4), r + Math.sin(a) * r * 0.48, Math.cos(a) * r * 0.48)));
    }
    drawQuad(ctx, innerRim, '#2a263d');

    // 5 spinning Ferrari star spokes
    ctx.strokeStyle = '#eef4ff';
    ctx.lineWidth = 1.6;
    const spokePhase = wheelFrame * 0.32;
    for (let s = 0; s < 5; s++) {
      const a = (s / 5) * Math.PI * 2 + spokePhase;
      const tip = proj(toWorld(side * (hw + 0.6), r + Math.sin(a) * r * 0.56, Math.cos(a) * r * 0.56));
      ctx.beginPath();
      ctx.moveTo(hub.x, hub.y);
      ctx.lineTo(tip.x, tip.y);
      ctx.stroke();
    }

    // Yellow center cap
    ctx.fillStyle = '#ffe96b';
    ctx.beginPath();
    ctx.arc(hub.x, hub.y, Math.max(1.5, hub.scale * 2.2), 0, Math.PI * 2);
    ctx.fill();
  }
}

/**
 * Renders one high-detail 3D-projected 80s Ferrari Testarossa / OutRun supercar frame
 * and returns its sprite canvas + exact projected 2D anchor points.
 */
function renderCarAngle(
  yawRad: number,
  wheelFrame: 0 | 1,
  camZ: number,
): { canvas: HTMLCanvasElement; anchors: CarAnchors } {
  const canvas = document.createElement('canvas');
  canvas.width = CAR_CANVAS_WIDTH;
  canvas.height = CAR_CANVAS_HEIGHT;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) {
    throw new Error('Could not initialize car sprite 2D context');
  }

  const proj = makeProjector(yawRad, camZ);
  const absYaw = Math.abs(yawRad);
  const exposedSide: -1 | 1 = yawRad >= 0 ? 1 : -1;
  const showSide = absYaw > 0.035;

  // Dimensions in local car units (total width ~110, length ~156, height ~52)
  const rearZ = -74;
  const frontZ = 76;
  const cabinRearZ = -34;
  const cabinFrontZ = 18;
  const rearHalfW = 54;
  const waistHalfW = 52;
  const frontHalfW = 47;
  const roofHalfW = 31;

  // === 1. Soft Grounded Contact Shadow ===
  const shadowPts = [
    proj({ x: -rearHalfW - 6, y: 0, z: rearZ - 8 }),
    proj({ x: rearHalfW + 6, y: 0, z: rearZ - 8 }),
    proj({ x: frontHalfW + 8, y: 0, z: frontZ + 6 }),
    proj({ x: -frontHalfW - 8, y: 0, z: frontZ + 6 }),
  ];
  drawQuad(ctx, shadowPts, 'rgba(6, 3, 14, 0.32)');
  // Darker core right under the car, and deep contact shadow under each tyre
  drawQuad(
    ctx,
    [
      proj({ x: -rearHalfW + 2, y: 0, z: rearZ + 2 }),
      proj({ x: rearHalfW - 2, y: 0, z: rearZ + 2 }),
      proj({ x: frontHalfW - 2, y: 0, z: frontZ - 6 }),
      proj({ x: -frontHalfW + 2, y: 0, z: frontZ - 6 }),
    ],
    'rgba(4, 2, 10, 0.45)',
  );
  for (const [tx, tz, tw] of [[-46, -46, 13], [46, -46, 13], [-46, 46, 10], [46, 46, 10]] as const) {
    drawQuad(
      ctx,
      [
        proj({ x: tx - tw, y: 0, z: tz - 14 }),
        proj({ x: tx + tw, y: 0, z: tz - 14 }),
        proj({ x: tx + tw, y: 0, z: tz + 12 }),
        proj({ x: tx - tw, y: 0, z: tz + 12 }),
      ],
      'rgba(2, 1, 6, 0.5)',
    );
  }
  // Underbody between the wheels (dark floor pan, seen under the bumper)
  drawQuad(
    ctx,
    [
      proj({ x: -40, y: 4, z: rearZ + 6 }),
      proj({ x: 40, y: 4, z: rearZ + 6 }),
      proj({ x: 40, y: 9, z: rearZ + 2 }),
      proj({ x: -40, y: 9, z: rearZ + 2 }),
    ],
    '#0c0814',
  );

  // === 2. Wheels (Far side first -> Front exposed -> Rear pair) ===
  const frontSteerRad = yawRad * 0.65;
  // Far-side front wheel (mostly hidden, peeks slightly at deep angles)
  drawWheel3D(ctx, proj, -exposedSide as -1 | 1, 46, 15, 14, wheelFrame, frontSteerRad, false);
  // Exposed-side front wheel with gleaming alloy rim!
  if (showSide) {
    drawWheel3D(ctx, proj, exposedSide, 46, 16, 14.5, wheelFrame, frontSteerRad, true);
  }
  // Wide Rear Tires (rear tires are extra wide 80s supercar steamrollers!)
  drawWheel3D(ctx, proj, -exposedSide as -1 | 1, -46, 21, 15.5, wheelFrame, 0, false);
  drawWheel3D(ctx, proj, exposedSide, -46, 21, 15.5, wheelFrame, 0, showSide);

  // === 3. Exposed 3/4 Side Flank + Iconic 5-Blade Testarossa Side Strakes ===
  if (showSide) {
    const s = exposedSide;
    const xRear = s * rearHalfW;
    const xWaist = s * waistHalfW;
    const xFront = s * frontHalfW;

    // Lower rocker panel / dark side skirt
    drawQuad(
      ctx,
      [
        proj({ x: xRear, y: 9, z: rearZ + 2 }),
        proj({ x: xWaist, y: 8, z: 0 }),
        proj({ x: xFront, y: 8, z: frontZ - 6 }),
        proj({ x: xFront, y: 15, z: frontZ - 6 }),
        proj({ x: xWaist, y: 16, z: 0 }),
        proj({ x: xRear, y: 17, z: rearZ + 2 }),
      ],
      '#241429',
      '#120819',
      1.2,
    );

    // Main sculpted crimson side door & rear haunch
    const flankTop = proj({ x: xWaist, y: 34, z: 0 });
    const flankBot = proj({ x: xWaist, y: 12, z: 0 });
    const flankGrad = ctx.createLinearGradient(0, flankTop.y, 0, flankBot.y);
    flankGrad.addColorStop(0, '#ff4d73');
    flankGrad.addColorStop(0.28, '#d9153f');
    flankGrad.addColorStop(0.75, '#990a2a');
    flankGrad.addColorStop(1, '#5e051a');

    drawQuad(
      ctx,
      [
        proj({ x: xRear, y: 34, z: rearZ + 1 }),
        proj({ x: xWaist, y: 33, z: -4 }),
        proj({ x: xFront, y: 26, z: frontZ - 4 }),
        proj({ x: xFront, y: 13, z: frontZ - 4 }),
        proj({ x: xWaist, y: 14, z: -4 }),
        proj({ x: xRear, y: 15, z: rearZ + 1 }),
      ],
      flankGrad,
      '#18091f',
      1.6,
    );

    // Recessed dark side-intake scoop cavity
    drawQuad(
      ctx,
      [
        proj({ x: xRear + s * 0.2, y: 31, z: -38 }),
        proj({ x: xWaist + s * 0.2, y: 29, z: 22 }),
        proj({ x: xWaist + s * 0.2, y: 16, z: 22 }),
        proj({ x: xRear + s * 0.2, y: 17, z: -38 }),
      ],
      '#29081a',
    );

    // Iconic 5 horizontal Ferrari Testarossa cheese-grater side strakes!
    for (let i = 0; i < 5; i++) {
      const yStrake = 18 + i * 2.8;
      const p1 = proj({ x: xRear + s * 0.8, y: yStrake, z: -37 });
      const p2 = proj({ x: xWaist + s * 0.8, y: yStrake - 1.2, z: 21 });
      ctx.strokeStyle = '#ff577b';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.stroke();

      // Deep dark shadow groove directly under each strake
      const p1s = proj({ x: xRear + s * 0.5, y: yStrake - 1.0, z: -37 });
      const p2s = proj({ x: xWaist + s * 0.5, y: yStrake - 2.2, z: 21 });
      ctx.strokeStyle = '#1d0716';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(p1s.x, p1s.y);
      ctx.lineTo(p2s.x, p2s.y);
      ctx.stroke();
    }

    // Sleek side window glass & dark B-pillar on exposed flank
    drawQuad(
      ctx,
      [
        proj({ x: s * (waistHalfW - 4), y: 33, z: -18 }),
        proj({ x: s * (roofHalfW + 1), y: 49, z: -12 }),
        proj({ x: s * (roofHalfW + 1), y: 49, z: 16 }),
        proj({ x: s * (waistHalfW - 5), y: 32, z: 28 }),
      ],
      '#1e4d7a',
      '#14091f',
      1.3,
    );
    // Cyan sky reflection streak across side window
    drawQuad(
      ctx,
      [
        proj({ x: s * (roofHalfW + 2), y: 47, z: -6 }),
        proj({ x: s * (roofHalfW + 2), y: 47, z: 10 }),
        proj({ x: s * (waistHalfW - 5), y: 36, z: 18 }),
        proj({ x: s * (waistHalfW - 5), y: 36, z: 2 }),
      ],
      '#74ecff',
    );

    // Door shut line and handle
    {
      const dTop = proj({ x: xWaist + s * 0.5, y: 32, z: 24 });
      const dBot = proj({ x: xWaist + s * 0.5, y: 15, z: 24 });
      const rTop = proj({ x: xWaist + s * 0.5, y: 32.5, z: -16 });
      const rBot = proj({ x: xWaist + s * 0.5, y: 15, z: -16 });
      ctx.strokeStyle = 'rgba(40, 4, 16, 0.8)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(dTop.x, dTop.y);
      ctx.lineTo(dBot.x, dBot.y);
      ctx.moveTo(rTop.x, rTop.y);
      ctx.lineTo(rBot.x, rBot.y);
      ctx.stroke();
      const h = proj({ x: xWaist + s * 0.7, y: 30, z: -10 });
      ctx.fillStyle = '#2a0a18';
      ctx.fillRect(h.x - h.scale * 2, h.y - h.scale * 0.6, h.scale * 4, h.scale * 1.2);
    }
    // Front-fender amber side marker light
    const marker1 = proj({ x: xFront + s * 0.6, y: 21, z: 58 });
    const marker2 = proj({ x: xFront + s * 0.6, y: 21, z: 66 });
    ctx.strokeStyle = '#ffb838';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(marker1.x, marker1.y);
    ctx.lineTo(marker2.x, marker2.y);
    ctx.stroke();
  }

  // === 4. Sculpted Top Engine Deck & Fastback Flying Buttresses ===
  // Top deck surface (horizontal sunset reflection plane)
  const deckTop = proj({ x: 0, y: 36, z: -20 });
  const deckBot = proj({ x: 0, y: 34, z: rearZ });
  const deckGrad = ctx.createLinearGradient(0, deckTop.y, 0, deckBot.y);
  deckGrad.addColorStop(0, '#ff8aa3');
  deckGrad.addColorStop(0.45, '#f2244d');
  deckGrad.addColorStop(1, '#c71238');

  drawQuad(
    ctx,
    [
      proj({ x: -rearHalfW + 2, y: 34, z: rearZ }),
      proj({ x: rearHalfW - 2, y: 34, z: rearZ }),
      proj({ x: waistHalfW - 2, y: 35, z: cabinRearZ }),
      proj({ x: -waistHalfW + 2, y: 35, z: cabinRearZ }),
    ],
    deckGrad,
    '#18091f',
    1.4,
  );

  // Mid-engine louvered heat-extractor vents on the rear deck
  drawQuad(
    ctx,
    [
      proj({ x: -24, y: 35.2, z: rearZ + 8 }),
      proj({ x: 24, y: 35.2, z: rearZ + 8 }),
      proj({ x: 22, y: 35.8, z: cabinRearZ - 4 }),
      proj({ x: -22, y: 35.8, z: cabinRearZ - 4 }),
    ],
    '#221329',
  );
  for (let v = 0; v < 5; v++) {
    const vz = rearZ + 11 + v * 5.5;
    const pL = proj({ x: -21, y: 35.6, z: vz });
    const pR = proj({ x: 21, y: 35.6, z: vz });
    ctx.strokeStyle = '#ff6b8b';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(pL.x, pL.y);
    ctx.lineTo(pR.x, pR.y);
    ctx.stroke();
  }

  // Engine lid shut lines and a sunset reflection across the deck
  {
    const lid = [
      proj({ x: -40, y: 34.4, z: rearZ + 4 }),
      proj({ x: 40, y: 34.4, z: rearZ + 4 }),
      proj({ x: 38, y: 35.2, z: cabinRearZ - 2 }),
      proj({ x: -38, y: 35.2, z: cabinRearZ - 2 }),
    ];
    ctx.strokeStyle = 'rgba(40, 4, 16, 0.7)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(lid[0].x, lid[0].y);
    for (const q of lid.slice(1)) ctx.lineTo(q.x, q.y);
    ctx.closePath();
    ctx.stroke();
    const h0 = proj({ x: -rearHalfW + 4, y: 34.3, z: rearZ + 2 });
    const h1 = proj({ x: rearHalfW - 4, y: 34.3, z: rearZ + 2 });
    ctx.strokeStyle = 'rgba(255, 170, 110, 0.75)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(h0.x, h0.y);
    ctx.lineTo(h1.x, h1.y);
    ctx.stroke();
  }

  // === 5. Tapered Cabin Roof, Wraparound Rear Glass & Driver Silhouette ===
  // Roof panel
  drawQuad(
    ctx,
    [
      proj({ x: -roofHalfW, y: 50, z: -14 }),
      proj({ x: roofHalfW, y: 50, z: -14 }),
      proj({ x: roofHalfW - 2, y: 49, z: cabinFrontZ }),
      proj({ x: -roofHalfW + 2, y: 49, z: cabinFrontZ }),
    ],
    '#ff6b8b',
    '#18091f',
    1.5,
  );
  // Bright chrome/sky specular highlight strip along roof crown
  const roofH1 = proj({ x: -roofHalfW + 6, y: 50.3, z: -11 });
  const roofH2 = proj({ x: roofHalfW - 6, y: 50.3, z: -11 });
  ctx.strokeStyle = '#ffe6ed';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(roofH1.x, roofH1.y);
  ctx.lineTo(roofH2.x, roofH2.y);
  ctx.stroke();

  // Left & Right Flying Buttress C-Pillars framing the recessed rear window
  const buttressOuterL = [
    proj({ x: -waistHalfW + 6, y: 34.5, z: rearZ + 14 }),
    proj({ x: -roofHalfW - 1, y: 50, z: -14 }),
    proj({ x: -roofHalfW + 6, y: 50, z: -14 }),
    proj({ x: -30, y: 35, z: cabinRearZ - 6 }),
  ];
  const buttressOuterR = [
    proj({ x: waistHalfW - 6, y: 34.5, z: rearZ + 14 }),
    proj({ x: roofHalfW + 1, y: 50, z: -14 }),
    proj({ x: roofHalfW - 6, y: 50, z: -14 }),
    proj({ x: 30, y: 35, z: cabinRearZ - 6 }),
  ];
  drawQuad(ctx, buttressOuterL, '#db1640', '#18091f', 1.4);
  drawQuad(ctx, buttressOuterR, '#db1640', '#18091f', 1.4);

  // Recessed Tinted Rear Windshield
  const winTop = proj({ x: 0, y: 49, z: -14 });
  const winBot = proj({ x: 0, y: 35, z: cabinRearZ });
  const glassGrad = ctx.createLinearGradient(0, winTop.y, 0, winBot.y);
  glassGrad.addColorStop(0, '#13244f');
  glassGrad.addColorStop(0.5, '#2597d4');
  glassGrad.addColorStop(1, '#7cf3ff');

  drawQuad(
    ctx,
    [
      proj({ x: -roofHalfW + 5, y: 49, z: -14 }),
      proj({ x: roofHalfW - 5, y: 49, z: -14 }),
      proj({ x: 30, y: 35, z: cabinRearZ }),
      proj({ x: -30, y: 35, z: cabinRearZ }),
    ],
    glassGrad,
    '#14091f',
    1.4,
  );

  // Bucket Seats + Driver & Co-Driver Silhouettes inside the cabin!
  const headShiftX = yawRad * 6; // Driver subtly leans into the corner!
  drawQuad(
    ctx,
    [
      proj({ x: -19, y: 36, z: -16 }),
      proj({ x: -8, y: 36, z: -16 }),
      proj({ x: -9, y: 43, z: -12 }),
      proj({ x: -18, y: 43, z: -12 }),
    ],
    '#20142e',
  );
  drawQuad(
    ctx,
    [
      proj({ x: 8, y: 36, z: -16 }),
      proj({ x: 19, y: 36, z: -16 }),
      proj({ x: 18, y: 43, z: -12 }),
      proj({ x: 9, y: 43, z: -12 }),
    ],
    '#20142e',
  );
  // Dashboard glow through the glass and the rear-view mirror
  {
    const d0 = proj({ x: -24, y: 39.5, z: 14 });
    const d1 = proj({ x: 24, y: 39.5, z: 14 });
    ctx.strokeStyle = 'rgba(44, 246, 255, 0.55)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(d0.x, d0.y);
    ctx.lineTo(d1.x, d1.y);
    ctx.stroke();
    const m = proj({ x: 0, y: 47, z: 12 });
    ctx.fillStyle = '#120a1c';
    ctx.fillRect(m.x - m.scale * 3, m.y - m.scale * 0.8, m.scale * 6, m.scale * 1.6);
  }
  // Headrests behind the occupants
  for (const hx of [-13.5, 13.5]) {
    const hr = proj({ x: hx, y: 43.5, z: -14.5 });
    ctx.fillStyle = '#2a1a3c';
    ctx.fillRect(hr.x - hr.scale * 4, hr.y - hr.scale * 2.5, hr.scale * 8, hr.scale * 4.5);
    ctx.fillStyle = '#3d2a52';
    ctx.fillRect(hr.x - hr.scale * 4, hr.y - hr.scale * 2.5, hr.scale * 8, hr.scale * 1);
  }
  // Driver head (left seat) + passenger with 80s blonde hair (right seat, classic OutRun nod!)
  const driverHead = proj({ x: -13.5 + headShiftX, y: 45.5, z: -11 });
  ctx.fillStyle = '#1b1128';
  ctx.beginPath();
  ctx.arc(driverHead.x, driverHead.y, driverHead.scale * 3.8, 0, Math.PI * 2);
  ctx.fill();

  const passHead = proj({ x: 13.5 + headShiftX * 0.6, y: 45, z: -11 });
  ctx.fillStyle = '#ffe066';
  ctx.beginPath();
  ctx.arc(passHead.x, passHead.y, passHead.scale * 3.7, 0, Math.PI * 2);
  ctx.fill();

  // Diagonal glossy glass reflection streak across windshield
  drawQuad(
    ctx,
    [
      proj({ x: -18, y: 48, z: -14.5 }),
      proj({ x: -8, y: 48, z: -14.5 }),
      proj({ x: -14, y: 36, z: cabinRearZ - 0.5 }),
      proj({ x: -22, y: 36, z: cabinRearZ - 0.5 }),
    ],
    'rgba(220, 252, 255, 0.42)',
  );

  // Twin aerodynamic wing mirrors
  for (const ms of [-1, 1] as const) {
    drawQuad(
      ctx,
      [
        proj({ x: ms * (waistHalfW - 2), y: 34, z: 16 }),
        proj({ x: ms * (waistHalfW + 8), y: 36, z: 15 }),
        proj({ x: ms * (waistHalfW + 7), y: 40, z: 15 }),
        proj({ x: ms * (waistHalfW - 2), y: 37, z: 16 }),
      ],
      '#ff3860',
      '#18091f',
      1.2,
    );
  }

  // === 6. Sculpted Rear Fascia, Slatted Grille, Multi-Cell Taillights & Diffuser ===
  const rearTop = proj({ x: 0, y: 34, z: rearZ });
  const rearBot = proj({ x: 0, y: 10, z: rearZ });
  const rearGrad = ctx.createLinearGradient(0, rearTop.y, 0, rearBot.y);
  // Glossy paint: sky reflected at the top, a sharp horizon line, then the darker road below
  rearGrad.addColorStop(0, '#ff9ab0');
  rearGrad.addColorStop(0.08, '#ff4d73');
  rearGrad.addColorStop(0.3, '#e61c45');
  rearGrad.addColorStop(0.42, '#c8123a');
  rearGrad.addColorStop(0.44, '#8a0a28');
  rearGrad.addColorStop(0.7, '#a80c2f');
  rearGrad.addColorStop(1, '#5a0518');

  // Main rear bumper shell
  drawQuad(
    ctx,
    [
      proj({ x: -rearHalfW, y: 34, z: rearZ }),
      proj({ x: rearHalfW, y: 34, z: rearZ }),
      proj({ x: rearHalfW - 1, y: 15, z: rearZ - 1 }),
      proj({ x: -rearHalfW + 1, y: 15, z: rearZ - 1 }),
    ],
    rearGrad,
    '#18091f',
    1.8,
  );

  // Curvature: the tail wraps round at the corners (darker), lit from the upper left, with a
  // soft sun highlight high on the left
  {
    const pl = proj({ x: -rearHalfW, y: 25, z: rearZ });
    const pr = proj({ x: rearHalfW, y: 25, z: rearZ });
    const wrap = ctx.createLinearGradient(pl.x, 0, pr.x, 0);
    wrap.addColorStop(0, 'rgba(40, 0, 12, 0.3)');
    wrap.addColorStop(0.1, 'rgba(40, 0, 12, 0.05)');
    wrap.addColorStop(0.28, 'rgba(255, 210, 220, 0.12)');
    wrap.addColorStop(0.5, 'rgba(0, 0, 0, 0)');
    wrap.addColorStop(0.88, 'rgba(40, 0, 12, 0.1)');
    wrap.addColorStop(1, 'rgba(40, 0, 12, 0.32)');
    drawQuad(
      ctx,
      [
        proj({ x: -rearHalfW, y: 34, z: rearZ }),
        proj({ x: rearHalfW, y: 34, z: rearZ }),
        proj({ x: rearHalfW - 1, y: 15, z: rearZ - 1 }),
        proj({ x: -rearHalfW + 1, y: 15, z: rearZ - 1 }),
      ],
      wrap,
    );
    const sun = proj({ x: -30, y: 32.5, z: rearZ - 0.5 });
    const glare = ctx.createRadialGradient(sun.x, sun.y, 0, sun.x, sun.y, sun.scale * 12);
    glare.addColorStop(0, 'rgba(255, 235, 240, 0.55)');
    glare.addColorStop(1, 'rgba(255, 235, 240, 0)');
    ctx.save();
    // Keep the highlight on the tail panel
    const shell = [
      proj({ x: -rearHalfW, y: 34, z: rearZ }),
      proj({ x: rearHalfW, y: 34, z: rearZ }),
      proj({ x: rearHalfW - 1, y: 15, z: rearZ - 1 }),
      proj({ x: -rearHalfW + 1, y: 15, z: rearZ - 1 }),
    ];
    ctx.beginPath();
    ctx.moveTo(shell[0].x, shell[0].y);
    for (const q of shell.slice(1)) ctx.lineTo(q.x, q.y);
    ctx.closePath();
    ctx.clip();
    ctx.translate(sun.x, sun.y);
    ctx.scale(2.4, 0.5);
    ctx.translate(-sun.x, -sun.y);
    ctx.fillStyle = glare;
    ctx.fillRect(sun.x - sun.scale * 12, sun.y - sun.scale * 12, sun.scale * 24, sun.scale * 24);
    ctx.restore();
  }

  // Warm rim light along the top edge of the tail, and the lower lip catching the light
  {
    const a = proj({ x: -rearHalfW + 1, y: 33.6, z: rearZ - 0.2 });
    const b = proj({ x: rearHalfW - 1, y: 33.6, z: rearZ - 0.2 });
    ctx.strokeStyle = '#ffc6d3';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    const c = proj({ x: -rearHalfW + 3, y: 15.6, z: rearZ - 1 });
    const d = proj({ x: rearHalfW - 3, y: 15.6, z: rearZ - 1 });
    ctx.strokeStyle = '#e8506f';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(c.x, c.y);
    ctx.lineTo(d.x, d.y);
    ctx.stroke();
  }

  // Lower dark aerodynamic rear diffuser
  drawQuad(
    ctx,
    [
      proj({ x: -rearHalfW + 10, y: 16, z: rearZ - 1 }),
      proj({ x: rearHalfW - 10, y: 16, z: rearZ - 1 }),
      proj({ x: rearHalfW - 14, y: 8, z: rearZ + 2 }),
      proj({ x: -rearHalfW + 14, y: 8, z: rearZ + 2 }),
    ],
    '#1a1326',
    '#0d0814',
    1.4,
  );

  // Vertical diffuser strakes
  ctx.strokeStyle = '#382e4d';
  ctx.lineWidth = 1.6;
  for (const dx of [-18, -9, 0, 9, 18]) {
    const top = proj({ x: dx, y: 15.5, z: rearZ - 1 });
    const bot = proj({ x: dx, y: 9, z: rearZ + 1.5 });
    ctx.beginPath();
    ctx.moveTo(top.x, top.y);
    ctx.lineTo(bot.x, bot.y);
    ctx.stroke();
  }

  // Quad Polished Chrome Exhaust Tips
  const exhaustXs = [-32, -25, 25, 32];
  const exhaustAnchors: Array<{ x: number; y: number }> = [];
  // Soot on the diffuser above the pipes
  for (const ex of [-28.5, 28.5]) {
    const sp = proj({ x: ex, y: 13.5, z: rearZ - 1.5 });
    const soot = ctx.createRadialGradient(sp.x, sp.y, 0, sp.x, sp.y, sp.scale * 9);
    soot.addColorStop(0, 'rgba(0, 0, 0, 0.55)');
    soot.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = soot;
    ctx.fillRect(sp.x - sp.scale * 9, sp.y - sp.scale * 9, sp.scale * 18, sp.scale * 18);
  }
  for (const ex of exhaustXs) {
    const ep = proj({ x: ex, y: 11.5, z: rearZ - 2 });
    const r = Math.max(2.6, ep.scale * 2.5);
    ctx.fillStyle = '#0e0917';
    ctx.beginPath();
    ctx.arc(ep.x, ep.y, r + 1.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#c4d4f2';
    ctx.beginPath();
    ctx.arc(ep.x, ep.y, r, 0, Math.PI * 2);
    ctx.fill();
    // Heat-blued and bronzed inner lip, then the dark bore
    ctx.fillStyle = '#c9925a';
    ctx.beginPath();
    ctx.arc(ep.x, ep.y, r * 0.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#5a5aa8';
    ctx.beginPath();
    ctx.arc(ep.x, ep.y + r * 0.1, r * 0.7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#120b1c';
    ctx.beginPath();
    ctx.arc(ep.x, ep.y, r * 0.58, 0, Math.PI * 2);
    ctx.fill();
    // Specular chrome glint on top edge of pipe
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(ep.x - r * 0.5, ep.y - r * 0.9, r, 1.2);
  }
  // Store paired midpoints for twin afterburner boost flames
  exhaustAnchors.push(proj({ x: -28.5, y: 11.5, z: rearZ - 3 }));
  exhaustAnchors.push(proj({ x: 28.5, y: 11.5, z: rearZ - 3 }));

  // Signature Full-Width Black Slatted Rear Grille
  drawQuad(
    ctx,
    [
      proj({ x: -rearHalfW + 4, y: 30.5, z: rearZ - 0.6 }),
      proj({ x: rearHalfW - 4, y: 30.5, z: rearZ - 0.6 }),
      proj({ x: rearHalfW - 4, y: 20, z: rearZ - 0.8 }),
      proj({ x: -rearHalfW + 4, y: 20, z: rearZ - 0.8 }),
    ],
    '#160d21',
    '#0c0612',
    1.2,
  );

  // Glowing Multi-Cell Taillight Clusters (Left & Right)
  const drawTaillightCluster = (side: -1 | 1): { x: number; y: number; w: number; h: number } => {
    const xOuter = side * (rearHalfW - 5.5);
    const xInner = side * 21;
    const xMin = Math.min(xOuter, xInner);
    const xMax = Math.max(xOuter, xInner);
    const xMid = xMin + (xMax - xMin) * (side < 0 ? 0.55 : 0.45);

    // Outer deep ruby brake lens
    const pTL = proj({ x: xMin, y: 29.5, z: rearZ - 0.9 });
    const pTR = proj({ x: xMax, y: 29.5, z: rearZ - 0.9 });
    const pBR = proj({ x: xMax, y: 21, z: rearZ - 1.0 });
    const pBL = proj({ x: xMin, y: 21, z: rearZ - 1.0 });
    drawQuad(ctx, [pTL, pTR, pBR, pBL], '#ff1a40');

    // Inner amber turn-signal / hot LED core
    drawQuad(
      ctx,
      [
        proj({ x: side < 0 ? xMin + 2 : xMid, y: 28.5, z: rearZ - 1.0 }),
        proj({ x: side < 0 ? xMid : xMax - 2, y: 28.5, z: rearZ - 1.0 }),
        proj({ x: side < 0 ? xMid : xMax - 2, y: 22.2, z: rearZ - 1.1 }),
        proj({ x: side < 0 ? xMin + 2 : xMid, y: 22.2, z: rearZ - 1.1 }),
      ],
      '#ff8826',
    );

    // Hot white-gold filament cores
    for (const frac of [0.25, 0.72]) {
      const cx = xMin + (xMax - xMin) * frac;
      const core = proj({ x: cx, y: 25.3, z: rearZ - 1.1 });
      ctx.fillStyle = '#fff59e';
      ctx.fillRect(core.x - 3, core.y - 2, 6, 4);
    }
    // White reversing light at the inner end of the cluster
    const xr0 = side < 0 ? xMax - 4 : xMin;
    const xr1 = side < 0 ? xMax : xMin + 4;
    drawQuad(
      ctx,
      [
        proj({ x: xr0, y: 28.5, z: rearZ - 1.05 }),
        proj({ x: xr1, y: 28.5, z: rearZ - 1.05 }),
        proj({ x: xr1, y: 22, z: rearZ - 1.1 }),
        proj({ x: xr0, y: 22, z: rearZ - 1.1 }),
      ],
      '#f2eaff',
    );
    // Glow inside the lens, brightest in the middle
    {
      const mid = proj({ x: (xMin + xMax) / 2, y: 25.3, z: rearZ - 1.1 });
      const glow = ctx.createRadialGradient(mid.x, mid.y, 0, mid.x, mid.y, Math.abs(pTR.x - pTL.x) * 0.6);
      glow.addColorStop(0, 'rgba(255, 200, 150, 0.45)');
      glow.addColorStop(1, 'rgba(255, 40, 60, 0)');
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(pTL.x, pTL.y);
      ctx.lineTo(pTR.x, pTR.y);
      ctx.lineTo(pBR.x, pBR.y);
      ctx.lineTo(pBL.x, pBL.y);
      ctx.closePath();
      ctx.clip();
      ctx.fillStyle = glow;
      ctx.fillRect(Math.min(pTL.x, pBL.x), Math.min(pTL.y, pTR.y), Math.abs(pTR.x - pTL.x) + 2, Math.abs(pBL.y - pTL.y) + 2);
      ctx.restore();
    }
    // Lens cells: thin vertical dividers across the lens
    ctx.strokeStyle = 'rgba(90, 0, 20, 0.55)';
    ctx.lineWidth = 0.8;
    for (let cx = xMin + 3; cx < xMax - 1; cx += 3.2) {
      const t0 = proj({ x: cx, y: 29.3, z: rearZ - 1.15 });
      const t1 = proj({ x: cx, y: 21.2, z: rearZ - 1.15 });
      ctx.beginPath();
      ctx.moveTo(t0.x, t0.y);
      ctx.lineTo(t1.x, t1.y);
      ctx.stroke();
    }
    // Gloss along the top of the lens
    const g0 = proj({ x: xMin + 1, y: 29, z: rearZ - 1.2 });
    const g1 = proj({ x: xMax - 1, y: 29, z: rearZ - 1.2 });
    ctx.strokeStyle = 'rgba(255, 220, 230, 0.7)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(g0.x, g0.y);
    ctx.lineTo(g1.x, g1.y);
    ctx.stroke();

    return {
      x: Math.min(pTL.x, pBL.x),
      y: Math.min(pTL.y, pTR.y),
      w: Math.abs(pTR.x - pTL.x),
      h: Math.abs(pBL.y - pTL.y),
    };
  };

  const leftLight = drawTaillightCluster(-1);
  const rightLight = drawTaillightCluster(1);

  // Horizontal Black Testarossa Louver Slats crossing seamlessly over grille & taillights!
  ctx.strokeStyle = '#180d24';
  ctx.lineWidth = 1.6;
  for (let slat = 0; slat < 4; slat++) {
    const sy = 22 + slat * 2.4;
    const sL = proj({ x: -rearHalfW + 4, y: sy, z: rearZ - 1.2 });
    const sR = proj({ x: rearHalfW - 4, y: sy, z: rearZ - 1.2 });
    ctx.beginPath();
    ctx.moveTo(sL.x, sL.y);
    ctx.lineTo(sR.x, sR.y);
    ctx.stroke();
  }

  // Metallic Silver Emblem Badge centered above license plate
  const badge = proj({ x: 0, y: 32, z: rearZ - 0.8 });
  ctx.fillStyle = '#eef6ff';
  ctx.fillRect(badge.x - 5, badge.y - 1, 10, 2);

  // Retro Sunset License Plate ("86")
  drawQuad(
    ctx,
    [
      proj({ x: -11, y: 28.5, z: rearZ - 1.2 }),
      proj({ x: 11, y: 28.5, z: rearZ - 1.2 }),
      proj({ x: 11, y: 21, z: rearZ - 1.3 }),
      proj({ x: -11, y: 21, z: rearZ - 1.3 }),
    ],
    '#f6f2ff',
    '#201433',
    1.2,
  );
  // Plate cyan header stripe & embossed characters
  drawQuad(
    ctx,
    [
      proj({ x: -9.5, y: 27.6, z: rearZ - 1.3 }),
      proj({ x: 9.5, y: 27.6, z: rearZ - 1.3 }),
      proj({ x: 9.5, y: 26.2, z: rearZ - 1.3 }),
      proj({ x: -9.5, y: 26.2, z: rearZ - 1.3 }),
    ],
    '#2cf6ff',
  );
  // Plate characters, sized and squashed to the plate as it turns
  const plateMid = proj({ x: 0, y: 23.6, z: rearZ - 1.3 });
  const plateL = proj({ x: -9.5, y: 23.6, z: rearZ - 1.3 });
  const plateR = proj({ x: 9.5, y: 23.6, z: rearZ - 1.3 });
  const plateW = Math.abs(plateR.x - plateL.x);
  ctx.save();
  ctx.translate(plateMid.x, plateMid.y);
  ctx.font = `bold ${Math.max(4, Math.round(plateMid.scale * 3.8))}px ui-monospace, Menlo, Consolas, monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const textW = ctx.measureText('OUT 86').width || 1;
  ctx.scale(Math.min(1, plateW / textW), 1);
  ctx.fillStyle = '#251842';
  ctx.fillText('OUT 86', 0, 0);
  ctx.restore();
  // Plate lights above it
  const pl = proj({ x: 0, y: 29, z: rearZ - 1.3 });
  ctx.fillStyle = '#fff6d0';
  ctx.fillRect(pl.x - 6, pl.y - 0.5, 3, 1);
  ctx.fillRect(pl.x + 3, pl.y - 0.5, 3, 1);

  // === 7. Sculpted Arched Rear Wing Spoiler ===
  // Twin vertical wing risers
  for (const sx of [-38, 38]) {
    drawQuad(
      ctx,
      [
        proj({ x: sx - 2, y: 34, z: rearZ + 4 }),
        proj({ x: sx + 2, y: 34, z: rearZ + 4 }),
        proj({ x: sx + 2, y: 40, z: rearZ + 2 }),
        proj({ x: sx - 2, y: 40, z: rearZ + 2 }),
      ],
      '#6b0822',
      '#18091f',
      1.1,
    );
  }

  // Wing underside shadow + main airfoil blade + sunlit top edge + side endplates
  drawQuad(
    ctx,
    [
      proj({ x: -rearHalfW - 3, y: 40, z: rearZ - 1 }),
      proj({ x: rearHalfW + 3, y: 40, z: rearZ - 1 }),
      proj({ x: rearHalfW + 2, y: 41.5, z: rearZ + 9 }),
      proj({ x: -rearHalfW - 2, y: 41.5, z: rearZ + 9 }),
    ],
    '#ff476e',
    '#18091f',
    1.5,
  );
  // Wing trailing edge thickness
  drawQuad(
    ctx,
    [
      proj({ x: -rearHalfW - 3, y: 40, z: rearZ - 1 }),
      proj({ x: rearHalfW + 3, y: 40, z: rearZ - 1 }),
      proj({ x: rearHalfW + 3, y: 38.2, z: rearZ - 1.5 }),
      proj({ x: -rearHalfW - 3, y: 38.2, z: rearZ - 1.5 }),
    ],
    '#a30b2d',
    '#18091f',
    1.1,
  );
  // Razor white-pink highlight along wing top lip
  const wL = proj({ x: -rearHalfW + 1, y: 40.3, z: rearZ - 0.6 });
  const wR = proj({ x: rearHalfW - 1, y: 40.3, z: rearZ - 0.6 });
  ctx.strokeStyle = '#ffd1dc';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(wL.x, wL.y);
  ctx.lineTo(wR.x, wR.y);
  ctx.stroke();

  // Wing endplates
  for (const es of [-1, 1] as const) {
    drawQuad(
      ctx,
      [
        proj({ x: es * (rearHalfW + 3), y: 38.2, z: rearZ - 1.5 }),
        proj({ x: es * (rearHalfW + 3), y: 41.2, z: rearZ - 1 }),
        proj({ x: es * (rearHalfW + 2.6), y: 42, z: rearZ + 9 }),
        proj({ x: es * (rearHalfW + 2.6), y: 39.5, z: rearZ + 9 }),
      ],
      '#8a0a28',
      '#18091f',
      1,
    );
  }

  // Compute exact rear tire contact points for skid marks, smoke & drift sparks!
  const leftTire = proj({ x: -46, y: 2, z: -48 });
  const rightTire = proj({ x: 46, y: 2, z: -48 });

  return {
    canvas,
    anchors: {
      leftTire: { x: leftTire.x, y: leftTire.y },
      rightTire: { x: rightTire.x, y: rightTire.y },
      leftLight,
      rightLight,
      exhausts: exhaustAnchors,
    },
  };
}

/** Pre-bakes every 3D yaw angle × 2 wheel tread frames once at startup */
export function buildCarSpriteSet(
  camZ = PLAYER_CAR_CAM_Z,
  steps = CAR_YAW_STEPS,
  maxYawRad = CAR_MAX_YAW_RAD,
): CarSpriteSet {
  const frames: Array<[HTMLCanvasElement, HTMLCanvasElement]> = [];
  const anchors: CarAnchors[] = [];

  for (let i = 0; i < steps; i++) {
    const t = (i / (steps - 1)) * 2 - 1; // -1..+1
    const yawRad = t * maxYawRad;
    const f0 = renderCarAngle(yawRad, 0, camZ);
    const f1 = renderCarAngle(yawRad, 1, camZ);
    frames.push([f0.canvas, f1.canvas]);
    anchors.push(f0.anchors);
  }

  return {
    count: steps,
    maxYawRad,
    frames,
    anchors,
  };
}

/** Maps a normalized visual yaw (-1..+1) to its nearest pre-baked 3D frame index */
export function yawToFrameIndex(normalizedYaw: number, count: number): number {
  const clamped = Math.max(-1, Math.min(1, normalizedYaw));
  return Math.round(((clamped + 1) / 2) * (count - 1));
}

/** The frame painted nearest to this angle (radians), by the frames' measured angles if they have them */
export function carFrameForYaw(set: CarSpriteSet, yawRad: number): number {
  if (set.anchors[0].yaw === undefined) return yawToFrameIndex(yawRad / set.maxYawRad, set.count);
  let best = 0;
  for (let i = 1; i < set.count; i++) {
    if (Math.abs(set.anchors[i].yaw! - yawRad) < Math.abs(set.anchors[best].yaw! - yawRad)) best = i;
  }
  return best;
}

/** A car paint job: the red paint's shading remapped from shadow to mid tone to highlight */
export interface CarPaint {
  /** Gallery reference: car.<id> */
  id: string;
  name: string;
  shadow: [number, number, number];
  mid: [number, number, number];
  highlight: [number, number, number];
}

export interface PlayerCarPaint extends CarPaint {
  /** Short 80s arcade showroom subtitle */
  tagline: string;
  /** True for the paint the sprite sheets are drawn in (zero recolor overhead) */
  original?: boolean;
}

/** 80s Miami synthwave paint jobs, the standard one first, available on the Car Selection screen */
export const PLAYER_CAR_PAINTS: readonly PlayerCarPaint[] = [
  {
    id: 'cyan',
    name: 'NEON TEAL',
    tagline: 'THE BEAT RACER ORIGINAL',
    shadow: [0, 82, 88],
    mid: [24, 194, 184],
    highlight: [182, 255, 242],
  },
  {
    id: 'rosso',
    name: 'ARCADE RED',
    tagline: 'CLASSIC COIN-OP RED',
    shadow: [118, 12, 24],
    mid: [228, 34, 48],
    highlight: [255, 168, 174],
    original: true,
  },
  {
    id: 'bianco',
    name: 'MIAMI WHITE',
    tagline: 'BEACHFRONT PEARL WHITE',
    shadow: [140, 140, 154],
    mid: [212, 212, 222],
    highlight: [255, 255, 255],
  },
  {
    id: 'giallo',
    name: 'TAXI YELLOW',
    tagline: 'RUSH HOUR YELLOW',
    shadow: [138, 88, 0],
    mid: [240, 192, 22],
    highlight: [255, 248, 175],
  },
  {
    id: 'nero',
    name: 'AFTER DARK',
    tagline: 'MIDNIGHT STEALTH BLACK',
    shadow: [14, 12, 24],
    mid: [48, 44, 68],
    highlight: [184, 184, 218],
  },
  {
    id: 'blu',
    name: 'EVENING BLUE',
    tagline: 'COBALT SAPPHIRE METALLIC',
    shadow: [12, 30, 118],
    mid: [38, 102, 238],
    highlight: [165, 212, 255],
  },
  {
    id: 'magenta',
    name: 'SUNSET PINK',
    tagline: 'ARCADE SYNTHWAVE MAGENTA',
    shadow: [112, 14, 68],
    mid: [236, 46, 138],
    highlight: [255, 186, 228],
  },
  {
    id: 'viola',
    name: 'MIDNIGHT VIOLET',
    tagline: 'TWILIGHT METALLIC VIOLET',
    shadow: [54, 14, 98],
    mid: [146, 56, 226],
    highlight: [226, 182, 255],
  },
];

/** Paint jobs for the traffic cars */
export const TRAFFIC_PAINTS: CarPaint[] = [
  { id: 'white', name: 'WHITE', shadow: [140, 140, 152], mid: [200, 200, 210], highlight: [255, 255, 255] },
  { id: 'black', name: 'BLACK', shadow: [12, 10, 20], mid: [42, 38, 60], highlight: [170, 170, 200] },
  { id: 'yellow', name: 'YELLOW', shadow: [130, 84, 0], mid: [235, 185, 20], highlight: [255, 248, 170] },
  { id: 'blue', name: 'BLUE', shadow: [12, 28, 110], mid: [36, 96, 232], highlight: [160, 205, 255] },
  { id: 'teal', name: 'TEAL', shadow: [0, 78, 82], mid: [24, 186, 176], highlight: [175, 255, 238] },
  { id: 'purple', name: 'PURPLE', shadow: [52, 12, 92], mid: [140, 52, 220], highlight: [222, 176, 255] },
];

/** Paint lookup for older art (see CarSpriteSet.boxedLamps), by red alone (0..255) */
function buildRedPaintLut(paint: CarPaint): Uint8ClampedArray {
  const lut = new Uint8ClampedArray(256 * 3);
  for (let r = 0; r < 256; r++) {
    const t = Math.min(1, Math.max(0, (Math.pow(r / 255, 0.85) - 0.3) / 0.7));
    const [a, b, u] = t < 0.5 ? [paint.shadow, paint.mid, t * 2] : [paint.mid, paint.highlight, (t - 0.5) * 2];
    for (let c = 0; c < 3; c++) lut[r * 3 + c] = Math.round(a[c] + (b[c] - a[c]) * u);
  }
  return lut;
}

/**
 * Lookup table for a paint, by how light the red original is there: its red + green (0..510).
 * The stops are the reds the sprites are drawn in, so
 * each paint keeps the same shadows, body colour and highlights.
 */
export function buildPaintLut(paint: CarPaint, boxedLamps = false): Uint8ClampedArray {
  if (boxedLamps) return buildRedPaintLut(paint);
  const dark = (k: number): number[] => paint.shadow.map((v) => v * k);
  const stops: Array<[number, readonly number[]]> = [
    [0, dark(0.15)],
    [53, dark(0.42)],
    [127, paint.shadow],
    [260, paint.mid],
    [428, paint.highlight],
    [511, paint.highlight],
  ];
  const lut = new Uint8ClampedArray(511 * 3);
  for (let k = 1; k < stops.length; k++) {
    const [from, a] = stops[k - 1];
    const [to, b] = stops[k];
    for (let i = from; i < to; i++) {
      for (let c = 0; c < 3; c++) lut[i * 3 + c] = a[c] + ((b[c] - a[c]) * (i - from)) / (to - from);
    }
  }
  return lut;
}

/** Tail-light pixels are saved with this alpha (see tools/hero-car/slice.py), so repainting leaves them red */
export const LAMP_ALPHA = 254;

/** True when a pixel belongs to the red/pink bodywork (not tires, glass, chrome, or outlines) */
export function isCarBodyRedPixel(r: number, g: number, b: number): boolean {
  const isRed = r >= 45 && r >= g * 1.45 && r >= b * 1.25;
  const isPinkHighlight = r >= 150 && r > g + 22 && r > b + 12 && b >= g * 0.78;
  return isRed || isPinkHighlight;
}

/**
 * Painted versions of the car: the red/pink body paint is remapped to each paint's colours
 * (keeping the shading), while the taillight clusters stay red. The car's pixels are read
 * once per frame and reused for every paint.
 */
export function buildPaintedCarSpriteSets(base: CarSpriteSet, paints: readonly CarPaint[]): CarSpriteSet[] {
  const { boxedLamps } = base;
  const luts = paints.map((paint) => buildPaintLut(paint, boxedLamps));
  const frames = paints.map(() => [] as Array<[HTMLCanvasElement, HTMLCanvasElement]>);
  base.frames.forEach((pair, i) => {
    const lamps = boxedLamps ? [base.anchors[i].leftLight, base.anchors[i].rightLight] : [];
    const painted = pair.map((src) => {
      const w = src.width;
      const h = src.height;
      const read = document.createElement('canvas');
      read.width = w;
      read.height = h;
      const rctx = read.getContext('2d', { willReadFrequently: true });
      if (!rctx) throw new Error('Could not create painted car canvas');
      rctx.drawImage(src, 0, 0);
      const pixels = rctx.getImageData(0, 0, w, h);
      const d = pixels.data;
      // Which pixels are red paint (outlines, glass and the tail lights are left alone)
      const paintAt: number[] = [];
      for (let p = 0; p < d.length; p += 4) {
        if (d[p + 3] === 0 || (!boxedLamps && d[p + 3] === LAMP_ALPHA)) continue;
        const x = (p / 4) % w;
        const y = Math.floor(p / 4 / w);
        if (lamps.some((l) => x >= l.x - 1 && x <= l.x + l.w && y >= l.y - 1 && y <= l.y + l.h)) continue;
        if (isCarBodyRedPixel(d[p], d[p + 1], d[p + 2])) paintAt.push(p);
      }
      return luts.map((lut) => {
        const out = new ImageData(new Uint8ClampedArray(d), w, h);
        const o = out.data;
        for (const p of paintAt) {
          const tone = (boxedLamps ? d[p] : d[p] + d[p + 1]) * 3;
          o[p] = lut[tone];
          o[p + 1] = lut[tone + 1];
          o[p + 2] = lut[tone + 2];
        }
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        canvas.getContext('2d', { willReadFrequently: true })!.putImageData(out, 0, 0);
        return canvas;
      });
    });
    paints.forEach((_, k) => frames[k].push([painted[0][k], painted[1][k]]));
  });
  return frames.map((f) => ({ ...base, frames: f }));
}

/** Recolors the player car sprite set into a single paint (or returns `base` unchanged for factory red) */
export function buildPaintedCarSpriteSet(base: CarSpriteSet, paint: PlayerCarPaint): CarSpriteSet {
  if (paint.original) return base;
  return buildPaintedCarSpriteSets(base, [paint])[0];
}
