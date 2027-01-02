import { PLAYER_CAR_PAINTS, carFrameForYaw } from '../assets/carSprite';
import { PLAYER_CARS, type PlayerCarId } from '../assets/playerCars';
import { BOOST_MAX_SPEED, HUD_SAFE_LEFT, HUD_SAFE_RIGHT, MAX_SPEED, SCREEN_WIDTH } from '../engine/constants';
import type { GpuContext } from '../engine/pixiContext';
import type { GameState } from '../types';
import { carFront, menuView } from './menuArt';
import { bake, boxPoints, drawArrow, drawBigSun, drawGlass, drawGlint, drawSoftShadow } from './menuScene';
import { neonText, neonWidth } from './neonType';

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

const CARD = { w: 156, h: 84, gap: 46, y: 408 };
const SWATCH = { size: 27, across: 4, gapX: 42, gapY: 34, y: 213 };
const PANEL = { y: 168, h: 206 };
const BAR = { y: 509, w: 620 };

/** Where everything you can press is, for the screen's width now */
export function carSelectLayout(): { stage: Rect; cards: Rect[]; swatches: Rect[]; drive: Rect; back: Rect; left: number; right: number } {
  const mid = SCREEN_WIDTH / 2;
  // The side panels reach the screen's edges, their words clear of a phone's camera
  const left = Math.max(28, HUD_SAFE_LEFT + 12);
  const right = SCREEN_WIDTH - Math.max(24, HUD_SAFE_RIGHT + 12);
  const n = PLAYER_CARS.length;
  const across = n * CARD.w + (n - 1) * CARD.gap;
  const swatchLeft = right - (SWATCH.across - 1) * SWATCH.gapX - SWATCH.size - 6;
  return {
    stage: { x: mid - 180, y: 150, w: 360, h: 230 },
    cards: PLAYER_CARS.map((_, i) => ({ x: mid - across / 2 + i * (CARD.w + CARD.gap), y: CARD.y, w: CARD.w, h: CARD.h })),
    swatches: PLAYER_CAR_PAINTS.map((_, i) => ({
      x: swatchLeft + (i % SWATCH.across) * SWATCH.gapX,
      y: SWATCH.y + Math.floor(i / SWATCH.across) * SWATCH.gapY,
      w: SWATCH.size,
      h: SWATCH.size,
    })),
    drive: { x: mid + 14, y: BAR.y - 9, w: 136, h: 38 },
    back: { x: mid + 160, y: BAR.y - 9, w: 122, h: 38 },
    left,
    right,
  };
}

/** What sets each car apart */
const ABOUT: Record<PlayerCarId, { body: string; roof: string }> = {
  beat: { body: 'WINGED COUPE', roof: 'CARBON BLACK' },
  roadster: { body: 'CONVERTIBLE', roof: 'DOWN, ALWAYS' },
};

const rgb = (c: readonly number[], a = 1): string => `rgba(${c[0]}, ${c[1]}, ${c[2]}, ${a})`;

const DISC = { y: 334, rx: 222, ry: 41, deep: 13 };

/** The turntable, its edge lights chasing round */
function drawTurntable(ctx: GpuContext, cx: number, time: number): void {
  const { y, rx, ry, deep } = DISC;
  const pad = 24;
  const w = (rx + pad) * 2;
  const h = ry * 2 + deep + pad * 2;
  const disc = bake('disc', w, h, (g) => {
    const mx = w / 2;
    const my = pad + ry;
    g.shadowColor = 'rgba(70, 210, 255, 0.9)';
    g.shadowBlur = 26;
    g.fillStyle = '#141231';
    g.beginPath();
    g.ellipse(mx, my + deep, rx, ry, 0, 0, Math.PI);
    g.ellipse(mx, my, rx, ry, 0, Math.PI, Math.PI * 2);
    g.fill();
    g.shadowBlur = 0;
    const top = g.createLinearGradient(0, my - ry, 0, my + ry);
    top.addColorStop(0, '#2c2358');
    top.addColorStop(1, '#3d3370');
    g.fillStyle = top;
    g.beginPath();
    g.ellipse(mx, my, rx, ry, 0, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = 'rgba(190, 200, 255, 0.35)';
    g.lineWidth = 1;
    g.stroke();
    g.shadowColor = '#3ff0ff';
    g.shadowBlur = 18;
    g.strokeStyle = '#7df4ff';
    g.lineWidth = 2;
    g.beginPath();
    g.ellipse(mx, my, rx * 0.91, ry * 0.88, 0, 0, Math.PI * 2);
    g.stroke();
    g.stroke();
  });
  ctx.drawImage(disc, cx - w / 2, y - ry - pad, w, h);
  // Lamps along the front edge
  const lamps = 18;
  for (let i = 0; i < lamps; i++) {
    const turn = ((i + (time * 1.1) % 1) / lamps) * Math.PI;
    const wide = (Math.PI / lamps) * 0.62;
    const pink = (i + Math.floor(time * 1.1)) % 2 === 0;
    const at = (a: number, down: number): [number, number] => [cx - Math.cos(a) * rx, y + Math.sin(a) * ry + down];
    const [x0, y0] = at(turn, 4);
    const [x1, y1] = at(Math.min(Math.PI, turn + wide), 4);
    const [x2, y2] = at(Math.min(Math.PI, turn + wide), 9.5);
    const [x3, y3] = at(turn, 9.5);
    // (Dimmer round the sides)
    ctx.fillStyle = pink ? rgb([255, 110, 235], 0.25 + 0.75 * Math.sin(turn)) : rgb([100, 245, 255], 0.25 + 0.75 * Math.sin(turn));
    ctx.fillQuad(x0, y0, x1, y1, x2, y2, x3, y3);
  }
}

/** A labelled line in a panel */
function fact(ctx: GpuContext, x: number, y: number, label: string, value: string): void {
  const w = neonText(ctx, `${label}:`, x, y, 11, 'cyan');
  neonText(ctx, value, x + w + 7, y, 11, 'white');
}

/** A key's name in a little frame, then what it does */
function drawHint(ctx: GpuContext, x: number, y: number, key: string, does: string, ink: 'white' | 'gold' = 'white'): void {
  const w = neonWidth(key, 8) + 10;
  drawGlass(ctx, `key${key}`, x, y - 3, w, 16, boxPoints(w, 16), { line: ['#8fe9ff', '#8fe9ff'], fill: 'rgba(40, 60, 120, 0.7)', thick: 1, round: 3, glow: 2 });
  neonText(ctx, key, x + w / 2, y + 1, 8, 'white', 'plain', 'center');
  neonText(ctx, does, x + w + 7, y, 10, ink);
}

/** CAR SELECT: the chosen car on a turntable in front of the sunset, with its facts, its colours and every car to pick from */
export function renderCarSelect(ctx: GpuContext, state: GameState): void {
  const t = state.time;
  const cx = SCREEN_WIDTH / 2;
  const at = carSelectLayout();
  const { paint } = menuView;
  const index = Math.max(0, PLAYER_CARS.findIndex((c) => c.id === menuView.car));
  const car = PLAYER_CARS[index];

  // Dusk over the backdrop, so the panels and the car stand out
  ctx.fillStyle = 'rgba(18, 8, 48, 0.3)';
  ctx.fillRect(0, 0, SCREEN_WIDTH, 540);
  drawBigSun(ctx, cx, 232, 92, t);

  neonText(ctx, 'CAR SELECT', cx, 30, 58, 'chrome', 'title', 'center');
  const titleHalf = neonWidth('CAR SELECT', 58, 'title') / 2;
  drawGlint(ctx, cx - titleHalf + 4, 37, 60, Math.max(0, Math.sin(t * 1.25)) ** 3);
  drawGlint(ctx, cx + titleHalf + 8, 37, 60, Math.max(0, Math.sin(t * 1.25 + 2)) ** 3);
  drawGlass(ctx, 'plaque', cx - 148, 108, 296, 29, [0, 0, 296, 0, 280, 29, 16, 29], { line: ['#4fd8ee', '#4fd8ee'], thick: 1.5, round: 2, glow: 5 });
  neonText(ctx, 'CHOOSE YOUR CAR', cx, 115, 15, 'ice', 'label', 'center');

  // Corner tags
  const tagL = at.left + 138;
  drawGlass(ctx, 'tagL', -20, 20, tagL + 20, 32, [0, 0, tagL + 20, 0, tagL + 6, 32, 0, 32], { line: ['#4fd8ee', '#4fd8ee'], thick: 1.5, round: 2, glow: 5 });
  neonText(ctx, 'FREE PLAY', at.left, 28, 16, 'gold', 'label');
  const tagR = SCREEN_WIDTH - at.right + 92;
  drawGlass(ctx, 'tagR', SCREEN_WIDTH - tagR, 20, tagR + 20, 32, [0, 0, tagR + 20, 0, tagR + 20, 32, 14, 32], { line: ['#4fd8ee', '#4fd8ee'], thick: 1.5, round: 2, glow: 5 });
  neonText(ctx, `0${index + 1}/0${PLAYER_CARS.length}`, at.right, 28, 16, 'gold', 'label', 'right');

  // The car on its turntable, rolling in when it changes
  drawTurntable(ctx, cx, t);
  const front = carFront(car.id, paint);
  const since = t - menuView.carAt;
  const come = Math.min(1, Math.max(0, since / 0.32));
  const slide = (1 - come) ** 3 * 150 * menuView.carDir;
  if (front) {
    const w = 372;
    const h = (w * front.height) / front.width;
    const x = cx - w / 2 + slide;
    const y = 364 - h + Math.sin(t * 2) * 0.6;
    drawSoftShadow(ctx, cx + slide, 334, w * 0.5, 32, 0.9 * come);
    ctx.globalAlpha = come;
    ctx.drawImage(front, x, y, w, h);
    // A flash of light over new paint
    const flash = Math.max(0, 1 - (t - menuView.paintAt) / 0.3);
    if (flash > 0) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = flash * 0.6;
      ctx.drawImage(front, x, y, w, h);
      ctx.globalCompositeOperation = 'source-over';
    }
    ctx.globalAlpha = 1;
    const beam = come * (0.6 + 0.12 * Math.sin(t * 2.3));
    for (const [u, v] of car.id === 'beat' ? [[0.05, 0.53], [0.41, 0.66]] : [[0.04, 0.5], [0.42, 0.58]]) drawGlint(ctx, x + w * u, y + h * v, 50, beam);
  }

  // Facts, on the left
  const lw = at.left + 252;
  drawGlass(ctx, 'facts', -20, PANEL.y, lw + 20, PANEL.h, [0, 0, lw + 20, 0, lw - 20, PANEL.h, 0, PANEL.h], { line: ['#7fe9d0', '#ffcb4d'], round: 10, inner: 'rgba(110, 220, 255, 0.45)' });
  const facts: Array<[string, string]> = [
    ['MODEL', car.name],
    ['BODY', ABOUT[car.id].body],
    ['ROOF', ABOUT[car.id].roof],
    ['COLOUR', paint.name],
    ['TOP SPEED', '320 KM/H'],
    ['FULL BOOST', `${Math.round((BOOST_MAX_SPEED / MAX_SPEED) * 320)} KM/H`],
  ];
  facts.forEach(([label, value], i) => fact(ctx, at.left, PANEL.y + 25 + i * 28.5, label, value));

  // Colours, on the right, and how it'll look from behind
  const inner = at.swatches[0].x - 4;
  const rx = inner - 36;
  const rw = SCREEN_WIDTH - rx + 20;
  drawGlass(ctx, 'paints', rx, PANEL.y, rw, PANEL.h, [0, 0, rw, 0, rw, PANEL.h, 22, PANEL.h], { line: ['#9fb4ff', '#f264e6'], round: 10, inner: 'rgba(110, 220, 255, 0.45)' });
  neonText(ctx, 'COLOUR SELECT:', inner, PANEL.y + 23, 11, 'cyan');
  at.swatches.forEach((r, i) => {
    const p = PLAYER_CAR_PAINTS[i];
    const dot = bake(`dot${p.id}`, r.w + 4, r.h + 4, (g) => {
      const m = r.w / 2 + 2;
      const fill = g.createRadialGradient(m - 4, m - 5, 1, m, m, r.w * 0.45);
      fill.addColorStop(0, rgb(p.highlight));
      fill.addColorStop(0.4, rgb(p.mid));
      fill.addColorStop(1, rgb(p.shadow));
      g.fillStyle = fill;
      g.beginPath();
      g.arc(m, m, r.w * 0.38, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = 'rgba(200, 210, 255, 0.5)';
      g.lineWidth = 1;
      g.stroke();
    });
    ctx.drawImage(dot, r.x - 2, r.y - 2, r.w + 4, r.h + 4);
    if (p === paint) {
      const ring = bake('ring', r.w + 12, r.h + 12, (g) => {
        g.shadowColor = '#ffd23e';
        g.shadowBlur = 10;
        g.strokeStyle = '#ffe489';
        g.lineWidth = 2;
        g.beginPath();
        g.arc(r.w / 2 + 6, r.h / 2 + 6, r.w * 0.52, 0, Math.PI * 2);
        g.stroke();
      });
      ctx.drawImage(ring, r.x - 6, r.y - 6, r.w + 12, r.h + 12);
    }
  });
  const set = menuView.rear(car.id);
  if (set) {
    const frame = set.frames[carFrameForYaw(set, Math.sin(t * 0.8) * 0.85 * set.maxYawRad)][0];
    const w = 150;
    const h = (w * frame.height) / frame.width;
    const mid = (inner + at.right) / 2;
    drawSoftShadow(ctx, mid, PANEL.y + PANEL.h - 30, 66, 9, 0.9);
    ctx.drawImage(frame, mid - w / 2, PANEL.y + PANEL.h - 20 - h * 0.86, w, h);
  }

  // Every car
  at.cards.forEach((r, i) => {
    const c = PLAYER_CARS[i];
    const chosen = i === index;
    const tint = chosen ? '#ffd14a' : '#5fc4dd';
    drawGlass(ctx, chosen ? 'cardOn' : 'card', r.x, r.y, r.w, r.h, [14, 0, r.w, 0, r.w, r.h - 14, r.w - 14, r.h, 0, r.h, 0, 14], {
      line: [tint, tint], fill: chosen ? 'rgba(30, 74, 110, 0.85)' : 'rgba(22, 34, 76, 0.85)', round: 3, thick: chosen ? 2 : 1.5, glow: chosen ? 11 : 4,
    });
    const big = carFront(c.id, paint);
    if (big) {
      const w = 118;
      const h = (w * big.height) / big.width;
      const pic = bake(`${c.id}|${paint.id}`, w, h, (g) => {
        g.imageSmoothingQuality = 'high';
        g.drawImage(big, 0, 0, w, h);
      });
      drawSoftShadow(ctx, r.x + r.w / 2, r.y + 54, w * 0.5, 8, 0.7);
      ctx.globalAlpha = chosen ? 1 : 0.8;
      ctx.drawImage(pic, r.x + (r.w - w) / 2, r.y + 62 - h, w, h);
      ctx.globalAlpha = 1;
    }
    neonText(ctx, c.name, r.x + r.w / 2, r.y + r.h - 16, 10, chosen ? 'gold' : 'white', 'plain', 'center');
    if (chosen) {
      const nudge = Math.max(0, Math.sin(t * 6)) * 3;
      drawArrow(ctx, r.x - 20 - nudge, r.y + r.h / 2, 11, -1);
      drawArrow(ctx, r.x + r.w + 20 + nudge, r.y + r.h / 2, 11, 1);
    }
  });

  // What the keys do
  const bx = cx - BAR.w / 2;
  const touch = state.touchControls;
  const top = touch ? BAR.y - 15 : BAR.y;
  drawGlass(ctx, touch ? 'barT' : 'bar', bx, top, BAR.w, 60, [18, 0, BAR.w - 18, 0, BAR.w, 60, 0, 60], { line: ['#4fd8ee', '#4fd8ee'], thick: 1.5, round: 3, glow: 5 });
  if (touch) {
    neonText(ctx, 'TAP A CAR OR A COLOUR', bx + 34, BAR.y + 5, 10, 'white');
    for (const [r, word, ink, line] of [[at.drive, 'DRIVE', 'gold', '#ffd14a'], [at.back, 'BACK', 'ice', '#5fc4dd']] as const) {
      drawGlass(ctx, word, r.x, r.y + 3, r.w, r.h - 6, boxPoints(r.w, r.h - 6), { line: [line, line], fill: ink === 'gold' ? 'rgba(168, 100, 22, 0.62)' : 'rgba(30, 60, 110, 0.7)', thick: 1.5, round: 5, glow: 5 });
      neonText(ctx, word, r.x + r.w / 2, r.y + r.h / 2 - 7, 14, ink, 'label', 'center');
    }
    return;
  }
  const hy = BAR.y + 12;
  drawArrow(ctx, cx - 276, hy + 5, 8, -1);
  drawArrow(ctx, cx - 258, hy + 5, 8, 1);
  neonText(ctx, 'CAR', cx - 250, hy, 10, 'white');
  drawHint(ctx, cx - 192, hy, 'UP/DOWN', 'COLOUR');
  drawHint(ctx, at.drive.x + 12, hy, 'ENTER', 'DRIVE', 'gold');
  drawHint(ctx, at.back.x + 6, hy, 'ESC', 'BACK');
}
