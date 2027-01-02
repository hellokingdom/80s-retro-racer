import { resolve } from 'node:path';
import { defineConfig, type Plugin } from 'vite';

/**
 * The game as record.mjs needs it: the player's car, scoreboard and effects on the car left out,
 * and `__rec` to drive a course a frame at a time. Only the built copy changes.
 */
const swap = (code: string, pairs: Array<[string, string]>): string => {
  for (const [from, to] of pairs) {
    if (code.split(from).length !== 2) throw new Error(`record: expected exactly one "${from.trim()}"`);
    code = code.replace(from, () => to);
  }
  return code;
};

const MAIN = `
  (window as any).__rec = {
    on: false,
    /** Puts the demo driver on a course, \`at\` of the way (0..1) through a stage, and drives \`runIn\` seconds */
    go(id: string, act: number, at: number, runIn: number) {
      this.on = true;
      const course = courseById(id);
      track = getArcadeCourseTrack(course);
      state.gameMode = 'courses';
      state.activeCourseId = course.id;
      courseSelectScreen?.hide();
      resetToGrid(state);
      const route = track.routes.trunk;
      const finish = route.finishIndex ?? route.segments.length;
      const edges = [0, ...track.arcadeCourse!.checkpoints, finish];
      state.titleCard = null;
      state.startScreen = null;
      state.phase = 'racing';
      state.launchAge = 99;
      state.autopilot = true;
      state.position = (edges[act] + (edges[act + 1] - edges[act]) * at) * SEGMENT_LENGTH;
      state.speed = MAX_SPEED;
      spawnTraffic(state, track);
      const [from, to] = course.lightingArc;
      state.skyProgress = from + (to - from) * (state.position / SEGMENT_LENGTH / finish);
      for (let t = 0; t < runIn; t += FIXED_DT) this.step();
      state.particles.length = 0;
      // The horizon and weather fade from one place's to the next's as frames are drawn: let them finish
      for (let i = 0; i < 120; i++) {
        state.time += 0.1;
        renderFrame(ctx, track, state, sprites);
      }
    },
    step() {
      state.timeRemaining = 90;
      state.parSplit = null;
      stepSimulation(state, track, input.state, sprites, FIXED_DT);
    },
    /** Drives \`steps\` more, and gives the picture as a JPEG with how the car is turned */
    async shot(steps: number, w: number, h: number) {
      for (let i = 0; i < steps; i++) this.step();
      renderFrame(ctx, track, state, sprites);
      // (The frame goes to the screen just after it's drawn, and is gone again after that)
      await Promise.resolve();
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      const g = c.getContext('2d')!;
      g.imageSmoothingQuality = 'high';
      g.drawImage(canvas, 0, 0, w, h);
      return JSON.stringify({ jpg: c.toDataURL('image/jpeg', 0.95), yaw: state.visualYaw, crash: !!state.crash, phase: state.phase, zone: track.routes.trunk.segments[Math.floor(state.position / SEGMENT_LENGTH)].zoneName });
    },
  };
`;

const recorder: Plugin = {
  name: 'menu-recorder',
  enforce: 'pre',
  transform(code, id) {
    if (id.endsWith('/src/main.ts')) {
      return swap(code, [
        ['  const frame = (now: number): void => {\n', `${MAIN}  const frame = (now: number): void => {\n    if ((window as any).__rec.on) return;\n`],
      ]);
    }
    if (id.endsWith('/src/engine/renderer.ts')) {
      return swap(code, [
        ['\n  renderPlayerCar(\n', '\n  if (Math.random() > 2) renderPlayerCar(\n'],
        ['\n  renderSkidMarks(ctx, state)\n', '\n'],
        ['\n  renderCheckpointWave(ctx, track, state, chosen)\n', '\n'],
        ["\n  renderParticles(ctx, state, 'back')\n", '\n'],
        ["\n  renderParticles(ctx, state, 'front')\n", '\n'],
        ['\n  renderLightStreaks(ctx, state)\n', '\n'],
        ['\n  renderPickupFlash(ctx, state)\n', '\n'],
        ['\n  renderCheckpointBurst(ctx, track, state)\n', '\n'],
        ['\n  renderDriftCallout(ctx, state)\n', '\n  return\n'],
      ]);
    }
    return null;
  },
};

export default defineConfig({ base: './', plugins: [recorder], define: { __APP_COMMIT__: '"record"', __APP_BUILD__: '"record"' }, build: { rollupOptions: { input: resolve(process.cwd(), 'index.html') }, emptyOutDir: true } });
