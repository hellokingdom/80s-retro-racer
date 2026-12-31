/**
 * Steady beat clock: ticks exactly on tempo and keeps going through quiet parts.
 *
 * - Tempo (beat spacing) comes from the song's BPM (ReccoBeats via Spotify), or failing
 *   that is estimated from the mic's beats or your taps.
 * - Alignment (where the beats fall) comes from the mic's beats, which nudge the clock
 *   into line a little each time (a phase-locked loop), or from tapping T on the beat.
 *   With neither, it lines up with the song's start as reported by Spotify, which is
 *   only roughly right.
 */

export type BeatAlignment = 'none' | 'song' | 'tap' | 'mic';
export type TempoSource = 'none' | 'song' | 'mic' | 'tap';

/** Mic beats are detected this late (analysis window + frame); shift them back */
const MIC_LATENCY = 0.05;
/** A mic beat within this share of a beat of the clock counts as "on the beat" */
const ON_BEAT_WINDOW = 0.2;
/** How much of each on-beat timing error to correct (higher = snappier, jumpier) */
const PHASE_GAIN = 0.3;
/** Mic beats may also correct the song's BPM slightly (it is sometimes a little off) */
const PERIOD_GAIN = 0.02;
const MAX_PERIOD_DRIFT = 0.03;
/** Confidence needed (0..1) before mic alignment drives the visuals */
const LOCK_CONFIDENCE = 0.45;
/** Taps further apart than this start a new set */
const TAP_RESET = 2;
/**
 * With no song playing on Spotify, a mic-aligned clock stops if the mic hasn't confirmed a
 * beat for this long (the music stopped). Long enough to ride through a breakdown.
 */
const EVIDENCE_TIMEOUT = 20;
/** Tempo range used when estimating from the mic */
const EST_MIN_PERIOD = 60 / 180;
const EST_MAX_PERIOD = 60 / 70;

const median = (values: number[]): number => {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
};

/** Folds an interval into the estimate range by halving / doubling */
const fold = (interval: number): number => {
  let i = interval;
  while (i > EST_MAX_PERIOD) i /= 2;
  while (i < EST_MIN_PERIOD) i *= 2;
  return i;
};

export interface BeatTick {
  /** True on the frame a beat lands */
  beat: boolean;
  /** Running beat number (beat % 4 === 0 is the start of a bar) */
  index: number;
  /** 0..1 progress from the last beat to the next */
  phase: number;
}

export class BeatClock {
  /** Seconds per beat (0 = unknown) */
  period = 0;
  tempoSource: TempoSource = 'none';
  /** What the clock is currently lined up with */
  alignment: BeatAlignment = 'none';
  /** 0..1 how well mic beats agree with the mic's own alignment */
  confidence = 0;

  /** Seconds: time of a reference beat for the active alignment... */
  private anchor: number | null = null;
  /** ...and that beat's number (so the count carries on smoothly when the anchor moves) */
  private anchorIndex = 0;
  /** The mic's own alignment, tracked all the time; takes over once confident */
  private micAnchor: number | null = null;
  private micIndex = 0;
  private micIndexAtSwitch = 0;
  /** Last time passed to update() */
  private lastSeen = 0;
  /** Last time the mic or a tap confirmed a beat */
  private lastEvidence = 0;
  private songPeriod = 0;
  private lastIndex = Number.NEGATIVE_INFINITY;
  private misses = 0;
  private readonly onsets: number[] = [];
  private taps: number[] = [];
  private songStart: number | null = null;

  /** True when the clock should drive the visuals */
  get active(): boolean {
    return this.period > 0 && this.anchor !== null && this.alignment !== 'none';
  }

  get bpm(): number {
    return this.period > 0 ? 60 / this.period : 0;
  }

  /** New song: forget alignment; use its BPM if known. */
  setSong(bpm: number | null): void {
    this.songPeriod = bpm ? 60 / bpm : 0;
    this.anchor = null;
    this.anchorIndex = 0;
    this.micAnchor = null;
    this.micIndex = 0;
    this.alignment = 'none';
    this.confidence = 0;
    this.misses = 0;
    this.onsets.length = 0;
    this.taps = [];
    if (this.songPeriod) {
      this.period = this.songPeriod;
      this.tempoSource = 'song';
    } else if (this.tempoSource === 'song') {
      this.period = 0;
      this.tempoSource = 'none';
    }
  }

  /**
   * When the current song started, in seconds on the same clock (now - position), or null
   * when nothing is playing. Only used if there's nothing better to line up with.
   */
  setSongStart(start: number | null): void {
    this.songStart = start;
    if (this.alignment !== 'song') return;
    if (start === null || this.anchor === null) {
      this.fallBack();
      return;
    }
    // The song-start beat implied by the current anchor
    const songAnchor = this.anchor - this.anchorIndex * this.period;
    if (Math.abs(start - songAnchor) > 1) {
      this.setAnchor(start, 0, 'song', this.lastSeen); // you skipped in the song
    } else {
      // Spotify's position wobbles a little each poll; follow it smoothly
      this.anchor += (start - songAnchor) * 0.05;
    }
  }

  /** A beat heard by the mic, at time t (seconds) */
  micBeat(t: number): void {
    const time = t - MIC_LATENCY;
    this.onsets.push(time);
    if (this.onsets.length > 24) this.onsets.shift();

    if (this.tempoSource === 'none' || this.tempoSource === 'mic') this.estimateTempoFromMic();
    if (!this.period) return;

    if (this.micAnchor === null) {
      this.micAnchor = time;
      this.micIndex = 0;
      this.confidence = 0.2;
      return;
    }

    const k = Math.round((time - this.micAnchor) / this.period);
    const nearest = this.micAnchor + k * this.period;
    const error = time - nearest;
    if (Math.abs(error) < this.period * ON_BEAT_WINDOW) {
      this.micAnchor = nearest + error * PHASE_GAIN;
      this.micIndex += k;
      if (this.tempoSource === 'song' && k !== 0) {
        // Nudge the tempo too, staying close to the song's BPM
        const adjusted = this.period + (error * PERIOD_GAIN) / Math.abs(k);
        const lo = this.songPeriod * (1 - MAX_PERIOD_DRIFT);
        const hi = this.songPeriod * (1 + MAX_PERIOD_DRIFT);
        this.period = Math.min(hi, Math.max(lo, adjusted));
      }
      this.confidence = Math.min(1, this.confidence + 0.15);
      this.misses = 0;
      this.lastEvidence = t;
    } else {
      this.confidence = Math.max(0, this.confidence - 0.08);
      this.misses++;
      // Clearly lost (e.g. you skipped ahead in the song): start again from this beat
      if (this.confidence === 0 && this.misses > 4) {
        this.micAnchor = time;
        this.micIndex = 0;
        this.confidence = 0.2;
        this.misses = 0;
      }
    }

    if (this.confidence >= LOCK_CONFIDENCE) {
      if (this.alignment === 'mic') {
        // Already following the mic: move with it, keeping the count steady
        this.anchorIndex += this.micIndex - this.micIndexAtSwitch;
        this.micIndexAtSwitch = this.micIndex;
        this.anchor = this.micAnchor;
      } else {
        this.setAnchor(this.micAnchor, this.micIndex, 'mic', t);
        this.micIndexAtSwitch = this.micIndex;
      }
    } else if (this.alignment === 'mic' && this.confidence < LOCK_CONFIDENCE / 2) {
      this.fallBack();
    }
  }

  /** Stops the clock and forgets tapped/heard tempo (Shift+T). The song's BPM is kept. */
  clear(): void {
    const songBpm = this.songPeriod ? 60 / this.songPeriod : null;
    if (this.tempoSource !== 'song') {
      this.period = 0;
      this.tempoSource = 'none';
    }
    this.setSong(songBpm);
    this.lastIndex = Number.NEGATIVE_INFINITY;
  }

  /** You tapped T on a beat at time t (seconds) */
  tap(t: number): void {
    this.lastEvidence = t;
    if (this.taps.length && t - this.taps[this.taps.length - 1] > TAP_RESET) this.taps = [];
    this.taps.push(t);
    if (this.taps.length > 8) this.taps.shift();

    if (this.tempoSource !== 'song' && this.taps.length >= 3) {
      const gaps = this.taps.slice(1).map((v, i) => v - this.taps[i]);
      this.period = median(gaps);
      this.tempoSource = 'tap';
    }
    if (this.period) {
      this.setAnchor(t, 0, 'tap', t);
      // Let the mic carry on from your tap
      this.micAnchor = t;
      this.micIndex = 0;
      this.confidence = Math.max(this.confidence, LOCK_CONFIDENCE * 0.9);
    }
  }

  /**
   * Switches to a new reference beat. Renumbers it so the beat count carries on from
   * where it was (keeps bar positions steady and avoids a stray extra beat).
   */
  private setAnchor(time: number, index: number, alignment: BeatAlignment, now = time): void {
    let idx = index;
    if (this.lastIndex !== Number.NEGATIVE_INFINITY && this.period) {
      const wouldBe = idx + Math.floor((now - time) / this.period);
      idx += this.lastIndex - wouldBe;
    }
    this.anchor = time;
    this.anchorIndex = idx;
    this.alignment = alignment;
  }

  /** Lost the mic: line up with the song start if we can, otherwise stop */
  private fallBack(): void {
    if (this.songStart !== null && this.tempoSource === 'song') {
      this.setAnchor(this.songStart, 0, 'song', this.lastSeen);
    } else {
      this.anchor = null;
      this.alignment = 'none';
    }
  }

  /** Mic tempo estimate: the typical gap between recent beats, folded into 70-180 BPM */
  private estimateTempoFromMic(): void {
    if (this.onsets.length < 8) return;
    const gaps = this.onsets
      .slice(1)
      .map((v, i) => v - this.onsets[i])
      .filter((g) => g > 0.2 && g < 2)
      .map(fold);
    if (gaps.length < 6) return;
    const m = median(gaps);
    // Only trust it if most gaps agree
    const agree = gaps.filter((g) => Math.abs(g - m) < m * 0.08).length;
    if (agree < gaps.length * 0.6) return;
    this.period = this.tempoSource === 'mic' ? this.period * 0.8 + m * 0.2 : m;
    this.tempoSource = 'mic';
  }

  /** Call once per frame with the current time (seconds). */
  update(now: number): BeatTick {
    this.lastSeen = now;
    // Nothing better yet: line up with the song's start (assumes the first beat is at 0:00)
    if (this.anchor === null && this.songStart !== null && this.tempoSource === 'song') {
      this.setAnchor(this.songStart, 0, 'song', now);
    }
    // Music stopped (nothing on Spotify, nothing heard, no taps): stop the clock
    if (
      this.active &&
      this.alignment === 'mic' &&
      this.songStart === null &&
      now - this.lastEvidence > EVIDENCE_TIMEOUT
    ) {
      this.fallBack();
    }
    if (!this.active || this.anchor === null) {
      this.lastIndex = Number.NEGATIVE_INFINITY;
      return { beat: false, index: 0, phase: 0 };
    }

    const beats = (now - this.anchor) / this.period;
    const index = this.anchorIndex + Math.floor(beats);
    const phase = beats - Math.floor(beats);
    if (this.lastIndex === Number.NEGATIVE_INFINITY) {
      this.lastIndex = index;
      return { beat: false, index, phase };
    }
    // Small corrections can pull the count back by one; only move forward, so a beat
    // never fires twice. A big jump (re-aligned) just carries on from the new count.
    if (index > this.lastIndex) {
      this.lastIndex = index;
      return { beat: true, index, phase };
    }
    if (index < this.lastIndex - 1) this.lastIndex = index;
    // Pulled back just before a beat already counted: hold on that beat rather than skip ahead
    return { beat: false, index: this.lastIndex, phase: index < this.lastIndex ? 0 : phase };
  }

  /** Short HUD label: tempo and what it's lined up with */
  get label(): string {
    if (!this.period) return '';
    const align = { none: '', song: 'SONG', tap: 'TAP', mic: 'LOCK' }[this.alignment];
    return `${Math.round(this.bpm)} ${align}`.trim();
  }
}
