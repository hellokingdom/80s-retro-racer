/**
 * Installable app: registers the service worker (pwa/serviceWorker.js, built to sw.js) and
 * shows a banner when a new version has been pushed.
 *
 * The browser checks for a new sw.js when the game opens; this also checks every
 * UPDATE_CHECK_MS, when the app comes back to the front and when the network comes back. A
 * new version downloads in the background and waits; the banner's RELOAD button switches
 * to it and reloads. Nothing changes mid-race unless you tap it.
 *
 * Production builds only: in dev, Vite serves files as they change and a cache would get in
 * the way.
 */
const UPDATE_CHECK_MS = 10 * 60 * 1000;

function showUpdateBanner(worker: ServiceWorker): void {
  if (document.getElementById('update-banner')) return;
  const banner = document.createElement('div');
  banner.id = 'update-banner';
  banner.setAttribute('role', 'status');
  const text = document.createElement('span');
  text.textContent = 'NEW VERSION READY';
  const reload = document.createElement('button');
  reload.type = 'button';
  reload.textContent = 'RELOAD';
  const later = document.createElement('button');
  later.type = 'button';
  later.className = 'update-later';
  later.textContent = 'LATER';
  later.setAttribute('aria-label', 'Update later');
  banner.append(text, reload, later);
  document.body.appendChild(banner);

  reload.addEventListener('click', () => {
    reload.disabled = true;
    reload.textContent = 'UPDATING…';
    worker.postMessage('SKIP_WAITING');
    // If the new version can't take over (it failed), reload anyway after a moment
    setTimeout(() => location.reload(), 3000);
  });
  // The banner comes back next time the app is opened or another update is found
  later.addEventListener('click', () => banner.remove());
}

async function register(): Promise<void> {
  const registration = await navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' });

  // Once the new version has taken over, load the page from it
  let reloading = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (reloading) return;
    reloading = true;
    location.reload();
  });

  // Only an update needs the banner: on the very first install nothing is running yet
  const offer = (worker: ServiceWorker | null): void => {
    if (worker && navigator.serviceWorker.controller) showUpdateBanner(worker);
  };
  offer(registration.waiting);
  registration.addEventListener('updatefound', () => {
    const installing = registration.installing;
    installing?.addEventListener('statechange', () => {
      if (installing.state === 'installed') offer(installing);
    });
  });

  const check = (): void => {
    if (navigator.onLine) registration.update().catch(() => {});
  };
  setInterval(check, UPDATE_CHECK_MS);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') check();
  });
  window.addEventListener('online', check);
}

if (import.meta.env.PROD && 'serviceWorker' in navigator && window.isSecureContext) {
  window.addEventListener('load', () => {
    register().catch((err) => console.warn('Service worker not registered:', err));
  });
}
