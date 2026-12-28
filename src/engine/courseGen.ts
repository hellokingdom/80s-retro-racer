import { COURSE } from './course';
import type { CourseStep, ForkKind, SectionStep } from './course';
import { ALL_ROUTES, ROUTE_TREE, cumulativeDifficulty } from './route';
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
 * - At each fork the left road is easier (gentler bends, fewer hairpins) and the right road
 *   harder (more and sharper hairpins); see roadDifficulty.
 *
 * The finish routes run well past where the finish is expected. Before the race the par
 * driver (main.ts, engine/par.ts) puts each finish line where a very good run is when the
 * song ends, so the song's length is par.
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

/** Average autopilot pace over a run, in segments per second (scaled with MAX_SPEED) */
export const EXPECTED_SEGMENTS_PER_SECOND = 138;
/** The song is started when you press Enter; this much of it plays before GO (countdown) */
const PRE_RACE_SECONDS = 3.3;
/**
 * Floor on course length: courses are allowed to run longer than short songs so all four
 * stages and three fork transitions stay unhurried and never feel condensed.
 */
const MIN_RACE_SECONDS = 180;
const MAX_RACE_SECONDS = 9 * 60;
/** Bars per area (a musical phrase) */
const PHRASE_BARS = 8;
/**
 * Share of the race on each road that ends in a fork, by how many forks come before it:
 * evenly balanced across all four stages (~24% / 24% / 24% / 28%) so middle stages never
 * get squeezed between forks.
 */
const FORKING_SHARE = [0.24, 0.24, 0.24];
/** Minimum driving segments per stage (excluding fork & approach) so transitions breathe */
const MIN_TRUNK_PLAY = 2600;
const MIN_STAGE_PLAY = 2000;
const MIN_FINAL_PLAY = 2000;
/**
 * Where the par driver's finish can be, as shares of the whole expected race. It's
 * normally close to 100% (the expected pace is the autopilot's); easy roads run a little
 * faster and hard ones slower, so the road runs on to 135% to be sure it fits.
 */
const FINISH_EARLIEST = 0.6;
const FINISH_LATEST = 1.35;
/** Straight run-off after the furthest possible finish */
const RUNOFF = 420;
/** Fork length in segments (matches FORK_LENGTH in track.ts) */
const FORK_SEGMENTS = 640;
const MAX_CURVE = 2.6;
/**
 * Easy (left) and hard (right) roads, by cumulativeDifficulty (-1..+1):
 * right-hand paths pack noticeably more drivable drift hairpins and livelier corners,
 * while left-hand paths stay smoother with extra straights.
 */
const DIFFICULTY_HAIRPINS = 0.85;
const DIFFICULTY_SHARPNESS = 0.16;
const EASY_EXTRA_STRAIGHTS = 0.1;
/**
 * Drivable drift hairpins: bends sharp enough to reward a crisp drift or brief lift
 * (above flat-out grip ~3.0), while staying long and smooth enough to read & nail at speed.
 */
const HAIRPIN_CHANCE = 0.14;
const HAIRPIN_CHANCE_ENERGY = 0.1;
/** Drivable hairpin sharpness range (curve units) */
const HAIRPIN_MIN_CURVE = 3.0;
const HAIRPIN_MAX_CURVE = 4.05;
/** How far a sweeping hairpin turns */
const HAIRPIN_DEGREES_MIN = 88;
const HAIRPIN_DEGREES_RANGE = 32;
const MIN_CURVE = 0.3;
/**
 * How far each bend turns, in degrees: long, flowing OutRun-style sweepers that alternate
 * left and right so the road snakes gracefully at high speed.
 */
const BEND_DEGREES_MIN = 50;
const BEND_DEGREES_RANGE = 60;
/** Heading change per unit of curve per segment (matches the minimap) */
const TURN_PER_CURVE = 0.0045;
/** The road never points more than this far off straight ahead (in curve units: ~60°) */
const HEADING_LIMIT = (70 * Math.PI) / 180 / 0.0045;
/** Each section climbs or drops this much (segment heights), scaled up with energy */
const HILL_MIN = 16;
const HILL_RANGE = 22;
/** The road stays within this height of where it started */
const HEIGHT_LIMIT = 70;
/** At full energy, bends only trim a small straight at the end so curves stay long and sweeping */
const BEND_SQUEEZE = 0.1;

/** Shared Stage 1 stays purely sun-drenched Miami beachfront & palms (skyline/neon reserved for later branches) */
const TRUNK_ZONES_SUNNY: ZoneId[] = ['oceanDrive', 'sunsetPromenade', 'palmCanopy'];
const TRUNK_ZONES_NIGHT: ZoneId[] = ['oceanDrive', 'palmCanopy', 'sunsetPromenade'];
/**
 * Strictly non-repeating geographic progression for every branch after Stage 1.
 * Multi-zone lists advance strictly in order from start -> finish (never shuffled).
 */
const ROUTE_ZONES: Record<Exclude<RouteId, 'trunk'>, ZoneId[]> = {
  forest: ['blossomHills'],
  beach: ['miamiBeach', 'boardwalk'],
  ruins: ['ancientRuins'],
  woods: ['deepForest'],
  neon: ['midtownStrip'],
  coast: ['coastHighway'],
  desert: ['desert', 'mojaveStrip'],
  temple: ['egyptValley'],
  autumn: ['autumnRoad'],
  mist: ['patterdale', 'kirkstonePass', 'alpinePass'],
  canyon: ['amalfiCoast', 'cypressCanyon'],
  downtown: ['neonCity', 'midnightExpressway'],
  causeway: ['neonCorridor'],
  surf: ['surfBeach', 'volcanicAtoll'],
};

/** Which fork (signs and scenery) ends each forking road */
const FORK_KIND: Partial<Record<RouteId, ForkKind>> = {
  trunk: 'main',
  forest: 'forest',
  beach: 'beach',
  coast: 'shore',
  ruins: 'ruins',
  woods: 'woods',
  neon: 'neon',
};
/** Roads that start with a quiet approach road after the first fork */
const APPROACH: Partial<Record<RouteId, CourseStep>> = { forest: COURSE.forest[0], beach: COURSE.beach[0] };

/**
 * Rough real-world length of a song's course in km (the HUD shows top speed as 320 km/h,
 * which makes one segment about 0.56 m). For the music select screen.
 */
export function courseKm(durationMs: number): number {
  const seconds = Math.min(MAX_RACE_SECONDS, Math.max(MIN_RACE_SECONDS, durationMs / 1000 - PRE_RACE_SECONDS));
  const metresPerSegment = 320 / 3.6 / 158;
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
    /** Cumulative difficulty in [-1..+1]: -1 easiest left path, 0 trunk, +1 expert right path */
    private readonly difficulty = 0,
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
      const bars = Math.max(1.5, Math.round(this.barsPerBend * (0.8 + this.rand() * 0.45) * 2) / 2);
      let len = Math.round(bars * this.barSegs);
      // Don't leave a sliver at the end of the area
      if (left - len < this.barSegs * 0.9) len = left;
      len = Math.min(len, left);

      // Calmer songs and easy left routes have more straights; hard right routes keep corners flowing
      const d = this.difficulty;
      const straightChance = Math.max(0.03, 0.12 - 0.06 * this.energy - d * EASY_EXTRA_STRAIGHTS);
      const straight = this.rand() < straightChance;
      const hairpinChance = Math.max(
        0.03,
        (HAIRPIN_CHANCE + HAIRPIN_CHANCE_ENERGY * this.energy) * (1 + d * DIFFICULTY_HAIRPINS),
      );
      const hairpin = !straight && this.rand() < hairpinChance;
      const sharper = 1 + d * DIFFICULTY_SHARPNESS;
      // Keep bends long and sweeping across the section with generous minimum length
      let bendLen = straight ? len : Math.max(Math.round(len * (1 - BEND_SQUEEZE * this.energy)), Math.min(len, 105));

      // Size the curve so the bend turns its target angle over its length
      const degrees = hairpin
        ? HAIRPIN_DEGREES_MIN + HAIRPIN_DEGREES_RANGE * this.rand()
        : (BEND_DEGREES_MIN + BEND_DEGREES_RANGE * this.energy) * (0.8 + this.rand() * 0.4) * sharper;
      const units = (degrees * Math.PI) / 180 / TURN_PER_CURVE;
      let span = bendLen * 0.6; // curve units turned = curve x this (30% ease-in/out each count a third, 40% hold)
      const maxCurve = MAX_CURVE * sharper;
      let turn = hairpin ? units : Math.min(maxCurve, Math.max(MIN_CURVE, units / span)) * span;
      // Alternate left/right, but never let the road point more than HEADING_LIMIT away from
      // straight ahead: it snakes forward instead of looping back on itself
      let sign = -this.lastSign;
      if (hairpin) {
        // Swing across: turn away from the side the road points to, as far as the limit allows
        if (Math.abs(this.heading) > 1) sign = this.heading > 0 ? -1 : 1;
        turn = Math.min(turn, Math.abs(this.heading) + HEADING_LIMIT);
      } else if (Math.abs(this.heading + sign * turn) > HEADING_LIMIT) {
        if (Math.abs(this.heading - sign * turn) <= HEADING_LIMIT) {
          sign = -sign;
        } else {
          sign = this.heading > 0 ? -1 : 1;
          turn = Math.min(turn, Math.abs(this.heading) + HEADING_LIMIT * 0.5);
        }
      }
      let sharpness: number;
      if (hairpin) {
        // Drivable high-speed drift hairpins: capped at 4.15 curve and >=115 segs so you can always drift them cleanly!
        const hpMin = HAIRPIN_MIN_CURVE + Math.max(0, d) * 0.25;
        const hpMax = Math.min(4.15, HAIRPIN_MAX_CURVE + Math.max(0, d) * 0.2);
        sharpness = hpMin + (hpMax - hpMin) * this.rand();
        bendLen = Math.min(len, Math.max(115, Math.round(turn / (sharpness * 0.6))));
        span = bendLen * 0.6;
        sharpness = Math.min(hpMax, turn / span);
      } else {
        sharpness = Math.min(maxCurve, turn / span);
      }
      const straightLen = len - bendLen;
      const curve = straight ? 0 : sign * sharpness;
      if (!straight) this.lastSign = sign;

      // Rolling hills: mostly alternate climbs and drops so every bend has a crest or a dip
      this.hillSign = this.rand() < 0.8 ? -this.hillSign : this.hillSign;
      let hill = this.hillSign * (HILL_MIN + this.rand() * HILL_RANGE) * this.hillScale;
      if (Math.abs(this.height + hill) > HEIGHT_LIMIT) hill = -Math.sign(this.height) * Math.abs(hill);
      hill = Math.round(hill);

      const enter = Math.round(bendLen * 0.3);
      const leave = Math.round(bendLen * 0.3);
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
  // Long sweeping OutRun arcs: even danceable tracks hold generous sweeping bends
  const barsPerBend = dance > 0.7 ? 1.8 : dance > 0.45 ? 2.4 : 3;

  const writer = (difficulty = 0): SectionWriter =>
    new SectionWriter(rand, barSegs, energy, hillScale * (1 + Math.max(0, difficulty) * 0.2), barsPerBend, difficulty);
  // Generous flat straight lead-in before every fork so intersections are entered level and calm
  const leadIn = Math.max(160, Math.round(barSegs));
  /**
   * Fills a route sequentially through `zones` from `from` to `to` segments along it.
   * `progressTo` sets where the final zone should be fully reached (for finish routes,
   * the expected finish line rather than the furthest runoff, so summit/climax biomes
   * always have generous airtime before the chequered flag).
   */
  const fillSequential = (
    w: SectionWriter,
    start: number,
    from: number,
    to: number,
    zones: ZoneId[],
    progressTo = to,
  ): number => {
    if (zones.length === 1) {
      let p = from;
      while (p < to - barSegs * 0.5) {
        const boundary = Math.ceil((start + p + 1) / phraseSegs) * phraseSegs - start;
        const end = Math.min(boundary, to);
        w.fillArea(zones[0], end - p);
        p = end;
      }
      return p;
    }
    const span = Math.max(barSegs, progressTo - from);
    // Give the final climax zone on finish routes a generous share (~42% on 2-zone, ~42% on 3-zone)
    const weights =
      zones.length === 3 ? [0.29, 0.29, 0.42] : zones.length === 2 ? [0.46, 0.54] : zones.map(() => 1 / zones.length);
    let p = from;
    let accum = 0;
    for (let idx = 0; idx < zones.length; idx++) {
      accum += weights[idx];
      const isLast = idx === zones.length - 1;
      const rawEnd = isLast ? to : from + span * accum;
      // Snap interior zone transitions near phrase boundaries while keeping every zone well-sized
      const snappedEnd = isLast
        ? to
        : Math.min(
            to - barSegs,
            Math.max(p + barSegs * 2, Math.round((start + rawEnd) / phraseSegs) * phraseSegs - start),
          );
      while (p < snappedEnd - barSegs * 0.5) {
        const boundary = Math.ceil((start + p + 1) / phraseSegs) * phraseSegs - start;
        const stepEnd = Math.min(boundary, snappedEnd);
        w.fillArea(zones[idx], stepEnd - p);
        p = stepEnd;
      }
    }
    return p;
  };

  // ---- Shared road: start straight, sequential Miami zones, straight into the first fork ----
  const trunk = writer();
  trunk.add(COURSE.trunk[0]); // the start straight with the START banner
  const sunny = valence >= 0.45;
  const trunkZones = sunny ? TRUNK_ZONES_SUNNY : TRUNK_ZONES_NIGHT;
  const trunkTarget = Math.max(phraseSegs * 2, MIN_TRUNK_PLAY + leadIn, total * FORKING_SHARE[0]);
  let trunkLen = fillSequential(trunk, 0, sectionLength(COURSE.trunk[0]), trunkTarget - leadIn, trunkZones);
  trunk.add({
    type: 'section',
    zone: trunkZones[trunkZones.length - 1],
    enter: 0,
    hold: leadIn,
    leave: 0,
    curve: 0,
    hill: 0,
  });
  trunk.add({ type: 'fork', kind: 'main' });
  trunkLen += leadIn + FORK_SEGMENTS;

  const routes = { trunk: trunk.steps } as Record<RouteId, CourseStep[]>;
  const finish: Partial<Record<RouteId, FinishPlan>> = {};
  /** Where each route starts and how long it is (segments) */
  const startOf = { trunk: 0 } as Record<RouteId, number>;
  const lengthOf = { trunk: trunkLen } as Record<RouteId, number>;
  const depthOf = { trunk: 0 } as Record<RouteId, number>;
  let maxExpectedTotal = total;

  // Walk the tree, parents first: forking roads get their share and end in a fork, and
  // finish routes run to the furthest possible finish line
  for (const id of ALL_ROUTES) {
    if (id === 'trunk') continue;
    const parent = (Object.keys(ROUTE_TREE) as RouteId[]).find(
      (p) => ROUTE_TREE[p]?.left === id || ROUTE_TREE[p]?.right === id,
    )!;
    depthOf[id] = depthOf[parent] + 1;
    const start = startOf[parent] + lengthOf[parent];
    startOf[id] = start;
    const zones = ROUTE_ZONES[id as Exclude<RouteId, 'trunk'>];
    const w = writer(cumulativeDifficulty(id));
    const approach = APPROACH[id];
    let len = 0;
    if (approach) {
      w.add(approach);
      len = sectionLength(approach);
    }

    const forkKind = FORK_KIND[id];
    if (forkKind) {
      const target = Math.max(len + phraseSegs, len + MIN_STAGE_PLAY + leadIn, total * (FORKING_SHARE[depthOf[id]] ?? 0.24));
      len = fillSequential(w, start, len, target - leadIn, zones);
      w.add({
        type: 'section',
        zone: zones[zones.length - 1],
        enter: 0,
        hold: leadIn,
        leave: 0,
        curve: 0,
        hill: 0,
      });
      w.add({ type: 'fork', kind: forkKind });
      len += leadIn + FORK_SEGMENTS;
    } else {
      const earliest = Math.max(phraseSegs, MIN_FINAL_PLAY, Math.round(total * FINISH_EARLIEST - start));
      const desiredTotal = Math.max(total, start + earliest + 300);
      const expectedLocal = Math.max(earliest, desiredTotal - start);
      const furthestTarget = Math.max(earliest + phraseSegs, Math.round(desiredTotal * FINISH_LATEST - start));
      const filled = fillSequential(w, start, len, furthestTarget, zones, expectedLocal);
      // A straight lead, the furthest finish line, then the run-off (using the final climax zone!)
      w.add({ type: 'finish', zone: zones[zones.length - 1], lead: 120, runoff: RUNOFF });
      const furthest = filled + 120;
      const expected = Math.min(furthest, expectedLocal);
      finish[id] = { expected, min: Math.min(earliest, furthest), max: furthest };
      maxExpectedTotal = Math.max(maxExpectedTotal, start + expected);
      len = furthest + RUNOFF;
    }
    routes[id] = w.steps;
    lengthOf[id] = len;
  }

  // If minimum uncondensed stage lengths extend beyond the song, grow raceSeconds to match
  const effectiveRaceSeconds = Math.max(raceSeconds, maxExpectedTotal / EXPECTED_SEGMENTS_PER_SECOND);

  return { routes, finish, raceSeconds: effectiveRaceSeconds, segments: maxExpectedTotal };
}
