/**
 * Films the game for the course select screen, in a Chrome of its own.
 *   npx vite build --config tools/menu/record.vite.ts --outDir <build>
 *   node tools/menu/record.mjs <build> <frames folder> scout|film [course ids...]
 * `scout` takes stills along every stage, to choose from; `film` drives the spots in SPOTS.
 * tools/menu/clips.py turns the frames into the game's clips.
 */
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { extname, join, normalize, resolve } from 'node:path';

const CHROME = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
/** How far through each of a course's three stages its part of the film starts */
const SPOTS = {
  miamiSunrise: [0.32, 0.68, 0.08],
  pacificSwell: [0.8, 0.32, 0.66],
  amalfiGrand: [0.32, 0.44, 0.8],
  goldenAutumn: [0.8, 0.2, 0.42],
  pharaohsRun: [0.8, 0.56, 0.2],
  alpineSummit: [0.66, 0.32, 0.56],
  mojaveNeon: [0.2, 0.2, 0.32],
  midnightExpress: [0.08, 0.55, 0.32],
  alpineCliffs: [0.19, 0.31, 0.56],
};
const SECONDS = 2;
const FPS = 30;
const SCOUT_AT = [0.08, 0.2, 0.32, 0.44, 0.56, 0.68, 0.8, 0.92];

const [build, out, mode, ...only] = process.argv.slice(2);
const root = resolve(build);
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.mp3': 'audio/mpeg', '.json': 'application/json' };
const server = createServer((req, res) => {
  const path = normalize(join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname)));
  try {
    if (!path.startsWith(root)) throw new Error();
    const file = path === root || path.endsWith('/') ? join(root, 'index.html') : path;
    const body = readFileSync(file);
    res.writeHead(200, { 'Content-Type': types[extname(file)] ?? 'application/octet-stream' });
    res.end(body);
  } catch {
    res.writeHead(404).end();
  }
});
await new Promise((done) => server.listen(0, '127.0.0.1', done));
const profile = mkdtempSync(join(tmpdir(), 'record-'));
const debug = 20000 + Math.floor(Math.random() * 9000);
const chrome = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${debug}`, `--user-data-dir=${profile}`, '--window-size=1280,800', '--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio', `http://127.0.0.1:${server.address().port}/`], { stdio: 'ignore' });
const wait = (ms) => new Promise((done) => setTimeout(done, ms));
try {
  let page;
  for (let i = 0; i < 60 && !page; i++) {
    await wait(250);
    page = await fetch(`http://127.0.0.1:${debug}/json`).then((r) => r.json()).then((l) => l.find((p) => p.type === 'page'), () => null);
  }
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((done) => (ws.onopen = done));
  const waiting = new Map();
  let id = 0;
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data);
    waiting.get(m.id)?.(m.result);
    waiting.delete(m.id);
  };
  const run = async (expression) => {
    const r = await new Promise((done) => {
      waiting.set(++id, done);
      ws.send(JSON.stringify({ id, method: 'Runtime.evaluate', params: { expression, awaitPromise: true } }));
    });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
    return r.result.value;
  };
  for (let i = 0; i < 80 && !(await run('!!window.__rec')); i++) await wait(250);
  await wait(1500);
  const shot = async (steps, w, h) => JSON.parse(await run(`__rec.shot(${steps}, ${w}, ${h})`));
  const save = (file, shotTaken) => writeFileSync(file, Buffer.from(shotTaken.jpg.split(',')[1], 'base64'));
  mkdirSync(out, { recursive: true });
  for (const course of only.length ? only : Object.keys(SPOTS)) {
    if (mode === 'scout') {
      for (let act = 0; act < 3; act++) {
        for (let k = 0; k < SCOUT_AT.length; k++) {
          await run(`__rec.go('${course}', ${act}, ${SCOUT_AT[k]}, 0.6)`);
          await shot(1, 320, 180);
          const s = await shot(1, 320, 180);
          save(join(out, `${course}-${act}-${k}.jpg`), s);
          if (s.crash || s.phase !== 'racing') console.log(course, act, SCOUT_AT[k], 'crash', s.crash, s.phase);
        }
      }
      continue;
    }
    const yaw = [];
    let n = 0;
    for (let act = 0; act < 3; act++) {
      // The demo driver isn't perfect and the traffic is never the same twice: take it again if it crashes
      let takes = 0;
      let film;
      do {
        film = [];
        await run(`__rec.go('${course}', ${act}, ${SPOTS[course][act]}, 1.2)`);
        for (let f = 0; f < SECONDS * FPS; f++) {
          film.push(await shot(60 / FPS, 960, 540));
          if (film[f].crash) break;
        }
      } while (film.at(-1).crash && ++takes < 12);
      if (film.at(-1).crash) throw new Error(`${course} stage ${act + 1}: crashed every time`);
      film.forEach((s, f) => {
        save(join(out, `${course}-${String(n++).padStart(4, '0')}.jpg`), s);
        if (f % 3 === 0) yaw.push(+s.yaw.toFixed(3));
      });
    }
    writeFileSync(join(out, `${course}.json`), JSON.stringify(yaw));
  }
} finally {
  chrome.kill();
  server.close();
  await wait(400);
  rmSync(profile, { recursive: true, force: true });
}
