/* Service Worker: macht VerbaGo installierbar und hebt die Dateien der App auf dem Gerät auf.
   Eigene Dateien kommen immer zuerst frisch aus dem Netz, damit neue Versionen sofort da sind. Der Speicher hilft nur ohne Internet.
   Anmeldung und Lernfortschritt (Firebase) laufen nicht hier durch und brauchen Internet. */
const SPEICHER = 'verbago-2'; // Nummer erhöhen, um den alten Speicher zu löschen
const DATEIEN = ['./', 'app.js', 'vokabeln.js', 'geschichten.js', 'manifest.webmanifest', 'symbole/logo.svg', 'symbole/logo-klein.svg', 'symbole/app-192.png', 'schriften/inter-latin.woff2', 'schriften/space-grotesk-latin.woff2'];
/* Diese Adressen ändern ihren Inhalt nie, deshalb reicht einmal laden */
const FEST = ['https://www.gstatic.com/firebasejs/'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(SPEICHER).then(c => c.addAll(DATEIEN.map(d => new Request(d, { cache:'no-cache' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for(const name of await caches.keys()) if(name.startsWith('verbago-') && name !== SPEICHER) await caches.delete(name);
    await self.clients.claim();
  })());
});

/* Der Speicher kennt jede Datei nur einmal, ohne ?v=… */
const ohneNummer = url => url.origin + url.pathname;
async function frisch(req, url, warte){
  try{
    const antwort = await fetch(req, { cache:'no-cache' });
    if(antwort.ok){ const kopie = antwort.clone(); warte(caches.open(SPEICHER).then(c => c.put(ohneNummer(url), kopie)).catch(() => {})); }
    return antwort;
  }catch(err){
    const alt = await caches.match(ohneNummer(url)) || (req.mode === 'navigate' && await caches.match('./'));
    if(alt) return alt;
    throw err;
  }
}
async function einmal(req, warte){
  const da = await caches.match(req);
  if(da) return da;
  const antwort = await fetch(req);
  if(antwort.ok || antwort.type === 'opaque'){ const kopie = antwort.clone(); warte(caches.open(SPEICHER).then(c => c.put(req, kopie)).catch(() => {})); }
  return antwort;
}
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url), warte = p => e.waitUntil(p);
  if(req.method !== 'GET') return;
  if(req.url.startsWith(self.registration.scope)) e.respondWith(frisch(req, url, warte));
  else if(FEST.some(f => req.url.startsWith(f))) e.respondWith(einmal(req, warte));
});

/* ERINNERUNG AN DIE TAGESSERIE: Der Text kommt fertig vom Versand (.github/erinnerung/senden.mjs) */
self.addEventListener('push', e => {
  let n = {}; try{ n = e.data.json(); }catch(err){ /* ohne Text */ }
  e.waitUntil(self.registration.showNotification(n.titel || 'VerbaGo', { body:n.text || '', lang:n.sprache || 'de', icon:'symbole/app-192.png', tag:'tagesserie' }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil((async () => {
    const offen = (await self.clients.matchAll({ type:'window' })).find(c => c.url.startsWith(self.registration.scope));
    return offen ? offen.focus() : self.clients.openWindow('./');
  })());
});
