import carSelectConsoleUrl from './assets/carSelectConsole.webp';
import {
  PLAYER_CAR_PAINTS,
  type CarSpriteSet,
  type PlayerCarPaint,
} from './assets/carSprite';

export interface CarSelectScreen {
  show: () => void;
  hide: () => void;
  isOpen: () => boolean;
  move: (delta: -1 | 1) => void;
  confirm: () => void;
  back: () => void;
  setPaintId: (id: string) => void;
}

/** Tiny WebAudio retro dashboard click / confirm sound (matches optionsScreen.ts) */
let uiAudio: AudioContext | null = null;
function playShowroomTone(freq: number, endFreq: number, duration: number, gain = 0.075): void {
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

function rgbStr(rgb: readonly [number, number, number], alpha = 1): string {
  return alpha >= 1
    ? `rgb(${rgb[0]}, ${rgb[1]}, ${rgb[2]})`
    : `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${alpha})`;
}

/**
 * PS2 retro-automotive Car Select console (matches optionsDash.webp & musicSelectDeck.webp):
 * - Same twilight Ferrari cockpit backdrop (optionsBg.webp) contained to 16:9
 * - Brushed gunmetal & carbon-fiber hardware console (carSelectConsole.webp) with amber
 *   VFD "CAR SELECT" header, flank amber ◄ / ► buttons, and bottom keycaps
 * - Upper smoked-glass bay: live 60fps 17-angle rotating Ferrari turntable on a dark
 *   automotive telemetry bay with crisp amber/cyan VFD paint readout
 * - Lower recessed bay: 8 factory metallic paint chips with amber-gold selection bracket
 */
export function createCarSelectScreen(
  parent: Element,
  initialPaintId: string,
  actions: {
    getSpriteForPaint: (paint: PlayerCarPaint) => CarSpriteSet;
    onSelectPaint: (paint: PlayerCarPaint) => void;
    onConfirm: (paint: PlayerCarPaint) => void;
    onBack: () => void;
    isSfxEnabled: () => boolean;
  },
): CarSelectScreen {
  const paints = PLAYER_CAR_PAINTS;
  let selectedIdx = Math.max(0, paints.findIndex((p) => p.id === initialPaintId));
  let rafId = 0;
  let shownAt = 0;
  let switchFlash = 0;
  let wheelTick = 0;
  let activeSet: CarSpriteSet = actions.getSpriteForPaint(paints[selectedIdx]);

  const overlay = el('div', 'car-select-overlay');
  overlay.hidden = true;
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-label', 'Select Car Color');

  const dash = el('div', 'car-dash');
  const dashBg = el('img', 'car-dash-bg');
  dashBg.src = carSelectConsoleUrl;
  dashBg.alt = '';
  dashBg.draggable = false;
  dash.appendChild(dashBg);

  // Upper recessed smoked-glass bay: live rotating Ferrari turntable + VFD paint readout
  const stageBay = el('div', 'car-stage-bay');
  const stageCanvas = document.createElement('canvas');
  stageCanvas.className = 'car-select-canvas';
  stageCanvas.width = 540;
  stageCanvas.height = 176;
  const g = stageCanvas.getContext('2d')!;
  stageBay.appendChild(stageCanvas);
  dash.appendChild(stageBay);

  // Lower recessed slot: 8 factory metallic paint chips
  const swatchBay = el('div', 'car-swatch-bay');
  swatchBay.setAttribute('role', 'radiogroup');
  swatchBay.setAttribute('aria-label', 'Car paint colors');

  const swatchBtns: HTMLButtonElement[] = paints.map((paint, idx) => {
    const btn = el('button', 'car-swatch');
    btn.type = 'button';
    btn.setAttribute('role', 'radio');
    btn.setAttribute('aria-label', paint.name);
    btn.title = paint.name;

    const chip = el('span', 'car-swatch-chip');
    chip.style.background = `linear-gradient(155deg, ${rgbStr(paint.highlight)} 0%, ${rgbStr(paint.mid)} 46%, ${rgbStr(paint.shadow)} 100%)`;
    const led = el('span', 'car-swatch-led');
    btn.append(chip, led);

    btn.addEventListener('click', () => {
      selectIndex(idx, true);
      btn.blur();
    });
    swatchBay.appendChild(btn);
    return btn;
  });
  dash.appendChild(swatchBay);

  // Tappable hitboxes aligned 1:1 over the physical flank ◄ / ► buttons and bottom keycaps
  const prevHit = el('button', 'car-hw-hit car-prev-hit');
  prevHit.type = 'button';
  prevHit.setAttribute('aria-label', 'Previous car color');

  const nextHit = el('button', 'car-hw-hit car-next-hit');
  nextHit.type = 'button';
  nextHit.setAttribute('aria-label', 'Next car color');

  const confirmHit = el('button', 'car-hw-hit car-confirm-hit');
  confirmHit.type = 'button';
  confirmHit.setAttribute('aria-label', 'Drive this car');

  const backHit = el('button', 'car-hw-hit car-back-hit');
  backHit.type = 'button';
  backHit.setAttribute('aria-label', 'Back');

  dash.append(prevHit, nextHit, confirmHit, backHit);
  overlay.appendChild(dash);
  parent.appendChild(overlay);

  const sound = (kind: 'move' | 'confirm' | 'back'): void => {
    if (!actions.isSfxEnabled()) return;
    if (kind === 'move') playShowroomTone(520, 640, 0.045, 0.055);
    else if (kind === 'confirm') playShowroomTone(523, 1046, 0.12, 0.08);
    else playShowroomTone(380, 220, 0.09, 0.06);
  };

  const syncUi = (): void => {
    const paint = paints[selectedIdx];
    activeSet = actions.getSpriteForPaint(paint);
    swatchBtns.forEach((btn, idx) => {
      const active = idx === selectedIdx;
      btn.classList.toggle('is-selected', active);
      btn.setAttribute('aria-checked', String(active));
    });
  };

  const selectIndex = (idx: number, withSound: boolean): void => {
    const next = ((idx % paints.length) + paints.length) % paints.length;
    const changed = next !== selectedIdx;
    selectedIdx = next;
    if (changed) switchFlash = 1;
    syncUi();
    actions.onSelectPaint(paints[selectedIdx]);
    if (withSound) sound('move');
  };

  prevHit.addEventListener('click', () => {
    selectIndex(selectedIdx - 1, true);
    prevHit.blur();
  });
  nextHit.addEventListener('click', () => {
    selectIndex(selectedIdx + 1, true);
    nextHit.blur();
  });
  confirmHit.addEventListener('click', () => {
    sound('confirm');
    confirmHit.blur();
    actions.onConfirm(paints[selectedIdx]);
  });
  backHit.addEventListener('click', () => {
    sound('back');
    backHit.blur();
    actions.onBack();
  });

  // Touch swipe directly across the recessed showroom glass
  let swipeStartX: number | null = null;
  stageBay.addEventListener('pointerdown', (e) => {
    swipeStartX = e.clientX;
  });
  stageBay.addEventListener('pointerup', (e) => {
    if (swipeStartX === null) return;
    const dx = e.clientX - swipeStartX;
    swipeStartX = null;
    if (Math.abs(dx) > 32) {
      selectIndex(selectedIdx + (dx < 0 ? 1 : -1), true);
    }
  });
  stageBay.addEventListener('pointercancel', () => {
    swipeStartX = null;
  });

  /** Renders the dark smoked-glass PS2 automotive telemetry turntable inside carSelectConsole */
  const drawStage = (now: number): void => {
    const t = Math.max(0, (now - shownAt) / 1000);
    switchFlash = Math.max(0, switchFlash - 0.05);
    wheelTick += 0.13;

    const w = stageCanvas.width;
    const h = stageCanvas.height;
    const cx = w / 2;
    const paint = paints[selectedIdx];

    g.clearRect(0, 0, w, h);

    // Smoked-glass telemetry backdrop
    const bayGrad = g.createLinearGradient(0, 0, 0, h);
    bayGrad.addColorStop(0, 'rgba(11, 16, 22, 0.94)');
    bayGrad.addColorStop(0.58, 'rgba(15, 22, 29, 0.90)');
    bayGrad.addColorStop(1, 'rgba(8, 11, 16, 0.98)');
    g.fillStyle = bayGrad;
    g.fillRect(0, 0, w, h);

    // Subtle cool-teal overhead garage spotlight tinted lightly by selected paint
    const spot = g.createRadialGradient(cx, 12, 10, cx, 88, 220);
    spot.addColorStop(0, 'rgba(84, 246, 232, 0.11)');
    spot.addColorStop(0.5, rgbStr(paint.mid, 0.09 + switchFlash * 0.14));
    spot.addColorStop(1, 'rgba(0, 0, 0, 0)');
    g.fillStyle = spot;
    g.fillRect(0, 0, w, h);

    // Subtle PS2 cyan blueprint telemetry gridlines (matching optionsDash & musicSelectDeck VFD)
    const horizonY = 104;
    g.strokeStyle = 'rgba(68, 246, 232, 0.22)';
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(0, horizonY);
    g.lineTo(w, horizonY);
    g.stroke();

    g.strokeStyle = 'rgba(68, 246, 232, 0.09)';
    for (let i = 1; i <= 4; i++) {
      const y = horizonY + Math.pow(i / 4, 1.45) * (h - horizonY);
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(w, y);
      g.stroke();
    }
    for (let k = -5; k <= 5; k++) {
      g.beginPath();
      g.moveTo(cx + k * 28, horizonY);
      g.lineTo(cx + k * 96, h);
      g.stroke();
    }

    // Brushed dark-steel showroom turntable plinth
    const discY = 144;
    const discRx = 186;
    const discRy = 23;

    g.save();
    g.beginPath();
    g.ellipse(cx, discY, discRx, discRy, 0, 0, Math.PI * 2);
    const deckGrad = g.createLinearGradient(0, discY - discRy, 0, discY + discRy);
    deckGrad.addColorStop(0, 'rgba(28, 34, 42, 0.94)');
    deckGrad.addColorStop(1, 'rgba(11, 14, 20, 0.98)');
    g.fillStyle = deckGrad;
    g.fill();
    g.lineWidth = 1.8;
    g.strokeStyle = `rgba(68, 246, 232, ${(0.38 + switchFlash * 0.4).toFixed(3)})`;
    g.stroke();

    g.beginPath();
    g.ellipse(cx, discY, discRx - 12, discRy - 4, 0, 0, Math.PI * 2);
    g.lineWidth = 1;
    g.strokeStyle = rgbStr(paint.mid, 0.45 + switchFlash * 0.35);
    g.stroke();
    g.restore();

    // Smooth 17-angle 3D yaw sweep of the player's Testarossa
    const yawNorm = Math.sin(t * 0.88) * 0.88;
    const count = activeSet.count;
    const frameIdx = Math.max(
      0,
      Math.min(count - 1, Math.round(((yawNorm + 1) / 2) * (count - 1))),
    );
    const wheelFrame = Math.floor(wheelTick) % 2;
    const carFrame = activeSet.frames[frameIdx][wheelFrame];

    const scale = 0.92;
    const dw = Math.round(carFrame.width * scale);
    const dh = Math.round(carFrame.height * scale);
    const dx = Math.round(cx - dw / 2);
    const dy = Math.round(discY - dh * 0.77 + Math.sin(t * 2.2) * 1.1);

    // Grounded soft shadow beneath tires
    const shGrad = g.createRadialGradient(cx + yawNorm * 8, discY + 1, 14, cx + yawNorm * 8, discY + 1, 128);
    shGrad.addColorStop(0, 'rgba(0, 0, 0, 0.76)');
    shGrad.addColorStop(0.62, 'rgba(0, 0, 0, 0.40)');
    shGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    g.fillStyle = shGrad;
    g.beginPath();
    g.ellipse(cx + yawNorm * 8, discY + 1, 128, 16, 0, 0, Math.PI * 2);
    g.fill();

    // Crisp pixel-art Ferrari Testarossa
    g.imageSmoothingEnabled = false;
    g.drawImage(carFrame, dx, dy, dw, dh);

    // VFD telemetry readouts tucked cleanly into the upper glass corners (amber + cyan)
    g.font = '800 13px ui-monospace, Menlo, Consolas, monospace';
    g.textBaseline = 'top';
    g.textAlign = 'left';
    g.fillStyle = '#ffbe55';
    g.fillText(paint.name, 14, 10);

    g.font = '700 10px ui-monospace, Menlo, Consolas, monospace';
    g.fillStyle = 'rgba(84, 246, 232, 0.8)';
    g.fillText(paint.tagline, 14, 27);

    g.textAlign = 'right';
    g.font = '800 12px ui-monospace, Menlo, Consolas, monospace';
    g.fillStyle = '#54f6e8';
    g.fillText(`0${selectedIdx + 1} / 0${paints.length}`, w - 14, 11);

    // Subtle glass reflection sheen across top-left corner
    const sheen = g.createLinearGradient(0, 0, w * 0.45, h * 0.6);
    sheen.addColorStop(0, 'rgba(255, 255, 255, 0.05)');
    sheen.addColorStop(1, 'rgba(255, 255, 255, 0)');
    g.fillStyle = sheen;
    g.fillRect(0, 0, w, h);

    rafId = requestAnimationFrame(drawStage);
  };

  const startLoop = (): void => {
    if (rafId) cancelAnimationFrame(rafId);
    shownAt = performance.now();
    rafId = requestAnimationFrame(drawStage);
  };

  const stopLoop = (): void => {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
  };

  syncUi();

  return {
    show: () => {
      syncUi();
      overlay.hidden = false;
      startLoop();
    },
    hide: () => {
      overlay.hidden = true;
      stopLoop();
    },
    isOpen: () => !overlay.hidden,
    move: (delta) => selectIndex(selectedIdx + delta, true),
    confirm: () => {
      sound('confirm');
      actions.onConfirm(paints[selectedIdx]);
    },
    back: () => {
      sound('back');
      actions.onBack();
    },
    setPaintId: (id) => {
      const idx = paints.findIndex((p) => p.id === id);
      if (idx >= 0) {
        selectedIdx = idx;
        syncUi();
      }
    },
  };
}
