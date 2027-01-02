import postersUrl from '../assets/menu/posters.webp';
import { ARCADE_COURSES, type ArcadeCourseId } from '../engine/arcadeCourses';

/** Course select's cards: a picture of each course, on one sheet three across in the courses' order (made by tools/menu/posters.py) */
const W = 320;
const H = 180;

let sheet: HTMLImageElement | null = null;

/** Fetches the pictures. Without them (a failed download) the cards are plain */
export async function loadCourseThumbs(): Promise<void> {
  const img = new Image();
  img.src = postersUrl;
  try {
    await img.decode();
    sheet = img;
  } catch (error) {
    console.warn('Could not load the course pictures', error);
  }
}

export const courseThumbsReady = (): boolean => sheet !== null;

/** Draws a course's picture to fill `w` x `h`, at the top left */
export function drawCourseThumb(g: CanvasRenderingContext2D, id: ArcadeCourseId, w: number, h: number): void {
  if (!sheet) return;
  const at = ARCADE_COURSES.findIndex((c) => c.id === id);
  g.imageSmoothingQuality = 'high';
  g.drawImage(sheet, (at % 3) * W, Math.floor(at / 3) * H, W, H, 0, 0, w, h);
}
