import loadingScreenUrl from './assets/loadingScreen.webp';
import type { PlayerCarPaint } from './assets/carSprite';

export type MainMenuAction = 'start' | 'map' | 'options' | 'carSelect';

export interface MainMenuScreen {
  show: () => void;
  hide: () => void;
  isOpen: () => boolean;
  move: (delta: -1 | 1) => void;
  confirm: () => void;
  setActivePaint: (paint: PlayerCarPaint) => void;
}

/** Tiny WebAudio retro arcade menu chime (respects SFX toggle) */
let menuAudio: AudioContext | null = null;
function playMenuTone(freq: number, endFreq: number, duration: number, gain = 0.075): void {
  try {
    const AudioCtx =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    menuAudio ??= new AudioCtx();
    if (menuAudio.state === 'suspended') void menuAudio.resume();
    const now = menuAudio.currentTime;
    const osc = menuAudio.createOscillator();
    const amp = menuAudio.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
    amp.gain.setValueAtTime(gain, now);
    amp.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(amp);
    amp.connect(menuAudio.destination);
    osc.start(now);
    osc.stop(now + duration);
  } catch {
    // Ignore audio restrictions before first user gesture
  }
}

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function rgbStr(rgb: readonly [number, number, number]): string {
  return `rgb(${rgb[0]}, ${rgb[1]}, ${rgb[2]})`;
}

interface MenuItemSpec {
  id: MainMenuAction;
  label: string;
  hint: string;
  primary?: boolean;
}

const MENU_ITEMS: readonly MenuItemSpec[] = [
  { id: 'start', label: 'START', hint: 'HIT THE COASTLINE', primary: true },
  { id: 'map', label: 'VIEW MAP', hint: '15 ROUTES · 8 FINISHES' },
  { id: 'options', label: 'OPTIONS', hint: 'DISPLAY · AUDIO · CRT' },
  { id: 'carSelect', label: 'CAR SELECT', hint: 'MIAMI GARAGE' },
];

/**
 * 80s arcade title menu shown right after the splash screen:
 * START, VIEW MAP, OPTIONS, and CAR SELECT. Scales cleanly in 16:9 (`var(--u)`)
 * with a matching synthwave gradient behind any ultrawide overflow.
 */
export function createMainMenuScreen(
  parent: Element,
  initialPaint: PlayerCarPaint,
  actions: {
    onSelect: (action: MainMenuAction) => void;
    isSfxEnabled: () => boolean;
  },
): MainMenuScreen {
  const overlay = el('div', 'menu-overlay');
  overlay.hidden = true;
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-label', 'Main Menu');

  const bgImg = el('img', 'menu-screen-bg');
  bgImg.src = loadingScreenUrl;
  bgImg.alt = '';
  bgImg.draggable = false;
  overlay.appendChild(bgImg);

  const frame = el('div', 'menu-frame');

  const header = el('header', 'menu-header');
  header.append(
    el('div', 'menu-kicker', '80s ARCADE OUTRUN  ·  MIAMI EDITION'),
    el('h1', 'menu-logo', 'BEAT RACER'),
  );
  frame.appendChild(header);

  const nav = el('nav', 'menu-list');
  nav.setAttribute('aria-label', 'Main Menu Choices');

  let selected = 0;
  let carChip: HTMLElement | null = null;
  let carLabel: HTMLElement | null = null;

  const sound = (kind: 'move' | 'confirm'): void => {
    if (!actions.isSfxEnabled()) return;
    if (kind === 'move') playMenuTone(500, 660, 0.048, 0.055);
    else playMenuTone(523, 1046, 0.13, 0.085);
  };

  const buttons: HTMLButtonElement[] = MENU_ITEMS.map((item, idx) => {
    const btn = el('button', `menu-item${item.primary ? ' is-primary' : ''}`);
    btn.type = 'button';

    const arrow = el('span', 'menu-arrow', '▶');
    const textCol = el('span', 'menu-item-label', item.label);
    const meta = el('span', 'menu-item-meta');

    if (item.id === 'carSelect') {
      carChip = el('span', 'menu-car-chip');
      carLabel = el('span', 'menu-item-hint', initialPaint.name);
      meta.append(carChip, carLabel);
    } else {
      meta.append(el('span', 'menu-item-hint', item.hint));
    }

    btn.append(arrow, textCol, meta);

    btn.addEventListener('pointerenter', () => {
      if (selected !== idx) {
        selected = idx;
        sync();
      }
    });
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      selected = idx;
      sync();
      sound('confirm');
      btn.blur();
      actions.onSelect(item.id);
    });

    nav.appendChild(btn);
    return btn;
  });

  frame.appendChild(nav);

  const footer = el(
    'p',
    'menu-footer-hint',
    '↑ ↓ SELECT   ·   ENTER / A CONFIRM   ·   TAP ANY ITEM',
  );
  frame.appendChild(footer);

  overlay.appendChild(frame);
  parent.appendChild(overlay);

  const applyPaintBadge = (paint: PlayerCarPaint): void => {
    if (carChip) {
      carChip.style.background = `linear-gradient(145deg, ${rgbStr(paint.highlight)} 0%, ${rgbStr(paint.mid)} 50%, ${rgbStr(paint.shadow)} 100%)`;
      carChip.style.boxShadow = `0 0 8px ${rgbStr(paint.mid)}`;
    }
    if (carLabel) carLabel.textContent = paint.name;
  };
  applyPaintBadge(initialPaint);

  const sync = (): void => {
    buttons.forEach((btn, idx) => {
      btn.classList.toggle('is-selected', idx === selected);
    });
  };
  sync();

  return {
    show: () => {
      sync();
      overlay.hidden = false;
    },
    hide: () => {
      overlay.hidden = true;
    },
    isOpen: () => !overlay.hidden,
    move: (delta) => {
      selected = (selected + delta + buttons.length) % buttons.length;
      sync();
      sound('move');
    },
    confirm: () => {
      sound('confirm');
      actions.onSelect(MENU_ITEMS[selected].id);
    },
    setActivePaint: applyPaintBadge,
  };
}
