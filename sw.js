// Hatır Sor – service worker: çevrimdışı çalışma + günlük hatırlatma bildirimi
const SURUM = 'hatirsor-v9';
const KABUK = ['./', './index.html', './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png', './icons/badge-96.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(SURUM).then(c => c.addAll(KABUK)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== SURUM && k !== 'hs-data').map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
// Önce ağ, olmazsa önbellek: güncellemeler hemen gelir, internet yokken de açılır
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return;
  e.respondWith(fetch(r).then(res => {
    const kopya = res.clone();
    caches.open(SURUM).then(c => c.put(r, kopya));
    return res;
  }).catch(() => caches.match(r, { ignoreSearch: true }).then(m => m || caches.match('./index.html'))));
});

// ---- Günlük özet ----
const gunBasi = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };
const parse = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const fark = (a, b) => Math.round((a - b) / 864e5);
const iso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');

function ozet(K) {
  const T = gunBasi(), kutla = [], ara = [];
  const bugunMu = s => { if (!s) return false; const o = parse(s); return o.getMonth() === T.getMonth() && o.getDate() === T.getDate(); };
  for (const k of K) {
    if (bugunMu(k.bday)) kutla.push(k.name + ' (doğum günü)');
    if (bugunMu(k.anniv)) kutla.push(k.name + ' (evlilik yıldönümü)');
    if (!k.every) continue;
    const h0 = k.hist && k.hist[0]; const son = h0 ? parse(typeof h0 === 'string' ? h0 : h0.t.slice(0, 10)) : null;
    const kalan = son ? fark(new Date(son.getFullYear(), son.getMonth(), son.getDate() + k.every), T) : 0;
    if (kalan <= 0) ara.push(k.name);
  }
  return { kutla, ara };
}

async function bildirimGoster(zorla) {
  const c = await caches.open('hs-data');
  const r = await c.match('data.json'); if (!r) return;
  const K = await r.json();
  const bugun = iso(gunBasi());
  const son = await c.match('son-bildirim');
  if (!zorla && son && (await son.text()) === bugun) return;
  const { kutla, ara } = ozet(K);
  if (!kutla.length && !ara.length && !zorla) return;
  const satir = [];
  if (!kutla.length && !ara.length) satir.push('Bugün aranması gereken kimse yok. Hatırlatmalar burada görünecek.');
  if (kutla.length) satir.push('Bugün: ' + kutla.join(', '));
  if (ara.length) satir.push('Arama sırası: ' + ara.slice(0, 4).join(', ') + (ara.length > 4 ? ' ve ' + (ara.length - 4) + ' kişi daha' : ''));
  await self.registration.showNotification('Hatır Sor', {
    body: satir.join('\n'), icon: './icons/icon-192.png', badge: './icons/badge-96.png', tag: 'gunluk', renotify: true
  });
  await c.put('son-bildirim', new Response(bugun));
}

// Sunucudan gelen sabah bildirimi (içeriksiz): özeti telefondaki kayıtlı veriden çıkarır, her zaman bir bildirim gösterir
self.addEventListener('push', e => {
  e.waitUntil((async () => {
    let govde = 'Bugün hatırını soracakların var. Açıp bakmak ister misin?';
    try {
      const c = await caches.open('hs-data'); const r = await c.match('data.json');
      if (r) { const { kutla, ara } = ozet(await r.json()); const s = [];
        if (kutla.length) s.push('Bugün: ' + kutla.join(', '));
        if (ara.length) s.push('Arama sırası: ' + ara.slice(0, 4).join(', ') + (ara.length > 4 ? ' ve ' + (ara.length - 4) + ' kişi daha' : ''));
        if (s.length) govde = s.join('\n');
        await c.put('son-bildirim', new Response(iso(gunBasi()))); }
    } catch (_) {}
    await self.registration.showNotification('Hatır Sor', { body: govde, icon: './icons/icon-192.png', badge: './icons/badge-96.png', tag: 'gunluk', renotify: true });
  })());
});
self.addEventListener('periodicsync', e => { if (e.tag === 'hatirsor-gunluk') e.waitUntil(bildirimGoster(false)); });
self.addEventListener('message', e => { if (e.data === 'bildir') e.waitUntil(bildirimGoster(false)); if (e.data === 'deneme') e.waitUntil(bildirimGoster(true)); });
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(ws => ws.length ? ws[0].focus() : self.clients.openWindow('./')));
});
