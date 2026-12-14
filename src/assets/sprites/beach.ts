import { createCanvas, fillPoly, glowRect, hash2, pixelLine, shadeHex } from '../spriteKit';

/** Beach props: umbrella, lifeguard tower, huts, tiki bar, surfboards and volleyball net */

const OUTLINE = '#1b0d29';
const DEEP = '#2a1738';
// Wood and sand stay low in saturation so they still look believable after a hue turn
const WOOD = '#8a6e5c';
const WOOD_DARK = '#5e4638';
const WOOD_LIGHT = '#b0937c';
const SAND_SHADOW = 'rgba(27, 13, 41, 0.38)';

type Ctx = CanvasRenderingContext2D;

function rect(ctx: Ctx, x: number, y: number, w: number, h: number, c: string): void {
  ctx.fillStyle = c;
  ctx.fillRect(x, y, w, h);
}

/** Soft pixel ground shadow: flat ellipse made from rows */
function groundShadow(ctx: Ctx, cx: number, y: number, rx: number, ry: number): void {
  ctx.fillStyle = SAND_SHADOW;
  for (let dy = -ry; dy <= ry; dy++) {
    const w = Math.round(rx * Math.sqrt(1 - (dy * dy) / (ry * ry + 0.01)));
    ctx.fillRect(cx - w, y + dy, w * 2, 1);
  }
}

/** Wood planks with grain; horizontal seams every `pitch` pixels, lit top edge of each plank */
function planks(ctx: Ctx, x: number, y: number, w: number, h: number, base: string, pitch: number, seed: number): void {
  const dark = shadeHex(base, -0.28);
  const light = shadeHex(base, 0.14);
  rect(ctx, x, y, w, h, base);
  for (let py = 0; py < h; py += pitch) {
    const shift = Math.floor(hash2(py, 3, seed) * 8);
    rect(ctx, x, y + py, w, 1, dark);
    if (py + 1 < h) rect(ctx, x, y + py + 1, w, 1, light);
    // butt joints and grain flecks
    const jx = x + ((shift * 9 + py * 5) % Math.max(4, w - 2));
    if (py + 2 < h) rect(ctx, jx, y + py + 1, 1, Math.min(pitch - 1, h - py - 1), dark);
    for (let k = 0; k < 3; k++) {
      const gx = x + Math.floor(hash2(py, k, seed + 1) * w);
      const gy = y + py + 2 + Math.floor(hash2(k, py, seed + 2) * Math.max(1, pitch - 3));
      if (gy < y + h) rect(ctx, gx, gy, 2 + (k % 2), 1, dark);
    }
  }
}

/** Per-pixel painted shape with a one-pixel outline. `fn` returns a colour, or null outside the shape. */
function paintShape(ctx: Ctx, w: number, h: number, fn: (x: number, y: number) => string | null, outline = OUTLINE): void {
  const cols: Array<string | null> = new Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) cols[y * w + x] = fn(x, y);
  const has = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < w && y < h && cols[y * w + x] !== null;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const c = cols[y * w + x];
      if (c) {
        ctx.fillStyle = c;
        ctx.fillRect(x, y, 1, 1);
      } else if (has(x - 1, y) || has(x + 1, y) || has(x, y - 1) || has(x, y + 1)) {
        ctx.fillStyle = outline;
        ctx.fillRect(x, y, 1, 1);
      }
    }
  }
}

/** Beach umbrella over a striped towel with a cooler */
export function createBeachUmbrellaSprite(): HTMLCanvasElement {
  const width = 96;
  const height = 104;
  const [canvas, ctx] = createCanvas(width, height);

  groundShadow(ctx, 48, 98, 44, 4);

  // Towel: cyan and white bands, fringe, a fold and a crease of shade
  rect(ctx, 12, 92, 72, 9, '#2cf6ff');
  for (let x = 12; x < 84; x += 12) rect(ctx, x, 92, 6, 9, '#ffffff');
  rect(ctx, 12, 92, 72, 1, '#b8fcff');
  rect(ctx, 12, 100, 72, 1, '#12a8c0');
  for (let x = 12; x < 84; x += 2) rect(ctx, x, 101, 1, 2, x % 12 < 6 ? '#8fdde8' : '#dcd2f0');
  rect(ctx, 12, 91, 72, 1, OUTLINE);
  rect(ctx, 11, 92, 1, 9, OUTLINE);
  rect(ctx, 84, 92, 1, 9, OUTLINE);
  rect(ctx, 30, 94, 14, 1, 'rgba(18,168,192,0.7)');
  rect(ctx, 56, 97, 18, 1, 'rgba(18,168,192,0.7)');

  // Cooler box on the towel's right
  rect(ctx, 62, 78, 20, 14, OUTLINE);
  rect(ctx, 63, 79, 18, 12, '#ff5a8a');
  rect(ctx, 63, 79, 18, 3, '#fff5f8');
  rect(ctx, 63, 82, 18, 1, '#b02a5c');
  rect(ctx, 63, 79, 2, 12, '#ff9ab8');
  rect(ctx, 79, 83, 2, 8, '#b02a5c');
  rect(ctx, 69, 76, 6, 2, OUTLINE);
  rect(ctx, 70, 77, 4, 1, '#d9d2ee');
  rect(ctx, 70, 85, 6, 3, '#fff5f8');

  // Flip-flops on the towel
  rect(ctx, 18, 95, 4, 2, '#ffe96b');
  rect(ctx, 24, 95, 4, 2, '#ffe96b');
  rect(ctx, 19, 94, 2, 1, '#b02a5c');

  // Pole: lit left edge, dark right, slightly tilted collar at the top
  rect(ctx, 45, 36, 6, 58, OUTLINE);
  rect(ctx, 46, 36, 1, 57, '#d8c3ae');
  rect(ctx, 47, 36, 2, 57, '#a68670');
  rect(ctx, 49, 36, 1, 57, '#6b5040');
  for (let y = 40; y < 92; y += 8) rect(ctx, 46, y, 4, 1, '#6b5040');
  // Sand mound at the pole's foot
  rect(ctx, 40, 92, 16, 2, '#d8bd7a');

  // Canopy: 6 panels converging on the apex, curved shoulder, scalloped hem
  const wedge = 80 / 6;
  const hem = (x: number): number => {
    const l = (((x - 8) / wedge) % 1 + 1) % 1;
    const m = 2 * l - 1;
    return 41 - Math.round(3 * (1 - m * m));
  };
  paintShape(ctx, width, height, (x, y) => {
    if (y < 4 || y > 41) return null;
    const dy = Math.max(0, y - 6);
    const hw = 40 * Math.pow(Math.min(1, dy / 32), 0.8);
    if (Math.abs(x + 0.5 - 48) > Math.max(2, hw)) return null;
    if (y > hem(x)) return null;
    const u = (x + 0.5 - 48) / Math.max(2, hw);
    const pos = (u + 1) * 3;
    const panel = Math.max(0, Math.min(5, Math.floor(pos)));
    const f = pos - Math.floor(pos);
    let amt = u * -0.16 + 0.04;
    if (f < 0.1 && panel > 0) amt -= 0.16; // seam fold
    else if (f > 0.5 && f < 0.62) amt += 0.1; // sheen
    if (u > 0.35) amt -= 0.12;
    if (y < 12) amt += 0.1;
    if (y > hem(x) - 2 && y > 36) amt -= 0.12; // hem turned under
    const base = panel % 2 === 0 ? '#ff2a85' : '#fff5f8';
    return shadeHex(base, amt);
  });
  // Rib tips below the scalloped hem
  for (let i = 0; i <= 6; i++) {
    const x = Math.round(8 + i * wedge);
    rect(ctx, Math.min(width - 2, x), 41, 1, 2, OUTLINE);
    rect(ctx, Math.min(width - 2, x), 43, 1, 1, '#ffe96b');
  }
  // Finial
  rect(ctx, 46, 0, 4, 5, OUTLINE);
  rect(ctx, 47, 1, 2, 3, '#ffe96b');
  rect(ctx, 47, 1, 1, 1, '#fffbd0');
  // Shadow cast under the canopy on the pole
  rect(ctx, 46, 44, 4, 3, 'rgba(27,13,41,0.45)');

  return canvas;
}

/** Pastel Miami lifeguard tower on stilts */
export function createLifeguardTowerSprite(): HTMLCanvasElement {
  const width = 110;
  const height = 150;
  const [canvas, ctx] = createCanvas(width, height);

  groundShadow(ctx, 55, 146, 52, 3);

  // Back stilts (darker), cross bracing, then the front stilts
  rect(ctx, 38, 82, 4, 66, WOOD_DARK);
  rect(ctx, 68, 82, 4, 66, WOOD_DARK);
  pixelLine(ctx, 26, 144, 82, 88, WOOD_DARK, 3);
  pixelLine(ctx, 82, 144, 26, 88, WOOD_DARK, 3);
  pixelLine(ctx, 26, 144, 82, 88, WOOD, 1);
  pixelLine(ctx, 82, 144, 26, 88, WOOD, 1);
  for (const x of [20, 82]) {
    rect(ctx, x - 1, 82, 8, 67, OUTLINE);
    rect(ctx, x, 82, 6, 66, WOOD);
    rect(ctx, x, 82, 1, 66, WOOD_LIGHT);
    rect(ctx, x + 5, 82, 1, 66, WOOD_DARK);
    for (let y = 90; y < 146; y += 11) rect(ctx, x + 1, y, 4, 1, WOOD_DARK);
    rect(ctx, x - 2, 144, 10, 4, '#d8bd7a'); // sand piled at the foot
  }
  rect(ctx, 18, 120, 70, 3, WOOD_DARK); // girt
  rect(ctx, 18, 120, 70, 1, WOOD_LIGHT);

  // Stairs: stringer, treads and handrail up to the deck on the right
  const stairTop = 84;
  for (let i = 0; i < 9; i++) {
    const y = stairTop + 6 + i * 7;
    const x = 90 + Math.round(((y - stairTop) * 14) / 62);
    rect(ctx, x - 1, y, 14, 3, OUTLINE);
    rect(ctx, x, y, 12, 2, i % 2 ? '#d9c3a0' : '#e6d4b4');
  }
  pixelLine(ctx, 92, 70, 107, 138, OUTLINE, 3);
  pixelLine(ctx, 92, 70, 107, 138, WOOD_LIGHT, 1);
  for (const [x, y] of [[96, 88], [101, 110], [105, 130]]) rect(ctx, x, y - 14, 2, 16, WOOD_DARK);

  // Deck with planks and a front board
  rect(ctx, 2, 76, 106, 8, OUTLINE);
  planks(ctx, 3, 77, 104, 6, '#c8b090', 3, 5);
  rect(ctx, 3, 83, 104, 1, WOOD_DARK);

  // Cabin: pink siding, lit on the left, shaded on the right
  rect(ctx, 9, 29, 92, 49, OUTLINE);
  rect(ctx, 10, 30, 90, 47, '#ff8fb8');
  for (let y = 33; y < 77; y += 4) rect(ctx, 10, y, 90, 1, '#e6709c');
  for (let y = 34; y < 77; y += 4) rect(ctx, 10, y, 90, 1, '#ffa7c9');
  for (let y = 30; y < 77; y += 4) {
    const j = 14 + Math.floor(hash2(y, 1, 9) * 76);
    rect(ctx, j, y, 1, 3, '#e6709c');
  }
  rect(ctx, 10, 30, 2, 47, '#ffb9d3');
  rect(ctx, 86, 30, 14, 47, 'rgba(120,30,90,0.25)');
  rect(ctx, 96, 30, 4, 47, 'rgba(120,30,90,0.2)');
  // Corner boards
  rect(ctx, 10, 30, 3, 47, '#fff5ec');
  rect(ctx, 97, 30, 3, 47, '#e8d6dc');
  rect(ctx, 12, 30, 1, 47, '#d9a6bd');

  // Window with glass gradient, reflection streaks, frame and sill
  rect(ctx, 19, 39, 36, 28, OUTLINE);
  rect(ctx, 21, 41, 32, 24, '#5ad8e0');
  rect(ctx, 21, 41, 32, 8, '#9cf6f0');
  rect(ctx, 21, 57, 32, 8, '#2aa6c0');
  rect(ctx, 36, 41, 2, 24, '#fff5ec');
  rect(ctx, 21, 52, 32, 2, '#fff5ec');
  pixelLine(ctx, 25, 49, 30, 43, '#e8ffff', 1);
  pixelLine(ctx, 42, 49, 49, 42, '#e8ffff', 1);
  rect(ctx, 17, 66, 40, 3, '#fff5ec');
  rect(ctx, 17, 69, 40, 1, '#c98aa8');
  // Awning over the window
  for (let i = 0; i < 6; i++) rect(ctx, 17 + i * 7, 34, 7, 5, i % 2 ? '#fff5ec' : '#2cf6ff');
  rect(ctx, 17, 38, 42, 1, 'rgba(27,13,41,0.45)');
  for (let i = 0; i < 6; i++) rect(ctx, 17 + i * 7 + 2, 39, 3, 1, i % 2 ? '#fff5ec' : '#2cf6ff');

  // First-aid panel and rescue ring
  rect(ctx, 79, 37, 14, 14, OUTLINE);
  rect(ctx, 80, 38, 12, 12, '#fff5ec');
  rect(ctx, 85, 40, 2, 8, '#ff2a2a');
  rect(ctx, 82, 43, 8, 2, '#ff2a2a');
  // Life ring: red and white quarters
  const rcx = 69;
  const rcy = 58;
  for (let y = -8; y <= 8; y++) {
    for (let x = -8; x <= 8; x++) {
      const d = Math.sqrt(x * x + y * y);
      if (d > 8 || d < 3) continue;
      const a = Math.atan2(y, x);
      const q = Math.floor(((a + Math.PI) / (Math.PI / 2)) % 4);
      let c = q % 2 === 0 ? '#ff2a45' : '#fff5ec';
      if (d > 7) c = OUTLINE;
      else if (d < 4) c = shadeHex(c, -0.35);
      else if (x + y < -4) c = shadeHex(c, 0.12);
      rect(ctx, rcx + x, rcy + y, 1, 1, c);
    }
  }
  rect(ctx, rcx - 1, rcy - 11, 2, 3, '#d8c3ae');

  // Roof: cyan shingle rows, white fascia, overhang shadow
  fillPoly(ctx, [[2, 32], [108, 32], [94, 12], [16, 12]], OUTLINE);
  fillPoly(ctx, [[4, 31], [106, 31], [93, 13], [17, 13]], '#2cf6ff');
  for (let row = 0; row < 4; row++) {
    const y = 14 + row * 5;
    rect(ctx, 6 + (3 - row) * 3, y + 4, 98 - (3 - row) * 6, 1, '#16a6c2');
    for (let x = 18 - row * 3; x < 92 + row * 3; x += 7) rect(ctx, x + (row % 2) * 3, y, 1, 4, '#16a6c2');
    rect(ctx, 19 - row * 3, y, 70 + row * 6, 1, '#8ffaff');
  }
  rect(ctx, 54, 14, 46, 17, 'rgba(18,100,150,0.22)');
  rect(ctx, 4, 29, 102, 3, '#fff5ec');
  rect(ctx, 4, 31, 102, 1, '#c98aa8');
  rect(ctx, 14, 12, 82, 2, '#fff5ec');
  rect(ctx, 11, 32, 88, 2, 'rgba(27,13,41,0.45)');

  // Flag: wavy red with a white stripe
  rect(ctx, 53, 0, 3, 14, OUTLINE);
  rect(ctx, 54, 0, 1, 14, '#d9d2ee');
  for (let x = 0; x < 20; x++) {
    const wave = Math.round(Math.sin(x * 0.55) * 1.5);
    const hh = 11 - Math.floor(x / 4);
    rect(ctx, 56 + x, 1 + wave, 1, hh, x % 7 < 1 ? '#c01858' : '#ff2a85');
    rect(ctx, 56 + x, 4 + wave, 1, 2, '#fff5f8');
    rect(ctx, 56 + x, 1 + wave - 1, 1, 1, OUTLINE);
    rect(ctx, 56 + x, 1 + wave + hh, 1, 1, OUTLINE);
  }

  return canvas;
}

/** Stilted beach hut with striped walls, shutters and a porch step */
export function createBeachHutSprite(body: string, stripe: string): HTMLCanvasElement {
  const width = 90;
  const height = 100;
  const [canvas, ctx] = createCanvas(width, height);

  groundShadow(ctx, 45, 97, 44, 3);

  // Stilts, back one darker
  for (const x of [11, 73]) {
    rect(ctx, x - 1, 84, 8, 15, OUTLINE);
    rect(ctx, x, 84, 6, 14, WOOD);
    rect(ctx, x, 84, 1, 14, WOOD_LIGHT);
    rect(ctx, x + 5, 84, 1, 14, WOOD_DARK);
    rect(ctx, x - 2, 96, 10, 3, '#d8bd7a');
  }
  rect(ctx, 24, 88, 42, 8, WOOD_DARK);
  pixelLine(ctx, 17, 98, 73, 86, WOOD_DARK, 2);

  // Walls
  rect(ctx, 5, 35, 80, 52, OUTLINE);
  for (let x = 6; x < 84; x += 12) {
    rect(ctx, x, 36, 6, 50, body);
    rect(ctx, x + 6, 36, Math.min(6, 84 - (x + 6)), 50, stripe);
  }
  // Board seams and grain on the stripes
  for (let x = 6; x < 84; x += 6) {
    rect(ctx, x, 36, 1, 50, shadeHex(x % 12 === 6 ? stripe : body, -0.14));
    for (let k = 0; k < 4; k++) {
      const y = 38 + Math.floor(hash2(x, k, 4) * 46);
      rect(ctx, x + 2, y, 1, 3, shadeHex(x % 12 === 6 ? stripe : body, -0.1));
    }
  }
  rect(ctx, 66, 36, 18, 50, 'rgba(27,13,41,0.2)'); // shaded right side
  rect(ctx, 6, 36, 2, 50, 'rgba(255,255,255,0.28)');
  rect(ctx, 6, 82, 78, 4, WOOD_DARK); // base board
  rect(ctx, 6, 82, 78, 1, WOOD);

  // Windows with shutters (one each side)
  for (const wx of [13, 63]) {
    rect(ctx, wx - 1, 49, 16, 17, OUTLINE);
    rect(ctx, wx, 50, 14, 15, '#ffe96b');
    rect(ctx, wx, 50, 14, 5, '#fff7b0');
    rect(ctx, wx + 6, 50, 2, 15, '#fff5ec');
    rect(ctx, wx, 56, 14, 2, '#fff5ec');
    rect(ctx, wx, 62, 14, 3, '#f0b24a');
    glowRect(wx, 50, 14, 15, '#ffe96b');
    rect(ctx, wx - 5, 49, 4, 17, '#fff5ec');
    rect(ctx, wx + 15, 49, 4, 17, '#fff5ec');
    for (let y = 51; y < 65; y += 3) {
      rect(ctx, wx - 4, y, 2, 1, shadeHex(stripe, -0.3));
      rect(ctx, wx + 16, y, 2, 1, shadeHex(stripe, -0.3));
    }
    rect(ctx, wx - 2, 66, 18, 2, '#fff5ec'); // sill
    rect(ctx, wx - 2, 68, 18, 1, WOOD_DARK);
  }

  // Door with panels, lit glass and a knob
  rect(ctx, 32, 53, 26, 34, OUTLINE);
  rect(ctx, 34, 55, 22, 32, '#4a2c5e');
  rect(ctx, 34, 55, 22, 3, '#6a4482');
  rect(ctx, 36, 58, 18, 12, '#ffe96b');
  rect(ctx, 36, 58, 18, 4, '#fff7b0');
  rect(ctx, 44, 58, 2, 12, '#fff5ec');
  rect(ctx, 36, 63, 18, 2, '#fff5ec');
  glowRect(36, 58, 18, 12, '#ffe96b');
  rect(ctx, 36, 73, 8, 11, '#5a3a72');
  rect(ctx, 46, 73, 8, 11, '#5a3a72');
  rect(ctx, 52, 79, 2, 2, '#ffe96b');

  // Porch step
  rect(ctx, 28, 87, 34, 3, OUTLINE);
  planks(ctx, 29, 87, 32, 2, '#c8b090', 2, 11);
  rect(ctx, 24, 90, 42, 3, OUTLINE);
  rect(ctx, 25, 90, 40, 2, '#a98e72');
  rect(ctx, 25, 90, 40, 1, WOOD_LIGHT);

  // Roof: cream shingles with shadowed rows and a body-coloured trim
  fillPoly(ctx, [[0, 42], [45, 4], [90, 42]], OUTLINE);
  fillPoly(ctx, [[3, 40], [45, 7], [87, 40]], '#fff5ec');
  for (let y = 12; y < 40; y += 5) {
    const half = Math.round(((y - 7) * 42) / 33);
    rect(ctx, 45 - half + 1, y + 3, half * 2 - 2, 1, '#d6c4c4');
    for (let x = 45 - half + 3; x < 45 + half - 2; x += 6) rect(ctx, x + ((y / 5) % 2) * 3, y, 1, 3, '#e6d6d4');
  }
  // Right slope in shade
  for (let y = 8; y < 40; y++) {
    const half = Math.round(((y - 7) * 42) / 33);
    rect(ctx, 46, y, Math.max(0, half - 3), 1, 'rgba(120,70,120,0.22)');
  }
  for (let i = 0; i < 6; i++) { // bargeboard trim
    const t = i / 6;
    rect(ctx, Math.round(3 + t * 42), Math.round(40 - t * 33), 4, 2, body);
    rect(ctx, Math.round(87 - t * 42) - 3, Math.round(40 - t * 33), 4, 2, shadeHex(body, -0.2));
  }
  rect(ctx, 4, 39, 82, 2, body);
  rect(ctx, 4, 41, 82, 1, shadeHex(body, -0.35));
  rect(ctx, 6, 42, 78, 2, 'rgba(27,13,41,0.4)'); // eave shadow on walls
  // Porthole in the gable
  rect(ctx, 39, 21, 12, 12, OUTLINE);
  rect(ctx, 41, 23, 8, 8, '#5ad8e0');
  rect(ctx, 41, 23, 8, 3, '#b8fcff');
  rect(ctx, 44, 23, 2, 8, '#fff5ec');
  rect(ctx, 41, 26, 8, 1, '#fff5ec');

  return canvas;
}

/** Thatched tiki bar with neon sign, bottle shelf, torches and stools */
export function createTikiBarSprite(): HTMLCanvasElement {
  const width = 150;
  const height = 120;
  const [canvas, ctx] = createCanvas(width, height);

  groundShadow(ctx, 75, 117, 72, 3);

  // Back wall with shelves and bottles
  rect(ctx, 22, 50, 106, 30, DEEP);
  rect(ctx, 22, 50, 106, 6, '#12081f');
  const bottles = ['#5cff9d', '#ff9b4a', '#2cf6ff', '#ff2a85', '#ffe96b', '#b79bff'];
  for (let shelf = 0; shelf < 2; shelf++) {
    const sy = 62 + shelf * 12;
    rect(ctx, 24, sy + 6, 102, 2, WOOD);
    rect(ctx, 24, sy + 8, 102, 1, WOOD_DARK);
    for (let i = 0; i < 12; i++) {
      const x = 26 + i * 8 + (i > 5 ? 0 : 0);
      if (x > 40 && x < 108 && shelf === 0) continue; // sign hangs here
      const c = bottles[(i + shelf * 2) % bottles.length];
      const tall = 4 + Math.floor(hash2(i, shelf, 3) * 3);
      rect(ctx, x, sy + 5 - tall, 3, tall, c);
      rect(ctx, x + 1, sy + 3 - tall, 1, 2, c);
      rect(ctx, x, sy + 5 - tall, 1, tall, shadeHex(c, 0.35));
    }
  }

  // Posts
  for (const x of [14, 128]) {
    rect(ctx, x - 1, 44, 10, 74, OUTLINE);
    rect(ctx, x, 44, 8, 73, WOOD);
    rect(ctx, x, 44, 2, 73, WOOD_LIGHT);
    rect(ctx, x + 6, 44, 2, 73, WOOD_DARK);
    for (let y = 50; y < 112; y += 9) rect(ctx, x + 1, y, 6, 1, WOOD_DARK);
    rect(ctx, x - 1, 112, 10, 5, '#d8bd7a');
  }

  // Thatch roof, lit on the left slope, per-pixel with slanted straw strokes and tier lines
  const roofHalf = (y: number): number => Math.round(((y - 6) * 75) / 40);
  paintShape(ctx, width, height, (x, y) => {
    if (y < 5 || y > 53) return null;
    const half = roofHalf(Math.min(y, 46)) + (y > 46 ? 6 - Math.max(0, 53 - y) : 0);
    if (Math.abs(x + 0.5 - 75) > Math.max(2, Math.min(75, half))) return null;
    const left = x < 75;
    const slant = left ? x - y * 0.6 : x + y * 0.6;
    const h = hash2(Math.floor(slant / 2), Math.floor(y / 11), 8);
    let c = left ? '#cfb37a' : '#a98e56';
    if (h > 0.7) c = shadeHex(c, 0.16);
    else if (h < 0.28) c = shadeHex(c, -0.2);
    const tier = (y - 6) % 13;
    if (tier === 12) c = shadeHex(c, -0.42);
    else if (tier === 0 && y > 8) c = shadeHex(c, 0.18);
    return c;
  });
  // Fringe of straw tips along the eaves
  for (let x = 4; x < 146; x += 3) {
    const len = 2 + Math.floor(hash2(x, 5, 2) * 5);
    const c = x < 75 ? '#bf9f62' : '#9a7e48';
    const yEdge = 52 - Math.max(0, Math.min(6, Math.round(Math.abs(x - 75) / 12) - 0)) + 5;
    rect(ctx, x, Math.min(52, yEdge) - 1, 2, len, c);
    rect(ctx, x, Math.min(52, yEdge) - 1 + len, 2, 1, OUTLINE);
  }
  rect(ctx, 70, 2, 10, 5, OUTLINE); // ridge bundle
  rect(ctx, 71, 3, 8, 3, '#e0bb63');
  rect(ctx, 71, 3, 8, 1, '#f5dc90');
  rect(ctx, 12, 56, 126, 2, 'rgba(18,8,31,0.5)'); // shade under the eaves

  // Neon sign hung on two chains, framed in tubes
  rect(ctx, 56, 55, 1, 5, '#d9d2ee');
  rect(ctx, 94, 55, 1, 5, '#d9d2ee');
  rect(ctx, 42, 59, 66, 18, OUTLINE);
  rect(ctx, 43, 60, 64, 16, '#2a0e3c');
  neonTubeFrame(ctx, 44, 61, 62, 14, '#ff2a85');
  ctx.font = 'bold 11px ui-monospace, Menlo, Consolas, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ff2a85';
  ctx.fillText('TIKI BAR', 76, 69);
  ctx.fillStyle = '#ffffff';
  ctx.fillText('TIKI BAR', 75, 68);
  glowRect(44, 61, 62, 14, '#ff2a85');

  // Counter: front planks, lit top rail, shadow under the rail
  rect(ctx, 14, 78, 122, 36, OUTLINE);
  planks(ctx, 16, 84, 118, 28, '#7a5640', 5, 21);
  rect(ctx, 16, 84, 118, 2, 'rgba(27,13,41,0.45)');
  rect(ctx, 12, 74, 126, 8, OUTLINE);
  rect(ctx, 13, 75, 124, 6, '#a07858');
  rect(ctx, 13, 75, 124, 2, '#d0ac88');
  rect(ctx, 13, 80, 124, 1, WOOD_DARK);
  rect(ctx, 100, 84, 34, 28, 'rgba(27,13,41,0.2)');
  // Bamboo trim at the counter's foot
  rect(ctx, 16, 110, 118, 3, '#c9a050');
  for (let x = 16; x < 134; x += 14) rect(ctx, x, 110, 1, 3, '#7a5a28');

  // Drinks on the counter
  rect(ctx, 28, 68, 5, 7, '#ff9b4a');
  rect(ctx, 28, 68, 5, 2, '#ffe96b');
  rect(ctx, 33, 65, 1, 4, '#ff2a85');
  rect(ctx, 114, 67, 6, 8, '#5cff9d');
  rect(ctx, 114, 67, 6, 2, '#d2ffe4');
  rect(ctx, 121, 64, 1, 5, '#ffffff');

  // Torches beside the posts with live flames
  for (const x of [5, 143]) {
    rect(ctx, x, 70, 3, 48, OUTLINE);
    rect(ctx, x, 70, 2, 48, '#8a6a3a');
    rect(ctx, x - 1, 66, 5, 5, '#5a3a24');
    rect(ctx, x - 1, 63, 5, 3, '#ffb040');
    rect(ctx, x, 59, 3, 4, '#ff7a2a');
    rect(ctx, x + 1, 56, 1, 3, '#ff7a2a');
    rect(ctx, x, 61, 3, 3, '#fff08a');
    rect(ctx, x - 4, 60, 11, 2, 'rgba(255,170,60,0.18)');
    glowRect(x - 1, 58, 5, 8, '#ffb040');
  }

  // Stools in front of the counter
  for (const x of [34, 66, 98]) {
    rect(ctx, x - 1, 100, 16, 6, OUTLINE);
    rect(ctx, x, 101, 14, 4, '#2cf6ff');
    rect(ctx, x, 101, 14, 1, '#b8fcff');
    rect(ctx, x + 9, 101, 5, 4, '#12a8c0');
    rect(ctx, x + 5, 106, 4, 10, OUTLINE);
    rect(ctx, x + 6, 106, 2, 10, WOOD);
    rect(ctx, x + 6, 106, 1, 10, WOOD_LIGHT);
    rect(ctx, x + 3, 112, 8, 2, WOOD_DARK);
    rect(ctx, x + 1, 116, 12, 2, '#d8bd7a');
  }

  return canvas;
}

/** Neon tube rectangle (frame only) */
function neonTubeFrame(ctx: Ctx, x: number, y: number, w: number, h: number, c: string): void {
  const hot = shadeHex(c, 0.6);
  rect(ctx, x, y, w, 1, c);
  rect(ctx, x, y + h - 1, w, 1, c);
  rect(ctx, x, y, 1, h, c);
  rect(ctx, x + w - 1, y, 1, h, c);
  rect(ctx, x + 2, y, w - 4, 1, hot);
  rect(ctx, x + 2, y + h - 1, w - 4, 1, hot);
  rect(ctx, x, y + 2, 1, h - 4, hot);
  rect(ctx, x + w - 1, y + 2, 1, h - 4, hot);
}

/** Rack of colourful surfboards stuck in the sand */
export function createSurfboardsSprite(): HTMLCanvasElement {
  const width = 100;
  const height = 110;
  const [canvas, ctx] = createCanvas(width, height);

  groundShadow(ctx, 50, 106, 49, 3);

  type Board = { base: string; accent: string; stripe: 'band' | 'tip' | 'twin' | 'chev' | 'dots' };
  const boards: Board[] = [
    { base: '#ff2a85', accent: '#fff5f8', stripe: 'band' },
    { base: '#2cf6ff', accent: '#ff2a85', stripe: 'twin' },
    { base: '#ffe96b', accent: '#ff7a2a', stripe: 'tip' },
    { base: '#5cff9d', accent: '#ffffff', stripe: 'chev' },
    { base: '#ff9b4a', accent: '#2a1738', stripe: 'dots' },
  ];

  // Draw the tallest (back) boards first so the shorter ones overlap
  const order = [0, 4, 1, 3, 2];
  for (const i of order) {
    const b = boards[i];
    const cx = 12 + i * 17;
    const h = 80 + (i % 2) * 18;
    const top = 106 - h;
    const lean = (i - 2) * 0.05;
    for (let r = 0; r < h; r++) {
      const t = r / h;
      // Pointed nose at the top, widest near 40%, squared-off tail at the bottom
      let hw = 8 * Math.pow(Math.min(1, t / 0.38), 0.55);
      if (t > 0.8) hw *= 1 - Math.pow((t - 0.8) / 0.2, 2) * 0.3;
      hw = Math.max(1, Math.round(hw));
      const off = Math.round(lean * (r - h));
      const x0 = cx + off - hw;
      const y = top + r;
      const w = hw * 2;
      rect(ctx, x0 - 1, y, w + 2, 1, OUTLINE);
      if (r === 0) continue;
      for (let k = 0; k < w; k++) {
        const u = (k + 0.5) / w; // 0 left .. 1 right
        let c = b.base;
        let inStripe = false;
        const rr = r / h;
        switch (b.stripe) {
          case 'band': inStripe = rr > 0.3 && rr < 0.42; break;
          case 'twin': inStripe = (rr > 0.22 && rr < 0.27) || (rr > 0.32 && rr < 0.37); break;
          case 'tip': inStripe = rr < 0.22; break;
          case 'chev': inStripe = Math.abs(k - w / 2) + rr * 40 > 25 && Math.abs(k - w / 2) + rr * 40 < 29; break;
          case 'dots': inStripe = (r % 8 < 2) && (k % 4 < 2) && rr > 0.25 && rr < 0.7; break;
        }
        if (inStripe) c = b.accent;
        let amt = 0.2 - u * 0.4;
        if (u > 0.82) amt -= 0.12; // rail on the shaded side
        if (u < 0.12) amt += 0.1;
        rect(ctx, x0 + k, y, 1, 1, shadeHex(c, amt));
      }
      // Wax-free stringer down the middle
      if (r > 3) rect(ctx, cx + off - (hw > 2 ? 0 : 0), y, 1, 1, shadeHex(b.base, -0.3));
    }
    rect(ctx, cx + Math.round(lean * -h) - 1, top - 1, 2, 1, OUTLINE);
    // Fin poking out of the sand behind the tail
    const fx = cx + Math.round(lean * -10) + 2;
    fillPoly(ctx, [[fx, 100], [fx + 5, 100], [fx + 1, 90]], OUTLINE);
    fillPoly(ctx, [[fx + 1, 99], [fx + 4, 99], [fx + 1, 92]], shadeHex(b.base, -0.35));
    // Leash plug
    rect(ctx, cx + Math.round(lean * -6) - 1, 100, 2, 2, '#d9d2ee');
  }

  // Rack: a wooden rail across the boards, two posts into the sand
  for (const x of [3, 94]) {
    rect(ctx, x - 1, 76, 6, 32, OUTLINE);
    rect(ctx, x, 76, 4, 31, WOOD);
    rect(ctx, x, 76, 1, 31, WOOD_LIGHT);
    rect(ctx, x + 3, 76, 1, 31, WOOD_DARK);
  }
  rect(ctx, 1, 80, 98, 6, OUTLINE);
  rect(ctx, 2, 81, 96, 4, WOOD);
  rect(ctx, 2, 81, 96, 1, WOOD_LIGHT);
  rect(ctx, 2, 84, 96, 1, WOOD_DARK);
  for (let x = 6; x < 96; x += 17) rect(ctx, x, 82, 1, 2, WOOD_DARK);
  // Rope lashings
  for (let i = 0; i < 5; i++) rect(ctx, 12 + i * 17 - 2, 80, 4, 6, '#e6d6b4');
  // Sand mound
  for (let x = 0; x < 100; x++) {
    const hh = 2 + Math.round(2 * Math.sin(x * 0.35) + hash2(x, 1, 6) * 2);
    rect(ctx, x, 106 - hh + 2, 1, hh + 2, hash2(x, 2, 6) > 0.7 ? '#d8bd7a' : '#ecd092');
  }

  return canvas;
}

/** Volleyball net on striped posts, with guy ropes, footprints and a ball */
export function createVolleyballNetSprite(): HTMLCanvasElement {
  const width = 160;
  const height = 80;
  const [canvas, ctx] = createCanvas(width, height);

  groundShadow(ctx, 80, 76, 76, 3);

  // Sagging guy ropes down to pegs
  pixelLine(ctx, 10, 12, -2, 74, 'rgba(27,13,41,0.0)', 1);
  pixelLine(ctx, 10, 14, 1, 76, '#e6d6b4', 1);
  pixelLine(ctx, 150, 14, 159, 76, '#e6d6b4', 1);
  rect(ctx, 0, 75, 3, 3, OUTLINE);
  rect(ctx, 157, 75, 3, 3, OUTLINE);

  // Footprints in the sand (sunken, with a lit edge)
  for (let i = 0; i < 8; i++) {
    const x = 36 + i * 11 + (i % 2) * 2;
    const y = 72 + (i % 2) * 3;
    rect(ctx, x, y, 3, 2, 'rgba(120,90,50,0.35)');
    rect(ctx, x + 1, y + 2, 2, 1, 'rgba(120,90,50,0.35)');
    rect(ctx, x, y - 1, 3, 1, 'rgba(255,248,220,0.4)');
  }

  // Net: dark rope headband, white tape, mesh (translucent so the road shows through), lower cord
  const nx0 = 13;
  const nx1 = 147;
  const sag = (x: number): number => Math.round(Math.pow((x - 80) / 67, 2) * 0 + Math.sin(((x - nx0) / (nx1 - nx0)) * Math.PI) * 1);
  for (let x = nx0; x < nx1; x++) {
    const s = sag(x);
    const top = 14 + s;
    rect(ctx, x, top, 1, 4, '#fff5f8'); // top tape
    rect(ctx, x, top, 1, 1, '#ffffff');
    rect(ctx, x, top + 3, 1, 1, '#c8bdd8');
    if (x % 5 === 0) {
      ctx.fillStyle = 'rgba(27,13,41,0.8)';
      ctx.fillRect(x, top + 4, 1, 23 - s);
    }
    rect(ctx, x, 41, 1, 2, '#fff5f8'); // bottom tape
  }
  ctx.fillStyle = 'rgba(27,13,41,0.8)';
  for (let y = 21; y < 41; y += 5) ctx.fillRect(nx0, y, nx1 - nx0, 1);
  // Mesh shading on the right half and a little knot detail at the post
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  for (let y = 20; y < 41; y += 5) ctx.fillRect(nx0, y + 1, 70, 1);
  // Antenna rods above the tape
  for (const x of [nx0 + 8, nx1 - 9]) {
    rect(ctx, x, 6, 2, 12, OUTLINE);
    rect(ctx, x, 7, 1, 10, '#ff2a85');
    rect(ctx, x + 1, 7, 1, 2, '#fff5f8');
    rect(ctx, x + 1, 11, 1, 2, '#fff5f8');
    rect(ctx, x + 1, 15, 1, 2, '#fff5f8');
  }

  // Posts: white and magenta barber stripe, lit left edge, dark right edge, cap, padding
  for (const x of [7, 146]) {
    rect(ctx, x - 1, 8, 8, 72, OUTLINE);
    for (let y = 9; y < 79; y++) {
      const stripeOn = Math.floor((y + 1) / 6) % 2 === 0;
      const c = stripeOn ? '#fff5f8' : '#ff2a85';
      rect(ctx, x, y, 1, 1, shadeHex(c, 0.18));
      rect(ctx, x + 1, y, 3, 1, c);
      rect(ctx, x + 4, y, 1, 1, shadeHex(c, -0.2));
      rect(ctx, x + 5, y, 1, 1, shadeHex(c, -0.4));
    }
    rect(ctx, x - 1, 6, 8, 3, OUTLINE);
    rect(ctx, x, 6, 6, 2, '#ffe96b');
    rect(ctx, x, 6, 6, 1, '#fffbd0');
    // Foam padding at the head where the net hangs
    rect(ctx, x - 1, 36, 8, 1, 'rgba(27,13,41,0.5)');
    rect(ctx, x - 2, 70, 10, 3, '#d8bd7a'); // sand heaped at the foot
  }

  // Ball resting on the sand
  const bx = 116;
  const by = 71;
  for (let y = -5; y <= 5; y++) {
    for (let x = -5; x <= 5; x++) {
      const d2 = x * x + y * y;
      if (d2 > 30) continue;
      let c = '#fff5f8';
      if (d2 > 24) c = OUTLINE;
      else {
        if ((x + y) % 5 === 0 || (x - y) % 7 === 0) c = '#ffe96b';
        if (Math.abs(x - y * 0.4) < 1 && y > -3) c = '#2cf6ff';
        if (x + y > 3) c = shadeHex(c, -0.28);
        else if (x + y < -3) c = shadeHex(c, 0.1);
      }
      rect(ctx, bx + x, by + y, 1, 1, c);
    }
  }
  rect(ctx, bx - 4, by + 5, 9, 1, 'rgba(27,13,41,0.35)');

  return canvas;
}
