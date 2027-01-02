import turns from '../assets/menu/courses/turns.json';
import type { ArcadeCourseId } from '../engine/arcadeCourses';
import { canvasChanged } from '../engine/pixiContext';

/**
 * Course select's film of each course: its three stages in turn, two seconds each, over and over.
 * Filmed in the game itself by tools/menu/record.mjs, without the player's car. Each film is only
 * fetched when its course is chosen; until it plays (or if it can't) its first picture shows.
 */

const films = import.meta.glob<string>('../assets/menu/courses/*.mp4', { eager: true, query: '?url', import: 'default' });
const stills = import.meta.glob<string>('../assets/menu/courses/*.webp', { eager: true, query: '?url', import: 'default' });
const path = (id: ArcadeCourseId, type: string): string => `../assets/menu/courses/${id}.${type}`;

export const STAGE_SECONDS = 2;
const W = 640;
const H = 360;
/** How much is cut off each corner of the picture */
export const CORNER = 0.036;

const pictures = new Map<ArcadeCourseId, HTMLImageElement>();

/** A course's first picture (null until it has loaded) */
export function courseStill(id: ArcadeCourseId): HTMLImageElement | null {
  let img = pictures.get(id);
  if (!img) {
    img = new Image();
    img.src = stills[path(id, 'webp')];
    pictures.set(id, img);
  }
  return img.complete && img.naturalWidth > 0 ? img : null;
}

let screen: { canvas: HTMLCanvasElement; g: CanvasRenderingContext2D } | null = null;
let video: HTMLVideoElement | null = null;
let showing: ArcadeCourseId | null = null;
/** What's on the canvas now: a moment of the film, -1 for its still, or null for nothing yet */
let drawn: number | null = null;

function openScreen(): NonNullable<typeof screen> {
  if (screen) return screen;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const g = canvas.getContext('2d')!;
  const c = W * CORNER;
  g.beginPath();
  for (const [x, y] of [[c, 0], [W - c, 0], [W, c], [W, H - c], [W - c, H], [c, H], [0, H - c], [0, c]]) g.lineTo(x, y);
  g.closePath();
  g.clip();
  screen = { canvas, g };
  return screen;
}

/** Starts a course's film */
export function playCourse(id: ArcadeCourseId): void {
  if (showing === id) return;
  showing = id;
  drawn = null;
  if (!video) {
    video = document.createElement('video');
    video.muted = true;
    video.loop = true;
    video.playsInline = true;
  }
  video.src = films[path(id, 'mp4')];
  // (A phone saving its battery may refuse: the still stays)
  video.play().catch(() => {});
}

/** Stops the film; its last picture stays, for when something closes over it */
export function stopCourse(): void {
  showing = null;
  if (!video) return;
  video.pause();
  video.removeAttribute('src');
  video.load();
}

/** The film as it is now, and how far through it is; `still` if only its first picture is showing */
export function coursePicture(): { canvas: HTMLCanvasElement; time: number; still: boolean } | null {
  const { canvas, g } = openScreen();
  // (`seeking`: going round again, when the picture may be a black one)
  const live = video && video.readyState >= 2 && !video.seeking && video.currentTime > 0;
  if (live) {
    if (video!.currentTime !== drawn) {
      drawn = video!.currentTime;
      g.drawImage(video!, 0, 0, W, H);
      canvasChanged(canvas);
    }
  } else if (drawn === null && showing) {
    const still = courseStill(showing);
    if (!still) return null;
    drawn = -1;
    g.drawImage(still, 0, 0, W, H);
    canvasChanged(canvas);
  }
  return drawn === null ? null : { canvas, time: Math.max(0, drawn), still: drawn < 0 };
}

/** Which way the car was turned at a moment of the film (radians) */
export function courseTurn(id: ArcadeCourseId, time: number): number {
  const yaw = (turns as Record<string, number[]>)[id];
  if (!yaw) return 0;
  const at = Math.min(yaw.length - 1, time * 10);
  const i = Math.floor(at);
  // (Not blended across the cut from one stage to the next)
  const cut = (i + 1) % (STAGE_SECONDS * 10) === 0;
  const next = cut ? yaw[i] : (yaw[i + 1] ?? yaw[i]);
  return yaw[i] + (next - yaw[i]) * (at - i);
}
