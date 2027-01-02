import { measureArcadeText } from './engine/arcadeHud';

/** Small things shared by the HUD and the menus' drawing */

/** The palette: a dusk sky and neon trim */
export const PAL = {
  ink: '#0b0418',
  night: '#140a2e',
  panel: '#1c0f3c',
  panelHi: '#2b1757',
  panelLo: '#120826',
  pink: '#ff2a85',
  pinkHi: '#ff7ab8',
  pinkLo: '#a3135a',
  cyan: '#2cf6ff',
  cyanHi: '#b8fdff',
  cyanLo: '#1477a8',
  gold: '#ffd23f',
  orange: '#ff7a3d',
  white: '#f3eaff',
  grey: '#8a83a8',
  greyLo: '#4a4466',
  green: '#3cff7a',
  red: '#ff3848',
} as const;

export function makeCanvas(w: number, h: number): HTMLCanvasElement {
  // (Workers have no document: the loading screen draws in one)
  const c =
    typeof document === 'undefined' ? (new OffscreenCanvas(1, 1) as unknown as HTMLCanvasElement) : document.createElement('canvas');
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return c;
}

/** Cuts text (with …) so it fits `maxW` screen units in the arcade font at `scale` */
export function fitArcadeText(text: string, maxW: number, scale = 1): string {
  const upper = text.toUpperCase();
  if (measureArcadeText(upper, scale) <= maxW) return upper;
  let t = upper;
  while (t.length > 1 && measureArcadeText(`${t}…`, scale) > maxW) t = t.slice(0, -1);
  return `${t.trimEnd()}…`;
}
