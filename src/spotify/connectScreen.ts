import musicSelectBgUrl from '../assets/musicSelectBg.webp';

/**
 * CONNECT SPOTIFY screen, shown over the game screen before music select when Spotify
 * isn't signed in yet (or needs the newer permissions). Connect, or race without music.
 */
export interface ConnectScreen {
  show: () => void;
  hide: () => void;
  isOpen: () => boolean;
  /** Status or problem line under the buttons ('' clears it) */
  setNote: (text: string) => void;
  /** Turn the connect button off, e.g. when there's no Spotify Client ID */
  setConnectEnabled: (enabled: boolean) => void;
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, text?: string): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  node.className = className;
  if (text) node.textContent = text;
  return node;
}

export function createConnectScreen(
  parent: Element,
  actions: { onConnect: () => void; onSkip: () => void },
): ConnectScreen {
  const panel = el('div', 'connect');
  panel.hidden = true;
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-label', 'Connect Spotify');
  panel.style.setProperty('--connect-bg', `url("${musicSelectBgUrl}")`);

  panel.appendChild(el('h2', 'connect-title', 'BEAT RACER'));
  panel.appendChild(el('p', 'connect-text', 'CONNECT SPOTIFY TO RACE TO YOUR OWN MUSIC'));

  const connect = el('button', 'connect-button connect-primary', '♫ CONNECT SPOTIFY');
  connect.type = 'button';
  const skip = el('button', 'connect-button', 'PLAY WITHOUT MUSIC');
  skip.type = 'button';
  const buttons = el('div', 'connect-buttons');
  buttons.append(connect, skip);
  panel.appendChild(buttons);

  const note = el('p', 'connect-note');
  panel.appendChild(note);
  panel.appendChild(el('p', 'connect-keys', 'ENTER CONNECT  •  ESC PLAY WITHOUT MUSIC'));

  connect.addEventListener('click', () => actions.onConnect());
  skip.addEventListener('click', () => actions.onSkip());
  parent.appendChild(panel);

  return {
    show: () => {
      panel.hidden = false;
    },
    hide: () => {
      panel.hidden = true;
    },
    isOpen: () => !panel.hidden,
    setNote: (text) => {
      note.textContent = text;
    },
    setConnectEnabled: (enabled) => {
      connect.disabled = !enabled;
    },
  };
}
