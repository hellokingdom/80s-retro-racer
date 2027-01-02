import { SCREEN_HEIGHT, SCREEN_WIDTH } from '../engine/constants';
import type { GpuContext } from '../engine/pixiContext';
import { menuArt } from './menuArt';

/** Canvases here are drawn at twice game size */
const SHARP = 2;
/** The horizon's height in the road picture, and on a 16:9 screen */
const HORIZON = 0.585;

const baked = new Map<string, HTMLCanvasElement>();

/** A picture `w` x `h` game units, drawn once by `draw` (in game units) and kept */
export function bake(key: string, w: number, h: number, draw: (g: CanvasRenderingContext2D) => void): HTMLCanvasElement {
  let c = baked.get(key);
  if (!c) {
    c = document.createElement('canvas');
    c.width = Math.ceil(w * SHARP);
    c.height = Math.ceil(h * SHARP);
    const g = c.getContext('2d')!;
    g.scale(SHARP, SHARP);
    draw(g);
    baked.set(key, c);
  }
  return c;
}

const ease = (a: number, b: number, v: number): number => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Where the road picture goes: filling the screen, its horizon always at the same height */
function roadRect(): { x: number; y: number; w: number; h: number } {
  const w = SCREEN_WIDTH * 1.024; // (a little over, so the sway never shows an edge)
  const h = (w * 1080) / 1920;
  const y = Math.max(SCREEN_HEIGHT - h, Math.min(0, SCREEN_HEIGHT * HORIZON - h * HORIZON));
  return { x: (SCREEN_WIDTH - w) / 2, y, w, h };
}

const COLS = 20;
const ROWS = 9;
/** The palms are all above this height in the picture */
const SWAY_TO = 0.45;
const corners = [0, 0, 0, 0, 0, 0, 0, 0];
const uvs = [0, 0, 0, 0, 0, 0, 0, 0];

/** The equaliser's bars on the left of the picture: left edge, width and top of each (picture pixels). The right side mirrors them */
const BARS: ReadonlyArray<readonly [number, number, number]> = [
  [42.5, 17, 566], [124, 15.5, 577], [143, 16, 545], [161.5, 15, 571.5], [180, 14, 597], [197.5, 14, 604.5], [214, 15, 581.5],
  [231.5, 14, 619.5], [248, 13.5, 605.5], [264.5, 13, 599.5], [280.5, 13.5, 579.5], [296.5, 12.5, 593.5], [310.5, 13.5, 572.5],
  [327, 12, 600.5], [342, 11.5, 607.5], [356, 11.5, 615.5],
];
const BAR_FOOT = 636;

/** The menus' backdrop: the sunset road, its palms swaying and the city's equaliser dancing */
export function drawMenuRoad(ctx: GpuContext, time: number): void {
  const art = menuArt();
  ctx.globalAlpha = 1;
  if (!art) {
    const sky = ctx.createLinearGradient(0, 0, 0, SCREEN_HEIGHT);
    sky.addColorStop(0, '#150838');
    sky.addColorStop(0.58, '#c23478');
    sky.addColorStop(0.6, '#3a2250');
    sky.addColorStop(1, '#1c1230');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, SCREEN_WIDTH, SCREEN_HEIGHT);
    return;
  }
  const r = roadRect();
  const point = (i: number, u: number, v: number): void => {
    const loose = 1 - ease(0.14, SWAY_TO, v);
    corners[i * 2] = r.x + u * r.w + loose * (Math.sin(time * 0.85 + u * 5) + 0.4 * Math.sin(time * 2.1 + u * 23)) * 5.5;
    corners[i * 2 + 1] = r.y + v * r.h + loose * ease(0, 0.12, v) * Math.sin(time * 1.5 + u * 19 + v * 6) * 2.4;
    uvs[i * 2] = u;
    uvs[i * 2 + 1] = v;
  };
  for (let row = 0; row < ROWS; row++) {
    const v0 = (row / ROWS) * SWAY_TO;
    const v1 = ((row + 1) / ROWS) * SWAY_TO;
    for (let col = 0; col < COLS; col++) {
      const u0 = col / COLS;
      const u1 = (col + 1) / COLS;
      point(0, u0, v0);
      point(1, u1, v0);
      point(2, u1, v1);
      point(3, u0, v1);
      ctx.imageQuad(art.road, corners, uvs, 1, 1, 1);
    }
  }
  const from = SWAY_TO * 1080;
  ctx.drawImage(art.road, 0, from, 1920, 1080 - from, r.x, r.y + SWAY_TO * r.h, r.w, r.h * (1 - SWAY_TO));

  // Each bar is painted at its tallest: what's above its level now is covered over
  const k = r.w / 1920;
  ctx.fillStyle = 'rgba(40, 20, 80, 0.88)';
  BARS.forEach(([x, w, top], i) => {
    const level = 0.62 + 0.24 * Math.sin(time * 5.1 + i * 1.9) + 0.2 * Math.sin(time * 7.7 + i * 0.83);
    const step = 7;
    const cover = Math.floor(((1 - Math.min(1, Math.max(0.2, level))) * (BAR_FOOT - top)) / step) * step;
    if (cover <= 0) return;
    const y = r.y + (top - 2) * k;
    ctx.fillRect(r.x + (x - 1) * k, y, (w + 2) * k, (cover + 1.5) * k);
    ctx.fillRect(r.x + (1920 - x - w - 1) * k, y, (w + 2) * k, (cover + 1.5) * k);
  });
}

/** A big striped sun, `radius` across from its middle */
export function drawBigSun(ctx: GpuContext, x: number, y: number, radius: number, time: number): void {
  const pad = radius * 0.5;
  const size = (radius + pad) * 2;
  const mid = size / 2;
  const halo = bake(`halo${radius}`, size, size, (g) => {
    const glow = g.createRadialGradient(mid, mid, radius * 0.7, mid, mid, mid);
    glow.addColorStop(0, 'rgba(255, 90, 110, 0.75)');
    glow.addColorStop(1, 'rgba(255, 60, 130, 0)');
    g.fillStyle = glow;
    g.fillRect(0, 0, size, size);
  });
  const sun = bake(`sun${radius}`, size, size, (g) => {
    const fill = g.createLinearGradient(0, mid - radius, 0, mid + radius);
    fill.addColorStop(0, '#ffe57c');
    fill.addColorStop(0.45, '#ffc06a');
    fill.addColorStop(0.75, '#ff8d78');
    fill.addColorStop(1, '#ff5e8e');
    g.fillStyle = fill;
    g.beginPath();
    g.arc(mid, mid, radius, 0, Math.PI * 2);
    g.fill();
    // Gaps across the lower half, wider as they go down
    g.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 7; i++) {
      const f = i / 7;
      g.fillRect(0, mid + radius * (0.12 + f * 0.9), size, radius * (0.02 + f * 0.075));
    }
    const fade = g.createLinearGradient(0, mid + radius * 0.35, 0, mid + radius);
    fade.addColorStop(0, 'rgba(0, 0, 0, 0)');
    fade.addColorStop(1, 'rgba(0, 0, 0, 0.9)');
    g.fillStyle = fade;
    g.fillRect(0, mid, size, size);
  });
  ctx.globalAlpha = 0.75 + 0.15 * Math.sin(time * 1.3);
  ctx.drawImage(halo, x - mid, y - mid, size, size);
  ctx.globalAlpha = 1;
  ctx.drawImage(sun, x - mid, y - mid, size, size);
}

/** A four-pointed glint of light, `size` across; `amount` 0..1 */
export function drawGlint(ctx: GpuContext, x: number, y: number, size: number, amount: number): void {
  if (amount <= 0.01) return;
  const star = bake('glint', 64, 64, (g) => {
    const glow = g.createRadialGradient(32, 32, 0, 32, 32, 14);
    glow.addColorStop(0, 'rgba(255, 255, 255, 1)');
    glow.addColorStop(0.25, 'rgba(190, 235, 255, 0.7)');
    glow.addColorStop(1, 'rgba(120, 200, 255, 0)');
    g.fillStyle = glow;
    g.fillRect(0, 0, 64, 64);
    for (const [dx, dy] of [[32, 0], [-32, 0], [0, 32], [0, -32]]) {
      const ray = g.createLinearGradient(32, 32, 32 + dx, 32 + dy);
      ray.addColorStop(0, 'rgba(255, 255, 255, 1)');
      ray.addColorStop(1, 'rgba(150, 220, 255, 0)');
      g.fillStyle = ray;
      g.beginPath();
      g.moveTo(32 + dx, 32 + dy);
      g.lineTo(32 + dy * 0.05, 32 + dx * 0.05);
      g.lineTo(32 - dy * 0.05, 32 - dx * 0.05);
      g.fill();
    }
  });
  const s = size * (0.6 + 0.4 * amount);
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = amount;
  ctx.drawImage(star, x - s / 2, y - s / 2, s, s);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
}

/** A soft dark oval, for the ground under a car */
export function drawSoftShadow(ctx: GpuContext, x: number, y: number, rx: number, ry: number, alpha: number): void {
  const blob = bake('shadow', 64, 64, (g) => {
    const s = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    s.addColorStop(0, 'rgba(6, 2, 18, 1)');
    s.addColorStop(0.55, 'rgba(6, 2, 18, 0.8)');
    s.addColorStop(1, 'rgba(6, 2, 18, 0)');
    g.fillStyle = s;
    g.fillRect(0, 0, 64, 64);
  });
  ctx.globalAlpha = alpha;
  ctx.drawImage(blob, x - rx, y - ry, rx * 2, ry * 2);
  ctx.globalAlpha = 1;
}

export interface GlassStyle {
  /** The frame's colour along its length, from top left to bottom right */
  line: readonly [string, string];
  fill?: string;
  /** Frame thickness, corner rounding, and how far the glow spreads */
  thick?: number;
  round?: number;
  glow?: number;
  /** A second, finer line inside the frame */
  inner?: string;
}

const GLASS = 'rgba(17, 14, 52, 0.8)';

/**
 * A sheet of dark glass in a neon frame: any outline (`points`, x and y in turn, from the panel's
 * own top left). `name` is unique to this shape and style.
 */
export function drawGlass(ctx: GpuContext, name: string, x: number, y: number, w: number, h: number, points: readonly number[], style: GlassStyle): void {
  const { line, fill = GLASS, thick = 2, round = 7, glow = 9, inner } = style;
  const pad = glow + thick + 2;
  const panel = bake(`${name}|${w}|${h}`, w + pad * 2, h + pad * 2, (g) => {
    g.translate(pad, pad);
    const n = points.length / 2;
    const trace = (inset: number): Path2D => {
      const p = new Path2D();
      const at = (i: number): [number, number] => {
        const px = points[((i + n) % n) * 2];
        const py = points[((i + n) % n) * 2 + 1];
        // (Drawn in towards the middle)
        return [px + Math.sign(w / 2 - px) * inset, py + Math.sign(h / 2 - py) * inset];
      };
      const [ax, ay] = at(0);
      const [bx, by] = at(1);
      p.moveTo((ax + bx) / 2, (ay + by) / 2);
      for (let i = 1; i <= n; i++) {
        const [cx, cy] = at(i);
        const [dx, dy] = at(i + 1);
        p.arcTo(cx, cy, (cx + dx) / 2, (cy + dy) / 2, round);
      }
      p.closePath();
      return p;
    };
    const shape = trace(0);
    g.fillStyle = fill;
    g.fill(shape);
    const colour = g.createLinearGradient(0, 0, w, h);
    colour.addColorStop(0.15, line[0]);
    colour.addColorStop(0.85, line[1]);
    g.strokeStyle = colour;
    g.lineWidth = thick;
    g.shadowBlur = glow * SHARP;
    for (const c of line) {
      g.shadowColor = c;
      g.stroke(shape);
    }
    g.shadowBlur = 0;
    g.strokeStyle = 'rgba(255, 255, 255, 0.55)';
    g.lineWidth = thick * 0.35;
    g.stroke(shape);
    if (inner) {
      g.strokeStyle = inner;
      g.lineWidth = 0.75;
      g.stroke(trace(thick + 3));
    }
  });
  ctx.drawImage(panel, x - pad, y - pad, w + pad * 2, h + pad * 2);
}

/** A plain rectangle's outline, for drawGlass */
export const boxPoints = (w: number, h: number): number[] => [0, 0, w, 0, w, h, 0, h];

/** A solid arrowhead pointing left (-1) or right (1), its point at `x` */
export function drawArrow(ctx: GpuContext, x: number, y: number, size: number, dir: -1 | 1): void {
  const arrow = bake(`arrow${dir}${size}`, size + 4, size * 1.3 + 4, (g) => {
    const h = size * 1.3;
    const fill = g.createLinearGradient(0, 0, 0, h);
    fill.addColorStop(0, '#fff2a0');
    fill.addColorStop(1, '#ffa51f');
    g.fillStyle = fill;
    g.strokeStyle = '#4a1704';
    g.lineWidth = 2;
    g.lineJoin = 'round';
    g.translate(2, 2);
    g.beginPath();
    g.moveTo(dir > 0 ? size : 0, h / 2);
    g.lineTo(dir > 0 ? 0 : size, 0);
    g.lineTo(dir > 0 ? 0 : size, h);
    g.closePath();
    g.stroke();
    g.fill();
  });
  const w = size + 4;
  ctx.drawImage(arrow, dir > 0 ? x - size - 2 : x - 2, y - arrow.height / SHARP / 2, w, arrow.height / SHARP);
}
