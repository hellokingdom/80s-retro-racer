import { makeCanvas } from '../pixelUi';

/**
 * Pictures the menus draw once in code and keep. Nothing here needs the page, so the loading
 * screen can use it in its worker.
 */

/** Canvases here are drawn at twice game size */
export const SHARP = 2;

/** The logo on the title screen, and where the light catches it (shares of its size) and when. The loading screen has it in the same place */
export const LOGO = { w: 590, top: 62, tagline: 186, glints: [[0.046, 0.25, 0], [0.956, 0.33, 1.7], [0.02, 0.88, 3.1]] } as const;

const baked = new Map<string, HTMLCanvasElement>();

/** A picture `w` x `h` game units, drawn once by `draw` (in game units) and kept */
export function bake(key: string, w: number, h: number, draw: (g: CanvasRenderingContext2D) => void): HTMLCanvasElement {
  let c = baked.get(key);
  if (!c) {
    c = makeCanvas(Math.ceil(w * SHARP), Math.ceil(h * SHARP));
    const g = c.getContext('2d')!;
    g.scale(SHARP, SHARP);
    draw(g);
    baked.set(key, c);
  }
  return c;
}

/** A four-pointed glint of light */
export function glintPicture(): HTMLCanvasElement {
  return bake('glint', 64, 64, (g) => {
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

/** The picture drawGlass draws; its outline starts `pad` in from the corner */
export function glassPicture(name: string, w: number, h: number, points: readonly number[], style: GlassStyle): { panel: HTMLCanvasElement; pad: number } {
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
  return { panel, pad };
}
