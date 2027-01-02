import { SCREEN_WIDTH } from '../engine/constants';
import type { GpuContext } from '../engine/pixiContext';
import type { OptionItem } from '../optionsScreen';
import type { GameState } from '../types';
import { type Rect, barButtons, drawMenuBar, drawMenuHeader } from './menuParts';
import { boxPoints, drawArrow, drawGlass } from './menuScene';
import { neonText } from './neonType';

/** What OPTIONS shows: every switch, and the one chosen */
export const optionsView = { items: [] as OptionItem[], index: 0 };

const LIST = { w: 680, top: 149, bottom: 490, pad: 8 };
const KEY_GAP = 5;

/** The choices a switch has, and which it's on */
export function optionChoices(item: OptionItem): { names: readonly string[]; on: number } {
  if (item.choices && item.getIndex) return { names: item.choices, on: item.getIndex() };
  return { names: [item.onLabel ?? 'ON', item.offLabel ?? 'OFF'], on: item.get() ? 0 : 1 };
}

/** Where everything you can press is, for the screen's width now */
export function optionsLayout(): { list: Rect; rows: Rect[]; keys: Rect[][]; go: Rect; back: Rect } {
  const { items } = optionsView;
  const x = (SCREEN_WIDTH - LIST.w) / 2;
  const pitch = Math.min(44, (LIST.bottom - LIST.top - LIST.pad * 2) / items.length);
  const h = pitch * items.length + LIST.pad * 2;
  const top = LIST.top + (LIST.bottom - LIST.top - h) / 2;
  const rows = items.map((_, i) => ({ x: x + LIST.pad, y: top + LIST.pad + i * pitch + 1, w: LIST.w - LIST.pad * 2, h: pitch - 2 }));
  const keys = items.map((item, i) => {
    const { names } = optionChoices(item);
    const w = names.length > 4 ? 46 : item.onLabel ? 96 : 62;
    const r = rows[i];
    const tall = Math.min(26, r.h - 7);
    const from = r.x + r.w - 14 - names.length * (w + KEY_GAP) + KEY_GAP;
    return names.map((_name, k) => ({ x: from + k * (w + KEY_GAP), y: r.y + (r.h - tall) / 2, w, h: tall }));
  });
  return { list: { x, y: top, w: LIST.w, h }, rows, keys, go: barButtons().go, back: barButtons().back };
}

/** OPTIONS: a switch to a row in neon-framed glass, with what the chosen one does under the title */
export function renderOptions(ctx: GpuContext, state: GameState): void {
  const t = state.time;
  const { items, index } = optionsView;
  const at = optionsLayout();
  ctx.fillStyle = 'rgba(18, 8, 48, 0.4)';
  ctx.fillRect(0, 0, SCREEN_WIDTH, 540);
  drawMenuHeader(ctx, t, 'OPTIONS', items[index]?.about ?? '', `${String(index + 1).padStart(2, '0')}/${String(items.length).padStart(2, '0')}`, 'SET UP', 560);

  const { list } = at;
  drawGlass(ctx, 'options', list.x, list.y, list.w, list.h, boxPoints(list.w, list.h), { line: ['#4fe3f2', '#ef5fe0'], fill: 'rgba(17, 12, 48, 0.86)', round: 9, inner: 'rgba(120, 200, 255, 0.3)' });
  items.forEach((item, i) => {
    const r = at.rows[i];
    const chosen = i === index;
    const off = item.disabled?.() ?? false;
    const middle = r.y + r.h / 2;
    if (chosen) {
      ctx.globalAlpha = 0.9 + 0.1 * Math.sin(t * 6);
      drawGlass(ctx, 'optionRow', r.x, r.y, r.w, r.h, boxPoints(r.w, r.h), { line: ['#ffe27a', '#ffb02e'], fill: 'rgba(168, 100, 22, 0.5)', round: 5, thick: 1.5, glow: 6 });
      ctx.globalAlpha = 1;
      drawArrow(ctx, r.x + 23 + Math.max(0, Math.sin(t * 6)) * 3, middle, 11, 1);
    } else if (i > 0 && i - 1 !== index) {
      ctx.fillStyle = 'rgba(120, 170, 255, 0.14)';
      ctx.fillRect(r.x + 12, r.y - 1.5, r.w - 24, 1);
    }
    ctx.globalAlpha = off ? 0.4 : 1;
    neonText(ctx, item.label, r.x + 36, middle - 7.5, 15, chosen ? 'gold' : 'ice', 'label');
    const { names, on } = optionChoices(item);
    names.forEach((name, k) => {
      const key = at.keys[i][k];
      const lit = k === on;
      const style = lit
        ? { line: ['#8ffbff', '#8ffbff'] as const, fill: 'rgba(22, 150, 190, 0.85)', glow: 6 }
        : { line: ['#5a5a98', '#5a5a98'] as const, fill: 'rgba(14, 12, 44, 0.8)', glow: 0 };
      drawGlass(ctx, `choice${lit}`, key.x, key.y, key.w, key.h, [5, 0, key.w, 0, key.w - 5, key.h, 0, key.h], { ...style, thick: 1.2, round: 2 });
      neonText(ctx, name, key.x + key.w / 2, key.y + key.h / 2 - 5, 10, lit ? 'white' : 'dim', 'plain', 'center');
    });
    ctx.globalAlpha = 1;
  });

  drawMenuBar(ctx, !!state.touchControls, { arrows: 'CHANGE', upDown: 'CHOOSE', tip: 'TAP TO CHANGE', go: 'DONE' });
}
