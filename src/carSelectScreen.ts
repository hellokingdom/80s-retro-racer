import {
  PLAYER_CAR_PAINTS,
  type CarSpriteSet,
  type PlayerCarPaint,
} from './assets/carSprite';
import { PLAYER_CARS, type PlayerCarId } from './assets/playerCars';
import { PAL, TRIM_CYAN, ditherRect, drawEllipse, drawKey, drawPanel, makeCanvas, pixelText } from './pixelUi';

export interface CarSelectScreen {
  show: () => void;
  hide: () => void;
  isOpen: () => boolean;
  /** Next / previous paint */
  move: (delta: -1 | 1) => void;
  /** Next / previous car */
  switchCar: (delta: -1 | 1) => void;
  confirm: () => void;
  back: () => void;
}

/** Tiny WebAudio retro dashboard click / confirm sound (matches optionsScreen.ts) */
let uiAudio: AudioContext | null = null;
function playShowroomTone(freq: number, endFreq: number, duration: number, gain = 0.075): void {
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

function rgbStr(rgb: readonly [number, number, number], alpha = 1): string {
  return alpha >= 1
    ? `rgb(${rgb[0]}, ${rgb[1]}, ${rgb[2]})`
    : `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${alpha})`;
}

/** Layout of the car select window, in art pixels (the canvas is drawn at this size) */
const W = 380;
const H = 228;
const STAGE = { x: 26, y: 36, w: 328, h: 104 };
/** The car tabs, over the top of the stage */
const TAB = { y: 39, w: 96, h: 15, gap: 6 };
const DISC = { cx: 190, cy: 124, rx: 96, ry: 12 };
const PREV = { x: 6, y: 74, w: 16, h: 28 };
const NEXT = { x: W - 22, y: 74, w: 16, h: 28 };
const CHIP_W = 32;
const CHIP_H = 20;
const CHIP_GAP = 6;
const CHIP_Y = 172;
const KEY_Y = 204;
const KEY_H = 18;
const DRIVE_KEY = { x: 94, w: 92 };
const BACK_KEY = { x: 194, w: 92 };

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

/**
 * CAR SELECT as a pixel-art arcade showroom, all drawn on one canvas: the player's
 * car swinging side to side on a turntable ringed with chasing marquee lights over a
 * neon grid floor, ◀ / ▶ keys either side, the paint's name, eight paint chips and DRIVE /
 * BACK keys, with a tab for each car above it (▲ / ▼). Invisible buttons sit over the keys, tabs
 * and chips; swipe the stage to change paint.
 */
export function createCarSelectScreen(
  parent: Element,
  initialCar: PlayerCarId,
  initialPaintId: string,
  actions: {
    /** Null while the car's art is still loading */
    getSprites: (car: PlayerCarId, paint: PlayerCarPaint) => CarSpriteSet | null;
    onSelect: (car: PlayerCarId, paint: PlayerCarPaint) => void;
    onConfirm: (car: PlayerCarId, paint: PlayerCarPaint) => void;
    onBack: () => void;
    isSfxEnabled: () => boolean;
  },
): CarSelectScreen {
  const paints = PLAYER_CAR_PAINTS;
  let selectedIdx = Math.max(0, paints.findIndex((p) => p.id === initialPaintId));
  let carIdx = Math.max(0, PLAYER_CARS.findIndex((c) => c.id === initialCar));
  let rafId = 0;
  let shownAt = 0;
  let switchFlash = 0;
  let switchDir = 0;
  let wheelTick = 0;
  let activeSet: CarSpriteSet | null = null;

  const overlay = el('div', 'car-select-overlay');
  overlay.hidden = true;
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-label', 'Select Car');

  const dash = el('div', 'car-dash');
  const canvas = makeCanvas(W, H);
  canvas.className = 'pixel-window';
  const g = canvas.getContext('2d')!;
  dash.appendChild(canvas);

  const stageHit = el('div', 'car-stage-hit');
  place(stageHit, STAGE.x, STAGE.y, STAGE.w, STAGE.h);
  dash.appendChild(stageHit);

  const tabX = (idx: number): number =>
    Math.round((W - (PLAYER_CARS.length * (TAB.w + TAB.gap) - TAB.gap)) / 2) + idx * (TAB.w + TAB.gap);

  const tabBtns: HTMLButtonElement[] = PLAYER_CARS.map((car, idx) => {
    const btn = hitButton(car.name);
    btn.setAttribute('role', 'radio');
    place(btn, tabX(idx), TAB.y, TAB.w, TAB.h);
    btn.addEventListener('click', () => {
      selectCar(idx);
      btn.blur();
    });
    dash.appendChild(btn);
    return btn;
  });

  const chipX = (idx: number): number =>
    Math.round((W - (paints.length * CHIP_W + (paints.length - 1) * CHIP_GAP)) / 2) + idx * (CHIP_W + CHIP_GAP);

  const swatchBtns: HTMLButtonElement[] = paints.map((paint, idx) => {
    const btn = hitButton(paint.name);
    btn.setAttribute('role', 'radio');
    btn.title = paint.name;
    place(btn, chipX(idx), CHIP_Y, CHIP_W, CHIP_H);
    btn.addEventListener('click', () => {
      selectIndex(idx, true);
      btn.blur();
    });
    dash.appendChild(btn);
    return btn;
  });

  const prevHit = hitButton('Previous car color');
  place(prevHit, PREV.x, PREV.y, PREV.w, PREV.h);
  const nextHit = hitButton('Next car color');
  place(nextHit, NEXT.x, NEXT.y, NEXT.w, NEXT.h);
  const confirmHit = hitButton('Drive this car');
  place(confirmHit, DRIVE_KEY.x, KEY_Y, DRIVE_KEY.w, KEY_H);
  const backHit = hitButton('Back');
  place(backHit, BACK_KEY.x, KEY_Y, BACK_KEY.w, KEY_H);

  dash.append(prevHit, nextHit, confirmHit, backHit);
  overlay.appendChild(dash);
  parent.appendChild(overlay);

  const sound = (kind: 'move' | 'confirm' | 'back'): void => {
    if (!actions.isSfxEnabled()) return;
    if (kind === 'move') playShowroomTone(520, 640, 0.045, 0.055);
    else if (kind === 'confirm') playShowroomTone(523, 1046, 0.12, 0.08);
    else playShowroomTone(380, 220, 0.09, 0.06);
  };

  const syncUi = (): void => {
    const paint = paints[selectedIdx];
    activeSet = actions.getSprites(PLAYER_CARS[carIdx].id, paint);
    tabBtns.forEach((btn, idx) => {
      btn.setAttribute('aria-checked', String(idx === carIdx));
    });
    swatchBtns.forEach((btn, idx) => {
      btn.setAttribute('aria-checked', String(idx === selectedIdx));
    });
  };

  const selectIndex = (idx: number, withSound: boolean): void => {
    const next = ((idx % paints.length) + paints.length) % paints.length;
    if (next !== selectedIdx) {
      switchFlash = 1;
      switchDir = idx > selectedIdx ? 1 : -1;
    }
    selectedIdx = next;
    syncUi();
    actions.onSelect(PLAYER_CARS[carIdx].id, paints[selectedIdx]);
    if (withSound) sound('move');
  };

  const selectCar = (idx: number): void => {
    const next = (idx + PLAYER_CARS.length) % PLAYER_CARS.length;
    if (next === carIdx) return;
    switchFlash = 1;
    switchDir = next > carIdx ? 1 : -1;
    carIdx = next;
    syncUi();
    actions.onSelect(PLAYER_CARS[carIdx].id, paints[selectedIdx]);
    sound('move');
  };

  prevHit.addEventListener('click', () => {
    selectIndex(selectedIdx - 1, true);
    prevHit.blur();
  });
  nextHit.addEventListener('click', () => {
    selectIndex(selectedIdx + 1, true);
    nextHit.blur();
  });
  confirmHit.addEventListener('click', () => {
    sound('confirm');
    confirmHit.blur();
    actions.onConfirm(PLAYER_CARS[carIdx].id, paints[selectedIdx]);
  });
  backHit.addEventListener('click', () => {
    sound('back');
    backHit.blur();
    actions.onBack();
  });

  // Touch swipe across the showroom stage
  let swipeStartX: number | null = null;
  stageHit.addEventListener('pointerdown', (e) => {
    swipeStartX = e.clientX;
  });
  stageHit.addEventListener('pointerup', (e) => {
    if (swipeStartX === null) return;
    const dx = e.clientX - swipeStartX;
    swipeStartX = null;
    if (Math.abs(dx) > 32) selectIndex(selectedIdx + (dx < 0 ? 1 : -1), true);
  });
  stageHit.addEventListener('pointercancel', () => {
    swipeStartX = null;
  });

  /** The showroom stage: night sky, neon grid floor, turntable with marquee lights, the car */
  const drawStage = (t: number): void => {
    const { x: sx, y: sy, w: sw, h: sh } = STAGE;
    const paint = paints[selectedIdx];
    const horizon = sy + 46;
    // Back wall: dark bands, a spotlight of the paint colour dithered over it
    const bands = ['#0d0624', '#120830', '#180a3c', '#1f0d48'];
    bands.forEach((c, i) => {
      g.fillStyle = c;
      g.fillRect(sx, sy + Math.round((i * (horizon - sy)) / bands.length), sw, Math.ceil((horizon - sy) / bands.length));
    });
    // Spotlight cone from the ceiling, tinted with the paint
    const cone = rgbStr(paint.mid, 0.22 + switchFlash * 0.3);
    for (let y = sy; y < DISC.cy; y++) {
      const half = Math.round(14 + ((y - sy) / (DISC.cy - sy)) * (DISC.rx - 14));
      ditherRect(g, DISC.cx - half, y, half * 2, 1, cone);
    }
    // Floor and its neon grid
    g.fillStyle = '#160a34';
    g.fillRect(sx, horizon, sw, sy + sh - horizon);
    g.fillStyle = PAL.pink;
    g.fillRect(sx, horizon, sw, 1);
    g.fillStyle = 'rgba(255, 42, 133, 0.55)';
    for (let i = 1; i <= 6; i++) {
      const y = horizon + Math.round(Math.pow(i / 6, 1.7) * (sy + sh - horizon));
      g.fillRect(sx, y, sw, 1);
    }
    g.fillStyle = 'rgba(44, 246, 255, 0.4)';
    for (let k = -8; k <= 8; k++) {
      for (let y = horizon + 1; y < sy + sh; y++) {
        const f = (y - horizon) / (sy + sh - horizon);
        const x = Math.round(DISC.cx + k * (12 + f * 46));
        if (x >= sx && x < sx + sw) g.fillRect(x, y, 1, 1);
      }
    }

    // Turntable: side, top, rim and chasing marquee bulbs
    drawEllipse(g, DISC.cx, DISC.cy + 3, DISC.rx, DISC.ry, PAL.ink);
    drawEllipse(g, DISC.cx, DISC.cy + 2, DISC.rx, DISC.ry, '#22123f');
    drawEllipse(g, DISC.cx, DISC.cy, DISC.rx, DISC.ry, '#3a2470');
    drawEllipse(g, DISC.cx, DISC.cy, DISC.rx - 4, DISC.ry - 2, '#2b1757');
    const bulbs = 22;
    const chase = Math.floor(t * 8);
    for (let i = 0; i < bulbs; i++) {
      const a = (i / bulbs) * Math.PI * 2;
      const bx = Math.round(DISC.cx + Math.cos(a) * (DISC.rx - 2));
      const by = Math.round(DISC.cy + 1 + Math.sin(a) * (DISC.ry - 1));
      g.fillStyle = (i + chase) % 3 === 0 ? PAL.gold : (i + chase) % 3 === 1 ? PAL.pink : '#5a2a6a';
      g.fillRect(bx - 1, by, 2, 1);
    }

    // The car, swinging side to side through its yaw frames
    activeSet ??= actions.getSprites(PLAYER_CARS[carIdx].id, paint);
    if (!activeSet) return;
    const yawNorm = Math.sin(t * 0.88) * 0.88;
    const count = activeSet.count;
    const frameIdx = Math.max(0, Math.min(count - 1, Math.round(((yawNorm + 1) / 2) * (count - 1))));
    const carFrame = activeSet.frames[frameIdx][Math.floor(wheelTick) % 2];
    const scale = 0.5;
    const dw = Math.round(carFrame.width * scale);
    const dh = Math.round(carFrame.height * scale);
    const slideIn = Math.round(switchDir * switchFlash * switchFlash * -40);
    const dx = Math.round(DISC.cx - dw / 2) + slideIn;
    const dy = Math.round(DISC.cy - dh * 0.78);
    drawEllipse(g, DISC.cx + slideIn, DISC.cy, 58, 6, 'rgba(6, 2, 16, 0.55)');
    g.save();
    g.beginPath();
    g.rect(sx, sy, sw, sh);
    g.clip();
    g.imageSmoothingEnabled = true;
    g.drawImage(carFrame, dx, dy, dw, dh);
    g.imageSmoothingEnabled = false;
    g.restore();
  };

  const draw = (now: number): void => {
    const t = Math.max(0, (now - shownAt) / 1000);
    switchFlash = Math.max(0, switchFlash - 0.06);
    wheelTick += 0.13;
    const paint = paints[selectedIdx];
    const blink = Math.floor(t * 3) % 2 === 0;

    g.clearRect(0, 0, W, H);
    drawPanel(g, 0, 0, W, H, { trim: TRIM_CYAN, fill: 'rgba(16, 8, 40, 0.92)', scanlines: true });
    pixelText(g, 'CAR SELECT', W / 2, 9, 'gold', 2, 'center');
    pixelText(g, `${String(selectedIdx + 1).padStart(2, '0')}/${String(paints.length).padStart(2, '0')}`, W - 14, 14, 'cyan', 1, 'right');
    g.fillStyle = PAL.pink;
    g.fillRect(14, 31, W - 28, 1);

    // Stage, framed in black
    g.fillStyle = PAL.ink;
    g.fillRect(STAGE.x - 1, STAGE.y - 1, STAGE.w + 2, STAGE.h + 2);
    drawStage(t);

    // A tab for each car
    PLAYER_CARS.forEach((car, idx) => {
      const lit = idx === carIdx;
      drawKey(g, tabX(idx), TAB.y, TAB.w, TAB.h, lit);
      pixelText(g, car.name, tabX(idx) + TAB.w / 2, TAB.y + 4, lit ? 'white' : 'cyan', 1, 'center');
    });
    pixelText(g, '▲', tabX(0) - 12, TAB.y + 4, 'gold', 1, 'center');
    pixelText(g, '▼', tabX(PLAYER_CARS.length) - TAB.gap + 12, TAB.y + 4, 'gold', 1, 'center');

    // ◀ / ▶ keys either side of the stage
    for (const [key, glyph, dir] of [[PREV, '◀', -1], [NEXT, '▶', 1]] as const) {
      const lit = switchFlash > 0.4 && switchDir === dir;
      drawKey(g, key.x, key.y, key.w, key.h, lit);
      pixelText(g, glyph, key.x + key.w / 2, key.y + key.h / 2 - 4, lit ? 'white' : 'gold', 1, 'center');
    }

    // Paint name and tagline
    pixelText(g, paint.name, W / 2, 146, 'gold', 1, 'center');
    pixelText(g, paint.tagline, W / 2, 158, 'cyan', 1, 'center');

    // Paint chips: shadow, body and highlight rows, the chosen one in a blinking gold frame
    paints.forEach((p, idx) => {
      const x = chipX(idx);
      const y = CHIP_Y;
      const sel = idx === selectedIdx;
      g.fillStyle = PAL.ink;
      g.fillRect(x, y, CHIP_W, CHIP_H);
      g.fillStyle = rgbStr(p.mid);
      g.fillRect(x + 1, y + 1, CHIP_W - 2, CHIP_H - 2);
      g.fillStyle = rgbStr(p.highlight);
      g.fillRect(x + 1, y + 1, CHIP_W - 2, 4);
      ditherRect(g, x + 1, y + 5, CHIP_W - 2, 2, rgbStr(p.highlight));
      g.fillStyle = rgbStr(p.shadow);
      g.fillRect(x + 1, y + CHIP_H - 5, CHIP_W - 2, 4);
      ditherRect(g, x + 1, y + CHIP_H - 7, CHIP_W - 2, 2, rgbStr(p.shadow));
      if (sel) {
        const c = blink ? PAL.gold : PAL.white;
        g.fillStyle = c;
        g.fillRect(x - 2, y - 2, CHIP_W + 4, 1);
        g.fillRect(x - 2, y + CHIP_H + 1, CHIP_W + 4, 1);
        g.fillRect(x - 2, y - 2, 1, CHIP_H + 4);
        g.fillRect(x + CHIP_W + 1, y - 2, 1, CHIP_H + 4);
      }
    });

    drawKey(g, DRIVE_KEY.x, KEY_Y, DRIVE_KEY.w, KEY_H, false);
    drawKey(g, BACK_KEY.x, KEY_Y, BACK_KEY.w, KEY_H, false);
    pixelText(g, 'ENTER  DRIVE', DRIVE_KEY.x + DRIVE_KEY.w / 2, KEY_Y + 5, 'gold', 1, 'center');
    pixelText(g, 'ESC  BACK', BACK_KEY.x + BACK_KEY.w / 2, KEY_Y + 5, 'cyan', 1, 'center');

    rafId = requestAnimationFrame(draw);
  };

  const startLoop = (): void => {
    if (rafId) cancelAnimationFrame(rafId);
    shownAt = performance.now();
    rafId = requestAnimationFrame(draw);
  };

  const stopLoop = (): void => {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
  };

  syncUi();

  return {
    show: () => {
      syncUi();
      overlay.hidden = false;
      startLoop();
    },
    hide: () => {
      overlay.hidden = true;
      stopLoop();
    },
    isOpen: () => !overlay.hidden,
    move: (delta) => selectIndex(selectedIdx + delta, true),
    switchCar: (delta) => selectCar(carIdx + delta),
    confirm: () => {
      sound('confirm');
      actions.onConfirm(PLAYER_CARS[carIdx].id, paints[selectedIdx]);
    },
    back: () => {
      sound('back');
      actions.onBack();
    },
  };
}
