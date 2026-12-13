const CACHE = 'allam-tax-v14';
const PRECACHE = [
  './', './index.html', './incometax.html', './property.html', './stamp.html', './simplified.html', './penalty.html', './payroll.html', './guides.html', './contact.html', './sources.html',
  './assets/style.css', './assets/fonts.css', './assets/app.js', './assets/payroll-rules.js',
  './manifest.json', './icons/icon-192.png', './icons/icon-512.png',
  './assets/fonts/tajawal-400-arabic.woff2', './assets/fonts/tajawal-400-latin.woff2',
  './assets/fonts/tajawal-500-arabic.woff2', './assets/fonts/tajawal-500-latin.woff2',
  './assets/fonts/tajawal-700-arabic.woff2', './assets/fonts/tajawal-700-latin.woff2'
];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(PRECACHE)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;

  /* صفحات: من الشبكة أولًا، والكاش بديل عند انقطاع الإنترنت فقط.
     السبب: بعض الاستضافات بتحول *.html إلى مسار بدون امتداد، ورد التحويل
     لو اتخزن في الكاش واتقدّم لطلب تنقّل بيفشل (net::ERR_FAILED). */
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req).catch(() => caches.match(req)
        .then((hit) => hit || caches.match(url.pathname.endsWith('/') ? url.pathname + 'index.html' : url.pathname))
        .then((hit) => hit || caches.match(url.pathname.replace(/\.html$/, '') + '.html'))
        .then((hit) => hit || caches.match('./index.html')))
    );
    return;
  }

  /* ملفات ثابتة: من الكاش أولًا، وما بنخزّنش أي رد محوّل. */
  e.respondWith(
    caches.match(req).then((hit) => {
      if (hit) return hit;
      return fetch(req).then((res) => {
        if (res && res.ok && !res.redirected) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy));
        }
        return res;
      });
    })
  );
});
