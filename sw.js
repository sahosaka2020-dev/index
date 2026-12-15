// 複式簿記の資産管理：オフラインで起動するためのキャッシュ
var CACHE = "shisan-v1";
var CORE = ["./", "./index.html", "./manifest.json", "./icon-192.png", "./icon-512.png"];

self.addEventListener("install", function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(CORE); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener("activate", function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
function put(req, res) { if (res && res.ok) { var c = res.clone(); caches.open(CACHE).then(function (x) { x.put(req, c); }); } return res; }
self.addEventListener("fetch", function (e) {
  var req = e.request;
  if (req.method !== "GET") return;
  var url = new URL(req.url);
  if (url.origin === self.location.origin) {
    // ページは最新を優先し、つながらないとき（3秒）は保存した版で起動
    e.respondWith(new Promise(function (resolve) {
      var done = false;
      function fallback() {
        if (done) return; done = true;
        caches.match(req, { ignoreSearch: true }).then(function (r) { return r || caches.match("./index.html"); }).then(resolve);
      }
      var t = setTimeout(fallback, 3000);
      fetch(req).then(function (res) {
        put(req, res);
        if (!done) { done = true; clearTimeout(t); resolve(res); }
      }, function () { clearTimeout(t); fallback(); });
    }));
    return;
  }
  if (url.hostname === "www.gstatic.com" && url.pathname.indexOf("/firebasejs/") === 0) {
    // 同期の仕組み（Firebase）も保存して、オフラインでも読み込めるようにする
    e.respondWith(caches.match(req).then(function (r) { return r || fetch(req).then(function (res) { return put(req, res); }); }));
  }
});
