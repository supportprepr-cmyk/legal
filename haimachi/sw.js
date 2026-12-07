'use strict';
// 電波がなくても遊べるように、最初に開いたときにファイルを端末へしまっておく。
// ゲームを直して公開し直すときは、VERSION の数字を1つ上げること（上げないと古いまま）。
const VERSION = 'haimachi-v6-1';
const FILES = [
  './',
  'index.html',
  'style.css',
  'data.js',
  'game.js',
  'manifest.webmanifest',
  'icon-180.png',
  'icon-192.png',
  'icon-512.png',
];

self.addEventListener('install', (event) => {
  // 'reload'：ブラウザの古い控えを使わず、必ず新しいファイルを取りに行く
  event.waitUntil(caches.open(VERSION).then((cache) => cache.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  event.respondWith(
    caches.match(event.request, { ignoreSearch: true }).then((hit) => {
      if (hit) return hit;
      return fetch(event.request).catch(() => {
        if (event.request.mode === 'navigate') return caches.match('index.html');
        return Response.error();
      });
    }),
  );
});
