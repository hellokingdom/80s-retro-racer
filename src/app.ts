/**
 * The store app (Capacitor, built with `--mode app`). It's the same game with its own
 * soundtrack only: Spotify's rules don't allow games, so it's switched off here (see .env.app)
 * and its buttons and settings are left out.
 */
export const IS_APP = import.meta.env.MODE === 'app';

/** Debug builds of the app only: plays the game from `pnpm app:dev` on the Mac (see DevServer.java) */
interface DevSwitch {
  isOn: () => boolean;
  /** Restarts the game from the Mac, or from the copy in the app */
  setOn: (on: boolean) => void;
}

export const devSwitch: DevSwitch | undefined = IS_APP
  ? (window as unknown as { BeatRacerDev?: DevSwitch }).BeatRacerDev
  : undefined;

/** Android's back button: `onBack` says whether the game used it, otherwise the app steps aside */
export async function setUpApp(onBack: () => boolean, onHide: () => void): Promise<void> {
  if (!IS_APP) return;
  document.documentElement.classList.add('app');
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) onHide();
  });
  const { App } = await import('@capacitor/app');
  await App.addListener('backButton', () => {
    if (!onBack()) void App.minimizeApp();
  });
}
