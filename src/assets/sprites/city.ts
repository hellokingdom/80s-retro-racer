/**
 * Neon city and road furniture: neon towers, vertical neon signs, street lights, causeway
 * columns and the overhead fork gantry. Everything is drawn once at startup.
 */
import { createCanvas, fillPoly, glowRect, hash2, neonTube, pixelLine, shadeHex, windowLit } from '../spriteKit';

const MONO = 'ui-monospace, Menlo, Consolas, monospace';
const OUTLINE = '#0b0618';

/** Soft round light drawn straight into the sprite (for lights that get no night glow) */
function softLight(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, rgb: string, alpha: number): void {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, `rgba(${rgb}, ${alpha})`);
  g.addColorStop(1, `rgba(${rgb}, 0)`);
  ctx.fillStyle = g;
  ctx.fillRect(Math.floor(x - r), Math.floor(y - r), Math.ceil(r * 2), Math.ceil(r * 2));
}

// ---------------------------------------------------------------------------
// Neon towers
// ---------------------------------------------------------------------------

export interface NeonTowerStyle {
  body: string;
  unlit: string;
  lit: string[];
  cell: number;
  tall: boolean;
  pattern: number;
  /** Rooftop: 0 lattice mast, 1 dish and mast, 2 neon triangle, 3 water tank */
  crown: number;
  /** Facade: 0 plain, 1 vertical fins, 2 heavy spandrel bands */
  facade: number;
}

export const NEON_TOWER_STYLES: NeonTowerStyle[] = [
  { body: '#120c24', unlit: '#1e1838', lit: ['#6be6ff', '#6be6ff', '#ffd56b'], cell: 12, tall: false, pattern: 0, crown: 0, facade: 0 },
  { body: '#1a0c2a', unlit: '#2a1840', lit: ['#ff6bd0', '#ffd56b'], cell: 14, tall: true, pattern: 2, crown: 1, facade: 1 },
  { body: '#0c1a28', unlit: '#14283a', lit: ['#6bffd0', '#6be6ff'], cell: 10, tall: false, pattern: 4, crown: 2, facade: 2 },
  { body: '#221018', unlit: '#34202c', lit: ['#ff9a5a', '#ffd56b'], cell: 12, tall: true, pattern: 1, crown: 3, facade: 0 },
  { body: '#140c30', unlit: '#221848', lit: ['#b89aff', '#6be6ff', '#ff6bd0'], cell: 14, tall: false, pattern: 3, crown: 0, facade: 1 },
  { body: '#0c2024', unlit: '#183438', lit: ['#fff08a'], cell: 10, tall: true, pattern: 5, crown: 1, facade: 2 },
  { body: '#1c1020', unlit: '#2c1c34', lit: ['#6be6ff', '#ff6bd0'], cell: 12, tall: false, pattern: 6, crown: 2, facade: 0 },
];

/** Neon outline and stripe colours for the towers, to mix with the styles above */
export const NEON_TOWER_COLOURS: Array<[string, string]> = [
  ['#ff2a85', '#2cf6ff'], ['#2cf6ff', '#ffe96b'], ['#b86bff', '#6bffd0'], ['#ff8f2a', '#ff2a85'],
  ['#6bffd0', '#b86bff'], ['#ffe96b', '#ff2a85'],
];

/**
 * Stepped night-city tower: lit window grid on a front face and a darker side face, neon on every
 * edge, a rooftop that varies by style, and a shopfront podium with an awning at street level.
 */
export function createNeonTowerSprite(neon: string, accent: string, st: NeonTowerStyle = NEON_TOWER_STYLES[0]): HTMLCanvasElement {
  const width = 150;
  const height = 400;
  const [canvas, ctx] = createCanvas(width, height);
  const rect = (x: number, y: number, w: number, h: number, c: string): void => {
    ctx.fillStyle = c;
    ctx.fillRect(x, y, w, h);
  };
  const tube = (x: number, y: number, w: number, h: number, c: string): void => neonTube(ctx, x, y, w, h, c);

  const sideCol = shadeHex(st.body, -0.4);
  const frontHi = shadeHex(st.body, 0.22);
  const ledge = shadeHex(st.body, 0.45);
  const cell = st.cell;
  const wh = st.tall ? cell - 4 : 6;

  interface Block { x: number; y: number; w: number; h: number; sw: number }
  const crown: Block = { x: 40, y: 36, w: 70, h: 30, sw: 10 };
  const mid: Block = { x: 20, y: 62, w: 110, h: 40, sw: 14 };
  const main: Block = { x: 8, y: 98, w: 134, h: 302, sw: 18 };
  const PODIUM = 340;

  const block = (b: Block): void => {
    rect(b.x - 1, b.y - 1, b.w + 2, b.h + 1, OUTLINE);
    rect(b.x, b.y, b.w - b.sw, b.h, st.body);
    rect(b.x + b.w - b.sw, b.y, b.sw, b.h, sideCol);
    rect(b.x + b.w - b.sw, b.y, 1, b.h, frontHi);
  };

  /** Window grid over a block's front and side faces, from y0 down to y1 */
  const windows = (b: Block, y0: number, y1: number, c: number, h: number, pat: number): void => {
    const fx0 = b.x + 4;
    const fx1 = b.x + b.w - b.sw - 2;
    const w = c - 5;
    for (let y = y0, row = 0; y + h <= y1; y += c, row++) {
      // Spandrel under the row: a dark band with a lit edge
      rect(b.x + 1, y + h, b.w - 2, 1, frontHi);
      for (let x = fx0, col = 0; x + w <= fx1; x += c, col++) {
        const lit = windowLit(pat, row, col);
        if (lit) {
          const col2 = st.lit[(row + col * 2) % st.lit.length];
          rect(x, y, w, h, col2);
          rect(x, y, w, 1, shadeHex(col2, 0.5));
          rect(x, y + h - 1, w, 1, shadeHex(col2, -0.3));
          if (h >= 8) rect(x + (w >> 1), y + 1, 1, h - 2, shadeHex(col2, -0.35));
          // Glow from the middle of the window only, so neighbours don't merge
          glowRect(x + 2, y + 2, Math.max(2, w - 4), Math.max(2, h - 4), col2);
        } else {
          rect(x, y, w, h, st.unlit);
          rect(x, y, w, 1, shadeHex(st.unlit, 0.3));
          if (hash2(col, row, pat) > 0.8) rect(x + 1, y + 1, 2, 1, shadeHex(st.unlit, 0.55));
        }
      }
      // Side face: narrow panes, darker
      const sw = Math.max(3, c >> 1);
      for (let x = b.x + b.w - b.sw + 3, col = 0; x + sw <= b.x + b.w - 2; x += sw + 2, col++) {
        const lit = windowLit(pat + 3, row, col + 7);
        rect(x, y, sw, h, lit ? shadeHex(st.lit[row % st.lit.length], -0.45) : shadeHex(st.unlit, -0.3));
      }
    }
  };

  // ---- Antenna and rooftop ----
  const mastX = 74;
  rect(mastX, 4, 2, 32, '#3a3158');
  for (let y = 8; y < 34; y += 6) pixelLine(ctx, mastX, y, mastX + 2, y + 6, '#6a5f94', 1);
  rect(mastX - 3, 10, 8, 1, '#3a3158');
  rect(mastX - 1, 18, 4, 1, '#3a3158');
  if (st.crown === 1) {
    // Dish on a bracket
    rect(50, 24, 2, 12, '#3a3158');
    fillPoly(ctx, [[44, 14], [58, 20], [56, 26], [46, 22]], '#8a80b8');
    fillPoly(ctx, [[46, 16], [56, 21], [55, 24], [47, 21]], '#d8d0f0');
    rect(56, 18, 8, 1, '#3a3158');
    rect(90, 28, 12, 8, OUTLINE);
    rect(91, 29, 10, 6, '#2a2342');
  } else if (st.crown === 2) {
    // Neon triangle frame on the roof
    for (let k = 0; k <= 12; k++) {
      const t = k / 12;
      tube(Math.round(75 - 26 * t) - 1, Math.round(10 + 26 * t), 2, 2, accent);
      tube(Math.round(75 + 26 * t) - 1, Math.round(10 + 26 * t), 2, 2, accent);
    }
    tube(49, 35, 52, 2, accent);
  } else if (st.crown === 3) {
    // Water tank on legs, and an AC box
    rect(48, 22, 20, 12, OUTLINE);
    rect(49, 23, 18, 10, '#5a4a3a');
    rect(49, 23, 3, 10, '#8a7458');
    for (let y = 26; y < 33; y += 3) rect(49, y, 18, 1, '#2a2018');
    fillPoly(ctx, [[47, 22], [58, 16], [69, 22]], '#3a2c22');
    rect(50, 34, 2, 2, OUTLINE);
    rect(64, 34, 2, 2, OUTLINE);
    rect(88, 28, 14, 8, OUTLINE);
    rect(89, 29, 12, 6, '#2a2342');
  } else {
    rect(88, 28, 14, 8, OUTLINE);
    rect(89, 29, 12, 6, '#2a2342');
    for (let x = 90; x < 100; x += 3) rect(x, 30, 1, 4, '#4a4070');
  }
  // Aviation light: lit in the sprite and at night
  rect(mastX - 1, 0, 4, 3, '#ff3b3b');
  tube(mastX, 0, 2, 2, '#ff6b6b');

  // ---- Tower blocks ----
  block(crown);
  block(mid);
  block(main);
  // Ledges where the blocks step in
  rect(mid.x - 1, mid.y + 0, mid.w + 2, 1, ledge);
  rect(crown.x - 1, crown.y, crown.w + 2, 1, ledge);
  // Rooftop plant on the setbacks
  rect(26, 54, 10, 8, OUTLINE);
  rect(27, 55, 8, 6, '#2a2342');
  rect(28, 56, 6, 1, '#4a4070');
  rect(112, 56, 12, 6, OUTLINE);
  rect(113, 57, 10, 4, '#2a2342');

  // Facade variety
  windows(crown, crown.y + 6, crown.y + crown.h - 1, 10, 5, st.pattern + 2);
  windows(mid, mid.y + 6, mid.y + mid.h - 1, 10, 5, st.pattern + 1);
  windows(main, main.y + 10, PODIUM - 2, cell, wh, st.pattern);
  const fx1 = main.x + main.w - main.sw;
  if (st.facade === 1) {
    // Vertical fins catching the neon
    for (let x = main.x + 4 + cell - 3; x < fx1 - 2; x += cell * 2) {
      rect(x, main.y + 4, 1, PODIUM - main.y - 6, shadeHex(st.body, 0.5));
    }
  } else if (st.facade === 2) {
    // Heavier spandrel bands every few floors
    for (let y = main.y + 10 + cell * 4 - 3; y < PODIUM - 8; y += cell * 5) {
      rect(main.x + 1, y, main.w - 2, 3, shadeHex(st.body, 0.3));
      rect(main.x + 1, y, main.w - 2, 1, shadeHex(neon, -0.5));
    }
  }

  // ---- Neon dressing ----
  tube(crown.x, crown.y, crown.w, 3, neon);
  tube(mid.x, mid.y, mid.w, 3, neon);
  tube(main.x, main.y, main.w, 3, neon);
  tube(main.x, main.y + 3, 3, PODIUM - main.y - 3, neon);
  tube(main.x + main.w - 3, main.y + 3, 3, PODIUM - main.y - 3, neon);
  tube(mid.x, mid.y + 3, 2, mid.h - 3, neon);
  tube(mid.x + mid.w - 2, mid.y + 3, 2, mid.h - 3, neon);
  // Corner where the faces meet: a thin accent line
  rect(fx1 - 1, main.y + 3, 2, PODIUM - main.y - 3, shadeHex(accent, -0.35));
  rect(fx1, main.y + 3, 1, PODIUM - main.y - 3, accent);
  tube(main.x, 200, main.w, 2, accent);
  tube(main.x, 300, main.w, 2, accent);
  // Vertical blade sign hanging off the left edge
  rect(0, 150, 8, 2, '#3a3158');
  rect(0, 224, 8, 2, '#3a3158');
  rect(1, 152, 6, 72, OUTLINE);
  tube(2, 154, 3, 68, accent);
  for (let y = 160; y < 218; y += 12) rect(5, y, 2, 6, shadeHex(accent, -0.15));

  // ---- Podium: signboard, awning and shopfront ----
  rect(main.x - 1, PODIUM - 1, main.w + 2, 4, OUTLINE);
  rect(main.x, PODIUM, main.w, 2, ledge);
  // Shop signboard: lit pseudo-lettering (no glow, so it stays readable)
  rect(main.x, PODIUM + 3, main.w, 14, OUTLINE);
  rect(main.x + 2, PODIUM + 5, main.w - 4, 10, shadeHex(st.body, 0.12));
  let sx = main.x + 10;
  for (let i = 0; sx < main.x + main.w - 22; i++) {
    const lw = 3 + Math.floor(hash2(i, st.pattern, 5) * 3);
    rect(sx, PODIUM + 7, lw, 6, accent);
    rect(sx, PODIUM + 7, lw, 1, '#ffffff');
    if (hash2(i, st.pattern, 6) > 0.4) rect(sx + 1, PODIUM + 9, Math.max(1, lw - 2), 2, st.body);
    sx += lw + 4;
    if (i % 4 === 3) sx += 6;
  }
  // Awning with scalloped edge
  const AW = PODIUM + 18;
  rect(main.x, AW, main.w, 7, '#150c26');
  for (let x = main.x, i = 0; x < main.x + main.w; x += 7, i++) {
    rect(x, AW, 7, 6, i % 2 ? '#150c26' : accent);
    rect(x + 1, AW + 6, 5, 1, i % 2 ? '#150c26' : accent);
    rect(x, AW, 7, 1, '#ffffff');
  }
  // Shop windows
  const SY = AW + 9;
  const SH = height - 6 - SY;
  rect(main.x, SY - 1, main.w, SH + 7, OUTLINE);
  const shop = ctx.createLinearGradient(0, SY, 0, SY + SH);
  shop.addColorStop(0, shadeHex(st.lit[0], -0.4));
  shop.addColorStop(1, st.lit[st.lit.length - 1]);
  for (const [x0, x1] of [[main.x + 3, 58], [88, main.x + main.w - 3]] as Array<[number, number]>) {
    ctx.fillStyle = shop;
    ctx.fillRect(x0, SY, x1 - x0, SH);
    // Shelves and merchandise silhouettes
    rect(x0, SY + SH - 12, x1 - x0, 1, 'rgba(10, 4, 20, 0.5)');
    for (let x = x0 + 3; x < x1 - 5; x += 7) {
      const hh = 4 + Math.floor(hash2(x, st.pattern, 8) * 8);
      rect(x, SY + SH - 12 - hh, 4, hh, 'rgba(10, 4, 20, 0.55)');
    }
    for (let x = x0 + 14; x < x1; x += 14) rect(x, SY, 1, SH, OUTLINE);
    glowRect(x0 + 4, SY + 3, x1 - x0 - 8, SH - 10, st.lit[0]);
  }
  // Door
  rect(60, SY, 26, SH + 2, OUTLINE);
  rect(62, SY + 1, 11, SH, '#fff3c8');
  rect(74, SY + 1, 10, SH, shadeHex('#fff3c8', -0.15));
  rect(73, SY, 1, SH + 2, OUTLINE);
  rect(71, SY + 12, 1, 6, '#6a5f94');
  rect(75, SY + 12, 1, 6, '#6a5f94');
  // Plinth and footings
  rect(main.x - 1, height - 6, main.w + 2, 6, OUTLINE);
  rect(main.x, height - 5, main.w, 4, shadeHex(st.body, 0.3));
  rect(main.x, height - 5, main.w, 1, ledge);
  // Pavement glow: the shopfronts spill light onto the pavement
  const spill = ctx.createLinearGradient(0, height - 14, 0, height);
  spill.addColorStop(0, 'rgba(255, 220, 160, 0)');
  spill.addColorStop(1, 'rgba(255, 220, 160, 0.22)');
  ctx.fillStyle = spill;
  ctx.fillRect(main.x, height - 14, main.w, 14);

  // ---- Light and haze: sunset pink creeping up from the street, cool top light ----
  const haze = ctx.createLinearGradient(0, 40, 0, height);
  haze.addColorStop(0, 'rgba(120, 220, 255, 0.07)');
  haze.addColorStop(0.5, 'rgba(0, 0, 0, 0)');
  haze.addColorStop(1, 'rgba(255, 60, 150, 0.16)');
  ctx.globalCompositeOperation = 'source-atop';
  ctx.fillStyle = haze;
  ctx.fillRect(0, 36, width, height - 36);
  ctx.globalCompositeOperation = 'source-over';

  return canvas;
}

// ---------------------------------------------------------------------------
// Vertical neon sign
// ---------------------------------------------------------------------------

/** Vertical neon sign on a post: framed cabinet, marquee bulbs and tube lettering, one letter per row */
export function createNeonSignSprite(label: string, bg: string, glow: string): HTMLCanvasElement {
  const width = 56;
  const rows = label.length;
  const height = 28 + rows * 30;
  const [canvas, ctx] = createCanvas(width, height);
  const rect = (x: number, y: number, w: number, h: number, c: string): void => {
    ctx.fillStyle = c;
    ctx.fillRect(x, y, w, h);
  };
  const boardH = height - 18;

  // Post with base plate and clamps
  rect(23, height - 18, 10, 18, '#150c24');
  rect(24, height - 18, 8, 18, '#3a3158');
  rect(24, height - 18, 2, 18, '#6a5f94');
  rect(30, height - 18, 2, 18, '#241c3a');
  rect(19, height - 4, 18, 4, '#150c24');
  rect(20, height - 4, 16, 1, '#5a5080');
  rect(20, height - 11, 16, 3, '#150c24');
  rect(21, height - 11, 14, 1, '#6a5f94');

  // Cabinet: side depth on the right, dark steel frame
  rect(2, 2, 54, boardH, '#0a0618');
  rect(52, 3, 3, boardH - 2, '#1a1230');
  rect(2, 2, 51, boardH, '#0a0618');
  rect(3, 3, 49, boardH - 2, '#2a2342');
  rect(3, 3, 49, 1, '#6a5f94');
  rect(3, 3, 1, boardH - 2, '#4a3f72');
  // Face: dark gradient in the sign colour
  const face = ctx.createLinearGradient(0, 8, 0, boardH);
  face.addColorStop(0, '#05030c');
  face.addColorStop(0.5, bg);
  face.addColorStop(1, '#05030c');
  rect(6, 6, 43, boardH - 6, glow);
  // Neon border tube: colour, then a white-hot inner line
  rect(8, 8, 39, boardH - 10, '#ffffff');
  ctx.fillStyle = face;
  ctx.fillRect(9, 9, 37, boardH - 12);
  rect(6, 6, 43, 1, shadeHex(glow, 0.4));
  // Inner glow bleeding from the tube into the face
  for (let k = 0; k < 3; k++) {
    ctx.globalAlpha = 0.22 - k * 0.07;
    ctx.fillStyle = glow;
    ctx.fillRect(9 + k, 9 + k, 37 - k * 2, 1);
    ctx.fillRect(9 + k, boardH - 4 - k, 37 - k * 2, 1);
    ctx.fillRect(9 + k, 9 + k, 1, boardH - 12 - k * 2);
    ctx.fillRect(45 - k, 9 + k, 1, boardH - 12 - k * 2);
  }
  ctx.globalAlpha = 1;
  // Marquee bulbs on the frame
  for (let y = 7; y < boardH - 2; y += 6) {
    const on = (y / 6) % 2 === 0;
    rect(3, y, 2, 2, on ? '#fff6c8' : '#6a5f94');
    rect(50, y, 2, 2, on ? '#6a5f94' : '#fff6c8');
  }
  // Cabinet cap with a lamp
  rect(14, 0, 28, 3, '#150c24');
  rect(15, 0, 26, 1, '#6a5f94');
  rect(24, 1, 8, 1, '#fff6c8');

  // Letters in tube lettering: soft colour, the tube, a white-hot core
  ctx.font = `bold 24px ${MONO}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  for (let i = 0; i < rows; i++) {
    const cy = 24 + i * 30;
    if (i > 0) rect(13, cy - 15, 29, 1, 'rgba(255, 255, 255, 0.12)');
    ctx.strokeStyle = glow;
    ctx.globalAlpha = 0.4;
    ctx.lineWidth = 6;
    ctx.strokeText(label[i], width / 2 - 1, cy);
    ctx.globalAlpha = 1;
    ctx.lineWidth = 3;
    ctx.strokeText(label[i], width / 2 - 1, cy);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(label[i], width / 2 - 1, cy);
  }
  return canvas;
}

// ---------------------------------------------------------------------------
// Street light
// ---------------------------------------------------------------------------

/** Street light: tapered steel pole on a base plate, a curved arm and a cobra-head lamp lighting the road */
export function createStreetLightSprite(): HTMLCanvasElement {
  const width = 60;
  const height = 150;
  const [canvas, ctx] = createCanvas(width, height);
  const rect = (x: number, y: number, w: number, h: number, c: string): void => {
    ctx.fillStyle = c;
    ctx.fillRect(x, y, w, h);
  };
  const lampX = 46;
  const lampY = 26;

  // Light cone falling from the lamp
  const cone = ctx.createLinearGradient(0, lampY, 0, lampY + 90);
  cone.addColorStop(0, 'rgba(255, 150, 210, 0.38)');
  cone.addColorStop(1, 'rgba(255, 150, 210, 0)');
  ctx.fillStyle = cone;
  ctx.beginPath();
  ctx.moveTo(lampX - 8, lampY + 2);
  ctx.lineTo(lampX + 8, lampY + 2);
  ctx.lineTo(lampX + 14, lampY + 90);
  ctx.lineTo(lampX - 24, lampY + 90);
  ctx.closePath();
  ctx.fill();
  softLight(ctx, lampX, lampY + 2, 20, '255, 42, 133', 0.55);

  // Pole: tapers from the base to the top, lit on the left
  for (let y = 22; y < 142; y++) {
    const w = 5 + Math.round(((y - 22) / 120) * 3);
    const x = 11 - (w >> 1);
    rect(x - 1, y, w + 2, 1, '#150c24');
    rect(x, y, w, 1, '#3a3158');
    rect(x, y, 2, 1, '#6a5f94');
    rect(x + w - 2, y, 2, 1, '#241c3a');
  }
  // Collars and a service hatch
  for (const y of [40, 90, 138]) {
    rect(6, y, 11, 2, '#150c24');
    rect(7, y, 9, 1, '#7a6aa8');
  }
  rect(8, 104, 6, 18, '#150c24');
  rect(9, 105, 4, 16, '#2a2342');
  rect(12, 112, 1, 3, '#7a6aa8');
  // Base plate with bolts
  rect(3, 142, 16, 8, '#150c24');
  rect(4, 143, 14, 6, '#4a4070');
  rect(4, 143, 14, 1, '#8a7ab8');
  for (const bx of [5, 15]) rect(bx, 145, 2, 2, '#150c24');

  // Curved arm from the pole top out over the road
  let px = 11;
  let py = 24;
  for (let k = 1; k <= 14; k++) {
    const t = k / 14;
    const x = Math.round(11 + 27 * t);
    const y = Math.round(24 - 12 * Math.sin(t * Math.PI * 0.62) + 4 * t * t);
    pixelLine(ctx, px, py, x, y, '#150c24', 4);
    px = x;
    py = y;
  }
  px = 11;
  py = 24;
  for (let k = 1; k <= 14; k++) {
    const t = k / 14;
    const x = Math.round(11 + 27 * t);
    const y = Math.round(24 - 12 * Math.sin(t * Math.PI * 0.62) + 4 * t * t);
    pixelLine(ctx, px, py + 1, x, y + 1, '#3a3158', 2);
    pixelLine(ctx, px, py + 1, x, y + 1, '#6a5f94', 1);
    px = x;
    py = y;
  }

  // Cobra-head lamp: shell, rim and a hot lens
  fillPoly(ctx, [[33, 19], [58, 20], [60, 25], [56, 28], [33, 28]], '#150c24');
  fillPoly(ctx, [[34, 20], [57, 21], [58, 25], [34, 26]], '#4a4070');
  rect(35, 20, 21, 1, '#9a8ac8');
  rect(34, 25, 24, 1, '#241c3a');
  rect(36, 26, 20, 4, '#150c24');
  rect(37, 27, 18, 3, '#ff2a85');
  rect(39, 27, 14, 2, '#ffd0e8');
  rect(42, 27, 8, 1, '#ffffff');
  softLight(ctx, lampX, lampY + 4, 11, '255, 255, 255', 0.5);
  return canvas;
}

// ---------------------------------------------------------------------------
// Causeway column
// ---------------------------------------------------------------------------

/** Neon pillar on the causeway: a shaded concrete column with glowing rings, a lit cap and a plinth */
export function createColumnSprite(): HTMLCanvasElement {
  const width = 28;
  const height = 72;
  const [canvas, ctx] = createCanvas(width, height);
  const rect = (x: number, y: number, w: number, h: number, c: string): void => {
    ctx.fillStyle = c;
    ctx.fillRect(x, y, w, h);
  };

  // Round shaft, lit from the upper left
  rect(5, 12, 18, 52, OUTLINE);
  for (let x = 6; x < 22; x++) {
    const t = (x - 6) / 15;
    const amt = -0.5 + 0.85 * Math.max(0, 1 - Math.abs(t - 0.3) * 1.7);
    rect(x, 12, 1, 52, shadeHex('#6a5aa0', amt));
  }
  // Flutes
  for (const x of [9, 12, 15, 18]) rect(x, 14, 1, 48, 'rgba(15, 8, 30, 0.3)');
  rect(7, 14, 1, 48, 'rgba(255, 255, 255, 0.18)');

  // Neon rings that follow the curve of the shaft: soft light, the tube, a white core
  const ring = (y: number, c: string, rgb: string): void => {
    softLight(ctx, 14, y + 2, 15, rgb, 0.35);
    rect(4, y, 20, 4, OUTLINE);
    rect(5, y + 1, 18, 2, c);
    rect(6, y + 1, 14, 1, '#ffffff');
    rect(5, y + 1, 18, 1, shadeHex(c, 0.3));
    rect(21, y + 1, 2, 2, shadeHex(c, -0.35));
  };
  ring(17, '#ff2a85', '255, 42, 133');
  ring(29, '#2cf6ff', '44, 246, 255');
  ring(41, '#ff2a85', '255, 42, 133');
  ring(53, '#2cf6ff', '44, 246, 255');

  // Capital with a lit yellow cap
  softLight(ctx, 14, 6, 14, '255, 233, 107', 0.4);
  rect(3, 8, 22, 5, OUTLINE);
  rect(4, 9, 20, 3, '#4a4070');
  rect(4, 9, 20, 1, '#8a7ab8');
  rect(4, 2, 20, 6, OUTLINE);
  rect(5, 3, 18, 4, '#ffe96b');
  rect(6, 4, 14, 2, '#ffffff');
  rect(5, 3, 18, 1, '#fff8c0');
  rect(21, 4, 2, 3, '#e0a830');

  // Plinth: stepped base with a thin cyan uplight strip
  rect(3, 62, 22, 10, OUTLINE);
  rect(4, 63, 20, 3, '#4a4070');
  rect(4, 63, 20, 1, '#8a7ab8');
  rect(2, 66, 24, 6, OUTLINE);
  rect(3, 67, 22, 5, '#352b4f');
  rect(3, 67, 22, 1, '#6a5f94');
  rect(6, 69, 16, 1, '#2cf6ff');
  rect(8, 69, 12, 1, '#c8ffff');
  softLight(ctx, 14, 70, 12, '44, 246, 255', 0.25);
  return canvas;
}

// ---------------------------------------------------------------------------
// Fork gantry
// ---------------------------------------------------------------------------

/**
 * Overhead highway gantry spanning both fork roads: truss legs on footings, a truss beam with
 * floodlights, and a reflective sign (arrow and label) over each road.
 */
export function createForkGantrySprite(
  leftLabel: string,
  leftColour: string,
  rightLabel: string,
  rightColour: string,
): HTMLCanvasElement {
  const width = 1760;
  const height = 460;
  const [canvas, ctx] = createCanvas(width, height);
  const rect = (x: number, y: number, w: number, h: number, c: string): void => {
    ctx.fillStyle = c;
    ctx.fillRect(x, y, w, h);
  };
  const STEEL_DARK = '#1a1230';
  const STEEL = '#4a3a78';
  const STEEL_LIGHT = '#7a6aa8';
  const PINK = '#ff2a85';

  // ---- Truss legs ----
  for (const lx of [24, width - 64]) {
    for (const cx of [lx, lx + 32]) {
      rect(cx, 20, 8, height - 46, STEEL_DARK);
      rect(cx + 1, 20, 6, height - 46, STEEL);
      rect(cx + 1, 20, 2, height - 46, STEEL_LIGHT);
    }
    // Zig-zag bracing, with a stiffening plate at each node
    for (let y = 50; y < 392; y += 42) {
      pixelLine(ctx, lx + 8, y, lx + 32, y + 21, STEEL_DARK, 4);
      pixelLine(ctx, lx + 32, y + 21, lx + 8, y + 42, STEEL_DARK, 4);
      pixelLine(ctx, lx + 9, y, lx + 31, y + 20, STEEL, 2);
      pixelLine(ctx, lx + 31, y + 22, lx + 9, y + 42, STEEL, 2);
      rect(lx + 8, y - 1, 24, 3, STEEL_DARK);
      rect(lx + 8, y - 1, 24, 1, STEEL);
    }
    // Hazard striping on the lower leg
    const hy = 392;
    rect(lx - 1, hy - 1, 42, 44, STEEL_DARK);
    for (let y = hy; y < hy + 42; y++) {
      for (let x = lx; x < lx + 40; x += 1) {
        const stripe = (((x - lx) + y) >> 3) & 1;
        if (stripe) continue;
        rect(x, y, 1, 1, '#f2c230');
      }
    }
    rect(lx, hy, 40, 1, '#ffe27a');
    // Junction box on the leg
    rect(lx + 10, 330, 20, 26, OUTLINE);
    rect(lx + 12, 332, 16, 22, '#3a3254');
    rect(lx + 12, 332, 16, 2, '#6a5f94');
    rect(lx + 18, 340, 4, 3, '#ff3b3b');
    // Footing with a neon band
    rect(lx - 8, height - 26, 56, 26, OUTLINE);
    rect(lx - 6, height - 24, 52, 24, '#3a344a');
    rect(lx - 6, height - 24, 52, 3, '#6a6478');
    rect(lx - 6, height - 12, 52, 5, PINK);
    rect(lx - 6, height - 11, 52, 2, '#ffffff');
    for (const bx of [lx - 3, lx + 39]) {
      rect(bx, height - 20, 4, 4, '#1a1428');
      rect(bx, height - 20, 4, 1, '#8a8498');
    }
    // Aviation light on top of the leg
    softLight(ctx, lx + 20, 10, 16, '255, 59, 59', 0.5);
    rect(lx + 16, 6, 8, 12, STEEL_DARK);
    rect(lx + 17, 4, 6, 4, '#ff3b3b');
    rect(lx + 19, 5, 2, 2, '#ffffff');
  }

  // ---- Truss beam with a railed walkway ----
  rect(24, 14, width - 48, 34, STEEL_DARK);
  rect(24, 14, width - 48, 8, STEEL);
  rect(24, 14, width - 48, 2, STEEL_LIGHT);
  rect(24, 40, width - 48, 8, STEEL);
  rect(24, 46, width - 48, 2, STEEL_DARK);
  for (let x = 40; x < width - 60; x += 28) {
    pixelLine(ctx, x, 22, x + 14, 40, STEEL, 3);
    pixelLine(ctx, x + 14, 40, x + 28, 22, STEEL, 3);
    pixelLine(ctx, x, 22, x + 14, 40, STEEL_LIGHT, 1);
  }
  rect(24, 8, width - 48, 2, STEEL_DARK);
  rect(24, 8, width - 48, 1, STEEL_LIGHT);
  for (let x = 64; x < width - 64; x += 24) rect(x, 8, 2, 7, STEEL_DARK);

  // ---- Signs ----
  const panelW = 520;
  const offsetPx = 411;
  const sign = (x: number, w: number, bg: string, label: string, arrowLeft: boolean): void => {
    // Backing frame, then the white border and the face
    rect(x - 8, 48, w + 16, 232, OUTLINE);
    rect(x - 7, 49, w + 14, 2, STEEL);
    rect(x - 3, 53, w + 6, 222, '#f5f3ff');
    for (const [cx, cy] of [[x - 3, 53], [x + w + 3 - 2, 53], [x - 3, 273], [x + w + 3 - 2, 273]]) rect(cx, cy, 2, 2, OUTLINE);
    const face = ctx.createLinearGradient(0, 59, 0, 269);
    face.addColorStop(0, shadeHex(bg, 0.14));
    face.addColorStop(0.55, bg);
    face.addColorStop(1, shadeHex(bg, -0.3));
    ctx.fillStyle = face;
    ctx.fillRect(x + 3, 59, w - 6, 210);
    // Inner border line
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.strokeRect(x + 12.5, 68.5, w - 25, 192);
    // Retro-reflective sheen: diagonal bands
    ctx.save();
    ctx.beginPath();
    ctx.rect(x + 3, 59, w - 6, 210);
    ctx.clip();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.07)';
    for (let k = -2; k < 8; k++) {
      ctx.beginPath();
      ctx.moveTo(x + k * 90, 269);
      ctx.lineTo(x + k * 90 + 40, 269);
      ctx.lineTo(x + k * 90 + 40 + 120, 59);
      ctx.lineTo(x + k * 90 + 120, 59);
      ctx.closePath();
      ctx.fill();
    }
    // Floodlight wash from the lamps above, strongest at the top
    for (const lx of [x + w * 0.2, x + w * 0.5, x + w * 0.8]) {
      const g = ctx.createRadialGradient(lx, 56, 0, lx, 56, 110);
      g.addColorStop(0, 'rgba(255, 245, 205, 0.34)');
      g.addColorStop(1, 'rgba(255, 245, 205, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(x + 3, 59, w - 6, 130);
    }
    ctx.restore();
    // Bottom edge in shadow
    rect(x - 3, 266, w + 6, 9, 'rgba(10, 6, 24, 0.35)');

    const cy = 120;
    const ax = x + w / 2;
    // Arrow with a dark drop edge
    const arrow = (dx: number, dy: number, c: string): void => {
      const pts: Array<[number, number]> = arrowLeft
        ? [[ax - 90, cy], [ax - 20, cy - 44], [ax - 20, cy - 16], [ax + 90, cy - 16], [ax + 90, cy + 16], [ax - 20, cy + 16], [ax - 20, cy + 44]]
        : [[ax + 90, cy], [ax + 20, cy - 44], [ax + 20, cy - 16], [ax - 90, cy - 16], [ax - 90, cy + 16], [ax + 20, cy + 16], [ax + 20, cy + 44]];
      fillPoly(ctx, pts.map(([px, py]) => [px + dx, py + dy] as [number, number]), c);
    };
    arrow(4, 4, 'rgba(8, 4, 20, 0.45)');
    arrow(0, 0, '#ffffff');
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // Label: fitted to the sign, with a dark drop shadow
    let size = 64;
    ctx.font = `bold ${size}px ${MONO}`;
    while (size > 30 && ctx.measureText(label).width > w - 60) {
      size -= 2;
      ctx.font = `bold ${size}px ${MONO}`;
    }
    ctx.fillStyle = 'rgba(8, 4, 20, 0.5)';
    ctx.fillText(label, ax + 3, 212 + 3);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(label, ax, 212);
    rect(x + 40, 244, w - 80, 3, '#ffffff');
    rect(x + 40, 250, w - 80, 1, 'rgba(255, 255, 255, 0.6)');

    // Rivets along the frame
    for (let rx = x + 2; rx < x + w - 2; rx += 40) {
      rect(rx, 55, 2, 2, '#9a94b0');
      rect(rx, 271, 2, 2, '#9a94b0');
    }
    // Floodlights on brackets in front of the top edge
    for (const lx of [x + w * 0.2, x + w * 0.5, x + w * 0.8]) {
      const lxr = Math.round(lx);
      rect(lxr - 1, 40, 3, 8, STEEL_DARK);
      rect(lxr - 14, 44, 28, 10, OUTLINE);
      rect(lxr - 12, 45, 24, 5, '#5a5080');
      rect(lxr - 12, 45, 24, 1, STEEL_LIGHT);
      rect(lxr - 11, 51, 22, 2, '#fff8d8');
    }
  };

  sign(width / 2 - offsetPx - panelW / 2, panelW, leftColour, leftLabel, true);
  sign(width / 2 + offsetPx - panelW / 2, panelW, rightColour, rightLabel, false);

  return canvas;
}
