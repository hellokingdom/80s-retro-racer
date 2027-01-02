import type { InputState, PadKind } from '../types';
import { padKind } from '../menu/padButtons';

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
  /** M: open / close the main menu */
  onToggleMenu?: () => void;
  /** O: open / close the options dashboard */
  onToggleOptions?: () => void;
  /** F: open / close the car selector */
  onToggleCarSelect?: () => void;
  /** Y (keyboard or controller): pause / carry on */
  onTogglePause?: () => void;
  onRestart?: () => void;
  /** Menu navigation (options & music select): arrows / WASD, repeats while held */
  onMenu?: (direction: 'left' | 'right' | 'up' | 'down') => void;
  /** Space / gamepad X: toggle selected option in a menu */
  onMenuToggle?: () => void;
  /** Backspace / Escape: leave the menu */
  onBack?: () => void;
  onToggleBeat?: () => void;
  /** T: tap along to the beat. Shift+T: stop the beat clock */
  onTap?: (shift: boolean) => void;
  /** N: connect Spotify / show-hide the card. Shift+N: disconnect */
  onSpotify?: (shift: boolean) => void;
  /** The controller's on-screen cursor: View opens / closes it; d-pad moves, A presses, B closes */
  onPadUi?: (action: 'toggle' | 'left' | 'right' | 'up' | 'down' | 'select' | 'back') => void;
}

export class InputController {
  readonly state: InputState = {
    accelerate: false,
    brake: false,
    left: false,
    right: false,
    drift: false,
    steerAxis: 0,
    throttle: 0,
  };
  /** What the controller is holding down, merged with the keyboard in syncState */
  private readonly pad = { gas: false, throttle: 0, brake: false, left: false, right: false, drift: false, steer: 0 };
  /** What the on-screen controls are holding down */
  private readonly touch = { steer: 0, drift: false };
  /** Gas held down for you (driving by touch) */
  private autoGas = false;
  /** A controller is connected (browsers only say so once one of its buttons is pressed) */
  hasGamepad = false;
  /** Whose buttons it has */
  padKind: PadKind | null = null;
  private padId = '';
  /** Controller buttons and stick directions held last poll, to spot new presses */
  private padWas: boolean[] = [];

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

  /** The on-screen driving controls: steering -1 (left) to 1 (right), and the drift button */
  setTouch(steer: number, drift: boolean): void {
    this.touch.steer = steer;
    this.touch.drift = drift;
    this.syncState();
  }

  setAutoGas(on: boolean): void {
    if (on === this.autoGas) return;
    this.autoGas = on;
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
      } else if (event.code === 'KeyY') {
        this.callbacks.onTogglePause?.();
      } else if (event.code === 'KeyC') {
        this.callbacks.onToggleScanlines?.();
      } else if (event.code === 'KeyR') {
        this.callbacks.onToggleResolution?.();
      } else if (event.code === 'KeyG') {
        this.callbacks.onToggleGuide?.();
      } else if (event.code === 'KeyO') {
        this.callbacks.onToggleOptions?.();
      } else if (event.code === 'KeyF') {
        this.callbacks.onToggleCarSelect?.();
      } else if (event.code === 'Space') {
        this.callbacks.onMenuToggle?.();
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
        this.callbacks.onToggleMenu?.();
      } else if (event.code === 'KeyB' && !event.shiftKey) {
        this.callbacks.onToggleMap?.();
      } else if (event.code === 'Enter') {
        this.callbacks.onRestart?.();
      } else if (event.code === 'KeyV' || (event.code === 'KeyB' && event.shiftKey)) {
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
    const pad = this.pad;
    const keyGas = this.pressed.has('ArrowUp') || this.pressed.has('KeyW');
    this.state.accelerate = keyGas || pad.gas || this.autoGas;
    this.state.throttle = keyGas || this.autoGas ? 1 : pad.throttle;
    this.state.steerAxis = pad.steer || this.touch.steer;
    this.state.brake = this.pressed.has('ArrowDown') || this.pressed.has('KeyS') || pad.brake;
    this.state.left = this.pressed.has('ArrowLeft') || this.pressed.has('KeyA') || pad.left;
    this.state.right = this.pressed.has('ArrowRight') || this.pressed.has('KeyD') || pad.right;
    this.state.drift =
      this.pressed.has('Space') ||
      this.pressed.has('ShiftLeft') ||
      this.pressed.has('ShiftRight') ||
      pad.drift ||
      this.touch.drift;
  }

  /**
   * Reads the first connected controller (Gamepad API, standard layout: Backbone, Xbox,
   * PlayStation, Switch Pro...). Call once a frame.
   *
   * - `menu`: the music select, where the d-pad / stick move through it, A picks and B goes back.
   * - `finished`: the finish screen, where A races again.
   * - `ui`: the on-screen cursor is open (see PadUi). The d-pad / stick move it, A presses
   *   the button under it, B or View closes it, and nothing drives the car.
   *
   * Racing: left stick (analog) or d-pad steer, RT gas, LT or X brake, RB or LB drift,
   * A toggles the map / track info drawer, B opens Options, Y pauses.
   * Start is Enter (restart, race again), View opens the cursor, L3 toggles the autopilot.
   */
  pollGamepads(menu: boolean, finished = false, ui = false): void {
    const pads = typeof navigator !== 'undefined' && navigator.getGamepads ? navigator.getGamepads() : [];
    let gp: Gamepad | null = null;
    for (const p of pads) {
      if (p && p.connected) {
        gp = p;
        break;
      }
    }
    this.hasGamepad = gp !== null;
    if (!gp) this.padKind = null;
    else if (!this.padKind || gp.id !== this.padId) {
      this.padId = gp.id;
      this.padKind = padKind(gp.id);
    }
    const pad = this.pad;
    if (!gp) {
      if (
        pad.gas ||
        pad.throttle !== 0 ||
        pad.brake ||
        pad.left ||
        pad.right ||
        pad.drift ||
        pad.steer !== 0
      ) {
        pad.gas = pad.brake = pad.left = pad.right = pad.drift = false;
        pad.throttle = pad.steer = 0;
        this.syncState();
      }
      this.padWas = [];
      return;
    }
    const held = (i: number): boolean => {
      const b = gp!.buttons[i];
      return !!b && (b.pressed || b.value > 0.3);
    };
    // Left stick with a dead zone, rescaled so just past it is a gentle turn
    const DEAD = 0.18;
    const lx = gp.axes[0] ?? 0;
    const ly = gp.axes[1] ?? 0;
    const stick = Math.abs(lx) < DEAD ? 0 : (lx - Math.sign(lx) * DEAD) / (1 - DEAD);
    const dpadLeft = held(14);
    const dpadRight = held(15);

    // New presses: buttons 0-17, then the stick pushed left, right, up, down (menus)
    const now = [...Array.from({ length: 18 }, (_, i) => held(i)), lx < -0.6, lx > 0.6, ly < -0.6, ly > 0.6];
    const pressedNow = (i: number): boolean => now[i] && !this.padWas[i];
    const dirs: Array<[number, number, 'left' | 'right' | 'up' | 'down']> = [
      [14, 18, 'left'],
      [15, 19, 'right'],
      [12, 20, 'up'],
      [13, 21, 'down'],
    ];
    if (ui) {
      for (const [b, s, d] of dirs) if (pressedNow(b) || pressedNow(s)) this.callbacks.onPadUi?.(d);
      if (pressedNow(0)) this.callbacks.onPadUi?.('select');
      if (pressedNow(1)) this.callbacks.onPadUi?.('back');
      if (pressedNow(8)) this.callbacks.onPadUi?.('toggle');
    } else {
      if (menu) {
        for (const [b, s, d] of dirs) if (pressedNow(b) || pressedNow(s)) this.callbacks.onMenu?.(d);
        if (pressedNow(0)) this.callbacks.onRestart?.();
        if (pressedNow(1)) this.callbacks.onBack?.();
        if (pressedNow(2)) this.callbacks.onMenuToggle?.();
      }
      // Hamburger / Menu button (Backbone / Xbox Menu / PS Options) returns to the Home Screen
      if (pressedNow(9)) this.callbacks.onToggleMenu?.();
      // On Finish / Time Over: A retries, B goes back (Courses or Home Screen)
      if (finished && pressedNow(0)) this.callbacks.onRestart?.();
      if (finished && pressedNow(1)) this.callbacks.onBack?.();
      // While racing: A toggles the map / track info drawer, B brings up Options
      if (!menu && !finished && pressedNow(0)) this.callbacks.onToggleMap?.();
      if (!menu && !finished && pressedNow(1)) this.callbacks.onToggleOptions?.();
      if (!menu && pressedNow(3)) this.callbacks.onTogglePause?.();
      if (pressedNow(8)) this.callbacks.onPadUi?.('toggle');
      if (pressedNow(10)) this.callbacks.onToggleAutopilot?.();
    }
    this.padWas = now;

    // Held controls (not on the menus or with the cursor open, where the same buttons pick and go back)
    const drive = !menu && !ui;
    const rtBtn = gp.buttons[7];
    const rtVal = rtBtn ? (rtBtn.value > 0 ? rtBtn.value : rtBtn.pressed ? 1 : 0) : 0;
    pad.gas = drive && rtVal > 0.3;
    pad.throttle = drive ? rtVal : 0;
    pad.brake = drive && (held(6) || held(2));
    pad.drift = drive && (held(5) || held(4));
    pad.left = drive && (dpadLeft || stick < -0.5);
    pad.right = drive && (dpadRight || stick > 0.5);
    pad.steer = !drive || dpadLeft || dpadRight ? 0 : stick;
    this.syncState();
  }

  hasDrivingInput(): boolean {
    return (
      (this.state.accelerate && !this.autoGas) ||
      this.state.brake ||
      this.state.left ||
      this.state.right ||
      this.state.drift ||
      this.state.steerAxis !== 0
    );
  }

  destroy(): void {
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
  }
}
