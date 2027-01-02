import type { CollectibleKind, RouteId } from '../types';
import type { DriverId } from '../menu/drivers';
import ohYeahUrl from '../assets/voices/oh_yeah.mp3';
import partyTimeUrl from '../assets/voices/party_time.mp3';
import awesomeUrl from '../assets/voices/awesome.mp3';
import feelTheBeatUrl from '../assets/voices/feel_the_beat.mp3';
import count3Url from '../assets/voices/count_3.mp3';
import count2Url from '../assets/voices/count_2.mp3';
import count1Url from '../assets/voices/count_1.mp3';
import countGoUrl from '../assets/voices/count_go.mp3';
import hitTheGasUrl from '../assets/voices/hit_the_gas.mp3';
import forkAheadUrl from '../assets/voices/fork_ahead.mp3';
import superModeUrl from '../assets/voices/super_mode.mp3';
import ultraGrooveUrl from '../assets/voices/ultra_groove.mp3';
import hyperModeUrl from '../assets/voices/hyper_mode.mp3';
import sickDriftUrl from '../assets/voices/sick_drift.mp3';
import turboBoostUrl from '../assets/voices/turbo_boost.mp3';
import watchThePaintUrl from '../assets/voices/watch_the_paint.mp3';
import finishDriveUrl from '../assets/voices/finish_drive.mp3';
import checkeredFlagUrl from '../assets/voices/checkered_flag.mp3';
import routeForestUrl from '../assets/voices/route_forest.mp3';
import routeBeachUrl from '../assets/voices/route_beach.mp3';
import routeRuinsUrl from '../assets/voices/route_ruins.mp3';
import routeWoodsUrl from '../assets/voices/route_woods.mp3';
import routeNeonUrl from '../assets/voices/route_neon.mp3';
import routeCoastUrl from '../assets/voices/route_coast.mp3';
import routeTempleUrl from '../assets/voices/route_temple.mp3';
import routeAutumnUrl from '../assets/voices/route_autumn.mp3';
import routeMistUrl from '../assets/voices/route_mist.mp3';
import routeCanyonUrl from '../assets/voices/route_canyon.mp3';
import routeDowntownUrl from '../assets/voices/route_downtown.mp3';
import routeCausewayUrl from '../assets/voices/route_causeway.mp3';
import routeDesertUrl from '../assets/voices/route_desert.mp3';
import routeSurfUrl from '../assets/voices/route_surf.mp3';
import chainDriftUrl from '../assets/voices/chain_drift.mp3';
import doubleDriftUrl from '../assets/voices/double_drift.mp3';
import tripleChainUrl from '../assets/voices/triple_chain.mp3';
import closeCallUrl from '../assets/voices/close_call.mp3';
import tooCloseUrl from '../assets/voices/too_close.mp3';
import perfectBoostUrl from '../assets/voices/perfect_boost.mp3';
import onBeatTurboUrl from '../assets/voices/on_beat_turbo.mp3';
import checkpointUrl from '../assets/voices/checkpoint.mp3';
import miracleSaveUrl from '../assets/voices/miracle_save.mp3';
import timeLowUrl from '../assets/voices/time_low.mp3';
import timeUpUrl from '../assets/voices/time_up.mp3';
import timeOverUrl from '../assets/voices/time_over.mp3';
import extraTimeUrl from '../assets/voices/extra_time.mp3';
import selectDriverUrl from '../assets/voices/select_driver.mp3';
import nameDanUrl from '../assets/voices/name_dan.mp3';
import nameEllaUrl from '../assets/voices/name_ella.mp3';
import nameGeorgeUrl from '../assets/voices/name_george.mp3';
import danPick1Url from '../assets/voices/dan_pick_1.mp3';
import danPick2Url from '../assets/voices/dan_pick_2.mp3';
import danGo1Url from '../assets/voices/dan_go_1.mp3';
import danGo2Url from '../assets/voices/dan_go_2.mp3';
import danStart1Url from '../assets/voices/dan_start_1.mp3';
import danStart2Url from '../assets/voices/dan_start_2.mp3';
import danWinUrl from '../assets/voices/dan_win.mp3';
import danLoseUrl from '../assets/voices/dan_lose.mp3';
import ellaPick1Url from '../assets/voices/ella_pick_1.mp3';
import ellaPick2Url from '../assets/voices/ella_pick_2.mp3';
import ellaGo1Url from '../assets/voices/ella_go_1.mp3';
import ellaGo2Url from '../assets/voices/ella_go_2.mp3';
import ellaStart1Url from '../assets/voices/ella_start_1.mp3';
import ellaStart2Url from '../assets/voices/ella_start_2.mp3';
import ellaWinUrl from '../assets/voices/ella_win.mp3';
import ellaLoseUrl from '../assets/voices/ella_lose.mp3';
import georgePick1Url from '../assets/voices/george_pick_1.mp3';
import georgePick2Url from '../assets/voices/george_pick_2.mp3';
import georgeGo1Url from '../assets/voices/george_go_1.mp3';
import georgeGo2Url from '../assets/voices/george_go_2.mp3';
import georgeStart1Url from '../assets/voices/george_start_1.mp3';
import georgeStart2Url from '../assets/voices/george_start_2.mp3';
import georgeWinUrl from '../assets/voices/george_win.mp3';
import georgeLoseUrl from '../assets/voices/george_lose.mp3';
import engineIdleUrl from '../assets/sfx/engine_idle.mp3';
import engineMidUrl from '../assets/sfx/engine_mid.mp3';
import engineHighUrl from '../assets/sfx/engine_high.mp3';

/**
 * Lightweight WebAudio 80s synthwave SFX:
 * - Musical note pickup chimes & tier-up arpeggios
 * - Road beat-line thumps & on-beat pings
 * - Continuous Ferrari flat-12 engine synth (5-gear RPM + upshift pops + turbo whoosh)
 * - Continuous tire skidding screech (dual resonant slip-stick formants + asphalt scrub)
 *   and off-road gravel rumble
 *
 * Kept warm and well-balanced so it complements music playback without clashing, and gated
 * by the Options screen's SFX toggle (plus muted automatically on menus and hidden tabs).
 */

let ctx: AudioContext | null = null;
let noiseBuf: AudioBuffer | null = null;
let loopNoiseBuf: AudioBuffer | null = null;
let unlockBound = false;
/** Last time a resume was asked for (they're retried, but not every frame) */
let lastResumeAt = -Infinity;
const RESUME_RETRY_MS = 1000;

/**
 * Asks a paused audio context to run again. Whether that's allowed is up to the browser:
 * after a tap or key press, or straight away where it allows sound without one (Chrome
 * does for a site added to the Android home screen or installed on desktop). Taps and
 * keys always try now; otherwise it's retried at most once a second, so sound starts as
 * soon as the browser lets it even when the only input is a controller (which doesn't
 * count as a gesture).
 */
function resumeAudio(force = false): void {
  if (held || !ctx || ctx.state === 'running' || ctx.state === 'closed') return;
  const now = performance.now();
  if (!force && now - lastResumeAt < RESUME_RETRY_MS) return;
  lastResumeAt = now;
  ctx.resume().catch(() => {});
}

/** Game paused: every sound stops where it is, and carries on from there afterwards */
let held = false;
export function holdAudio(hold: boolean): void {
  held = hold;
  if (!hold) resumeAudio(true);
  else if (ctx?.state === 'running') ctx.suspend().catch(() => {});
}

function bindUnlock(): void {
  if (unlockBound || typeof window === 'undefined') return;
  unlockBound = true;
  const unlock = (): void => resumeAudio(true);
  window.addEventListener('pointerdown', unlock, { passive: true });
  window.addEventListener('pointerup', unlock, { passive: true });
  window.addEventListener('keydown', unlock, { passive: true });
  window.addEventListener('gamepadconnected', unlock);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) silenceCarAudio();
    else resumeAudio(true);
  });
}

/**
 * The shared audio context, created on first use and nudged to run (see resumeAudio).
 * Callers check `state === 'running'` before scheduling anything. Car audio and vocals
 * pass `requireGesture` so they don't create the context on their own before anything
 * else has needed sound; it's created by the first pickup, beat line or callout.
 */
function audio(requireGesture = false): AudioContext | null {
  bindUnlock();
  try {
    const AudioCtx =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!ctx) {
      if (requireGesture && !navigator.userActivation?.hasBeenActive && !autoplayLikely()) return null;
      ctx = new AudioCtx();
    }
    resumeAudio();
    return ctx;
  } catch {
    return null;
  }
}

/** Installed (home screen / desktop app): Chrome lets these play sound without a tap */
function autoplayLikely(): boolean {
  return matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches;
}

function longNoiseBuffer(ac: AudioContext): AudioBuffer {
  if (loopNoiseBuf && loopNoiseBuf.sampleRate === ac.sampleRate) return loopNoiseBuf;
  const len = Math.max(1, Math.floor(ac.sampleRate * 2.0));
  const buf = ac.createBuffer(1, len, ac.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  loopNoiseBuf = buf;
  return buf;
}

function makeWarmDriveCurve(): Float32Array<ArrayBuffer> {
  const n = 256;
  const curve = new Float32Array(new ArrayBuffer(n * 4));
  for (let i = 0; i < n; i++) {
    const x = (i * 2) / (n - 1) - 1;
    curve[i] = Math.tanh(1.65 * x);
  }
  return curve;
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

// --- Classic 80s Roland Juno-106 / Jupiter-8 Polysynth Engine (Note Progression & Vinyl Chords) ---

let synthBus: DynamicsCompressorNode | null = null;
let synthBusCtx: AudioContext | null = null;

function getSynthBus(ac: AudioContext): AudioNode {
  if (synthBus && synthBusCtx === ac) return synthBus;
  const comp = ac.createDynamicsCompressor();
  comp.threshold.value = -14;
  comp.knee.value = 12;
  comp.ratio.value = 4;
  comp.attack.value = 0.004;
  comp.release.value = 0.14;
  comp.connect(ac.destination);
  synthBus = comp;
  synthBusCtx = ac;
  return comp;
}

const midiHz = (midi: number): number => 440 * Math.pow(2, (midi - 69) / 12);

interface RolandVoiceOpts {
  startOffset?: number;
  duration: number;
  gain: number;
  attack?: number;
  filterStart: number;
  filterEnd: number;
  filterDecay?: number;
  q?: number;
  detuneCents?: number;
  pan?: number;
  subGain?: number;
}

/**
 * Single classic 80s Roland Juno/Jupiter polysynth voice:
 * stereo-chorus detuned dual sawtooths (+ optional Juno sub-square) routed through a
 * resonant lowpass filter envelope with warm analog roll-off.
 */
function rolandVoice(ac: AudioContext, freq: number, opts: RolandVoiceOpts): void {
  const t0 = ac.currentTime + (opts.startOffset ?? 0);
  const attack = opts.attack ?? 0.007;
  const dur = opts.duration;
  const detune = opts.detuneCents ?? 8;
  const out = getSynthBus(ac);

  const filter = ac.createBiquadFilter();
  filter.type = 'lowpass';
  filter.Q.setValueAtTime(opts.q ?? 3.4, t0);
  filter.frequency.setValueAtTime(Math.min(7200, Math.max(120, opts.filterStart)), t0);
  filter.frequency.exponentialRampToValueAtTime(
    Math.min(6000, Math.max(90, opts.filterEnd)),
    t0 + (opts.filterDecay ?? Math.min(dur * 0.72, 0.32)),
  );

  const amp = ac.createGain();
  amp.gain.setValueAtTime(0.0001, t0);
  amp.gain.linearRampToValueAtTime(opts.gain, t0 + attack);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

  // Dual detuned sawtooth oscillators (Juno-106 Chorus I/II shimmer)
  const sawA = ac.createOscillator();
  const sawB = ac.createOscillator();
  sawA.type = 'sawtooth';
  sawB.type = 'sawtooth';
  sawA.frequency.setValueAtTime(freq, t0);
  sawB.frequency.setValueAtTime(freq, t0);
  sawA.detune.setValueAtTime(-detune, t0);
  sawB.detune.setValueAtTime(detune, t0);

  sawA.connect(filter);
  sawB.connect(filter);

  if (opts.subGain && opts.subGain > 0) {
    const sub = ac.createOscillator();
    const subAmp = ac.createGain();
    sub.type = 'square';
    sub.frequency.setValueAtTime(freq * 0.5, t0);
    subAmp.gain.value = opts.subGain;
    sub.connect(subAmp).connect(filter);
    sub.start(t0);
    sub.stop(t0 + dur + 0.02);
  }

  filter.connect(amp);
  if (typeof ac.createStereoPanner === 'function' && opts.pan !== undefined && opts.pan !== 0) {
    const panner = ac.createStereoPanner();
    panner.pan.setValueAtTime(opts.pan, t0);
    amp.connect(panner).connect(out);
  } else {
    amp.connect(out);
  }

  sawA.start(t0);
  sawB.start(t0);
  sawA.stop(t0 + dur + 0.02);
  sawB.stop(t0 + dur + 0.02);
}

/**
 * Classic 80s OutRun / Synthwave 4-chord progression (vi - IV - I - V: Am9 -> Fmaj9 -> Cmaj9 -> G6/9).
 * Each row of notes arpeggiates upward through the current chord, and hitting a vinyl record
 * unleashes a huge multi-voice Roland Jupiter/Juno brass-pad chord and resolves to the next chord.
 */
interface SynthChord {
  /** Ascending MIDI notes played as you collect notes along a row */
  arp: readonly number[];
  /** Deep sub-bass MIDI root for the vinyl power chord */
  bass: number;
  /** Lush 6-voice chord voicing for the big Roland vinyl chord */
  voicing: readonly number[];
  /** Sparkling top harmonic for the vinyl shimmer */
  sparkle: number;
}

const SYNTH_PROGRESSION: readonly SynthChord[] = [
  // Am9
  {
    arp: [69, 71, 72, 76, 79, 81, 83, 88],
    bass: 45,
    voicing: [57, 64, 67, 71, 72, 76],
    sparkle: 81,
  },
  // Fmaj9
  {
    arp: [65, 67, 69, 72, 76, 77, 79, 84],
    bass: 41,
    voicing: [53, 60, 64, 67, 69, 72],
    sparkle: 76,
  },
  // Cmaj9
  {
    arp: [64, 67, 71, 72, 74, 76, 79, 84],
    bass: 48,
    voicing: [60, 67, 71, 74, 76, 79],
    sparkle: 84,
  },
  // G6/9
  {
    arp: [67, 69, 71, 74, 76, 79, 81, 83],
    bass: 43,
    voicing: [55, 62, 64, 69, 71, 74],
    sparkle: 79,
  },
];

let progChordIdx = 0;
let progStepIdx = 0;
let lastPickupMs = -Infinity;
let chordJustResolved = false;

export function playPickupSfx(kind: CollectibleKind, pickupCount: number): void {
  const ac = audio();
  if (!ac) return;

  const nowMs = performance.now();
  if (pickupCount <= 1) {
    progChordIdx = 0;
    progStepIdx = 0;
    chordJustResolved = false;
  } else if (nowMs - lastPickupMs > 1400) {
    // New row of notes: step to the next chord in the 4-bar 80s progression
    if (!chordJustResolved) {
      progChordIdx = (progChordIdx + 1) % SYNTH_PROGRESSION.length;
    }
    progStepIdx = 0;
    chordJustResolved = false;
  }
  lastPickupMs = nowMs;

  const chord = SYNTH_PROGRESSION[progChordIdx];

  if (kind === 'vinyl') {
    // BIG lush 80s Roland Jupiter-8 / Juno-106 stereo power chord!
    // 1. Deep punchy Juno sub-bass root
    rolandVoice(ac, midiHz(chord.bass), {
      duration: 0.95,
      gain: 0.055,
      attack: 0.012,
      filterStart: 900,
      filterEnd: 180,
      filterDecay: 0.45,
      q: 2.2,
      detuneCents: 6,
      subGain: 0.35,
    });

    // 2. Wide 6-voice Roland brass/pad chord (gently strummed across 0..45ms with stereo spread)
    const pans = [-0.65, 0.65, -0.35, 0.35, -0.18, 0.18];
    chord.voicing.forEach((midi, idx) => {
      const f = midiHz(midi);
      rolandVoice(ac, f, {
        startOffset: idx * 0.009,
        duration: 0.92 + idx * 0.04,
        gain: 0.025,
        attack: 0.018,
        filterStart: Math.min(6200, f * 8.5),
        filterEnd: f * 2.1,
        filterDecay: 0.52,
        q: 3.6,
        detuneCents: 10,
        pan: pans[idx % pans.length],
      });
    });

    // 3. Sparkling upper octave shimmer (classic Roland D-50 / Juno sparkle)
    const topHz = midiHz(chord.sparkle);
    rolandVoice(ac, topHz, {
      startOffset: 0.045,
      duration: 0.72,
      gain: 0.024,
      attack: 0.01,
      filterStart: 6800,
      filterEnd: topHz * 2.4,
      filterDecay: 0.42,
      q: 2.8,
      detuneCents: 12,
      pan: 0,
    });

    // Advance the progression for the next row
    progChordIdx = (progChordIdx + 1) % SYNTH_PROGRESSION.length;
    progStepIdx = 0;
    chordJustResolved = true;
    return;
  }

  const step = Math.min(chord.arp.length - 1, progStepIdx);
  const f = midiHz(chord.arp[step]);
  // Filter opens progressively brighter as you climb further up the row!
  const brightness = 1 + (step / Math.max(1, chord.arp.length - 1)) * 0.55;
  const pan = (step % 2 === 0 ? -1 : 1) * 0.28;

  if (kind === 'doubleNote') {
    // Lush 2-note Roland brass dyad (current step + chord harmony above)
    const harmMidi = chord.arp[Math.min(chord.arp.length - 1, step + 2)];
    const f2 = midiHz(harmMidi);
    rolandVoice(ac, f, {
      duration: 0.34,
      gain: 0.036,
      attack: 0.007,
      filterStart: f * 6.5 * brightness,
      filterEnd: f * 1.9,
      filterDecay: 0.22,
      q: 3.8,
      detuneCents: 9,
      pan: -0.35,
      subGain: 0.22,
    });
    rolandVoice(ac, f2, {
      startOffset: 0.018,
      duration: 0.38,
      gain: 0.032,
      attack: 0.008,
      filterStart: f2 * 7.2 * brightness,
      filterEnd: f2 * 2.0,
      filterDecay: 0.25,
      q: 4.0,
      detuneCents: 10,
      pan: 0.35,
    });
  } else {
    // Classic Roland Juno-106 arpeggio pluck with snappy resonant filter sweep
    rolandVoice(ac, f, {
      duration: 0.27,
      gain: 0.038,
      attack: 0.006,
      filterStart: f * 6.0 * brightness,
      filterEnd: f * 1.85,
      filterDecay: 0.19,
      q: 3.5,
      detuneCents: 8,
      pan,
      subGain: step % 2 === 0 ? 0.18 : 0,
    });
  }

  progStepIdx = Math.min(chord.arp.length - 1, progStepIdx + 1);
  chordJustResolved = false;
}

export function playTierUpSfx(hyper: boolean): void {
  const ac = audio();
  if (!ac) return;
  // Bold 80s Roland brass fanfare chord on tier-up
  const chordMidi = hyper ? [60, 64, 67, 71, 74, 79, 84] : [57, 61, 64, 69, 73];
  chordMidi.forEach((midi, i) => {
    const f = midiHz(midi);
    rolandVoice(ac, f, {
      startOffset: i * 0.045,
      duration: hyper ? 0.78 : 0.52,
      gain: 0.026,
      attack: 0.012,
      filterStart: Math.min(6400, f * 8.0),
      filterEnd: f * 2.2,
      filterDecay: 0.38,
      q: 3.6,
      detuneCents: 10,
      pan: (i % 2 === 0 ? -1 : 1) * 0.4,
      subGain: i === 0 ? 0.3 : 0,
    });
  });
}

/**
 * Tactile 80s synth-road thump + crisp tire snap when running over a glowing beat line across
 * the track. Bar downbeats hit slightly deeper/brighter.
 */
export function playBeatLineSfx(downbeat: boolean): void {
  const ac = audio();
  if (!ac) return;

  // 1. Punchy road-strip thump (matches the suspension bump)
  tone(ac, downbeat ? 150 : 125, 0, downbeat ? 0.068 : 0.05, downbeat ? 0.11 : 0.075, 'sine', downbeat ? 46 : 52);

  // 2. Crisp tire-over-strip transient snap
  noiseTick(ac, downbeat ? 3100 : 2600, downbeat ? 0.026 : 0.02, downbeat ? 0.055 : 0.038);

  // 3. Subtle retro synth pulse body
  tone(ac, downbeat ? 220 : 185, 0, 0.045, downbeat ? 0.038 : 0.024, 'triangle', downbeat ? 110 : 120);
}

export interface CarAudioInput {
  enabled: boolean;
  /** True during countdown / racing / finished (false on menus) */
  active: boolean;
  /** True on starting grid countdown */
  countdown: boolean;
  /** Current speed / MAX_SPEED (can exceed 1.0 under turbo boost) */
  speedRatio: number;
  /** 0..1 throttle effort (gas pressed or autopilot accelerating) */
  throttle: number;
  /** True when brakes are applied */
  braking: boolean;
  /** Absolute drift slip angle (0..~0.85) */
  absDrift: number;
  /** Sustained drift depth (0..1) — escalates tire howl and harmonic grit */
  driftDepth: number;
  /** Current mini-turbo charge tier (0..3) */
  driftTier: number;
  /** True when tyres are off the tarmac */
  offRoad: boolean;
  /** True during turbo exit boost */
  boosting: boolean;
  /** True while crashed / recovering */
  crashed: boolean;
  /** Frame delta in seconds */
  dt: number;
}

interface EngineSampleRig {
  idleSrc: AudioBufferSourceNode;
  midSrc: AudioBufferSourceNode;
  highSrc: AudioBufferSourceNode;
  idleGain: GainNode;
  midGain: GainNode;
  highGain: GainNode;
  filter: BiquadFilterNode;
  masterGain: GainNode;
}

interface CarSynth {
  ac: AudioContext;
  // Fallback synth Ferrari flat-12 engine voice (smoothly muted once real samples load)
  oscSub: OscillatorNode;
  oscMain: OscillatorNode;
  oscFifth: OscillatorNode;
  oscOct: OscillatorNode;
  engineFilter: BiquadFilterNode;
  engineGain: GainNode;
  // 3-layer sampled Ferrari flat-12 engine rig (idle / mid / high RPM loops)
  samples: EngineSampleRig | null;
  samplesLoading: boolean;
  // Tire skid (dual resonant slip-stick formants + asphalt scrub + tonal full-skid screech)
  skidBp1: BiquadFilterNode;
  skidBp2: BiquadFilterNode;
  skidBp2Gain: GainNode;
  skidGain: GainNode;
  screechOsc1: OscillatorNode;
  screechOsc2: OscillatorNode;
  screechFilter: BiquadFilterNode;
  screechFmGain: GainNode;
  screechGain: GainNode;
  // Off-road gravel / dirt shoulder rumble
  gravelLp: BiquadFilterNode;
  gravelGain: GainNode;
  // Tracked state for smooth RPM, gear shift pops, turbo whoosh & skid entry chirp
  rpm: number;
  prevGear: number;
  wasBoosting: boolean;
  wasFullSkid: boolean;
  wobblePhase: number;
}

let carSynth: CarSynth | null = null;

/**
 * Trims MP3 encoder padding from start/end and applies a sample-accurate 220ms equal-power
 * crossfade so WebAudio `loop = true` wraps seamlessly with zero click or silence blip.
 */
function makeSeamlessLoopBuffer(ac: AudioContext, src: AudioBuffer): AudioBuffer {
  const sr = src.sampleRate;
  const trim = Math.min(Math.floor(sr * 0.065), Math.floor(src.length * 0.05));
  const usable = src.length - trim * 2;
  const xf = Math.min(Math.floor(sr * 0.22), Math.floor(usable * 0.15));
  const outLen = usable - xf;
  if (outLen <= sr * 0.5) return src;
  const out = ac.createBuffer(src.numberOfChannels, outLen, sr);
  for (let ch = 0; ch < src.numberOfChannels; ch++) {
    const inp = src.getChannelData(ch);
    const dst = out.getChannelData(ch);
    for (let i = 0; i < outLen; i++) {
      dst[i] = inp[trim + i];
    }
    for (let i = 0; i < xf; i++) {
      const a = (i / xf) * Math.PI * 0.5;
      const head = inp[trim + i];
      const tail = inp[trim + outLen + i];
      dst[i] = head * Math.sin(a) + tail * Math.cos(a);
    }
  }
  return out;
}

let engineRawBytes: Promise<[ArrayBuffer, ArrayBuffer, ArrayBuffer] | null> | null = null;
function fetchEngineBytes(): Promise<[ArrayBuffer, ArrayBuffer, ArrayBuffer] | null> {
  if (!engineRawBytes) {
    engineRawBytes = Promise.all(
      [engineIdleUrl, engineMidUrl, engineHighUrl].map((u) =>
        fetch(u).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(u)))),
      ),
    )
      .then((arr) => arr as [ArrayBuffer, ArrayBuffer, ArrayBuffer])
      .catch(() => null);
  }
  return engineRawBytes;
}

function attachEngineSamples(synth: CarSynth): void {
  if (synth.samples || synth.samplesLoading) return;
  synth.samplesLoading = true;
  const ac = synth.ac;
  void fetchEngineBytes()
    .then(async (raw) => {
      if (!raw || carSynth !== synth) return;
      const [idleBuf, midBuf, highBuf] = await Promise.all(
        raw.map((b) => ac.decodeAudioData(b.slice(0)).then((d) => makeSeamlessLoopBuffer(ac, d))),
      );
      if (carSynth !== synth || ac.state === 'closed') return;

      const filter = ac.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 3200;
      filter.Q.value = 0.7;

      const masterGain = ac.createGain();
      masterGain.gain.value = 0;

      const makeLayer = (buf: AudioBuffer): { src: AudioBufferSourceNode; gain: GainNode } => {
        const src = ac.createBufferSource();
        src.buffer = buf;
        src.loop = true;
        const gain = ac.createGain();
        gain.gain.value = 0;
        src.connect(gain).connect(filter);
        src.start();
        return { src, gain };
      };

      const idle = makeLayer(idleBuf);
      const mid = makeLayer(midBuf);
      const high = makeLayer(highBuf);
      filter.connect(masterGain).connect(ac.destination);

      synth.samples = {
        idleSrc: idle.src,
        midSrc: mid.src,
        highSrc: high.src,
        idleGain: idle.gain,
        midGain: mid.gain,
        highGain: high.gain,
        filter,
        masterGain,
      };
      // Quiet the temporary oscillator fallback smoothly now that real samples are live
      synth.engineGain.gain.setTargetAtTime(0, ac.currentTime, 0.06);
    })
    .catch(() => {
      synth.samplesLoading = false;
    });
}

function ensureCarSynth(ac: AudioContext): CarSynth {
  if (carSynth && carSynth.ac === ac) {
    attachEngineSamples(carSynth);
    return carSynth;
  }

  // --- 1. Ferrari Flat-12 Engine Chain ---
  const oscSub = ac.createOscillator();
  const oscMain = ac.createOscillator();
  const oscFifth = ac.createOscillator();
  const oscOct = ac.createOscillator();

  oscSub.type = 'sine';
  oscMain.type = 'sawtooth';
  oscFifth.type = 'sawtooth';
  oscOct.type = 'triangle';
  oscFifth.detune.value = 3;
  oscOct.detune.value = -4;

  const gSub = ac.createGain();
  const gMain = ac.createGain();
  const gFifth = ac.createGain();
  const gOct = ac.createGain();
  gSub.gain.value = 0.44;
  gMain.gain.value = 0.46;
  gFifth.gain.value = 0.28;
  gOct.gain.value = 0.16;

  const shaper = ac.createWaveShaper();
  shaper.curve = makeWarmDriveCurve();
  shaper.oversample = '2x';

  const engineFilter = ac.createBiquadFilter();
  engineFilter.type = 'lowpass';
  engineFilter.frequency.value = 260;
  engineFilter.Q.value = 1.9;

  const engineGain = ac.createGain();
  engineGain.gain.value = 0;

  oscSub.connect(gSub).connect(shaper);
  oscMain.connect(gMain).connect(shaper);
  oscFifth.connect(gFifth).connect(shaper);
  oscOct.connect(gOct).connect(shaper);
  shaper.connect(engineFilter).connect(engineGain).connect(ac.destination);

  oscSub.start();
  oscMain.start();
  oscFifth.start();
  oscOct.start();

  // --- 2. Tire Skid & Off-Road Gravel Noise Source ---
  const noiseSrc = ac.createBufferSource();
  noiseSrc.buffer = longNoiseBuffer(ac);
  noiseSrc.loop = true;

  // Primary rubber slip-stick squeal formant + LFO chatter modulation
  const skidBp1 = ac.createBiquadFilter();
  skidBp1.type = 'bandpass';
  skidBp1.frequency.value = 1050;
  skidBp1.Q.value = 9.5;

  const skidLfo = ac.createOscillator();
  const skidLfoDepth = ac.createGain();
  skidLfo.type = 'sine';
  skidLfo.frequency.value = 13.5;
  skidLfoDepth.gain.value = 42;
  skidLfo.connect(skidLfoDepth).connect(skidBp1.frequency);
  skidLfo.start();

  // Secondary high tire howl formant (opens up on deep drifts)
  const skidBp2 = ac.createBiquadFilter();
  skidBp2.type = 'bandpass';
  skidBp2.frequency.value = 2000;
  skidBp2.Q.value = 11.5;

  const skidBp2Gain = ac.createGain();
  skidBp2Gain.gain.value = 0.25;

  // Broad rubber-on-tarmac scrub texture
  const skidScrub = ac.createBiquadFilter();
  skidScrub.type = 'bandpass';
  skidScrub.frequency.value = 1450;
  skidScrub.Q.value = 1.1;

  const skidScrubGain = ac.createGain();
  skidScrubGain.gain.value = 0.28;

  const skidGain = ac.createGain();
  skidGain.gain.value = 0;

  noiseSrc.connect(skidBp1).connect(skidGain);
  noiseSrc.connect(skidBp2).connect(skidBp2Gain).connect(skidGain);
  noiseSrc.connect(skidScrub).connect(skidScrubGain).connect(skidGain);
  skidGain.connect(ac.destination);

  // Tonal full-skid tyre screech: two slightly detuned oscillators frequency-modulated by
  // band-limited noise + rapid slip-stick chatter for authentic OutRun 2 screaming rubber
  const screechOsc1 = ac.createOscillator();
  const screechOsc2 = ac.createOscillator();
  screechOsc1.type = 'triangle';
  screechOsc2.type = 'sawtooth';
  screechOsc1.frequency.value = 1120;
  screechOsc2.frequency.value = 1142;

  const screechOsc2Mix = ac.createGain();
  screechOsc2Mix.gain.value = 0.48;

  // Noise + LFO pitch-jitter modulator turns pure tones into gritty stick-slip rubber squeal
  const screechFmNoiseBp = ac.createBiquadFilter();
  screechFmNoiseBp.type = 'bandpass';
  screechFmNoiseBp.frequency.value = 260;
  screechFmNoiseBp.Q.value = 0.9;

  const screechFmGain = ac.createGain();
  screechFmGain.gain.value = 65;

  const screechChatterLfo = ac.createOscillator();
  const screechChatterGain = ac.createGain();
  screechChatterLfo.type = 'sine';
  screechChatterLfo.frequency.value = 18.5;
  screechChatterGain.gain.value = 28;
  screechChatterLfo.connect(screechChatterGain);
  screechChatterGain.connect(screechOsc1.frequency);
  screechChatterGain.connect(screechOsc2.frequency);
  screechChatterLfo.start();

  noiseSrc.connect(screechFmNoiseBp).connect(screechFmGain);
  screechFmGain.connect(screechOsc1.frequency);
  screechFmGain.connect(screechOsc2.frequency);

  const screechFilter = ac.createBiquadFilter();
  screechFilter.type = 'bandpass';
  screechFilter.frequency.value = 1200;
  screechFilter.Q.value = 3.2;

  const screechGain = ac.createGain();
  screechGain.gain.value = 0;

  screechOsc1.connect(screechFilter);
  screechOsc2.connect(screechOsc2Mix).connect(screechFilter);
  screechFilter.connect(screechGain).connect(ac.destination);
  screechOsc1.start();
  screechOsc2.start();

  // Off-road gravel / dirt shoulder rumble
  const gravelLp = ac.createBiquadFilter();
  gravelLp.type = 'lowpass';
  gravelLp.frequency.value = 240;
  gravelLp.Q.value = 1.8;

  const gravelGain = ac.createGain();
  gravelGain.gain.value = 0;

  noiseSrc.connect(gravelLp).connect(gravelGain).connect(ac.destination);
  noiseSrc.start();

  carSynth = {
    ac,
    oscSub,
    oscMain,
    oscFifth,
    oscOct,
    engineFilter,
    engineGain,
    samples: null,
    samplesLoading: false,
    skidBp1,
    skidBp2,
    skidBp2Gain,
    skidGain,
    screechOsc1,
    screechOsc2,
    screechFilter,
    screechFmGain,
    screechGain,
    gravelLp,
    gravelGain,
    rpm: 0.16,
    prevGear: 1,
    wasBoosting: false,
    wasFullSkid: false,
    wobblePhase: 0,
  };
  attachEngineSamples(carSynth);
  return carSynth;
}

/** Subtle exhaust pop on an upshift */
function playShiftPop(ac: AudioContext): void {
  tone(ac, 96, 0, 0.055, 0.022, 'triangle', 48);
  noiseTick(ac, 520, 0.032, 0.013);
}

/** Crisp arcade turbo spool whoosh when exiting a drift with mini-turbo */
function playTurboWhoosh(ac: AudioContext): void {
  const t0 = ac.currentTime;
  const src = ac.createBufferSource();
  src.buffer = longNoiseBuffer(ac);
  const bp = ac.createBiquadFilter();
  bp.type = 'bandpass';
  bp.Q.value = 3.2;
  bp.frequency.setValueAtTime(650, t0);
  bp.frequency.exponentialRampToValueAtTime(2400, t0 + 0.18);
  bp.frequency.exponentialRampToValueAtTime(900, t0 + 0.34);
  const amp = ac.createGain();
  amp.gain.setValueAtTime(0.0001, t0);
  amp.gain.linearRampToValueAtTime(0.033, t0 + 0.04);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.35);
  src.connect(bp).connect(amp).connect(ac.destination);
  src.start(t0);
  src.stop(t0 + 0.36);
}

/** Sharp OutRun 2 rubber traction-break chirp on the rising edge of a full skid */
function playSkidEntryChirp(ac: AudioContext, baseFreq: number): void {
  const t0 = ac.currentTime;
  const osc = ac.createOscillator();
  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(baseFreq * 0.84, t0);
  osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.12, t0 + 0.09);
  osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.98, t0 + 0.18);

  const bp = ac.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.setValueAtTime(baseFreq * 1.05, t0);
  bp.Q.value = 4.5;

  const amp = ac.createGain();
  amp.gain.setValueAtTime(0.0001, t0);
  amp.gain.linearRampToValueAtTime(0.048, t0 + 0.02);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.19);

  osc.connect(bp).connect(amp).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + 0.2);
}

/** Immediately fades continuous engine and skid voices to silence. */
export function silenceCarAudio(): void {
  if (!carSynth) return;
  const now = carSynth.ac.currentTime;
  carSynth.engineGain.gain.setTargetAtTime(0, now, 0.04);
  if (carSynth.samples) {
    carSynth.samples.masterGain.gain.setTargetAtTime(0, now, 0.04);
  }
  carSynth.skidGain.gain.setTargetAtTime(0, now, 0.03);
  carSynth.screechGain.gain.setTargetAtTime(0, now, 0.025);
  carSynth.gravelGain.gain.setTargetAtTime(0, now, 0.03);
  carSynth.wasFullSkid = false;
}

/** 5-speed Ferrari gearbox thresholds matching the HUD (km/h) */
const GEAR_MAX_KMH = [45, 105, 170, 235, 340] as const;
const GEAR_MIN_RPM = [0.16, 0.44, 0.48, 0.5, 0.54] as const;

/**
 * Updates the continuous engine, tire skidding, and off-road gravel audio each frame.
 */
export function updateCarAudio(input: CarAudioInput): void {
  bindUnlock();
  if (!input.enabled || !input.active || document.hidden) {
    silenceCarAudio();
    return;
  }
  const ac = audio(true);
  if (!ac || ac.state !== 'running') return;

  const s = ensureCarSynth(ac);
  const now = ac.currentTime;
  const dt = Math.min(0.05, Math.max(0.001, input.dt));
  const speedRatio = Math.max(0, input.speedRatio);
  const kmh = speedRatio * 290;

  // Compute gear (1..5) matching the HUD readout
  let gear = 1;
  while (gear < 5 && kmh >= GEAR_MAX_KMH[gear - 1]) gear += 1;

  const gearLo = gear === 1 ? 0 : GEAR_MAX_KMH[gear - 2];
  const gearHi = GEAR_MAX_KMH[gear - 1];
  const gearT = Math.max(0, Math.min(1.12, (kmh - gearLo) / (gearHi - gearLo)));
  const minRpm = GEAR_MIN_RPM[gear - 1];

  s.wobblePhase += dt * (input.countdown ? 14 : 9);
  const idlePurr = Math.sin(s.wobblePhase) * 0.014;

  let targetRpm: number;
  if (input.crashed) {
    targetRpm = 0.14 + idlePurr;
  } else if (input.countdown) {
    // Allow revving the Ferrari on the starting grid!
    targetRpm = input.throttle > 0.2 ? 0.62 + Math.sin(s.wobblePhase * 1.4) * 0.045 : 0.16 + idlePurr;
  } else {
    const boostLift = input.boosting ? 0.08 : 0;
    const throttleLift = input.throttle * 0.05;
    targetRpm = minRpm + (0.98 - minRpm) * gearT + boostLift + throttleLift + (speedRatio < 0.04 ? idlePurr : 0);
  }

  // Trigger a crisp exhaust pop on upshift while accelerating
  if (!input.countdown && !input.crashed && gear > s.prevGear && input.throttle > 0.2 && speedRatio > 0.1) {
    playShiftPop(ac);
  }
  if (!input.countdown && !input.crashed && input.boosting && !s.wasBoosting) {
    playTurboWhoosh(ac);
  }
  s.prevGear = gear;
  s.wasBoosting = input.boosting;

  // Smooth RPM response (faster climb on throttle, natural drop on upshift/coast)
  const rpmRate = targetRpm > s.rpm ? 10 : 8.5;
  s.rpm += (targetRpm - s.rpm) * Math.min(1, dt * rpmRate);

  if (s.samples) {
    // 3-layer real Ferrari flat-12 loop crossfade (idle -> mid -> high RPM)
    const r = Math.max(0, Math.min(1.2, s.rpm));
    const tIdleMid = Math.max(0, Math.min(1, (r - 0.22) / 0.28));
    const tMidHigh = Math.max(0, Math.min(1, (r - 0.56) / 0.30));

    // Equal-power crossfade weights across the 3 RPM zones
    const wIdle = Math.cos(tIdleMid * Math.PI * 0.5);
    const wMid = Math.sin(tIdleMid * Math.PI * 0.5) * Math.cos(tMidHigh * Math.PI * 0.5);
    const wHigh = Math.sin(tMidHigh * Math.PI * 0.5);

    s.samples.idleGain.gain.setTargetAtTime(wIdle, now, 0.03);
    s.samples.midGain.gain.setTargetAtTime(wMid, now, 0.03);
    s.samples.highGain.gain.setTargetAtTime(wHigh, now, 0.03);

    // Musical, natural playbackRate spans so every layer stays right in its acoustic sweet spot
    s.samples.idleSrc.playbackRate.setTargetAtTime(0.84 + r * 0.68, now, 0.025);
    s.samples.midSrc.playbackRate.setTargetAtTime(0.66 + r * 0.72, now, 0.025);
    s.samples.highSrc.playbackRate.setTargetAtTime(0.58 + r * 0.60, now, 0.025);

    // Dynamic throttle-load lowpass: warm overrun off-throttle, crisp open flat-12 roar on gas/boost
    const sampleCutoff =
      1500 +
      Math.min(1.15, r) * 4400 +
      input.throttle * 2600 +
      (input.boosting ? 2200 : 0);
    s.samples.filter.frequency.setTargetAtTime(sampleCutoff, now, 0.035);

    const sampleVol = input.crashed
      ? 0.045
      : 0.085 + Math.min(1.1, r) * 0.085 + input.throttle * 0.045 + (input.boosting ? 0.035 : 0);
    s.samples.masterGain.gain.setTargetAtTime(sampleVol, now, 0.04);
    s.engineGain.gain.setTargetAtTime(0, now, 0.05);
  } else {
    const baseFreq = 36 + Math.max(0, s.rpm) * 124;
    s.oscSub.frequency.setTargetAtTime(baseFreq * 0.5, now, 0.025);
    s.oscMain.frequency.setTargetAtTime(baseFreq, now, 0.025);
    s.oscFifth.frequency.setTargetAtTime(baseFreq * 1.5, now, 0.025);
    s.oscOct.frequency.setTargetAtTime(baseFreq * 2.0, now, 0.025);

    // Filter opens with RPM, throttle load & turbo boost (warm analog Ferrari wail, never harsh)
    const cutoff =
      230 +
      Math.max(0, s.rpm) * 760 +
      input.throttle * 240 +
      (input.boosting ? 360 : 0);
    s.engineFilter.frequency.setTargetAtTime(cutoff, now, 0.035);

    const engineVol =
      (input.crashed
        ? 0.02
        : 0.026 + Math.min(1, s.rpm) * 0.032 + input.throttle * 0.016 + (input.boosting ? 0.014 : 0)) *
      0.6;
    s.engineGain.gain.setTargetAtTime(engineVol, now, 0.045);
  }

  // --- Tire Skidding (asphalt scrub + tonal screaming rubber in full skid) ---
  const driftSlip =
    !input.offRoad && !input.crashed && speedRatio > 0.26
      ? Math.max(0, Math.min(1, (input.absDrift - 0.15) / 0.52)) *
        Math.max(0, Math.min(1, (speedRatio - 0.24) / 0.5))
      : 0;
  const brakeSlip =
    !input.offRoad && !input.crashed && input.braking && speedRatio > 0.35
      ? 0.36 * Math.max(0, Math.min(1, (speedRatio - 0.35) / 0.55))
      : 0;
  const skidLevel = Math.max(driftSlip, brakeSlip);

  // Full-skid tonal screech kicks in sharply once the rear end swings past ~22° and screams at 45°!
  const fullSkid =
    !input.offRoad && !input.crashed && speedRatio > 0.3
      ? Math.max(0, Math.min(1, (input.absDrift - 0.46) / 0.44)) *
        Math.max(0, Math.min(1, (speedRatio - 0.28) / 0.45))
      : 0;

  const f1 =
    920 +
    Math.min(1.15, speedRatio) * 320 +
    Math.min(1, input.absDrift) * 220 +
    Math.min(1, input.driftDepth) * 180 +
    input.driftTier * 55;
  s.skidBp1.frequency.setTargetAtTime(f1, now, 0.03);
  s.skidBp2.frequency.setTargetAtTime(f1 * 1.88, now, 0.03);
  s.skidBp2Gain.gain.setTargetAtTime(
    0.22 + driftSlip * driftSlip * (0.55 + Math.min(1, input.driftDepth) * 0.3 + input.driftTier * 0.08),
    now,
    0.035,
  );
  s.skidGain.gain.setTargetAtTime(
    skidLevel * (0.09 + Math.min(1, input.driftDepth) * 0.035 + fullSkid * 0.025),
    now,
    0.03,
  );

  // Tonal dual-oscillator rubber squeal + noise-FM grit
  const fScreech =
    940 +
    Math.min(1.15, speedRatio) * 240 +
    Math.min(1, input.absDrift) * 170 +
    Math.min(1, input.driftDepth) * 110 +
    input.driftTier * 40;
  s.screechOsc1.frequency.setTargetAtTime(fScreech, now, 0.025);
  s.screechOsc2.frequency.setTargetAtTime(fScreech * 1.019, now, 0.025);
  s.screechFilter.frequency.setTargetAtTime(fScreech * 1.06, now, 0.025);
  s.screechFmGain.gain.setTargetAtTime(55 + fullSkid * 50, now, 0.03);

  const inFullSkid = fullSkid >= 0.4;
  if (inFullSkid && !s.wasFullSkid) {
    playSkidEntryChirp(ac, fScreech);
  }
  s.wasFullSkid = inFullSkid;

  const screechVol = fullSkid > 0.01 ? (0.024 + fullSkid * 0.03 + Math.min(1, input.driftDepth) * 0.01) * fullSkid : 0;
  s.screechGain.gain.setTargetAtTime(screechVol, now, 0.025);

  // --- Off-road Gravel / Dirt Shoulder Rumble ---
  const gravelLevel =
    input.offRoad && !input.crashed && speedRatio > 0.08
      ? Math.min(1, speedRatio * 1.15)
      : 0;
  s.gravelLp.frequency.setTargetAtTime(170 + Math.min(1, speedRatio) * 230, now, 0.04);
  s.gravelGain.gain.setTargetAtTime(gravelLevel * 0.085, now, 0.04);
}

/**
 * Fiery twin-pipe exhaust backfire pop + sharp rubber chirp when whipping into a skid swap.
 */
export function playSkidSwapBackfire(chain: number): void {
  const ac = audio(true);
  if (!ac || ac.state !== 'running') return;
  // 1. Twin exhaust bang-pop
  tone(ac, 145, 0, 0.07, 0.055, 'sawtooth', 42);
  tone(ac, 118, 0.048, 0.08, 0.048, 'triangle', 38);
  noiseTick(ac, 680, 0.048, 0.055);
  noiseTick(ac, 1150, 0.035, 0.042);
  // 2. Crisp rising chain confirmation ping when chaining S-bends (x2+)
  if (chain >= 2) {
    const pitch = midiHz(72 + Math.min(12, (chain - 2) * 2));
    rolandVoice(ac, pitch, {
      startOffset: 0.02,
      duration: 0.24,
      gain: 0.03,
      attack: 0.006,
      filterStart: pitch * 6.5,
      filterEnd: pitch * 2.0,
      filterDecay: 0.16,
      q: 3.6,
    });
  }
}

/**
 * Crisp Doppler pass whoosh + sparkling arcade bonus ding for a mid-skid near-miss past traffic.
 */
export function playNearMissSfx(): void {
  const ac = audio(true);
  if (!ac || ac.state !== 'running') return;
  const t0 = ac.currentTime;
  const src = ac.createBufferSource();
  src.buffer = longNoiseBuffer(ac);
  const bp = ac.createBiquadFilter();
  bp.type = 'bandpass';
  bp.Q.value = 2.4;
  bp.frequency.setValueAtTime(1400, t0);
  bp.frequency.exponentialRampToValueAtTime(280, t0 + 0.22);
  const amp = ac.createGain();
  amp.gain.setValueAtTime(0.0001, t0);
  amp.gain.linearRampToValueAtTime(0.07, t0 + 0.035);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.24);
  src.connect(bp).connect(amp).connect(ac.destination);
  src.start(t0);
  src.stop(t0 + 0.25);

  // Sparkling arcade double-ding
  tone(ac, 880, 0.015, 0.12, 0.05, 'triangle');
  tone(ac, 1318.51, 0.065, 0.18, 0.055, 'sine', 1340);
}

/** Through a waterfall: a heavy slap of water, then the hiss of it streaming off */
export function playSplashSfx(): void {
  const ac = audio(true);
  if (!ac || ac.state !== 'running') return;
  const t0 = ac.currentTime;
  for (const [type, from, to, peak, length] of [['lowpass', 1500, 260, 0.2, 0.42], ['highpass', 1800, 5200, 0.055, 1.15]] as const) {
    const src = ac.createBufferSource();
    src.buffer = longNoiseBuffer(ac);
    const filter = ac.createBiquadFilter();
    filter.type = type;
    filter.frequency.setValueAtTime(from, t0);
    filter.frequency.exponentialRampToValueAtTime(to, t0 + length);
    const amp = ac.createGain();
    amp.gain.setValueAtTime(0.0001, t0);
    amp.gain.linearRampToValueAtTime(peak, t0 + 0.02);
    amp.gain.exponentialRampToValueAtTime(0.0001, t0 + length);
    src.connect(filter).connect(amp).connect(ac.destination);
    src.start(t0);
    src.stop(t0 + length + 0.02);
  }
}

/**
 * Tactile kerb rumble thump + bright rising arcade chime when clipping the inside apex during a drift.
 */
export function playApexClipSfx(): void {
  const ac = audio(true);
  if (!ac || ac.state !== 'running') return;
  // Brief kerb-rumble double thump
  tone(ac, 118, 0, 0.055, 0.08, 'triangle', 82);
  tone(ac, 110, 0.045, 0.055, 0.065, 'triangle', 76);
  // Crisp rising golden arcade triad shimmer
  tone(ac, 783.99, 0.01, 0.11, 0.045, 'triangle');
  tone(ac, 1046.5, 0.05, 0.14, 0.05, 'sine');
  tone(ac, 1567.98, 0.09, 0.2, 0.052, 'sine', 1590);
}

/**
 * Lush Roland Jupiter-8 octave-fifth power stab + turbo punch for an on-beat PERFECT BOOST exit.
 */
export function playPerfectBoostSfx(): void {
  const ac = audio(true);
  if (!ac || ac.state !== 'running') return;
  const chord = [60, 67, 72, 76, 79];
  chord.forEach((midi, i) => {
    const f = midiHz(midi);
    rolandVoice(ac, f, {
      startOffset: i * 0.012,
      duration: 0.55,
      gain: 0.032,
      attack: 0.008,
      filterStart: Math.min(6800, f * 8.5),
      filterEnd: f * 2.2,
      filterDecay: 0.34,
      q: 3.8,
      detuneCents: 10,
      pan: (i % 2 === 0 ? -1 : 1) * 0.45,
      subGain: i === 0 ? 0.35 : 0,
    });
  });
}

// --- Arcade Announcer Vocals (ElevenLabs) ---

/** What the drivers say themselves: picked on CHARACTER SELECT, chosen, setting off, and how it went */
export type DriverLine = `${DriverId}_${'pick' | 'go' | 'start'}_${1 | 2}` | `${DriverId}_${'win' | 'lose'}`;

export type VocalCallout =
  | DriverLine
  | 'select_driver'
  | `name_${DriverId}`
  | 'oh_yeah'
  | 'party_time'
  | 'awesome'
  | 'feel_the_beat'
  | 'count_3'
  | 'count_2'
  | 'count_1'
  | 'count_go'
  | 'hit_the_gas'
  | 'fork_ahead'
  | 'super_mode'
  | 'ultra_groove'
  | 'hyper_mode'
  | 'sick_drift'
  | 'turbo_boost'
  | 'watch_the_paint'
  | 'finish_drive'
  | 'checkered_flag'
  | 'route_forest'
  | 'route_beach'
  | 'route_ruins'
  | 'route_woods'
  | 'route_neon'
  | 'route_coast'
  | 'route_temple'
  | 'route_autumn'
  | 'route_mist'
  | 'route_canyon'
  | 'route_downtown'
  | 'route_causeway'
  | 'route_desert'
  | 'route_surf'
  | 'chain_drift'
  | 'double_drift'
  | 'triple_chain'
  | 'close_call'
  | 'too_close'
  | 'perfect_boost'
  | 'on_beat_turbo'
  | 'checkpoint'
  | 'miracle_save'
  | 'time_low'
  | 'time_up'
  | 'time_over'
  | 'extra_time';

const VOCAL_URLS: Record<VocalCallout, string> = {
  oh_yeah: ohYeahUrl,
  party_time: partyTimeUrl,
  awesome: awesomeUrl,
  feel_the_beat: feelTheBeatUrl,
  count_3: count3Url,
  count_2: count2Url,
  count_1: count1Url,
  count_go: countGoUrl,
  hit_the_gas: hitTheGasUrl,
  fork_ahead: forkAheadUrl,
  super_mode: superModeUrl,
  ultra_groove: ultraGrooveUrl,
  hyper_mode: hyperModeUrl,
  sick_drift: sickDriftUrl,
  turbo_boost: turboBoostUrl,
  watch_the_paint: watchThePaintUrl,
  finish_drive: finishDriveUrl,
  checkered_flag: checkeredFlagUrl,
  route_forest: routeForestUrl,
  route_beach: routeBeachUrl,
  route_ruins: routeRuinsUrl,
  route_woods: routeWoodsUrl,
  route_neon: routeNeonUrl,
  route_coast: routeCoastUrl,
  route_temple: routeTempleUrl,
  route_autumn: routeAutumnUrl,
  route_mist: routeMistUrl,
  route_canyon: routeCanyonUrl,
  route_downtown: routeDowntownUrl,
  route_causeway: routeCausewayUrl,
  route_desert: routeDesertUrl,
  route_surf: routeSurfUrl,
  chain_drift: chainDriftUrl,
  double_drift: doubleDriftUrl,
  triple_chain: tripleChainUrl,
  close_call: closeCallUrl,
  too_close: tooCloseUrl,
  perfect_boost: perfectBoostUrl,
  on_beat_turbo: onBeatTurboUrl,
  checkpoint: checkpointUrl,
  miracle_save: miracleSaveUrl,
  time_low: timeLowUrl,
  time_up: timeUpUrl,
  time_over: timeOverUrl,
  extra_time: extraTimeUrl,
  select_driver: selectDriverUrl,
  name_dan: nameDanUrl,
  name_ella: nameEllaUrl,
  name_george: nameGeorgeUrl,
  dan_pick_1: danPick1Url,
  dan_pick_2: danPick2Url,
  dan_go_1: danGo1Url,
  dan_go_2: danGo2Url,
  dan_start_1: danStart1Url,
  dan_start_2: danStart2Url,
  dan_win: danWinUrl,
  dan_lose: danLoseUrl,
  ella_pick_1: ellaPick1Url,
  ella_pick_2: ellaPick2Url,
  ella_go_1: ellaGo1Url,
  ella_go_2: ellaGo2Url,
  ella_start_1: ellaStart1Url,
  ella_start_2: ellaStart2Url,
  ella_win: ellaWinUrl,
  ella_lose: ellaLoseUrl,
  george_pick_1: georgePick1Url,
  george_pick_2: georgePick2Url,
  george_go_1: georgeGo1Url,
  george_go_2: georgeGo2Url,
  george_start_1: georgeStart1Url,
  george_start_2: georgeStart2Url,
  george_win: georgeWinUrl,
  george_lose: georgeLoseUrl,
};

const ROUTE_VOCALS: Partial<Record<RouteId, VocalCallout>> = {
  forest: 'route_forest',
  beach: 'route_beach',
  ruins: 'route_ruins',
  woods: 'route_woods',
  neon: 'route_neon',
  coast: 'route_coast',
  temple: 'route_temple',
  autumn: 'route_autumn',
  mist: 'route_mist',
  canyon: 'route_canyon',
  downtown: 'route_downtown',
  causeway: 'route_causeway',
  desert: 'route_desert',
  surf: 'route_surf',
};

const vocalRawCache = new Map<VocalCallout, Promise<ArrayBuffer | null>>();
const vocalBufferCache = new Map<VocalCallout, AudioBuffer>();
const vocalDecoding = new Map<VocalCallout, Promise<AudioBuffer | null>>();
/** News waiting for other news to end */
let vocalQueue: VocalCallout[] = [];

let lastVocalKey: VocalCallout | null = null;
let activeVocalSrc: AudioBufferSourceNode | null = null;
let activeVocalUntil = 0;
let activeVocalProtected = false;
/** When the announcer last praised some driving, or called a highlight (ms) */
let lastHypeAt = -Infinity;

/**
 * How much a line matters:
 * - `normal`: praise for good driving.
 * - `highlight`: something bigger, like SUPER mode or a crash. Can come sooner than praise.
 * - `priority`: news you need, like a fork ahead. Always said: it cuts off praise, and waits for other news to end.
 * - `force`: always said, right now, whatever else is being said (3-2-1-GO, checkpoints, the finish).
 */
type VocalMode = 'normal' | 'highlight' | 'priority' | 'force';

/** Seconds since his last praise or highlight, and seconds of quiet, before he'll say another */
const HYPE_GAPS = {
  normal: { hype: 5, quiet: 1.5 },
  highlight: { hype: 2.5, quiet: 0.3 },
} as const;

/** Whether the announcer or a driver is talking right now */
export const isVocalPlaying = (): boolean => activeVocalSrc !== null && ctx !== null && ctx.currentTime < activeVocalUntil;

function fetchVocalBytes(key: VocalCallout): Promise<ArrayBuffer | null> {
  let req = vocalRawCache.get(key);
  if (!req) {
    req = fetch(VOCAL_URLS[key])
      .then((res) => (res.ok ? res.arrayBuffer() : null))
      .catch(() => null)
      .then((bytes) => {
        // (Tried again next time it's wanted)
        if (!bytes) vocalRawCache.delete(key);
        return bytes;
      });
    vocalRawCache.set(key, req);
  }
  return req;
}

/** A line ready to play (null if it couldn't be fetched) */
function vocalBuffer(ac: AudioContext, key: VocalCallout): Promise<AudioBuffer | null> {
  let decoding = vocalDecoding.get(key);
  if (!decoding) {
    decoding = fetchVocalBytes(key)
      .then((bytes) => (bytes ? ac.decodeAudioData(bytes.slice(0)) : null))
      .catch(() => null)
      .then((buf) => {
        vocalDecoding.delete(key);
        if (buf) vocalBufferCache.set(key, buf);
        return buf;
      });
    vocalDecoding.set(key, decoding);
  }
  return decoding;
}

/** Eagerly fetches core vocal clips + engine loops so audio fires with zero latency. */
export function preloadVocals(): void {
  void fetchEngineBytes();
  for (const key of Object.keys(VOCAL_URLS) as VocalCallout[]) {
    if (!key.startsWith('route_')) void fetchVocalBytes(key);
  }
}

const RACE_NEWS: readonly VocalCallout[] = ['checkpoint', 'miracle_save', 'time_low', 'time_up', 'time_over', 'fork_ahead', 'finish_drive', 'checkered_flag'];

/** Gets a race's news ready to play the moment it's needed */
export function readyRaceVocals(): void {
  readyVocals(RACE_NEWS);
}

function readyVocals(keys: readonly VocalCallout[]): void {
  for (const key of keys) {
    if (ctx?.state === 'running' && !vocalBufferCache.has(key)) void vocalBuffer(ctx, key);
    else void fetchVocalBytes(key);
  }
}

/** Gets the callouts for the roads after a fork ready */
export function preloadRouteVocals(routes: readonly RouteId[]): void {
  readyVocals(routes.flatMap((id) => ROUTE_VOCALS[id] ?? []));
}

/** Forgets any news still waiting to be said (e.g. once the race is over) */
export function clearQueuedVocals(): void {
  vocalQueue = [];
}

/** Announces the road you've taken at a fork (e.g. "Neon City! Light up the night!"), once any "Checkpoint!" is over */
export function playRouteCallout(routeId: RouteId): void {
  const key = ROUTE_VOCALS[routeId];
  if (key) playVocalCallout([key], 'priority');
}

const isNews = (mode: VocalMode): boolean => mode === 'priority' || mode === 'force';

function playDecodedVocal(ac: AudioContext, buf: AudioBuffer, mode: VocalMode): void {
  const now = ac.currentTime;
  if (activeVocalSrc) {
    try {
      activeVocalSrc.stop();
    } catch {
      // already ended
    }
  }
  const src = ac.createBufferSource();
  src.buffer = buf;
  const gain = ac.createGain();
  gain.gain.value = 0.65;
  src.connect(gain).connect(ac.destination);
  src.onended = () => {
    if (activeVocalSrc !== src) return;
    activeVocalSrc = null;
    activeVocalProtected = false;
    sayQueued();
  };
  activeVocalSrc = src;
  activeVocalUntil = now + buf.duration;
  activeVocalProtected = isNews(mode);
  src.start(now);
}

function sayQueued(): void {
  const next = vocalQueue.shift();
  if (next) sayVocal(next, 'priority');
}

/** Says a line now, or as soon as it's loaded */
function sayVocal(key: VocalCallout, mode: VocalMode): void {
  const ac = ctx;
  if (!ac) return;
  const cached = vocalBufferCache.get(key);
  if (cached) {
    playDecodedVocal(ac, cached, mode);
    return;
  }
  void vocalBuffer(ac, key).then((buf) => {
    if (!buf) {
      if (!isVocalPlaying()) sayQueued();
      return;
    }
    if (ac.state !== 'running' || document.hidden) return;
    // Something else may have started while it loaded: praise gives way to it, and news waits for other news
    if (isVocalPlaying()) {
      if (!isNews(mode)) return;
      if (activeVocalProtected && mode !== 'force') {
        vocalQueue.push(key);
        return;
      }
    }
    playDecodedVocal(ac, buf, mode);
  });
}

/** Says one of `choices`, if the announcer isn't talking too much already (see VocalMode) */
export function playVocalCallout(
  choices: readonly VocalCallout[],
  mode: VocalMode = 'normal',
): void {
  if (choices.length === 0 || document.hidden) return;
  const ac = audio(true);
  if (!ac || ac.state !== 'running') return;

  if (!isNews(mode)) {
    const { hype, quiet } = HYPE_GAPS[mode as keyof typeof HYPE_GAPS];
    const nowMs = performance.now();
    if (isVocalPlaying() || vocalQueue.length > 0) return;
    if (nowMs - lastHypeAt < hype * 1000 || ac.currentTime - activeVocalUntil < quiet) return;
    lastHypeAt = nowMs;
  }

  const pool = choices.length > 1 ? choices.filter((c) => c !== lastVocalKey) : choices;
  const pick = pool[Math.floor(Math.random() * pool.length)] ?? choices[0];
  lastVocalKey = pick;

  if (mode === 'force') vocalQueue = [];
  else if (mode === 'priority' && isVocalPlaying() && activeVocalProtected) {
    vocalQueue.push(pick);
    return;
  }
  sayVocal(pick, mode);
}

/**
 * Plays a bright 80s Roland brass/chime checkpoint extension fanfare underneath the
 * checkpoint / miracle-save announcer vocal.
 */
export function playCheckpointExtend(miracle = false): void {
  if (document.hidden) return;
  const ac = audio(true);
  if (!ac || ac.state !== 'running') return;

  // Crisp OutRun-inspired rising Roland brass + bell fanfare ("EXTEND PLAY!")
  const notes = miracle ? [64, 67, 71, 76, 79, 83] : [60, 64, 67, 72, 76];
  notes.forEach((midi, i) => {
    const f = midiHz(midi);
    rolandVoice(ac, f, {
      startOffset: i * 0.055,
      duration: i === notes.length - 1 ? 0.62 : 0.24,
      gain: 0.028,
      attack: 0.008,
      filterStart: Math.min(6800, f * 7.5),
      filterEnd: f * 2.4,
      filterDecay: 0.28,
      q: 3.4,
      detuneCents: 9,
      pan: (i % 2 === 0 ? -1 : 1) * 0.32,
      subGain: i === 0 || i === notes.length - 1 ? 0.25 : 0,
    });
  });
}

/** Crisp retro arcade low-time countdown beep (last 10 seconds; sharper double-pulse in final 3s) */
export function playCountdownTick(secLeft: number): void {
  if (document.hidden) return;
  const ac = audio(true);
  if (!ac || ac.state !== 'running') return;
  const urgent = secLeft <= 3;
  const freq = urgent ? 1180 + (3 - secLeft) * 140 : 880;
  tone(ac, freq, 0, urgent ? 0.095 : 0.065, urgent ? 0.11 : 0.075, 'square');
  if (urgent) {
    tone(ac, freq * 1.25, 0.085, 0.075, 0.085, 'triangle');
  }
}

/** Sparkling micro-chime when a Vinyl (+0.5s) or Perfect Beat Boost (+1.0s) rescues the clock */
export function playTimeRescue(isBeat: boolean): void {
  if (document.hidden) return;
  const ac = audio(true);
  if (!ac || ac.state !== 'running') return;
  const freqs = isBeat ? [880, 1175, 1568] : [784, 1047];
  freqs.forEach((f, i) => {
    tone(ac, f, i * 0.042, 0.12, 0.075, 'triangle', f * 1.02);
  });
}

/** Brief synth power-down drop when the countdown hits 0.0 and the engine cuts out */
export function playEngineCut(): void {
  if (document.hidden) return;
  const ac = audio(true);
  if (!ac || ac.state !== 'running') return;
  tone(ac, 320, 0, 0.42, 0.11, 'sawtooth', 72);
  tone(ac, 160, 0.05, 0.36, 0.08, 'triangle', 48);
}

/** Classic 80s arcade descending 4-note "TIME OVER" synth sting once the car coasts to a halt */
export function playTimeOver(): void {
  if (document.hidden) return;
  const ac = audio(true);
  if (!ac || ac.state !== 'running') return;
  const notes = [67, 64, 60, 55];
  notes.forEach((midi, i) => {
    const f = midiHz(midi);
    rolandVoice(ac, f, {
      startOffset: i * 0.15,
      duration: i === notes.length - 1 ? 0.85 : 0.22,
      gain: 0.036,
      attack: 0.01,
      filterStart: Math.min(4800, f * 5.2),
      filterEnd: f * 1.4,
      filterDecay: 0.4,
      q: 2.8,
      detuneCents: 11,
      pan: 0,
      subGain: 0.3,
    });
  });
}
