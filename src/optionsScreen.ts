import { createMenuButtons, menuTone } from './menu/menuButtons';
import { optionChoices, optionsLayout, optionsView } from './menu/options';

export type OptionId = 'fullscreen' | 'touchControls' | 'music' | 'sfx' | 'audioDelay' | 'crt' | 'arcadePixels' | 'timerMode' | 'performanceMode' | 'devServer';

export interface OptionItem {
  id: OptionId;
  label: string;
  /** What it does, in a few words */
  about: string;
  get: () => boolean;
  set: (on: boolean) => void;
  disabled?: () => boolean;
  /** Optional custom labels for the two state keys (default: ON / OFF) */
  onLabel?: string;
  offLabel?: string;
  /** Optional 3+ state choices shown side by side (overrides boolean get/set) */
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

/**
 * OPTIONS' controls. The screen itself is drawn by menu/options.ts; over it go invisible buttons
 * for each row (the next choice) and each of its choices, DONE and BACK.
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
  optionsView.items = items;

  const ui = createMenuButtons(parent, 'Game Options', (place) => {
    const at = optionsLayout();
    items.forEach((_, i) => {
      place(rowBtns[i], at.rows[i]);
      // (As tall as the row, for fingers)
      keyBtns[i].forEach((btn, k) => place(btn, { ...at.keys[i][k], y: at.rows[i].y, h: at.rows[i].h }));
    });
    place(goBtn, at.go);
    place(backBtn, at.back);
  });

  const sound = (kind: 'move' | 'on' | 'off' | 'confirm' | 'back'): void => {
    if (!actions.isSfxEnabled()) return;
    if (kind === 'move') menuTone(520, 620, 0.045, 0.05);
    else if (kind === 'on') menuTone(440, 880, 0.07, 0.07);
    else if (kind === 'off') menuTone(560, 280, 0.07, 0.06);
    else if (kind === 'confirm') menuTone(523, 1046, 0.12, 0.08);
    else menuTone(380, 220, 0.09, 0.06);
  };

  /** Puts a switch on one of its choices */
  const choose = (idx: number, choice: number): void => {
    const item = items[idx];
    if (item.disabled?.() ?? false) return;
    const { on } = optionChoices(item);
    optionsView.index = idx;
    if (choice !== on) {
      if (item.setIndex) item.setIndex(choice);
      else item.set(choice === 0);
    }
    sync();
    // (After the change, so turning SFX on is heard and turning it off is quiet)
    sound(choice === on ? 'move' : item.setIndex ? (choice > on ? 'on' : 'off') : choice === 0 ? 'on' : 'off');
  };
  const step = (idx: number, delta: -1 | 1): void => {
    const { names, on } = optionChoices(items[idx]);
    choose(idx, (on + delta + names.length) % names.length);
  };
  const confirm = (): void => {
    sound('confirm');
    actions.onConfirm();
  };
  const back = (): void => {
    sound('back');
    actions.onBack();
  };

  // (Rows first, so their choices lie on top)
  const rowBtns = items.map((item, i) => ui.button(item.label, () => step(i, 1)));
  const keyBtns = items.map((item, i) => optionChoices(item).names.map((name, k) => ui.button(`${item.label}: ${name}`, () => choose(i, k))));
  const goBtn = ui.button('Done', confirm);
  const backBtn = ui.button('Back', back);
  items.forEach((_, i) => {
    for (const btn of [rowBtns[i], ...keyBtns[i]]) {
      btn.addEventListener('pointerenter', () => {
        optionsView.index = i;
      });
    }
    for (const btn of keyBtns[i]) btn.setAttribute('role', 'radio');
  });

  const sync = (): void =>
    items.forEach((item, i) => {
      const off = item.disabled?.() ?? false;
      const { on } = optionChoices(item);
      for (const btn of [rowBtns[i], ...keyBtns[i]]) btn.disabled = off;
      keyBtns[i].forEach((btn, k) => btn.setAttribute('aria-checked', String(k === on)));
    });

  return {
    show: () => {
      sync();
      ui.show();
    },
    hide: ui.hide,
    isOpen: ui.isOpen,
    refresh: sync,
    move: (delta) => {
      optionsView.index = (optionsView.index + delta + items.length) % items.length;
      sound('move');
    },
    toggleSelected: (delta = 1) => step(optionsView.index, delta),
    confirm,
    back,
  };
}
