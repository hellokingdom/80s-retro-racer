import { hushDrivers } from './engine/driverVoices';
import { characterSelectLayout } from './menu/characterSelect';
import { DRIVERS, type DriverId } from './menu/drivers';
import { createMenuButtons, menuTone } from './menu/menuButtons';

export interface CharacterSelectScreen {
  show: () => void;
  hide: () => void;
  /** Next / previous driver */
  move: (delta: -1 | 1) => void;
  confirm: () => void;
  back: () => void;
}

/**
 * CHARACTER SELECT's controls. The screen itself is drawn by menu/characterSelect.ts; over it go
 * invisible buttons for the drivers, SELECT and BACK, and a swipe across the driver changes them.
 */
export function createCharacterSelectScreen(
  parent: Element,
  initial: DriverId,
  actions: { onSelect: (driver: DriverId, direction: -1 | 1) => void; onConfirm: (driver: DriverId) => void; onBack: () => void; isSfxEnabled: () => boolean },
): CharacterSelectScreen {
  let index = Math.max(0, DRIVERS.findIndex((d) => d.id === initial));

  const ui = createMenuButtons(parent, 'Select Character', (place) => {
    const at = characterSelectLayout();
    place(stage, at.stage);
    cards.forEach((btn, i) => place(btn, at.cards[i]));
    place(goBtn, at.go);
    place(backBtn, at.back);
  });
  const select = (to: number, direction: -1 | 1): void => {
    const next = (to + DRIVERS.length) % DRIVERS.length;
    if (next === index) return;
    index = next;
    sync();
    if (actions.isSfxEnabled()) menuTone(520, 640, 0.045, 0.055);
    actions.onSelect(DRIVERS[index].id, direction);
  };
  const move = (delta: -1 | 1): void => select(index + delta, delta);
  const confirm = (): void => {
    if (actions.isSfxEnabled()) menuTone(523, 1046, 0.12, 0.08);
    actions.onConfirm(DRIVERS[index].id);
  };
  const back = (): void => {
    if (actions.isSfxEnabled()) menuTone(380, 220, 0.09, 0.06);
    actions.onBack();
  };

  const stage = ui.swipeArea(move);
  const cards = DRIVERS.map((d, i) => ui.button(d.name, () => select(i, i > index ? 1 : -1)));
  for (const btn of cards) btn.setAttribute('role', 'radio');
  const goBtn = ui.button('Race as this driver', confirm);
  const backBtn = ui.button('Back', back);
  const sync = (): void => cards.forEach((btn, i) => btn.setAttribute('aria-checked', String(i === index)));
  sync();

  const hide = (): void => {
    hushDrivers();
    ui.hide();
  };
  return { show: ui.show, hide, move, confirm, back };
}
