import type { MicStatus } from '../types';

/** Bass band used for beat detection (kick drums and bass lines live here) */
const BASS_LOW_HZ = 40;
const BASS_HIGH_HZ = 160;
/** A kick's attack spreads over a few frames, so measure the rise against this many frames back */
const ATTACK_FRAMES = 3;
/** Recent frames used for the adaptive threshold (~1 s at 60 fps) */
const HISTORY_FRAMES = 60;
/** A beat needs this many standard deviations of bass "punch" above the recent average */
const SENSITIVITY = 1.25;
/**
 * Minimum average rise per bass bin, as a fraction of the analyser's 70 dB range
 * (0.03 ≈ a 2.1 dB jump), so silence never triggers.
 */
const MIN_FLUX = 0.03;
/**
 * A beat must also be this many times the typical (median) frame-to-frame jitter.
 * Noise jitters all the time; kicks stand far above their own background.
 */
const ABOVE_TYPICAL = 3;
/**
 * Loudness gate. Near silence the analyser's bass bins flicker by several dB, which looks
 * like "punch" to the relative checks above. A beat therefore also needs the bass to be:
 * - at least MIN_LEVEL loud (0..1 across the analyser's -100..-30 dB range; 0.4 ≈ -72 dB), and
 * - at least ABOVE_FLOOR above the room's background level (0.1 ≈ 7 dB), which is
 *   learned continuously: it drops straight to quieter levels and creeps up slowly.
 */
const MIN_LEVEL = 0.4;
const ABOVE_FLOOR = 0.1;
const FLOOR_RISE_PER_SECOND = 0.05;
/** At most one beat per this many seconds (240 bpm) */
const MIN_BEAT_GAP = 0.25;

/**
 * Onset detector: measures how much the bass band jumped since the last frame
 * (spectral flux) and calls it a beat when that jump stands out from the last second.
 * Pure logic, so it can be tested without a microphone.
 */
export class BeatTracker {
  /** Last few frames of bass bins, newest last */
  private readonly recent: Float32Array[] = [];
  private readonly history: number[] = [];
  private cooldown = 0;
  /** Current bass level 0..1, for a level meter */
  level = 0;
  /** Learned background bass level 0..1 */
  floor = 1;
  /** Level a beat currently has to reach (for the HUD meter marker) */
  get gate(): number {
    return Math.max(MIN_LEVEL, this.floor + ABOVE_FLOOR);
  }

  /** `bins` are 0..255 magnitudes (as from AnalyserNode.getByteFrequencyData) for the bass band */
  process(bins: ArrayLike<number>, dt: number): boolean {
    const now = new Float32Array(bins.length);
    for (let i = 0; i < bins.length; i++) now[i] = bins[i] / 255;
    if (this.recent.length === 0 || this.recent[0].length !== now.length) {
      this.recent.length = 0;
      this.recent.push(now);
      return false;
    }

    // Average rise per bin against the quietest of the last few frames
    let flux = 0;
    let level = 0;
    for (let i = 0; i < now.length; i++) {
      let floor = now[i];
      for (const frame of this.recent) floor = Math.min(floor, frame[i]);
      flux += now[i] - floor;
      level += now[i];
    }
    flux /= now.length;
    this.level = level / now.length;
    this.floor = Math.min(this.level, this.floor + FLOOR_RISE_PER_SECOND * dt);
    this.recent.push(now);
    if (this.recent.length > ATTACK_FRAMES) this.recent.shift();

    let mean = 0;
    for (const f of this.history) mean += f;
    mean /= Math.max(1, this.history.length);
    let variance = 0;
    for (const f of this.history) variance += (f - mean) * (f - mean);
    const std = Math.sqrt(variance / Math.max(1, this.history.length));
    const sorted = [...this.history].sort((x, y) => x - y);
    const median = sorted.length ? sorted[Math.floor(sorted.length / 2)] : 0;

    this.history.push(flux);
    if (this.history.length > HISTORY_FRAMES) this.history.shift();

    this.cooldown -= dt;
    const beat =
      this.cooldown <= 0 &&
      this.history.length >= 20 &&
      flux > MIN_FLUX &&
      flux > mean + SENSITIVITY * std &&
      flux > median * ABOVE_TYPICAL &&
      this.level >= this.gate;
    if (beat) this.cooldown = MIN_BEAT_GAP;
    return beat;
  }

  reset(): void {
    this.recent.length = 0;
    this.level = 0;
    this.floor = 1;
    this.history.length = 0;
    this.cooldown = 0;
  }
}

/**
 * Listens to the microphone and reports beats. Nothing is recorded or sent anywhere:
 * the audio only feeds an analyser, and it is not played back (no feedback).
 */
export class MicBeat {
  status: MicStatus = 'off';
  private audio?: AudioContext;
  private stream?: MediaStream;
  private analyser?: AnalyserNode;
  private bins?: Uint8Array<ArrayBuffer>;
  private bassFrom = 0;
  private bassTo = 0;
  private request = 0;
  private readonly tracker = new BeatTracker();

  async toggle(): Promise<void> {
    if (this.status === 'on' || this.status === 'requesting') {
      this.stop();
    } else {
      await this.start();
    }
  }

  async start(): Promise<void> {
    if (!navigator.mediaDevices?.getUserMedia) {
      this.status = 'unsupported';
      return;
    }
    const token = ++this.request;
    this.status = 'requesting';
    let stream: MediaStream;
    try {
      // Turn off voice processing so music reaches the analyser unaltered
      stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
      });
    } catch {
      if (token === this.request) this.status = 'denied';
      return;
    }
    if (token !== this.request) {
      // Toggled off while the permission prompt was open
      stream.getTracks().forEach((t) => t.stop());
      return;
    }

    const audio = new AudioContext();
    await audio.resume();
    const analyser = audio.createAnalyser();
    analyser.fftSize = 2048;
    analyser.smoothingTimeConstant = 0.1;
    audio.createMediaStreamSource(stream).connect(analyser);
    // Some browsers only process nodes that lead to an output. Route through a muted
    // gain so the analyser always runs; nothing is played back.
    const mute = audio.createGain();
    mute.gain.value = 0;
    analyser.connect(mute);
    mute.connect(audio.destination);

    const binHz = audio.sampleRate / analyser.fftSize;
    this.bassFrom = Math.max(1, Math.floor(BASS_LOW_HZ / binHz));
    this.bassTo = Math.max(this.bassFrom + 1, Math.ceil(BASS_HIGH_HZ / binHz));
    this.bins = new Uint8Array(analyser.frequencyBinCount);
    this.audio = audio;
    this.stream = stream;
    this.analyser = analyser;
    this.tracker.reset();
    this.status = 'on';
  }

  stop(): void {
    this.request++;
    this.stream?.getTracks().forEach((t) => t.stop());
    void this.audio?.close();
    this.audio = undefined;
    this.stream = undefined;
    this.analyser = undefined;
    this.status = 'off';
  }

  /** Current bass level 0..1, for the HUD meter */
  get level(): number {
    return this.status === 'on' ? this.tracker.level : 0;
  }

  /** Bass level a beat must reach right now (0..1), for the HUD meter marker */
  get gate(): number {
    return this.status === 'on' ? this.tracker.gate : 0;
  }

  /** Call once per rendered frame; true on the frame a beat lands. */
  update(dt: number): boolean {
    if (this.status !== 'on' || !this.analyser || !this.bins) return false;
    this.analyser.getByteFrequencyData(this.bins);
    return this.tracker.process(this.bins.subarray(this.bassFrom, this.bassTo + 1), dt);
  }
}
