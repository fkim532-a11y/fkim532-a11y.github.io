'use strict';
/* L'Étoile du Passeur sans Internet. La version est écrite par outils/site/preparer_site.py, dans le projet de l'application. */
const VERSION = 'cc7e49a894';
const CACHE = 'etoile-' + VERSION;
const BASE = ['etoile.html', 'etoile/style.css', 'etoile/regles.js', 'etoile/eventail.js', 'etoile/appli.js', 'etoile/textes-fr.js', 'etoile/textes-en.js', 'etoile/etoile.webmanifest',
  'etoile/dos.webp', 'etoile/ardoise.webp', 'etoile/icone-192.png',
  ...['regular', 'italic', 'bold', 'bold_italic', 'display'].map(p => `etoile/noto_${p}.woff2`)];

self.addEventListener('install', e => e.waitUntil(
  caches.open(CACHE).then(c => c.addAll(BASE.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(noms => Promise.all(noms.filter(n => n.startsWith('etoile-') && n !== CACHE).map(n => caches.delete(n)))).then(() => self.clients.claim())));

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || !/\/etoile(\.html$|\/)/.test(url.pathname)) return;
  // La musique se demande par morceaux : le navigateur s'en occupe, et sans Internet le site reste muet.
  if (url.pathname.endsWith('.mp3')) return;
  const garder = r => {
    if (r.ok) { const copie = r.clone(); e.waitUntil(caches.open(CACHE).then(c => c.put(e.request, copie))); }
    return r;
  };
  const connue = () => caches.match(e.request, { ignoreSearch: true });
  // Les images et les polices viennent du téléphone ; la page et les textes, d'Internet d'abord, pour recevoir les corrections.
  e.respondWith(/\.(webp|png|woff2)$/.test(url.pathname)
    ? connue().then(r => r || fetch(e.request).then(garder))
    : fetch(e.request).then(garder).catch(() => connue().then(r => r || Response.error())));
});
