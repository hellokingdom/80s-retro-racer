import { createMenuButtons } from './menu/menuButtons';
import { routeScreenLayout } from './menu/routeScreen';

/** ROUTE MAP's controls, over what menu/routeScreen.ts draws: pressing the map or START carries on, MENU goes back */
export function createRouteScreen(parent: Element, actions: { onGo: () => void; onBack: () => void }): { sync: (open: boolean) => void } {
  const ui = createMenuButtons(parent, 'Route map', (place) => {
    const at = routeScreenLayout();
    place(map, at.map);
    place(goBtn, at.go);
    place(backBtn, at.back);
  });
  const map = ui.swipeArea(() => {}, actions.onGo);
  const goBtn = ui.button('Carry on', actions.onGo);
  const backBtn = ui.button('Back to main menu', actions.onBack);
  return {
    sync: (open) => {
      if (open === ui.isOpen()) return;
      if (open) ui.show();
      else ui.hide();
    },
  };
}
