import { runLoadingScene, type LoadingLoop } from './loadingScene';

/** Draws the loading screen on its own thread, so building the sprites can't make it stutter */

export type LoadingMessage =
  | { type: 'start'; canvas: OffscreenCanvas; width: number }
  | { type: 'target'; progress: number }
  | { type: 'width'; width: number };

export type LoadingReply = 'ready' | 'full' | 'failed';

let loop: LoadingLoop | null = null;

self.onmessage = ({ data }: MessageEvent<LoadingMessage>) => {
  if (data.type === 'start') {
    loop = runLoadingScene(data.canvas as unknown as HTMLCanvasElement, data.width, () => self.postMessage('full'));
    if (!loop) {
      self.postMessage('failed');
      return;
    }
    // (Two frames on, the first picture has gone to the screen)
    requestAnimationFrame(() => requestAnimationFrame(() => self.postMessage('ready')));
  } else if (data.type === 'target') loop?.setTarget(data.progress);
  else loop?.setWidth(data.width);
};
