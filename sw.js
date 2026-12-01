// sw.js – gör att spelet fungerar utan internet (bara när det ligger på en https-adress).
const NAMN = 'superfotboll-3';
const FILER = ['./', 'index.html', '3d.js', '2d.html', 'manifest.json', 'ikon-180.png', 'ikon-192.png', 'ikon-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(NAMN).then(c => c.addAll(FILER))));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n !== NAMN).map(n => caches.delete(n))))));
self.addEventListener('fetch', e => e.respondWith(
  fetch(e.request).then(svar => { const kopia = svar.clone(); caches.open(NAMN).then(c => c.put(e.request, kopia)); return svar; })
    .catch(() => caches.match(e.request))
));
