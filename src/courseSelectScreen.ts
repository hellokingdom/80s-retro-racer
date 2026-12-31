import type { BackdropId, BackdropSet } from './assets/backdrops';
import {
  ARCADE_COURSES,
  arcadeCourseKm,
  arcadeCourseSegments,
  loadCourseRecords,
  type ArcadeCourseDef,
  type CourseRecord,
} from './engine/arcadeCourses';
import {
  PAL,
  TRIM_CYAN,
  ditherRect,
  drawKey,
  drawPanel,
  makeCanvas,
  pixelText,
  pixelTextWidth,
} from './pixelUi';

export interface CourseSelectScreen {
  show: () => void;
  hide: () => void;
  isOpen: () => boolean;
  move: (delta: -1 | 1) => void;
  confirm: () => void;
  back: () => void;
  setCourseId: (id: string) => void;
  refreshRecords: () => void;
}

/** Tiny WebAudio retro dashboard click / confirm sound (matches carSelectScreen.ts) */
let uiAudio: AudioContext | null = null;
function playCourseTone(freq: number, endFreq: number, duration: number, gain = 0.075): void {
  try {
    const AudioCtx =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    uiAudio ??= new AudioCtx();
    if (uiAudio.state === 'suspended') void uiAudio.resume();
    const now = uiAudio.currentTime;
    const osc = uiAudio.createOscillator();
    const amp = uiAudio.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
    amp.gain.setValueAtTime(gain, now);
    amp.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(amp);
    amp.connect(uiAudio.destination);
    osc.start(now);
    osc.stop(now + duration);
  } catch {
    // Ignore audio restrictions before first user gesture
  }
}

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

/** Layout of the Course Select arcade window in 2x art pixels */
const W = 420;
const H = 264;
const STAGE = { x: 24, y: 31, w: 372, h: 118 };
const PREV = { x: 5, y: 76, w: 16, h: 28 };
const NEXT = { x: W - 21, y: 76, w: 16, h: 28 };
const THUMB_W = 42;
const THUMB_H = 26;
const THUMB_GAP = 4;
const THUMB_Y = 205;
const KEY_Y = 239;
const KEY_H = 18;
const RACE_KEY = { x: 112, w: 94 };
const BACK_KEY = { x: 214, w: 94 };

function place(node: HTMLElement, x: number, y: number, w: number, h: number): void {
  node.style.left = `${(x / W) * 100}%`;
  node.style.top = `${(y / H) * 100}%`;
  node.style.width = `${(w / W) * 100}%`;
  node.style.height = `${(h / H) * 100}%`;
}

function hitButton(label: string): HTMLButtonElement {
  const btn = el('button', 'pixel-hit');
  btn.type = 'button';
  btn.setAttribute('aria-label', label);
  return btn;
}

function formatBest(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  const cs = Math.floor((seconds * 100) % 100);
  return `${mins}:${String(secs).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
}

function diffColour(label: ArcadeCourseDef['difficultyLabel']): 'green' | 'cyan' | 'gold' | 'pink' | 'white' {
  switch (label) {
    case 'NOVICE':
      return 'green';
    case 'EASY':
      return 'cyan';
    case 'MEDIUM':
      return 'gold';
    case 'HARD':
      return 'gold';
    case 'EXPERT':
      return 'pink';
    case 'MASTER':
      return 'pink';
  }
}

/**
 * Draws a live animated miniature OutRun/arcade horizon vista for `course` inside `(x, y, w, h)`
 * using the game's actual parallax backdrop layers (`clouds`, `mountains`, `hills`) plus an
 * animated perspective highway strip rushing forward.
 */
function drawCoursePreview(
  g: CanvasRenderingContext2D,
  course: ArcadeCourseDef,
  backdrop: BackdropSet | undefined,
  x: number,
  y: number,
  w: number,
  h: number,
  t: number,
  mini: boolean,
): void {
  const horizonY = y + Math.round(h * (mini ? 0.62 : 0.64));
  const skyH = horizonY - y;
  const roadH = y + h - horizonY;

  g.save();
  g.beginPath();
  g.rect(x, y, w, h);
  g.clip();

  // 1. Sky gradient tuned to this course's lighting mood
  const sky = g.createLinearGradient(0, y, 0, horizonY);
  sky.addColorStop(0, course.previewSky[0]);
  sky.addColorStop(0.58, course.previewSky[1]);
  sky.addColorStop(1, course.previewSky[2]);
  g.fillStyle = sky;
  g.fillRect(x, y, w, skyH);

  // Twinkling stars on twilight/midnight courses
  if (course.lightingArc[1] >= 0.72) {
    g.fillStyle = '#fff5d8';
    const starCount = mini ? 4 : 20;
    for (let i = 0; i < starCount; i++) {
      const sx = x + ((i * 73 + 19) % Math.max(1, w - 4)) + 2;
      const sy = y + ((i * 41 + 7) % Math.max(1, Math.floor(skyH * 0.65))) + 2;
      g.fillRect(sx, sy, 1, 1);
    }
  }

  // Sun or moon disk behind the horizon mountains
  const sunX = x + Math.round(w * (mini ? 0.5 : 0.54));
  const sunR = mini ? 4 : 15;
  const sunY = horizonY - (mini ? 3 : 10);
  g.fillStyle = course.lightingArc[0] >= 0.65 ? '#d8e8ff' : '#ffe97d';
  g.beginPath();
  g.arc(sunX, sunY, sunR, 0, Math.PI * 2);
  g.fill();
  if (!mini && course.lightingArc[0] < 0.65) {
    // Classic 80s horizontal retro sun scan-cuts
    g.fillStyle = course.previewSky[2];
    for (let k = 0; k < 4; k++) {
      g.fillRect(sunX - sunR, sunY + 3 + k * 3, sunR * 2, 1);
    }
  }

  // 2. Real game parallax backdrop layers (scrolling smoothly on the hero stage)
  if (backdrop) {
    const drawLayer = (img: HTMLCanvasElement, drawH: number, speed: number, bottomY: number): void => {
      const scale = drawH / img.height;
      const tileW = Math.max(1, Math.round(img.width * scale));
      const scroll = mini ? 0 : Math.floor((t * speed) % tileW);
      let dx = x - scroll;
      while (dx < x + w) {
        g.drawImage(img, dx, bottomY - drawH, tileW, drawH);
        dx += tileW;
      }
    };
    if (!mini) {
      drawLayer(backdrop.clouds, Math.round(skyH * 0.72), 4, horizonY - 8);
    }
    drawLayer(backdrop.mountains, Math.round(skyH * (mini ? 0.68 : 0.62)), 10, horizonY + 2);
    drawLayer(backdrop.hills, Math.round(skyH * (mini ? 0.44 : 0.36)), 20, horizonY + 2);
  }

  // 3. Perspective ground + rushing arcade highway strip
  const bands = mini ? 4 : 9;
  const phase = mini ? 0 : (t * 4.2) % 2;
  const cx = x + w * 0.5;
  for (let b = 0; b < bands; b++) {
    const f0 = b / bands;
    const f1 = (b + 1) / bands;
    // Perspective squash near horizon
    const y0 = horizonY + Math.round(f0 * f0 * roadH);
    const y1 = horizonY + Math.round(f1 * f1 * roadH);
    const bh = Math.max(1, y1 - y0);
    const alt = Math.floor(b - phase + 100) % 2 === 0;
    g.fillStyle = alt ? course.previewGround[0] : course.previewGround[1];
    g.fillRect(x, y0, w, bh);

    // Road trapezoid row
    const roadW = Math.round((mini ? 0.14 : 0.08) * w + f1 * f1 * w * (mini ? 0.76 : 0.62));
    const kerbW = Math.max(1, Math.round(roadW * 0.08));
    // Red/white kerbs
    g.fillStyle = alt ? '#ff2c52' : '#f8f6ff';
    g.fillRect(Math.round(cx - roadW * 0.5 - kerbW), y0, roadW + kerbW * 2, bh);
    // Asphalt
    g.fillStyle = alt ? '#3a324d' : '#2e2740';
    g.fillRect(Math.round(cx - roadW * 0.5), y0, roadW, bh);
    // Center dashed stripe
    if (!mini && alt && b >= 1) {
      const dashW = Math.max(1, Math.round(1 + f1 * 2));
      g.fillStyle = '#ffe96b';
      g.fillRect(Math.round(cx - dashW * 0.5), y0, dashW, bh);
    }
  }

  // Horizon shimmer line
  g.fillStyle = 'rgba(255, 255, 255, 0.25)';
  g.fillRect(x, horizonY, w, 1);

  g.restore();
}

/**
 * COURSE SELECT: a pixel-art 16-bit SEGA arcade stage selector drawn on one canvas,
 * featuring live animated parallax previews built from the game's actual biome backdrops,
 * difficulty stars, 3-act itinerary, saved personal best times/medals, and 8 mini postcard chips.
 */
export function createCourseSelectScreen(
  parent: Element,
  initialCourseId: string,
  actions: {
    getBackdrop: (id: BackdropId) => BackdropSet | undefined;
    onConfirm: (course: ArcadeCourseDef) => void;
    onBack: () => void;
    isSfxEnabled: () => boolean;
  },
): CourseSelectScreen {
  const courses = ARCADE_COURSES;
  let selectedIdx = Math.max(0, courses.findIndex((c) => c.id === initialCourseId));
  let records: Partial<Record<ArcadeCourseDef['id'], CourseRecord>> = loadCourseRecords();
  let rafId = 0;
  let switchFlash = 0;

  const overlay = el('div', 'course-select-overlay');
  overlay.hidden = true;
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-label', 'Select Arcade Course');

  const dash = el('div', 'course-dash');
  const canvas = makeCanvas(W, H);
  canvas.className = 'pixel-window';
  const g = canvas.getContext('2d')!;
  dash.appendChild(canvas);

  const stageHit = el('div', 'course-stage-hit');
  place(stageHit, STAGE.x, STAGE.y, STAGE.w, STAGE.h);
  dash.appendChild(stageHit);

  const prevBtn = hitButton('Previous course');
  const nextBtn = hitButton('Next course');
  const raceBtn = hitButton('Race selected course');
  const backBtn = hitButton('Back to main menu');
  place(prevBtn, PREV.x, PREV.y, PREV.w, PREV.h);
  place(nextBtn, NEXT.x, NEXT.y, NEXT.w, NEXT.h);
  place(raceBtn, RACE_KEY.x, KEY_Y, RACE_KEY.w, KEY_H);
  place(backBtn, BACK_KEY.x, KEY_Y, BACK_KEY.w, KEY_H);
  dash.append(prevBtn, nextBtn, raceBtn, backBtn);

  const totalThumbsW = courses.length * THUMB_W + (courses.length - 1) * THUMB_GAP;
  const thumbLeft = Math.round((W - totalThumbsW) / 2);
  const thumbBtns: HTMLButtonElement[] = [];
  courses.forEach((course, idx) => {
    const btn = hitButton(`${course.name} — ${course.difficultyLabel}`);
    place(btn, thumbLeft + idx * (THUMB_W + THUMB_GAP), THUMB_Y, THUMB_W, THUMB_H);
    btn.addEventListener('click', () => {
      if (idx === selectedIdx) confirm();
      else selectIndex(idx, true);
    });
    dash.appendChild(btn);
    thumbBtns.push(btn);
  });

  overlay.appendChild(dash);
  parent.appendChild(overlay);

  const sound = (kind: 'move' | 'confirm' | 'back'): void => {
    if (!actions.isSfxEnabled()) return;
    if (kind === 'move') playCourseTone(500, 660, 0.055, 0.055);
    else if (kind === 'confirm') playCourseTone(523, 1046, 0.13, 0.085);
    else playCourseTone(440, 260, 0.09, 0.055);
  };

  const selectIndex = (idx: number, playAudio: boolean): void => {
    const next = ((idx % courses.length) + courses.length) % courses.length;
    if (next === selectedIdx) return;
    selectedIdx = next;
    switchFlash = 1;
    if (playAudio) sound('move');
    thumbBtns.forEach((b, i) => b.setAttribute('aria-pressed', String(i === selectedIdx)));
  };

  const move = (delta: -1 | 1): void => {
    selectIndex(selectedIdx + delta, true);
  };

  const confirm = (): void => {
    sound('confirm');
    actions.onConfirm(courses[selectedIdx]);
  };

  const back = (): void => {
    sound('back');
    actions.onBack();
  };

  prevBtn.addEventListener('click', () => move(-1));
  nextBtn.addEventListener('click', () => move(1));
  raceBtn.addEventListener('click', confirm);
  backBtn.addEventListener('click', back);

  // Swipe across hero stage to flip courses (touch & mouse)
  let dragStartX: number | null = null;
  stageHit.addEventListener('pointerdown', (e) => {
    dragStartX = e.clientX;
  });
  stageHit.addEventListener('pointerup', (e) => {
    if (dragStartX === null) return;
    const dx = e.clientX - dragStartX;
    dragStartX = null;
    if (Math.abs(dx) >= 28) move(dx < 0 ? 1 : -1);
    else confirm();
  });
  stageHit.addEventListener('pointercancel', () => {
    dragStartX = null;
  });

  const draw = (now: number): void => {
    const t = now / 1000;
    const course = courses[selectedIdx];
    const rec = records[course.id];
    switchFlash = Math.max(0, switchFlash - 0.08);

    g.clearRect(0, 0, W, H);
    drawPanel(g, 0, 0, W, H, { trim: TRIM_CYAN, fill: 'rgba(14, 7, 36, 0.94)', scanlines: true });

    // Top title bar
    pixelText(g, 'COURSES', 14, 5, 'gold', 2, 'left');
    pixelText(g, 'ARCADE STAGE SELECT', W / 2 + 12, 10, 'cyan', 1, 'center');
    pixelText(
      g,
      `${String(selectedIdx + 1).padStart(2, '0')} / ${String(courses.length).padStart(2, '0')}`,
      W - 14,
      10,
      'pink',
      1,
      'right',
    );
    g.fillStyle = PAL.cyan;
    g.fillRect(10, 25, W - 20, 1);

    // Left / Right navigation keys
    const nudge = Math.floor(t * 4) % 2;
    drawKey(g, PREV.x, PREV.y, PREV.w, PREV.h, false);
    drawKey(g, NEXT.x, NEXT.y, NEXT.w, NEXT.h, false);
    pixelText(g, '<', PREV.x + PREV.w / 2 - nudge, PREV.y + 10, 'gold', 1, 'center');
    pixelText(g, '>', NEXT.x + NEXT.w / 2 + nudge, NEXT.y + 10, 'gold', 1, 'center');

    // Hero Course Postcard Viewport
    g.fillStyle = PAL.ink;
    g.fillRect(STAGE.x - 2, STAGE.y - 2, STAGE.w + 4, STAGE.h + 4);
    g.fillStyle = course.accent;
    g.fillRect(STAGE.x - 1, STAGE.y - 1, STAGE.w + 2, STAGE.h + 2);

    drawCoursePreview(
      g,
      course,
      actions.getBackdrop(course.backdrop),
      STAGE.x,
      STAGE.y,
      STAGE.w,
      STAGE.h,
      t,
      false,
    );

    // Subtle CRT scanlines + white transition flash over hero postcard
    g.fillStyle = 'rgba(8, 4, 22, 0.16)';
    for (let sy = STAGE.y + 1; sy < STAGE.y + STAGE.h; sy += 2) {
      g.fillRect(STAGE.x, sy, STAGE.w, 1);
    }
    if (switchFlash > 0.01) {
      g.fillStyle = `rgba(255, 255, 255, ${(switchFlash * 0.45).toFixed(2)})`;
      g.fillRect(STAGE.x, STAGE.y, STAGE.w, STAGE.h);
    }

    // Top-left difficulty pill + stars
    g.fillStyle = 'rgba(10, 5, 26, 0.84)';
    g.fillRect(STAGE.x + 6, STAGE.y + 6, 124, 18);
    g.fillStyle = course.accent;
    g.fillRect(STAGE.x + 6, STAGE.y + 6, 2, 18);
    pixelText(g, course.difficultyLabel, STAGE.x + 12, STAGE.y + 10, diffColour(course.difficultyLabel), 1, 'left');
    // 5 difficulty stars
    for (let st = 0; st < 5; st++) {
      const sx = STAGE.x + 78 + st * 9;
      const sy = STAGE.y + 12;
      g.fillStyle = st < course.stars ? '#ffe96b' : 'rgba(255, 255, 255, 0.22)';
      g.fillRect(sx + 2, sy, 2, 6);
      g.fillRect(sx, sy + 2, 6, 2);
      g.fillRect(sx + 1, sy + 1, 4, 4);
    }

    // Top-right personal best / medal pill
    g.fillStyle = 'rgba(10, 5, 26, 0.84)';
    g.fillRect(STAGE.x + STAGE.w - 134, STAGE.y + 6, 128, 18);
    if (rec) {
      const medalLabel = rec.medal ? rec.medal.toUpperCase() : 'CLEAR';
      const medalPal = rec.medal === 'gold' ? 'gold' : rec.medal === 'silver' ? 'white' : 'cyan';
      pixelText(g, medalLabel, STAGE.x + STAGE.w - 128, STAGE.y + 10, medalPal, 1, 'left');
      pixelText(g, formatBest(rec.bestTime), STAGE.x + STAGE.w - 10, STAGE.y + 10, 'green', 1, 'right');
    } else {
      pixelText(g, 'BEST  --:--.--', STAGE.x + STAGE.w - 10, STAGE.y + 10, 'dim', 1, 'right');
    }

    // Course Name & Subtitle banner tucked cleanly along the bottom of the hero stage (zero overlap)
    const bannerH = 38;
    const bannerTop = STAGE.y + STAGE.h - bannerH;
    g.fillStyle = 'rgba(10, 5, 28, 0.86)';
    g.fillRect(STAGE.x, bannerTop, STAGE.w, bannerH);
    ditherRect(g, STAGE.x, bannerTop - 2, STAGE.w, 2, 'rgba(10, 5, 28, 0.86)');
    pixelText(g, course.name, STAGE.x + 8, bannerTop + 4, 'white', 2, 'left');
    pixelText(g, course.subtitle, STAGE.x + 8, bannerTop + 25, 'cyan', 1, 'left');

    // Info panel below hero stage: 3-Act biome itinerary + distance / checkpoints / lighting mood
    const infoY = STAGE.y + STAGE.h + 6;
    g.fillStyle = 'rgba(24, 12, 58, 0.85)';
    g.fillRect(STAGE.x, infoY, STAGE.w, 42);
    g.fillStyle = PAL.pink;
    g.fillRect(STAGE.x, infoY, STAGE.w, 1);
    g.fillStyle = PAL.cyan;
    g.fillRect(STAGE.x, infoY + 41, STAGE.w, 1);

    let itinerary = `${course.acts[0].title} > ${course.acts[1].title} > ${course.acts[2].title}`;
    const maxItinW = STAGE.w - 64;
    if (pixelTextWidth(itinerary, 1) > maxItinW) {
      itinerary = `${course.acts[0].title}>${course.acts[1].title}>${course.acts[2].title}`;
      while (itinerary.length > 6 && pixelTextWidth(`${itinerary}..`, 1) > maxItinW) {
        itinerary = itinerary.slice(0, -1);
      }
      if (pixelTextWidth(itinerary, 1) > maxItinW) itinerary = `${itinerary}..`;
    }
    pixelText(g, 'STAGES', STAGE.x + 8, infoY + 7, 'pink', 1, 'left');
    pixelText(g, itinerary, STAGE.x + 56, infoY + 7, 'white', 1, 'left');

    const km = arcadeCourseKm(course).toFixed(1);
    const estSec = Math.round(arcadeCourseSegments(course) / 138);
    const estStr = `${Math.floor(estSec / 60)}:${String(estSec % 60).padStart(2, '0')}`;
    const lightingMood =
      course.lightingArc[0] >= 0.65
        ? 'MIDNIGHT'
        : course.lightingArc[1] >= 0.75
          ? 'DUSK TO NIGHT'
          : course.lightingArc[1] >= 0.42
            ? 'GOLDEN SUNSET'
            : 'SUNNY DAY';
    pixelText(g, `${km} KM · ~${estStr} · 2 CHECKPOINTS`, STAGE.x + 8, infoY + 24, 'gold', 1, 'left');
    pixelText(g, lightingMood, STAGE.x + STAGE.w - 8, infoY + 24, 'cyan', 1, 'right');

    // 8 Mini Course Postcard Thumbnails
    const blink = Math.floor(t * 5) % 2 === 0;
    courses.forEach((c, idx) => {
      const tx = thumbLeft + idx * (THUMB_W + THUMB_GAP);
      const ty = THUMB_Y;
      const sel = idx === selectedIdx;
      const cRec = records[c.id];
      g.fillStyle = sel ? (blink ? '#ffe96b' : c.accent) : 'rgba(130, 140, 180, 0.35)';
      g.fillRect(tx - 1, ty - 1, THUMB_W + 2, THUMB_H + 2);
      drawCoursePreview(g, c, actions.getBackdrop(c.backdrop), tx, ty, THUMB_W, THUMB_H, t, true);
      if (!sel) {
        g.fillStyle = 'rgba(10, 5, 28, 0.36)';
        g.fillRect(tx, ty, THUMB_W, THUMB_H);
      }
      // Stage number badge in bottom-left
      g.fillStyle = 'rgba(10, 5, 28, 0.85)';
      g.fillRect(tx + 1, ty + THUMB_H - 10, 12, 9);
      pixelText(g, `${idx + 1}`, tx + 7, ty + THUMB_H - 9, sel ? 'gold' : 'white', 1, 'center');
      // Cleared medal pip in top-right
      if (cRec) {
        g.fillStyle =
          cRec.medal === 'gold' ? '#ffe96b' : cRec.medal === 'silver' ? '#e8f0ff' : '#ff9b4a';
        g.fillRect(tx + THUMB_W - 6, ty + 2, 4, 4);
      }
    });

    // Bottom action keys
    drawKey(g, RACE_KEY.x, KEY_Y, RACE_KEY.w, KEY_H, true);
    drawKey(g, BACK_KEY.x, KEY_Y, BACK_KEY.w, KEY_H, false);
    pixelText(g, 'ENTER  RACE', RACE_KEY.x + RACE_KEY.w / 2, KEY_Y + 5, 'gold', 1, 'center');
    pixelText(g, 'ESC  BACK', BACK_KEY.x + BACK_KEY.w / 2, KEY_Y + 5, 'cyan', 1, 'center');
  };

  const loop = (now: number): void => {
    draw(now);
    rafId = requestAnimationFrame(loop);
  };

  return {
    show: () => {
      records = loadCourseRecords();
      overlay.hidden = false;
      thumbBtns.forEach((b, i) => b.setAttribute('aria-pressed', String(i === selectedIdx)));
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(loop);
    },
    hide: () => {
      overlay.hidden = true;
      cancelAnimationFrame(rafId);
      rafId = 0;
    },
    isOpen: () => !overlay.hidden,
    move,
    confirm,
    back,
    setCourseId: (id) => {
      const idx = courses.findIndex((c) => c.id === id);
      if (idx >= 0) selectedIdx = idx;
    },
    refreshRecords: () => {
      records = loadCourseRecords();
    },
  };
}
