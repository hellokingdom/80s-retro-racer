import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import type { Plugin, ResolvedConfig } from 'vite';

/** Built files the installed game doesn't need: the asset gallery is a dev tool */
const SKIP = [/^gallery\.html$/, /^assets\/gallery-/, /\.map$/, /^sw\.js$/];

function listFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? listFiles(path) : [path];
  });
}

/**
 * Writes dist/sw.js after a production build: pwa/serviceWorker.js with the list of every
 * built file to cache, and a version made from their contents. Any change to the game
 * changes sw.js, which is how installed copies find out there's an update.
 */
export function serviceWorker(): Plugin {
  let config: ResolvedConfig;
  return {
    name: 'beat-racer-service-worker',
    apply: 'build',
    configResolved(resolved) {
      config = resolved;
    },
    closeBundle() {
      const outDir = resolve(config.root, config.build.outDir);
      const files = listFiles(outDir)
        .map((path) => relative(outDir, path).split(sep).join('/'))
        .filter((path) => !SKIP.some((re) => re.test(path)))
        .sort();
      const hash = createHash('sha256');
      for (const path of files) hash.update(path).update(readFileSync(join(outDir, path)));
      const version = hash.digest('hex').slice(0, 12);
      const template = readFileSync(resolve(config.root, 'pwa/serviceWorker.js'), 'utf8');
      const sw = template
        .replace("'__VERSION__'", JSON.stringify(version))
        .replace('__PRECACHE__', JSON.stringify(files.map((path) => `./${path}`), null, 2));
      writeFileSync(join(outDir, 'sw.js'), sw);
      config.logger.info(`sw.js: version ${version}, ${files.length} files cached`);
    },
  };
}
