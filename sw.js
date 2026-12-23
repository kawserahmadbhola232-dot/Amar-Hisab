/* আমার হিসাব: অফলাইনে চালানোর জন্য service worker.
   অ্যাপের ফাইল বদলালে নিচের VERSION সংখ্যা বাড়িয়ে আবার ডিপ্লয় করুন। */
var VERSION = 'v1';
var CACHE = 'amar-hisab-' + VERSION;
var FILES = ['./', 'index.html', 'app.js', 'manifest.json', 'icon-192.png', 'icon-512.png'];

self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(CACHE).then(function (c) {
      return Promise.all(FILES.map(function (f) {
        return fetch(f, {cache: 'reload'}).then(function (r) {
          if (!r.ok) throw new Error(f);
          return c.put(f, r);
        });
      }));
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) { return k.indexOf('amar-hisab-') === 0 && k !== CACHE; })
        .map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

// ক্যাশ থেকে সাথে সাথে দেখায়, নেট থাকলে পেছনে নতুন কপি এনে রাখে।
// Firebase-এর নিজস্ব অনুরোধ (অন্য ডোমেইন) এখানে ধরা হয় না।
self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.indexOf('/__/') === 0) return; // Firebase Hosting-এর /__/auth ইত্যাদি

  e.respondWith(
    caches.open(CACHE).then(function (cache) {
      return cache.match(req, {ignoreSearch: true}).then(function (hit) {
        var net = fetch(req, {cache: 'no-cache'}).then(function (res) {
          if (res && res.ok) cache.put(req, res.clone());
          return res;
        }).catch(function () { return null; });
        if (hit) { e.waitUntil(net); return hit; }
        return net.then(function (res) {
          if (res) return res;
          if (req.mode === 'navigate') return cache.match('index.html');
          return new Response('', {status: 504, statusText: 'offline'});
        });
      });
    })
  );
});
