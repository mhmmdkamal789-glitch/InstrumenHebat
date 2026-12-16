/* Service worker: cache shell aplikasi agar bisa dibuka offline.
 * Data sensor tetap butuh koneksi MQTT (WebSocket tidak lewat service worker). */
const VERSION = 'v10';
const SHELL_CACHE = `sensor-cahaya-shell-${VERSION}`;
const RUNTIME_CACHE = `sensor-cahaya-runtime-${VERSION}`;

const SHELL = [
  './',
  './index.html',
  './manifest.json',
  './auth-config.js',
  './vendor/mqtt.min.js',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png',
  './icons/favicon-48.png',
  './icons/logo.svg'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(SHELL_CACHE)
      .then(cache => Promise.all(SHELL.map(u => cache.add(u).catch(() => console.warn('Gagal cache:', u)))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys
        .filter(k => k !== SHELL_CACHE && k !== RUNTIME_CACHE)
        .map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', event => {
  if (event.data === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Halaman: coba jaringan dulu supaya selalu versi terbaru, jatuh ke cache saat offline.
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then(res => {
          const copy = res.clone();
          caches.open(SHELL_CACHE).then(c => c.put('./index.html', copy));
          return res;
        })
        .catch(() => caches.match('./index.html').then(r => r || caches.match('./')))
    );
    return;
  }

  // Konfigurasi password: selalu ambil yang terbaru dulu.
  if (url.origin === self.location.origin && url.pathname.endsWith('/auth-config.js')) {
    event.respondWith(
      fetch(req).then(res => {
        const copy = res.clone();
        caches.open(SHELL_CACHE).then(c => c.put(req, copy));
        return res;
      }).catch(() => caches.match(req))
    );
    return;
  }

  // Aset satu origin dan font Google: tampilkan cache dulu, perbarui di latar belakang.
  const sameOrigin = url.origin === self.location.origin;
  const isFont = url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com';
  if (sameOrigin || isFont) {
    event.respondWith(
      caches.match(req).then(cached => {
        const network = fetch(req)
          .then(res => {
            if (res && (res.ok || res.type === 'opaque')) {
              const copy = res.clone();
              caches.open(sameOrigin ? SHELL_CACHE : RUNTIME_CACHE).then(c => c.put(req, copy));
            }
            return res;
          })
          .catch(() => cached);
        return cached || network;
      })
    );
  }
});
```[cite: 8]

Setelah meng-upload `index.html` dan `sw.js` yang baru, lakukan *hard refresh* (`Ctrl + Shift + R`) di browser agar service worker `v10` aktif[cite: 8]. Bagaimana tampilan statistik dan grafik arus photodioda di dashboard sekarang?