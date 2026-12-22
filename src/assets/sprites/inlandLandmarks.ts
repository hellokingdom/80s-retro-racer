/** Freestanding inland scenery. Coordinates in the drawings are four-pixel cells;
 * the last row of each transparent canvas is the contact line, not a drop shadow. */
import { createCanvas, pixelLine } from '../spriteKit';

type Point = [number, number];

function panel(width: number, height: number) {
  const [canvas, ctx] = createCanvas(width * 4, height * 4);
  ctx.scale(4, 4);
  function rect(color: string, x: number, y: number, w: number, h: number) {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  }
  function line(color: string, x: number, y: number, u: number, v: number, size = 1) {
    pixelLine(ctx, x, y, u, v, color, size);
  }
  // Fill whole cells between edge crossings, including on concave silhouettes.
  function poly(color: string, ...points: Point[]) {
    const ys = points.map(p => p[1]);
    for (let y = Math.min(...ys); y < Math.max(...ys); y++) {
      const xs: number[] = [];
      points.forEach(([x, v], i) => {
        const [u, w] = points[(i + 1) % points.length];
        if ((v > y + 0.5) !== (w > y + 0.5)) xs.push(x + (u - x) * (y + 0.5 - v) / (w - v));
      });
      xs.sort((a, b) => a - b);
      for (let i = 0; i < xs.length; i += 2) {
        const start = Math.ceil(xs[i] - 0.5);
        rect(color, start, y, Math.ceil(xs[i + 1] - 0.5) - start, 1);
      }
    }
  }
  function oval(color: string, x: number, y: number, rx: number, ry: number) {
    for (let j = -ry; j <= ry; j++) {
      const dx = Math.floor(rx * Math.sqrt(1 - (j / ry) ** 2));
      rect(color, x - dx, y + j, dx * 2 + 1, 1);
    }
  }
  return { canvas, rect, line, poly, oval };
}

const ink = '#30263b', timber = '#804a39', pine = '#37564a', brass = '#e4a34e', ivory = '#ffe4a7';

function forestLookout() {
  const { canvas, rect, line, poly } = panel(56, 72);
  poly(pine, [1,70],[8,66],[19,68],[34,65],[49,67],[55,72],[3,72]);
  for (const [x, foot] of [[18,10],[36,43]]) {
    line(ink,x,29,foot,67,4); line('#bd8055',x,30,foot,66);
  }
  line(timber,15,45,43,65,2); line(timber,39,45,13,65,2);
  line(timber,18,32,39,47,2); line(timber,36,32,16,47,2);
  rect(ink,15,46,27,3);
  // Narrow access ladder is visible against the open sky between the bents.
  for (const x of [23,29]) line('#a87550',x,30,x-4,68);
  for (let y=34; y<69; y+=4) { const x=23-Math.round((y-30)/10); rect('#dfaa73',x,y,7,1); }
  rect(timber,13,13,31,14); rect(ink,16,15,25,7);
  for (let x=17; x<40; x+=6) { rect('#7fb8a5',x,16,4,4); rect(ivory,x,16,2,2); }
  poly(ink,[7,14],[24,5],[37,5],[48,14],[46,16],[8,16]);
  poly('#477169',[9,13],[24,5],[36,5],[28,13]); line('#a1b893',12,12,25,6);
  rect(ink,6,28,43,4); rect('#d99c68',6,28,43,1);
  for (let x=7;x<=47;x+=5) rect(timber,x,23,1,5);
  rect('#d7ac79',6,22,43,2); rect(ink,25,1,1,6); rect('#e97755',26,1,6,2);
  return canvas;
}

function sunDial() {
  const { canvas, rect, oval, poly, line } = panel(60, 60);
  rect('#756070',8,56,45,4); rect('#cf9d81',12,53,37,3);
  poly('#d7b092',[16,33],[45,33],[39,40],[36,43],[38,51],[45,54],[14,54],[22,50],[24,41]);
  poly('#96757a',[32,35],[44,34],[37,42],[38,51],[43,53],[30,52]);
  for (let x=24;x<=30;x+=3) rect('#f7dbb0',x,41,1,9);
  oval('#79504d',29,31,27,8); oval(brass,29,28,27,8); oval('#51776e',29,27,23,6);
  for (let i=0;i<20;i++) {
    const a=i*Math.PI/10;
    line(ivory,29+24*Math.cos(a),27+7*Math.sin(a),29+20*Math.cos(a),27+5*Math.sin(a));
  }
  poly('#365653',[13,28],[33,26],[45,30],[28,30]);
  poly('#9c6438',[14,28],[41,2],[34,27],[29,30]);
  poly(brass,[14,27],[40,3],[30,26]); line(ivory,15,26,40,2);
  return canvas;
}

function jackalGate() {
  const { canvas, rect, line, poly } = panel(64, 66);
  rect('#85515a',3,62,58,4); rect('#f3bc78',5,61,54,2);
  for (const x of [7,39]) {
    poly('#ba8059',[x+3,36],[x+16,36],[x+19,61],[x,61]);
    rect('#ebba77',x+5,39,8,22); rect('#325966',x+7,40,4,17);
    for (let y=42;y<=55;y+=5) { rect(brass,x+8,y,2,2); rect(brass,x+7,y+2,3,1); }
  }
  rect('#664052',5,30,53,8); rect('#25878a',6,32,51,2); rect(brass,4,29,55,3);
  // A reclining black jackal, muzzle in profile, with two tall separate ears.
  poly(ink,[3,14],[12,12],[16,8],[15,1],[20,8],[22,0],[24,11],[22,17],[30,19],
    [41,18],[48,21],[50,25],[58,25],[56,28],[46,28],[41,26],[36,28],[10,28],
    [10,26],[19,24],[16,17],[11,16],[5,17]);
  poly('#514660',[22,16],[29,20],[41,19],[46,22],[37,22],[32,25],[23,23]);
  line(brass,16,17,22,14,2); rect(ivory,14,11,2,1); line('#c39769',10,27,20,26);
  return canvas;
}

function autumnMill() {
  const { canvas, rect, poly, oval, line } = panel(70, 60);
  poly('#655347',[1,58],[13,54],[44,53],[62,54],[69,58],[66,60],[2,60]);
  rect('#85493e',9,21,41,34); rect('#c58256',10,24,25,30);
  for (let y=28;y<54;y+=4) rect('#ac684c',10,y,25,1);
  rect('#874a41',41,5,5,18); rect('#c77b55',40,4,7,3);
  poly(ink,[4,25],[20,7],[42,9],[56,24],[52,26],[20,24]);
  poly('#b04f3a',[6,23],[20,7],[42,9],[28,23]); line('#f2ab61',7,22,20,8);
  for (const x of [13,25]) { rect(ink,x,28,6,9); rect(ivory,x+1,29,2,5); }
  rect(timber,16,41,8,13); rect(brass,22,46,1,1);
  // Open spokes: the right half of the wheel stands clear of the building.
  for (let i=0;i<12;i++) {
    const a=i*Math.PI/6, b=(i+1)*Math.PI/6;
    const x=49+14*Math.cos(a), y=40+14*Math.sin(a);
    line('#663e37',49,40,x,y,2); line(timber,x,y,49+14*Math.cos(b),40+14*Math.sin(b),3);
    rect('#e2a365',Math.round(x)-1,Math.round(y),4,2);
  }
  oval(ink,50,41,4,4); rect(brass,49,40,2,2);
  rect('#76a7a1',37,57,26,1); rect('#b9d3af',53,56,6,1);
  return canvas;
}

function timberTrestle() {
  const { canvas, rect, line, poly } = panel(74, 54);
  poly('#64563c',[0,53],[7,48],[28,47],[38,50],[61,45],[72,50],[74,54],[0,54]);
  // A short logging spur seen broadside, with cut logs still on its wagon.
  for (const x of [10,34,58]) {
    line(ink,x,17,x-5,49,3); line(timber,x+3,17,x+8,49,3);
    line('#c08b5f',x,18,x-5,48); rect('#a48a70',x-7,49,8,3);
  }
  for (const x of [9,33]) {
    line(timber,x,20,x+23,45,2); line('#ae754d',x+23,20,x,45,2);
    rect('#684738',x,33,26,2);
  }
  rect(ink,2,15,69,4); rect('#d29565',2,15,69,1);
  for (let x=3;x<71;x+=5) rect('#915c42',x,13,3,2);
  rect('#818991',2,12,69,1);
  for (const x of [26,47]) rect(ink,x,10,4,2);
  rect('#8e5d41',20,8,35,2); rect('#bd8658',23,5,29,3); rect('#d59b62',25,2,25,3);
  for (const x of [28,46]) rect('#49434a',x,2,2,6);
  return canvas;
}

function mistViaduct() {
  const { canvas, rect, poly, line } = panel(72, 54);
  // Stepped stone voussoirs follow each opening; open sky beneath the deck.
  for (const x of [2,24,46]) {
    poly('#526072',[x,12],[x+22,12],[x+22,51],[x+20,51],[x+19,32],[x+17,26],
      [x+13,22],[x+9,22],[x+5,26],[x+3,31],[x+3,51],[x,51]);
    line('#acb6ad',x+2,31,x+5,25,2); line('#bbbfac',x+6,24,x+9,21,2);
    rect('#dde0c6',x+10,20,4,2); line('#909da1',x+15,22,x+18,25,2);
    line('#708192',x+18,26,x+20,31,2);
    for (let y=34;y<50;y+=4) rect('#92a09e',x,y,2,1);
    rect('#a8afa6',x+3,15,7,1); rect('#859398',x+12,18,6,1);
  }
  rect('#36495a',1,10,69,3); rect('#afbab0',1,9,69,2);
  for (let x=3;x<69;x+=5) rect('#738a8c',x,5,2,4);
  rect('#a5b5ab',2,4,67,2);
  for (const x of [4,24,46,66]) poly('#556d62',[x-4,54],[x-2,50],[x+2,48],[x+5,51],[x+6,54]);
  return canvas;
}

function canyonNeedle() {
  const { canvas, poly, line } = panel(54, 72);
  poly('#8f4643',[1,69],[12,62],[17,60],[20,49],[24,46],[25,29],[28,24],[30,6],[34,2],
    [37,4],[36,18],[39,23],[36,35],[38,47],[41,49],[42,58],[48,63],[53,71],[49,72],[2,72]);
  poly('#ce7048',[3,69],[17,61],[21,49],[25,47],[26,30],[29,24],[31,6],[34,3],[32,25],
    [30,33],[32,44],[28,49],[27,57],[21,61],[18,66]);
  poly('#f09a5a',[12,64],[18,60],[21,50],[27,47],[24,52],[22,61]);
  poly('#693b46',[32,34],[38,23],[35,34],[37,45],[33,47]);
  poly('#ac5946',[18,69],[29,55],[34,51],[31,60],[39,65],[47,67],[50,70]);
  line('#ffc17a',30,14,32,5); line('#ee9962',25,31,31,30); line('#aa5a50',27,37,35,36);
  line('#df8656',21,54,27,53); line('#ee995b',6,68,15,65);
  return canvas;
}

function desertObservatory() {
  const { canvas, rect, poly, oval, line } = panel(68, 60);
  poly('#986057',[1,57],[13,53],[35,52],[60,54],[67,58],[63,60],[2,60]);
  rect('#a9756c',10,29,45,25); rect('#edbb93',12,32,27,21);
  poly('#788ba0',[8,28],[10,21],[16,13],[23,9],[35,8],[43,11],[50,17],[55,27],[55,31],[8,31]);
  poly('#b5c6c5',[10,27],[12,20],[19,13],[27,10],[33,10],[26,16],[22,26]);
  poly('#394458',[24,27],[26,19],[33,10],[38,10],[33,18],[30,27]);
  // Telescope projects beyond the open shutter, with a flared objective hood.
  line(ink,31,22,47,7,5); line('#91adaf',32,21,47,7,2);
  poly('#51667c',[42,7],[47,2],[55,9],[50,14]); line('#d5e2d6',43,7,47,3,2);
  rect('#465267',7,27,50,5); rect('#f3c998',8,28,48,1);
  for (const x of [15,23,31]) { rect('#645664',x,36,5,5); rect('#ffd786',x+1,37,3,2); }
  rect('#704f59',42,39,8,15); rect('#e5ad80',43,40,1,13);
  rect('#bf8876',9,52,45,3); rect('#dfab82',38,54,16,2);
  oval('#957263',60,55,4,2);
  return canvas;
}

export function inlandLandmarks() {
  return {
    forestLookout: forestLookout(), sunDial: sunDial(), jackalGate: jackalGate(),
    autumnMill: autumnMill(), timberTrestle: timberTrestle(), mistViaduct: mistViaduct(),
    canyonNeedle: canyonNeedle(), desertObservatory: desertObservatory(),
  };
}
