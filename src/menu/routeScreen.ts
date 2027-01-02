import { SCREEN_HEIGHT, SCREEN_WIDTH } from '../engine/constants';
import type { GpuContext } from '../engine/pixiContext';
import { MAP_CROP, routeMapFor } from '../engine/routeMap';
import type { GameState, SpriteAtlas, Track } from '../types';
import { bake } from './bake';
import { barButtons, type Rect, drawMenuBar, drawMenuHeader, menuMargins } from './menuParts';
import { drawGlass, drawGlint } from './menuScene';
import { neonFit, neonText } from './neonType';

/** Where the map goes: how far right of the middle, its top, and how big */
const MAP = { x: 22, y: 95, scale: 0.94 };
const INFO = { y: 158, w: 196, h: 128 };
/** Seconds for the map to come in */
const MAP_IN = 0.45;
/** Seconds for a light to run from the start line to its goal, and between lights */
const RUN = 2.2;
const GAP = 0.32;
const TRAIL = 22;
const COLOURS = ['#2cf6ff', '#ff4fa8', '#ffe96b'];

/** Where everything you can press is, for the screen's width now */
export function routeScreenLayout(): { map: Rect; go: Rect; back: Rect } {
  return { map: { x: 0, y: 60, w: SCREEN_WIDTH, h: 420 }, go: barButtons().go, back: barButtons().back };
}

/** Night over the menus' road, with a neon floor for the map to stand on */
const mapFloor = (): HTMLCanvasElement =>
  bake(`mapFloor${SCREEN_WIDTH}`, SCREEN_WIDTH, SCREEN_HEIGHT, (g) => {
    const night = g.createLinearGradient(0, 0, 0, SCREEN_HEIGHT);
    night.addColorStop(0, 'rgba(10, 5, 38, 0.72)');
    night.addColorStop(0.3, 'rgba(14, 7, 46, 0.86)');
    night.addColorStop(1, 'rgba(26, 8, 58, 0.9)');
    g.fillStyle = night;
    g.fillRect(0, 0, SCREEN_WIDTH, SCREEN_HEIGHT);
    g.lineWidth = 1;
    const mid = SCREEN_WIDTH / 2;
    // The same two directions the map's roads and lanes run in
    for (const [dx, dy, step, colour] of [[1, -0.134, 52, '79, 227, 242'], [0.5, 0.866, 74, '255, 79, 168']] as const) {
      for (let i = -24; i <= 24; i++) {
        const x = mid + i * step * dy * (dy > 0 ? 1.35 : 0);
        const y = SCREEN_HEIGHT * 0.56 + (dy > 0 ? 0 : i * step);
        const line = g.createLinearGradient(x - dx * 700, y - dy * 700, x + dx * 700, y + dy * 700);
        line.addColorStop(0, `rgba(${colour}, 0)`);
        line.addColorStop(0.5, `rgba(${colour}, 0.2)`);
        line.addColorStop(1, `rgba(${colour}, 0)`);
        g.strokeStyle = line;
        g.beginPath();
        g.moveTo(x - dx * 900, y - dy * 900);
        g.lineTo(x + dx * 900, y + dy * 900);
        g.stroke();
      }
    }
  });

const spark = (colour: string): HTMLCanvasElement =>
  bake(`spark${colour}`, 16, 16, (g) => {
    const glow = g.createRadialGradient(8, 8, 0, 8, 8, 8);
    glow.addColorStop(0, '#ffffff');
    glow.addColorStop(0.3, colour);
    glow.addColorStop(1, `${colour}00`);
    g.fillStyle = glow;
    g.fillRect(0, 0, 16, 16);
  });

/** ROUTE MAP, before an open road race: every road there is, with lights racing out to all the goals */
export function renderRouteScreen(ctx: GpuContext, state: GameState, track: Track, sprites: SpriteAtlas): void {
  const screen = state.startScreen;
  if (!screen) return;
  const t = screen.age;
  const map = routeMapFor(track, sprites);
  const come = 1 - (1 - Math.min(1, t / MAP_IN)) ** 3;
  const k = MAP.scale;
  const x = (SCREEN_WIDTH - MAP_CROP.w * k) / 2 + MAP.x;
  const y = MAP.y + (1 - come) * 26;

  ctx.drawImage(mapFloor(), 0, 0, SCREEN_WIDTH, SCREEN_HEIGHT);
  ctx.globalAlpha = come;
  ctx.drawImage(map.canvas, MAP_CROP.x * 2, MAP_CROP.y * 2, MAP_CROP.w * 2, MAP_CROP.h * 2, x, y, MAP_CROP.w * k, MAP_CROP.h * k);

  // A light runs out along each route in turn, from the start to its goal
  const routes = Object.values(map.paths);
  ctx.globalCompositeOperation = 'lighter';
  routes.forEach((pts, i) => {
    const since = (t - MAP_IN - i * GAP) % (routes.length * GAP + RUN);
    if (since < 0 || since > RUN) return;
    const head = Math.floor((since / RUN) * (pts.length - 1));
    const dot = spark(COLOURS[i % COLOURS.length]);
    for (let n = TRAIL; n >= 0; n--) {
      const p = pts[head - n];
      if (!p) continue;
      const fade = 1 - n / (TRAIL + 1);
      const size = 5 + fade * 7;
      ctx.globalAlpha = come * fade * 0.9;
      ctx.drawImage(dot, x + (p[0] - MAP_CROP.x) * k - size / 2, y + (p[1] - MAP_CROP.y) * k - size / 2, size, size);
    }
    const p = pts[head];
    drawGlint(ctx, x + (p[0] - MAP_CROP.x) * k, y + (p[1] - MAP_CROP.y) * k, 30, come);
    ctx.globalCompositeOperation = 'lighter';
  });
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;

  drawMenuHeader(ctx, state.time, 'ROUTE MAP', 'PICK YOUR ROAD AS YOU DRIVE', `${routes.length} GOALS`, 'OPEN ROAD', 330);

  // The song and the time to beat; before there's a song, what's ahead
  const { left } = menuMargins();
  const w = left + INFO.w;
  drawGlass(ctx, 'routeInfo', -20, INFO.y, w + 20, INFO.h, [0, 0, w + 20, 0, w - 2, INFO.h, 0, INFO.h], { line: ['#7fe9d0', '#ffcb4d'], round: 8, inner: 'rgba(110, 220, 255, 0.45)' });
  const par = screen.par === null ? '' : `${Math.floor(screen.par / 60)}:${String(Math.floor(screen.par) % 60).padStart(2, '0')}`;
  const facts =
    screen.nextAction === 'select'
      ? [['STAGES', '4'], ['FORKS ON THE WAY', '3'], ['NEXT', 'PICK YOUR SONG']]
      : [['SONG', screen.title], ['BY', screen.artist], ['TIME TO BEAT', par || '-:--']];
  facts.forEach(([label, value], i) => {
    neonText(ctx, `${label}:`, left, INFO.y + 15 + i * 36, 9, 'cyan');
    const fit = neonFit(value, 14, 9, INFO.w - 24, 'label');
    neonText(ctx, fit.text, left, INFO.y + 28 + i * 36, fit.size, i === 0 ? 'gold' : 'white', 'label');
  });

  drawMenuBar(ctx, state.touchControls, { tip: 'LEFT IS EASIER, RIGHT IS HARDER', go: screen.nextAction === 'select' ? 'MUSIC' : 'START', back: 'MENU' });
}
