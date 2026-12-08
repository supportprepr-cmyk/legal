'use strict';
// 電波がなくても遊べるように、最初に開いたときにファイルを端末へしまっておく。
// ゲームを直して公開し直すときは、VERSION の数字を1つ上げること（上げないと古いまま）。
const VERSION = 'haimachi-v12';
// 絵画の一覧（paint.js の PAINT）。絵画の絵もしまう
importScripts('paint.js');
const FILES = [
  './',
  'index.html',
  'style.css',
  'data.js',
  'game.js',
  'art.js',
  'bgm.js',
  'paint.js',
  'bgm/title.mp3',
  'bgm/town.mp3',
  'bgm/field.mp3',
  'bgm/boss.mp3',
  'bgm/end.mp3',
  'manifest.webmanifest',
  'icon-180.png',
  'icon-192.png',
  'icon-512.png',
  ...PAINT.files(),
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

// 曲（mp3）は、ブラウザが「何バイト目から何バイト目まで」と区切って取りに来る。
// しまってある全体から、その部分だけを切り出して返す（そうしないと iPhone で鳴らない）
async function ranged(req, range) {
  const hit = await caches.match(req.url, { ignoreSearch: true });
  if (!hit) return fetch(req);
  const buf = await hit.arrayBuffer(), size = buf.byteLength;
  const m = /bytes=(\d*)-(\d*)/.exec(range) || [];
  let start = m[1] ? +m[1] : 0, end = m[2] ? +m[2] : size - 1;
  if (!m[1] && m[2]) { start = size - +m[2]; end = size - 1; }
  end = Math.min(end, size - 1);
  return new Response(buf.slice(start, end + 1), {
    status: 206,
    statusText: 'Partial Content',
    headers: { 'Content-Type': 'audio/mpeg', 'Content-Range': `bytes ${start}-${end}/${size}`, 'Content-Length': String(end - start + 1), 'Accept-Ranges': 'bytes' },
  });
}

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const range = event.request.headers.get('range');
  if (range) { event.respondWith(ranged(event.request, range)); return; }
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
