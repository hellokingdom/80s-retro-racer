/** A canvas to draw a picture on */
export function makeCanvas(w: number, h: number): HTMLCanvasElement {
  // (Workers have no document: the loading screen draws in one)
  const c =
    typeof document === 'undefined' ? (new OffscreenCanvas(1, 1) as unknown as HTMLCanvasElement) : document.createElement('canvas');
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return c;
}
