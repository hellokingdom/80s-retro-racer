import { SCREEN_HEIGHT, SCREEN_WIDTH } from './engine/constants';

export type MainMenuAction = 'start' | 'options' | 'carSelect';

export const MAIN_MENU_ITEMS: ReadonlyArray<{ id: MainMenuAction; label: string }> = [
  { id: 'start', label: 'START' },
  { id: 'options', label: 'OPTIONS' },
  { id: 'carSelect', label: 'CAR SELECT' },
];

/** Dimensions & placement of mainMenuDash.webp (760×401) centered in the 540px-tall viewport */
export const MENU_DASH_W = 760;
export const MENU_DASH_H = 401;
export const MENU_DASH_Y = 74;

/** Inner recessed carbon-fiber screen bay of mainMenuDash.webp: 3 tactile dashboard rows */
export const MENU_BTN_W = 472;
export const MENU_BTN_H = 54;
export const MENU_BTN_GAP = 14;
export const MENU_LIST_TOP = MENU_DASH_Y + 141;

export interface MenuRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Exact logical PixiJS rect for menu row `index` inside the dashboard's carbon-fiber bay */
export function mainMenuItemRect(index: number, screenWidth = SCREEN_WIDTH): MenuRect {
  return {
    x: Math.round((screenWidth - MENU_BTN_W) / 2),
    y: MENU_LIST_TOP + index * (MENU_BTN_H + MENU_BTN_GAP),
    w: MENU_BTN_W,
    h: MENU_BTN_H,
  };
}

/** Hit-tests a client pointer event against the 4 dashboard rows inside mainMenuDash */
export function hitTestMainMenu(
  canvas: HTMLCanvasElement,
  clientX: number,
  clientY: number,
): number {
  const rect = canvas.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return -1;
  const gx = ((clientX - rect.left) / rect.width) * SCREEN_WIDTH;
  const gy = ((clientY - rect.top) / rect.height) * SCREEN_HEIGHT;
  for (let i = 0; i < MAIN_MENU_ITEMS.length; i++) {
    const r = mainMenuItemRect(i, SCREEN_WIDTH);
    if (gx >= r.x && gx <= r.x + r.w && gy >= r.y && gy <= r.y + r.h) return i;
  }
  return -1;
}

/** Tiny WebAudio retro dashboard click / confirm sound (matches optionsScreen.ts) */
let menuAudio: AudioContext | null = null;
function playMenuTone(freq: number, endFreq: number, duration: number, gain = 0.075): void {
  try {
    const AudioCtx =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    menuAudio ??= new AudioCtx();
    if (menuAudio.state === 'suspended') void menuAudio.resume();
    const now = menuAudio.currentTime;
    const osc = menuAudio.createOscillator();
    const amp = menuAudio.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
    amp.gain.setValueAtTime(gain, now);
    amp.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(amp);
    amp.connect(menuAudio.destination);
    osc.start(now);
    osc.stop(now + duration);
  } catch {
    // Ignore audio restrictions before first user gesture
  }
}

export interface MainMenuController {
  readonly index: number;
  setIndex: (idx: number, playSound?: boolean) => void;
  move: (delta: -1 | 1) => void;
  confirm: () => void;
}

/**
 * Pure PixiJS Main Menu controller (no DOM overlay): tracks selected dashboard row,
 * plays tactile click/confirm tones, and dispatches START / OPTIONS / CAR SELECT.
 */
export function createMainMenuController(actions: {
  onSelect: (action: MainMenuAction) => void;
  isSfxEnabled: () => boolean;
}): MainMenuController {
  let selected = 0;
  const sound = (kind: 'move' | 'confirm'): void => {
    if (!actions.isSfxEnabled()) return;
    if (kind === 'move') playMenuTone(520, 620, 0.045, 0.05);
    else playMenuTone(523, 1046, 0.12, 0.08);
  };

  return {
    get index(): number {
      return selected;
    },
    setIndex: (idx, playSound = false) => {
      const next = ((idx % MAIN_MENU_ITEMS.length) + MAIN_MENU_ITEMS.length) % MAIN_MENU_ITEMS.length;
      if (next !== selected) {
        selected = next;
        if (playSound) sound('move');
      }
    },
    move: (delta) => {
      selected = (selected + delta + MAIN_MENU_ITEMS.length) % MAIN_MENU_ITEMS.length;
      sound('move');
    },
    confirm: () => {
      sound('confirm');
      actions.onSelect(MAIN_MENU_ITEMS[selected].id);
    },
  };
}
