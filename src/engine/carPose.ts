import {
  CAR_CANVAS_HEIGHT,
  CAR_CANVAS_WIDTH,
  PLAYER_MAX_YAW_RAD,
  carFrameForYaw,
  type CarAnchors,
  type CarSpriteSet,
  type CarTurn,
} from '../assets/carSprite';
import type { GameState } from '../types';

/** Share of the gap between two frames the car turns past the half-way point before it swaps back */
const SWAP_MARGIN = 0.12;
/** How long the last frame takes to dissolve into the next (seconds): the wing and mirrors aren't painted quite alike */
const DISSOLVE = 0.09;
/** As in tools/hero-car (slice.py and shape.py): where the tyres stand, and the rows the roof's swing starts and ends at */
const GROUND = 132;
const BASE = 56;
const ROOF = 7;

/** Part of the car's picture, and the canvas transform (in car pixels) that puts it in place */
export interface CarPiece {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  move: [number, number, number, number, number, number];
}

/** How to draw the player's car at its exact angle, which is usually between two painted frames */
export interface CarPose {
  /** The painted frame to draw */
  frame: number;
  /** Where its tyres, lamps and exhausts are at the exact angle */
  anchors: CarAnchors;
  pieces: CarPiece[];
  /** The frame it's just turned from, and how far that has dissolved into this one (0 to 1) */
  last?: { frame: number; pieces: CarPiece[]; gone: number };
}

const WHOLE: CarPiece[] = [{ x0: 0, x1: CAR_CANVAS_WIDTH, y0: 0, y1: CAR_CANVAS_HEIGHT, move: [1, 0, 0, 1, 0, 0] }];

/** Where a steady turn puts each part of the car */
function shapeAt(turn: CarTurn, yaw: number): { ends: number[]; roof: number; lean: number; lamp: number } {
  const u = Math.abs(yaw) / PLAYER_MAX_YAW_RAD;
  const side = yaw < 0 ? -1 : 1;
  const at = (k: keyof CarTurn): number => turn[k][0] + turn[k][1] * u + turn[k][2] * u * u;
  const [left, span, right] = [at(side > 0 ? 'near' : 'far'), at('span'), at(side > 0 ? 'far' : 'near')];
  const x = (CAR_CANVAS_WIDTH - left - span - right) / 2;
  return {
    /** The car's left edge, the outer ends of its lamps, and its right edge */
    ends: [x, x + left, x + left + span, x + left + span + right],
    roof: at('roof') * side,
    lean: (at('tilt') * side) / span,
    lamp: at('lamp'),
  };
}

/**
 * The car turns through a limited number of painted frames, each fitted to the same smooth
 * turn. In between, the nearest one is reshaped to where the turn has got to: the back, the
 * side coming into view and the roof each move their own way (the roof swings into the bend as
 * the back swings out), so everything is already in place when the frames swap.
 */
export function playerCarPose(state: GameState, set: CarSpriteSet): CarPose {
  const yaw = state.visualYaw * PLAYER_MAX_YAW_RAD;
  const yawOf = (i: number): number => set.anchors[i].yaw ?? ((i / (set.count - 1)) * 2 - 1) * set.maxYawRad;
  let frame = carFrameForYaw(set, yaw);
  // Stay on the last frame until well past the line, or holding a steady angle there flickers
  const was = state.carFrame;
  if (Math.abs(frame - was) === 1 && was < set.count) {
    const across = (yaw - yawOf(was)) / (yawOf(frame) - yawOf(was));
    if (across < 0.5 + SWAP_MARGIN) frame = was;
  }
  if (frame !== was) {
    state.carFrame = frame;
    state.carFrameLast = was;
    state.carFrameAt = state.time;
  }

  if (!set.turn) return { frame, anchors: set.anchors[frame], pieces: WHOLE };
  const pose: CarPose = { frame, ...reshape(set.turn, set.anchors[frame], yawOf(frame), yaw) };
  const last = state.carFrameLast;
  const gone = (state.time - state.carFrameAt) / DISSOLVE;
  // (Only between neighbours: frames further apart don't line up)
  if (gone >= 0 && gone < 1 && Math.abs(last - frame) === 1 && last < set.count) {
    pose.last = { frame: last, pieces: reshape(set.turn, set.anchors[last], yawOf(last), yaw).pieces, gone };
  }
  return pose;
}

/** Moves each part of a frame painted at angle `from` to where it'd be at angle `to` */
function reshape(turn: CarTurn, painted: CarAnchors, from: number, to: number): { anchors: CarAnchors; pieces: CarPiece[] } {
  if (Math.abs(to - from) < 0.0005) return { anchors: painted, pieces: WHOLE };
  const a = shapeAt(turn, from);
  const b = shapeAt(turn, to);
  const tall = b.lamp / a.lamp;
  const lean = b.lean - a.lean;
  const mid = (b.ends[1] + b.ends[2]) / 2;
  // Each column of the car (left side, back, right side) stretches by its own amount
  const columns = [0, 1, 2].map((i) => {
    const k = (b.ends[i + 1] - b.ends[i]) / (a.ends[i + 1] - a.ends[i]);
    return { x0: i ? a.ends[i] : 0, x1: i < 2 ? a.ends[i + 1] : CAR_CANVAS_WIDTH, k, e: b.ends[i] - a.ends[i] * k };
  });
  const columnAt = (x: number): (typeof columns)[number] => columns[x < a.ends[1] ? 0 : x < a.ends[2] ? 1 : 2];
  const roofWas = (a.ends[1] + a.ends[2]) / 2 + a.roof;
  const under = columnAt(roofWas);
  const swing = (mid + b.roof - (roofWas * under.k + under.e)) / (BASE - ROOF);

  const moveFor = ({ k, e }: { k: number; e: number }, upper: boolean): CarPiece['move'] => {
    const c = upper ? -swing : 0;
    const f = GROUND * (1 - tall) + lean * (e - mid);
    return [k, lean * k, c, tall, e - c * BASE, f];
  };
  const pieces = columns.flatMap((column) =>
    [true, false].map((upper) => ({
      x0: column.x0,
      x1: column.x1,
      y0: upper ? 0 : BASE,
      y1: upper ? BASE : CAR_CANVAS_HEIGHT,
      move: moveFor(column, upper),
    })),
  );

  const put = <P extends { x: number; y: number }>(p: P): P => {
    const [ma, mb, mc, md, me, mf] = moveFor(columnAt(p.x), p.y < BASE);
    return { ...p, x: ma * p.x + mc * p.y + me, y: mb * p.x + md * p.y + mf };
  };
  const putLight = (l: CarAnchors['leftLight']): CarAnchors['leftLight'] => ({ ...put(l), w: l.w * columns[1].k, h: l.h * tall });
  const anchors: CarAnchors = {
    ...painted,
    leftTire: put(painted.leftTire),
    rightTire: put(painted.rightTire),
    frontTire: painted.frontTire && put(painted.frontTire),
    leftLight: putLight(painted.leftLight),
    rightLight: putLight(painted.rightLight),
    exhausts: painted.exhausts.map(put),
  };
  return { anchors, pieces };
}
