import { createHash } from 'node:crypto';
import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';

/** Writes a small service worker that knows every file of this build, so the game also opens without a network. */
const offline = (): Plugin => ({
  name: 'offline',
  apply: 'build',
  enforce: 'post',
  generateBundle(_, bundle) {
    const files = ['./', './manifest.webmanifest', './icon-192.png', './icon-512.png', ...Object.keys(bundle).filter((f) => f !== 'index.html').map((f) => `./${f}`)];
    const page = bundle['index.html'], id = createHash('sha256').update(files.join()).update(page?.type === 'asset' ? page.source : '').digest('hex').slice(0, 10);
    this.emitFile({ type: 'asset', fileName: 'sw.js', source: `const CACHE = 'lantern-vigil-${id}', FILES = ${JSON.stringify(files)};
addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => skipWaiting())));
addEventListener('activate', (e) => e.waitUntil(caches.keys().then((all) => Promise.all(all.filter((k) => k.startsWith('lantern-vigil-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => clients.claim())));
addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  // The page comes from the network while there is one, so a new version is seen at once. Everything else has its version in its name.
  e.respondWith(e.request.mode === 'navigate' ? fetch(e.request).catch(() => caches.match('./')) : caches.match(e.request).then((r) => r ?? fetch(e.request)));
});
` });
  },
});

export default defineConfig({
  // Relative, so the build runs from any folder or sub-path.
  base: './',
  build: { target: 'es2022', chunkSizeWarningLimit: 1600 },
  plugins: [offline()],
  server: { port: 5199, strictPort: true },
  test: { environment: 'node', testTimeout: 180_000 },
});
