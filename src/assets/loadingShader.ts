/**
 * The loading screen's view, worked out for every pixel on the graphics card: a causeway at dusk,
 * a city whose front row is a graphic equaliser, and a sun that's a gold record.
 * Everything is in game units: x from the middle of the screen, y down from the top.
 */
export const SCENE_SHADER = `
precision highp float;
uniform vec2 size;     // the screen
uniform float px;      // the size of one of its pixels
uniform float time;
uniform float beats;   // beats since the start
uniform float load;    // how much has loaded, 0 to 1
uniform vec2 car;      // the middle of the car's tyres
varying vec2 uv;

const float H = 273.0;    // the horizon
const float SUN = 80.0;
float panes = 1.0;         // how bright the windows are (dimmer in the water, or they'd be specks)

float hash(vec2 p) {
  vec3 q = fract(p.xyx * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
/** 1 inside (d below 0), 0 outside, with a smooth edge */
float inside(float d) { return clamp(0.5 - d / px, 0.0, 1.0); }

vec3 sky(vec2 p) {
  float t = clamp(p.y / H, 0.0, 1.0);
  vec3 c = mix(vec3(0.035, 0.03, 0.13), vec3(0.12, 0.06, 0.29), smoothstep(0.0, 0.45, t));
  c = mix(c, vec3(0.37, 0.10, 0.43), smoothstep(0.35, 0.75, t));
  c = mix(c, vec3(0.80, 0.20, 0.50), smoothstep(0.66, 1.0, t));
  // Stars
  vec2 cell = floor(p / 17.0);
  float h = hash(cell);
  vec2 at = (cell + 0.15 + 0.7 * vec2(hash(cell + 7.1), hash(cell + 3.7))) * 17.0;
  float shine = step(0.72, h) * (0.5 + 0.5 * sin(time * (1.0 + h * 2.0) + h * 50.0)) * (1.0 - smoothstep(0.35, 0.7, t));
  return c + shine * inside(length(p - at) - 0.45 - 0.5 * hash(cell + 1.3)) * vec3(0.85, 0.85, 1.0);
}

vec3 sun(vec3 c, vec2 p) {
  vec2 d = p - vec2(0.0, H + 46.0 - 101.0 * (1.0 - (1.0 - load) * (1.0 - load)));
  float r = length(d);
  c += vec3(1.0, 0.32, 0.36) * 0.62 * exp(-max(r - SUN, 0.0) / 24.0);
  if (r > SUN + 1.0) return c;
  float low = d.y / SUN * 0.5 + 0.5;
  vec3 gold = mix(vec3(1.0, 0.86, 0.36), vec3(1.0, 0.47, 0.30), smoothstep(0.15, 1.0, low));
  // Light on the record: two shines, rocking as it wobbles round
  float turn = atan(d.y, d.x) + 1.57 - 0.16 * sin(time * 4.4);
  gold += vec3(0.30, 0.30, 0.24) * pow(abs(cos(turn)), 14.0);
  gold *= 0.90 + 0.10 * abs(sin(turn));
  // Grooves: fine ones, and the gaps between songs
  float groove = abs(fract(r / 9.5) - 0.5) * 9.5;
  gold *= 1.0 - 0.28 * inside(groove - 0.4) - 0.05 * step(0.5, fract(r / 2.4));
  gold = mix(gold, vec3(1.0, 0.93, 0.62), inside(abs(r - SUN + 1.0) - 0.7) * 0.7);
  // Label, its marks going round
  float spin = time * 3.2;
  vec2 m = vec2(cos(spin), sin(spin));
  vec3 label = mix(vec3(0.90, 0.18, 0.44), vec3(0.72, 0.12, 0.48), low);
  float side = abs(dot(d, m));
  label = mix(label, vec3(1.0, 0.72, 0.40), inside(abs(side - 13.0) - 1.1) * inside(abs(dot(d, vec2(-m.y, m.x))) - 6.0));
  label = mix(label, vec3(1.0, 0.72, 0.40), inside(abs(r - 5.0) - 0.5));
  label = mix(label, vec3(0.30, 0.06, 0.32), inside(r - 2.0));
  gold = mix(gold, label, inside(r - 22.0));
  return mix(c, gold, inside(r - SUN));
}

/** A row of tower blocks, w wide each, up to tall high (lower in the middle, for the sun) */
vec3 towers(vec3 c, vec2 p, float w, float tall, float seed, vec3 wall) {
  float i = floor(p.x / w);
  float h = hash(vec2(i, seed));
  float mid = smoothstep(50.0, 190.0, abs((i + 0.5) * w));
  float top = H - floor(mix(13.0 + h * 20.0, tall * (0.42 + 0.58 * h), mid) / 3.0) * 3.0;
  vec2 f = vec2(p.x - i * w, p.y - top);
  float mast = step(0.68, hash(vec2(i, seed + 2.0))) * inside(abs(f.x - w * 0.5) - 0.5) * inside(-f.y - 12.0);
  float body = inside(-f.y);
  c = mix(c, wall * 0.8, mast);
  vec3 b = mix(wall, wall * 1.7 + vec3(0.03, 0.0, 0.05), inside(f.x - 0.7));
  vec2 g = vec2(f.x - 3.0, f.y - 4.5);
  vec2 cell = floor(g / vec2(4.3, 6.0));
  vec2 q = g - cell * vec2(4.3, 6.0);
  if (cell.x >= 0.0 && (cell.x + 1.0) * 4.3 < w - 2.0 && cell.y >= 0.0) {
    float on = hash(cell + vec2(i * 13.0, seed));
    float pane = inside(q.x - 2.9) * inside(q.y - 2.3);
    b = mix(b, on > 0.84 ? vec3(0.98, 0.62, 0.30) : on > 0.5 ? vec3(0.25, 0.20, 0.38) : wall * 1.2, pane * panes);
  }
  return mix(c, b, body);
}

/** How far down the water's edge is: lower towards the sides, as it comes nearer */
float shore(float x) { return H + abs(x) * 0.029; }

/** The equaliser along the shore, its bars getting bigger as they come nearer */
vec3 equaliser(vec3 c, vec2 p) {
  float x = abs(p.x);
  if (x < 62.0) return c;
  float q = log(x / 62.0) / 0.047;
  float i = floor(q), f = q - i;
  float side = p.x < 0.0 ? 0.0 : 1.0;
  float block = x * 0.0142;
  float row = (shore(x) - p.y) / block;
  float n = floor(row);
  float h = hash(vec2(i, 4.0 + side));
  float full = 6.0 + floor(h * 13.0);
  float beat = 1.0 - fract(beats);
  float jump = 0.60 + 0.24 * sin(time * (3.0 + h * 3.5) + i * 1.9) + 0.22 * beat * (0.4 + h);
  // Lights up from the middle outwards as the game loads
  float on = clamp(load * 62.0 - i, 0.0, 1.0);
  float level = max(1.0, floor(full * clamp(jump, 0.25, 1.0) * on + 0.5));
  float sharpness = smoothstep(px * 1.1, px * 2.6, block);
  float gap = mix(0.72, smoothstep(0.26 - px / block, 0.26, row - n) * smoothstep(1.0, 1.0 - px / block, row - n), sharpness);
  float across = x * 0.047;
  float bar = smoothstep(0.0, px / across, f) * smoothstep(0.88, 0.88 - px / across, f);
  float t = n / 17.0;
  vec3 col = mix(vec3(0.30, 0.95, 0.95), vec3(0.42, 0.55, 1.0), smoothstep(0.05, 0.30, t));
  col = mix(col, vec3(0.78, 0.36, 0.95), smoothstep(0.25, 0.48, t));
  col = mix(col, vec3(1.0, 0.35, 0.60), smoothstep(0.45, 0.66, t));
  col = mix(col, vec3(1.0, 0.78, 0.36), smoothstep(0.64, 0.92, t));
  float lit = step(n, level - 0.5);
  float in_ = step(0.0, row) * step(n, full - 0.5) * smoothstep(62.0, 80.0, x);
  c = mix(c, vec3(0.07, 0.04, 0.17), in_ * mix(0.35, 0.75, step(n, level + 0.5)));
  c = mix(c, col * (0.92 + 0.16 * (1.0 - f)), in_ * lit * bar * gap);
  c += col * in_ * (1.0 - lit) * bar * gap * 0.06;
  // Its glow in the air just above
  float over = max(0.0, row - level);
  return c + col * 0.16 * exp(-over * 0.55) * step(0.0, row) * on * smoothstep(62.0, 110.0, x);
}

vec3 above(vec2 p) {
  vec3 c = sun(sky(p), p);
  c = towers(c, p + vec2(9.0, 0.0), 23.0, 138.0, 1.0, vec3(0.155, 0.075, 0.25));
  c = towers(c, p, 21.0, 104.0, 5.0, vec3(0.085, 0.045, 0.17));
  c = equaliser(c, p);
  float mist = exp(-abs(p.y - H) / 9.0);
  return c + vec3(0.9, 0.25, 0.6) * mist * 0.35;
}

vec3 water(vec2 p) {
  float edge = shore(p.x);
  float d = p.y - edge;
  float deep = p.y - H;
  // Ripples, flatter and closer together further away
  vec2 w = vec2(p.x * 7.0 / (deep + 26.0), 34.0 * log(deep + 16.0));
  float a = noise(w * vec2(0.9, 1.0) + vec2(time * 0.35, -time * 2.2));
  float b = noise(w * vec2(2.1, 1.9) + vec2(-time * 0.5, -time * 3.1) + 9.0);
  float n = a * 0.65 + b * 0.35;
  vec2 q = vec2(p.x + (n - 0.5) * (1.5 + deep * 0.20), edge - d * 0.92 + (b - 0.5) * deep * 0.26);
  q.y = min(q.y, edge - 1.0);
  panes = 0.3;
  vec3 c = above(q);
  float far = clamp(deep / 250.0, 0.0, 1.0);
  c *= mix(vec3(0.78, 0.74, 0.92), vec3(0.50, 0.44, 0.68), sqrt(far));
  c *= mix(1.0, smoothstep(0.34, 0.62, n), 0.66 * smoothstep(4.0, 70.0, deep));
  return c + vec3(0.10, 0.06, 0.24) * smoothstep(0.62, 0.80, a) * (1.0 - far * 0.5) + vec3(0.014, 0.008, 0.045);
}

vec3 road(vec3 c, vec2 p) {
  float deep = p.y - H;
  float wide = 2.0 + deep * 1.52;
  float u = abs(p.x) / wide;
  float soft = px / wide;
  float on = clamp(0.5 - (u - 1.07) / soft, 0.0, 1.0);
  if (on <= 0.0) return c;
  // How far away this is, in beats of driving; a beat line reaches the car on each beat
  float z = 60.0 / deep;
  float blur = 60.0 * px / (deep * deep);
  float go = z + beats;
  float fine = smoothstep(0.34, 0.1, blur * 3.0);
  vec3 r = mix(vec3(0.19, 0.11, 0.27), vec3(0.135, 0.10, 0.19), smoothstep(0.0, 120.0, deep));
  r *= 0.93 + 0.14 * noise(vec2(p.x / wide * 46.0, go * 2.2)) * smoothstep(8.0, 60.0, deep);
  // The sun on the road
  r += vec3(0.95, 0.35, 0.34) * 0.5 * load * exp(-deep / 46.0) * exp(-u * u * 7.0);
  float beat = abs(fract(go - 0.38 + 0.5) - 0.5);
  r += vec3(0.50, 0.18, 0.95) * 0.75 * smoothstep(0.05 + blur, 0.0, beat) * fine * step(u, 0.95);
  // Lanes
  float dash = mix(0.5, smoothstep(-blur * 3.0, blur * 3.0, 0.25 - abs(fract(go * 3.0) - 0.5)), fine);
  r = mix(r, vec3(0.86, 0.82, 0.96), dash * clamp(0.5 - (abs(u - 0.31) - 0.011) / soft, 0.0, 1.0) * 0.9);
  // Neon kerbs
  float pink = mix(0.5, smoothstep(-blur * 1.5, blur * 1.5, 0.25 - abs(fract(go * 1.5) - 0.5)), smoothstep(0.34, 0.1, blur * 1.5));
  vec3 kerb = mix(vec3(0.93, 0.88, 1.0), vec3(1.0, 0.25, 0.64), pink);
  float glow = exp(-abs(u - 0.955) * 26.0);
  r += kerb * vec3(1.0, 0.5, 0.9) * glow * 0.20;
  r = mix(r, kerb, clamp(0.5 - (abs(u - 0.955) - 0.018) / soft, 0.0, 1.0));
  // The car's shadow, and its tail lights on the road behind it
  vec2 s = (p - car) / vec2(112.0, 15.0);
  r *= 1.0 - 0.85 * smoothstep(1.15, 0.45, length(s));
  vec2 t = (p - car - vec2(0.0, 24.0)) / vec2(120.0, 30.0);
  r += vec3(1.0, 0.10, 0.26) * (0.16 + 0.20 * (1.0 - fract(beats))) * exp(-dot(t, t) * 1.6) * step(0.0, p.y - car.y + 8.0);
  return mix(c, r, on);
}

void main() {
  vec2 p = vec2((uv.x - 0.5) * size.x, uv.y * size.y);
  vec3 c;
  if (p.y < shore(p.x)) c = above(p);
  else c = water(p);
  if (p.y > H + 0.5) c = road(c, p);
  vec2 v = uv - 0.5;
  c *= 1.0 - 0.55 * dot(v, v);
  // (A little grain, so the dark sky doesn't show bands)
  gl_FragColor = vec4(c + (hash(gl_FragCoord.xy) - 0.5) / 160.0, 1.0);
}
`;
