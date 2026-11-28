const CACHE = 'koniki-v4';
const FILES = [
  './', './index.html', './manifest.json', './icon.svg',
  './src/main.js', './src/util.js', './src/i18n.js', './src/config.js', './src/view.js', './src/input.js',
  './src/track.js', './src/horse.js', './src/physics.js', './src/horseRender.js', './src/ai.js',
  './src/race.js', './src/world.js', './src/parallax.js', './src/scenery.js',
  './src/obstaclesRender.js', './src/particles.js', './src/audio.js', './src/ribbons.js',
  './src/hud.js', './src/camera.js', './src/screens.js',
  './src/tracks/index.js', './src/tracks/spring.js', './src/tracks/summer.js',
  './src/tracks/autumn.js', './src/tracks/winter.js',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  e.respondWith(
    fetch(e.request)
      .then((r) => {
        const copy = r.clone();
        caches.open(CACHE).then((c) => c.put(e.request, copy));
        return r;
      })
      .catch(() => caches.match(e.request))
  );
});
