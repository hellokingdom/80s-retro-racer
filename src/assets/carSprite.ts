export interface CarAnchors {
  /** Relative to the car sprite's top-left corner */
  leftTire: { x: number; y: number };
  rightTire: { x: number; y: number };
  leftLight: { x: number; y: number; w: number; h: number };
  rightLight: { x: number; y: number; w: number; h: number };
  exhausts: Array<{ x: number; y: number }>;
}

export interface CarSpriteSet {
  /** Number of discrete yaw frames (odd number, centered at 0 rad) */
  count: number;
  /** Maximum absolute yaw angle in radians */
  maxYawRad: number;
  /** [yawIndex][wheelFrame] */
  frames: Array<[HTMLCanvasElement, HTMLCanvasElement]>;
  /** Precomputed 3D-projected anchor positions for each yaw frame */
  anchors: CarAnchors[];
}

export const CAR_CANVAS_WIDTH = 340;
export const CAR_CANVAS_HEIGHT = 172;
export const CAR_YAW_STEPS = 17; // -28° to +28° in crisp 3.5° steps
export const CAR_MAX_YAW_RAD = (28 * Math.PI) / 180;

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
  const ctx = canvas.getContext('2d');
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
  drawQuad(ctx, shadowPts, 'rgba(6, 3, 14, 0.56)');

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
  rearGrad.addColorStop(0, '#ff4d73');
  rearGrad.addColorStop(0.18, '#e61c45');
  rearGrad.addColorStop(0.7, '#ad0c30');
  rearGrad.addColorStop(1, '#6b061d');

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
    ctx.fillStyle = '#1b1126';
    ctx.beginPath();
    ctx.arc(ep.x, ep.y, r * 0.62, 0, Math.PI * 2);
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
  const plateMid = proj({ x: 0, y: 23.8, z: rearZ - 1.3 });
  ctx.fillStyle = '#251842';
  ctx.fillRect(plateMid.x - 9, plateMid.y - 1.5, 18, 3);
  ctx.fillStyle = '#ff2a85';
  ctx.fillRect(plateMid.x - 7, plateMid.y - 1, 3, 2);
  ctx.fillRect(plateMid.x + 4, plateMid.y - 1, 3, 2);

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

/** Pre-bakes all 17 smooth 3D yaw angles × 2 wheel tread frames once at startup */
export function buildCarSpriteSet(camZ = PLAYER_CAR_CAM_Z): CarSpriteSet {
  const frames: Array<[HTMLCanvasElement, HTMLCanvasElement]> = [];
  const anchors: CarAnchors[] = [];

  for (let i = 0; i < CAR_YAW_STEPS; i++) {
    const t = (i / (CAR_YAW_STEPS - 1)) * 2 - 1; // -1..+1
    const yawRad = t * CAR_MAX_YAW_RAD;
    const f0 = renderCarAngle(yawRad, 0, camZ);
    const f1 = renderCarAngle(yawRad, 1, camZ);
    frames.push([f0.canvas, f1.canvas]);
    anchors.push(f0.anchors);
  }

  return {
    count: CAR_YAW_STEPS,
    maxYawRad: CAR_MAX_YAW_RAD,
    frames,
    anchors,
  };
}

/** Maps a normalized visual yaw (-1..+1) to its nearest pre-baked 3D frame index */
export function yawToFrameIndex(normalizedYaw: number, count: number): number {
  const clamped = Math.max(-1, Math.min(1, normalizedYaw));
  return Math.round(((clamped + 1) / 2) * (count - 1));
}

/**
 * White traffic version of the car: red/pink body paint is remapped to white and silver
 * shades (keeping the shading), while the taillight clusters stay red.
 */
export function buildWhiteCarSpriteSet(base: CarSpriteSet): CarSpriteSet {
  const frames = base.frames.map((pair, i) => {
    const a = base.anchors[i];
    const keep = [a.leftLight, a.rightLight].map((l) => ({
      x0: l.x - 4,
      y0: l.y - 4,
      x1: l.x + l.w + 4,
      y1: l.y + l.h + 4,
    }));
    return pair.map((src) => {
      const canvas = document.createElement('canvas');
      canvas.width = src.width;
      canvas.height = src.height;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Could not create traffic car canvas');
      ctx.drawImage(src, 0, 0);
      const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const d = img.data;
      for (let y = 0; y < canvas.height; y++) {
        for (let x = 0; x < canvas.width; x++) {
          if (keep.some((k) => x >= k.x0 && x <= k.x1 && y >= k.y0 && y <= k.y1)) continue;
          const p = (y * canvas.width + x) * 4;
          const r = d[p];
          const g = d[p + 1];
          const b = d[p + 2];
          if (d[p + 3] === 0 || r < 80 || r < g * 1.6 || r < b * 1.3) continue;
          // Shade from the red's brightness: dark red -> silver, bright red -> white
          const v = Math.round(118 + 137 * Math.pow(r / 255, 0.85));
          d[p] = v;
          d[p + 1] = v;
          d[p + 2] = Math.min(255, v + 10);
        }
      }
      ctx.putImageData(img, 0, 0);
      return canvas;
    }) as [HTMLCanvasElement, HTMLCanvasElement];
  });
  return { ...base, frames };
}
