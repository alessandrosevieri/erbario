// Service worker dell'Erbario: rende l'app consultabile offline.
// - Al momento dell'installazione mette in cache l'"involucro" dell'app,
//   il database plants.json e TUTTE le immagini locali citate nel database.
// - Strategia: cache-first per i file locali (con aggiornamento in background del JSON),
//   cache a parte e limitata per le miniature di Wikimedia già viste.
//
// ⚠ Quando modifichi plants.json o aggiungi immagini, aumenta VERSIONE:
//    il browser scaricherà il nuovo contenuto al prossimo avvio.

const VERSIONE = 'erbario-v1.6.0';
const CACHE_APP = `${VERSIONE}-app`;
const CACHE_FOTO = 'erbario-foto-online';
const MAX_FOTO_ONLINE = 120;

const INVOLUCRO = [
  './',
  'index.html',
  'manifest.webmanifest',
  'css/style.css',
  'js/app.js', 'js/dati.js', 'js/util.js', 'js/storage.js', 'js/timer.js', 'js/wikimedia.js', 'js/metodi.js', 'js/ricerca.js',
  'data/plants.json',
  'img/icone/icona.svg', 'img/icone/icona-192.png', 'img/icone/icona-512.png', 'img/icone/apple-touch-icon.png',
  'img/piante/segnaposto.svg',
  // immagini usate dalla Guida ai metodi e come predefinite per tipo
  'img/preparazioni/infuso-dorato.svg', 'img/preparazioni/infuso-verde.svg', 'img/preparazioni/infuso-viola.svg',
  'img/preparazioni/decotto.svg', 'img/preparazioni/macerato.svg', 'img/preparazioni/oleolito-rosso.svg',
  'img/preparazioni/oleolito-giallo.svg', 'img/preparazioni/oleolito-verde.svg', 'img/preparazioni/tintura.svg',
  'img/preparazioni/enolito.svg', 'img/preparazioni/miele.svg', 'img/preparazioni/impacco.svg',
];

/** Estrae dal database tutti i percorsi di immagini locali (img/...). */
async function immaginiDelDatabase() {
  try {
    const r = await fetch('data/plants.json', { cache: 'no-cache' });
    const testo = await r.text();
    return [...new Set(testo.match(/img\/[^"\s]+\.(?:svg|png|jpe?g|webp|avif)/gi) ?? [])];
  } catch {
    return [];
  }
}

self.addEventListener('install', (evento) => {
  evento.waitUntil((async () => {
    const cache = await caches.open(CACHE_APP);
    await cache.addAll(INVOLUCRO);
    // le immagini del database: una mancante non deve bloccare l'installazione
    const extra = await immaginiDelDatabase();
    await Promise.allSettled(extra.map((url) => cache.add(url)));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (evento) => {
  evento.waitUntil((async () => {
    const nomi = await caches.keys();
    await Promise.all(nomi.filter((n) => n.startsWith('erbario-v') && n !== CACHE_APP).map((n) => caches.delete(n)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (evento) => {
  const richiesta = evento.request;
  if (richiesta.method !== 'GET') return;
  const url = new URL(richiesta.url);

  // Miniature di Wikimedia: cache-first in una cache separata e limitata
  if (url.hostname === 'upload.wikimedia.org') {
    evento.respondWith(fotoOnline(richiesta));
    return;
  }
  // Chiamate all'API: sempre dalla rete (gestite dall'app in caso di errore)
  if (url.origin !== self.location.origin) return;

  // Database: stale-while-revalidate (risposta immediata, aggiornamento in background)
  if (url.pathname.endsWith('/data/plants.json')) {
    evento.respondWith(staleWhileRevalidate(richiesta));
    return;
  }
  // Tutto il resto: cache-first, poi rete (e salvataggio in cache)
  evento.respondWith((async () => {
    const inCache = await caches.match(richiesta, { ignoreSearch: true });
    if (inCache) return inCache;
    try {
      const risposta = await fetch(richiesta);
      if (risposta.ok) (await caches.open(CACHE_APP)).put(richiesta, risposta.clone());
      return risposta;
    } catch {
      if (richiesta.mode === 'navigate') return caches.match('index.html');
      return Response.error();
    }
  })());
});

async function staleWhileRevalidate(richiesta) {
  const cache = await caches.open(CACHE_APP);
  const inCache = await cache.match(richiesta, { ignoreSearch: true });
  const rete = fetch(richiesta).then((r) => { if (r.ok) cache.put(richiesta, r.clone()); return r; }).catch(() => null);
  return inCache || (await rete) || Response.error();
}

async function fotoOnline(richiesta) {
  const cache = await caches.open(CACHE_FOTO);
  const inCache = await cache.match(richiesta);
  if (inCache) return inCache;
  try {
    const risposta = await fetch(richiesta);
    // le risposte "opaque" (no-cors) hanno ok=false ma sono comunque riutilizzabili
    if (risposta.ok || risposta.type === 'opaque') {
      await cache.put(richiesta, risposta.clone());
      const chiavi = await cache.keys();
      for (const k of chiavi.slice(0, Math.max(0, chiavi.length - MAX_FOTO_ONLINE))) await cache.delete(k);
    }
    return risposta;
  } catch {
    return Response.error();
  }
}
