import { IS_APP } from './app';
import type { InputController } from './engine/input';

/**
 * On-screen buttons for phones and tablets. Each button carries the key code it stands
 * for (data-code), so it drives the game exactly like that key would.
 *
 * Buttons marked data-hold (steering, gas, brake, drift) stay pressed while a finger is on
 * them, and a finger can slide from one to the next (e.g. left to right) without lifting.
 * The rest act on the tap.
 */
export function bindTouchControls(root: HTMLElement, input: InputController): void {
  /** Which button each finger is holding */
  const held = new Map<number, HTMLElement>();

  const buttonAt = (x: number, y: number): HTMLElement | null => {
    const hit = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-code][data-hold]');
    return hit && root.contains(hit) ? hit : null;
  };

  const down = (button: HTMLElement): void => {
    button.classList.add('held');
    input.press(button.dataset.code!);
  };

  const up = (button: HTMLElement): void => {
    button.classList.remove('held');
    // Another finger may still be on the same button
    if (![...held.values()].includes(button)) input.release(button.dataset.code!);
  };

  root.addEventListener('pointerdown', (event) => {
    const button = (event.target as Element).closest<HTMLElement>('[data-code]');
    if (!button || !root.contains(button)) return;
    event.preventDefault();
    if (button.dataset.hold === undefined) {
      // Tap buttons: one key press
      input.press(button.dataset.code!);
      input.release(button.dataset.code!);
      return;
    }
    held.set(event.pointerId, button);
    down(button);
  });

  root.addEventListener('pointermove', (event) => {
    const current = held.get(event.pointerId);
    if (!current) return;
    const next = buttonAt(event.clientX, event.clientY);
    // Off every button: keep holding the last one, fingers wander
    if (!next || next === current) return;
    held.set(event.pointerId, next);
    up(current);
    down(next);
  });

  const lift = (event: PointerEvent): void => {
    const button = held.get(event.pointerId);
    if (!button) return;
    held.delete(event.pointerId);
    up(button);
  };
  root.addEventListener('pointerup', lift);
  root.addEventListener('pointercancel', lift);
  // Long presses shouldn't open a menu or select text
  root.addEventListener('contextmenu', (event) => event.preventDefault());
}

export interface ControlsToggleApi {
  isShown: () => boolean;
  setShown: (shown: boolean) => void;
}

/**
 * Controls visibility of on-screen controls (off by default in all browsers — desktop,
 * mobile, and tablet — until explicitly toggled ON in Options):
 * - On phones/tablets: the floating `.touch-controls` pads and utility buttons.
 * - On desktop: the bottom `.controls-bar` keyboard hints.
 */
export function setUpControlsToggle(
  root: HTMLElement | null,
  button: HTMLElement | null,
  onChange?: () => void,
): ControlsToggleApi {
  const shell = document.querySelector<HTMLElement>('.arcade-shell');
  let shown = false;
  const apply = (next: boolean): void => {
    shown = next;
    if (root) {
      if (shown) delete root.dataset.hidden;
      else root.dataset.hidden = '';
    }
    if (shell) {
      if (shown) shell.dataset.controlsVisible = '';
      else delete shell.dataset.controlsVisible;
    }
    if (button) {
      button.textContent = shown ? 'HIDE' : 'SHOW';
      button.setAttribute('aria-label', shown ? 'Hide touch controls' : 'Show touch controls');
    }
    onChange?.();
  };
  // (In the store app they start on: most players won't have a controller)
  apply(IS_APP && !navigator.getGamepads?.().some(Boolean));
  button?.addEventListener('click', () => apply(!shown));
  window.addEventListener('gamepadconnected', () => apply(false));
  return {
    isShown: () => shown,
    setShown: (next) => apply(next),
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
