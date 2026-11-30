import {
  CAR_CANVAS_HEIGHT,
  CAR_CANVAS_WIDTH,
  CAR_MAX_YAW_RAD,
  CAR_YAW_STEPS,
  drawQuad,
  drawWheel3D,
  makeProjector,
  TRAFFIC_CAR_CAM_Z,
} from './carSprite';
import type { CarAnchors, CarSpriteSet, Vec2, Vec3 } from './carSprite';

/**
 * A green Porsche 911 Turbo (930) seen from behind, drawn with the same 3D projector as the
 * player's car. What makes it read as a 911:
 *
 * - wide, rounded rear hips over the back wheels, with the body pinched in at the doors
 * - a tall, narrow cabin with a long sloping rear window framed by thick C-pillars
 * - the whale-tail spoiler with its black rubber edge, over a slatted engine grille
 * - a full-width red tail-light strip with PORSCHE across the middle
 * - an impact bumper with a black rubbing strip and bellows, and a single exhaust
 * - from the side: arched wheel wells, upright front wings and the sloping roofline
 *
 * Shapes are authored in car units (x right, y up, z forward, rear at z = -70) and the
 * body is stretched upward from the sill so the car stands taller.
 */

const GREEN_LIGHT = '#7dffa6';
const GREEN_MID = '#1fbf5a';
const GREEN_DARK = '#0b7a38';
const GREEN_DEEP = '#064a22';
const RUBBER = '#0b1410';
const OUTLINE = '#04170c';
const GLASS_DARK = '#0d1f33';
const GLASS_LIGHT = '#5cb4d6';
/** Heights above this are stretched by BODY_HEIGHT_STRETCH */
const SILL_Y = 10;
const BODY_HEIGHT_STRETCH = 1.4;

const REAR_Z = -70;
const FRONT_Z = 76;
const FRONT_AXLE_Z = 46;
const REAR_AXLE_Z = -44;
const ARCH_RADIUS = 17.5;
const WHEEL_CENTRE_Y = 14.5;

/** Body half-width along the car: wide hips at the back, pinched doors, slimmer nose */
function halfWidthAt(z: number): number {
  if (z <= -28) return 53;
  if (z <= -8) return 53 - ((z + 28) / 20) * 6;
  if (z <= 40) return 47;
  return 47 - ((z - 40) / 36) * 4;
}

/** Height of the top of the flank (waist / wing line) along the car */
function waistAt(z: number): number {
  const pts: Array<[number, number]> = [
    [REAR_Z, 27],
    [-66, 33],
    [-56, 35.5],
    [-36, 35],
    [0, 34],
    [30, 33.4],
    [50, 34.8],
    [62, 35],
    [70, 31],
    [FRONT_Z, 23],
  ];
  for (let i = 1; i < pts.length; i++) {
    const [z0, y0] = pts[i - 1];
    const [z1, y1] = pts[i];
    if (z <= z1) return y0 + ((y1 - y0) * (z - z0)) / (z1 - z0);
  }
  return pts[pts.length - 1][1];
}

function renderPorscheAngle(
  yawRad: number,
  wheelFrame: 0 | 1,
): { canvas: HTMLCanvasElement; anchors: CarAnchors } {
  const canvas = document.createElement('canvas');
  canvas.width = CAR_CANVAS_WIDTH;
  canvas.height = CAR_CANVAS_HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Could not initialize Porsche sprite 2D context');

  const proj = makeProjector(yawRad, TRAFFIC_CAR_CAM_Z);
  const P = (x: number, y: number, z: number): Vec2 =>
    proj({ x, y: y > SILL_Y ? SILL_Y + (y - SILL_Y) * BODY_HEIGHT_STRETCH : y, z } as Vec3);
  const exposedSide: -1 | 1 = yawRad >= 0 ? 1 : -1;
  const showSide = Math.abs(yawRad) > 0.035;

  /** Points round an ellipse in the x-y plane at depth z (angles in radians, 0 = +x, up = +pi/2) */
  const arcXY = (cx: number, cy: number, z: number, rx: number, ry: number, a0: number, a1: number, n = 8): Vec2[] => {
    const out: Vec2[] = [];
    for (let i = 0; i <= n; i++) {
      const a = a0 + ((a1 - a0) * i) / n;
      out.push(P(cx + Math.cos(a) * rx, cy + Math.sin(a) * ry, z));
    }
    return out;
  };
  const vGrad = (top: Vec2, bottom: Vec2, stops: Array<[number, string]>): CanvasGradient => {
    const g = ctx.createLinearGradient(0, top.y, 0, bottom.y);
    for (const [at, colour] of stops) g.addColorStop(at, colour);
    return g;
  };
  const bodyGrad = (yTop: number, yBottom: number, z: number): CanvasGradient =>
    vGrad(P(0, yTop, z), P(0, yBottom, z), [
      [0, GREEN_LIGHT],
      [0.28, GREEN_MID],
      [0.78, GREEN_DARK],
      [1, GREEN_DEEP],
    ]);
  const line = (pts: Vec2[], colour: string, width: number): void => {
    ctx.strokeStyle = colour;
    ctx.lineWidth = width;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.stroke();
  };
  const ellipse = (c: Vec2, rx: number, ry: number, colour: string): void => {
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.ellipse(c.x, c.y, Math.max(0.5, rx), Math.max(0.5, ry), 0, 0, Math.PI * 2);
    ctx.fill();
  };

  // === 1. Contact shadow ===
  drawQuad(
    ctx,
    [P(-58, 0, REAR_Z - 8), P(58, 0, REAR_Z - 8), P(48, 0, FRONT_Z + 6), P(-48, 0, FRONT_Z + 6)],
    'rgba(6, 3, 14, 0.56)',
  );

  // === 2. Far-side wheels (mostly hidden behind the body) ===
  const steer = yawRad * 0.65;
  drawWheel3D(ctx, proj, -exposedSide as -1 | 1, FRONT_AXLE_Z, 15, 14, wheelFrame, steer, false);
  drawWheel3D(ctx, proj, -exposedSide as -1 | 1, REAR_AXLE_Z, 22, 15, wheelFrame, 0, false);

  // === 3. Exposed flank with arched wheel wells, then its wheels showing through them ===
  if (showSide) {
    const s = exposedSide;
    const X = (z: number, inset = 0): number => s * (halfWidthAt(z) - inset);
    const top: Vec2[] = [];
    for (let z = REAR_Z; z <= FRONT_Z; z += 4) top.push(P(X(z), waistAt(z), z));
    const arch = (cz: number): Vec2[] => {
      const pts: Vec2[] = [];
      for (let i = 0; i <= 10; i++) {
        const a = (i / 10) * Math.PI; // front of the arch round to the back
        const z = cz + Math.cos(a) * ARCH_RADIUS;
        pts.push(P(X(z), WHEEL_CENTRE_Y + Math.sin(a) * ARCH_RADIUS, z));
      }
      return pts;
    };
    const bottom: Vec2[] = [
      P(X(FRONT_Z), 14, FRONT_Z),
      P(X(68), 10, 68),
      ...arch(FRONT_AXLE_Z),
      P(X(24), 9, 24),
      P(X(-22), 9, -22),
      ...arch(REAR_AXLE_Z),
      P(X(-64), 10, -64),
      P(X(REAR_Z), 13, REAR_Z),
    ];
    drawQuad(ctx, [...top, ...bottom], bodyGrad(36, 9, 0), OUTLINE, 1.3);

    // Black sill between the arches
    drawQuad(ctx, [P(X(24), 9, 24), P(X(-22), 9, -22), P(X(-22), 12.5, -22), P(X(24), 12.5, 24)], RUBBER);
    // Shoulder highlight along the wing line and the hip crest
    const crest: Vec2[] = [];
    for (let z = -62; z <= 64; z += 6) crest.push(P(X(z, 0.4), waistAt(z) - 0.8, z));
    line(crest, '#d8ffe5', 1.4);
    // Door shut lines, handle and the amber marker on the front wing
    line([P(X(22), 33, 22), P(X(22), 12, 22)], OUTLINE, 1);
    line([P(X(-14), 33.5, -14), P(X(-14), 12, -14)], OUTLINE, 1);
    line([P(X(-4), 29, -4), P(X(4), 29, 4)], '#cfe6d8', 1.6);
    line([P(X(66), 22, 66), P(X(71), 21, 71)], '#ffb838', 2);

    // Side glass: the classic D-shaped window with a quarter-light, framed in black
    const glass: Vec2[] = [P(X(22, 2), 34.5, 22)];
    for (let i = 0; i <= 8; i++) {
      // Roof curve from the windscreen pillar back down to the hips
      const z = 18 - (i / 8) * 58;
      const lift = Math.sin(((i / 8) * Math.PI) / 1.15) * 13.5;
      const inset = 6 + (lift / 13.5) * 18;
      glass.push(P(X(z, inset), 35 + lift, z));
    }
    glass.push(P(X(-40, 3), 35.5, -40));
    drawQuad(
      ctx,
      glass,
      vGrad(P(0, 48, 0), P(0, 35, 0), [
        [0, GLASS_LIGHT],
        [1, GLASS_DARK],
      ]),
      RUBBER,
      1.6,
    );
    line([P(X(-12, 14), 46.5, -12), P(X(-16, 4), 35, -16)], RUBBER, 2.2);

    // Mirror on the door
    drawQuad(
      ctx,
      [P(X(14, -1), 34, 14), P(X(14, -9), 36, 13), P(X(14, -8), 39.5, 13), P(X(14, -1), 37, 14)],
      GREEN_MID,
      OUTLINE,
      1.1,
    );

    drawWheel3D(ctx, proj, s, FRONT_AXLE_Z, 16, 14.5, wheelFrame, steer, true);
    drawWheel3D(ctx, proj, s, REAR_AXLE_Z, 22, 15, wheelFrame, 0, true);
    // Flared lips round the arches
    line(arch(FRONT_AXLE_Z), OUTLINE, 1.6);
    line(arch(REAR_AXLE_Z), OUTLINE, 1.6);
  } else {
    drawWheel3D(ctx, proj, exposedSide, REAR_AXLE_Z, 22, 15, wheelFrame, 0, false);
  }

  // === 4. Cabin: thick C-pillars, then the long sloping rear window ===
  // Pillars run from the hips up to the roof, leaning in (tumblehome)
  for (const ps of [-1, 1] as const) {
    drawQuad(
      ctx,
      [P(ps * 45, 35, -54), P(ps * 24, 55, -14), P(ps * 17, 55, -14), P(ps * 30, 38.5, -42)],
      vGrad(P(0, 55, -14), P(0, 35, -52), [
        [0, GREEN_LIGHT],
        [1, GREEN_MID],
      ]),
      OUTLINE,
      1.2,
    );
  }
  // Roof edge
  drawQuad(ctx, [P(-24, 55, -14), P(24, 55, -14), P(23, 55.6, -8), P(-23, 55.6, -8)], GREEN_LIGHT, OUTLINE, 1.1);
  // Rear window with rounded top corners
  const windowPts: Vec2[] = [
    P(-30, 38.5, -42),
    P(30, 38.5, -42),
    ...[0, 1, 2, 3, 4].map((i) => {
      const a = (i / 4) * (Math.PI / 2);
      return P(17.5 + Math.cos(a) * 4.5, 50.5 + Math.sin(a) * 4.5, -20 + Math.sin(a) * 6);
    }),
    ...[0, 1, 2, 3, 4].map((i) => {
      const a = Math.PI / 2 + (i / 4) * (Math.PI / 2);
      return P(-17.5 + Math.cos(a) * 4.5, 50.5 + Math.sin(a) * 4.5, -20 + Math.sin(Math.PI - a) * 6);
    }),
  ];
  drawQuad(
    ctx,
    windowPts,
    vGrad(P(0, 55, -14), P(0, 38.5, -42), [
      [0, GLASS_LIGHT],
      [0.55, '#1b4a73'],
      [1, GLASS_DARK],
    ]),
    RUBBER,
    1.6,
  );
  // Driver's head and a glare streak across the glass
  const head = P(-10, 47, -24);
  ellipse(head, head.scale * 3.6, head.scale * 3.8, '#0a1420');
  drawQuad(ctx, [P(8, 54, -15), P(15, 54, -15), P(9, 39.2, -41), P(2, 39.2, -41)], 'rgba(220, 252, 255, 0.32)');

  // === 5. Engine lid sloping down to the whale tail, between the hips ===
  drawQuad(
    ctx,
    [P(-31, 34, -62), P(31, 34, -62), P(30, 38.5, -42), P(-30, 38.5, -42)],
    vGrad(P(0, 38.5, -42), P(0, 34, -62), [
      [0, GREEN_LIGHT],
      [1, GREEN_MID],
    ]),
    OUTLINE,
    1.1,
  );

  // === 6. Rear body: rounded hips either side, panel across the middle ===
  const rz = REAR_Z;
  const fascia: Vec2[] = [
    // Bottom edge, then round the left hip, across the top, round the right hip
    P(-46, 10, rz),
    P(46, 10, rz),
    ...arcXY(44, 24, rz, 9, 12, -Math.PI / 2, 0, 5).slice(1),
    ...arcXY(43, 27, rz, 10, 8.5, 0, Math.PI * 0.62, 6).slice(1),
    P(30, 31.5, rz),
    P(-30, 31.5, rz),
    ...arcXY(-43, 27, rz, 10, 8.5, Math.PI * 0.38, Math.PI, 6),
    ...arcXY(-44, 24, rz, 9, 12, Math.PI, Math.PI * 1.5, 5).slice(1),
  ];
  drawQuad(ctx, fascia, bodyGrad(36, 10, rz), OUTLINE, 1.5);
  // Highlights along the tops of the hips
  line(arcXY(43, 27, rz - 0.2, 9.2, 7.7, Math.PI * 0.1, Math.PI * 0.55, 5), '#d8ffe5', 1.4);
  line(arcXY(-43, 27, rz - 0.2, 9.2, 7.7, Math.PI * 0.45, Math.PI * 0.9, 5), '#d8ffe5', 1.4);

  // Engine grille in the shadow under the spoiler
  drawQuad(ctx, [P(-28, 31, rz + 3), P(28, 31, rz + 3), P(28, 34, rz + 3), P(-28, 34, rz + 3)], '#030a06');
  for (let i = -6; i <= 6; i++) line([P(i * 4.1, 31.4, rz + 2.6), P(i * 4.4, 33.6, rz + 2.6)], '#1f5b38', 1);

  // Whale tail: thick black rubber edge with upturned ends, sitting proud of the lid
  const lipZ = rz - 3;
  const lip: Vec2[] = [
    P(-35, 34, lipZ),
    P(35, 34, lipZ),
    P(38.5, 34.6, lipZ),
    P(39.5, 38.4, lipZ + 1),
    P(36, 37.4, lipZ),
    P(-36, 37.4, lipZ),
    P(-39.5, 38.4, lipZ + 1),
    P(-38.5, 34.6, lipZ),
  ];
  drawQuad(ctx, lip, RUBBER, OUTLINE, 1.2);
  line([P(-35, 37.1, lipZ - 0.2), P(35, 37.1, lipZ - 0.2)], '#3a4f44', 1.1);
  // Body-coloured tray just visible above the rubber edge
  drawQuad(
    ctx,
    [P(-36, 37.4, lipZ), P(36, 37.4, lipZ), P(34, 38.2, lipZ + 10), P(-34, 38.2, lipZ + 10)],
    GREEN_MID,
    OUTLINE,
    1,
  );

  // Full-width tail-light strip: red lamps at the ends, red reflector with PORSCHE between
  const lz = rz - 0.8;
  const barTop = 28;
  const barBottom = 22;
  drawQuad(ctx, [P(-50, barBottom, lz), P(50, barBottom, lz), P(50.5, barTop, lz), P(-50.5, barTop, lz)], '#2a060b', OUTLINE, 1.2);
  for (const ls of [-1, 1] as const) {
    drawQuad(
      ctx,
      [P(ls * 49.5, barBottom + 0.6, lz - 0.2), P(ls * 26, barBottom + 0.6, lz - 0.2), P(ls * 26, barTop - 0.6, lz - 0.2), P(ls * 50, barTop - 0.6, lz - 0.2)],
      vGrad(P(0, barTop, lz), P(0, barBottom, lz), [
        [0, '#ff8a94'],
        [0.45, '#ff1f3a'],
        [1, '#a8061c'],
      ]),
    );
    // Amber indicator and clear reversing lamp in each cluster
    drawQuad(ctx, [P(ls * 49.5, barBottom + 0.6, lz - 0.3), P(ls * 43, barBottom + 0.6, lz - 0.3), P(ls * 43, barTop - 0.6, lz - 0.3), P(ls * 50, barTop - 0.6, lz - 0.3)], '#ff9a2e');
    drawQuad(ctx, [P(ls * 29, barBottom + 0.6, lz - 0.3), P(ls * 26, barBottom + 0.6, lz - 0.3), P(ls * 26, barTop - 0.6, lz - 0.3), P(ls * 29, barTop - 0.6, lz - 0.3)], '#ffd9dd');
  }
  drawQuad(ctx, [P(-25, barBottom + 0.6, lz - 0.2), P(25, barBottom + 0.6, lz - 0.2), P(25, barTop - 0.6, lz - 0.2), P(-25, barTop - 0.6, lz - 0.2)], '#8a0a1b');
  // PORSCHE lettering, mapped onto the reflector
  {
    // Text space is in car units: x along the strip, y downward across it
    const mid = (barTop + barBottom) / 2;
    const left = P(-21, mid, lz - 0.4);
    const right = P(21, mid, lz - 0.4);
    const up = P(-21, mid + 2, lz - 0.4);
    const textW = 42;
    const textH = 3.4;
    ctx.save();
    ctx.setTransform(
      (right.x - left.x) / textW,
      (right.y - left.y) / textW,
      (left.x - up.x) / 2,
      (left.y - up.y) / 2,
      left.x,
      left.y,
    );
    ctx.fillStyle = '#eef2f0';
    ctx.font = `bold ${textH}px monospace`;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    // Space the letters across the reflector
    const word = 'PORSCHE';
    for (let i = 0; i < word.length; i++) ctx.fillText(word[i], (i / (word.length - 1)) * (textW - 2.6), 0);
    ctx.restore();
  }

  // Impact bumper: body colour with a black rubbing strip and black bellows at each end
  drawQuad(ctx, [P(-46, 11, rz - 1.5), P(46, 11, rz - 1.5), P(47, 21, rz - 1.5), P(-47, 21, rz - 1.5)], bodyGrad(22, 10, rz - 1.5), OUTLINE, 1.2);
  drawQuad(ctx, [P(-46.5, 15, rz - 1.8), P(46.5, 15, rz - 1.8), P(46.8, 18, rz - 1.8), P(-46.8, 18, rz - 1.8)], RUBBER);
  for (const bs of [-1, 1] as const) {
    drawQuad(ctx, [P(bs * 47, 11, rz - 1.6), P(bs * 41, 11, rz - 1.6), P(bs * 41, 21, rz - 1.6), P(bs * 47, 21, rz - 1.6)], RUBBER);
    for (let i = 0; i < 4; i++) {
      const bx = bs * (42.2 + i * 1.4);
      line([P(bx, 11.6, rz - 1.9), P(bx, 20.4, rz - 1.9)], '#26352d', 0.8);
    }
  }
  // Number plate recessed in the bumper
  drawQuad(ctx, [P(-11, 11.5, rz - 1.9), P(11, 11.5, rz - 1.9), P(11, 17.5, rz - 1.9), P(-11, 17.5, rz - 1.9)], '#f4f7f2', OUTLINE, 1);
  line([P(-8, 14.5, rz - 2.1), P(8, 14.5, rz - 2.1)], '#233046', 1.8);

  // Single exhaust low on the left, the 930's signature
  const exhaust = P(-30, 8.5, rz - 2);
  ellipse(exhaust, exhaust.scale * 3.6, exhaust.scale * 2.8, '#c9d3d6');
  ellipse(exhaust, exhaust.scale * 2.4, exhaust.scale * 1.8, '#05080a');

  const rect = (x0: number, x1: number): { x: number; y: number; w: number; h: number } => {
    const a = P(x0, barBottom, lz);
    const b = P(x1, barTop, lz);
    return { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(b.x - a.x), h: Math.abs(b.y - a.y) };
  };
  const leftTire = P(-46, 2, REAR_AXLE_Z);
  const rightTire = P(46, 2, REAR_AXLE_Z);
  return {
    canvas,
    anchors: {
      leftTire: { x: leftTire.x, y: leftTire.y },
      rightTire: { x: rightTire.x, y: rightTire.y },
      leftLight: rect(-49.5, -26),
      rightLight: rect(26, 49.5),
      exhausts: [{ x: exhaust.x, y: exhaust.y }],
    },
  };
}

/** Pre-bakes the green Porsche at every yaw angle and wheel frame, once at startup */
export function buildGreenPorscheSpriteSet(): CarSpriteSet {
  const frames: Array<[HTMLCanvasElement, HTMLCanvasElement]> = [];
  const anchors: CarAnchors[] = [];
  for (let i = 0; i < CAR_YAW_STEPS; i++) {
    const yawRad = ((i / (CAR_YAW_STEPS - 1)) * 2 - 1) * CAR_MAX_YAW_RAD;
    const f0 = renderPorscheAngle(yawRad, 0);
    const f1 = renderPorscheAngle(yawRad, 1);
    frames.push([f0.canvas, f1.canvas]);
    anchors.push(f0.anchors);
  }
  return { count: CAR_YAW_STEPS, maxYawRad: CAR_MAX_YAW_RAD, frames, anchors };
}
