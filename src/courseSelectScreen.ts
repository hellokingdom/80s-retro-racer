import { ARCADE_COURSES, type ArcadeCourseDef, loadCourseRecords } from './engine/arcadeCourses';
import { playCourse, stopCourse } from './menu/courseClips';
import { courseSelectLayout, courseView } from './menu/courseSelect';
import { createMenuButtons, menuTone } from './menu/menuButtons';
import type { Track } from './types';

export interface CourseSelectScreen {
  show: () => void;
  hide: () => void;
  isOpen: () => boolean;
  move: (delta: -1 | 1) => void;
  confirm: () => void;
  back: () => void;
  setCourseId: (id: string) => void;
}

/** How long a course has to stay chosen before its road is worked out for the map (flicking past costs nothing) */
const SETTLE_MS = 260;

/**
 * COURSE SELECT's controls. The screen itself is drawn by menu/courseSelect.ts; over it go
 * invisible buttons for the courses, RACE and BACK. Swiping the film changes course, tapping it races.
 */
export function createCourseSelectScreen(
  parent: Element,
  actions: {
    /** The game's clock (seconds), for what's animated */
    now: () => number;
    /** Works out a course's road and its time for gold (slow the first time) */
    details: (course: ArcadeCourseDef) => { track: Track; gold: number | null };
    onConfirm: (course: ArcadeCourseDef) => void;
    onBack: () => void;
    isSfxEnabled: () => boolean;
  },
): CourseSelectScreen {
  const courses = ARCADE_COURSES;
  let settling = 0;

  const ui = createMenuButtons(parent, 'Select Arcade Course', (place) => {
    const at = courseSelectLayout(courseView.index);
    place(film, at.picture);
    cards.forEach((btn, i) => place(btn, at.cards[i], i === courseView.index ? 0 : 4));
    place(raceBtn, at.race);
    place(backBtn, at.back);
  });

  const confirm = (): void => {
    if (actions.isSfxEnabled()) menuTone(523, 1046, 0.13, 0.085);
    actions.onConfirm(courses[courseView.index]);
  };
  const back = (): void => {
    if (actions.isSfxEnabled()) menuTone(440, 260, 0.09, 0.055);
    actions.onBack();
  };

  /** Shows the chosen course: its film now, its map in a moment */
  const present = (): void => {
    const course = courses[courseView.index];
    cards.forEach((btn, i) => btn.setAttribute('aria-pressed', String(i === courseView.index)));
    courseView.at = actions.now();
    ui.show();
    playCourse(course.id);
    clearTimeout(settling);
    if (!courseView.details.has(course.id)) {
      settling = window.setTimeout(() => courseView.details.set(course.id, actions.details(course)), SETTLE_MS);
    }
  };
  const select = (index: number): void => {
    const next = (index + courses.length) % courses.length;
    if (next === courseView.index) return;
    courseView.index = next;
    if (actions.isSfxEnabled()) menuTone(500, 660, 0.055, 0.055);
    present();
  };
  const move = (delta: -1 | 1): void => select(courseView.index + delta);

  const film = ui.swipeArea(move, confirm);
  const cards = courses.map((course, i) =>
    ui.button(`${course.name}, ${course.difficultyLabel}`, () => {
      if (i === courseView.index) confirm();
      else select(i);
    }),
  );
  const raceBtn = ui.button('Race this course', confirm);
  const backBtn = ui.button('Back to main menu', back);

  return {
    show: () => {
      courseView.records = loadCourseRecords();
      present();
    },
    hide: () => {
      if (!ui.isOpen()) return;
      clearTimeout(settling);
      ui.hide();
      stopCourse();
    },
    isOpen: ui.isOpen,
    move,
    confirm,
    back,
    setCourseId: (id) => {
      courseView.index = Math.max(0, courses.findIndex((c) => c.id === id));
    },
  };
}
