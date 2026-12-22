import { createCanvas, pixelLine } from '../spriteKit';

const ink = '#201633';
const iron = '#ab3840';
const vermilion = '#ed6243';
const peach = '#ffb575';
const brass = '#f4bd67';
const cream = '#fff1c1';
const aqua = '#66eddf';
type Point = [number, number];

// Work on a two-pixel grid. Scan-convert the facets to keep diagonals as crisp as the lines.
function panel(width = 220, height = 280) {
  const [canvas, ctx] = createCanvas(width, height);
  ctx.scale(2, 2);
  function rect(x: number, y: number, w: number, h: number, c: string) {
    ctx.fillStyle = c;
    ctx.fillRect(x, y, w, h);
  }
  function line(x: number, y: number, u: number, v: number, c: string, size = 1) {
    pixelLine(ctx, x, y, u, v, c, size);
  }
  function facet(c: string, ...points: Point[]) {
    const ys = points.map(p => p[1]);
    for (let y = Math.min(...ys); y < Math.max(...ys); y++) {
      const cuts: number[] = [];
      for (let i = 0; i < points.length; i++) {
        const [x0, y0] = points[i];
        const [x1, y1] = points[(i + 1) % points.length];
        if ((y0 > y) === (y1 > y)) continue;
        cuts.push(Math.ceil(x0 + (y + 0.5 - y0) * (x1 - x0) / (y1 - y0) - 0.5));
      }
      cuts.sort((a, b) => a - b);
      for (let i = 0; i < cuts.length; i += 2) rect(cuts[i], y, cuts[i + 1] - cuts[i], 1, c);
    }
  }
  function disc(x: number, y: number, r: number, c: string) {
    for (let dy = -r; dy <= r; dy++) {
      const n = Math.floor(Math.sqrt(r * r - dy * dy));
      rect(x - n, y + dy, 2 * n + 1, 1, c);
    }
  }
  return { canvas, rect, line, facet, disc };
}

function bridgeTower() {
  const { canvas, rect, line, facet } = panel(520, 424);
  // Open-web upper truss above the solid portal girder; no deck stripe across the road.
  for (let x = 18; x < 242; x += 28) {
    line(x, 21, x + 14, 46, iron, 4);
    line(x + 14, 46, x + 28, 21, vermilion, 4);
    line(x + 14, 46, x + 28, 21, peach);
  }
  for (const [y, h] of [[17, 7], [45, 13]]) {
    rect(18, y, 225, h, ink);
    rect(18, y + 1, 225, h - 3, iron);
    rect(18, y + 1, 225, 2, peach);
    for (let x = 24; x < 238; x += 14) rect(x, y + h - 4, 2, 1, brass);
  }
  for (const x of [16, 244]) {
    const sign = x < 130 ? 1 : -1;
    facet(iron, [x, 55], [x + sign * 40, 55], [x, 82]);
    line(x, 80, x + sign * 38, 56, vermilion, 2);
    rect(x - 12, 9, 24, 194, ink);
    rect(x - 11, 10, 21, 192, iron);
    rect(x - 10, 10, 12, 192, vermilion);
    rect(x - 10, 10, 2, 191, peach);
    rect(x - 4, 15, 3, 184, iron);
    for (let y = 28; y < 202; y += 25) {
      rect(x - 12, y, 24, 3, iron);
      rect(x - 11, y, 21, 1, peach);
      rect(x + 7, y + 1, 2, 1, brass);
    }
    rect(x - 13, 7, 26, 6, vermilion);
    rect(x - 9, 4, 18, 4, iron);
    rect(x - 3, 1, 5, 3, peach);
    rect(x - 15, 201, 30, 11, '#55465b');
    rect(x - 15, 201, 30, 3, '#cfaaa0');
  }
  return canvas;
}

function bridgeHanger() {
  const { canvas, rect, line } = panel(520, 240);
  // Short foreshortened cable saddles point into depth. Never connect them across traffic.
  for (const [x, inward] of [[16, 1], [244, -1]]) {
    for (const dx of [-4, 3]) {
      rect(x + dx, 9, 3, 105, ink);
      rect(x + dx, 9, 2, 105, vermilion);
    }
    line(x - 9 * inward, 1, x + 10 * inward, 14, iron, 5);
    line(x - 9 * inward, 1, x + 10 * inward, 14, peach, 2);
    rect(x - 6, 6, 13, 6, iron);
    rect(x - 6, 6, 13, 2, brass);
    rect(x - 7, 111, 15, 5, iron);
    rect(x - 10, 116, 21, 4, '#685567');
  }
  return canvas;
}

function boardwalkWheel() {
  const { canvas, rect, line, disc, facet } = panel();
  function rim(i: number, r: number): Point {
    const a = i * Math.PI / 8;
    return [55 + Math.round(r * Math.sin(a)), 50 - Math.round(r * Math.cos(a))];
  }
  for (let i = 0; i < 16; i++) {
    const [x, y] = rim(i, 44);
    line(55, 50, x, y, '#997598');
    line(x, y, ...rim(i + 1, 44), iron, 3);
    line(x, y, ...rim(i + 1, 44), peach);
    line(...rim(i, 37), ...rim(i + 1, 37), '#51b7ba');
    line(x, y, ...rim(i + 1, 37), brass);
  }
  for (const x of [24, 82]) {
    line(x, 130, 54, 50, ink, 4);
    line(x, 130, 54, 50, '#36afaf', 2);
  }
  for (let i = 0; i < 16; i++) {
    const [x, y] = rim(i, 44);
    rect(x - 1, y, 2, 4, ink);
    rect(x - 4, y + 3, 9, 2, brass);
    rect(x - 3, y + 5, 7, 3, '#402942');
    rect(x - 2, y + 5, 2, 2, cream);
    facet(i % 2 ? vermilion : '#279fa7', [x-5,y+8],[x+5,y+8],[x+3,y+12],[x-3,y+12]);
  }
  disc(55, 50, 6, ink); disc(55, 50, 4, brass); disc(55, 50, 2, cream);
  rect(11, 129, 88, 4, '#df9072');
  rect(13, 133, 84, 7, '#684252');
  for (let x = 15; x < 96; x += 7) rect(x, 134, 2, 3, brass);
  return canvas;
}

function neonJukebox() {
  const { canvas, rect, disc, line } = panel();
  // Nested horseshoe tubes wrap the record window and continue down the cabinet.
  for (const [r, c] of [[44, ink], [41, '#893958'], [39, '#fd539b'], [37, '#ffbfd2'],
    [35, '#533955'], [32, aqua], [30, '#287681'], [27, brass], [25, ink]] as const) {
    disc(55, 49, r, c);
    rect(55 - r, 49, 2 * r + 1, 84, c);
  }
  disc(55, 48, 20, '#393049'); disc(55, 48, 16, '#66566e');
  disc(55, 48, 14, ink); disc(55, 48, 7, '#ec527c'); disc(55, 48, 2, cream);
  line(72, 40, 69, 51, brass, 2); line(69, 51, 62, 54, cream, 2);
  rect(21, 65, 69, 13, '#67485c'); rect(21, 65, 69, 2, cream);
  for (let x = 26; x < 87; x += 7) rect(x, 70, 5, 4, x % 2 ? aqua : cream);
  rect(34, 81, 43, 46, '#60304d');
  for (let y = 84; y < 125; y += 4) rect(36, y, 39, 2, ink);
  for (const x of [36, 44, 66, 74]) line(x, 82, 55, 119, brass, 2);
  disc(55, 103, 6, '#bb5271'); disc(55, 103, 3, cream);
  for (const x of [11, 83]) for (const y of [77, 80, 113, 116]) rect(x, y, 17, 2, brass);
  rect(10, 131, 91, 9, ink); rect(12, 132, 87, 3, '#c48e92');
  return canvas;
}

function decoCrown() {
  const { canvas, rect, facet, line } = panel();
  rect(54, 1, 3, 41, brass); rect(54, 1, 1, 20, cream);
  // Patinated copper setbacks, with a gilt chevron on each tier.
  for (const [half, peak, eave] of [[12, 18, 40], [21, 38, 55], [32, 57, 73], [43, 79, 92]]) {
    facet('#33777a', [55, peak], [55+half,eave], [55+half,137], [55-half,137], [55-half,eave]);
    facet('#284355', [55,peak+2],[55+half,eave],[55+half,137],[55,137]);
    line(55-half,eave,55,peak,cream,2); line(55,peak,55+half,eave,brass,2);
    for (let dx = -half + 4; dx < half; dx += 5) {
      const y = peak + 6 + Math.round(Math.abs(dx) / half * (eave-peak));
      rect(55+dx,y,2,Math.min(17,136-y),dx < 0 ? aqua : '#569495');
    }
  }
  for (const x of [19, 29, 74, 84]) rect(x, 107, 4, 24, brass);
  facet(brass,[42,133],[42,118],[55,102],[68,118],[68,133]);
  facet(ink,[46,133],[46,119],[55,108],[64,119],[64,133]);
  rect(8,132,94,8,ink); rect(8,132,94,2,brass);
  return canvas;
}

function marinaSails() {
  const { canvas, line, facet, rect } = panel();
  line(51, 123, 52, 7, ink, 3); line(51, 123, 52, 7, brass);
  facet(vermilion,[55,7],[70,11],[55,14]);
  // Three folded metal sheets: warm spinnaker, white mainsail and a smaller teal jib.
  facet('#ea7457',[47,23],[41,56],[32,82],[13,104],[4,109],[46,101]);
  facet(peach,[47,23],[37,78],[23,96],[4,109],[32,82],[41,56]);
  facet(cream,[56,17],[71,38],[82,61],[85,83],[83,96],[56,110]);
  facet('#99d2ca',[56,17],[68,50],[72,77],[70,94],[56,110]);
  line(59,87,82,76,'#6eadae'); line(66,62,78,57,'#b4dacf');
  facet('#259ca3',[87,64],[101,98],[105,110],[70,115],[84,96]);
  facet(aqua,[87,64],[94,91],[94,103],[70,115],[84,96]);
  facet('#305362',[6,113],[49,118],[102,113],[88,123],[52,129],[24,124]);
  line(8,114,50,120,brass,2); line(50,120,99,114,brass,2);
  rect(44,127,21,7,ink); rect(26,134,59,6,'#566574'); rect(26,134,59,2,'#c8c6ab');
  return canvas;
}

function surfWave() {
  const { canvas, facet, rect, disc } = panel();
  // The crest doubles back around an empty barrel. Keep the sky visible through its mouth.
  facet('#185477',[4,116],[17,99],[25,69],[36,42],[49,27],[64,19],[78,19],[90,26],
    [96,37],[97,49],[91,59],[79,61],[85,54],[84,47],[78,42],[68,43],[59,52],
    [55,65],[57,81],[66,96],[79,105],[101,114],[106,123],[88,129],[17,129]);
  facet('#1cb5b4',[5,116],[20,93],[30,61],[44,37],[62,23],[77,22],[89,28],[95,40],
    [84,34],[73,32],[60,36],[46,50],[36,73],[30,94],[18,109]);
  facet('#3395ad',[32,119],[41,100],[46,81],[49,61],[55,49],[62,43],[54,62],
    [55,83],[65,101],[82,111],[101,117],[84,120],[60,111],[47,96]);
  facet('#91ead6',[20,97],[28,65],[38,42],[51,28],[64,21],[75,19],[89,25],[96,36],
    [97,48],[92,57],[81,60],[88,53],[90,44],[85,38],[85,42],[77,35],[68,32],
    [55,35],[42,46],[36,59],[37,52],[30,67]);
  facet(cream,[38,42],[51,26],[65,18],[78,18],[89,24],[95,34],[84,28],[86,32],
    [74,25],[63,26],[55,31],[57,26],[47,34]);
  for (const [x,y,r] of [[85,16,2],[93,21,2],[100,30,1],[77,12,1]]) disc(x,y,r,cream);
  facet(aqua,[5,119],[24,114],[39,102],[32,113],[18,121]);
  facet('#34788a',[14,125],[36,120],[61,118],[91,124],[104,121],[88,129],[26,129]);
  rect(15,129,81,5,'#ad987e'); rect(10,134,91,6,'#484455'); rect(10,134,91,2,brass);
  return canvas;
}

export function coastalLandmarks() {
  return {
    bridgeTower: bridgeTower(), bridgeHanger: bridgeHanger(), boardwalkWheel: boardwalkWheel(),
    neonJukebox: neonJukebox(), decoCrown: decoCrown(), marinaSails: marinaSails(), surfWave: surfWave(),
  };
}
