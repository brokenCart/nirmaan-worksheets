import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite';

/** Writes sw.js, which stores every built file so the app opens offline after the first visit. */
function offline(): Plugin {
  return {
    name: 'offline',
    apply: 'build',
    generateBundle(_, bundle) {
      const copied = readdirSync('public', { recursive: true, withFileTypes: true })
        // Neither the licences nor the picture for messages is needed offline.
        .filter((f) => f.isFile() && !f.name.startsWith('OFL') && f.name !== 'preview.png')
        .map((f) => `${f.parentPath}/${f.name}`.replace(/^public\//, ''));
      const files = ['./', ...new Set([...Object.keys(bundle), ...copied])];
      const hash = createHash('sha256');
      for (const [name, item] of Object.entries(bundle)) hash.update(name).update(item.type === 'chunk' ? item.code : item.source);
      // Their names stay the same when their content changes, so the content counts too.
      for (const name of copied) hash.update(name).update(readFileSync(`public/${name}`));
      hash.update(readFileSync('index.html'));
      this.emitFile({
        type: 'asset',
        fileName: 'sw.js',
        source: `const CACHE = 'nirmaan-worksheets-${hash.digest('hex').slice(0, 12)}';
const FILES = ${JSON.stringify(files)};
self.addEventListener('install', (e) => e.waitUntil(
  caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(
  caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith('nirmaan-worksheets-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true, ignoreVary: true }).then((hit) => hit || fetch(e.request).catch(async (error) => {
    const page = e.request.mode === 'navigate' && await caches.match('./');
    if (page) return page;
    throw error;
  })));
});
`,
      });
    },
  };
}

// Relative paths, so it works from any folder on any static host.
export default defineConfig({ base: './', plugins: [offline()], build: { target: 'es2020', assetsInlineLimit: 0 } });
