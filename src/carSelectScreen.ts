import { PLAYER_CAR_PAINTS, type PlayerCarPaint } from './assets/carSprite';
import { PLAYER_CARS, type PlayerCarId } from './assets/playerCars';
import { carSelectLayout } from './menu/carSelect';
import { createMenuButtons, menuTone } from './menu/menuButtons';

export interface CarSelectScreen {
  show: () => void;
  hide: () => void;
  isOpen: () => boolean;
  /** Next / previous paint */
  move: (delta: -1 | 1) => void;
  /** Next / previous car */
  switchCar: (delta: -1 | 1) => void;
  confirm: () => void;
  back: () => void;
}

/**
 * CAR SELECT's controls. The screen itself is drawn by menu/carSelect.ts; over it go invisible
 * buttons for the cars, the colours, DRIVE and BACK, and a swipe across the car changes it.
 */
export function createCarSelectScreen(
  parent: Element,
  initialCar: PlayerCarId,
  initialPaintId: string,
  actions: {
    onSelect: (car: PlayerCarId, paint: PlayerCarPaint) => void;
    onConfirm: (car: PlayerCarId, paint: PlayerCarPaint) => void;
    onBack: () => void;
    isSfxEnabled: () => boolean;
  },
): CarSelectScreen {
  const paints = PLAYER_CAR_PAINTS;
  let paintIdx = Math.max(0, paints.findIndex((p) => p.id === initialPaintId));
  let carIdx = Math.max(0, PLAYER_CARS.findIndex((c) => c.id === initialCar));

  const ui = createMenuButtons(parent, 'Select Car', (place) => {
    const at = carSelectLayout();
    place(stage, at.stage);
    carBtns.forEach((btn, i) => place(btn, at.cards[i]));
    // (A little bigger than they look, for fingers)
    paintBtns.forEach((btn, i) => place(btn, at.swatches[i], 3.5));
    place(driveBtn, at.drive);
    place(backBtn, at.back);
  });

  const sound = (kind: 'move' | 'confirm' | 'back'): void => {
    if (!actions.isSfxEnabled()) return;
    if (kind === 'move') menuTone(520, 640, 0.045, 0.055);
    else if (kind === 'confirm') menuTone(523, 1046, 0.12, 0.08);
    else menuTone(380, 220, 0.09, 0.06);
  };
  const confirm = (): void => {
    sound('confirm');
    actions.onConfirm(PLAYER_CARS[carIdx].id, paints[paintIdx]);
  };
  const back = (): void => {
    sound('back');
    actions.onBack();
  };

  const stage = ui.swipeArea((delta) => selectCar(carIdx + delta));
  const carBtns = PLAYER_CARS.map((car, i) => ui.button(car.name, () => selectCar(i)));
  const paintBtns = paints.map((paint, i) => ui.button(paint.name, () => selectPaint(i)));
  for (const btn of [...carBtns, ...paintBtns]) btn.setAttribute('role', 'radio');
  const driveBtn = ui.button('Drive this car', confirm);
  const backBtn = ui.button('Back', back);

  const sync = (): void => {
    carBtns.forEach((btn, i) => btn.setAttribute('aria-checked', String(i === carIdx)));
    paintBtns.forEach((btn, i) => btn.setAttribute('aria-checked', String(i === paintIdx)));
  };
  const selectPaint = (idx: number): void => {
    const next = (idx + paints.length) % paints.length;
    if (next === paintIdx) return;
    paintIdx = next;
    sync();
    actions.onSelect(PLAYER_CARS[carIdx].id, paints[paintIdx]);
    sound('move');
  };
  const selectCar = (idx: number): void => {
    const next = (idx + PLAYER_CARS.length) % PLAYER_CARS.length;
    if (next === carIdx) return;
    carIdx = next;
    sync();
    actions.onSelect(PLAYER_CARS[carIdx].id, paints[paintIdx]);
    sound('move');
  };

  sync();
  return {
    show: () => {
      sync();
      ui.show();
    },
    hide: ui.hide,
    isOpen: ui.isOpen,
    move: (delta) => selectPaint(paintIdx + delta),
    switchCar: (delta) => selectCar(carIdx + delta),
    confirm,
    back,
  };
}
