import type { Medal } from '../engine/par';
import type { GpuContext } from '../engine/pixiContext';
import { bake } from './bake';
import { POSE, type Pose, drawDriver, driverView } from './drivers';
import { drawSoftShadow } from './menuScene';
import { easeOut } from './titleCard';

/** How the run went, as your driver sees it */
export type Mood = 'party' | 'happy' | 'fine' | 'shrug' | 'soaked';

export function moodFor(made: boolean, medal: Medal | null, record: boolean): Mood {
  if (!made) return 'soaked';
  if (record || medal === 'gold') return 'party';
  return medal === 'silver' ? 'happy' : medal === 'bronze' ? 'fine' : 'shrug';
}

/** What they do once they know, taking turns (running out of time, they act cool until the rain starts) */
const ACTS: Record<Mood, readonly Pose[]> = {
  party: [POSE.cheer, POSE.point],
  happy: [POSE.cheer, POSE.helmet],
  fine: [POSE.helmet, POSE.ready],
  shrug: [POSE.cool],
  soaked: [POSE.gutted],
};
const HOLD = 2.6;
/** One jump for joy: how long, and how high */
const JUMP = { over: 0.46, up: 30 };
const JUMPS: Record<Mood, number> = { party: 3, happy: 1, fine: 0, shrug: 0, soaked: 0 };

/** Where their feet are, and how tall they are */
const FEET = 391;
const TALL = 340;
/** Rained on, they shrink a bit, to make room for the cloud */
const SOAKED = 292;
const CLOUD = { w: 190, h: 84, y: 20 };

const clamp = (v: number): number => Math.max(0, Math.min(1, v));

/** A sulky little raincloud */
const cloud = (): HTMLCanvasElement =>
  bake('raincloud', CLOUD.w, CLOUD.h, (g) => {
    const puffs = [[38, 54, 20], [66, 38, 25], [102, 32, 28], [134, 42, 23], [156, 56, 17]] as const;
    const shape = (grow: number): void => {
      g.beginPath();
      for (const [x, y, r] of puffs) {
        g.moveTo(x + r + grow, y);
        g.arc(x, y, r + grow, 0, Math.PI * 2);
      }
      g.rect(38 - grow, 50 - grow, 118, 24 + grow * 2);
      g.fill();
    };
    g.shadowColor = '#2cb8e8';
    g.shadowBlur = 14;
    g.fillStyle = '#8fdcff';
    shape(2);
    g.shadowBlur = 0;
    const body = g.createLinearGradient(0, 6, 0, 76);
    body.addColorStop(0, '#8e8fc4');
    body.addColorStop(0.55, '#565390');
    body.addColorStop(1, '#2f2a62');
    g.fillStyle = body;
    shape(0);
  });

/** The light going out of things around them */
const gloom = (): HTMLCanvasElement =>
  bake('gloom', 100, 100, (g) => {
    const dark = g.createRadialGradient(50, 50, 8, 50, 50, 50);
    dark.addColorStop(0, 'rgba(18, 12, 62, 0.93)');
    dark.addColorStop(0.6, 'rgba(18, 12, 62, 0.82)');
    dark.addColorStop(1, 'rgba(18, 12, 62, 0)');
    g.fillStyle = dark;
    g.fillRect(0, 0, 100, 100);
  });

/** Rain from the cloud to the floor, splashing. Every other drop falls behind them */
function drawRain(ctx: GpuContext, x: number, t: number, wet: number, front: boolean): void {
  const top = CLOUD.y + 70;
  for (let i = front ? 1 : 0; i < 64; i += 2) {
    const at = (t * (1.5 + ((i * 7) % 5) * 0.12) + i * 0.377) % 1;
    const dx = x - 66 + ((i * 53) % 133);
    const floor = FEET - 6 + ((i * 11) % 14);
    ctx.globalAlpha = wet * (front ? 0.9 : 0.55);
    ctx.fillStyle = i % 3 ? '#8fdcff' : '#ffffff';
    if (at < 0.88) ctx.fillRect(dx, top + (floor - top - 17) * (at / 0.88) ** 1.25, 1.8, 17);
    else {
      const out = (at - 0.88) / 0.12;
      ctx.fillRect(dx - 2 - out * 7, floor - out * 5, 2.5, 2);
      ctx.fillRect(dx + 2 + out * 7, floor - out * 5, 2.5, 2);
    }
  }
  ctx.globalAlpha = 1;
}

const PAPER = ['#ff2a85', '#2cf6ff', '#ffd14a', '#b86bff', '#5cff9d', '#ffffff'];
/** Confetti thrown up from either side of them, then fluttering down. Every other piece is behind them */
function drawConfetti(ctx: GpuContext, x: number, since: number, front: boolean): void {
  for (let i = front ? 1 : 0; i < 150; i += 2) {
    const age = since - (i % 7) * 0.05 - (i >= 90 ? 1.2 : 0);
    if (age <= 0 || age > 5) continue;
    const side = i % 4 < 2 ? -1 : 1;
    // Up fast, slowed by the air, then down at a flutter
    const up = 170 + ((i * 47) % 230);
    const slow = 1 - Math.exp(-age * 3.4);
    const px = x + side * 118 - side * (((i * 31) % 200) - 45) * slow + Math.sin(age * 3 + i) * 9;
    const py = 372 - up * slow + 52 * age + 9 * age * age;
    if (py > FEET + 14) continue;
    const turn = Math.cos(age * (6 + (i % 5)) + i);
    const w = 9 * Math.max(0.15, Math.abs(turn));
    ctx.globalAlpha = clamp((5 - age) * 2);
    ctx.fillStyle = PAPER[i % PAPER.length];
    ctx.fillRect(px - w / 2, py, w, 6);
  }
  ctx.globalAlpha = 1;
}

/**
 * Your driver on the results, standing at x: waiting while the time counts up, then (`since` they
 * know, in seconds) taking it well or badly. `come` is how long ago they came on.
 */
export function drawResultDriver(ctx: GpuContext, x: number, t: number, beat: number, mood: Mood, come: number, since: number): void {
  if (come <= 0) return;
  const soaked = mood === 'soaked';
  const knows = since > 0;
  const acts = ACTS[mood];
  const turn = Math.floor(Math.max(0, since) / HOLD);
  const pose = knows ? acts[turn % acts.length] : soaked ? POSE.cool : POSE.ready;
  const posed = !knows ? come : acts.length > 1 ? since - turn * HOLD : since;
  // Springing into it, and now and then off the ground
  const spring = Math.max(0, 1 - posed / 0.22) ** 2;
  const jumping = knows && since < JUMPS[mood] * JUMP.over;
  const p = (since % JUMP.over) / JUMP.over;
  const up = jumping ? JUMP.up * 4 * p * (1 - p) : 0;
  const wet = soaked ? clamp(since / 0.4) : 0;

  if (soaked) {
    ctx.globalAlpha = clamp((come - 0.2) / 0.5);
    ctx.drawImage(gloom(), x - 210, -20, 420, 470);
    ctx.globalAlpha = 1;
    if (wet > 0) drawRain(ctx, x, t, wet, false);
  }
  if (mood === 'party' && knows) drawConfetti(ctx, x, since, false);

  const near = 1 - (up / JUMP.up) * 0.35;
  drawSoftShadow(ctx, x, FEET - 6, 104 * near, 14 * near, 0.9 * clamp(come / 0.2));
  const sway = soaked ? Math.sin(t * 1.3) * 0.004 : Math.sin(t * 2.4) * 0.005 + beat * 0.012;
  drawDriver(ctx, driverView.id, pose, x, FEET - up, soaked ? SOAKED : TALL, 1 - 0.07 * spring + sway + (jumping ? 0.03 * (1 - 2 * p) : 0));

  if (mood === 'party' && knows) drawConfetti(ctx, x, since, true);
  if (soaked) {
    if (wet > 0) drawRain(ctx, x, t, wet, true);
    // It drifts in, and stops right over them
    const drift = (1 - easeOut((come - 0.35) / 1.2)) * 330;
    const swell = 1 + 0.05 * (1 - clamp(since / 0.25)) * (knows ? 1 : 0);
    const w = CLOUD.w * swell;
    ctx.drawImage(cloud(), x - drift - w / 2 + Math.sin(t * 0.9) * 4, CLOUD.y + Math.sin(t * 1.7) * 2, w, CLOUD.h * swell);
  }
}
