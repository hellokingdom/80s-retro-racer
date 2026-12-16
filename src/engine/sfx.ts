import type { CollectibleKind } from '../types';

/**
 * Lightweight WebAudio 80s synthwave SFX (musical note pickup chimes & tier-up arpeggios).
 * Kept crisp and subtle so it complements music playback without clashing, and gated by the
 * Options screen's SFX toggle.
 */

let ctx: AudioContext | null = null;
let noiseBuf: AudioBuffer | null = null;

function audio(): AudioContext | null {
  try {
    const AudioCtx =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    ctx ??= new AudioCtx();
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

function shortNoiseBuffer(ac: AudioContext): AudioBuffer {
  if (noiseBuf && noiseBuf.sampleRate === ac.sampleRate) return noiseBuf;
  const len = Math.max(1, Math.floor(ac.sampleRate * 0.04));
  const buf = ac.createBuffer(1, len, ac.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  noiseBuf = buf;
  return buf;
}

function noiseTick(ac: AudioContext, freq: number, duration: number, gain: number): void {
  const t0 = ac.currentTime;
  const src = ac.createBufferSource();
  src.buffer = shortNoiseBuffer(ac);
  const filter = ac.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(freq, t0);
  filter.Q.setValueAtTime(1.6, t0);
  const amp = ac.createGain();
  amp.gain.setValueAtTime(0.0001, t0);
  amp.gain.linearRampToValueAtTime(gain, t0 + 0.003);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
  src.connect(filter);
  filter.connect(amp);
  amp.connect(ac.destination);
  src.start(t0);
  src.stop(t0 + duration + 0.01);
}

function tone(
  ac: AudioContext,
  freq: number,
  startOffset: number,
  duration: number,
  gain: number,
  type: OscillatorType = 'triangle',
  endFreq?: number,
): void {
  const t0 = ac.currentTime + startOffset;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (endFreq !== undefined) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), t0 + duration);
  }
  amp.gain.setValueAtTime(0.0001, t0);
  amp.gain.linearRampToValueAtTime(gain, t0 + 0.008);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
  osc.connect(amp);
  amp.connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + duration + 0.01);
}

/** Bright C-major pentatonic climb (C5..E6) for consecutive note pickups */
const PENTATONIC = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51] as const;

export function playPickupSfx(kind: CollectibleKind, pickupCount: number): void {
  const ac = audio();
  if (!ac) return;
  const base = PENTATONIC[(Math.max(1, pickupCount) - 1) % PENTATONIC.length];

  if (kind === 'vinyl') {
    // Sparkling synthwave chord shimmer for golden/magenta vinyls
    tone(ac, 523.25, 0, 0.22, 0.075, 'triangle');
    tone(ac, 659.25, 0.035, 0.24, 0.065, 'triangle');
    tone(ac, 783.99, 0.07, 0.26, 0.06, 'sine');
    tone(ac, 1046.5, 0.105, 0.3, 0.065, 'sine', 1058);
  } else if (kind === 'doubleNote') {
    // Quick ascending fifth chime
    tone(ac, base, 0, 0.13, 0.07, 'triangle');
    tone(ac, base * 1.498, 0.045, 0.18, 0.065, 'sine', base * 1.52);
  } else {
    // Crisp crystalline synth pluck + octave sparkle
    tone(ac, base, 0, 0.12, 0.065, 'triangle');
    tone(ac, base * 2, 0.012, 0.09, 0.032, 'sine');
  }
}

export function playTierUpSfx(hyper: boolean): void {
  const ac = audio();
  if (!ac) return;
  const notes = hyper ? [523.25, 659.25, 783.99, 1046.5, 1318.51] : [440, 554.37, 659.25, 880];
  notes.forEach((f, i) => {
    tone(ac, f, i * 0.055, 0.22, 0.07, i === notes.length - 1 ? 'sine' : 'triangle');
  });
}

/**
 * Tactile 80s synth-road thump + crisp tire snap when running over a glowing beat line across
 * the track. Bar downbeats hit slightly deeper/brighter, and on-beat (PERFECT) crossings add a
 * subtle crystalline synth ping.
 */
export function playBeatLineSfx(downbeat: boolean, perfect: boolean): void {
  const ac = audio();
  if (!ac) return;

  // 1. Punchy road-strip thump (matches the suspension bump)
  tone(ac, downbeat ? 150 : 125, 0, downbeat ? 0.068 : 0.05, downbeat ? 0.11 : 0.075, 'sine', downbeat ? 46 : 52);

  // 2. Crisp tire-over-strip transient snap
  noiseTick(ac, downbeat ? 3100 : 2600, downbeat ? 0.026 : 0.02, downbeat ? 0.055 : 0.038);

  // 3. Subtle retro synth pulse body
  tone(ac, downbeat ? 220 : 185, 0, 0.045, downbeat ? 0.038 : 0.024, 'triangle', downbeat ? 110 : 120);

  // 4. Sparkling harmonic ping when hitting the line right on the beat
  if (perfect) {
    tone(ac, downbeat ? 880 : 659.25, 0.004, 0.078, 0.042, 'sine', downbeat ? 1046.5 : 783.99);
  }
}
