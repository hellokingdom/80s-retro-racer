import type { InputState } from '../types';

export interface InputCallbacks {
  onToggleAutopilot?: () => void;
  /** C: the CRT monitor effect on / off */
  onToggleScanlines?: () => void;
  /** L: bloom (glow around bright lights) on / off */
  onToggleBloom?: () => void;
  onToggleResolution?: () => void;
  onToggleMap?: () => void;
  /** K: roadside scenery bounces on the beat, or not */
  onToggleSceneryBounce?: () => void;
  /** H: full night on / off */
  onToggleNight?: () => void;
  /** U: rain on / off */
  onToggleRain?: () => void;
  /** X: antialiasing on / off */
  onToggleAntialias?: () => void;
  /** G: show / hide the biome and fork guide */
  onToggleGuide?: () => void;
  onRestart?: () => void;
  /** Menu navigation (music select): arrows / WASD, repeats while held */
  onMenu?: (direction: 'left' | 'right' | 'up' | 'down') => void;
  /** Backspace / Escape: leave the menu */
  onBack?: () => void;
  onToggleBeat?: () => void;
  /** T: tap along to the beat. Shift+T: stop the beat clock */
  onTap?: (shift: boolean) => void;
  /** N: connect Spotify / show-hide the card. Shift+N: disconnect */
  onSpotify?: (shift: boolean) => void;
}

export class InputController {
  readonly state: InputState = {
    accelerate: false,
    brake: false,
    left: false,
    right: false,
    drift: false,
  };

  private readonly pressed = new Set<string>();
  private readonly callbacks: InputCallbacks;

  constructor(callbacks: InputCallbacks = {}) {
    this.callbacks = callbacks;
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
  }

  private handleKeyDown = (event: KeyboardEvent): void => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
      event.preventDefault();
    }
    if (event.code === 'Backspace' || event.code === 'Escape') event.preventDefault();
    this.keyDown(event.code, event.shiftKey, event.repeat);
  };

  /** On-screen touch buttons: press and release a key by its code, like the keyboard does */
  press(code: string): void {
    this.keyDown(code, false, this.pressed.has(code));
  }

  release(code: string): void {
    this.pressed.delete(code);
    this.syncState();
  }

  private keyDown(code: string, shift: boolean, repeat: boolean): void {
    const event = { code, shiftKey: shift, repeat };

    const menu: Record<string, 'left' | 'right' | 'up' | 'down'> = {
      ArrowLeft: 'left',
      KeyA: 'left',
      ArrowRight: 'right',
      KeyD: 'right',
      ArrowUp: 'up',
      KeyW: 'up',
      ArrowDown: 'down',
      KeyS: 'down',
    };
    if (menu[event.code]) this.callbacks.onMenu?.(menu[event.code]);
    if ((event.code === 'Backspace' || event.code === 'Escape') && !event.repeat) {
      this.callbacks.onBack?.();
    }

    if (!event.repeat) {
      if (event.code === 'KeyP') {
        this.callbacks.onToggleAutopilot?.();
      } else if (event.code === 'KeyC') {
        this.callbacks.onToggleScanlines?.();
      } else if (event.code === 'KeyR') {
        this.callbacks.onToggleResolution?.();
      } else if (event.code === 'KeyG') {
        this.callbacks.onToggleGuide?.();
      } else if (event.code === 'KeyL') {
        this.callbacks.onToggleBloom?.();
      } else if (event.code === 'KeyK') {
        this.callbacks.onToggleSceneryBounce?.();
      } else if (event.code === 'KeyU') {
        this.callbacks.onToggleRain?.();
      } else if (event.code === 'KeyX') {
        this.callbacks.onToggleAntialias?.();
      } else if (event.code === 'KeyH') {
        this.callbacks.onToggleNight?.();
      } else if (event.code === 'KeyM') {
        this.callbacks.onToggleMap?.();
      } else if (event.code === 'Enter') {
        this.callbacks.onRestart?.();
      } else if (event.code === 'KeyB') {
        this.callbacks.onToggleBeat?.();
      } else if (event.code === 'KeyT') {
        this.callbacks.onTap?.(event.shiftKey);
      } else if (event.code === 'KeyN') {
        this.callbacks.onSpotify?.(event.shiftKey);
      }
    }

    this.pressed.add(event.code);
    this.syncState();
  }

  private handleKeyUp = (event: KeyboardEvent): void => {
    this.pressed.delete(event.code);
    this.syncState();
  };

  private handleBlur = (): void => {
    this.pressed.clear();
    this.syncState();
  };

  private syncState(): void {
    this.state.accelerate = this.pressed.has('ArrowUp') || this.pressed.has('KeyW');
    this.state.brake = this.pressed.has('ArrowDown') || this.pressed.has('KeyS');
    this.state.left = this.pressed.has('ArrowLeft') || this.pressed.has('KeyA');
    this.state.right = this.pressed.has('ArrowRight') || this.pressed.has('KeyD');
    this.state.drift =
      this.pressed.has('Space') ||
      this.pressed.has('ShiftLeft') ||
      this.pressed.has('ShiftRight');
  }

  hasDrivingInput(): boolean {
    return (
      this.state.accelerate ||
      this.state.brake ||
      this.state.left ||
      this.state.right ||
      this.state.drift
    );
  }

  destroy(): void {
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
  }
}
