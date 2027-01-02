import { COURSE } from './engine/course';
import { ROUTE_COLOURS, ROUTE_NAMES, ROUTE_TREE } from './engine/route';
import { zoneInfo } from './engine/track';
import type { RouteId } from './types';

/** Fork and zones that are just the junction itself (shown as the fork, not as a biome) */
const FORK_ZONES = new Set(['fork', 'forestFork', 'beachFork', 'shoreFork', 'ruinsFork', 'woodsFork', 'neonFork']);

/** Biomes along a road, in the order the course first reaches them */
function biomesOf(route: RouteId): Array<{ name: string; colour: string }> {
  const seen = new Set<string>();
  const out: Array<{ name: string; colour: string }> = [];
  for (const step of COURSE[route]) {
    if (step.type === 'fork' || FORK_ZONES.has(step.zone) || seen.has(step.zone)) continue;
    seen.add(step.zone);
    out.push(zoneInfo(step.zone));
  }
  return out;
}

function el(tag: string, className: string, text?: string): HTMLElement {
  const node = document.createElement(tag);
  node.className = className;
  if (text) node.textContent = text;
  return node;
}

/** One road: its name, its biomes, and (if it forks) the two roads it leads to */
function roadNode(route: RouteId, level = 1): HTMLElement {
  const box = el('div', 'guide-road');
  box.style.setProperty('--road', ROUTE_COLOURS[route]);
  box.appendChild(el('h3', 'guide-road-name', ROUTE_NAMES[route]));
  const list = el('ul', 'guide-biomes');
  for (const b of biomesOf(route)) {
    const li = el('li', 'guide-biome', b.name);
    li.style.setProperty('--ground', b.colour);
    list.appendChild(li);
  }
  box.appendChild(list);
  const kids = ROUTE_TREE[route];
  if (kids) {
    const fork = el('div', 'guide-fork');
    fork.appendChild(el('div', 'guide-fork-name', `FORK ${level}: LEFT OR RIGHT`));
    const branches = el('div', 'guide-branches');
    for (const side of [kids.left, kids.right]) {
      const branch = el('div', 'guide-branch');
      branch.appendChild(el('div', 'guide-side', side === kids.left ? '◀ LEFT' : 'RIGHT ▶'));
      branch.appendChild(roadNode(side, level + 1));
      branches.appendChild(branch);
    }
    fork.appendChild(branches);
    box.appendChild(fork);
  } else {
    box.appendChild(el('div', 'guide-finish', 'FINISH'));
  }
  return box;
}

/** Overlay on the game screen listing every biome and fork. Built once, shown with the footer button. */
export function createGuide(parent: Element): { toggle: () => void; hide: () => void; isOpen: () => boolean } {
  const panel = el('div', 'guide');
  panel.hidden = true;
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-label', 'Biomes and forks');
  panel.appendChild(el('h2', 'guide-title', 'BIOMES & FORKS'));
  panel.appendChild(el('div', 'guide-start', 'START'));
  panel.appendChild(roadNode('trunk'));
  panel.appendChild(el('div', 'guide-hint', 'Tap to close'));
  panel.addEventListener('click', () => {
    panel.hidden = true;
  });
  parent.appendChild(panel);
  return {
    toggle: () => {
      panel.hidden = !panel.hidden;
    },
    hide: () => {
      panel.hidden = true;
    },
    isOpen: () => !panel.hidden,
  };
}
