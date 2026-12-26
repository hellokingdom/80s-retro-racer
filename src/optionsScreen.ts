import optionsDashUrl from './assets/optionsDash.webp';
import optionsBgUrl from './assets/optionsBg.webp';

export type OptionId = 'fullscreen' | 'touchControls' | 'music' | 'sfx' | 'crt';

export interface OptionItem {
  id: OptionId;
  label: string;
  get: () => boolean;
  set: (on: boolean) => void;
  disabled?: () => boolean;
}

export interface OptionsScreen {
  show: () => void;
  hide: () => void;
  isOpen: () => boolean;
  refresh: () => void;
  move: (delta: -1 | 1) => void;
  toggleSelected: () => void;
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

  const screenBg = el('img', 'options-screen-bg');
  screenBg.src = optionsBgUrl;
  screenBg.alt = '';
  screenBg.draggable = false;
  overlay.appendChild(screenBg);

  const dash = el('div', 'options-dash');
  const bg = el('img', 'options-dash-bg');
  bg.src = optionsDashUrl;
  bg.alt = '';
  bg.draggable = false;
  dash.appendChild(bg);

  const list = el('div', 'options-list');
  dash.appendChild(list);

  let selected = 0;

  interface RowRef {
    item: OptionItem;
    btn: HTMLButtonElement;
    stateText: HTMLElement;
    onLabel: HTMLElement;
    offLabel: HTMLElement;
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

  const sync = (): void => {
    rows.forEach((r, idx) => {
      const on = r.item.get();
      const disabled = r.item.disabled?.() ?? false;
      r.btn.classList.toggle('is-selected', idx === selected);
      r.btn.classList.toggle('is-on', on);
      r.btn.classList.toggle('is-disabled', disabled);
      r.btn.setAttribute('aria-checked', String(on));
      r.btn.disabled = disabled;
      r.stateText.textContent = on ? 'ON' : 'OFF';
      r.onLabel.classList.toggle('lit', on);
      r.offLabel.classList.toggle('lit', !on);
    });
  };

  const toggleIndex = (idx: number): void => {
    const row = rows[idx];
    if (!row || (row.item.disabled?.() ?? false)) return;
    selected = idx;
    const next = !row.item.get();
    row.item.set(next);
    sync();
    // Play sound after toggling so turning SFX on plays the click and turning it off stays quiet
    sound(next ? 'on' : 'off');
  };

  items.forEach((item, idx) => {
    const btn = el('button', 'opt-row');
    btn.type = 'button';
    btn.setAttribute('role', 'switch');

    const arrow = el('span', 'opt-arrow', '▶');
    const bracket = el('span', 'opt-bracket');
    const textWrap = el('span', 'opt-text');
    const labelSpan = el('span', 'opt-label', `${item.label}: `);
    const stateText = el('span', 'opt-state', 'OFF');
    textWrap.append(labelSpan, stateText);

    const toggleWrap = el('span', 'opt-switch-wrap');
    const onLabel = el('span', 'opt-sw-label opt-sw-on', 'ON');
    const track = el('span', 'opt-track');
    const thumb = el('span', 'opt-thumb');
    const led = el('span', 'opt-led');
    thumb.appendChild(led);
    track.appendChild(thumb);
    const offLabel = el('span', 'opt-sw-label opt-sw-off', 'OFF');
    toggleWrap.append(onLabel, track, offLabel);

    btn.append(arrow, bracket, textWrap, toggleWrap);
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

    list.appendChild(btn);
    rows.push({ item, btn, stateText, onLabel, offLabel });
  });

  // Tappable hitboxes aligned directly over ENTER CONFIRM and ESC / BACKSPACE BACK on the bottom bezel
  const confirmHit = el('button', 'opt-footer-hit opt-confirm-hit');
  confirmHit.type = 'button';
  confirmHit.setAttribute('aria-label', 'Confirm options');
  confirmHit.addEventListener('click', () => {
    sound('confirm');
    confirmHit.blur();
    actions.onConfirm();
  });

  const backHit = el('button', 'opt-footer-hit opt-back-hit');
  backHit.type = 'button';
  backHit.setAttribute('aria-label', 'Back');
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
  };
  const hide = (): void => {
    overlay.hidden = true;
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
    toggleSelected: () => toggleIndex(selected),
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
