import {
  CAR_CANVAS_HEIGHT,
  CAR_CANVAS_WIDTH,
  CAR_MAX_YAW_RAD,
  CAR_YAW_STEPS,
  drawQuad,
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


/**
 * Porsche-specific wheel: finely lugged rear tread, a sidewall and, when the flank is
 * showing, a 5-spoke Fuchs-style forged alloy. Local to this file so the look is stable.
 */
function drawPorscheWheel(
  ctx: CanvasRenderingContext2D,
  proj: (p: Vec3) => Vec2,
  side: -1 | 1,
  zCenter: number,
  width: number,
  radius: number,
  wheelFrame: 0 | 1,
  steerRad: number,
  showFace: boolean,
): void {
  const cosS = Math.cos(steerRad);
  const sinS = Math.sin(steerRad);
  const xc = side * 46;
  const toW = (lx: number, ly: number, lz: number): Vec3 => ({
    x: xc + lx * cosS + lz * sinS,
    y: ly,
    z: zCenter - lx * sinS + lz * cosS,
  });
  const hw = width / 2;
  const r = radius;
  const steps = 16;
  const outer: Vec2[] = [];
  const inner: Vec2[] = [];
  for (let i = 0; i < steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    outer.push(proj(toW(side * hw, r + Math.sin(a) * r, Math.cos(a) * r)));
    inner.push(proj(toW(-side * hw, r + Math.sin(a) * r, Math.cos(a) * r)));
  }
  // Rear-facing tread band, alternating shades so it reads as rolling
  for (let i = 0; i < steps; i++) {
    const next = (i + 1) % steps;
    const a = ((i + 0.5) / steps) * Math.PI * 2;
    if (Math.cos(a) > 0.05) continue;
    const shade = (i + wheelFrame) % 2 === 0 ? '#1b1728' : '#2a243b';
    drawQuad(ctx, [inner[i], outer[i], outer[next], inner[next]], shade, '#0b0812', 0.8);
  }
  // Flat rear tread patch with grooves and cross lugs
  const zb = -r * 0.55;
  const yTop = r * 1.85;
  const patch = (lx: number, y: number): Vec2 => proj(toW(lx, y, zb));
  drawQuad(
    ctx,
    [patch(-side * hw, yTop), patch(side * hw, yTop), patch(side * hw, 1), patch(-side * hw, 1)],
    '#171324',
    '#09070f',
    1.2,
  );
  ctx.lineCap = 'butt';
  ctx.strokeStyle = '#3a3350';
  ctx.lineWidth = 1.3;
  for (let k = 0; k < 6; k++) {
    const y = 2 + (((k + wheelFrame * 0.5) / 6) % 1) * (yTop - 3);
    for (const [x0, x1] of [
      [-0.9, -0.12],
      [0.12, 0.9],
    ]) {
      const a = patch(x0 * hw, y);
      const b = patch(x1 * hw, y + (x0 < 0 ? 1.1 : -1.1));
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
  }
  // Central groove and shoulder highlights
  ctx.strokeStyle = '#05030a';
  ctx.lineWidth = 1.2;
  let a0 = patch(0, yTop - 1);
  let b0 = patch(0, 1.5);
  ctx.beginPath();
  ctx.moveTo(a0.x, a0.y);
  ctx.lineTo(b0.x, b0.y);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(190,170,230,0.28)';
  ctx.lineWidth = 1;
  for (const sx of [-0.96, 0.96]) {
    a0 = patch(sx * hw, yTop - 2);
    b0 = patch(sx * hw, 3);
    ctx.beginPath();
    ctx.moveTo(a0.x, a0.y);
    ctx.lineTo(b0.x, b0.y);
    ctx.stroke();
  }

  if (!showFace) return;

  // Sidewall
  drawQuad(ctx, outer, '#16131e', '#08060c', 1.2);
  const ringPts = (f: number, startA: number, endA: number, n: number, dx = hw + 0.2): Vec2[] => {
    const pts: Vec2[] = [];
    for (let i = 0; i <= n; i++) {
      const a = startA + ((endA - startA) * i) / n;
      pts.push(proj(toW(side * dx, r + Math.sin(a) * r * f, Math.cos(a) * r * f)));
    }
    return pts;
  };
  const stroke = (pts: Vec2[], colour: string, w: number, dash?: number[]): void => {
    ctx.strokeStyle = colour;
    ctx.lineWidth = w;
    ctx.lineJoin = 'round';
    if (dash) ctx.setLineDash(dash);
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.stroke();
    if (dash) ctx.setLineDash([]);
  };
  stroke(ringPts(0.93, 0.35, Math.PI - 0.35, 8), 'rgba(150,140,185,0.4)', 1);
  stroke(ringPts(0.8, Math.PI + 0.4, Math.PI * 2 - 0.4, 8), '#4b4860', 1, [2, 1.6]);
  // Polished rim lip, then the dark dish between the spokes
  const lip = ringPts(0.66, 0, Math.PI * 2, steps);
  drawQuad(ctx, lip, '#c8d2e0', '#566074', 1);
  const dish = ringPts(0.58, 0, Math.PI * 2, steps, hw + 0.4);
  drawQuad(ctx, dish, '#1d1a28');
  const hub = proj(toW(side * (hw + 0.6), r, 0));
  const phase = wheelFrame * 0.31 + 0.2;
  const spokePt = (a: number, f: number): Vec2 =>
    proj(toW(side * (hw + 0.7), r + Math.sin(a) * r * f, Math.cos(a) * r * f));
  for (let sp = 0; sp < 5; sp++) {
    const a = (sp / 5) * Math.PI * 2 + phase;
    drawQuad(
      ctx,
      [spokePt(a - 0.5, 0.15), spokePt(a - 0.2, 0.6), spokePt(a + 0.2, 0.6), spokePt(a + 0.5, 0.15)],
      '#e8eef6',
      '#6a7488',
      0.7,
    );
    stroke([spokePt(a, 0.2), spokePt(a, 0.55)], 'rgba(60,70,90,0.7)', 0.8);
  }
  // Lug nuts and the crest on the centre cap
  ctx.fillStyle = '#1a1a1e';
  ctx.beginPath();
  ctx.arc(hub.x, hub.y, Math.max(1.6, hub.scale * 2.6), 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#d9ac2e';
  ctx.beginPath();
  ctx.arc(hub.x, hub.y, Math.max(0.8, hub.scale * 1.3), 0, Math.PI * 2);
  ctx.fill();
}

function renderPorscheAngle(
  yawRad: number,
  wheelFrame: 0 | 1,
): { canvas: HTMLCanvasElement; anchors: CarAnchors } {
  const canvas = document.createElement('canvas');
  canvas.width = CAR_CANVAS_WIDTH;
  canvas.height = CAR_CANVAS_HEIGHT;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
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

  /**
   * Draws text flat on the rear plane (z), `width` car units wide, centred on (cx, cy), with the
   * letters spread evenly across the width. Optional shadow is drawn 0.35 units lower.
   */
  const rearText = (
    text: string,
    cx: number,
    cy: number,
    width: number,
    height: number,
    z: number,
    colour: string,
    weight: string,
    shadow?: string,
  ): void => {
    const left = P(cx - width / 2, cy, z);
    const right = P(cx + width / 2, cy, z);
    const up = P(cx - width / 2, cy + 2, z);
    ctx.save();
    ctx.setTransform(
      (right.x - left.x) / width,
      (right.y - left.y) / width,
      (left.x - up.x) / 2,
      (left.y - up.y) / 2,
      left.x,
      left.y,
    );
    ctx.font = `${weight} ${height}px monospace`;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';
    const n = text.length;
    const pitch = width / n;
    for (const [dy, fill] of shadow ? ([[0.35, shadow], [0, colour]] as const) : ([[0, colour]] as const)) {
      ctx.fillStyle = fill;
      for (let i = 0; i < n; i++) ctx.fillText(text[i], (i + 0.5) * pitch, dy);
    }
    ctx.restore();
  };

  /** Fills `fill` over `pts`, clipped to that polygon, for overlays that must not spill */
  const clipFill = (pts: Vec2[], fill: string | CanvasGradient, extra?: () => void): void => {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.closePath();
    ctx.clip();
    ctx.fillStyle = fill;
    ctx.fillRect(0, 0, CAR_CANVAS_WIDTH, CAR_CANVAS_HEIGHT);
    if (extra) extra();
    ctx.restore();
  };
  /** Sunset sky in the paint: warm rim at the top, pink sky, a hot horizon line, then deep shadow */
  const skyGrad = (yTop: number, yBottom: number, z: number, horizon: number): CanvasGradient => {
    const g = ctx.createLinearGradient(0, P(0, yTop, z).y, 0, P(0, yBottom, z).y);
    const h = Math.min(0.8, Math.max(0.1, horizon));
    g.addColorStop(0, 'rgba(255, 222, 160, 0.5)');
    g.addColorStop(Math.max(0.03, h - 0.14), 'rgba(190, 90, 190, 0.22)');
    g.addColorStop(Math.max(0.04, h - 0.04), 'rgba(255, 120, 140, 0.3)');
    g.addColorStop(h, 'rgba(255, 226, 170, 0.85)');
    g.addColorStop(Math.min(0.95, h + 0.05), 'rgba(255, 150, 90, 0.12)');
    g.addColorStop(Math.min(0.97, h + 0.18), 'rgba(0, 14, 8, 0.05)');
    g.addColorStop(1, 'rgba(0, 6, 8, 0.42)');
    return g;
  };

  // === 1. Contact shadow: soft outer pool plus a tighter, darker core under the body ===
  drawQuad(
    ctx,
    [P(-66, 0, REAR_Z - 14), P(66, 0, REAR_Z - 14), P(58, 0, FRONT_Z + 12), P(-58, 0, FRONT_Z + 12)],
    'rgba(6, 3, 14, 0.2)',
  );
  drawQuad(
    ctx,
    [P(-60, 0, REAR_Z - 9), P(60, 0, REAR_Z - 9), P(51, 0, FRONT_Z + 7), P(-51, 0, FRONT_Z + 7)],
    'rgba(6, 3, 14, 0.34)',
  );
  drawQuad(
    ctx,
    [P(-52, 0, REAR_Z - 3), P(52, 0, REAR_Z - 3), P(45, 0, FRONT_Z), P(-45, 0, FRONT_Z)],
    'rgba(4, 2, 10, 0.5)',
  );

  // === 2. Far-side wheels (mostly hidden behind the body) ===
  const steer = yawRad * 0.65;
  // Dark underbody between the wheels: floor pan, transaxle and the rear cross-member
  const underTop = P(0, 12, REAR_Z + 6);
  const underBottom = P(0, 2, REAR_Z + 6);
  const underGrad = ctx.createLinearGradient(0, underTop.y, 0, underBottom.y);
  underGrad.addColorStop(0, '#1b1424');
  underGrad.addColorStop(1, '#050309');
  drawQuad(ctx, [P(-42, 2, REAR_Z + 6), P(42, 2, REAR_Z + 6), P(43, 12, REAR_Z + 6), P(-43, 12, REAR_Z + 6)], underGrad);
  drawQuad(ctx, [P(-14, 3, REAR_Z + 5), P(14, 3, REAR_Z + 5), P(11, 10, REAR_Z + 5), P(-11, 10, REAR_Z + 5)], '#2a2236');
  line([P(-40, 5.5, REAR_Z + 4), P(40, 5.5, REAR_Z + 4)], '#33293f', 1.1);
  line([P(-40, 3.6, REAR_Z + 4), P(40, 3.6, REAR_Z + 4)], '#0a0710', 1.1);

  drawPorscheWheel(ctx, proj, -exposedSide as -1 | 1, FRONT_AXLE_Z, 15, 14, wheelFrame, steer, false);
  drawPorscheWheel(ctx, proj, -exposedSide as -1 | 1, REAR_AXLE_Z, 22, 15, wheelFrame, 0, false);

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
    const flank = [...top, ...bottom];
    drawQuad(ctx, flank, bodyGrad(36, 9, 0), OUTLINE, 1.3);
    // Sunset reflection: horizon line along the shoulder, deep shadow low down
    clipFill(flank, skyGrad(36, 9, 0, 0.2));

    // Black sill between the arches
    drawQuad(ctx, [P(X(24), 9, 24), P(X(-22), 9, -22), P(X(-22), 12.5, -22), P(X(24), 12.5, 24)], RUBBER);
    // Shoulder highlight along the wing line and the hip crest
    const crest: Vec2[] = [];
    for (let z = -62; z <= 64; z += 6) crest.push(P(X(z, 0.4), waistAt(z) - 0.8, z));
    line(crest, '#fff0c8', 1.4);
    // Door shut lines, handle and the amber marker on the front wing
    line([P(X(22), 33, 22), P(X(22), 12, 22)], OUTLINE, 1);
    line([P(X(-14), 33.5, -14), P(X(-14), 12, -14)], OUTLINE, 1);
    // Recessed door handle: dark pocket, then the chrome bar
    line([P(X(-6), 28.6, -6), P(X(6), 28.6, 6)], OUTLINE, 3.4);
    line([P(X(-4), 29, -4), P(X(4), 29, 4)], '#e2f0e8', 1.5);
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
    clipFill(glass, 'rgba(255, 150, 110, 0.0)', () => {
      const sg = ctx.createLinearGradient(0, P(0, 48, 0).y, 0, P(0, 35, 0).y);
      sg.addColorStop(0, 'rgba(255, 190, 150, 0.35)');
      sg.addColorStop(0.5, 'rgba(255, 110, 150, 0.28)');
      sg.addColorStop(1, 'rgba(0, 0, 0, 0.2)');
      ctx.fillStyle = sg;
      ctx.fillRect(0, 0, CAR_CANVAS_WIDTH, CAR_CANVAS_HEIGHT);
    });
    line([P(X(-12, 14), 46.5, -12), P(X(-16, 4), 35, -16)], RUBBER, 2.2);

    // Mirror on the door
    line([P(X(16, 2), 34.5, 16), P(X(14, -4), 36, 14)], RUBBER, 1.6);
    drawQuad(
      ctx,
      [P(X(14, -3), 34.5, 14), P(X(14, -11), 36, 13), P(X(14, -10.5), 40.5, 13), P(X(14, -3), 38.5, 14)],
      vGrad(P(0, 40.5, 13), P(0, 34.5, 14), [
        [0, GREEN_LIGHT],
        [1, GREEN_DARK],
      ]),
      OUTLINE,
      1.1,
    );
    drawQuad(
      ctx,
      [P(X(14, -4), 35.4, 13.6), P(X(14, -9.4), 36.6, 12.8), P(X(14, -9), 39.6, 12.8), P(X(14, -4), 37.9, 13.6)],
      vGrad(P(0, 39.6, 13), P(0, 35.4, 13), [
        [0, '#ffd9b0'],
        [0.5, '#e870a0'],
        [1, '#3a2a58'],
      ]),
    );

    drawPorscheWheel(ctx, proj, s, FRONT_AXLE_Z, 16, 14.5, wheelFrame, steer, true);
    drawPorscheWheel(ctx, proj, s, REAR_AXLE_Z, 22, 15, wheelFrame, 0, true);
    // Flared lips round the arches
    line(arch(FRONT_AXLE_Z), OUTLINE, 1.6);
    line(arch(REAR_AXLE_Z), OUTLINE, 1.6);
  } else {
    drawPorscheWheel(ctx, proj, exposedSide, REAR_AXLE_Z, 22, 15, wheelFrame, 0, false);
  }

  // === 4. Cabin: thick C-pillars, then the long sloping rear window ===
  // Pillars run from the hips up to the roof, leaning in (tumblehome)
  for (const ps of [-1, 1] as const) {
    const pillar = [P(ps * 45, 35, -54), P(ps * 24, 55, -14), P(ps * 17, 55, -14), P(ps * 30, 38.5, -42)];
    drawQuad(
      ctx,
      pillar,
      vGrad(P(0, 55, -14), P(0, 35, -52), [
        [0, GREEN_LIGHT],
        [0.5, GREEN_MID],
        [1, GREEN_DARK],
      ]),
      OUTLINE,
      1.2,
    );
    // Warm rim light on the outer edge, a darker inner face next to the glass
    line([pillar[0], pillar[1]], '#ffe2b0', 1.3);
    line([pillar[2], pillar[3]], GREEN_DEEP, 1.2);
  }
  // Roof edge with the horizon glinting off it
  drawQuad(ctx, [P(-24, 55, -14), P(24, 55, -14), P(23, 55.6, -8), P(-23, 55.6, -8)], '#d9ffe6', OUTLINE, 1.1);
  line([P(-22, 55.3, -11), P(22, 55.3, -11)], '#fff0c8', 1.3);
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
  // Point on the window plane for a given height
  const zw = (y: number): number => -42 + (y - 38.5) * 1.697;
  clipFill(windowPts, 'rgba(0,0,0,0)', () => {
    // Sunset sky reflected in the glass: warm near the roof, hot horizon band lower down
    const wg = ctx.createLinearGradient(0, P(0, 55, -14).y, 0, P(0, 38.5, -42).y);
    wg.addColorStop(0, 'rgba(255, 190, 150, 0.32)');
    wg.addColorStop(0.3, 'rgba(190, 90, 200, 0.2)');
    wg.addColorStop(0.55, 'rgba(255, 120, 130, 0.3)');
    wg.addColorStop(0.68, 'rgba(255, 214, 150, 0.4)');
    wg.addColorStop(0.8, 'rgba(0, 0, 0, 0)');
    wg.addColorStop(1, 'rgba(0, 0, 0, 0.35)');
    ctx.fillStyle = wg;
    ctx.fillRect(0, 0, CAR_CANVAS_WIDTH, CAR_CANVAS_HEIGHT);
    // Seat backs and headrests: the dark interior, with the driver's head and shoulders
    for (const sx of [-10, 10] as const) {
      drawQuad(
        ctx,
        [P(sx - 8, 38.5, zw(38.5)), P(sx + 8, 38.5, zw(38.5)), P(sx + 7, 45, zw(45)), P(sx - 7, 45, zw(45))],
        'rgba(6, 12, 22, 0.88)',
      );
      drawQuad(
        ctx,
        [P(sx - 3.8, 43.5, zw(43.5)), P(sx + 3.8, 43.5, zw(43.5)), P(sx + 3.2, 49, zw(49)), P(sx - 3.2, 49, zw(49))],
        'rgba(10, 20, 34, 0.95)',
        'rgba(90, 120, 150, 0.35)',
        0.7,
      );
    }
    const head = P(-10, 49.8, zw(49.8));
    ellipse(head, head.scale * 3.6, head.scale * 3.9, '#050b14');
    ctx.strokeStyle = 'rgba(255, 170, 150, 0.6)';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.ellipse(head.x, head.y, head.scale * 3.6, head.scale * 3.9, 0, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
    // Rear-window heater lines
    for (let y = 41; y < 52; y += 3.2) line([P(-30, y, zw(y)), P(30, y, zw(y))], 'rgba(0, 0, 0, 0.22)', 0.7);
  });
  // Glare streak across the glass
  drawQuad(ctx, [P(8, 54, -15), P(15, 54, -15), P(9, 39.2, -41), P(2, 39.2, -41)], 'rgba(220, 252, 255, 0.3)');
  // Thin rubber seal catching the light along the top of the glass
  line(windowPts.slice(2, 12), '#02060b', 1.2);

  // === 5. Engine lid sloping down to the whale tail, between the hips ===
  const lid = [P(-31, 34, -62), P(31, 34, -62), P(30, 38.5, -42), P(-30, 38.5, -42)];
  drawQuad(
    ctx,
    lid,
    vGrad(P(0, 38.5, -42), P(0, 34, -62), [
      [0, GREEN_LIGHT],
      [0.5, GREEN_MID],
      [1, GREEN_DARK],
    ]),
    OUTLINE,
    1.1,
  );
  clipFill(lid, skyGrad(38.5, 34, -52, 0.45));
  // Panel gaps: centre crease and the shut lines either side of the lid
  line([P(0, 34.4, -61), P(0, 38.2, -43)], 'rgba(4, 23, 12, 0.55)', 0.8);
  line([P(-22, 34.2, -61), P(-21, 38.3, -43)], 'rgba(4, 23, 12, 0.6)', 0.9);
  line([P(22, 34.2, -61), P(21, 38.3, -43)], 'rgba(4, 23, 12, 0.6)', 0.9);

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
  clipFill(fascia, skyGrad(36, 10, rz, 0.25), () => {
    // Round the hips: darker towards the outer edges, lit just inside them
    const hg = ctx.createLinearGradient(P(-53, 0, rz).x, 0, P(53, 0, rz).x, 0);
    hg.addColorStop(0, 'rgba(0, 18, 8, 0.3)');
    hg.addColorStop(0.1, 'rgba(0, 18, 8, 0.05)');
    hg.addColorStop(0.2, 'rgba(255, 230, 180, 0.1)');
    hg.addColorStop(0.3, 'rgba(0, 0, 0, 0)');
    hg.addColorStop(0.7, 'rgba(0, 0, 0, 0)');
    hg.addColorStop(0.8, 'rgba(255, 230, 180, 0.1)');
    hg.addColorStop(0.9, 'rgba(0, 18, 8, 0.05)');
    hg.addColorStop(1, 'rgba(0, 18, 8, 0.3)');
    ctx.fillStyle = hg;
    ctx.fillRect(0, 0, CAR_CANVAS_WIDTH, CAR_CANVAS_HEIGHT);
  });
  // Warm rim light on the tops of the hips
  line(arcXY(43, 27, rz - 0.2, 9.2, 7.7, Math.PI * 0.08, Math.PI * 0.58, 6), '#fff0c8', 1.5);
  line(arcXY(-43, 27, rz - 0.2, 9.2, 7.7, Math.PI * 0.42, Math.PI * 0.92, 6), '#fff0c8', 1.5);
  // Horizon glint on the shoulder of each hip
  line(arcXY(44, 25, rz - 0.3, 9.6, 9, -0.1, 0.5, 4), 'rgba(255, 190, 130, 0.75)', 1);
  line(arcXY(-44, 25, rz - 0.3, 9.6, 9, Math.PI - 0.5, Math.PI + 0.1, 4), 'rgba(255, 190, 130, 0.75)', 1);

  // Engine grille under the spoiler: deep shadow, then slats with a lit lower lip
  const grillePts = [P(-28, 31, rz + 3), P(28, 31, rz + 3), P(28, 34, rz + 3), P(-28, 34, rz + 3)];
  drawQuad(ctx, grillePts, vGrad(P(0, 34, rz), P(0, 31, rz), [[0, '#010403'], [1, '#07130c']]));
  for (let i = -6; i <= 6; i++) {
    line([P(i * 4.1, 31.4, rz + 2.6), P(i * 4.4, 33.6, rz + 2.6)], '#27704a', 1);
    line([P(i * 4.1 + 1.2, 31.3, rz + 2.5), P(i * 4.4 + 1.2, 33.4, rz + 2.5)], '#030a06', 0.9);
  }
  line([P(-28, 31.1, rz + 2.4), P(28, 31.1, rz + 2.4)], '#3a8a5e', 0.9);
  // Shut line round the grille panel
  line([P(-29, 30.8, rz + 2.8), P(29, 30.8, rz + 2.8), P(29, 34.2, rz + 2.8)], 'rgba(4, 23, 12, 0.7)', 0.8);
  line([P(-29, 30.8, rz + 2.8), P(-29, 34.2, rz + 2.8)], 'rgba(4, 23, 12, 0.7)', 0.8);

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
  drawQuad(ctx, lip, vGrad(P(0, 37.4, lipZ), P(0, 34, lipZ), [[0, '#1b2a22'], [1, '#050a07']]), OUTLINE, 1.2);
  line([P(-35, 37.1, lipZ - 0.2), P(35, 37.1, lipZ - 0.2)], '#5a7466', 1.1);
  line([P(-35, 34.4, lipZ - 0.2), P(35, 34.4, lipZ - 0.2)], '#000000', 1);
  line([P(-38.4, 35, lipZ), P(-39.2, 38, lipZ + 1)], '#4a6256', 0.9);
  line([P(38.4, 35, lipZ), P(39.2, 38, lipZ + 1)], '#4a6256', 0.9);
  // Body-coloured tray just visible above the rubber edge
  const tray = [P(-36, 37.4, lipZ), P(36, 37.4, lipZ), P(34, 38.2, lipZ + 10), P(-34, 38.2, lipZ + 10)];
  drawQuad(ctx, tray, vGrad(P(0, 38.2, lipZ), P(0, 37.4, lipZ), [[0, GREEN_LIGHT], [1, GREEN_MID]]), OUTLINE, 1);
  line([P(-33, 38.1, lipZ + 9), P(33, 38.1, lipZ + 9)], '#ffe8c0', 1);

  // Full-width tail-light strip: red lamps at the ends, red reflector with PORSCHE between
  const lz = rz - 0.8;
  const barTop = 28;
  const barBottom = 22;
  // Black surround with a chrome lower edge
  drawQuad(ctx, [P(-50.6, barBottom - 0.8, lz), P(50.6, barBottom - 0.8, lz), P(51, barTop + 0.8, lz), P(-51, barTop + 0.8, lz)], '#150205', OUTLINE, 1.2);
  line([P(-50, barBottom - 0.9, lz - 0.1), P(50, barBottom - 0.9, lz - 0.1)], '#9aa6a2', 0.8);
  const lensGrad = vGrad(P(0, barTop, lz), P(0, barBottom, lz), [
    [0, '#ff9aa4'],
    [0.3, '#ff2a44'],
    [0.7, '#d00f2a'],
    [1, '#7a0415'],
  ]);
  for (const ls of [-1, 1] as const) {
    const cluster = [P(ls * 49.5, barBottom + 0.6, lz - 0.2), P(ls * 26, barBottom + 0.6, lz - 0.2), P(ls * 26, barTop - 0.6, lz - 0.2), P(ls * 50, barTop - 0.6, lz - 0.2)];
    drawQuad(ctx, cluster, lensGrad);
    // Red lens cells with moulded dividers and a glossy top highlight
    for (const cx of [32.5, 38]) line([P(ls * cx, barBottom + 0.6, lz - 0.3), P(ls * cx, barTop - 0.6, lz - 0.3)], '#5a0612', 1);
    for (const [c0, c1] of [[29, 32.5], [32.5, 38], [38, 43]]) {
      line([P(ls * (c0 + 0.6), barTop - 1.5, lz - 0.35), P(ls * (c1 - 0.6), barTop - 1.5, lz - 0.35)], 'rgba(255, 215, 220, 0.6)', 0.9);
    }
    // Amber indicator and clear reversing lamp in each cluster
    drawQuad(
      ctx,
      [P(ls * 49.5, barBottom + 0.6, lz - 0.3), P(ls * 43, barBottom + 0.6, lz - 0.3), P(ls * 43, barTop - 0.6, lz - 0.3), P(ls * 50, barTop - 0.6, lz - 0.3)],
      vGrad(P(0, barTop, lz), P(0, barBottom, lz), [[0, '#ffd890'], [0.5, '#ffa326'], [1, '#d56a08']]),
    );
    line([P(ls * 46.3, barBottom + 0.8, lz - 0.4), P(ls * 46.5, barTop - 0.8, lz - 0.4)], '#b85a00', 0.8);
    drawQuad(
      ctx,
      [P(ls * 29, barBottom + 0.6, lz - 0.3), P(ls * 26, barBottom + 0.6, lz - 0.3), P(ls * 26, barTop - 0.6, lz - 0.3), P(ls * 29, barTop - 0.6, lz - 0.3)],
      vGrad(P(0, barTop, lz), P(0, barBottom, lz), [[0, '#ffffff'], [1, '#c4d4e2']]),
    );
    line([P(ls * 27.5, barBottom + 1, lz - 0.4), P(ls * 27.5, barTop - 1, lz - 0.4)], '#8da2b4', 0.7);
  }
  drawQuad(
    ctx,
    [P(-25, barBottom + 0.6, lz - 0.2), P(25, barBottom + 0.6, lz - 0.2), P(25, barTop - 0.6, lz - 0.2), P(-25, barTop - 0.6, lz - 0.2)],
    vGrad(P(0, barTop, lz), P(0, barBottom, lz), [[0, '#a8102a'], [1, '#6a0816']]),
  );
  // Finely ribbed reflector texture
  for (let y = barBottom + 1.4; y < barTop - 0.5; y += 1.1) {
    line([P(-24.5, y, lz - 0.3), P(24.5, y, lz - 0.3)], 'rgba(40, 0, 8, 0.4)', 0.6);
  }
  line([P(-24.8, barTop - 0.7, lz - 0.35), P(24.8, barTop - 0.7, lz - 0.35)], 'rgba(255, 150, 160, 0.4)', 0.8);
  // PORSCHE lettering, mapped onto the reflector
  rearText('PORSCHE', 0, (barTop + barBottom) / 2 - 0.1, 42, 3.8, lz - 0.5, '#f2f4f0', 'bold', 'rgba(30, 0, 6, 0.8)');

  // Impact bumper: body colour with a black rubbing strip and black bellows at each end
  const bumper = [P(-46, 11, rz - 1.5), P(46, 11, rz - 1.5), P(47, 21, rz - 1.5), P(-47, 21, rz - 1.5)];
  drawQuad(ctx, bumper, bodyGrad(22, 10, rz - 1.5), OUTLINE, 1.2);
  clipFill(bumper, skyGrad(21, 11, rz - 1.5, 0.12));
  line([P(-46, 20.6, rz - 1.7), P(46, 20.6, rz - 1.7)], 'rgba(255, 224, 170, 0.8)', 1);
  drawQuad(ctx, [P(-46.5, 15, rz - 1.8), P(46.5, 15, rz - 1.8), P(46.8, 18, rz - 1.8), P(-46.8, 18, rz - 1.8)], '#080d0a');
  line([P(-46, 17.7, rz - 1.9), P(46, 17.7, rz - 1.9)], '#3d4d44', 0.9);
  line([P(-46, 15.2, rz - 1.9), P(46, 15.2, rz - 1.9)], '#000000', 0.8);
  for (const bs of [-1, 1] as const) {
    drawQuad(ctx, [P(bs * 47, 11, rz - 1.6), P(bs * 41, 11, rz - 1.6), P(bs * 41, 21, rz - 1.6), P(bs * 47, 21, rz - 1.6)], RUBBER);
    for (let i = 0; i < 4; i++) {
      const bx = bs * (42.2 + i * 1.4);
      line([P(bx, 11.6, rz - 1.9), P(bx, 20.4, rz - 1.9)], '#2f4137', 0.8);
    }
    line([P(bs * 41, 20.8, rz - 1.9), P(bs * 47, 20.8, rz - 1.9)], '#4a5e52', 0.8);
  }
  // Number plate lights, then the plate with its blue strip and tiny characters
  for (const ls of [-1, 1] as const) {
    const lamp = [P(ls * 13, 19.6, rz - 2), P(ls * 16, 19.6, rz - 2), P(ls * 16, 20.8, rz - 2), P(ls * 13, 20.8, rz - 2)];
    drawQuad(ctx, lamp, '#fff2cc', OUTLINE, 0.7);
  }
  drawQuad(
    ctx,
    [P(-14, 19.6, rz - 2), P(14, 19.6, rz - 2), P(11, 11.5, rz - 2), P(-11, 11.5, rz - 2)],
    'rgba(255, 238, 190, 0.2)',
  );
  drawQuad(ctx, [P(-11.6, 11.2, rz - 1.9), P(11.6, 11.2, rz - 1.9), P(11.6, 17.8, rz - 1.9), P(-11.6, 17.8, rz - 1.9)], '#1a2420');
  drawQuad(
    ctx,
    [P(-11, 11.7, rz - 2), P(11, 11.7, rz - 2), P(11, 17.3, rz - 2), P(-11, 17.3, rz - 2)],
    vGrad(P(0, 17.3, rz), P(0, 11.7, rz), [[0, '#ffffff'], [1, '#d4dad6']]),
    OUTLINE,
    0.8,
  );
  drawQuad(ctx, [P(-11, 11.7, rz - 2.1), P(-8.2, 11.7, rz - 2.1), P(-8.2, 17.3, rz - 2.1), P(-11, 17.3, rz - 2.1)], '#1f4fb0');
  rearText('930 TRB', 1.4, 14.5, 15.4, 3.6, rz - 2.3, '#1b2433', 'bold');

  // Underbody shadow where the bumper overhangs, then the single exhaust low on the left
  drawQuad(ctx, [P(-46, 11, rz - 1), P(46, 11, rz - 1), P(44, 7, rz + 2), P(-44, 7, rz + 2)], 'rgba(2, 1, 6, 0.55)');
  const exhaust = P(-30, 8.5, rz - 2);
  // Soot smear above and behind the tip
  const sootG = ctx.createRadialGradient(exhaust.x, exhaust.y, 0, exhaust.x, exhaust.y, exhaust.scale * 9);
  sootG.addColorStop(0, 'rgba(0, 0, 0, 0.7)');
  sootG.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = sootG;
  ctx.beginPath();
  ctx.ellipse(exhaust.x, exhaust.y - exhaust.scale * 0.4, exhaust.scale * 9, exhaust.scale * 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ellipse(exhaust, exhaust.scale * 3.8, exhaust.scale * 3, '#3c4548');
  ellipse(exhaust, exhaust.scale * 3.6, exhaust.scale * 2.8, '#c9d3d6');
  // Heat-tinted rim (straw to blue), then the dark bore with a faint ember glow
  ellipse(exhaust, exhaust.scale * 2.9, exhaust.scale * 2.2, '#c99a58');
  ellipse(exhaust, exhaust.scale * 2.5, exhaust.scale * 1.9, '#6b78b8');
  ellipse(exhaust, exhaust.scale * 2.2, exhaust.scale * 1.65, '#05080a');
  ellipse({ x: exhaust.x, y: exhaust.y + exhaust.scale * 0.5, scale: 1 }, exhaust.scale * 1.2, exhaust.scale * 0.6, 'rgba(255, 110, 40, 0.5)');
  ellipse({ x: exhaust.x - exhaust.scale * 1.8, y: exhaust.y - exhaust.scale * 1.5, scale: 1 }, exhaust.scale * 0.7, exhaust.scale * 0.4, 'rgba(255, 255, 255, 0.85)');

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
