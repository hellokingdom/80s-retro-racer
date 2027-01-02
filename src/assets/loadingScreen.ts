import { SCREEN_WIDTH } from '../engine/constants';
import { runLoadingScene, type LoadingOptions } from './loadingScene';
import type { LoadingMessage, LoadingReply } from './loadingWorker';

/** Fade from the loading screen to the game */
const FADE_MS = 450;

/** The longest the game waits for the loading screen to appear before getting on with loading */
const READY_MS = 1000;

/** The longest it waits for the bar to fill once everything has loaded */
const FULL_MS = 4000;

/**
 * Shows the loading screen (see loadingScene.ts) over the game until `finish`, which resolves
 * once the bar is full; it then fades away as soon as the game has drawn underneath.
 * Call `setProgress` as things load. Wait for `ready` before any heavy work: the worker needs
 * this thread's help to get going, but not after that.
 */
export function startLoadingScreen(parent: HTMLElement): {
  ready: Promise<void>;
  setProgress: (p: number) => void;
  finish: () => Promise<void>;
} {
  const canvas = document.createElement('canvas');
  canvas.className = 'loading-screen';
  parent.appendChild(canvas);
  const rows = (): number => Math.round((canvas.clientHeight || parent.clientHeight) * (window.devicePixelRatio || 1));
  const options: LoadingOptions = {
    width: SCREEN_WIDTH,
    rows: rows(),
    car: localStorage.getItem('beatRacer.car') === 'roadster' ? 'roadster' : 'beat',
    paint: localStorage.getItem('beatRacer.carPaint') ?? '',
  };

  let full: () => void = () => {};
  const isFull = new Promise<void>((resolve) => {
    full = resolve;
  });
  let ready: () => void = () => {};
  const isReady = new Promise<void>((resolve) => {
    ready = resolve;
    setTimeout(resolve, READY_MS);
  });
  let setProgress: (p: number) => void;
  let setSize: (width: number, rows: number) => void;
  let stop: () => void;
  if ('transferControlToOffscreen' in canvas && typeof Worker !== 'undefined') {
    const worker = new Worker(new URL('./loadingWorker.ts', import.meta.url), { type: 'module' });
    const send = (message: LoadingMessage, transfer: Transferable[] = []): void => worker.postMessage(message, transfer);
    // (Never leave the game waiting for its loading screen: without it, the background shows)
    const giveUp = (): void => {
      ready();
      full();
    };
    worker.onmessage = ({ data }: MessageEvent<LoadingReply>) => {
      if (data === 'ready') ready();
      else if (data === 'full') full();
      else giveUp();
    };
    worker.onerror = giveUp;
    const offscreen = canvas.transferControlToOffscreen();
    send({ type: 'start', canvas: offscreen, options }, [offscreen]);
    setProgress = (progress) => send({ type: 'target', progress });
    setSize = (w, r) => send({ type: 'size', width: w, rows: r });
    stop = () => worker.terminate();
  } else {
    const loop = runLoadingScene(canvas, options, full);
    ready();
    if (!loop) full();
    setProgress = (progress) => loop?.setTarget(progress);
    setSize = (w, r) => loop?.setSize(w, r);
    stop = () => loop?.stop();
  }
  const onResize = (): void => setSize(SCREEN_WIDTH, rows());
  window.addEventListener('resize', onResize);

  return {
    ready: isReady,
    setProgress,
    finish: async () => {
      setProgress(1);
      await Promise.race([isFull, new Promise<void>((resolve) => setTimeout(resolve, FULL_MS))]);
      // Two frames on, the game has drawn its first picture
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          canvas.style.opacity = '0';
          setTimeout(() => {
            window.removeEventListener('resize', onResize);
            stop();
            canvas.remove();
          }, FADE_MS);
        }),
      );
    },
  };
}
