import type { ArcadeCourseId } from '../engine/arcadeCourses';

/**
 * Course select's cards: a small travel poster for each course. They're a set: the same low sun (or
 * moon) cut by bars, the same road running in from the bottom, and one big landmark each, kept in the
 * top of the picture, clear of the name.
 */

/** The size they're designed at; drawn at whatever size a card is */
const W = 160;
const H = 90;
/** Where the land starts, and where the road meets it */
const LAND = 60;
const VANISH = 80;

type G = CanvasRenderingContext2D;
type Points = ReadonlyArray<readonly [number, number]>;

const shape = (g: G, fill: string | CanvasGradient, points: Points): void => {
  g.fillStyle = fill;
  g.beginPath();
  for (const [x, y] of points) g.lineTo(x, y);
  g.closePath();
  g.fill();
};
const box = (g: G, fill: string | CanvasGradient, x: number, y: number, w: number, h: number): void => {
  g.fillStyle = fill;
  g.fillRect(x, y, w, h);
};
const line = (g: G, colour: string, width: number, points: Points): void => {
  g.strokeStyle = colour;
  g.lineWidth = width;
  g.beginPath();
  for (const [x, y] of points) g.lineTo(x, y);
  g.stroke();
};
const disc = (g: G, fill: string | CanvasGradient, x: number, y: number, rx: number, ry = rx): void => {
  g.fillStyle = fill;
  g.beginPath();
  g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  g.fill();
};
const down = (g: G, y0: number, y1: number, colours: readonly string[]): CanvasGradient => {
  const fade = g.createLinearGradient(0, y0, 0, y1);
  colours.forEach((c, i) => fade.addColorStop(i / (colours.length - 1), c));
  return fade;
};
const glowing = (g: G, colour: string, blur: number, draw: () => void): void => {
  g.shadowColor = colour;
  // (Shadows ignore the scale everything else is drawn at)
  g.shadowBlur = blur * g.getTransform().a;
  draw();
  g.shadowBlur = 0;
};

const sky = (g: G, colours: readonly string[]): void => box(g, down(g, 0, LAND + 2, colours), 0, 0, W, LAND + 2);

/** The sun all of them share, its lower half cut by bars of sky */
function sun(g: G, x: number, y: number, r: number, colours: readonly [string, string], glow: string): void {
  const halo = g.createRadialGradient(x, y, r * 0.6, x, y, r * 2.1);
  halo.addColorStop(0, glow);
  // (To clear in the same colour: through black, it'd leave a grey ring)
  halo.addColorStop(1, glow.replace(/[\d.]+\)$/, '0)'));
  box(g, halo, x - r * 2.1, y - r * 2.1, r * 4.2, r * 4.2);
  g.save();
  g.beginPath();
  g.rect(x - r, y - r, r * 2, r);
  for (let i = 0; i < 5; i++) g.rect(x - r, y + r * (i * 0.2 + 0.03 * (i + 1)), r * 2, r * (0.17 - i * 0.022));
  g.clip();
  disc(g, down(g, y - r, y + r, colours), x, y, r);
  g.restore();
}

const stars = (g: G, n: number): void => {
  for (let i = 0; i < n; i++) {
    g.globalAlpha = 0.45 + ((i * 7) % 5) * 0.12;
    box(g, '#ffffff', (i * 47.3) % W, ((i * 29.7) % 34) + 1, i % 4 ? 0.9 : 1.5, i % 4 ? 0.9 : 1.5);
  }
  g.globalAlpha = 1;
};

/** The ground and the road, lit at its edges in the course's colour */
function road(g: G, ground: readonly [string, string], edge: string, tarmac: readonly [string, string] = ['#3a2c5e', '#191233']): void {
  box(g, down(g, LAND, H, ground), 0, LAND, W, H - LAND);
  shape(g, down(g, LAND, H, tarmac), [[VANISH - 2, LAND], [VANISH + 2, LAND], [VANISH + 42, H], [VANISH - 42, H]]);
  glowing(g, edge, 2.5, () => {
    shape(g, edge, [[VANISH - 2.4, LAND], [VANISH - 1.8, LAND], [VANISH - 38.5, H], [VANISH - 43, H]]);
    shape(g, edge, [[VANISH + 2.4, LAND], [VANISH + 1.8, LAND], [VANISH + 38.5, H], [VANISH + 43, H]]);
  });
  for (const [y, h, w] of [[64, 2, 0.5], [69, 4, 1], [77, 7, 1.9]] as const) {
    shape(g, '#fff3d6', [[VANISH - w * 0.7, y], [VANISH + w * 0.7, y], [VANISH + w, y + h], [VANISH - w, y + h]]);
  }
}

/** Water from the horizon, catching the sun under `x` */
function sea(g: G, colours: readonly [string, string], x: number, light: string): void {
  box(g, down(g, LAND - 9, LAND + 1, colours), 0, LAND - 9, W, 10);
  g.fillStyle = light;
  for (let i = 0; i < 5; i++) g.fillRect(x - 13 + i * 2 + (i % 2) * 2, LAND - 8 + i * 1.8, 26 - i * 4, 0.8);
}

function palm(g: G, x: number, y: number, size: number, lean: number, leaf: string, rim: string): void {
  const tx = x + lean * size;
  const ty = y - size;
  g.lineCap = 'round';
  g.strokeStyle = leaf;
  g.lineWidth = size * 0.07;
  g.beginPath();
  g.moveTo(x, y);
  g.quadraticCurveTo(x + lean * size * 0.15, y - size * 0.55, tx, ty);
  g.stroke();
  for (const [dx, dy] of [[-0.62, 0.22], [-0.5, -0.12], [-0.2, -0.36], [0.2, -0.36], [0.5, -0.12], [0.62, 0.22], [-0.34, 0.42], [0.34, 0.42]]) {
    const ex = tx + dx * size * 0.78;
    const ey = ty + dy * size * 0.78;
    const mx = tx + dx * size * 0.36;
    const my = ty + (dy - 0.34) * size * 0.5;
    g.fillStyle = leaf;
    g.beginPath();
    g.moveTo(tx, ty - size * 0.03);
    g.quadraticCurveTo(mx, my - size * 0.06, ex, ey);
    g.quadraticCurveTo(mx, my + size * 0.17, tx, ty + size * 0.05);
    g.fill();
    g.strokeStyle = rim;
    g.lineWidth = size * 0.022;
    g.beginPath();
    g.moveTo(tx, ty - size * 0.03);
    g.quadraticCurveTo(mx, my - size * 0.06, ex, ey);
    g.stroke();
  }
  g.lineCap = 'butt';
}

const pine = (g: G, x: number, y: number, h: number, dark: string, lit: string): void => {
  for (let i = 0; i < 3; i++) {
    const top = y - h + i * h * 0.24;
    const wide = h * (0.17 + i * 0.07);
    const base = top + h * 0.44;
    shape(g, dark, [[x, top], [x + wide, base], [x - wide, base]]);
    shape(g, lit, [[x, top], [x - wide, base], [x - wide * 0.35, base - h * 0.04]]);
  }
};

/** A mountain with its left side in the light, and snow (or anything else) down to `cap` of its height */
function peak(g: G, x: number, y: number, w: number, h: number, lit: string, shade: string, cap = 0, snow = '#ffffff', snowShade = '#b9cdf2'): void {
  const top = y - h;
  const ridge: Points = [[x, top], [x + w * 0.05, top + h * 0.3], [x - w * 0.04, top + h * 0.55], [x + w * 0.1, y]];
  shape(g, lit, [[x - w, y], [x - w * 0.55, top + h * 0.5], [x - w * 0.4, top + h * 0.44], ...ridge]);
  shape(g, shade, [[x + w, y], [x + w * 0.5, top + h * 0.47], [x + w * 0.38, top + h * 0.42], ...ridge]);
  if (!cap) return;
  const at = (k: number): number => top + h * cap * k;
  shape(g, snow, [[x, top], [x - w * 0.9 * cap, at(0.9)], [x - w * 0.55 * cap, at(0.78)], [x - w * 0.36 * cap, at(1.08)], [x - w * 0.1 * cap, at(0.8)], [x + w * 0.05, at(1)]]);
  shape(g, snowShade, [[x, top], [x + w * 0.85 * cap, at(0.9)], [x + w * 0.5 * cap, at(0.76)], [x + w * 0.3 * cap, at(1.05)], [x + w * 0.05, at(0.85)]]);
}

const THUMBS: Record<ArcadeCourseId, (g: G) => void> = {
  // An art deco hotel, neon on, as the sun comes up over the sea
  miamiSunrise: (g) => {
    sky(g, ['#2f7fd0', '#7cc4e8', '#ffc9b0', '#ff9a8b']);
    sun(g, 92, 43, 19, ['#fff6b8', '#ff8f6b'], 'rgba(255, 240, 190, 0.75)');
    sea(g, ['#39c6d6', '#1a8fb8'], 92, 'rgba(255, 245, 205, 0.85)');
    road(g, ['#f6cf9a', '#c98a72'], '#2cf6ff');
    box(g, '#ff8fb4', 6, 25, 50, 40);
    box(g, '#ffc2d2', 6, 25, 25, 40);
    box(g, '#fff0e2', 24, 9, 15, 56);
    box(g, '#f3c9cf', 33, 9, 6, 56);
    box(g, '#fff0e2', 27.5, 4, 8, 6);
    for (let i = 0; i < 4; i++) {
      box(g, '#23577f', 8.5, 30 + i * 8.5, 13, 4);
      box(g, '#23577f', 41.5, 30 + i * 8.5, 12.5, 4);
      box(g, '#fff0e2', 6, 35.4 + i * 8.5, 17.5, 1.2);
      box(g, '#fff0e2', 39.5, 35.4 + i * 8.5, 16.5, 1.2);
    }
    glowing(g, '#ff2a9a', 4, () => {
      box(g, '#ff4fb0', 30.4, 12, 2.2, 46);
      box(g, '#ff4fb0', 6, 24, 17, 1.4);
      box(g, '#ff4fb0', 40, 24, 16, 1.4);
    });
    palm(g, 143, 72, 50, -0.16, '#155a52', '#5fe3a8');
    palm(g, 122, 64, 27, 0.14, '#1d6f63', '#5fe3a8');
  },
  // A volcano on the boil behind a breaking wave
  pacificSwell: (g) => {
    sky(g, ['#4a2a86', '#c8447c', '#ff8a4a', '#ffd27a']);
    sun(g, 48, 41, 17, ['#fff3a8', '#ff7a4a'], 'rgba(255, 220, 140, 0.7)');
    for (const [x, y, r] of [[118, 9, 8], [127, 5, 9], [137, 8, 7], [113, 14, 5]]) disc(g, 'rgba(84, 42, 98, 0.85)', x, y, r, r * 0.7);
    shape(g, '#5a2b63', [[70, 53], [104, 19], [109, 17], [120, 18], [122, 53]]);
    shape(g, '#341a4c', [[118, 53], [116, 30], [120, 17], [126, 20], [160, 50], [160, 54], [118, 54]]);
    glowing(g, '#ff5a1e', 5, () => {
      shape(g, '#ffb13d', [[106, 18.5], [123, 18.5], [119, 21.5], [110, 21.5]]);
      line(g, '#ff6a2a', 2, [[113, 20], [111, 29], [114, 37], [109, 50]]);
      line(g, '#ff8a3a', 1.3, [[118, 20], [121, 30], [126, 38]]);
    });
    sea(g, ['#2f8fb0', '#155f8c'], 48, 'rgba(255, 225, 160, 0.85)');
    road(g, ['#e9a86a', '#8f4f52'], '#ff9a3a');
    g.fillStyle = down(g, 26, 78, ['#7fe9e6', '#1f9fbd', '#0e5a8a']);
    g.beginPath();
    g.moveTo(0, 30);
    g.bezierCurveTo(14, 20, 38, 24, 43, 43);
    g.bezierCurveTo(36, 36, 27, 38, 26, 48);
    g.bezierCurveTo(25, 60, 40, 68, 54, 71);
    g.quadraticCurveTo(30, 80, 0, 78);
    g.fill();
    g.lineCap = 'round';
    for (const [y, a] of [[40, 0.5], [49, 0.4], [58, 0.3]]) {
      g.strokeStyle = `rgba(215, 255, 250, ${a})`;
      g.lineWidth = 1.2;
      g.beginPath();
      g.moveTo(0, y);
      g.quadraticCurveTo(14, y - 7, 23, y + 2);
      g.stroke();
    }
    for (const [x, y, r] of [[4, 28, 3.4], [11, 24.5, 3.6], [19, 22.5, 3.8], [27, 24, 3.8], [34, 28, 3.6], [39, 33, 3.4], [43, 39, 3], [44, 45, 2.2], [53, 71, 2], [48, 72.5, 2.6], [42, 74, 3], [35, 75.5, 3.2], [27, 76.8, 3.3], [19, 77.6, 3.2], [11, 78, 3.3], [3, 78, 3.4]]) disc(g, '#f4ffff', x, y, r);
    g.lineCap = 'butt';
  },
  // A town piled up its cliff over the bay
  amalfiGrand: (g) => {
    sky(g, ['#2c62c4', '#6fb0ea', '#ffe3b0', '#ffc27a']);
    sun(g, 52, 42, 17, ['#fffbd0', '#ffab5a'], 'rgba(255, 245, 200, 0.75)');
    shape(g, '#7f8fc9', [[0, 52], [0, 41], [14, 36], [27, 43], [40, 52]]);
    sea(g, ['#2f9fdc', '#1566b0'], 52, 'rgba(255, 245, 205, 0.9)');
    road(g, ['#c6b98a', '#7f7a56'], '#c9ff8a');
    shape(g, '#a7896a', [[92, 64], [98, 46], [108, 38], [114, 24], [128, 14], [160, 6], [160, 72], [110, 72]]);
    shape(g, '#7d6255', [[92, 64], [98, 46], [104, 52], [110, 72], [100, 70]]);
    const houses: ReadonlyArray<readonly [number, number, number, number, string]> = [
      [131, 13, 13, 12, '#ffd9a0'], [146, 9, 14, 15, '#ff9f80'], [118, 24, 13, 13, '#fff1d6'], [133, 25, 12, 13, '#ff8f7a'], [147, 25, 13, 13, '#ffe08a'],
      [110, 37, 12, 13, '#ffb08a'], [124, 37, 13, 14, '#ffe6b8'], [139, 39, 12, 14, '#fff1d6'], [152, 39, 8, 14, '#ff9f80'],
      [103, 50, 12, 13, '#fff1d6'], [117, 51, 13, 14, '#ffd07a'], [132, 53, 13, 14, '#ff8f7a'], [147, 54, 13, 14, '#ffd9a0'],
    ];
    for (const [x, y, w, h, wall] of houses) {
      box(g, wall, x, y, w, h);
      box(g, 'rgba(90, 40, 80, 0.28)', x + w * 0.68, y, w * 0.32, h);
      box(g, '#c4553c', x - 0.7, y - 1.6, w + 1.4, 2);
      for (let i = 0; i < 2; i++) box(g, '#3b5a86', x + 2 + i * (w * 0.45), y + 4, 2.2, 4);
    }
    disc(g, '#3fae9a', 124.5, 23, 6, 7);
    box(g, '#fff1d6', 117.5, 23, 14, 3);
    box(g, '#ffd14a', 124, 12.5, 1, 4);
    for (const [x, y, h] of [[13, 76, 46], [25, 72, 34]]) {
      shape(g, '#1e4a3c', [[x, y - h], [x + h * 0.11, y - h * 0.45], [x + h * 0.08, y], [x - h * 0.08, y], [x - h * 0.11, y - h * 0.45]]);
      shape(g, '#4f8f55', [[x, y - h], [x - h * 0.02, y], [x - h * 0.08, y], [x - h * 0.11, y - h * 0.45]]);
    }
  },
  // Maples on fire with colour, and their leaves coming down
  goldenAutumn: (g) => {
    sky(g, ['#7a3a86', '#e0637a', '#ffae5a', '#ffe59a']);
    sun(g, 80, 40, 19, ['#fffbc4', '#ff9a4a'], 'rgba(255, 240, 170, 0.8)');
    shape(g, '#b0587a', [[0, 62], [0, 46], [22, 40], [50, 48], [78, 43], [110, 49], [136, 41], [160, 47], [160, 62]]);
    shape(g, '#8a3a5c', [[0, 62], [0, 54], [40, 51], [72, 56], [100, 52], [140, 55], [160, 51], [160, 62]]);
    road(g, ['#d9853a', '#8a3b2c'], '#ffd24a');
    const tree = (x: number, y: number, s: number, [dark, mid, light]: readonly [string, string, string]): void => {
      shape(g, '#4a2238', [[x - s * 0.06, y], [x - s * 0.035, y - s * 0.6], [x + s * 0.035, y - s * 0.6], [x + s * 0.07, y]]);
      line(g, '#4a2238', s * 0.04, [[x, y - s * 0.35], [x + s * 0.2, y - s * 0.62]]);
      const clumps = [[-0.3, -0.58, 0.22], [0.3, -0.58, 0.22], [0, -0.55, 0.24], [-0.2, -0.82, 0.24], [0.2, -0.82, 0.23], [0, -1, 0.2]];
      for (const [dx, dy, r] of clumps) disc(g, dark, x + dx * s, y + dy * s + s * 0.04, r * s);
      for (const [dx, dy, r] of clumps) disc(g, mid, x + dx * s - s * 0.03, y + dy * s, r * s * 0.86);
      // Lit from the top left, in tufts
      for (const [dx, dy, r] of [[-0.06, -1.08, 0.12], [-0.3, -0.88, 0.13], [-0.02, -0.84, 0.1], [0.16, -0.92, 0.09], [-0.4, -0.64, 0.1], [0.2, -0.64, 0.09]]) {
        disc(g, light, x + dx * s, y + dy * s, r * s, r * s * 0.62);
        disc(g, light, x + (dx + 0.09) * s, y + (dy + 0.035) * s, r * s * 0.7, r * s * 0.45);
      }
    };
    tree(52, 64, 24, ['#a83a2c', '#e0662e', '#ffae4a']);
    tree(112, 64, 25, ['#b8621e', '#f0962e', '#ffd766']);
    tree(20, 76, 58, ['#a02c2c', '#e04a2a', '#ff8f3d']);
    tree(140, 76, 60, ['#b8561a', '#f08a26', '#ffcf52']);
    for (const [x, y, c] of [[47, 24, 0], [60, 34, 1], [68, 15, 0], [98, 20, 1], [104, 36, 0], [90, 50, 0], [56, 54, 1], [44, 70, 1], [121, 72, 0], [84, 8, 1]]) {
      shape(g, c ? '#ffd24a' : '#ff5a36', [[x - 1.9, y], [x, y - 1.3], [x + 1.9, y + 0.5], [x, y + 1.5]]);
    }
  },
  // The pyramids at sundown, and an obelisk
  pharaohsRun: (g) => {
    sky(g, ['#5b2a7a', '#d2506a', '#ff9a4a', '#ffdc86']);
    sun(g, 42, 40, 18, ['#fff8b4', '#ff8a3c'], 'rgba(255, 235, 150, 0.8)');
    shape(g, '#c98a5a', [[0, 62], [0, 55], [30, 51], [64, 56], [160, 50], [160, 62]]);
    const pyramid = (x: number, y: number, w: number, h: number): void => {
      const top = y - h;
      shape(g, '#ffcf7a', [[x, top], [x + w * 0.22, y], [x - w, y]]);
      shape(g, '#8a4a5a', [[x, top], [x + w * 0.9, y], [x + w * 0.22, y]]);
      for (let i = 1; i < 8; i++) {
        const k = i / 8;
        line(g, 'rgba(150, 80, 50, 0.45)', 0.6, [[x - w * k, top + h * k], [x + w * 0.22 * k, top + h * k]]);
        line(g, 'rgba(50, 20, 60, 0.35)', 0.6, [[x + w * 0.22 * k, top + h * k], [x + w * 0.9 * k, top + h * k]]);
      }
      shape(g, '#fff6cf', [[x, top], [x + w * 0.22 * 0.13, top + h * 0.13], [x - w * 0.13, top + h * 0.13]]);
    };
    pyramid(78, 60, 22, 23);
    pyramid(116, 63, 42, 55);
    road(g, ['#eab067', '#a8623e'], '#ffe27a');
    shape(g, '#eab067', [[84, 60], [160, 60], [160, 66], [100, 66]]);
    shape(g, '#ffd992', [[13, 74], [15, 22], [18, 17], [18.5, 74]]);
    shape(g, '#7c3f58', [[18, 17], [21, 22], [23.5, 74], [18.5, 74]]);
    for (let i = 0; i < 5; i++) box(g, 'rgba(140, 70, 50, 0.7)', 15.6, 28 + i * 7, 1.8, 3.2);
    box(g, '#c98a5a', 10, 72, 17, 4);
    box(g, '#8a4a5a', 19, 72, 8, 4);
  },
  // The snow pass, pines all the way up to it
  alpineSummit: (g) => {
    sky(g, ['#2a4fa8', '#6a9fe4', '#c9def6', '#ffe0cf']);
    sun(g, 128, 27, 13, ['#fffef0', '#ffd29a'], 'rgba(255, 250, 225, 0.8)');
    peak(g, 22, 62, 46, 38, '#8fa6da', '#5a6fb0', 0.5);
    peak(g, 140, 62, 42, 33, '#8fa6da', '#5a6fb0', 0.45);
    peak(g, 76, 63, 54, 58, '#7d90cc', '#3f4f94', 0.58);
    shape(g, '#dfeaff', [[0, 64], [0, 55], [26, 52], [54, 59], [80, 58], [108, 59], [134, 53], [160, 56], [160, 64]]);
    road(g, ['#eef5ff', '#a9c2ea'], '#6fe3ff', ['#4a5a8c', '#232c56']);
    for (const [x, y, h] of [[34, 63, 15], [44, 62, 11], [118, 62, 12], [128, 64, 16], [25, 69, 24], [138, 69, 25], [10, 80, 40], [152, 81, 42]]) {
      pine(g, x, y, h, '#173f52', '#dff2ff');
    }
  },
  // Red rock one side of the desert, neon the other
  mojaveNeon: (g) => {
    sky(g, ['#1d1350', '#6a2a8c', '#e0508c', '#ffa066']);
    stars(g, 16);
    sun(g, 74, 45, 17, ['#ffe07a', '#ff4f8a'], 'rgba(255, 150, 130, 0.65)');
    const butte = (x: number, y: number, w: number, h: number): void => {
      shape(g, '#d2553f', [[x - w, y], [x - w * 0.62, y - h * 0.36], [x - w * 0.5, y - h * 0.4], [x - w * 0.44, y - h], [x + w * 0.16, y - h], [x + w * 0.2, y]]);
      shape(g, '#6e2452', [[x + w * 0.16, y - h], [x + w * 0.4, y - h * 0.95], [x + w * 0.48, y - h * 0.4], [x + w * 0.62, y - h * 0.35], [x + w, y], [x + w * 0.2, y]]);
      box(g, '#ff8f5a', x - w * 0.44, y - h, w * 0.6, 1.4);
      for (let i = 0; i < 3; i++) box(g, 'rgba(90, 25, 60, 0.45)', x - w * (0.34 - i * 0.16), y - h * 0.9, 1, h * 0.48);
    };
    butte(61, 61, 16, 15);
    butte(27, 64, 30, 42);
    road(g, ['#a8405a', '#3e1a4e'], '#ff5fb0');
    // The sign
    box(g, '#2a1748', 117, 30, 2.6, 46);
    box(g, '#2a1748', 137, 30, 2.6, 46);
    glowing(g, '#ff2a9a', 5, () => shape(g, '#ff3fa6', [[104, 24], [128, 13], [152, 24], [152, 36], [128, 47], [104, 36]]));
    shape(g, '#fff2dc', [[107, 25.4], [128, 16], [149, 25.4], [149, 34.8], [128, 44], [107, 34.8]]);
    shape(g, '#2b1a66', [[110, 27], [146, 27], [146, 33.4], [110, 33.4]]);
    glowing(g, '#2cf6ff', 3, () => {
      for (let i = 0; i < 5; i++) box(g, '#7ffbff', 112.5 + i * 6.6, 28.8, 4.4, 2.8);
    });
    for (let i = 0; i < 9; i++) disc(g, i % 2 ? '#ffd14a' : '#ff8f3d', 110 + i * 4.5, i < 5 ? 22.6 - i * 2 : 14.6 + (i - 4) * 2, 1);
    glowing(g, '#ffd14a', 5, () => {
      const points: Array<[number, number]> = [];
      for (let i = 0; i < 16; i++) {
        const r = i % 2 ? 2.4 : 7.5;
        points.push([128 + Math.sin((i * Math.PI) / 8) * r, 8 - Math.cos((i * Math.PI) / 8) * r]);
      }
      shape(g, '#ffe27a', points);
    });
    g.lineCap = 'round';
    line(g, '#1f5a4e', 4, [[9, 82], [9, 57]]);
    line(g, '#1f5a4e', 3, [[9, 72], [15.5, 72], [15.5, 64]]);
    line(g, '#1f5a4e', 3, [[9, 68], [3, 68], [3, 61]]);
    g.lineCap = 'butt';
  },
  // The city at midnight, and the bridge out of it
  midnightExpress: (g) => {
    sky(g, ['#070620', '#1a1050', '#4a1a7a', '#c02a8a']);
    stars(g, 30);
    sun(g, 82, 27, 16, ['#f4fbff', '#8fd0ff'], 'rgba(150, 200, 255, 0.5)');
    for (const [x, w, h] of [[56, 9, 15], [66, 7, 22], [74, 8, 13], [83, 7, 19], [91, 9, 14], [100, 7, 24]]) box(g, '#3a1a72', x, LAND - h, w, h + 1);
    road(g, ['#2a1060', '#0c0626'], '#ff2a85', ['#2c1c5c', '#0d0826']);
    const tower = (x: number, y: number, w: number, top: number, neon: string, seed: number): void => {
      box(g, '#170d3c', x, top, w, y - top);
      box(g, '#0c0728', x + w * 0.7, top, w * 0.3, y - top);
      for (let r = 0; top + 5 + r * 4.4 < y - 3; r++) {
        for (let c = 0; c < Math.floor((w - 2) / 3.6); c++) {
          if ((r * 5 + c * 3 + seed) % 4 === 0) continue;
          box(g, (r + c + seed) % 5 === 0 ? '#7ffbff' : '#ffd98a', x + 2 + c * 3.6, top + 4 + r * 4.4, 1.9, 2.4);
        }
      }
      glowing(g, neon, 4, () => {
        box(g, neon, x, top, w, 1.4);
        box(g, neon, x, top, 1.2, y - top);
      });
    };
    tower(42, 66, 14, 29, '#9a5cff', 1);
    tower(108, 66, 14, 24, '#2cf6ff', 2);
    tower(22, 72, 19, 9, '#ff2a85', 3);
    tower(122, 72, 18, 14, '#ff8f3d', 0);
    tower(-2, 80, 22, 21, '#2cf6ff', 2);
    tower(142, 80, 22, 5, '#ff2a85', 1);
    line(g, '#ff2a85', 1, [[31, 9], [31, 1]]);
    line(g, '#2cf6ff', 1, [[115, 24], [115, 16]]);
  },
  // A road cut into a rock wall, and a long way down
  alpineCliffs: (g) => {
    sky(g, ['#3a6fc4', '#8fbdea', '#ffe6c0', '#ffc890']);
    sun(g, 118, 30, 15, ['#fffde0', '#ffb469'], 'rgba(255, 245, 205, 0.8)');
    peak(g, 148, 72, 40, 44, '#9aa6d2', '#6b74ae', 0.38);
    peak(g, 104, 74, 32, 30, '#b6bfe0', '#8a93c4', 0.3);
    box(g, down(g, 52, H, ['rgba(255, 240, 220, 0)', '#f6ecf0', '#c9d3f0']), 70, 50, 90, 40);
    // The wall, in the light where it turns to the sun
    shape(g, '#8a5d58', [[0, 0], [72, 0], [66, 11], [71, 22], [62, 33], [66, 42], [58, 52], [60, 90], [0, 90]]);
    shape(g, '#c98c68', [[72, 0], [66, 11], [71, 22], [62, 33], [66, 42], [58, 52], [48, 50], [54, 36], [49, 26], [56, 12], [52, 0]]);
    shape(g, '#efb985', [[72, 0], [66, 11], [71, 22], [62, 33], [63, 22], [60, 11], [64, 0]]);
    for (const p of [[[8, 0], [14, 20], [6, 40]], [[28, 0], [24, 16], [34, 34]], [[44, 4], [40, 20], [46, 34]], [[20, 26], [28, 42]]] as Points[]) line(g, 'rgba(70, 35, 60, 0.45)', 1.2, p);
    // The waterfall
    const fall = g.createLinearGradient(29, 0, 39, 0);
    fall.addColorStop(0, '#bfeaff');
    fall.addColorStop(0.5, '#ffffff');
    fall.addColorStop(1, '#9fd6f7');
    shape(g, fall, [[30, 0], [37, 0], [39, 62], [28, 62]]);
    for (const [x, y, r] of [[26, 62, 4], [33, 60, 5], [40, 62, 4], [30, 65, 5], [37, 65, 4.5]]) disc(g, 'rgba(235, 248, 255, 0.72)', x, y, r, r * 0.6);
    // The road, swinging round the wall on its ledge, and the tunnel it comes from
    shape(g, '#5f3d4c', [[30, 90], [64, 58], [92, 56], [100, 60], [128, 90]]);
    shape(g, '#2a1a3c', [[49, 62], [49, 50], [52, 44], [59, 42], [66, 45], [69, 51], [69, 62]]);
    shape(g, down(g, 56, H, ['#4a3a66', '#1b1436']), [[52, 62], [68, 60], [88, 64], [116, 90], [22, 90], [40, 74]]);
    shape(g, '#fff3d6', [[62, 65], [64, 65], [66, 71], [63, 71]]);
    shape(g, '#fff3d6', [[64, 75], [68, 75], [71, 85], [66, 85]]);
    glowing(g, '#ffd27a', 3, () => {
      line(g, '#ffe3a0', 1.7, [[68, 55], [88, 58.5], [121, 86]]);
      shape(g, '#ffd27a', [[52, 62], [51, 62], [19, 90], [24, 90]]);
    });
    for (const [x, y, h] of [[76, 57, 5], [87, 59, 6], [97, 66, 7.5], [108, 75, 9]]) box(g, '#e9e4f4', x, y - 1, 1.3, h);
    pine(g, 9, 88, 30, '#1d4a48', '#6fae84');
  },
};

/** Draws a course's poster `w` x `h`, at the top left */
export function drawCourseThumb(g: CanvasRenderingContext2D, id: ArcadeCourseId, w: number, h: number): void {
  g.save();
  // (Wide enough to fill it whatever its shape)
  const k = Math.max(w / W, h / H);
  g.translate((w - W * k) / 2, (h - H * k) / 2);
  g.scale(k, k);
  THUMBS[id](g);
  g.restore();
}
