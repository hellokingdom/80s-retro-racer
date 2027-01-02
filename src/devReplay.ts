import { devSwitch } from './app';
import { MAX_SPEED, SEGMENT_LENGTH } from './engine/constants';
import { ROUTE_NAMES } from './engine/route';
import type { GameState, RouteId, Track } from './types';

/** On the dev server, and in debug builds of the app */
export const CAN_REPLAY = import.meta.env.DEV || devSwitch !== undefined;

/** How long the run up to the line is (seconds, flat out) */
const RUN_UP = 1;

/**
 * The ways to replay the end of a race: J and Shift+J, or for touch two buttons at the top left,
 * which show while `showing` (paused, or once the race is over). Returns what keeps them in step.
 */
export function createReplayControls(replay: (outOfTime: boolean) => void): (showing: boolean) => void {
  window.addEventListener('keydown', (event) => {
    if (event.code === 'KeyJ' && !event.repeat && !event.metaKey && !event.ctrlKey) replay(event.shiftKey);
  });
  const box = document.createElement('div');
  box.className = 'replay-buttons';
  box.hidden = true;
  for (const [text, outOfTime] of [['↻ FINISH', false], ['↻ TIME OVER', true]] as const) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = text;
    // (As it's touched: the button goes again straight away)
    button.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      event.stopPropagation();
      replay(outOfTime);
    });
    box.append(button);
  }
  document.body.append(box);
  return (showing) => {
    if (box.hidden === showing) box.hidden = !showing;
  };
}

/**
 * Drops the car just before the finish, or out of time part way there, with a made-up
 * race behind it so the results have something to show. The time's different each go, so every medal
 * comes up. Call it with the car freshly reset to the grid.
 */
export function jumpToEnd(state: GameState, track: Track, goal: RouteId, outOfTime: boolean): void {
  const route = track.routes[goal];
  const line = route.finishIndex ?? route.segments.length - 1;
  const course = track.arcadeCourse;
  const time = (track.par?.seconds[goal] ?? 150) * (0.86 + Math.random() * 0.32);

  // The stages on the way: what each is called, and where it ends
  const stages: Array<{ name: string; end: number }> = [];
  if (course) course.stageNames.forEach((name, i) => stages.push({ name, end: course.checkpoints[i] ?? line }));
  else {
    for (let id: RouteId | undefined = goal; id; id = track.parent[id]) {
      stages.unshift({ name: ROUTE_NAMES[id], end: track.offset[id] + (id === goal ? line : track.routes[id].segments.length) });
    }
  }
  const whole = stages[stages.length - 1].end;
  // (On the open road it's always on the last stage, the one it knows the way to)
  const from = course ? 0.15 : (stages[stages.length - 2]?.end ?? 0) / whole;
  const at = outOfTime ? whole * (from + (0.97 - from) * Math.random()) : whole - (RUN_UP * MAX_SPEED) / SEGMENT_LENGTH;
  const done = stages.slice(0, -1).filter((stage) => stage.end <= at);

  state.autopilot = false;
  state.phase = 'racing';
  state.phaseTime = 0;
  state.routeId = goal;
  state.position = (at - track.offset[goal]) * SEGMENT_LENGTH;
  state.speed = outOfTime ? MAX_SPEED * 0.4 : MAX_SPEED;
  state.raceTime = (time * at) / whole;
  state.nextCheckpointIdx = course ? done.length : 0;
  state.timeRemaining = outOfTime ? 0.2 : 30;
  state.score = 20000 + Math.floor(Math.random() * 6000) * 10;
  state.pickupCount = 20 + Math.floor(Math.random() * 80);
  state.boostTier = Math.floor(Math.random() * 4);
  const log = state.raceLog;
  log.practice = true;
  log.topSpeed = 320 + Math.random() * 40;
  log.perfects = Math.floor(Math.random() * 15);
  log.closeCalls = Math.floor(Math.random() * 25);
  let before = 0;
  for (const { name, end } of done) {
    log.splits.push({ name, time: (time * (end - before)) / whole, delta: (Math.random() - 0.4) * 5 });
    before = end;
  }
}
