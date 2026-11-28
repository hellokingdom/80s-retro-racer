import { COURSE } from './course';
import type { CourseStep, SectionStep } from './course';
import type { RouteId } from '../types';
import type { ZoneId } from './track';

/**
 * Builds a course for a song: long enough to last the song, unique to it (seeded from its
 * Spotify ID, so the same song always gives the same course), and shaped by the music:
 *
 * - Every section is a whole number of bars long, and each area lasts a musical phrase, so
 *   area changes land on phrase boundaries.
 * - Energy makes bends turn further (sharper) and hills bigger.
 * - Danceability makes bends shorter and snappier (S-bends on every bar, or every two).
 * - Mood (valence) picks the shared road's areas: happy songs get sunny seafront, darker
 *   songs get more neon and city.
 *
 * The finish line is placed for the expected arrival time and then moved during the race
 * (see moveFinishLine) so you cross it as the song ends.
 */

export interface SongShape {
  /** Spotify track ID: seeds the layout */
  id: string;
  durationMs: number;
  /** Beats per minute (null = unknown, 120 is used) */
  bpm: number | null;
  /** 0..1 Spotify-style audio features (null = unknown) */
  energy: number | null;
  danceability: number | null;
  valence: number | null;
}

export interface FinishPlan {
  /** Segment indices along the branch: expected finish, and how far it may move */
  expected: number;
  min: number;
  max: number;
}

export interface GeneratedCourse {
  /** Steps for every route in the tree */
  routes: Record<RouteId, CourseStep[]>;
  /** Finish lines on the four finish routes */
  finish: Partial<Record<RouteId, FinishPlan>>;
  /** Expected racing time from GO to the finish, seconds */
  raceSeconds: number;
  /** Expected distance to the finish, in segments */
  segments: number;
}

/** Average autopilot pace over a run, in segments per second (measured: 7,390 in ~68 s) */
export const EXPECTED_SEGMENTS_PER_SECOND = 108;
/** The song is started when you press Enter; this much of it plays before GO (countdown) */
const PRE_RACE_SECONDS = 3.3;
const MIN_RACE_SECONDS = 45;
const MAX_RACE_SECONDS = 9 * 60;
/** Bars per area (a musical phrase) */
const PHRASE_BARS = 8;
/** Share of the race on the shared road, and on each forest / beach stem before its own fork */
const TRUNK_SHARE = 0.28;
const STEM_SHARE = 0.22;
/**
 * How far the finish can move to match your pace, as shares of the whole expected race:
 * from 60% of it (you're about 35% slower than the autopilot) to 118% (18% faster; flat
 * out at top speed is only about 15% faster than the autopilot).
 * The four finish routes start about half-way, so the line has room to move both ways.
 */
const FINISH_EARLIEST = 0.6;
const FINISH_LATEST = 1.18;
/** Straight run-off after the furthest possible finish */
const RUNOFF = 420;
/** Fork and branch approach lengths in segments (fixed by track.ts and course.ts) */
const FORK_SEGMENTS = 450;
const MAX_CURVE = 4.8;
const MIN_CURVE = 0.3;
/**
 * How far each bend turns, in degrees: gentle songs about 45°, high-energy songs up to
 * 120°. Bends alternate left and right, so the road snakes rather than loops.
 */
const BEND_DEGREES_MIN = 60;
const BEND_DEGREES_RANGE = 80;
/** Heading change per unit of curve per segment (matches the minimap) */
const TURN_PER_CURVE = 0.0045;
/** The road never points more than this far off straight ahead (in curve units: ~60°) */
const HEADING_LIMIT = (70 * Math.PI) / 180 / 0.0045;
/** Each section climbs or drops this much (segment heights), scaled up with energy */
const HILL_MIN = 16;
const HILL_RANGE = 22;
/** The road stays within this height of where it started */
const HEIGHT_LIMIT = 70;
/** At full energy, bends take only this much less of their section (the rest is straight) */
const BEND_SQUEEZE = 0.35;

/** Same section shapes as the hand-made course */
const TRUNK_ZONES_SUNNY: ZoneId[] = ['oceanDrive', 'sunsetPromenade', 'palmCanopy'];
const TRUNK_ZONES_NIGHT: ZoneId[] = ['neonCorridor', 'midtownStrip'];
/** Areas on each route after the shared road */
const ROUTE_ZONES: Record<Exclude<RouteId, 'trunk'>, ZoneId[]> = {
  forest: ['blossomHills', 'cypressCanyon'],
  beach: ['miamiBeach', 'palmCanopy', 'sunsetPromenade'],
  ruins: ['ancientRuins', 'ancientRuins', 'cypressCanyon'],
  woods: ['deepForest'],
  neon: ['neonCity', 'neonCity', 'neonCorridor'],
  desert: ['desert'],
};

/**
 * Rough real-world length of a song's course in km (the HUD shows top speed as 290 km/h,
 * which makes one segment about 0.65 m). For the music select screen.
 */
export function courseKm(durationMs: number): number {
  const seconds = Math.min(MAX_RACE_SECONDS, Math.max(MIN_RACE_SECONDS, durationMs / 1000 - PRE_RACE_SECONDS));
  const metresPerSegment = 290 / 3.6 / 124;
  return (seconds * EXPECTED_SEGMENTS_PER_SECOND * metresPerSegment) / 1000;
}

/** Deterministic random numbers from a string (FNV-1a hash into mulberry32) */
function seededRandom(seed: string): () => number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const sectionLength = (s: CourseStep): number =>
  s.type === 'section'
    ? s.enter + s.hold + s.leave
    : s.type === 'approach'
      ? s.shapes.reduce((sum, [e, h, l]) => sum + e + h + l, 0)
      : s.type === 'fork'
        ? FORK_SEGMENTS
        : s.lead + s.runoff;

/**
 * Lays sections from `from` up to `to` segments (positions along the whole run), one area
 * per phrase, each section a whole number of bars. Keeps the heading and height from
 * running away so the map doesn't spiral and the road doesn't climb forever.
 */
class SectionWriter {
  readonly steps: CourseStep[] = [];
  private heading = 0;
  private height = 0;
  private hillSign = 1;
  private lastSign = 1;

  constructor(
    private readonly rand: () => number,
    private readonly barSegs: number,
    /** 0..1 song energy: sharper, bigger bends */
    private readonly energy: number,
    private readonly hillScale: number,
    private readonly barsPerBend: number,
  ) {}

  add(step: CourseStep): void {
    this.steps.push(step);
    if (step.type === 'section') this.track(step);
  }

  private track(s: SectionStep): void {
    this.heading += s.curve * (s.enter / 3 + s.hold + s.leave / 3);
    this.height += s.hill;
  }

  /** Fills `length` segments of one area with bends sized in bars. */
  fillArea(zone: ZoneId, length: number): void {
    let left = Math.round(length);
    while (left > 0) {
      const bars = Math.max(1, Math.round(this.barsPerBend * (0.75 + this.rand() * 0.5)));
      let len = Math.round(bars * this.barSegs);
      // Don't leave a sliver at the end of the area
      if (left - len < this.barSegs * 0.75) len = left;
      len = Math.min(len, left);

      // Calmer songs have more straights
      const straight = this.rand() < 0.12 - 0.08 * this.energy;
      // Energetic songs pack each bend into a shorter, sharper curve followed by a straight;
      // calm songs sweep gently through the whole section
      const bendLen = straight ? len : Math.max(Math.round(len * (1 - BEND_SQUEEZE * this.energy)), 40);
      const straightLen = len - bendLen;

      // Size the curve so the bend turns its target angle over its length
      const degrees = (BEND_DEGREES_MIN + BEND_DEGREES_RANGE * this.energy) * (0.8 + this.rand() * 0.4);
      const units = (degrees * Math.PI) / 180 / TURN_PER_CURVE;
      const span = bendLen * (2 / 3); // curve units turned = curve x this (ease in/out count a third)
      let turn = Math.min(MAX_CURVE, Math.max(MIN_CURVE, units / span)) * span;
      // Alternate left/right, but never let the road point more than HEADING_LIMIT away from
      // straight ahead: it snakes forward instead of looping back on itself
      let sign = -this.lastSign;
      if (Math.abs(this.heading + sign * turn) > HEADING_LIMIT) {
        if (Math.abs(this.heading - sign * turn) <= HEADING_LIMIT) {
          sign = -sign;
        } else {
          sign = this.heading > 0 ? -1 : 1;
          turn = Math.min(turn, Math.abs(this.heading) + HEADING_LIMIT * 0.5);
        }
      }
      const sharpness = Math.min(MAX_CURVE, turn / span);
      const curve = straight ? 0 : sign * sharpness;
      if (!straight) this.lastSign = sign;

      // Rolling hills: mostly alternate climbs and drops so every bend has a crest or a dip
      this.hillSign = this.rand() < 0.8 ? -this.hillSign : this.hillSign;
      let hill = this.hillSign * (HILL_MIN + this.rand() * HILL_RANGE) * this.hillScale;
      if (Math.abs(this.height + hill) > HEIGHT_LIMIT) hill = -Math.sign(this.height) * Math.abs(hill);
      hill = Math.round(hill);

      const enter = Math.round(bendLen * 0.25);
      const leave = Math.round(bendLen * 0.25);
      this.add({ type: 'section', zone, enter, hold: bendLen - enter - leave, leave, curve, hill });
      if (straightLen > 0) {
        this.add({ type: 'section', zone, enter: 0, hold: straightLen, leave: 0, curve: 0, hill: 0 });
      }
      left -= len;
    }
  }
}

export function generateCourse(song: SongShape): GeneratedCourse {
  const rand = seededRandom(song.id);
  const bpm = song.bpm && song.bpm > 40 ? song.bpm : 120;
  const energy = song.energy ?? 0.6;
  const dance = song.danceability ?? 0.6;
  const valence = song.valence ?? 0.5;

  const raceSeconds = Math.min(
    MAX_RACE_SECONDS,
    Math.max(MIN_RACE_SECONDS, song.durationMs / 1000 - PRE_RACE_SECONDS),
  );
  const total = Math.round(raceSeconds * EXPECTED_SEGMENTS_PER_SECOND);
  const barSegs = ((4 * 60) / bpm) * EXPECTED_SEGMENTS_PER_SECOND;
  const phraseSegs = barSegs * PHRASE_BARS;

  const hillScale = 0.8 + 0.8 * energy;
  // Danceable songs bend every bar or two; others hold long sweepers
  const barsPerBend = dance > 0.7 ? 1 : dance > 0.45 ? 1.5 : 2;

  const writer = (): SectionWriter => new SectionWriter(rand, barSegs, energy, hillScale, barsPerBend);
  const leadIn = Math.round(barSegs);
  /**
   * Fills a route with areas from `from` to `to` segments along it. `start` is where the
   * route begins in the whole run, so areas change on the run's phrase boundaries.
   */
  const fillTo = (w: SectionWriter, start: number, from: number, to: number, zones: ZoneId[]): number => {
    let p = from;
    let i = Math.floor(rand() * zones.length);
    let last: ZoneId | null = null;
    while (p < to - barSegs * 0.5) {
      const boundary = Math.ceil((start + p + 1) / phraseSegs) * phraseSegs - start;
      const end = Math.min(boundary, to);
      let zone = zones[i % zones.length];
      if (zone === last && zones.length > 1) zone = zones[++i % zones.length];
      w.fillArea(zone, end - p);
      p = end;
      last = zone;
      i++;
    }
    return p;
  };

  // ---- Shared road: start straight, areas by phrase, straight into the first fork ----
  const trunk = writer();
  trunk.add(COURSE.trunk[0]); // the start straight with the START banner
  const sunny = valence >= 0.45;
  const trunkZones = sunny
    ? [...TRUNK_ZONES_SUNNY, ...TRUNK_ZONES_SUNNY, ...TRUNK_ZONES_NIGHT]
    : [...TRUNK_ZONES_NIGHT, ...TRUNK_ZONES_NIGHT, ...TRUNK_ZONES_SUNNY];
  const trunkTarget = Math.max(phraseSegs * 2, total * TRUNK_SHARE);
  let trunkLen = fillTo(trunk, 0, sectionLength(COURSE.trunk[0]), trunkTarget - leadIn, trunkZones);
  trunk.add({ type: 'section', zone: 'midtownStrip', enter: 0, hold: leadIn, leave: 0, curve: 0, hill: 0 });
  trunk.add({ type: 'fork', kind: 'main' });
  trunkLen += leadIn + FORK_SEGMENTS;

  const routes = { trunk: trunk.steps } as Record<RouteId, CourseStep[]>;
  const finish: Partial<Record<RouteId, FinishPlan>> = {};

  // ---- Forest and beach: approach road, areas, then their own fork ----
  for (const [stem, approach, kind] of [
    ['forest', COURSE.forest[0], 'forest'],
    ['beach', COURSE.beach[0], 'beach'],
  ] as const) {
    const w = writer();
    w.add(approach);
    const stemTarget = Math.max(sectionLength(approach) + phraseSegs, total * STEM_SHARE);
    let len = fillTo(w, trunkLen, sectionLength(approach), stemTarget - leadIn, ROUTE_ZONES[stem]);
    w.add({ type: 'section', zone: ROUTE_ZONES[stem][0], enter: 0, hold: leadIn, leave: 0, curve: 0, hill: 0 });
    w.add({ type: 'fork', kind });
    len += leadIn + FORK_SEGMENTS;
    routes[stem] = w.steps;

    // ---- Its two finish routes: areas up to the furthest possible finish ----
    const leafStart = trunkLen + len;
    const leaves = stem === 'forest' ? (['ruins', 'woods'] as const) : (['neon', 'desert'] as const);
    for (const leaf of leaves) {
      const lw = writer();
      const earliest = Math.max(phraseSegs, Math.round(total * FINISH_EARLIEST - leafStart));
      const furthestTarget = Math.max(earliest + phraseSegs, Math.round(total * FINISH_LATEST - leafStart));
      const filled = fillTo(lw, leafStart, 0, furthestTarget, ROUTE_ZONES[leaf]);
      // A short straight lead, the furthest finish line, then the run-off
      lw.add({ type: 'finish', zone: ROUTE_ZONES[leaf][0], lead: 60, runoff: RUNOFF });
      const furthest = filled + 60;
      const expected = Math.min(furthest, Math.max(earliest, total - leafStart));
      routes[leaf] = lw.steps;
      finish[leaf] = { expected, min: Math.min(earliest, furthest), max: furthest };
    }
  }

  return { routes, finish, raceSeconds, segments: total };
}
