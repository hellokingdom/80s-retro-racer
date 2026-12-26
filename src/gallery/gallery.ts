/**
 * Asset gallery (gallery.html): every sprite the game draws, grouped by biome, plus the car
 * models and the shared sky, road and pickup art. Every asset has a short reference (for
 * example `miamiHotel.2` or `car.player.y08`) to name it when asking for changes. The
 * reference is the sprite's key in the code, so it can be searched for directly.
 *
 * The biome pages are built from the real course: the track is generated and each biome
 * lists exactly the sprites and looks (variants) placed in it.
 */
import './gallery.css';
import { buildSpriteAtlas } from '../assets/sprites';
import { ALL_BACKDROP_IDS } from '../assets/backdrops';
import { TRAFFIC_PAINTS, type CarSpriteSet } from '../assets/carSprite';
import { CAMPER_PAINTS } from '../assets/camperSprite';
import { allZoneIds, buildDemoTrack, zoneInfo, type ZoneId } from '../engine/track';
import { ALL_ROUTES, FINISH_ROUTES, ROUTE_NAMES } from '../engine/route';
import { createRouteMap } from '../engine/routeMap';
import type { RoadsideSpriteKind, RouteId, SpriteAtlas } from '../types';

type Page = { kind: 'biome'; zone: ZoneId } | { kind: 'cars' } | { kind: 'shared' } | { kind: 'props' } | { kind: 'screens' };

interface BiomeUse {
  zone: ZoneId;
  name: string;
  ground: string;
  routes: Set<RouteId>;
  /** Sprite kind -> how many are placed, and which looks */
  kinds: Map<RoadsideSpriteKind, { count: number; variants: Map<number, number> }>;
}

interface Asset {
  ref: string;
  image: HTMLCanvasElement;
  /** Lit windows, drawn over the image additively at night */
  glow?: HTMLCanvasElement;
  meta?: string;
}

let atlas!: SpriteAtlas;
let biomes: BiomeUse[] = [];
const root = document.getElementById('gallery')!;

const settings = {
  zoom: Number(localStorage.getItem('gallery.zoom') ?? '1'),
  night: localStorage.getItem('gallery.night') === '1',
  checker: localStorage.getItem('gallery.checker') === '1',
  wheel: 0 as 0 | 1,
};

/** Walks the whole course and records which sprites (and looks) each biome uses */
function collectBiomes(sprites: SpriteAtlas): BiomeUse[] {
  const track = buildDemoTrack();
  const idByName = new Map<string, ZoneId>();
  for (const id of allZoneIds()) idByName.set(zoneInfo(id).name, id);
  const byZone = new Map<ZoneId, BiomeUse>();
  for (const routeId of ALL_ROUTES) {
    for (const seg of track.routes[routeId].segments) {
      const zone = idByName.get(seg.zoneName);
      if (!zone) continue;
      let use = byZone.get(zone);
      if (!use) {
        const info = zoneInfo(zone);
        use = { zone, name: info.name, ground: info.colour, routes: new Set(), kinds: new Map() };
        byZone.set(zone, use);
      }
      use.routes.add(routeId);
      for (const sp of seg.sprites) {
        let k = use.kinds.get(sp.kind);
        if (!k) {
          k = { count: 0, variants: new Map() };
          use.kinds.set(sp.kind, k);
        }
        k.count++;
        // The renderer wraps the variant number to the looks that exist (see renderSegmentSprites)
        const looks = sprites.propVariants[sp.kind]?.length ?? 0;
        const v = looks ? (sp.variant ?? 0) % looks : -1;
        k.variants.set(v, (k.variants.get(v) ?? 0) + 1);
      }
    }
  }
  // In course order (the order the map first reaches them)
  return [...byZone.values()];
}

function propAsset(kind: RoadsideSpriteKind, v: number, meta?: string): Asset {
  if (v < 0) return { ref: kind, image: atlas.props[kind], meta };
  return {
    ref: `${kind}.${v}`,
    image: atlas.propVariants[kind]![v],
    glow: atlas.propGlow[kind]?.[v],
    meta,
  };
}

// ---------- Page building ----------

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className = '', text = ''): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

const imageCache = new WeakMap<HTMLCanvasElement, { day?: string; night?: string }>();
function imageUrl(a: Asset, night: boolean): string {
  let c = imageCache.get(a.image);
  if (!c) imageCache.set(a.image, (c = {}));
  if (night && a.glow) {
    if (!c.night) {
      const canvas = document.createElement('canvas');
      canvas.width = a.image.width;
      canvas.height = a.image.height;
      const ctx = canvas.getContext('2d')!;
      ctx.drawImage(a.image, 0, 0);
      ctx.globalCompositeOperation = 'lighter';
      ctx.drawImage(a.glow, 0, 0);
      c.night = canvas.toDataURL();
    }
    return c.night;
  }
  if (!c.day) c.day = a.image.toDataURL();
  return c.day;
}

function card(a: Asset, ground?: string, scale = 1): HTMLElement {
  const box = el('div', 'g-card');
  box.dataset.ref = a.ref;
  const stage = el('div', 'g-stage');
  if (settings.checker) stage.classList.add('checker');
  else if (settings.night) stage.classList.add('night');
  if (ground) stage.style.setProperty('--ground', ground);
  const img = el('img');
  img.src = imageUrl(a, settings.night);
  img.width = Math.max(1, Math.round(a.image.width * settings.zoom * scale));
  img.height = Math.max(1, Math.round(a.image.height * settings.zoom * scale));
  img.alt = a.ref;
  img.title = `${a.ref} (${a.image.width}×${a.image.height})`;
  stage.appendChild(img);
  box.appendChild(stage);
  const label = el('div', 'g-label');
  label.appendChild(refLink(a.ref));
  label.appendChild(el('div', 'g-meta', [`${a.image.width}×${a.image.height}`, a.meta].filter(Boolean).join(' · ')));
  box.appendChild(label);
  return box;
}

function refLink(ref: string): HTMLElement {
  const r = el('span', 'g-ref', ref);
  r.title = 'Click to copy';
  r.addEventListener('click', () => copy(ref));
  return r;
}

const toast = el('div', 'g-toast');
document.body.appendChild(toast);
let toastTimer = 0;
function copy(text: string): void {
  void navigator.clipboard?.writeText(text).catch(() => {});
  toast.textContent = `Copied ${text}`;
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toast.classList.remove('show'), 1200);
}

function section(main: HTMLElement, title: string, assets: Asset[], ground?: string, scale = 1): void {
  if (!assets.length) return;
  main.appendChild(el('div', 'g-section-title', title));
  const grid = el('div', 'g-grid');
  for (const a of assets) grid.appendChild(card(a, ground, scale));
  main.appendChild(grid);
}

function header(main: HTMLElement, title: string, ref: string, note: string): void {
  const head = el('div', 'g-head');
  head.appendChild(el('h2', '', title));
  head.appendChild(refLink(ref));
  main.appendChild(head);
  main.appendChild(el('p', 'g-note', note));
}

function controls(main: HTMLElement, opts: { night?: boolean; wheel?: boolean } = {}): void {
  const bar = el('div', 'g-controls');
  const zoom = el('label', '', 'Zoom ');
  const sel = el('select');
  for (const z of [0.25, 0.5, 0.75, 1, 1.5, 2, 3]) {
    const o = el('option', '', `${z}×`);
    o.value = String(z);
    o.selected = z === settings.zoom;
    sel.appendChild(o);
  }
  sel.addEventListener('change', () => {
    settings.zoom = Number(sel.value);
    localStorage.setItem('gallery.zoom', sel.value);
    render();
  });
  zoom.appendChild(sel);
  bar.appendChild(zoom);
  const toggle = (text: string, on: boolean, set: (v: boolean) => void): void => {
    const l = el('label');
    const box = el('input');
    box.type = 'checkbox';
    box.checked = on;
    box.addEventListener('change', () => {
      set(box.checked);
      render();
    });
    l.append(box, text);
    bar.appendChild(l);
  };
  if (opts.night !== false) {
    toggle('Night (lit windows)', settings.night, (v) => {
      settings.night = v;
      localStorage.setItem('gallery.night', v ? '1' : '0');
    });
  }
  toggle('Transparency grid', settings.checker, (v) => {
    settings.checker = v;
    localStorage.setItem('gallery.checker', v ? '1' : '0');
  });
  if (opts.wheel) {
    toggle('Wheel frame 2', settings.wheel === 1, (v) => {
      settings.wheel = v ? 1 : 0;
    });
  }
  main.appendChild(bar);
}

const LOW_KINDS = new Set<RoadsideSpriteKind>(['chevronLeft', 'chevronRight', 'startBanner', 'finishBanner']);
const isSignage = (k: RoadsideSpriteKind): boolean => LOW_KINDS.has(k) || k.startsWith('forkGantry');

function biomePage(main: HTMLElement, use: BiomeUse): void {
  const roads = [...use.routes].map((r) => ROUTE_NAMES[r]).join(', ');
  const placed = [...use.kinds.values()].reduce((n, k) => n + k.count, 0);
  header(
    main,
    use.name,
    use.zone,
    `On: ${roads}. ${placed} sprites placed, ${use.kinds.size} kinds. Each card is one look exactly as it appears here, with how many times it's placed in this biome. Click a reference to copy it.`,
  );
  controls(main);
  const kinds = [...use.kinds.entries()].sort((a, b) => b[1].count - a[1].count);
  const scenery: Asset[] = [];
  const signs: Asset[] = [];
  for (const [kind, k] of kinds) {
    const list = isSignage(kind) ? signs : scenery;
    for (const [v, n] of [...k.variants.entries()].sort((a, b) => a[0] - b[0])) {
      list.push(propAsset(kind, v, `×${n}`));
    }
  }
  if (!scenery.length && !signs.length) main.appendChild(el('p', 'g-note', 'No scenery placed in this biome.'));
  section(main, 'SCENERY', scenery, use.ground);
  section(main, 'SIGNS & BANNERS', signs, use.ground);
}

function carSet(main: HTMLElement, title: string, id: string, set: CarSpriteSet): void {
  const mid = (set.count - 1) / 2;
  const step = ((set.maxYawRad * 2) / (set.count - 1) / Math.PI) * 180;
  const frames: Asset[] = set.frames.map((pair, i) => ({
    ref: `car.${id}.y${String(i).padStart(2, '0')}`,
    image: pair[settings.wheel],
    meta: i === mid ? 'straight' : `${((i - mid) * step).toFixed(1)}°`,
  }));
  section(main, title, [frames[mid]], undefined, 1.5);
  section(main, `${title}: ALL ${set.count} TURN ANGLES`, frames);
}

function carsPage(main: HTMLElement): void {
  header(
    main,
    'CAR MODELS',
    'car',
    `Each car is drawn at ${atlas.car.count} turn angles (y00 full left, y${String((atlas.car.count - 1) / 2).padStart(2, '0')} straight, y${String(atlas.car.count - 1).padStart(2, '0')} full right), each with two wheel frames. References are car.<model>.y<angle>.`,
  );
  controls(main, { night: false, wheel: true });
  carSet(main, 'PLAYER CAR (car.player)', 'player', atlas.car);
  section(
    main,
    `PLAYER 3D CRASH BARREL ROLL: ALL ${atlas.carCrash.count} 3D ANGLES`,
    atlas.carCrash.frames.map((image, i) => ({
      ref: `car.crash.r${String(i).padStart(2, '0')}`,
      image,
      meta: `${Math.round((i / atlas.carCrash.count) * 360)}°`,
    })),
    undefined,
    0.7,
  );
  section(
    main,
    `PLAYER 3D FORWARD FLIP (HIGH-ENERGY OUTRUN): ALL ${atlas.carCrashFlip.count} 3D ANGLES`,
    atlas.carCrashFlip.frames.map((image, i) => ({
      ref: `car.crashFlip.p${String(i).padStart(2, '0')}`,
      image,
      meta: `${Math.round((i / atlas.carCrashFlip.count) * 360)}°`,
    })),
    undefined,
    0.7,
  );
  TRAFFIC_PAINTS.forEach((paint, i) => {
    carSet(main, `${paint.name} TRAFFIC (car.${paint.id})`, paint.id, atlas.trafficCars[i]);
  });
  CAMPER_PAINTS.forEach((paint, i) => {
    carSet(main, `${paint.name} (car.${paint.id})`, paint.id, atlas.trafficCampers[i]);
  });
  carSet(main, 'TURBO COLA BOX TRUCK (car.colaTruck)', 'colaTruck', atlas.trafficTruck);
  carSet(main, 'GREEN PORSCHE (car.porsche), not in traffic for now', 'porsche', atlas.trafficCarGreen);
}

function sharedPage(main: HTMLElement): void {
  header(main, 'SKY, ROAD & PICKUPS', 'shared', 'Per-course parallax backdrops, road strips, and pickups.');
  controls(main, { night: false });
  section(
    main,
    'COURSE BACKDROPS (MOUNTAINS, HILLS & CLOUDS)',
    ALL_BACKDROP_IDS.flatMap((id) => {
      const b = atlas.backdrops[id];
      return [
        { ref: `backdrop.${id}.mountains`, image: b.mountains, meta: b.label },
        { ref: `backdrop.${id}.hills`, image: b.hills, meta: b.label },
        { ref: `backdrop.${id}.clouds`, image: b.clouds, meta: b.label },
      ];
    }),
    undefined,
    0.45,
  );
  section(main, 'MOON', [{ ref: 'moon', image: atlas.moon }], undefined, 1);
  section(main, 'ROAD', [
    { ref: 'roadLight', image: atlas.roadLight },
    { ref: 'roadDark', image: atlas.roadDark },
  ], undefined, 0.5);
  section(
    main,
    'PICKUPS',
    (Object.keys(atlas.pickups) as Array<keyof SpriteAtlas['pickups']>).map((k) => ({
      ref: `pickup.${k}`,
      image: atlas.pickups[k],
    })),
    undefined,
    2,
  );
}

/** Full-screen art: the route map that will sit over the game before the race */
function screensPage(main: HTMLElement): void {
  header(
    main,
    'SCREENS',
    'screens',
    'Full-screen overlays (960×540, the game screen). The route map shows the whole branching course; below it, how it looks with each finish chosen.',
  );
  const track = buildDemoTrack();
  section(main, 'ROUTE MAP', [{ ref: 'screen.routeMap', image: createRouteMap(track, atlas) }]);
  section(
    main,
    'ROUTE MAP: EACH FINISH CHOSEN',
    FINISH_ROUTES.map((id) => ({ ref: `screen.routeMap.${id}`, image: createRouteMap(track, atlas, id), meta: ROUTE_NAMES[id] })),
    undefined,
    0.5,
  );
}

function propsPage(main: HTMLElement): void {
  const used = new Set<RoadsideSpriteKind>();
  for (const b of biomes) for (const k of b.kinds.keys()) used.add(k);
  header(
    main,
    'EVERY PROP',
    'props',
    'Every roadside sprite and all its looks, whether or not the course uses them. Biomes they appear in are listed under each.',
  );
  controls(main);
  const kinds = (Object.keys(atlas.props) as RoadsideSpriteKind[]).sort();
  for (const kind of kinds) {
    const where = biomes.filter((b) => b.kinds.has(kind)).map((b) => b.zone);
    const looks = atlas.propVariants[kind];
    const assets = looks ? looks.map((_, v) => propAsset(kind, v)) : [propAsset(kind, -1)];
    section(main, `${kind.toUpperCase()}: ${where.length ? where.join(', ') : 'NOT PLACED ON THE COURSE'}`, assets);
  }
}

// ---------- Navigation ----------

function parseHash(): { page: Page; ref?: string } {
  const params = new URLSearchParams(location.hash.slice(1));
  const ref = params.get('ref') ?? undefined;
  const biome = params.get('biome') as ZoneId | null;
  if (biome && biomes.some((b) => b.zone === biome)) return { page: { kind: 'biome', zone: biome }, ref };
  if (params.has('cars')) return { page: { kind: 'cars' }, ref };
  if (params.has('shared')) return { page: { kind: 'shared' }, ref };
  if (params.has('props')) return { page: { kind: 'props' }, ref };
  if (params.has('screens')) return { page: { kind: 'screens' }, ref };
  return { page: { kind: 'biome', zone: biomes[0].zone }, ref };
}

const pageHash = (p: Page): string => (p.kind === 'biome' ? `#biome=${p.zone}` : `#${p.kind}`);

function nav(current: Page): HTMLElement {
  const n = el('nav', 'g-nav');
  n.appendChild(el('h1', '', 'ASSET GALLERY'));
  const back = el('a', 'g-back', '← back to the game');
  back.href = './';
  n.appendChild(back);
  const link = (p: Page, text: string, colour?: string): void => {
    const a = el('a', 'g-link');
    a.href = pageHash(p);
    if (pageHash(p) === pageHash(current)) a.classList.add('active');
    if (colour) {
      const sw = el('span', 'g-swatch');
      sw.style.background = colour;
      a.appendChild(sw);
    }
    a.appendChild(document.createTextNode(text));
    n.appendChild(a);
  };
  n.appendChild(el('h2', '', 'BIOMES'));
  for (const b of biomes) link({ kind: 'biome', zone: b.zone }, b.name, b.ground);
  n.appendChild(el('h2', '', 'OTHER'));
  link({ kind: 'cars' }, 'Car models');
  link({ kind: 'shared' }, 'Sky, road & pickups');
  link({ kind: 'props' }, 'Every prop');
  link({ kind: 'screens' }, 'Screens');
  return n;
}

function render(): void {
  const { page, ref } = parseHash();
  const scrollY = window.scrollY;
  root.replaceChildren();
  root.appendChild(nav(page));
  const main = el('main', 'g-main');
  root.appendChild(main);
  if (page.kind === 'biome') biomePage(main, biomes.find((b) => b.zone === page.zone)!);
  else if (page.kind === 'cars') carsPage(main);
  else if (page.kind === 'shared') sharedPage(main);
  else if (page.kind === 'screens') screensPage(main);
  else propsPage(main);
  window.scrollTo(0, scrollY);
  if (ref) {
    const target = main.querySelector<HTMLElement>(`[data-ref="${CSS.escape(ref)}"]`);
    if (target) {
      target.classList.add('flash');
      target.scrollIntoView({ block: 'center' });
    }
  }
}

async function init(): Promise<void> {
  atlas = await buildSpriteAtlas();
  biomes = collectBiomes(atlas);
  window.addEventListener('hashchange', () => {
    window.scrollTo(0, 0);
    render();
  });
  render();
}

void init();
