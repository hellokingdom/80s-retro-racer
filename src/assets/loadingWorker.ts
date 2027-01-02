import { runLoadingScene, type LoadingLoop, type LoadingOptions } from './loadingScene';

/** Draws the loading screen on its own thread, so building the sprites can't make it stutter */

export type LoadingMessage =
  | { type: 'start'; canvas: OffscreenCanvas; options: LoadingOptions }
  | { type: 'target'; progress: number }
  | { type: 'size'; width: number; rows: number };

export type LoadingReply = 'ready' | 'full' | 'failed';

let loop: LoadingLoop | null = null;

self.onmessage = ({ data }: MessageEvent<LoadingMessage>) => {
  if (data.type === 'start') {
    loop = runLoadingScene(data.canvas as unknown as HTMLCanvasElement, data.options, () => self.postMessage('full'));
    if (!loop) {
      self.postMessage('failed');
      return;
    }
    // (Two frames on, the first picture has gone to the screen)
    requestAnimationFrame(() => requestAnimationFrame(() => self.postMessage('ready')));
  } else if (data.type === 'target') loop?.setTarget(data.progress);
  else loop?.setSize(data.width, data.rows);
};
