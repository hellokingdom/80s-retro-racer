import { execSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import type { Plugin, ResolvedConfig } from 'vite';

/** Built files the installed game doesn't need (or must always fetch fresh from network). Course select's films: offline, their stills show */
const SKIP = [/\.mp4$/, /^gallery\.html$/, /^assets\/gallery-/, /\.map$/, /^sw\.js$/, /^version\.json$/];

function listFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? listFiles(path) : [path];
  });
}

function resolveCommitHash(): string {
  const envSha =
    process.env.GITHUB_SHA ??
    process.env.COMMIT_REF ??
    process.env.VERCEL_GIT_COMMIT_SHA ??
    process.env.CF_PAGES_COMMIT_SHA;
  if (envSha && envSha.trim().length >= 7) {
    return envSha.trim().slice(0, 7);
  }
  try {
    return execSync('git rev-parse --short=7 HEAD', { stdio: ['ignore', 'pipe', 'ignore'] })
      .toString('utf8')
      .trim()
      .slice(0, 7);
  } catch {
    return 'local';
  }
}

/**
 * Injects `__APP_COMMIT__` and `__APP_BUILD__` into the app, and after a production build
 * writes both `dist/version.json` (never precached, used for reliable live update polling)
 * and `dist/sw.js` (precaches all game assets with a content + build hash).
 */
export function serviceWorker(): Plugin {
  let config: ResolvedConfig;
  const commit = resolveCommitHash();
  const buildId = `${commit}-${Date.now().toString(36)}`;

  return {
    name: 'beat-racer-service-worker',
    config() {
      return {
        define: {
          __APP_COMMIT__: JSON.stringify(commit),
          __APP_BUILD__: JSON.stringify(buildId),
        },
      };
    },
    configResolved(resolved) {
      config = resolved;
    },
    closeBundle() {
      // (The store app doesn't need a service worker)
      if (config.command !== 'build' || config.mode === 'app') return;
      const outDir = resolve(config.root, config.build.outDir);
      const files = listFiles(outDir)
        .map((path) => relative(outDir, path).split(sep).join('/'))
        .filter((path) => !SKIP.some((re) => re.test(path)))
        .sort();
      const hash = createHash('sha256');
      hash.update(buildId);
      for (const path of files) hash.update(path).update(readFileSync(join(outDir, path)));
      const version = hash.digest('hex').slice(0, 12);

      // Uncached version manifest polled by src/pwa.ts to spot new deploys reliably
      writeFileSync(
        join(outDir, 'version.json'),
        JSON.stringify({ commit, build: buildId, swVersion: version }),
      );

      const template = readFileSync(resolve(config.root, 'pwa/serviceWorker.js'), 'utf8');
      const sw = template
        .replace("'__VERSION__'", JSON.stringify(version))
        .replace('__PRECACHE__', JSON.stringify(files.map((path) => `./${path}`), null, 2));
      writeFileSync(join(outDir, 'sw.js'), sw);
      config.logger.info(`sw.js: version ${version} (commit ${commit}), ${files.length} files cached`);
    },
  };
}
