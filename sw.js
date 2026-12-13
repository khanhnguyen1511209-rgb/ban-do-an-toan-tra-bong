/* Service worker tối thiểu: cache vỏ trang + tile đã xem. Không đụng Firebase / Open-Meteo. */
var APP = 'trabong-app-v1', TILES = 'trabong-tiles-v1', MAX_TILES = 400;
var CDN = ['cdnjs.cloudflare.com', 'fonts.googleapis.com', 'fonts.gstatic.com'];
self.addEventListener('install', function (e) { self.skipWaiting(); });
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k !== APP && k !== TILES; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
function trim(name, max) {
  return caches.open(name).then(function (c) {
    return c.keys().then(function (ks) { if (ks.length > max) return c.delete(ks[0]).then(function () { return trim(name, max); }); });
  });
}
function swr(cacheName, req) {                 /* trả bản cache ngay, cập nhật nền */
  return caches.open(cacheName).then(function (c) {
    return c.match(req).then(function (hit) {
      var net = fetch(req).then(function (res) {
        if (res && (res.ok || res.type === 'opaque')) c.put(req, res.clone());
        return res;
      }).catch(function () { return hit; });
      return hit || net;
    });
  });
}
self.addEventListener('fetch', function (e) {
  var r = e.request;
  if (r.method !== 'GET') return;
  var u = new URL(r.url);
  if (u.hostname === 'server.arcgisonline.com') {
    e.respondWith(swr(TILES, r).then(function (res) { trim(TILES, MAX_TILES); return res; }));
  } else if (r.mode === 'navigate' && u.origin === location.origin) {
    e.respondWith(fetch(r).then(function (res) {
      var cp = res.clone(); caches.open(APP).then(function (c) { c.put(r, cp); }); return res;
    }).catch(function () { return caches.match(r).then(function (h) { return h || caches.match(location.origin + u.pathname.replace(/[^/]*$/, '')); }); }));
  } else if (u.origin === location.origin || CDN.indexOf(u.hostname) !== -1) {
    e.respondWith(swr(APP, r));
  }                                            /* còn lại (Firebase, Google APIs, Open-Meteo...) đi thẳng ra mạng */
});
