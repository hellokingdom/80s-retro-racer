import { PLAYER_CAR_PAINTS, type PlayerCarPaint } from './assets/carSprite';
import { PLAYER_CARS, type PlayerCarId } from './assets/playerCars';
import { SCREEN_HEIGHT, SCREEN_WIDTH } from './engine/constants';
import { type Rect, carSelectLayout } from './menu/carSelect';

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

/**
 * CAR SELECT's controls. The screen itself is drawn by menu/carSelect.ts; over it go invisible
 * buttons for the cars, the colours, DRIVE and BACK, and a swipe across the car changes it.
 */
export function createCarSelectScreen(
  parent: Element,
  initialCar: PlayerCarId,
  initialPaintId: string,
  actions: {
    onSelect: (car: PlayerCarId, paint: PlayerCarPaint) => void;
    onConfirm: (car: PlayerCarId, paint: PlayerCarPaint) => void;
    onBack: () => void;
    isSfxEnabled: () => boolean;
  },
): CarSelectScreen {
  const paints = PLAYER_CAR_PAINTS;
  let paintIdx = Math.max(0, paints.findIndex((p) => p.id === initialPaintId));
  let carIdx = Math.max(0, PLAYER_CARS.findIndex((c) => c.id === initialCar));

  const overlay = document.createElement('div');
  overlay.className = 'car-select-overlay';
  overlay.hidden = true;
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-label', 'Select Car');
  parent.appendChild(overlay);

  const sound = (kind: 'move' | 'confirm' | 'back'): void => {
    if (!actions.isSfxEnabled()) return;
    if (kind === 'move') playShowroomTone(520, 640, 0.045, 0.055);
    else if (kind === 'confirm') playShowroomTone(523, 1046, 0.12, 0.08);
    else playShowroomTone(380, 220, 0.09, 0.06);
  };
  const confirm = (): void => {
    sound('confirm');
    actions.onConfirm(PLAYER_CARS[carIdx].id, paints[paintIdx]);
  };
  const back = (): void => {
    sound('back');
    actions.onBack();
  };

  const button = (label: string, press: () => void): HTMLButtonElement => {
    const btn = document.createElement('button');
    btn.className = 'pixel-hit';
    btn.type = 'button';
    btn.setAttribute('aria-label', label);
    btn.addEventListener('click', () => {
      press();
      btn.blur();
    });
    overlay.appendChild(btn);
    return btn;
  };

  const stage = document.createElement('div');
  stage.className = 'car-stage-hit';
  overlay.appendChild(stage);
  const carBtns = PLAYER_CARS.map((car, i) => button(car.name, () => selectCar(i)));
  const paintBtns = paints.map((paint, i) => button(paint.name, () => selectPaint(i)));
  for (const btn of [...carBtns, ...paintBtns]) btn.setAttribute('role', 'radio');
  const driveBtn = button('Drive this car', confirm);
  const backBtn = button('Back', back);

  const sync = (): void => {
    carBtns.forEach((btn, i) => btn.setAttribute('aria-checked', String(i === carIdx)));
    paintBtns.forEach((btn, i) => btn.setAttribute('aria-checked', String(i === paintIdx)));
  };
  const selectPaint = (idx: number): void => {
    const next = (idx + paints.length) % paints.length;
    if (next === paintIdx) return;
    paintIdx = next;
    sync();
    actions.onSelect(PLAYER_CARS[carIdx].id, paints[paintIdx]);
    sound('move');
  };
  const selectCar = (idx: number): void => {
    const next = (idx + PLAYER_CARS.length) % PLAYER_CARS.length;
    if (next === carIdx) return;
    carIdx = next;
    sync();
    actions.onSelect(PLAYER_CARS[carIdx].id, paints[paintIdx]);
    sound('move');
  };

  let swipeFrom: number | null = null;
  stage.addEventListener('pointerdown', (e) => {
    swipeFrom = e.clientX;
  });
  stage.addEventListener('pointerup', (e) => {
    if (swipeFrom === null) return;
    const dx = e.clientX - swipeFrom;
    swipeFrom = null;
    if (Math.abs(dx) > 32) selectCar(carIdx + (dx < 0 ? 1 : -1));
  });
  stage.addEventListener('pointercancel', () => {
    swipeFrom = null;
  });

  /** Puts the buttons over what's drawn, for the screen's shape now */
  const layOut = (): void => {
    const at = carSelectLayout();
    const place = (node: HTMLElement, r: Rect, grow = 0): void => {
      node.style.left = `${((r.x - grow) / SCREEN_WIDTH) * 100}%`;
      node.style.top = `${((r.y - grow) / SCREEN_HEIGHT) * 100}%`;
      node.style.width = `${((r.w + grow * 2) / SCREEN_WIDTH) * 100}%`;
      node.style.height = `${((r.h + grow * 2) / SCREEN_HEIGHT) * 100}%`;
    };
    place(stage, at.stage);
    carBtns.forEach((btn, i) => place(btn, at.cards[i]));
    // (A little bigger than they look, for fingers)
    paintBtns.forEach((btn, i) => place(btn, at.swatches[i], 3.5));
    place(driveBtn, at.drive);
    place(backBtn, at.back);
  };
  new ResizeObserver(() => {
    // (Once the game has worked out its new width)
    if (!overlay.hidden) requestAnimationFrame(layOut);
  }).observe(overlay);

  sync();
  return {
    show: () => {
      sync();
      overlay.hidden = false;
      layOut();
    },
    hide: () => {
      overlay.hidden = true;
    },
    isOpen: () => !overlay.hidden,
    move: (delta) => selectPaint(paintIdx + delta),
    switchCar: (delta) => selectCar(carIdx + delta),
    confirm,
    back,
  };
}
