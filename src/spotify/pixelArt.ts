/**
 * Turns album art into a small pixel-art version in the game's synthwave palette:
 * downsample to 38x38, then map every pixel to the nearest palette colour with ordered
 * (Bayer) dithering, like an 80s arcade sprite.
 */

/** Cover resolution in pixels (was 32; 38 is 20% more detail) */
export const COVER_PIXELS = 38;

/** 16-colour synthwave palette (matches the game's sky, neon and road colours) */
const PALETTE: Array<[number, number, number]> = [
  '#0d0424', '#1a0b3d', '#3b0e57', '#6a1b7a',
  '#b8256a', '#ff2a85', '#ff7b3b', '#ffb86b',
  '#ffe96b', '#fff6d5', '#2cf6ff', '#1aa8d0',
  '#1f5f8b', '#14424c', '#5cff9d', '#ffffff',
].map((h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]);

/** 4x4 Bayer matrix, values 0..15 */
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
/** How strongly the dither pattern nudges colours (in 0..255 units) */
const DITHER_STRENGTH = 40;

function nearest(r: number, g: number, b: number): [number, number, number] {
  let best = PALETTE[0];
  let bestD = Infinity;
  for (const p of PALETTE) {
    // Weighted RGB distance (eyes are most sensitive to green)
    const dr = r - p[0];
    const dg = g - p[1];
    const db = b - p[2];
    const d = 2 * dr * dr + 4 * dg * dg + 3 * db * db;
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

/** Pixel-art version of an image (38x38 canvas; draw it scaled up with smoothing off). */
export function pixelateImage(img: CanvasImageSource): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = COVER_PIXELS;
  canvas.height = COVER_PIXELS;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('Could not create cover canvas');
  // Smooth downsample averages each block of the cover into one pixel
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, COVER_PIXELS, COVER_PIXELS);

  const data = ctx.getImageData(0, 0, COVER_PIXELS, COVER_PIXELS);
  const d = data.data;
  for (let y = 0; y < COVER_PIXELS; y++) {
    for (let x = 0; x < COVER_PIXELS; x++) {
      const i = (y * COVER_PIXELS + x) * 4;
      const offset = (BAYER[(y % 4) * 4 + (x % 4)] / 16 - 0.5) * DITHER_STRENGTH;
      const [r, g, b] = nearest(d[i] + offset, d[i + 1] + offset, d[i + 2] + offset);
      d[i] = r;
      d[i + 1] = g;
      d[i + 2] = b;
      d[i + 3] = 255;
    }
  }
  ctx.putImageData(data, 0, 0);
  return canvas;
}

/** Loads a cover image (Spotify's image CDN allows cross-origin reads) and pixelates it. */
export function loadPixelCover(url: string): Promise<HTMLCanvasElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        resolve(pixelateImage(img));
      } catch (e) {
        reject(e);
      }
    };
    img.onerror = () => reject(new Error('Could not load cover image'));
    img.src = url;
  });
}
