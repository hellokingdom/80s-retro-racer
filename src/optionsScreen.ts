import { PAL, TRIM_PINK, ditherRect, drawKey, drawPanel, makeCanvas, pixelText } from './pixelUi';

export type OptionId = 'fullscreen' | 'touchControls' | 'music' | 'sfx' | 'audioDelay' | 'crt' | 'arcadePixels' | 'camera' | 'timerMode' | 'performanceMode' | 'devServer';

export interface OptionItem {
  id: OptionId;
  label: string;
  get: () => boolean;
  set: (on: boolean) => void;
  disabled?: () => boolean;
  /** Optional custom labels for the two state keys (default: ON / OFF) */
  onLabel?: string;
  offLabel?: string;
  /** Optional 3+ state choices rendered as side-by-side keys (overrides boolean get/set) */
  choices?: readonly string[];
  getIndex?: () => number;
  setIndex?: (index: number) => void;
}

export interface OptionsScreen {
  show: () => void;
  hide: () => void;
  isOpen: () => boolean;
  refresh: () => void;
  move: (delta: -1 | 1) => void;
  toggleSelected: (delta?: -1 | 1) => void;
  confirm: () => void;
  back: () => void;
}

/** Tiny WebAudio retro dashboard click / confirm sound (no audio files required) */
let uiAudio: AudioContext | null = null;
function playUiTone(freq: number, endFreq: number, duration: number, gain = 0.08): void {
  try {
    const AudioCtx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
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

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, text?: string): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

/** Layout of the options window, in art pixels (the canvas is drawn at this size and scaled up) */
const W = 320;
const ROW_X = 14;
const ROW_W = W - ROW_X * 2;
const ROW_TOP = 40;
const ROW_H = 22;
const ROW_GAP = 1;
const KEY_H = 18;
const OK_KEY = { x: 62, w: 92 };
const BACK_KEY = { x: 166, w: 92 };

/** Positions a hit button over an art-pixel rect of the window, in percent */
function place(node: HTMLElement, x: number, y: number, w: number, h: number, winH: number): void {
  node.style.left = `${(x / W) * 100}%`;
  node.style.top = `${(y / winH) * 100}%`;
  node.style.width = `${(w / W) * 100}%`;
  node.style.height = `${(h / winH) * 100}%`;
}

/**
 * OPTIONS: a pixel-art arcade window drawn on one canvas (title, a row per switch with an
 * ON / OFF pair of keys, OK and BACK keys), with invisible buttons over the rows and keys
 * for mouse, touch and screen readers.
 */
export function createOptionsScreen(
  parent: Element,
  items: OptionItem[],
  actions: {
    onConfirm: () => void;
    onBack: () => void;
    isSfxEnabled: () => boolean;
  },
): OptionsScreen {
  const overlay = el('div', 'options-overlay');
  overlay.hidden = true;
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-label', 'Game Options');

  const KEY_Y = ROW_TOP + items.length * (ROW_H + ROW_GAP) + 2;
  const H = KEY_Y + KEY_H + 10;

  const dash = el('div', 'options-dash');
  dash.style.aspectRatio = `${W} / ${H}`;
  // (Narrower when there are many rows, so it always fits the height)
  dash.style.width = `calc(${Math.min(64, (54 * W) / H).toFixed(2)} * var(--u))`;
  const canvas = makeCanvas(W, H);
  canvas.className = 'pixel-window';
  const g = canvas.getContext('2d')!;
  dash.appendChild(canvas);

  let selected = 0;
  let rafId = 0;

  interface RowRef {
    item: OptionItem;
    btn: HTMLButtonElement;
  }
  const rows: RowRef[] = [];

  const sound = (kind: 'move' | 'on' | 'off' | 'confirm' | 'back'): void => {
    if (!actions.isSfxEnabled()) return;
    if (kind === 'move') playUiTone(520, 620, 0.045, 0.05);
    else if (kind === 'on') playUiTone(440, 880, 0.07, 0.07);
    else if (kind === 'off') playUiTone(560, 280, 0.07, 0.06);
    else if (kind === 'confirm') playUiTone(523, 1046, 0.12, 0.08);
    else playUiTone(380, 220, 0.09, 0.06);
  };

  const draw = (time: number): void => {
    g.clearRect(0, 0, W, H);
    drawPanel(g, 0, 0, W, H, { trim: TRIM_PINK, fill: 'rgba(16, 8, 40, 0.92)', scanlines: true });
    // Title on a gold-edged plate
    pixelText(g, 'OPTIONS', W / 2, 10, 'gold', 2, 'center');
    g.fillStyle = PAL.pink;
    g.fillRect(ROW_X, 32, ROW_W, 1);
    g.fillStyle = PAL.cyan;
    g.fillRect(ROW_X, 34, ROW_W, 1);

    const blink = Math.floor(time / 330) % 2 === 0;
    rows.forEach((r, idx) => {
      const y = ROW_TOP + idx * (ROW_H + ROW_GAP);
      const on = r.item.get();
      const disabled = r.item.disabled?.() ?? false;
      const sel = idx === selected;
      if (sel) {
        g.fillStyle = PAL.pinkLo;
        g.fillRect(ROW_X, y, ROW_W, ROW_H);
        g.fillStyle = PAL.pink;
        g.fillRect(ROW_X, y, ROW_W, 12);
        ditherRect(g, ROW_X, y + 12, ROW_W, 2, PAL.pink);
        g.fillStyle = PAL.pinkHi;
        g.fillRect(ROW_X, y, ROW_W, 1);
        g.fillStyle = PAL.ink;
        g.fillRect(ROW_X, y + ROW_H - 1, ROW_W, 1);
        if (blink) pixelText(g, '▶', ROW_X + 4, y + 6, 'gold');
      } else {
        g.fillStyle = 'rgba(43, 23, 87, 0.55)';
        g.fillRect(ROW_X, y, ROW_W, ROW_H);
      }
      g.globalAlpha = disabled ? 0.45 : 1;
      pixelText(g, r.item.label, ROW_X + 14, y + 6, sel ? 'white' : 'cyan');
      if (r.item.choices && r.item.getIndex) {
        const choices = r.item.choices;
        const active = r.item.getIndex();
        const gap = 3;
        const keyW = choices.length > 4 ? 26 : choices.length >= 3 ? 32 : 48;
        const totalW = choices.length * keyW + (choices.length - 1) * gap;
        const kx = ROW_X + ROW_W - (totalW + 4);
        for (let ci = 0; ci < choices.length; ci++) {
          const x = kx + ci * (keyW + gap);
          const lit = ci === active;
          drawKey(g, x, y + 4, keyW, 14, lit);
          pixelText(g, choices[ci], x + keyW / 2, y + 7, lit ? 'white' : 'dim', 1, 'center');
        }
      } else {
        // Two state keys (default ON / OFF, or custom mode labels like OUTRUN / CLASSIC), current one lit
        const onLbl = r.item.onLabel ?? 'ON';
        const offLbl = r.item.offLabel ?? 'OFF';
        const custom = r.item.onLabel !== undefined || r.item.offLabel !== undefined;
        const keyW = custom ? 48 : 28;
        const gap = 4;
        const kx = ROW_X + ROW_W - (keyW * 2 + gap + 4);
        drawKey(g, kx, y + 4, keyW, 14, on);
        drawKey(g, kx + keyW + gap, y + 4, keyW, 14, !on);
        pixelText(g, onLbl, kx + keyW / 2, y + 7, on ? 'white' : 'dim', 1, 'center');
        pixelText(g, offLbl, kx + keyW + gap + keyW / 2, y + 7, on ? 'dim' : 'white', 1, 'center');
      }
      g.globalAlpha = 1;
    });

    drawKey(g, OK_KEY.x, KEY_Y, OK_KEY.w, KEY_H, false);
    drawKey(g, BACK_KEY.x, KEY_Y, BACK_KEY.w, KEY_H, false);
    pixelText(g, 'ENTER  OK', OK_KEY.x + OK_KEY.w / 2, KEY_Y + 5, 'gold', 1, 'center');
    pixelText(g, 'ESC  BACK', BACK_KEY.x + BACK_KEY.w / 2, KEY_Y + 5, 'cyan', 1, 'center');
  };

  const loop = (time: number): void => {
    draw(time);
    rafId = requestAnimationFrame(loop);
  };

  const sync = (): void => {
    rows.forEach((r, idx) => {
      const on = r.item.get();
      const disabled = r.item.disabled?.() ?? false;
      r.btn.classList.toggle('is-selected', idx === selected);
      r.btn.setAttribute('aria-checked', String(on));
      r.btn.disabled = disabled;
    });
    draw(performance.now());
  };

  const toggleIndex = (idx: number, delta: -1 | 1 = 1): void => {
    const row = rows[idx];
    if (!row || (row.item.disabled?.() ?? false)) return;
    selected = idx;
    if (row.item.choices && row.item.getIndex && row.item.setIndex) {
      const len = row.item.choices.length;
      const next = (row.item.getIndex() + delta + len) % len;
      row.item.setIndex(next);
      sync();
      sound(delta > 0 ? 'on' : 'off');
      return;
    }
    const next = !row.item.get();
    row.item.set(next);
    sync();
    // Play sound after toggling so turning SFX on plays the click and turning it off stays quiet
    sound(next ? 'on' : 'off');
  };

  items.forEach((item, idx) => {
    const btn = el('button', 'pixel-hit');
    btn.type = 'button';
    btn.setAttribute('role', 'switch');
    btn.setAttribute('aria-label', item.label);
    place(btn, ROW_X, ROW_TOP + idx * (ROW_H + ROW_GAP), ROW_W, ROW_H, H);
    btn.addEventListener('pointerenter', () => {
      if (selected !== idx) {
        selected = idx;
        sync();
      }
    });
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      toggleIndex(idx);
      btn.blur();
    });
    dash.appendChild(btn);
    rows.push({ item, btn });
  });

  const confirmHit = el('button', 'pixel-hit');
  confirmHit.type = 'button';
  confirmHit.setAttribute('aria-label', 'Confirm options');
  place(confirmHit, OK_KEY.x, KEY_Y, OK_KEY.w, KEY_H, H);
  confirmHit.addEventListener('click', () => {
    sound('confirm');
    confirmHit.blur();
    actions.onConfirm();
  });

  const backHit = el('button', 'pixel-hit');
  backHit.type = 'button';
  backHit.setAttribute('aria-label', 'Back');
  place(backHit, BACK_KEY.x, KEY_Y, BACK_KEY.w, KEY_H, H);
  backHit.addEventListener('click', () => {
    sound('back');
    backHit.blur();
    actions.onBack();
  });

  dash.append(confirmHit, backHit);
  overlay.appendChild(dash);
  parent.appendChild(overlay);

  const show = (): void => {
    sync();
    overlay.hidden = false;
    cancelAnimationFrame(rafId);
    rafId = requestAnimationFrame(loop);
  };
  const hide = (): void => {
    overlay.hidden = true;
    cancelAnimationFrame(rafId);
    rafId = 0;
  };

  return {
    show,
    hide,
    isOpen: () => !overlay.hidden,
    refresh: sync,
    move: (delta) => {
      selected = (selected + delta + rows.length) % rows.length;
      sync();
      sound('move');
    },
    toggleSelected: (delta = 1) => toggleIndex(selected, delta),
    confirm: () => {
      sound('confirm');
      actions.onConfirm();
    },
    back: () => {
      sound('back');
      actions.onBack();
    },
  };
}
