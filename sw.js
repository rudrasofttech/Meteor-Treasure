// IMPORTANT: change CACHE_NAME (v2 -> v3 ...) every time you upload a new version,
// otherwise players keep getting the old cached files.
const CACHE_NAME = 'meteor-treasure-v3';

// Every file the game needs to run offline. Names must match the real files exactly,
// including capital letters (web servers are case-sensitive).
const ASSETS = [
    './',
    'index.html',
    'manifest.json',
    'privacy.html',
    'js/main.js',
    'js/phaser.min.js',
    // Images
    'images/Splash-Screen.jpg',
    'images/sky-day.jpg',
    'images/sky-night.jpg',
    'images/rover.png',
    'images/rover-explode-right.png',
    'images/rover-explode-left.png',
    'images/Efx_Explosion_v02.png',
    'images/Sprites_BlueGem_42x50.png',
    'images/redgem-sprite.png',
    'images/Meteor_Sprites.png',
    'images/Ground_1366x768.png',
    'images/dirtlayer.png',
    'images/score-panel.png',
    'images/Popup.png',
    'images/left.png',
    'images/right.png',
    'images/pause.png',
    'images/play.png',
    'images/fullvolume.png',
    'images/novolume.png',
    'images/favicon.ico',
    'images/icon2.png',
    'images/icon-192.png',
    'images/icon-512.png',
    'images/icon-maskable-512.png',
    'images/apple-touch-icon.png',
    // Sounds
    'sound/Rover moving new 3.mp3',
    'sound/Sci Fi theme 4.mp3',
    'sound/Game ending.mp3',
    'sound/Gem Collecting 3.mp3',
    'sound/Explosion 2.mp3',
    'sound/Start button.mp3'
];

// On install, cache all assets
self.addEventListener('install', function (event) {
    event.waitUntil(
        caches.open(CACHE_NAME).then(function (cache) {
            return cache.addAll(ASSETS);
        })
    );
    self.skipWaiting();
});

// On activate, remove old caches
self.addEventListener('activate', function (event) {
    event.waitUntil(
        caches.keys().then(function (keys) {
            return Promise.all(
                keys
                    .filter(function (k) { return k !== CACHE_NAME; })
                    .map(function (k) { return caches.delete(k); })
            );
        }).then(function () { return self.clients.claim(); })
    );
});

// Cache-first: serve from cache, fall back to network.
// If offline and the page itself isn't cached, fall back to the cached index.html.
self.addEventListener('fetch', function (event) {
    if (event.request.method !== 'GET') return;
    event.respondWith(
        caches.match(event.request, { ignoreSearch: true }).then(function (cached) {
            if (cached) {
                return cached;
            }
            return fetch(event.request).catch(function () {
                if (event.request.mode === 'navigate') {
                    return caches.match('index.html');
                }
            });
        })
    );
});
