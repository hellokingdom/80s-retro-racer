/**
 * Installable app & reliable update detector:
 * - Registers the service worker (pwa/serviceWorker.js, built to sw.js).
 * - Checks BOTH `registration.update()` AND a cache-busted live fetch of `./version.json`
 *   on startup, every 60s, on tab/window focus, and when coming back online.
 * - Shows a banner with the new commit ID (`NEW VERSION READY · ABC1234`) when a newer deploy
 *   is live. Clicking RELOAD activates the new worker (or clears stale caches if the SW was
 *   delayed/cached by iOS/CDN) and reloads cleanly into the new build.
 */
import { IS_APP } from './app';

const UPDATE_CHECK_MS = 60 * 1000;

interface RemoteVersion {
  commit?: string;
  build?: string;
}

let activeRegistration: ServiceWorkerRegistration | null = null;
let waitingWorker: ServiceWorker | null = null;
let dismissedBuild: string | null = null;
let reloading = false;

async function forceCleanReload(): Promise<void> {
  if (reloading) return;
  reloading = true;

  // Prefer activating a waiting service worker cleanly
  const target = waitingWorker ?? activeRegistration?.waiting ?? null;
  if (target) {
    target.postMessage('SKIP_WAITING');
    setTimeout(() => location.reload(), 2000);
    return;
  }

  // Fallback when version.json spotted a new deploy before SW finished (e.g. Safari/CDN SW cache):
  // purge old precaches and update/unregister the stale SW so the reload fetches the fresh build.
  try {
    if ('caches' in window) {
      const keys = await caches.keys();
      await Promise.all(keys.filter((k) => k.startsWith('beat-racer-')).map((k) => caches.delete(k)));
    }
    if (activeRegistration) {
      await activeRegistration.update().catch(() => {});
      if (activeRegistration.waiting) {
        activeRegistration.waiting.postMessage('SKIP_WAITING');
        setTimeout(() => location.reload(), 1500);
        return;
      }
      await activeRegistration.unregister().catch(() => {});
    }
  } catch {
    // Reload regardless
  }
  location.reload();
}

function showUpdateBanner(remoteCommit?: string, remoteBuild?: string): void {
  if (remoteBuild && dismissedBuild === remoteBuild) return;
  const label = remoteCommit
    ? `NEW VERSION READY · ${remoteCommit.toUpperCase()}`
    : 'NEW VERSION READY';

  const existing = document.getElementById('update-banner');
  if (existing) {
    const span = existing.querySelector('span');
    if (span && remoteCommit) span.textContent = label;
    return;
  }

  const banner = document.createElement('div');
  banner.id = 'update-banner';
  banner.setAttribute('role', 'status');
  const text = document.createElement('span');
  text.textContent = label;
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
    void forceCleanReload();
  });
  later.addEventListener('click', () => {
    dismissedBuild = remoteBuild ?? 'sw';
    banner.remove();
  });
}

async function checkRemoteVersion(): Promise<void> {
  if (!navigator.onLine) return;
  try {
    const res = await fetch(`./version.json?t=${Date.now()}`, { cache: 'no-store' });
    if (!res.ok) return;
    const data = (await res.json()) as RemoteVersion;
    if (data.build && data.build !== __APP_BUILD__) {
      // Nudge the SW to fetch the new sw.js right away too, and surface the banner immediately
      void activeRegistration?.update().catch(() => {});
      showUpdateBanner(data.commit, data.build);
    }
  } catch {
    // Offline or transient error: try again on next check
  }
}

async function register(): Promise<void> {
  if ('serviceWorker' in navigator && window.isSecureContext) {
    const registration = await navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' });
    activeRegistration = registration;

    // Once the new version takes over, reload the page into it. (On a first visit the worker takes
    // over a page that's already the newest: reloading then would make the game load twice)
    let controlled = Boolean(navigator.serviceWorker.controller);
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      const first = !controlled;
      controlled = true;
      if (first || reloading) return;
      reloading = true;
      location.reload();
    });

    const offer = (worker: ServiceWorker | null): void => {
      if (worker && navigator.serviceWorker.controller) {
        waitingWorker = worker;
        showUpdateBanner();
        // Also fetch version.json so the banner displays the new commit ID
        void checkRemoteVersion();
      }
    };

    const watchInstalling = (worker: ServiceWorker | null): void => {
      if (!worker) return;
      worker.addEventListener('statechange', () => {
        if (worker.state === 'installed') offer(worker);
      });
    };

    offer(registration.waiting);
    watchInstalling(registration.installing);
    registration.addEventListener('updatefound', () => {
      watchInstalling(registration.installing);
    });
  }

  let checking = false;
  const check = (): void => {
    if (checking || !navigator.onLine) return;
    checking = true;
    const swCheck = activeRegistration ? activeRegistration.update().catch(() => {}) : Promise.resolve();
    void Promise.all([swCheck, checkRemoteVersion()]).finally(() => {
      checking = false;
    });
  };

  // Check immediately on load, periodically, and whenever the user returns to the app
  check();
  setInterval(check, UPDATE_CHECK_MS);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') check();
  });
  window.addEventListener('focus', check);
  window.addEventListener('online', check);
}

// (The store app is updated by the store)
if (import.meta.env.PROD && !IS_APP) {
  window.addEventListener('load', () => {
    register().catch((err) => console.warn('Update check not initialized:', err));
  });
}
