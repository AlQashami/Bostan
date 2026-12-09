const CACHE_NAME = 'bostan-cache-v3';
const APP_SHELL = ['./', './index.html'];

self.addEventListener('install', function(event){
  event.waitUntil(
    caches.open(CACHE_NAME).then(function(cache){ return cache.addAll(APP_SHELL.map(function(u){ return new Request(u, {cache:'reload'}); })); })
  );
  self.skipWaiting();
});

self.addEventListener('activate', function(event){
  event.waitUntil(
    caches.keys().then(function(keys){
      return Promise.all(keys.filter(function(k){ return k !== CACHE_NAME; }).map(function(k){ return caches.delete(k); }));
    })
  );
  self.clients.claim();
});

// صفحة التطبيق: من الشبكة أولًا (لتظهر التحديثات فورًا)، ومن النسخة المحفوظة عند انقطاع الإنترنت.
// باقي الملفات (خطوط، مكتبات): من النسخة المحفوظة أولًا مع تحديثها في الخلفية.
self.addEventListener('fetch', function(event){
  const req = event.request;
  if(req.method !== 'GET') return;
  const isPage = req.mode === 'navigate' || (new URL(req.url).origin === self.location.origin && /\/(index\.html)?$/.test(new URL(req.url).pathname));
  if(isPage){
    event.respondWith(
      // no-cache: يتحقق من GitHub كل مرة بدل الاعتماد على نسخة المتصفح المحفوظة (١٠ دقائق)
      fetch(req.url, {cache:'no-cache', credentials:'same-origin'}).then(function(res){
        const copy = res.clone();
        caches.open(CACHE_NAME).then(function(cache){ cache.put(req, copy); });
        return res;
      }).catch(function(){
        return caches.match(req).then(function(c){ return c || caches.match('./index.html'); });
      })
    );
    return;
  }
  event.respondWith(
    caches.match(req).then(function(cached){
      const fetchPromise = fetch(req).then(function(networkResponse){
        if(networkResponse && networkResponse.ok){
          const copy = networkResponse.clone();
          caches.open(CACHE_NAME).then(function(cache){ cache.put(req, copy); });
        }
        return networkResponse;
      }).catch(function(){ return cached; });
      return cached || fetchPromise;
    })
  );
});
