import optionsBgUrl from './assets/optionsBg.webp';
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

/** Tiny WebAudio retro synth showroom tone (respects SFX setting) */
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
 * 80s arcade Ferrari showroom & paint selector: displays the live player Ferrari sprite
 * spinning across all 17 pre-baked 3D yaw angles on a glowing neon turntable, lets the
 * player cycle through 8 classic Maranello / Miami synthwave paint jobs, and applies the
 * chosen paint immediately to the player car & 3D crash sprites.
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

  const screenBg = el('img', 'car-select-bg');
  screenBg.src = optionsBgUrl;
  screenBg.alt = '';
  screenBg.draggable = false;
  overlay.appendChild(screenBg);

  const panel = el('div', 'car-select-panel');

  // Header
  const header = el('header', 'car-select-header');
  const kicker = el('span', 'car-select-kicker', "MIAMI GARAGE  ·  TESTAROSSA '86");
  const title = el('h2', 'car-select-title', 'SELECT YOUR COLOR');
  header.append(kicker, title);
  panel.appendChild(header);

  // Showroom stage row (◀ [live turntable canvas] ▶)
  const stageRow = el('div', 'car-select-stage-row');

  const prevBtn = el('button', 'car-select-arrow', '◀');
  prevBtn.type = 'button';
  prevBtn.setAttribute('aria-label', 'Previous car color');

  const stageWrap = el('div', 'car-select-stage');
  const stageCanvas = document.createElement('canvas');
  stageCanvas.className = 'car-select-canvas';
  stageCanvas.width = 620;
  stageCanvas.height = 248;
  const g = stageCanvas.getContext('2d')!;
  stageWrap.appendChild(stageCanvas);

  const nextBtn = el('button', 'car-select-arrow', '▶');
  nextBtn.type = 'button';
  nextBtn.setAttribute('aria-label', 'Next car color');

  stageRow.append(prevBtn, stageWrap, nextBtn);
  panel.appendChild(stageRow);

  // Paint name / badge readout
  const infoBar = el('div', 'car-select-info');
  const infoDot = el('span', 'car-select-dot');
  const infoText = el('div', 'car-select-info-text');
  const infoName = el('div', 'car-select-name');
  const infoTag = el('div', 'car-select-tagline');
  infoText.append(infoName, infoTag);
  const infoCount = el('span', 'car-select-count');
  infoBar.append(infoDot, infoText, infoCount);
  panel.appendChild(infoBar);

  // Metallic paint swatch row
  const swatchRow = el('div', 'car-select-swatches');
  swatchRow.setAttribute('role', 'radiogroup');
  swatchRow.setAttribute('aria-label', 'Car paint colors');

  const swatchBtns: HTMLButtonElement[] = paints.map((paint, idx) => {
    const btn = el('button', 'car-swatch');
    btn.type = 'button';
    btn.setAttribute('role', 'radio');
    btn.setAttribute('aria-label', paint.name);
    btn.title = paint.name;

    const chip = el('span', 'car-swatch-chip');
    chip.style.background = `linear-gradient(145deg, ${rgbStr(paint.highlight)} 0%, ${rgbStr(paint.mid)} 46%, ${rgbStr(paint.shadow)} 100%)`;
    const label = el('span', 'car-swatch-label', paint.name.split(' ')[0]);
    btn.append(chip, label);

    btn.addEventListener('click', () => {
      selectIndex(idx, true);
      btn.blur();
    });
    swatchRow.appendChild(btn);
    return btn;
  });
  panel.appendChild(swatchRow);

  // Footer confirm / back controls
  const footer = el('div', 'car-select-footer');
  const confirmBtn = el('button', 'car-select-btn car-select-confirm', 'ENTER  ·  DRIVE THIS CAR');
  confirmBtn.type = 'button';
  const backBtn = el('button', 'car-select-btn car-select-back', 'ESC  ·  BACK');
  backBtn.type = 'button';
  footer.append(confirmBtn, backBtn);
  panel.appendChild(footer);

  overlay.appendChild(panel);
  parent.appendChild(overlay);

  const sound = (kind: 'move' | 'confirm' | 'back'): void => {
    if (!actions.isSfxEnabled()) return;
    if (kind === 'move') playShowroomTone(460, 690, 0.055, 0.06);
    else if (kind === 'confirm') playShowroomTone(523, 1046, 0.14, 0.085);
    else playShowroomTone(380, 220, 0.09, 0.06);
  };

  const syncUi = (): void => {
    const paint = paints[selectedIdx];
    activeSet = actions.getSpriteForPaint(paint);
    infoName.textContent = paint.name;
    infoTag.textContent = paint.tagline;
    infoCount.textContent = `${selectedIdx + 1} / ${paints.length}`;
    infoDot.style.background = `linear-gradient(145deg, ${rgbStr(paint.highlight)} 0%, ${rgbStr(paint.mid)} 50%, ${rgbStr(paint.shadow)} 100%)`;
    infoDot.style.boxShadow = `0 0 12px ${rgbStr(paint.mid, 0.85)}`;
    panel.style.setProperty('--paint-accent', rgbStr(paint.mid));
    panel.style.setProperty('--paint-highlight', rgbStr(paint.highlight));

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

  prevBtn.addEventListener('click', () => {
    selectIndex(selectedIdx - 1, true);
    prevBtn.blur();
  });
  nextBtn.addEventListener('click', () => {
    selectIndex(selectedIdx + 1, true);
    nextBtn.blur();
  });
  confirmBtn.addEventListener('click', () => {
    sound('confirm');
    confirmBtn.blur();
    actions.onConfirm(paints[selectedIdx]);
  });
  backBtn.addEventListener('click', () => {
    sound('back');
    backBtn.blur();
    actions.onBack();
  });

  // Swipe left/right directly on the showroom turntable on touch screens
  let swipeStartX: number | null = null;
  stageWrap.addEventListener('pointerdown', (e) => {
    swipeStartX = e.clientX;
  });
  stageWrap.addEventListener('pointerup', (e) => {
    if (swipeStartX === null) return;
    const dx = e.clientX - swipeStartX;
    swipeStartX = null;
    if (Math.abs(dx) > 36) {
      selectIndex(selectedIdx + (dx < 0 ? 1 : -1), true);
    }
  });
  stageWrap.addEventListener('pointercancel', () => {
    swipeStartX = null;
  });

  /** Draws one frame of the glowing 80s neon Ferrari turntable showroom */
  const drawStage = (now: number): void => {
    const t = Math.max(0, (now - shownAt) / 1000);
    switchFlash = Math.max(0, switchFlash - 0.045);
    wheelTick += 0.14;

    const w = stageCanvas.width;
    const h = stageCanvas.height;
    const cx = w / 2;
    const paint = paints[selectedIdx];

    g.clearRect(0, 0, w, h);

    // Subtle synthwave backdrop gradient inside the showroom bay
    const bayGrad = g.createLinearGradient(0, 0, 0, h);
    bayGrad.addColorStop(0, 'rgba(12, 7, 30, 0.72)');
    bayGrad.addColorStop(0.56, 'rgba(34, 14, 62, 0.48)');
    bayGrad.addColorStop(0.62, 'rgba(18, 10, 36, 0.86)');
    bayGrad.addColorStop(1, 'rgba(8, 5, 18, 0.94)');
    g.fillStyle = bayGrad;
    g.fillRect(0, 0, w, h);

    // Overhead showroom spotlight beam tinted lightly to the chosen paint
    const spot = g.createRadialGradient(cx, 12, 16, cx, 118, 250);
    spot.addColorStop(0, rgbStr(paint.highlight, 0.24 + switchFlash * 0.2));
    spot.addColorStop(0.45, rgbStr(paint.mid, 0.14 + switchFlash * 0.12));
    spot.addColorStop(1, 'rgba(0, 0, 0, 0)');
    g.fillStyle = spot;
    g.fillRect(0, 0, w, h);

    // Horizon neon scanline & perspective OutRun floor grid
    const horizonY = 148;
    g.strokeStyle = 'rgba(44, 246, 255, 0.34)';
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(0, horizonY);
    g.lineTo(w, horizonY);
    g.stroke();

    // Horizontal perspective grid lines
    g.strokeStyle = 'rgba(255, 42, 133, 0.22)';
    g.lineWidth = 1;
    for (let i = 1; i <= 6; i++) {
      const frac = Math.pow(i / 6, 1.55);
      const y = horizonY + frac * (h - horizonY);
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(w, y);
      g.stroke();
    }
    // Radiating perspective floor rays
    g.strokeStyle = 'rgba(44, 246, 255, 0.16)';
    for (let k = -6; k <= 6; k++) {
      g.beginPath();
      g.moveTo(cx + k * 28, horizonY);
      g.lineTo(cx + k * 112, h);
      g.stroke();
    }

    // Glowing showroom turntable plinth
    const discY = 200;
    const discRx = 228;
    const discRy = 34;

    // Outer neon underglow halo
    const glow = g.createRadialGradient(cx, discY, 24, cx, discY, discRx * 1.15);
    glow.addColorStop(0, rgbStr(paint.mid, 0.38 + switchFlash * 0.28));
    glow.addColorStop(0.65, rgbStr(paint.mid, 0.12));
    glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    g.fillStyle = glow;
    g.fillRect(cx - discRx * 1.2, discY - discRy * 2.2, discRx * 2.4, discRy * 4.4);

    // Turntable deck surface
    g.save();
    g.beginPath();
    g.ellipse(cx, discY, discRx, discRy, 0, 0, Math.PI * 2);
    const deckGrad = g.createLinearGradient(0, discY - discRy, 0, discY + discRy);
    deckGrad.addColorStop(0, 'rgba(26, 20, 48, 0.92)');
    deckGrad.addColorStop(1, 'rgba(10, 8, 22, 0.96)');
    g.fillStyle = deckGrad;
    g.fill();
    g.lineWidth = 2.5;
    g.strokeStyle = rgbStr(paint.highlight, 0.55 + switchFlash * 0.35);
    g.stroke();

    // Inner cyan ring with subtle rotating tick highlights
    g.beginPath();
    g.ellipse(cx, discY, discRx - 14, discRy - 5, 0, 0, Math.PI * 2);
    g.lineWidth = 1.2;
    g.strokeStyle = 'rgba(44, 246, 255, 0.42)';
    g.stroke();
    g.restore();

    // Smooth continuous 3D yaw sweep across all 17 pre-baked Ferrari angles
    const yawNorm = Math.sin(t * 0.92) * 0.88;
    const count = activeSet.count;
    const frameIdx = Math.max(
      0,
      Math.min(count - 1, Math.round(((yawNorm + 1) / 2) * (count - 1))),
    );
    const wheelFrame = Math.floor(wheelTick) % 2;
    const carFrame = activeSet.frames[frameIdx][wheelFrame];

    const scale = 1.32;
    const dw = Math.round(carFrame.width * scale);
    const dh = Math.round(carFrame.height * scale);
    const bobY = Math.sin(t * 2.4) * 1.5;
    const dx = Math.round(cx - dw / 2);
    const dy = Math.round(discY - dh * 0.78 + bobY);

    // Grounded soft elliptical shadow beneath the Ferrari
    g.save();
    const shGrad = g.createRadialGradient(
      cx + yawNorm * 10,
      discY + 2,
      20,
      cx + yawNorm * 10,
      discY + 2,
      166,
    );
    shGrad.addColorStop(0, 'rgba(0, 0, 0, 0.72)');
    shGrad.addColorStop(0.6, 'rgba(0, 0, 0, 0.42)');
    shGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    g.fillStyle = shGrad;
    g.beginPath();
    g.ellipse(cx + yawNorm * 10, discY + 2, 166, 22, 0, 0, Math.PI * 2);
    g.fill();
    g.restore();

    // Draw the crisp 16-bit Ferrari Testarossa sprite
    g.imageSmoothingEnabled = false;
    g.drawImage(carFrame, dx, dy, dw, dh);

    // Quick showroom paint-swap shimmer sweep over the turntable
    if (switchFlash > 0.02) {
      g.save();
      g.globalAlpha = switchFlash * 0.35;
      g.fillStyle = rgbStr(paint.highlight);
      g.beginPath();
      g.ellipse(cx, discY, discRx * (1.12 - switchFlash * 0.25), discRy * 1.1, 0, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }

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
