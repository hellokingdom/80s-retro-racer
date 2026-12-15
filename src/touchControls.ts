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

/**
 * The HIDE / SHOW button: takes the touch controls off the screen (all but itself), for
 * playing with a controller. They hide by themselves when a controller connects and come
 * back when the last one disconnects; the button works either way.
 */
export function setUpControlsToggle(root: HTMLElement, button: HTMLElement | null): void {
  if (!button) return;
  const set = (hidden: boolean): void => {
    if (hidden) root.dataset.hidden = '';
    else delete root.dataset.hidden;
    button.textContent = hidden ? 'SHOW' : 'HIDE';
    button.setAttribute('aria-label', hidden ? 'Show touch controls' : 'Hide touch controls');
  };
  button.addEventListener('click', () => set(root.dataset.hidden === undefined));
  window.addEventListener('gamepadconnected', () => set(true));
  window.addEventListener('gamepaddisconnected', () => {
    if (!navigator.getGamepads?.().some((p) => p?.connected)) set(false);
  });
}

/**
 * Full screen on phones: asks for it on the first touch (browsers only allow it from a
 * tap), and wires up the toggle button. iPhone Safari has no full-screen API for pages;
 * there the button is hidden, and adding the game to the home screen runs it full screen.
 */
export function setUpFullscreen(button: HTMLElement | null, isTouch: () => boolean): void {
  const root = document.documentElement as HTMLElement & { webkitRequestFullscreen?: () => void };
  const doc = document as Document & { webkitFullscreenElement?: Element | null; webkitExitFullscreen?: () => void };
  const supported = Boolean(document.fullscreenEnabled || root.webkitRequestFullscreen);
  if (button) button.hidden = !supported;
  if (!supported) return;

  const isFull = (): boolean => Boolean(document.fullscreenElement ?? doc.webkitFullscreenElement);
  const enter = (): void => {
    if (isFull()) return;
    if (root.requestFullscreen) root.requestFullscreen({ navigationUI: 'hide' }).catch(() => {});
    else root.webkitRequestFullscreen?.();
  };
  const exit = (): void => {
    if (document.exitFullscreen) document.exitFullscreen().catch(() => {});
    else doc.webkitExitFullscreen?.();
  };

  button?.addEventListener('click', () => (isFull() ? exit() : enter()));
  const firstTouch = (event: PointerEvent): void => {
    if (!isTouch() || event.target === button) return;
    window.removeEventListener('pointerdown', firstTouch);
    enter();
  };
  window.addEventListener('pointerdown', firstTouch);
}
