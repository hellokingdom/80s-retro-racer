import type { TrafficCar } from '../types';
import type { CarSpriteSet } from './carSprite';

type TrafficKind = TrafficCar['kind'];

/** Padding (in source sprite pixels) around each vehicle frame for Gaussian shadow feathering */
export const TRAFFIC_SHADOW_PAD = 16;

/** Half-resolution backing scale for pre-baked soft contact shadows (4x less GPU memory) */
const TRAFFIC_SHADOW_SCALE = 0.5;

interface Pt {
  x: number;
  y: number;
}

/**
 * Checks 3..11px directly above (x, y) inside the sprite to distinguish real dark rubber tyres
 * from bright overhanging body corners (like a box truck's cream corner or chrome rear bumper).
 */
function isDarkTireRegion(data: Uint8ClampedArray, w: number, h: number, x: number, y: number): boolean {
  const ix = Math.round(x);
  const iy = Math.round(y);
  let dark = 0;
  let total = 0;
  for (let dy = 3; dy <= 11; dy++) {
    const py = iy - dy;
    if (py < 0 || py >= h) continue;
    for (let dx = -2; dx <= 2; dx++) {
      const px = ix + dx;
      if (px < 0 || px >= w) continue;
      const idx = (py * w + px) * 4;
      if (data[idx + 3] < 140) continue;
      total++;
      const r = data[idx];
      const g = data[idx + 1];
      const b = data[idx + 2];
      const luma = 0.299 * r + 0.587 * g + 0.114 * b;
      const sat = Math.max(r, g, b) - Math.min(r, g, b);
      if (luma < 102 && sat < 45) dark++;
    }
  }
  return total > 0 && dark / total >= 0.42;
}

/**
 * Extracts the exact ground-touching lower convex hull across all visible tyres of a vehicle frame,
 * trimming vertical fender/nose walls and non-tyre body overhangs at the ends.
 */
function extractGroundPolyline(
  data: Uint8ClampedArray,
  w: number,
  h: number,
  kind: TrafficKind,
): { hull: Pt[]; y1: number } {
  let x0 = w;
  let x1 = -1;
  let y0 = h;
  let y1 = -1;

  const yBot = new Int16Array(w).fill(-1);
  for (let x = 0; x < w; x++) {
    for (let y = h - 1; y >= 0; y--) {
      if (data[(y * w + x) * 4 + 3] > 140) {
        yBot[x] = y;
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y > y1) y1 = y;
        break;
      }
    }
    if (yBot[x] >= 0) {
      for (let y = 0; y <= yBot[x]; y++) {
        if (data[(y * w + x) * 4 + 3] > 140) {
          if (y < y0) y0 = y;
          break;
        }
      }
    }
  }

  if (x1 < x0 || y1 < 0) return { hull: [], y1: 0 };

  // Lower convex hull (maximising y downward in screen coordinates)
  const hull: Pt[] = [];
  for (let x = x0; x <= x1; x++) {
    const yb = yBot[x];
    if (yb < 0) continue;
    const p: Pt = { x, y: yb };
    while (hull.length >= 2) {
      const a = hull[hull.length - 2];
      const b = hull[hull.length - 1];
      if ((b.y - a.y) * (p.x - a.x) <= (p.y - a.y) * (b.x - a.x)) {
        hull.pop();
      } else {
        break;
      }
    }
    hull.push(p);
  }

  const vehH = Math.max(1, y1 - y0);
  const maxSlope = kind === 'superbike' ? 0.72 : 1.45;
  const maxRise = vehH * (kind === 'superbike' ? 0.28 : 0.32);

  // Trim steep walls and overhanging non-tyre bumper corners from the left end
  while (hull.length >= 2) {
    const dx = hull[1].x - hull[0].x;
    const dy = hull[1].y - hull[0].y;
    const slope = dy / Math.max(0.5, dx);
    const rise = y1 - hull[0].y;
    const nonTireOverhang = rise > 14 && !isDarkTireRegion(data, w, h, hull[0].x, hull[0].y);
    if (slope > maxSlope || rise > maxRise || nonTireOverhang) {
      hull.shift();
    } else {
      break;
    }
  }

  // Trim steep walls and overhanging non-tyre bumper corners from the right end
  while (hull.length >= 2) {
    const n = hull.length;
    const dx = hull[n - 1].x - hull[n - 2].x;
    const dy = hull[n - 2].y - hull[n - 1].y;
    const slope = dy / Math.max(0.5, dx);
    const rise = y1 - hull[n - 1].y;
    const nonTireOverhang = rise > 14 && !isDarkTireRegion(data, w, h, hull[n - 1].x, hull[n - 1].y);
    if (slope > maxSlope || rise > maxRise || nonTireOverhang) {
      hull.pop();
    } else {
      break;
    }
  }

  return { hull, y1 };
}

function tracePoly(g: CanvasRenderingContext2D, pts: Pt[], scale: number): void {
  if (pts.length < 3) return;
  g.beginPath();
  g.moveTo((pts[0].x + TRAFFIC_SHADOW_PAD) * scale, (pts[0].y + TRAFFIC_SHADOW_PAD) * scale);
  for (let i = 1; i < pts.length; i++) {
    g.lineTo((pts[i].x + TRAFFIC_SHADOW_PAD) * scale, (pts[i].y + TRAFFIC_SHADOW_PAD) * scale);
  }
  g.closePath();
}

/**
 * Renders a pre-baked, Gaussian-feathered ground contact shadow directly from a vehicle frame's
 * actual wheel & underside pixel geometry so every tyre sits flush on the tarmac across all
 * yaw angles and both LOW / elevated HIGH chase-camera perspectives.
 */
function buildFrameShadow(src: HTMLCanvasElement, kind: TrafficKind): HTMLCanvasElement {
  const w = src.width;
  const h = src.height;
  const S = TRAFFIC_SHADOW_SCALE;
  const out = document.createElement('canvas');
  out.width = Math.max(1, Math.round((w + TRAFFIC_SHADOW_PAD * 2) * S));
  out.height = Math.max(1, Math.round((h + TRAFFIC_SHADOW_PAD * 2) * S));
  const g = out.getContext('2d', { willReadFrequently: true });
  const srcCtx = src.getContext('2d', { willReadFrequently: true });
  if (!g || !srcCtx) return out;

  const { data } = srcCtx.getImageData(0, 0, w, h);
  const { hull, y1 } = extractGroundPolyline(data, w, h, kind);
  if (hull.length < 2) return out;

  const L = hull[0];
  const R = hull[hull.length - 1];
  const spanX = Math.max(1, R.x - L.x);

  let maxY = -Infinity;
  for (const p of hull) if (p.y > maxY) maxY = p.y;
  let lowLeft = R.x;
  let lowRight = L.x;
  for (const p of hull) {
    if (p.y >= maxY - 2) {
      if (p.x < lowLeft) lowLeft = p.x;
      if (p.x > lowRight) lowRight = p.x;
    }
  }
  const M: Pt = { x: (lowLeft + lowRight) * 0.5, y: maxY };

  if (kind === 'superbike') {
    const dist = Math.hypot(R.x - L.x, R.y - L.y);
    if (dist < 24) {
      const cx = ((L.x + R.x) * 0.5 + TRAFFIC_SHADOW_PAD) * S;
      const cy = (maxY + 1.5 + TRAFFIC_SHADOW_PAD) * S;
      const rx = Math.max(20, spanX * 0.68) * S;
      const ry = 6.2 * S;

      g.save();
      g.filter = `blur(${(4.6 * S).toFixed(2)}px)`;
      g.fillStyle = 'rgba(6, 3, 14, 0.56)';
      g.beginPath();
      g.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      g.fill();
      g.restore();

      g.save();
      g.filter = `blur(${(2.0 * S).toFixed(2)}px)`;
      g.fillStyle = 'rgba(4, 2, 10, 0.65)';
      g.beginPath();
      g.ellipse(cx, cy, rx * 0.62, ry * 0.56, 0, 0, Math.PI * 2);
      g.fill();
      g.restore();
      return out;
    }

    const minY = Math.min(L.y, R.y);
    const ySpan = Math.max(1, maxY - minY);
    const topPts: Pt[] = [];
    const botPts: Pt[] = [];
    for (const p of hull) {
      const tRear = Math.max(0, Math.min(1, (p.y - minY) / ySpan));
      const halfH = 4.6 + 3.8 * tRear;
      topPts.push({ x: p.x, y: p.y - halfH * 0.8 });
      botPts.push({ x: p.x, y: p.y + halfH * 0.95 });
    }
    const capsule = [...topPts, ...botPts.reverse()];

    g.save();
    g.filter = `blur(${(4.6 * S).toFixed(2)}px)`;
    g.fillStyle = 'rgba(6, 3, 14, 0.57)';
    tracePoly(g, capsule, S);
    g.fill();
    g.restore();

    g.save();
    g.filter = `blur(${(2.0 * S).toFixed(2)}px)`;
    g.fillStyle = 'rgba(4, 2, 10, 0.65)';
    for (const pt of [L, R]) {
      g.beginPath();
      g.ellipse(
        (pt.x + TRAFFIC_SHADOW_PAD) * S,
        (pt.y + 1.0 + TRAFFIC_SHADOW_PAD) * S,
        13 * S,
        4.2 * S,
        0,
        0,
        Math.PI * 2,
      );
      g.fill();
    }
    g.restore();
    return out;
  }

  // 4-wheel vehicles: reconstruct the ground-plane shadow polygon from the actual lower tyre hull
  const tM = (M.x - L.x) / spanX;
  const sag = Math.max(0, M.y - (L.y + (R.y - L.y) * tM));
  const expandX = 5.5;

  const botPts: Pt[] = hull.map((p, i) => ({
    x: p.x + (i === 0 ? -expandX : i === hull.length - 1 ? expandX : 0),
    y: p.y + 2.5,
  }));

  let poly: Pt[];
  if (sag > 5) {
    // Turned view: complete the 4th occluded parallelogram corner tucked behind the chassis
    const midLRX = (L.x + R.x) * 0.5;
    const midLRY = (L.y + R.y) * 0.5;
    const rawTX = L.x + R.x - M.x;
    const rawTY = L.y + R.y - M.y;
    const tx = midLRX + (rawTX - midLRX) * 0.86;
    const ty = midLRY + (rawTY - midLRY) * 0.84 - 4;
    poly = [
      ...botPts,
      { x: R.x + expandX * 0.45, y: R.y - 5 },
      { x: tx, y: ty },
      { x: L.x - expandX * 0.45, y: L.y - 5 },
    ];
  } else {
    // Straight rear view: clean flat under-chassis ambient shadow
    const depth = Math.max(12, spanX * 0.075);
    poly = [
      ...botPts,
      { x: R.x + expandX * 0.25, y: R.y - depth },
      { x: L.x - expandX * 0.25, y: L.y - depth },
    ];
  }

  // Pass 1: Soft feathered under-chassis ambient shadow
  const softAlpha = kind === 'truck' ? 0.6 : 0.54;
  g.save();
  g.filter = `blur(${(5.4 * S).toFixed(2)}px)`;
  g.fillStyle = `rgba(6, 3, 14, ${softAlpha.toFixed(2)})`;
  tracePoly(g, poly, S);
  g.fill();
  g.restore();

  // Pass 2: Tighter dark core hugging the lower tyre-to-tyre contour + wheel contact kisses
  const corePoly: Pt[] = [
    ...hull.map((p) => ({ x: p.x, y: p.y - 4.5 })),
    ...[...hull].reverse().map((p) => ({ x: p.x, y: p.y + 2.4 })),
  ];
  g.save();
  g.filter = `blur(${(2.2 * S).toFixed(2)}px)`;
  g.fillStyle = 'rgba(4, 2, 10, 0.57)';
  tracePoly(g, corePoly, S);
  g.fill();

  const wheelPts: Pt[] = [L, R];
  if (sag > 4 && M.x - L.x > 24 && R.x - M.x > 24) {
    wheelPts.push(M);
  }
  g.fillStyle = 'rgba(4, 2, 10, 0.65)';
  for (const pt of wheelPts) {
    const isNear = y1 - pt.y < 6;
    const rx = (isNear ? 18 : 13.5) * S;
    const ry = (isNear ? 4.2 : 3.4) * S;
    g.beginPath();
    g.ellipse(
      (pt.x + TRAFFIC_SHADOW_PAD) * S,
      (pt.y + 1.2 + TRAFFIC_SHADOW_PAD) * S,
      rx,
      ry,
      0,
      0,
      Math.PI * 2,
    );
    g.fill();
  }
  g.restore();

  return out;
}

/** Builds per-yaw-angle contact shadow canvases for a traffic vehicle sprite set */
export function buildTrafficShadows(set: CarSpriteSet, kind: TrafficKind): HTMLCanvasElement[] {
  return set.frames.map(([f0]) => buildFrameShadow(f0, kind));
}

/**
 * Computes pixel-exact contact shadows once from the first (brightest) paint variant and
 * shares the resulting shadow canvases across every paint variant in the set.
 */
export function attachTrafficShadows(sets: CarSpriteSet | CarSpriteSet[], kind: TrafficKind): void {
  const list = Array.isArray(sets) ? sets : [sets];
  if (list.length === 0) return;
  const shadows = buildTrafficShadows(list[0], kind);
  for (const set of list) {
    set.shadows = shadows;
  }
}
