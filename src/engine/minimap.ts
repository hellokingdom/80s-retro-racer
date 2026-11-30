import type { DrawContext } from './pixiContext';
import type { GameState, RouteId, Track } from '../types';
import { SCREEN_WIDTH, SEGMENT_LENGTH } from './constants';
import { ALL_ROUTES, FINISH_ROUTES, ROUTE_COLOURS, ROUTE_NAMES, isOnPathTo, sideOf } from './route';

/**
 * Top-down course map, traced from the same segment data the road is drawn from:
 * each segment's curve turns the heading a little, so the map always matches the
 * road you drive. North (up) is the direction you face on the start grid.
 */

/** Heading change in radians per unit of segment curve */
const TURN_PER_CURVE = 0.0045;

interface Label {
  x: number;
  y: number;
  text: string;
  side: -1 | 1;
}

export interface CourseMap {
  /** Interleaved x,y for the start of every segment plus the end of the last one */
  points: Record<RouteId, Float32Array>;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  labels: Label[];
  start: [number, number];
  /** The course, so finish flags follow the finish line when it moves */
  track: Track;
}


const cache = new WeakMap<Track, CourseMap>();

export function getCourseMap(track: Track): CourseMap {
  const hit = cache.get(track);
  if (hit) return hit;

  let minX = 0;
  let maxX = 0;
  let minY = 0;
  let maxY = 0;
  const labels: Label[] = [];

  const trace = (
    id: RouteId,
    x0: number,
    y0: number,
    h0: number,
    labelSide: -1 | 1,
  ): { pts: Float32Array; x: number; y: number; h: number } => {
    const segs = track.routes[id].segments;
    const pts = new Float32Array((segs.length + 1) * 2);
    let x = x0;
    let y = y0;
    let h = h0;
    let lastZone = '';
    const seen = new Set<string>();
    for (let i = 0; i < segs.length; i++) {
      pts[i * 2] = x;
      pts[i * 2 + 1] = y;
      const zone = segs[i].zoneName;
      if (zone !== lastZone && !seen.has(zone)) {
        labels.push({ x, y, text: zone, side: labelSide });
        seen.add(zone);
      }
      lastZone = zone;
      h += segs[i].curve * TURN_PER_CURVE;
      x += Math.sin(h);
      y -= Math.cos(h);
      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x);
      minY = Math.min(minY, y);
      maxY = Math.max(maxY, y);
    }
    pts[segs.length * 2] = x;
    pts[segs.length * 2 + 1] = y;
    return { pts, x, y, h };
  };

  // Each route starts where its parent ends, heading the same way; labels on its own side
  const ends = {} as Record<RouteId, { x: number; y: number; h: number }>;
  const points = {} as Record<RouteId, Float32Array>;
  for (const id of ALL_ROUTES) {
    const parent = track.parent[id];
    const from = parent ? ends[parent] : { x: 0, y: 0, h: 0 };
    const traced = trace(id, from.x, from.y, from.h, sideOf(track, id) < 0 ? -1 : 1);
    points[id] = traced.pts;
    ends[id] = traced;
  }

  const map: CourseMap = {
    points,
    minX,
    maxX,
    minY,
    maxY,
    labels,
    start: [0, 0],
    track,
  };
  cache.set(track, map);
  return map;
}

/** Player position on the map (interpolated between segment points) */
function playerPoint(map: CourseMap, state: GameState): [number, number] {
  const pts = map.points[state.routeId];
  const f = state.position / SEGMENT_LENGTH;
  const i = Math.min(Math.floor(f), pts.length / 2 - 2);
  const t = Math.min(1, f - i);
  return [
    pts[i * 2] + (pts[i * 2 + 2] - pts[i * 2]) * t,
    pts[i * 2 + 1] + (pts[i * 2 + 3] - pts[i * 2 + 1]) * t,
  ];
}

const MINI = { x: SCREEN_WIDTH - 172, y: 84, w: 158, h: 210 };
const FULL = { x: 200, y: 84, w: 560, h: 360 };

/**
 * Draws the course either as a corner minimap or as a full course overview
 * (shown on the starting grid and with the M key).
 */
export function drawCourseMap(
  ctx: DrawContext,
  map: CourseMap,
  state: GameState,
  mode: 'mini' | 'full',
): void {
  const box = mode === 'mini' ? MINI : FULL;
  const full = mode === 'full';
  const pad = full ? 34 : 12;
  const headerH = full ? 26 : 0;

  // Panel
  ctx.fillStyle = full ? 'rgba(10, 6, 22, 0.86)' : 'rgba(10, 6, 22, 0.55)';
  ctx.fillRect(box.x, box.y, box.w, box.h);
  ctx.fillStyle = '#2cf6ff';
  ctx.fillRect(box.x, box.y, box.w, 2);
  ctx.fillStyle = '#ff2a85';
  ctx.fillRect(box.x, box.y + box.h - 2, box.w, 2);

  // Fit the course into the panel, keeping its shape
  const innerW = box.w - pad * 2;
  const innerH = box.h - pad * 2 - headerH;
  const spanX = Math.max(1, map.maxX - map.minX);
  const spanY = Math.max(1, map.maxY - map.minY);
  const scale = Math.min(innerW / spanX, innerH / spanY);
  const ox = box.x + pad + (innerW - spanX * scale) / 2 - map.minX * scale;
  const oy = box.y + pad + headerH + (innerH - spanY * scale) / 2 - map.minY * scale;
  const px = (x: number): number => ox + x * scale;
  const py = (y: number): number => oy + y * scale;

  // Roads you can no longer reach (the other side of a fork you've passed) are dimmed
  const reachable = (id: RouteId): boolean =>
    isOnPathTo(map.track, id, state.routeId) || isOnPathTo(map.track, state.routeId, id);

  const drawRoute = (id: RouteId): void => {
    const pts = map.points[id];
    const dim = !reachable(id);
    // Branches stop at their finish line (the road beyond is just run-off)
    const fi = id === 'trunk' ? undefined : map.track.routes[id].finishIndex;
    const end = fi !== undefined ? Math.min(pts.length, (fi + 1) * 2) : pts.length;
    // Long song courses have tens of thousands of points: draw about 1,500 per route
    const step = Math.max(full ? 2 : 4, Math.ceil(end / 2 / 1500));
    ctx.beginPath();
    ctx.moveTo(px(pts[0]), py(pts[1]));
    for (let i = step * 2; i < end; i += step * 2) {
      ctx.lineTo(px(pts[i]), py(pts[i + 1]));
    }
    ctx.lineTo(px(pts[end - 2]), py(pts[end - 1]));
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.6)';
    ctx.lineWidth = full ? 6 : 4;
    ctx.stroke();
    ctx.globalAlpha = dim ? 0.3 : 1;
    ctx.strokeStyle = ROUTE_COLOURS[id];
    ctx.lineWidth = full ? 3 : 2;
    ctx.stroke();
    ctx.globalAlpha = 1;
  };
  // Furthest roads first so the shared road sits on top
  for (const id of [...ALL_ROUTES].reverse()) drawRoute(id);

  // Start and finish flags
  const flag = (x: number, y: number, colour: string, size: number): void => {
    ctx.fillStyle = '#0a0618';
    ctx.fillRect(x - 1, y - size * 2, 2, size * 2);
    for (let r = 0; r < 2; r++) {
      for (let c = 0; c < 3; c++) {
        ctx.fillStyle = (r + c) % 2 === 0 ? '#ffffff' : colour;
        ctx.fillRect(x + 1 + c * (size / 2), y - size * 2 + r * (size / 2), size / 2, size / 2);
      }
    }
  };
  const flagSize = full ? 10 : 6;
  flag(px(map.start[0]), py(map.start[1]), '#2cf6ff', flagSize);
  for (const id of FINISH_ROUTES) {
    const fi = map.track.routes[id].finishIndex;
    const pts = map.points[id];
    if (fi === undefined || fi * 2 + 1 >= pts.length) continue;
    flag(px(pts[fi * 2]), py(pts[fi * 2 + 1]), '#ff2a85', flagSize);
  }

  ctx.textBaseline = 'middle';
  if (full) {
    // Header
    ctx.font = 'bold 16px ui-monospace, Menlo, Consolas, monospace';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffe96b';
    ctx.fillText('COURSE MAP', box.x + 14, box.y + 18);
    ctx.font = 'bold 12px ui-monospace, Menlo, Consolas, monospace';
    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(243, 234, 255, 0.7)';
    ctx.fillText('M  TOGGLE MAP', box.x + box.w - 14, box.y + 18);

    // Zone labels where each new area begins. Try the preferred side, then the other,
    // then nudge up/down; skip a label only if it can't be placed without overlapping.
    ctx.font = 'bold 10px ui-monospace, Menlo, Consolas, monospace';
    const placed: Array<[number, number, number, number]> = [];
    const overlaps = (r: [number, number, number, number]): boolean =>
      r[0] < box.x + 4 ||
      r[0] + r[2] > box.x + box.w - 4 ||
      r[1] < box.y + headerH + 4 ||
      r[1] + r[3] > box.y + box.h - 4 ||
      placed.some((p) => r[0] < p[0] + p[2] && r[0] + r[2] > p[0] && r[1] < p[1] + p[3] && r[1] + r[3] > p[1]);
    for (const label of map.labels) {
      const lx = px(label.x);
      const ly = py(label.y);
      const w = ctx.measureText(label.text).width + 4;
      const h = 12;
      let chosen: { rect: [number, number, number, number]; side: -1 | 1; dy: number } | null = null;
      for (const dy of [0, -12, 12, -24, 24]) {
        for (const side of [label.side, -label.side as -1 | 1]) {
          const x0 = side > 0 ? lx + 6 : lx - 6 - w;
          const rect: [number, number, number, number] = [x0, ly + dy - h / 2, w, h];
          if (!overlaps(rect)) {
            chosen = { rect, side, dy };
            break;
          }
        }
        if (chosen) break;
      }
      ctx.fillStyle = '#ffe96b';
      ctx.fillRect(lx - 2, ly - 2, 4, 4);
      if (!chosen) continue;
      placed.push(chosen.rect);
      ctx.textAlign = 'left';
      ctx.fillStyle = 'rgba(243, 234, 255, 0.85)';
      ctx.fillText(label.text, chosen.rect[0] + 2, ly + chosen.dy);
    }

    // Legend
    ctx.font = 'bold 11px ui-monospace, Menlo, Consolas, monospace';
    ctx.textAlign = 'left';
    // Two columns: the shared road and stems, then the four finishes
    const legend: RouteId[] = ['trunk', 'forest', 'beach', 'coast', 'ruins', 'woods', 'neon', 'desert', 'surf'];
    legend.forEach((id, i) => {
      const text = ROUTE_NAMES[id] === 'SHARED ROAD' ? 'SHARED' : ROUTE_NAMES[id];
      const colour = ROUTE_COLOURS[id];
      const col = i < 4 ? 0 : 1;
      const row = i < 4 ? i : i - 4;
      const lx = box.x + 14 + col * 96;
      const ly = box.y + box.h - 82 + row * 15;
      ctx.fillStyle = colour;
      ctx.fillRect(lx, ly - 2, 16, 4);
      ctx.fillStyle = 'rgba(243, 234, 255, 0.85)';
      ctx.fillText(text, lx + 22, ly);
    });
  }

  // You are here
  const [mx, my] = playerPoint(map, state);
  const pulse = 1 + 0.35 * Math.abs(Math.sin(state.time * 6));
  const r = (full ? 6 : 4) * pulse;
  ctx.fillStyle = '#0a0618';
  ctx.beginPath();
  ctx.arc(px(mx), py(my), r + 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ff2a85';
  ctx.beginPath();
  ctx.arc(px(mx), py(my), r, 0, Math.PI * 2);
  ctx.fill();

  ctx.textAlign = 'left';
  ctx.font = 'bold 20px ui-monospace, Menlo, Consolas, monospace';
}
