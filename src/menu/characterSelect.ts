import { PLAYER_CARS } from '../assets/playerCars';
import { SCREEN_WIDTH } from '../engine/constants';
import type { GpuContext } from '../engine/pixiContext';
import type { GameState } from '../types';
import { bake } from './bake';
import { drawTurntable } from './carSelect';
import { CELL, DRIVERS, POSE, type Driver, type Pose, drawDriver, driverSheet, driverView, poseCorner } from './drivers';
import { carFront, menuView } from './menuArt';
import { PANEL, type Rect, barButtons, drawCardArrows, drawLeftPanel, drawMenuBar, drawMenuHeader, drawRightPanel, fact, menuMargins } from './menuParts';
import { drawBigSun, drawGlass, drawSoftShadow } from './menuScene';
import { neonFit, neonText } from './neonType';

const CARD = { w: 156, h: 84, gap: 46, y: 408 };
const PROFILE_W = 176;
/** How long each pose is held, in seconds */
const HOLD = 2.6;
const ROUND: readonly Pose[] = [POSE.ready, POSE.helmet, POSE.point];

/** Where everything you can press is, for the screen's width now */
export function characterSelectLayout(): { stage: Rect; cards: Rect[]; go: Rect; back: Rect } {
  const mid = SCREEN_WIDTH / 2;
  const across = DRIVERS.length * CARD.w + (DRIVERS.length - 1) * CARD.gap;
  return {
    stage: { x: mid - 180, y: 140, w: 360, h: 262 },
    cards: DRIVERS.map((_, i) => ({ x: mid - across / 2 + i * (CARD.w + CARD.gap), y: CARD.y, w: CARD.w, h: CARD.h })),
    ...barButtons(),
  };
}

/** Head and shoulders, for their card */
function portrait(driver: Driver, w: number, h: number): HTMLCanvasElement | null {
  const sheet = driverSheet(driver.id);
  if (!sheet) return null;
  return bake(`portrait${driver.id}`, w, h, (g) => {
    const from = poseCorner(POSE.ready);
    const wide = 300;
    g.imageSmoothingQuality = 'high';
    g.drawImage(sheet, from.x + (CELL.w - wide) / 2 + 8, from.y + 4, wide, (wide * h) / w, 0, 0, w, h);
    // (Fading out behind their name)
    g.globalCompositeOperation = 'destination-out';
    const fade = g.createLinearGradient(0, h * 0.68, 0, h);
    fade.addColorStop(0, 'rgba(0, 0, 0, 0)');
    fade.addColorStop(1, 'rgba(0, 0, 0, 1)');
    g.fillStyle = fade;
    g.fillRect(0, 0, w, h);
  });
}

/** CHARACTER SELECT: the chosen driver in front of their car on its turntable, with who they are, and everyone to pick from */
export function renderCharacterSelect(ctx: GpuContext, state: GameState): void {
  const t = state.time;
  const cx = SCREEN_WIDTH / 2;
  const at = characterSelectLayout();
  const { left, right } = menuMargins();
  const index = Math.max(0, DRIVERS.findIndex((d) => d.id === driverView.id));
  const driver = DRIVERS[index];

  // Dusk over the backdrop, so the panels and the driver stand out
  ctx.fillStyle = 'rgba(18, 8, 48, 0.3)';
  ctx.fillRect(0, 0, SCREEN_WIDTH, 540);
  drawBigSun(ctx, cx, 232, 92, t);
  drawMenuHeader(ctx, t, 'CHARACTER SELECT', 'CHOOSE YOUR DRIVER', `0${index + 1}/0${DRIVERS.length}`);

  // Their car, on its turntable
  drawTurntable(ctx, cx, t);
  const front = carFront(menuView.car, menuView.paint);
  if (front) {
    const w = 348;
    const h = (w * front.height) / front.width;
    drawSoftShadow(ctx, cx + 34, 334, w * 0.5, 30, 0.9);
    ctx.drawImage(front, cx + 34 - w / 2, 356 - h, w, h);
  }

  // The driver steps in from the side, then changes pose now and then with a little hop
  const since = t - driverView.at;
  const come = Math.min(1, Math.max(0, since / 0.3));
  const slide = (1 - come) ** 3 * 170 * driverView.dir;
  const turn = Math.floor(since / HOLD);
  const pose = since < 0.9 ? POSE.point : ROUND[turn % ROUND.length];
  const posed = since < 0.9 ? since : Math.min(since - 0.9, since - turn * HOLD);
  const hop = Math.max(0, 1 - posed / 0.22);
  const x = cx + slide;
  drawSoftShadow(ctx, x, 389, 88, 12, 0.95 * come);
  ctx.globalAlpha = come;
  drawDriver(ctx, driver.id, pose, x, 395, 250, 1 - 0.05 * hop * hop + 0.006 * Math.sin(t * 2.4));
  ctx.globalAlpha = 1;

  // Who they are
  drawLeftPanel(ctx, 252);
  fact(ctx, left, PANEL.y + 31, 'DRIVER', driver.name, 210, 'gold');
  driver.facts.forEach(([label, value], i) => fact(ctx, left, PANEL.y + 57 + i * 26, label, value, 210));
  fact(ctx, left, PANEL.y + 141, 'PERK', driver.perk.name, 196, 'gold');
  neonText(ctx, driver.perk.does, left, PANEL.y + 161, neonFit(driver.perk.does, 10, 8, 190).size, 'white');

  const inner = right - PROFILE_W;
  drawRightPanel(ctx, inner);
  neonText(ctx, 'PROFILE:', inner, PANEL.y + 25, 11, 'cyan');
  driver.profile.forEach((line, i) => neonText(ctx, line, inner, PANEL.y + 51 + i * 20, 10.5, 'white'));
  const car = PLAYER_CARS.find((c) => c.id === menuView.car) ?? PLAYER_CARS[0];
  neonText(ctx, 'DRIVING:', inner, PANEL.y + 128, 11, 'cyan');
  neonText(ctx, car.name, inner, PANEL.y + 150, 14, 'gold', 'label');
  neonText(ctx, menuView.paint.name, inner, PANEL.y + 173, 10.5, 'white');

  // Everyone
  at.cards.forEach((r, i) => {
    const d = DRIVERS[i];
    const chosen = i === index;
    const tint = chosen ? '#ffd14a' : '#5fc4dd';
    drawGlass(ctx, chosen ? 'cardOn' : 'card', r.x, r.y, r.w, r.h, [14, 0, r.w, 0, r.w, r.h - 14, r.w - 14, r.h, 0, r.h, 0, 14], {
      line: [tint, tint], fill: chosen ? 'rgba(30, 74, 110, 0.85)' : 'rgba(22, 34, 76, 0.85)', round: 3, thick: chosen ? 2 : 1.5, glow: chosen ? 11 : 4,
    });
    const face = portrait(d, 104, r.h - 6);
    if (face) {
      ctx.globalAlpha = chosen ? 1 : 0.85;
      ctx.drawImage(face, r.x + (r.w - 104) / 2, r.y + 4, 104, r.h - 6);
      ctx.globalAlpha = 1;
    }
    neonText(ctx, d.name, r.x + r.w / 2, r.y + r.h - 16, 10, chosen ? 'gold' : 'white', 'plain', 'center');
    if (chosen) drawCardArrows(ctx, r, t, 20);
  });

  drawMenuBar(ctx, state.pad, { arrows: 'DRIVER', tip: 'TAP OR SWIPE TO CHANGE', go: 'SELECT' });
}
