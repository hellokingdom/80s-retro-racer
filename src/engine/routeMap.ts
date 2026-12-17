import { drawArcadeText, type HudPalette } from './arcadeHud';
import { SCREEN_HEIGHT, SCREEN_WIDTH } from './constants';
import { ALL_ROUTES, ROUTE_NAMES, ROUTE_TREE, choicesTo, roadDifficulty } from './route';
import { allZoneIds, zoneInfo } from './track';
import type { RoadsideSpriteKind, RouteId, SpriteAtlas, Track } from '../types';

/**
 * The route map: an isometric view of the whole branching course, for a screen over the
 * game before the race starts. Every road is a raised slab in its biome's ground colour,
 * carrying a strip of road and a few of its own scenery sprites, from the start line
 * (front left) through three forks to the eight finishes (back right). The left road at
 * each fork is the easy one and the right road the hard one, marked on the junctions.
 *
 * `highlight` (a finish) lights up one path and dims the rest, as when choosing a route.
 * Drawn once onto a canvas the size of the game screen.
 */

/** Iso projection (2:1-style, 30° axes), with the course turned 30° on the ground so it runs
 * across the screen rising gently to the right and the lanes spread down the screen */
const COS = Math.cos(Math.PI / 6);
const SIN = Math.sin(Math.PI / 6);
const TURN = Math.PI / 6;
/** Length of a stage along the road, and the spacing of the finish lanes, in ground units */
const STAGE = 152;
const LANE = 62;
/** Share of each stage taken by the junction curving in from the fork */
const JUNCTION = 0.34;
/** Slab width (across the road), thickness and the road strip on top */
const SLAB = LANE * 0.78;
const THICK = 9;
const ROAD = SLAB * 0.34;
/** Where the start of the course sits on screen */
const ORIGIN: [number, number] = [96, 352];

/** Scenery stood on each road on the map: sprites that say which biome it is */
const ICONS: Record<RouteId, RoadsideSpriteKind[]> = {
  trunk: ['royalPalm', 'miamiTower', 'palmLeftUpright'],
  forest: ['jacaranda', 'banyan', 'jacaranda'],
  beach: ['beachUmbrella', 'lifeguardTower', 'royalPalm'],
  ruins: ['ruinTemple', 'ruinColumn', 'obelisk'],
  woods: ['pine', 'pine', 'cypress'],
  neon: ['neonTowerPink', 'streetLight', 'neonTowerCyan'],
  coast: ['lighthouse', 'seaRock', 'fanPalm'],
  temple: ['egyptPyramid', 'lotusColumn', 'sphinx'],
  autumn: ['autumnMaple', 'birch', 'autumnMaple'],
  mist: ['fell', 'drystoneWall', 'waterfall'],
  canyon: ['cypress', 'umbrellaPine', 'cypress'],
  downtown: ['miamiTower', 'miamiClub', 'miamiHotel'],
  causeway: ['neonTowerCyan', 'neonSignArcade', 'neonTowerPink'],
  desert: ['mesa', 'cactus', 'joshuaTree'],
  surf: ['surfboards', 'beachHutPink', 'tikiBar'],
};

type Pt = [number, number];

/** Map position: u along the course, v across it (positive = the driver's right) */
function iso(u: number, v: number): Pt {
  const x = u * Math.cos(TURN) - v * Math.sin(TURN);
  const y = u * Math.sin(TURN) + v * Math.cos(TURN);
  return [ORIGIN[0] + (x + y) * COS, ORIGIN[1] + (y - x) * SIN];
}

function poly(ctx: CanvasRenderingContext2D, pts: Pt[], fill: string): void {
  ctx.fillStyle = fill;
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  ctx.fill();
}

/** A hex colour made lighter or darker (k > 1 lighter), as hex so it can be shaded again */
const shade = (hex: string, k: number): string =>
  '#' +
  [1, 3, 5]
    .map((i) => Math.max(0, Math.min(255, Math.round(parseInt(hex.slice(i, i + 2), 16) * k))).toString(16).padStart(2, '0'))
    .join('');

/** Each road's lane across the map: finishes evenly spaced, forks between their two roads */
function lanes(): Record<RouteId, number> {
  const lane = {} as Record<RouteId, number>;
  const leaves: RouteId[] = [];
  const walk = (id: RouteId): void => {
    const kids = ROUTE_TREE[id];
    if (kids) {
      walk(kids.left);
      walk(kids.right);
    } else leaves.push(id);
  };
  walk('trunk');
  leaves.forEach((id, i) => (lane[id] = (i - (leaves.length - 1) / 2) * LANE));
  for (const id of [...ALL_ROUTES].reverse()) {
    const kids = ROUTE_TREE[id];
    if (kids) lane[id] = (lane[kids.left] + lane[kids.right]) / 2;
  }
  return lane;
}

/** The ground colour of each road: the biome along most of it */
function groundOf(track: Track): Record<RouteId, string> {
  const byName = new Map(allZoneIds().map((z) => [zoneInfo(z).name, zoneInfo(z).colour]));
  const out = {} as Record<RouteId, string>;
  for (const id of ALL_ROUTES) {
    const counts = new Map<string, number>();
    for (const seg of track.routes[id].segments) {
      if (seg.fork > 0 || !byName.has(seg.zoneName)) continue;
      counts.set(seg.zoneName, (counts.get(seg.zoneName) ?? 0) + 1);
    }
    const top = [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
    out[id] = (top && byName.get(top)) ?? '#2a5a4a';
  }
  return out;
}

/** A raised slab from u0 to u1 at lane v: top face, and the two side faces facing us */
function slab(ctx: CanvasRenderingContext2D, u0: number, u1: number, v: number, colour: string): void {
  const h = SLAB / 2;
  const a = iso(u0, v - h);
  const b = iso(u1, v - h);
  const c = iso(u1, v + h);
  const d = iso(u0, v + h);
  const down = (p: Pt): Pt => [p[0], p[1] + THICK];
  poly(ctx, [d, c, down(c), down(d)], shade(colour, 0.55)); // the side to the driver's right
  poly(ctx, [a, d, down(d), down(a)], shade(colour, 0.72)); // the near end
  poly(ctx, [a, b, c, d], colour);
  // Lit rims along the top edges
  ctx.strokeStyle = shade(colour, 1.35);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(...a);
  ctx.lineTo(...b);
  ctx.moveTo(...a);
  ctx.lineTo(...d);
  ctx.stroke();
}

/** A strip of road along a slab, with a dashed centre line */
function roadStrip(ctx: CanvasRenderingContext2D, u0: number, u1: number, v0: number, v1: number): void {
  const h = ROAD / 2;
  poly(ctx, [iso(u0, v0 - h), iso(u1, v1 - h), iso(u1, v1 + h), iso(u0, v0 + h)], '#2a2638');
  const edge = (side: number, colour: string): void => {
    ctx.strokeStyle = colour;
    ctx.beginPath();
    ctx.moveTo(...iso(u0, v0 + side * h));
    ctx.lineTo(...iso(u1, v1 + side * h));
    ctx.stroke();
  };
  ctx.lineWidth = 1;
  edge(-1, 'rgba(255, 255, 255, 0.55)');
  edge(1, 'rgba(255, 42, 133, 0.7)');
  const steps = Math.max(2, Math.round((u1 - u0) / 10));
  ctx.strokeStyle = '#ffd23a';
  ctx.lineWidth = 1.2;
  for (let i = 0; i < steps; i += 2) {
    const t0 = i / steps;
    const t1 = Math.min(1, (i + 1) / steps);
    ctx.beginPath();
    ctx.moveTo(...iso(u0 + (u1 - u0) * t0, v0 + (v1 - v0) * t0));
    ctx.lineTo(...iso(u0 + (u1 - u0) * t1, v0 + (v1 - v0) * t1));
    ctx.stroke();
  }
}

/** A sprite stood on the map, bottom centre at p, scaled to about `height` pixels */
function icon(ctx: CanvasRenderingContext2D, sprites: SpriteAtlas, kind: RoadsideSpriteKind, p: Pt, height: number): void {
  const img = sprites.props[kind] ?? sprites.propVariants[kind]?.[0];
  if (!img) return;
  let s = height / img.height;
  if (img.width * s > height * 1.9) s = (height * 1.9) / img.width;
  const w = Math.max(1, Math.round(img.width * s));
  const h = Math.max(1, Math.round(img.height * s));
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(img, Math.round(p[0] - w / 2), Math.round(p[1] - h), w, h);
  ctx.imageSmoothingEnabled = false;
}

/** A label plate: dark backing, arcade text */
function label(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, palette: HudPalette, scale: number, dim = false): void {
  const w = Math.round(text.length * 12.5 * scale) + 10;
  const h = Math.round(20 * scale) + 6;
  ctx.globalAlpha = dim ? 0.45 : 1;
  ctx.fillStyle = 'rgba(10, 6, 24, 0.78)';
  ctx.fillRect(Math.round(x - w / 2), Math.round(y - 3), w, h);
  drawArcadeText(ctx, text, x, y, palette, scale, 'center');
  ctx.globalAlpha = 1;
}

/** A chequered strip across a road at u */
function chequer(ctx: CanvasRenderingContext2D, u: number, v: number): void {
  const n = 6;
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < 2; j++) {
      const v0 = v - SLAB / 2 + (SLAB * i) / n;
      const v1 = v - SLAB / 2 + (SLAB * (i + 1)) / n;
      poly(ctx, [iso(u + j * 4, v0), iso(u + j * 4 + 4, v0), iso(u + j * 4 + 4, v1), iso(u + j * 4, v1)], (i + j) % 2 ? '#111' : '#f4f4f4');
    }
  }
}

function backdrop(ctx: CanvasRenderingContext2D): void {
  const sky = ctx.createLinearGradient(0, 0, 0, SCREEN_HEIGHT);
  sky.addColorStop(0, '#090322');
  sky.addColorStop(0.55, '#1d0a3e');
  sky.addColorStop(1, '#3a0d4f');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, SCREEN_WIDTH, SCREEN_HEIGHT);
  // Stars
  for (let i = 0; i < 90; i++) {
    const x = (i * 137.5) % SCREEN_WIDTH;
    const y = (i * 71.3) % (SCREEN_HEIGHT * 0.55);
    ctx.fillStyle = i % 7 === 0 ? 'rgba(255, 233, 160, 0.8)' : 'rgba(220, 210, 255, 0.45)';
    ctx.fillRect(Math.round(x), Math.round(y), i % 11 === 0 ? 2 : 1, i % 11 === 0 ? 2 : 1);
  }
  // A neon iso grid on the floor
  ctx.lineWidth = 1;
  for (let k = -12; k <= 16; k++) {
    ctx.strokeStyle = 'rgba(44, 246, 255, 0.10)';
    ctx.beginPath();
    ctx.moveTo(...iso(-200, k * LANE));
    ctx.lineTo(...iso(STAGE * 5.5, k * LANE));
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 42, 133, 0.10)';
    ctx.beginPath();
    ctx.moveTo(...iso(k * LANE, -LANE * 7));
    ctx.lineTo(...iso(k * LANE, LANE * 7));
    ctx.stroke();
  }
}

/** Draws the route map onto a new canvas the size of the game screen */
export function createRouteMap(track: Track, sprites: SpriteAtlas, highlight?: RouteId): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = SCREEN_WIDTH;
  canvas.height = SCREEN_HEIGHT;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  backdrop(ctx);

  const lane = lanes();
  const ground = groundOf(track);
  const depth = (id: RouteId): number => track.depth[id] ?? 0;
  const parentOf = (id: RouteId): RouteId | undefined => track.parent[id];
  const onPath = (id: RouteId): boolean => {
    if (!highlight) return true;
    let r: RouteId | undefined = highlight;
    while (r) {
      if (r === id) return true;
      r = parentOf(r);
    }
    return false;
  };

  // Back to front: further along the course (and further left) first
  const order = [...ALL_ROUTES].sort((a, b) => depth(b) - depth(a) || lane[a] - lane[b]);
  const isFinish = (id: RouteId): boolean => !ROUTE_TREE[id];

  for (const id of order) {
    const d = depth(id);
    const u0 = d * STAGE;
    const u1 = (d + 1) * STAGE;
    const start = d === 0 ? u0 : u0 + STAGE * JUNCTION;
    const v = lane[id];
    const lit = onPath(id);
    const colour = lit ? ground[id] : shade(ground[id], 0.45);
    // Junction curving in from the parent's lane, then the road's own slab
    const parent = parentOf(id);
    if (parent) {
      const pv = lane[parent];
      const steps = 8;
      for (let i = 0; i < steps; i++) {
        const t0 = i / steps;
        const t1 = (i + 1) / steps;
        const ease = (t: number): number => t * t * (3 - 2 * t);
        const va = pv + (v - pv) * ease(t0);
        const vb = pv + (v - pv) * ease(t1);
        const ua = u0 + (start - u0) * t0;
        const ub = u0 + (start - u0) * t1 + 0.5;
        const h = SLAB / 2;
        poly(ctx, [iso(ua, va - h), iso(ub, vb - h), iso(ub, vb + h), iso(ua, va + h)], colour);
        poly(ctx, [iso(ua, va + h), iso(ub, vb + h), [iso(ub, vb + h)[0], iso(ub, vb + h)[1] + THICK], [iso(ua, va + h)[0], iso(ua, va + h)[1] + THICK]], shade(colour, 0.55));
        roadStrip(ctx, ua, ub, va, vb);
      }
    }
    slab(ctx, start, u1, v, colour);
    roadStrip(ctx, start, u1, v, v);
    if (highlight && lit) {
      // A neon outline round the chosen path
      ctx.strokeStyle = '#2cf6ff';
      ctx.lineWidth = 2;
      const h = SLAB / 2 + 2;
      ctx.beginPath();
      [iso(start, v - h), iso(u1, v - h), iso(u1, v + h), iso(start, v + h)].forEach((p, i) => (i ? ctx.lineTo(...p) : ctx.moveTo(...p)));
      ctx.closePath();
      ctx.stroke();
    }
    if (d === 0) chequer(ctx, 6, v);
    if (isFinish(id)) chequer(ctx, u1 - 14, v);

    // Scenery: three of the biome's own sprites stood along the road
    ctx.globalAlpha = lit ? 1 : 0.4;
    const kinds = ICONS[id];
    const spots: Array<[number, number]> = [
      [0.72, -0.62],
      [0.5, 0.62],
      [0.24, -0.62],
    ];
    spots
      .map(([t, side], k) => ({ k, p: iso(start + (u1 - start) * t, v + side * (SLAB / 2 - 4)) }))
      .sort((a, b) => a.p[1] - b.p[1])
      .forEach(({ k, p }) => icon(ctx, sprites, kinds[k % kinds.length], p, k === 0 ? 30 : 24));
    ctx.globalAlpha = 1;
  }

  // Labels on top: road names, EASY / HARD on each junction, GOAL at the finishes
  for (const id of order) {
    const d = depth(id);
    const v = lane[id];
    const lit = onPath(id);
    const mid = iso(d * STAGE + STAGE * (d === 0 ? 0.5 : 0.62), v);
    label(ctx, ROUTE_NAMES[id], mid[0], mid[1] + 14, lit ? 'white' : 'dim', 0.5, !lit);
    if (d > 0) {
      const easy = roadDifficulty(id) < 0;
      const j = iso(d * STAGE + STAGE * JUNCTION * 0.55, (lane[parentOf(id)!] + v) / 2);
      label(ctx, easy ? 'EASY' : 'HARD', j[0], j[1] - 6, easy ? 'green' : 'red', 0.42, !lit);
    }
    if (isFinish(id)) {
      const g = iso((d + 1) * STAGE + 12, v);
      label(ctx, 'GOAL', g[0] + 8, g[1] - 12, 'gold', 0.5, !lit);
    }
  }
  const s = iso(0, lane.trunk);
  label(ctx, 'START', s[0] + 4, s[1] + 22, 'cyan', 0.55);

  // Stage numbers along the front edge
  for (let d = 0; d < 4; d++) {
    const nearest = Math.max(...ALL_ROUTES.filter((id) => depth(id) === d).map((id) => lane[id]));
    const p = iso(d * STAGE + STAGE * 0.62, nearest + SLAB / 2 + 30);
    drawArcadeText(ctx, `STAGE ${d + 1}`, p[0], p[1], 'purple', 0.6, 'center');
  }

  // Title, and the chosen route's forks
  drawArcadeText(ctx, 'SELECT YOUR ROUTE', SCREEN_WIDTH / 2, 18, 'gold', 1.6, 'center');
  drawArcadeText(ctx, 'AT EACH FORK: LEFT IS EASY  ·  RIGHT IS HARD', SCREEN_WIDTH / 2, 50, 'white', 0.62, 'center');
  if (highlight) {
    const choices = choicesTo(track, highlight).map((c) => c.toUpperCase()).join(' · ');
    drawArcadeText(ctx, `${ROUTE_NAMES[highlight]}: ${choices}`, SCREEN_WIDTH / 2, SCREEN_HEIGHT - 26, 'cyan', 0.75, 'center');
  }
  return canvas;
}
