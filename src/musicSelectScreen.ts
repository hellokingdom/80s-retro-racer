import { createMenuButtons, menuTone } from './menu/menuButtons';
import { COVER_HALF, listsShown, musicSelectLayout } from './menu/musicSelect';
import { SCREEN_WIDTH } from './engine/constants';
import type { MusicSelect } from './spotify/musicSelect';

export interface MusicSelectScreen {
  /** Opens or closes the buttons to match the game, and keeps the lists' ones up to date */
  sync: (open: boolean) => void;
  move: (delta: -1 | 1) => void;
  switchList: (delta: number) => void;
}

/**
 * MUSIC SELECT's controls. The screen itself is drawn by menu/musicSelect.ts; over it go
 * invisible buttons for the lists, PLAY and BACK (and a message about signing in again). Swiping the covers changes song, pressing the
 * chosen one plays it and pressing either side of it moves that way.
 */
export function createMusicSelectScreen(
  parent: Element,
  music: MusicSelect,
  actions: { onPlay: () => void; onBack: () => void; onSignIn: () => void; isSfxEnabled: () => boolean },
): MusicSelectScreen {
  const ui = createMenuButtons(parent, 'Select music', (place) => {
    const at = musicSelectLayout();
    place(covers, at.covers);
    lists.forEach((btn, i) => place(btn, at.lists[i], 1));
    place(playBtn, at.play);
    place(backBtn, at.back);
    place(signInBtn, at.say, 4);
  });
  const move = (delta: -1 | 1): void => {
    if (actions.isSfxEnabled()) menuTone(500, 660, 0.055, 0.055);
    music.move(delta);
  };
  const switchList = (delta: number): void => {
    if (!delta) return;
    if (actions.isSfxEnabled()) menuTone(420, 560, 0.06, 0.055);
    music.switchSource(delta);
  };
  const play = (): void => {
    if (actions.isSfxEnabled()) menuTone(523, 1046, 0.13, 0.085);
    actions.onPlay();
  };

  const covers = ui.swipeArea(move, (x) => {
    const out = x * musicSelectLayout().covers.w - musicSelectLayout().covers.w / 2;
    if (Math.abs(out) < COVER_HALF) play();
    else move(out < 0 ? -1 : 1);
  });
  const lists = Array.from({ length: musicSelectLayout().lists.length }, (_, i) =>
    ui.button('List', () => {
      const view = music.view();
      const list = listsShown(view)[i];
      if (list !== undefined) switchList(list - view.sourceIndex);
    }),
  );
  const playBtn = ui.button('Play this song', play);
  const backBtn = ui.button('Back', () => {
    if (actions.isSfxEnabled()) menuTone(440, 260, 0.09, 0.055);
    actions.onBack();
  });

  const signInBtn = ui.button('Sign in to Spotify again', actions.onSignIn);
  signInBtn.hidden = true;

  let shown = '';
  return {
    sync: (open) => {
      if (!open) {
        if (ui.isOpen()) ui.hide();
        return;
      }
      if (!ui.isOpen()) ui.show();
      const view = music.view();
      if (signInBtn.hidden === view.signIn) signInBtn.hidden = !view.signIn;
      const key = `${view.sourceIndex}/${view.sourceNames.length}/${SCREEN_WIDTH}`;
      if (key === shown) return;
      shown = key;
      const now = listsShown(view);
      lists.forEach((btn, i) => {
        btn.hidden = i >= now.length;
        btn.setAttribute('aria-label', view.sourceNames[now[i]] ?? '');
        btn.setAttribute('aria-pressed', String(now[i] === view.sourceIndex));
      });
      ui.show();
    },
    move,
    switchList,
  };
}
