import { SCREEN_WIDTH } from '../engine/constants';
import type { GpuContext } from '../engine/pixiContext';
import { MAIN_MENU_ITEMS, mainMenuItemRect } from '../menuScreen';
import type { GameState } from '../types';
import { LOGO } from './bake';
import { carFront, menuArt, menuView } from './menuArt';
import { boxPoints, drawArrow, drawBigSun, drawGlass, drawGlint, drawSoftShadow } from './menuScene';
import { neonText, neonWidth } from './neonType';
import { drawPadButton } from './padButtons';

const CAR_W = 336;

/** One of the two cars parked either side of the menu; the right-hand one faces the other way */
function parkedCar(ctx: GpuContext, car: 'beat' | 'roadster', side: -1 | 1, time: number): void {
  const front = carFront(car, menuView.paint);
  if (!front) return;
  const h = (CAR_W * front.height) / front.width;
  const mid = SCREEN_WIDTH / 2 + side * 186;
  const x = mid - CAR_W / 2;
  const y = 474 - h;
  drawSoftShadow(ctx, mid, y + h * 0.84, CAR_W * 0.53, h * 0.24, 0.85);
  ctx.save();
  if (side > 0) {
    ctx.translate(mid * 2, 0);
    ctx.scale(-1, 1);
  }
  ctx.drawImage(front, x, y, CAR_W, h);
  ctx.restore();
  // Headlights
  const beam = 0.5 + 0.12 * Math.sin(time * 2.3 + side);
  for (const [u, v] of car === 'beat' ? [[0.05, 0.53], [0.41, 0.66]] : [[0.04, 0.5], [0.42, 0.58]]) {
    drawGlint(ctx, side > 0 ? x + CAR_W * (1 - u) : x + CAR_W * u, y + h * v, 46, beam);
  }
}

/** The title screen: the chrome logo in front of a big sunset, both cars, and the menu in neon-framed glass between them */
export function renderMainMenu(ctx: GpuContext, state: GameState): void {
  const t = state.time;
  const cx = SCREEN_WIDTH / 2;
  drawBigSun(ctx, cx, 158, 132, t);
  parkedCar(ctx, 'beat', -1, t);
  parkedCar(ctx, 'roadster', 1, t);

  const logo = menuArt()?.logo;
  if (logo) {
    const h = (LOGO.w * logo.height) / logo.width;
    const x = cx - LOGO.w / 2;
    const y = LOGO.top + Math.sin(t * 1.4) * 1.5;
    ctx.drawImage(logo, x, y, LOGO.w, h);
    // A band of light sweeping across it, leaning like the letters
    const sweep = 0.09 + (t * 0.38) % 2;
    if (sweep < 0.91) {
      const lean = 0.046;
      ctx.globalCompositeOperation = 'lighter';
      for (const [half, alpha] of [[0.034, 0.16], [0.022, 0.2], [0.01, 0.28]]) {
        const u = [sweep + lean - half, sweep + lean + half, sweep - lean + half, sweep - lean - half];
        const v = [0, 0, 1, 1];
        ctx.globalAlpha = alpha;
        ctx.imageQuad(logo, u.flatMap((f, i) => [x + f * LOGO.w, y + v[i] * h]), u.flatMap((f, i) => [f, v[i]]), 1, 1, 1);
      }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
    }
    for (const [u, v, at] of LOGO.glints) drawGlint(ctx, x + LOGO.w * u, y + h * v, 74, Math.max(0, Math.sin(t * 1.25 + at)) ** 3);
  } else {
    neonText(ctx, 'BEAT RACER', cx, LOGO.top + 10, 76, 'chrome', 'title', 'center');
  }
  neonText(ctx, 'DRIVE TO THE BEAT', cx, LOGO.tagline, 19, 'pink', 'label', 'center');

  // The menu
  const first = mainMenuItemRect(0);
  const last = mainMenuItemRect(MAIN_MENU_ITEMS.length - 1);
  const px = first.x - 18;
  const py = first.y - 14;
  const pw = first.w + 36;
  const ph = last.y + last.h - first.y + 28;
  drawGlass(ctx, 'menu', px, py, pw, ph, boxPoints(pw, ph), { line: ['#4fe3f2', '#ef5fe0'], fill: 'rgba(17, 12, 48, 0.84)', round: 9, glow: 11, inner: 'rgba(120, 200, 255, 0.35)' });
  MAIN_MENU_ITEMS.forEach((item, i) => {
    const r = mainMenuItemRect(i);
    const chosen = i === state.menuIndex;
    if (chosen) {
      ctx.globalAlpha = 0.9 + 0.1 * Math.sin(t * 6);
      drawGlass(ctx, 'row', r.x, r.y, r.w, r.h, boxPoints(r.w, r.h), { line: ['#ffe27a', '#ffb02e'], fill: 'rgba(168, 100, 22, 0.62)', round: 6, thick: 1.5, glow: 8 });
      ctx.globalAlpha = 1;
      const nudge = Math.max(0, Math.sin(t * 6)) * 4;
      drawArrow(ctx, r.x + 34 + nudge, r.y + r.h / 2, 17, 1);
      drawArrow(ctx, r.x + r.w - 34 - nudge, r.y + r.h / 2, 17, -1);
    }
    neonText(ctx, item.label, r.x + r.w / 2, r.y + r.h / 2 - 12, 24, chosen ? 'gold' : 'ice', 'label', 'center');
  });

  if (Math.sin(t * 4) > -0.5) {
    if (state.pad) {
      const half = (neonWidth('TO CHOOSE', 14, 'label') + 28) / 2;
      drawPadButton(ctx, cx - half + 11, 491, 22, state.pad, 'bottom');
      neonText(ctx, 'TO CHOOSE', cx - half + 28, 484, 14, 'white', 'label');
    } else neonText(ctx, 'TAP TO CHOOSE', cx, 484, 14, 'white', 'label', 'center');
  }
  neonText(ctx, '© 1986 BEAT RACER', cx, 515, 9.5, 'ice', 'plain', 'center');
}
