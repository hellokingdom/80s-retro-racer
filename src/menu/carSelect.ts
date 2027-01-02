import { PLAYER_CAR_PAINTS, carFrameForYaw } from '../assets/carSprite';
import { PLAYER_CARS, type PlayerCarId } from '../assets/playerCars';
import { BOOST_MAX_SPEED, MAX_SPEED, SCREEN_WIDTH } from '../engine/constants';
import type { GpuContext } from '../engine/pixiContext';
import type { GameState } from '../types';
import { carFront, menuView } from './menuArt';
import { PANEL, type Rect, barButtons, drawCardArrows, drawLeftPanel, drawMenuBar, drawMenuHeader, drawRightPanel, fact, menuMargins } from './menuParts';
import { bake } from './bake';
import { drawBigSun, drawGlass, drawGlint, drawSoftShadow } from './menuScene';
import { neonText } from './neonType';

const CARD = { w: 156, h: 84, gap: 46, y: 408 };
const SWATCH = { size: 27, across: 4, gapX: 42, gapY: 34, y: 213 };

/** Where everything you can press is, for the screen's width now */
export function carSelectLayout(): { stage: Rect; cards: Rect[]; swatches: Rect[]; drive: Rect; back: Rect; left: number; right: number } {
  const mid = SCREEN_WIDTH / 2;
  const { left, right } = menuMargins();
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
    drive: barButtons().go,
    back: barButtons().back,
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

  drawMenuHeader(ctx, t, 'CAR SELECT', 'CHOOSE YOUR CAR', `0${index + 1}/0${PLAYER_CARS.length}`);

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
  drawLeftPanel(ctx, 252);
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
  drawRightPanel(ctx, inner);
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
    if (chosen) drawCardArrows(ctx, r, t, 20);
  });

  drawMenuBar(ctx, state.touchControls, { arrows: 'CAR', upDown: 'COLOUR', tip: 'TAP A CAR OR A COLOUR', go: 'DRIVE' });
}
