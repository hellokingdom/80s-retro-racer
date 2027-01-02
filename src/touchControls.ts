import { IS_APP } from './app';
import type { InputController } from './engine/input';

/**
 * What the touch controls are showing: the driving controls, a few buttons for the pause,
 * finish and music screens, or nothing (menus have their own buttons to tap).
 */
export type TouchMode = '' | 'drive' | 'pause' | 'finish' | 'select';

/** Thumb this close to the middle of the wheel (share of full lock) goes straight on */
const STEER_DEAD = 0.12;

/**
 * Driving by touch on phones and tablets. The gas is automatic, so there are two things to do,
 * each with half the screen so you never need to look for a button:
 * - left half: steer, by how far the thumb is from the middle of the wheel. Sliding is
 *   smooth, and tapping either end is full lock.
 * - right half: hold to drift, let go to boost.
 * The small buttons each carry the key code they stand for (data-code) and act on the tap.
 */
export class TouchControls {
  private mode: TouchMode = '';
  /** The finger on each half */
  private readonly fingers: Record<'steer' | 'drift', number | null> = { steer: null, drift: null };
  private steer = 0;
  private charge = -1;
  private ready = false;
  private readonly wheel: HTMLElement;
  private readonly knob: HTMLElement;
  private readonly driftButton: HTMLElement;
  private readonly driftLabel: HTMLElement;

  constructor(
    private readonly root: HTMLElement,
    private readonly input: InputController,
  ) {
    this.wheel = root.querySelector<HTMLElement>('.touch-wheel')!;
    this.knob = root.querySelector<HTMLElement>('.touch-knob')!;
    this.driftButton = root.querySelector<HTMLElement>('.touch-drift')!;
    this.driftLabel = this.driftButton.querySelector('span')!;

    root.addEventListener('pointerdown', (event) => {
      const target = event.target as Element;
      const button = target.closest<HTMLElement>('[data-code]');
      const zone = target.closest<HTMLElement>('[data-zone]')?.dataset.zone as 'steer' | 'drift' | undefined;
      if (!button && !zone) return;
      event.preventDefault();
      if (button) {
        input.press(button.dataset.code!);
        input.release(button.dataset.code!);
      } else if (zone && this.fingers[zone] === null) {
        this.fingers[zone] = event.pointerId;
        if (zone === 'steer') this.steerTo(event.clientX);
        this.send();
      }
    });
    window.addEventListener('pointermove', (event) => {
      if (event.pointerId !== this.fingers.steer) return;
      this.steerTo(event.clientX);
      this.send();
    });
    const lift = (event: PointerEvent): void => {
      if (event.pointerId === this.fingers.steer) {
        this.fingers.steer = null;
        this.steer = 0;
      } else if (event.pointerId === this.fingers.drift) {
        this.fingers.drift = null;
      } else return;
      this.send();
    };
    window.addEventListener('pointerup', lift);
    window.addEventListener('pointercancel', lift);
    // Long presses shouldn't open a menu or select text
    root.addEventListener('contextmenu', (event) => event.preventDefault());
  }

  setMode(mode: TouchMode): void {
    if (mode === this.mode) return;
    this.mode = mode;
    this.root.dataset.mode = mode;
    // (Hidden controls never hear the finger lift)
    this.fingers.steer = this.fingers.drift = null;
    this.steer = 0;
    this.send();
  }

  /** Fills the ring round DRIFT as the boost charges (0..1), and says when letting go will boost */
  setCharge(charge: number, ready: boolean): void {
    const step = Math.round(charge * 50) / 50;
    if (step !== this.charge) {
      this.charge = step;
      this.driftButton.style.setProperty('--charge', String(step));
    }
    if (ready !== this.ready) {
      this.ready = ready;
      this.driftButton.classList.toggle('ready', ready);
      this.driftLabel.textContent = ready ? 'LET GO' : 'DRIFT';
    }
  }

  private steerTo(x: number): void {
    const r = this.wheel.getBoundingClientRect();
    const pos = Math.max(-1, Math.min(1, (x - (r.left + r.width / 2)) / (r.width * 0.36)));
    this.steer = Math.abs(pos) < STEER_DEAD ? 0 : (pos - Math.sign(pos) * STEER_DEAD) / (1 - STEER_DEAD);
  }

  private send(): void {
    const drift = this.fingers.drift !== null;
    this.knob.style.transform = `translateX(${this.steer * 130}%)`;
    this.wheel.classList.toggle('held', this.fingers.steer !== null);
    this.driftButton.classList.toggle('held', drift);
    this.input.setTouch(this.steer, drift);
  }
}

export interface ControlsToggleApi {
  isShown: () => boolean;
  setShown: (shown: boolean) => void;
}

/**
 * The ON SCREEN CONTROLS option, remembered between visits:
 * - On phones/tablets (on to begin with): the driving controls, while racing without a controller.
 * - On desktop (off to begin with): the bottom `.controls-bar` keyboard hints.
 */
export function setUpControlsToggle(isTouch: boolean, onChange?: () => void): ControlsToggleApi {
  const shell = document.querySelector<HTMLElement>('.arcade-shell');
  const saved = localStorage.getItem('beatRacer.onScreenControls');
  let shown = saved === null ? isTouch : saved === '1';
  const apply = (): void => {
    shell?.toggleAttribute('data-controls-visible', shown);
  };
  apply();
  return {
    isShown: () => shown,
    setShown: (next) => {
      shown = next;
      localStorage.setItem('beatRacer.onScreenControls', next ? '1' : '0');
      apply();
      onChange?.();
    },
  };
}

export interface FullscreenApi {
  supported: boolean;
  isFullscreen: () => boolean;
  setFullscreen: (on: boolean) => void;
}

/** True when running as the installed app with the browser's UI already gone */
export function isInstalledFullscreen(): boolean {
  return matchMedia('(display-mode: fullscreen)').matches;
}

/**
 * Full screen on phones and desktop browsers: asks for it on the first touch on mobile,
 * wires up the toggle button, and exposes a clean API for the Options screen. The installed
 * app opens full screen already (see the manifest), so there's no button or first-touch
 * request there.
 */
export function setUpFullscreen(
  button: HTMLElement | null,
  isTouch: () => boolean,
  onChange?: () => void,
): FullscreenApi {
  const root = document.documentElement as HTMLElement & { webkitRequestFullscreen?: () => void };
  const doc = document as Document & { webkitFullscreenElement?: Element | null; webkitExitFullscreen?: () => void };
  const supported =
    !IS_APP && !isInstalledFullscreen() && Boolean(document.fullscreenEnabled || root.webkitRequestFullscreen);
  if (button) button.hidden = !supported;
  const isFull = (): boolean => Boolean(document.fullscreenElement ?? doc.webkitFullscreenElement);
  if (!supported) {
    return { supported: false, isFullscreen: () => false, setFullscreen: () => {} };
  }

  const enter = (): void => {
    if (isFull()) return;
    const lockLandscape = (): void => {
      if (!isTouch()) return;
      const ori = screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> };
      ori?.lock?.('landscape')?.catch(() => {});
    };
    if (root.requestFullscreen) {
      root.requestFullscreen({ navigationUI: 'hide' }).then(lockLandscape).catch(() => {});
    } else {
      root.webkitRequestFullscreen?.();
      lockLandscape();
    }
  };
  const exit = (): void => {
    if (!isFull()) return;
    if (document.exitFullscreen) document.exitFullscreen().catch(() => {});
    else doc.webkitExitFullscreen?.();
  };

  button?.addEventListener('click', () => (isFull() ? exit() : enter()));
  document.addEventListener('fullscreenchange', () => onChange?.());
  document.addEventListener('webkitfullscreenchange', () => onChange?.());
  const firstTouch = (event: PointerEvent): void => {
    if (!isTouch() || event.target === button) return;
    window.removeEventListener('pointerdown', firstTouch);
    enter();
  };
  window.addEventListener('pointerdown', firstTouch);
  return {
    supported: true,
    isFullscreen: isFull,
    setFullscreen: (on) => (on ? enter() : exit()),
  };
}
