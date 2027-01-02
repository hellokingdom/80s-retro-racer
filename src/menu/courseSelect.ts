import { carFrameForYaw, type CarAnchors } from '../assets/carSprite';
import { ARCADE_COURSES, type ArcadeCourseDef, type ArcadeCourseId, type CourseRecord, arcadeCourseKm } from '../engine/arcadeCourses';
import { SCREEN_WIDTH, playerCarPlacement } from '../engine/constants';
import { getCourseMap } from '../engine/minimap';
import type { GpuContext } from '../engine/pixiContext';
import type { GameState, Track } from '../types';
import { CORNER, STAGE_SECONDS, coursePicture, courseStill, courseTurn } from './courseClips';
import { menuView } from './menuArt';
import { PANEL, type Rect, barButtons, drawCardArrows, drawLeftPanel, drawMenuBar, drawMenuHeader, drawRightPanel, drawStars, fact, menuMargins } from './menuParts';
import { bake } from './bake';
import { courseThumbsReady, drawCourseThumb } from './courseThumbs';
import { drawGlass, drawGlint, drawSoftShadow } from './menuScene';
import { neonText, neonWidth } from './neonType';

/** What course select shows, kept up to date by courseSelectScreen.ts */
export const courseView = {
  index: 0,
  /** When the course last changed (seconds, as state.time) */
  at: -10,
  records: {} as Partial<Record<ArcadeCourseId, CourseRecord>>,
  /** Each course's road and its time for gold, once worked out */
  details: new Map<ArcadeCourseId, { track: Track; gold: number | null }>(),
};

const PICTURE = { w: 384, h: 216, y: 150 };
const CHOSEN = { w: 136, h: 76 };
const CARD = { y: 432, gap: 9 };
/** Room for the arrows either side of the chosen card */
const ARROWS = 20;
const MAP = { w: 196, h: 92, y: 40 };
const STAGE_COLOURS = ['#5ff2ff', '#ff6ee6', '#ffd14a'];

/** Where everything you can press is, for the screen's width now */
export function courseSelectLayout(index: number): { picture: Rect; cards: Rect[]; race: Rect; back: Rect } {
  const mid = SCREEN_WIDTH / 2;
  const { left, right } = menuMargins();
  const others = ARCADE_COURSES.length - 1;
  const room = right - left - CHOSEN.w - ARROWS * 2 - CARD.gap * others;
  const w = Math.min(104, room / others);
  const h = (w * 9) / 16;
  let x = mid - (w * others + CARD.gap * others + CHOSEN.w + ARROWS * 2) / 2;
  const cards = ARCADE_COURSES.map((_, i) => {
    const size = i === index ? CHOSEN : { w, h };
    if (i === index) x += ARROWS;
    const r = { x, y: CARD.y - size.h / 2, ...size };
    x += size.w + CARD.gap + (i === index ? ARROWS : 0);
    return r;
  });
  return {
    picture: { x: mid - PICTURE.w / 2, ...PICTURE },
    cards,
    race: barButtons().go,
    back: barButtons().back,
  };
}

const clock = (seconds: number): string => {
  const cs = Math.floor(seconds * 100);
  return `${Math.floor(cs / 6000)}:${String(Math.floor(cs / 100) % 60).padStart(2, '0')}.${String(cs % 100).padStart(2, '0')}`;
};

const skyOf = ({ lightingArc: [from, to] }: ArcadeCourseDef): string =>
  from >= 0.65 ? 'MIDNIGHT' : to >= 0.75 ? 'DUSK TO NIGHT' : to >= 0.42 ? 'GOLDEN SUNSET' : 'SUNNY DAY';

interface MapPicture {
  canvas: HTMLCanvasElement;
  /** Points along the road, x and y in turn, from the map's top left */
  line: number[];
}
const maps = new Map<ArcadeCourseId, MapPicture>();

/** The road's real shape, seen from above, turned whichever way fits the panel best */
function courseMapPicture(id: ArcadeCourseId, track: Track): MapPicture {
  const made = maps.get(id);
  if (made) return made;
  const points = getCourseMap(track).points.trunk;
  const last = track.routes.trunk.finishIndex ?? track.routes.trunk.segments.length;
  const steps = 260;
  const line: number[] = [];
  let best = { scale: 0, angle: 0, x: 0, y: 0 };
  const at = (i: number, angle: number): [number, number] => {
    const k = Math.round((i / steps) * last) * 2;
    return [points[k] * Math.cos(angle) - points[k + 1] * Math.sin(angle), points[k] * Math.sin(angle) + points[k + 1] * Math.cos(angle)];
  };
  for (let angle = 0; angle < Math.PI * 2; angle += Math.PI / 24) {
    const all = Array.from({ length: steps + 1 }, (_, i) => at(i, angle));
    const xs = all.map((p) => p[0]);
    const ys = all.map((p) => p[1]);
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    // (Setting off from the left, when there's nothing in it)
    const scale = Math.min((MAP.w - 20) / (x1 - x0), (MAP.h - 16) / (y1 - y0)) * (all[0][0] < all[steps][0] ? 1.05 : 1);
    if (scale > best.scale) best = { scale, angle, x: (x0 + x1) / 2, y: (y0 + y1) / 2 };
  }
  const fit = Math.min(best.scale, best.scale / 1.05);
  for (let i = 0; i <= steps; i++) {
    const [x, y] = at(i, best.angle);
    line.push(MAP.w / 2 + (x - best.x) * fit, MAP.h / 2 + (y - best.y) * fit);
  }
  const gates = [0, ...(track.arcadeCourse?.checkpoints ?? []).map((c) => Math.round((c / last) * steps)), steps];
  const canvas = bake(`map${id}`, MAP.w, MAP.h, (g) => {
    g.lineJoin = 'round';
    g.lineCap = 'round';
    const trace = (from: number, to: number): void => {
      g.beginPath();
      for (let i = from; i <= to; i++) g.lineTo(line[i * 2], line[i * 2 + 1]);
      g.stroke();
    };
    g.strokeStyle = 'rgba(8, 6, 30, 0.9)';
    g.lineWidth = 7;
    trace(0, steps);
    for (let s = 0; s < gates.length - 1; s++) {
      g.strokeStyle = STAGE_COLOURS[s % 3];
      g.shadowColor = STAGE_COLOURS[s % 3];
      g.shadowBlur = 12;
      g.lineWidth = 2.6;
      trace(gates[s], gates[s + 1]);
      g.shadowBlur = 0;
      g.strokeStyle = 'rgba(255, 255, 255, 0.6)';
      g.lineWidth = 0.9;
      trace(gates[s], gates[s + 1]);
    }
    // Checkpoints, the start, and a chequered flag at the finish
    for (const gate of gates.slice(0, -1)) {
      g.fillStyle = '#ffffff';
      g.strokeStyle = '#1a1040';
      g.lineWidth = 1.5;
      g.beginPath();
      g.arc(line[gate * 2], line[gate * 2 + 1], 3.2, 0, Math.PI * 2);
      g.fill();
      g.stroke();
    }
    const fx = Math.min(MAP.w - 15, line[steps * 2]);
    const fy = Math.max(13, line[steps * 2 + 1]);
    g.fillStyle = '#ffffff';
    g.fillRect(fx - 0.7, fy - 13, 1.4, 13);
    for (let i = 0; i < 12; i++) {
      g.fillStyle = (i + Math.floor(i / 4)) % 2 ? '#ffffff' : '#1a1040';
      g.fillRect(fx + 0.7 + (i % 4) * 3, fy - 13 + Math.floor(i / 4) * 3, 3, 3);
    }
  });
  const map = { canvas, line };
  maps.set(id, map);
  return map;
}

/** The shadow that sits a car on the road: dark between its tyres and darkest right under each, where the sprite says they touch */
function drawCarShadow(ctx: GpuContext, car: Rect, anchors: CarAnchors, scale: number): void {
  const at = (tyre: { x: number; y: number }): { x: number; y: number } => ({ x: car.x + tyre.x * scale, y: car.y + tyre.y * scale });
  const left = at(anchors.leftTire);
  const right = at(anchors.rightTire);
  const wide = Math.abs(right.x - left.x);
  const along = (a: { x: number; y: number }, b: { x: number; y: number }, rx: number, ry: number, alpha: number, down = 0): void => {
    for (let i = 0; i <= 6; i++) drawSoftShadow(ctx, a.x + ((b.x - a.x) * i) / 6, a.y + ((b.y - a.y) * i) / 6 + down, rx, ry, alpha);
  };
  // (Spreading out behind it, as in the race)
  along(left, right, wide * 0.32, wide * 0.15, 0.3, wide * 0.045);
  along(left, right, wide * 0.18, wide * 0.085, 0.6, wide * 0.01);
  const front = anchors.frontTire && at(anchors.frontTire);
  if (front) {
    const near = Math.abs(front.x - left.x) < Math.abs(front.x - right.x) ? left : right;
    along(near, front, wide * 0.16, wide * 0.06, 0.6);
  }
  for (const tyre of [left, right]) drawSoftShadow(ctx, tyre.x, tyre.y - 0.5, wide * 0.15, wide * 0.035, 1);
}

/** COURSE SELECT: film of the chosen course with your car driving it, its facts, its map and a poster for every course */
export function renderCourseSelect(ctx: GpuContext, state: GameState): void {
  const t = state.time;
  const cx = SCREEN_WIDTH / 2;
  const { left, right } = menuMargins();
  const course = ARCADE_COURSES[courseView.index];
  const at = courseSelectLayout(courseView.index);
  const film = coursePicture();
  const stage = film ? Math.min(2, Math.floor(film.time / STAGE_SECONDS)) : 0;

  ctx.fillStyle = 'rgba(18, 8, 48, 0.3)';
  ctx.fillRect(0, 0, SCREEN_WIDTH, 540);
  drawMenuHeader(ctx, t, 'COURSE SELECT', 'CHOOSE YOUR COURSE', `0${courseView.index + 1}/0${ARCADE_COURSES.length}`);

  // The film in its frame, your car driving it
  const p = at.picture;
  const c = CORNER * p.w;
  const shape = [c, 0, p.w - c, 0, p.w, c, p.w, p.h - c, p.w - c, p.h, c, p.h, 0, p.h - c, 0, c];
  drawGlass(ctx, 'film', p.x, p.y, p.w, p.h, shape, { line: ['#5ff2ff', '#5ff2ff'], fill: 'rgb(16, 12, 44)', thick: 3, round: 2, glow: 12 });
  if (film) {
    ctx.drawImage(film.canvas, p.x, p.y, p.w, p.h);
    const set = menuView.rear(menuView.car);
    if (set) {
      const yaw = courseTurn(course.id, film.time);
      const turn = carFrameForYaw(set, yaw);
      const frame = set.frames[turn][film.still ? 0 : Math.floor(t * 20) % 2];
      const k = p.w / 960;
      const place = playerCarPlacement(yaw, 0, frame.width, frame.height);
      const mid = cx + (place.x + place.w / 2 - cx) * k;
      const r = { x: mid - (place.w * k) / 2, y: p.y + p.h + 3 - place.h * k, w: place.w * k, h: place.h * k };
      drawCarShadow(ctx, r, set.anchors[turn], r.w / frame.width);
      ctx.drawImage(frame, r.x, r.y + (film.still ? 0 : Math.sin(t * 31) * 0.2), r.w, r.h);
    }
    // A flash on each cut, and a brighter one on a new course
    const cut = film.still ? 0 : 0.45 * (1 - (film.time % STAGE_SECONDS) / 0.16);
    const flash = Math.max(cut, 0.9 * (1 - (t - courseView.at) / 0.25));
    if (flash > 0) {
      ctx.fillStyle = `rgba(215, 240, 255, ${flash.toFixed(3)})`;
      const [x0, x1, y0, y1] = [p.x, p.x + p.w, p.y, p.y + p.h];
      ctx.fillQuad(x0 + c, y0, x1 - c, y0, x1, y0 + c, x0, y0 + c);
      ctx.fillRect(x0, y0 + c, p.w, p.h - c * 2);
      ctx.fillQuad(x0, y1 - c, x1, y1 - c, x1 - c, y1, x0 + c, y1);
    }
  }
  const glaze = bake('glaze', p.w, p.h, (g) => {
    g.fillStyle = 'rgba(8, 4, 30, 0.13)';
    for (let y = 0; y < p.h; y += 2) g.fillRect(2, y, p.w - 4, 1);
    g.strokeStyle = 'rgba(120, 240, 255, 0.5)';
    g.lineWidth = 0.8;
    g.beginPath();
    for (const [x0, y0, x1, y1] of [[10, 40, 10, 22], [10, 22, 22, 10], [22, 10, 70, 10], [p.w - 10, p.h - 40, p.w - 10, p.h - 22], [p.w - 10, p.h - 22, p.w - 22, p.h - 10], [p.w - 22, p.h - 10, p.w - 70, p.h - 10]]) {
      g.moveTo(x0, y0);
      g.lineTo(x1, y1);
    }
    g.stroke();
    g.fillStyle = 'rgba(120, 240, 255, 0.5)';
    for (let i = 0; i < 5; i++) g.fillRect(74 + i * 5, 9, 3, 2);
    for (let i = 0; i < 5; i++) g.fillRect(p.w - 77 - i * 5, p.h - 11, 3, 2);
  });
  ctx.drawImage(glaze, p.x, p.y, p.w, p.h);
  const brackets = bake('brackets', p.w + 36, p.h + 36, (g) => {
    g.translate(18, 18);
    g.shadowColor = '#ff5ce8';
    g.shadowBlur = 16;
    g.strokeStyle = '#f58bf0';
    g.lineWidth = 4;
    g.lineJoin = 'round';
    const o = 8;
    for (const [sx, sy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
      const x = (v: number): number => (sx > 0 ? v : p.w - v);
      const y = (v: number): number => (sy > 0 ? v : p.h - v);
      g.beginPath();
      g.moveTo(x(62), y(-o));
      g.lineTo(x(c - 2), y(-o));
      g.lineTo(x(-o), y(c - 2));
      g.lineTo(x(-o), y(52));
      g.stroke();
    }
  });
  ctx.drawImage(brackets, p.x - 18, p.y - 18, p.w + 36, p.h + 36);

  // Facts, on the left; the stage on film is picked out
  drawLeftPanel(ctx, 244);
  const room = 218;
  const line = (i: number): number => PANEL.y + 19 + i * 25.5;
  fact(ctx, left, line(0), 'COURSE', course.name, room);
  course.acts.forEach((act, i) => fact(ctx, left, line(i + 1), `STAGE ${i + 1}`, act.title, room, i === stage ? 'gold' : 'white'));
  fact(ctx, left, line(4), 'LENGTH', `${arcadeCourseKm(course).toFixed(1)} KM`, room);
  fact(ctx, left, line(5), 'DIFFICULTY', '', room);
  drawStars(ctx, left + neonWidth('DIFFICULTY:', 11) + 8, line(5) - 1, 13, course.stars);
  fact(ctx, left, line(6), 'SKY', skyOf(course), room);

  // Its map, on the right, a light running along it from start to finish
  const inner = right - MAP.w - 4;
  drawRightPanel(ctx, inner);
  neonText(ctx, 'COURSE LAYOUT:', inner, PANEL.y + 19, 11, 'cyan');
  const details = courseView.details.get(course.id);
  if (details) {
    const map = courseMapPicture(course.id, details.track);
    const my = PANEL.y + MAP.y;
    ctx.drawImage(map.canvas, inner, my, MAP.w, MAP.h);
    const along = ((t * 0.16) % 1) * (map.line.length / 2 - 1);
    const i = Math.min(map.line.length / 2 - 2, Math.floor(along));
    const f = along - i;
    const x = map.line[i * 2] + (map.line[i * 2 + 2] - map.line[i * 2]) * f;
    const y = map.line[i * 2 + 1] + (map.line[i * 2 + 3] - map.line[i * 2 + 1]) * f;
    drawGlint(ctx, inner + x, my + y, 34, 1);
  }
  const record = courseView.records[course.id];
  fact(ctx, inner, PANEL.y + 141, 'BEST TIME', record ? clock(record.bestTime) : '-:--.--', MAP.w);
  fact(ctx, inner, PANEL.y + 162, 'MEDAL', record ? (record.medal?.toUpperCase() ?? 'FINISHED') : 'NONE YET', MAP.w, record?.medal === 'gold' ? 'gold' : 'white');
  fact(ctx, inner, PANEL.y + 183, 'FOR GOLD', details?.gold ? clock(details.gold) : '-:--.--', MAP.w);

  // Every course
  at.cards.forEach((r, i) => {
    const one = ARCADE_COURSES[i];
    const chosen = i === courseView.index;
    const tint = chosen ? '#ffd14a' : '#5fc4dd';
    const cut = chosen ? 11 : 7;
    drawGlass(ctx, chosen ? 'courseOn' : 'courseCard', r.x, r.y, r.w, r.h, [cut, 0, r.w, 0, r.w, r.h - cut, r.w - cut, r.h, 0, r.h, 0, cut], {
      line: [tint, tint], round: 2, thick: chosen ? 3 : 2, glow: chosen ? 12 : 4,
    });
    if (courseThumbsReady()) {
      const poster = bake(`course${one.id}${chosen}|${r.w}`, r.w, r.h, (g) => {
        g.beginPath();
        for (const [x, y] of [[cut, 0], [r.w, 0], [r.w, r.h - cut], [r.w - cut, r.h], [0, r.h], [0, cut]]) g.lineTo(x, y);
        g.closePath();
        g.clip();
        drawCourseThumb(g, one.id, r.w, r.h);
        if (!chosen) {
          g.fillStyle = 'rgba(14, 8, 44, 0.16)';
          g.fillRect(0, 0, r.w, r.h);
          // (Dark under its number)
          const corner = g.createRadialGradient(8, r.h - 8, 2, 8, r.h - 8, 20);
          corner.addColorStop(0, 'rgba(10, 6, 34, 0.9)');
          corner.addColorStop(0.5, 'rgba(10, 6, 34, 0.6)');
          corner.addColorStop(1, 'rgba(10, 6, 34, 0)');
          g.fillStyle = corner;
          g.fillRect(0, r.h - 28, 28, 28);
          return;
        }
        const shade = g.createLinearGradient(0, r.h * 0.55, 0, r.h);
        shade.addColorStop(0, 'rgba(10, 6, 34, 0)');
        shade.addColorStop(0.55, 'rgba(10, 6, 34, 0.85)');
        g.fillStyle = shade;
        g.fillRect(0, 0, r.w, r.h);
      });
      ctx.drawImage(poster, r.x, r.y, r.w, r.h);
    }
    // (Fetched ahead, so changing to it has a picture to show until its film starts)
    courseStill(one.id);
    if (chosen) {
      neonText(ctx, one.name, r.x + r.w / 2, r.y + r.h - 15, Math.min(10, (10 * (r.w - 14)) / neonWidth(one.name, 10)), 'gold', 'plain', 'center');
      drawCardArrows(ctx, r, t, ARROWS - 1);
    } else {
      neonText(ctx, `${i + 1}`, r.x + 6, r.y + r.h - 13, 9, 'white');
    }
    const medal = courseView.records[one.id]?.medal;
    if (medal) {
      const disc = bake(`medal${medal}`, 12, 12, (g) => {
        g.fillStyle = { gold: '#ffd14a', silver: '#dfe8f5', bronze: '#e08f4c' }[medal];
        g.strokeStyle = '#1a1040';
        g.lineWidth = 1.5;
        g.beginPath();
        g.arc(6, 6, 4.6, 0, Math.PI * 2);
        g.fill();
        g.stroke();
      });
      ctx.drawImage(disc, r.x + r.w - 15, r.y + 3, 12, 12);
    }
  });

  drawMenuBar(ctx, state.pad, { arrows: 'CHANGE COURSE', tip: 'TAP OR SWIPE TO CHANGE', go: 'RACE' });
}
