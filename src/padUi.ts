import type { InputController } from './engine/input';

export type PadUiAction = 'toggle' | 'left' | 'right' | 'up' | 'down' | 'select' | 'back';

/**
 * Elements the controller cursor can land on: buttons and links on screen, plus anything
 * with a key code (the footer's switches and the touch buttons), except the driving pads.
 */
const TARGETS = 'button:not([disabled]), a[href], [data-code]';

/**
 * A controller cursor over the page's buttons. View opens and closes it while racing; on the
 * connect screen it's always on. The d-pad or stick moves to the nearest button that way, A
 * presses it, B (or View) closes the cursor.
 */
export class PadUi {
  private focused: HTMLElement | null = null;
  private open = false;
  /** Kept open by the game (the connect screen), not by View */
  private forced = false;

  constructor(
    private readonly input: InputController,
    /** The touch controls, shown while the cursor is open even if hidden for the controller */
    private readonly touchRoot: HTMLElement | null,
  ) {}

  get active(): boolean {
    return this.open || this.forced;
  }

  /** Keep the cursor on (the connect screen), starting on `first` if nothing is chosen */
  force(on: boolean, first?: HTMLElement | null): void {
    if (on === this.forced) return;
    this.forced = on;
    if (on) this.show(first);
    else if (!this.open) this.hide();
  }

  handle(action: PadUiAction): void {
    if (action === 'toggle' || action === 'back') {
      if (this.open) {
        this.open = false;
        if (!this.forced) this.hide();
      } else if (action === 'toggle') {
        this.open = true;
        this.show();
      }
      return;
    }
    if (!this.active) return;
    if (!this.focused || !this.isVisible(this.focused)) this.setFocus(this.candidates()[0] ?? null);
    if (action === 'select') this.press(this.focused);
    else this.move(action);
  }

  private show(first?: HTMLElement | null): void {
    if (this.touchRoot) this.touchRoot.dataset.padUi = '';
    // Showing the touch buttons changes the layout; pick a starting button after that
    requestAnimationFrame(() => {
      if (!this.active) return;
      const start = first && this.isVisible(first) ? first : this.focused && this.isVisible(this.focused) ? this.focused : null;
      this.setFocus(start ?? this.candidates()[0] ?? null);
    });
  }

  private hide(): void {
    if (this.touchRoot) delete this.touchRoot.dataset.padUi;
    this.setFocus(null);
  }

  private setFocus(el: HTMLElement | null): void {
    this.focused?.classList.remove('pad-focus');
    this.focused = el;
    el?.classList.add('pad-focus');
  }

  private press(el: HTMLElement | null): void {
    if (!el) return;
    const code = el.dataset.code;
    if (code) {
      this.input.press(code);
      this.input.release(code);
    } else {
      el.click();
    }
    // The page may have changed (e.g. the connect screen closed): stay on a visible button
    requestAnimationFrame(() => {
      if (this.active && this.focused && !this.isVisible(this.focused)) this.setFocus(this.candidates()[0] ?? null);
    });
  }

  /**
   * Moves to the nearest button that way: it must start past this one's edge, and buttons in
   * the same row (or column) come first, so right goes along the row before dropping a row.
   */
  private move(dir: 'left' | 'right' | 'up' | 'down'): void {
    const from = this.focused;
    if (!from) return;
    const a = from.getBoundingClientRect();
    const horizontal = dir === 'left' || dir === 'right';
    let best: HTMLElement | null = null;
    let bestScore = Infinity;
    for (const el of this.candidates()) {
      if (el === from) continue;
      const b = el.getBoundingClientRect();
      // Gap from this button's edge to the other's near edge, in the direction of travel
      const gap =
        dir === 'right' ? b.left - a.right : dir === 'left' ? a.left - b.right : dir === 'down' ? b.top - a.bottom : a.top - b.bottom;
      if (gap < -4) continue;
      // Sideways gap: 0 when they share a row (or column)
      const across = horizontal
        ? Math.max(0, a.top - b.bottom, b.top - a.bottom)
        : Math.max(0, a.left - b.right, b.left - a.right);
      const offset = horizontal
        ? Math.abs(a.top + a.height / 2 - (b.top + b.height / 2))
        : Math.abs(a.left + a.width / 2 - (b.left + b.width / 2));
      const score = gap + across * 10 + offset * 0.2;
      if (score < bestScore) {
        bestScore = score;
        best = el;
      }
    }
    if (best) this.setFocus(best);
  }

  private candidates(): HTMLElement[] {
    return [...document.querySelectorAll<HTMLElement>(TARGETS)].filter(
      (el) =>
        el.dataset.hold === undefined &&
        !el.closest('[hidden]') &&
        // The touch buttons are switched off over the main menu, connect, options, car and character select screens
        !el.closest(".touch-controls[data-phase='menu']") &&
        !el.closest(".touch-controls[data-phase='connect']") &&
        !el.closest(".touch-controls[data-phase='options']") &&
        !el.closest(".touch-controls[data-phase='carSelect']") &&
        !el.closest(".touch-controls[data-phase='characterSelect']") &&
        this.isVisible(el),
    );
  }

  private isVisible(el: HTMLElement): boolean {
    if (!el.isConnected) return false;
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) return false;
    if (r.bottom < 0 || r.right < 0 || r.top > innerHeight || r.left > innerWidth) return false;
    const style = getComputedStyle(el);
    return style.visibility !== 'hidden' && Number(style.opacity) > 0.05;
  }
}
