import { connectLayout, connectView } from '../menu/connect';
import { createMenuButtons } from '../menu/menuButtons';

/**
 * CONNECT SPOTIFY, shown before music select when Spotify isn't signed in yet (or needs the
 * newer permissions): connect, or race to the game's own music. Drawn by menu/connect.ts;
 * these are the invisible buttons over it.
 */
export interface ConnectScreen {
  show: () => void;
  hide: () => void;
  isOpen: () => boolean;
  /** Status or problem line under the choices ('' clears it) */
  setNote: (text: string) => void;
  /** Turn connecting off, e.g. when there's no Spotify Client ID */
  setConnectEnabled: (enabled: boolean) => void;
  /** Where the controller's cursor starts */
  first: () => HTMLElement;
}

export function createConnectScreen(parent: Element, actions: { onConnect: () => void; onSkip: () => void }): ConnectScreen {
  const ui = createMenuButtons(parent, 'Connect Spotify', (place) => {
    const at = connectLayout();
    place(connect, at.connect);
    place(skip, at.skip);
    place(go, at.go);
    place(back, at.back);
  });
  const connect = ui.button('Connect Spotify', actions.onConnect);
  const skip = ui.button('Play in-game music', actions.onSkip);
  const go = ui.button('Connect Spotify', actions.onConnect);
  const back = ui.button('Play in-game music', actions.onSkip);

  return {
    show: ui.show,
    hide: ui.hide,
    isOpen: ui.isOpen,
    setNote: (text) => {
      connectView.note = text;
    },
    setConnectEnabled: (enabled) => {
      connectView.canConnect = enabled;
      connect.disabled = go.disabled = !enabled;
    },
    first: () => (connect.disabled ? skip : connect),
  };
}
