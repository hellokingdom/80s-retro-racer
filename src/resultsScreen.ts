import { createMenuButtons } from './menu/menuButtons';
import { resultsLayout } from './menu/results';

/** The results' controls, over what menu/results.ts draws: tapping them hurries them along, then race again or go back */
export function createResultsScreen(parent: Element, actions: { onHurry: () => void; onGo: () => void; onBack: () => void }): { sync: (open: boolean) => void } {
  const ui = createMenuButtons(parent, 'Results', (place) => {
    const at = resultsLayout();
    place(all, at.all);
    place(goBtn, at.go);
    place(backBtn, at.back);
  });
  const all = ui.swipeArea(() => {}, actions.onHurry);
  const goBtn = ui.button('Race again', actions.onGo);
  const backBtn = ui.button('Back', actions.onBack);
  return {
    sync: (open) => {
      if (open === ui.isOpen()) return;
      if (open) ui.show();
      else ui.hide();
    },
  };
}
