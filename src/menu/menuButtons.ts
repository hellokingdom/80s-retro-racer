import { SCREEN_HEIGHT, SCREEN_WIDTH } from '../engine/constants';
import type { Rect } from './menuParts';

/** Tiny WebAudio retro dashboard click / confirm sound */
let uiAudio: AudioContext | null = null;
export function menuTone(freq: number, endFreq: number, duration: number, gain: number): void {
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

export interface MenuButtons {
  overlay: HTMLElement;
  button: (label: string, press: () => void) => HTMLButtonElement;
  /** An area to swipe across (`swipe` gets which way to move) and maybe tap (`tap` gets how far across, 0 to 1) */
  swipeArea: (swipe: (delta: -1 | 1) => void, tap?: (across: number) => void) => HTMLElement;
  show: () => void;
  hide: () => void;
  isOpen: () => boolean;
}

/**
 * Invisible buttons over a select screen that's drawn on the game's canvas. `layOut` puts them in
 * place, in the game's units: when the screen opens, and whenever its shape changes.
 */
export function createMenuButtons(parent: Element, label: string, layOut: (place: (node: HTMLElement, r: Rect, grow?: number) => void) => void): MenuButtons {
  const overlay = document.createElement('div');
  overlay.className = 'menu-overlay';
  overlay.hidden = true;
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-label', label);
  parent.appendChild(overlay);

  const placeAll = (): void =>
    layOut((node, r, grow = 0) => {
      node.style.left = `${((r.x - grow) / SCREEN_WIDTH) * 100}%`;
      node.style.top = `${((r.y - grow) / SCREEN_HEIGHT) * 100}%`;
      node.style.width = `${((r.w + grow * 2) / SCREEN_WIDTH) * 100}%`;
      node.style.height = `${((r.h + grow * 2) / SCREEN_HEIGHT) * 100}%`;
    });
  new ResizeObserver(() => {
    // (Once the game has worked out its new width)
    if (!overlay.hidden) requestAnimationFrame(placeAll);
  }).observe(overlay);

  return {
    overlay,
    button: (name, press) => {
      const btn = document.createElement('button');
      btn.className = 'pixel-hit';
      btn.type = 'button';
      btn.setAttribute('aria-label', name);
      btn.addEventListener('click', () => {
        press();
        btn.blur();
      });
      overlay.appendChild(btn);
      return btn;
    },
    swipeArea: (swipe, tap) => {
      const area = document.createElement('div');
      area.className = 'menu-swipe';
      if (tap) area.style.cursor = 'pointer';
      overlay.appendChild(area);
      let from: number | null = null;
      area.addEventListener('pointerdown', (e) => {
        from = e.clientX;
      });
      area.addEventListener('pointerup', (e) => {
        if (from === null) return;
        const dx = e.clientX - from;
        from = null;
        if (Math.abs(dx) > 30) swipe(dx < 0 ? 1 : -1);
        else if (Math.abs(dx) < 10) {
          const box = area.getBoundingClientRect();
          tap?.((e.clientX - box.left) / box.width);
        }
      });
      area.addEventListener('pointercancel', () => {
        from = null;
      });
      return area;
    },
    show: () => {
      overlay.hidden = false;
      placeAll();
    },
    hide: () => {
      overlay.hidden = true;
    },
    isOpen: () => !overlay.hidden,
  };
}
