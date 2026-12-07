// firebase-messaging-sw.js — C-Turni v5.13.4 · offline app shell + notifiche FCM
// §41 — ANTI-STALE: skipWaiting in install, clients.claim in activate,
// network-first con `cache: 'no-cache'` per HTML/JS/CSS/manifest, mai caching
// di Firestore/Auth/API esterne. Nessun dato utente viene toccato.
importScripts('https://www.gstatic.com/firebasejs/11.8.1/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/11.8.1/firebase-messaging-compat.js');

const CACHE_NAME = 'c-turni-v5.16.0';
const APP_SHELL = [
  './', './index.html', './style.css?v=5.16.0', './db.js?v=1.0.0',
  './state.js?v=1.0.0', './app.js?v=5.16.0',
  './firebase-manager.js?v=5.16.0',
  './manifest.json', './icon-192.png', './icon-512.png',
  './Game/carabiniere-runner.js?v=2.1.1'
];

// Asset che devono essere sempre presi dalla rete (con fallback cache offline)
function _isFreshAsset(url) {
  var p = url.pathname;
  return /\.(js|css|json|webmanifest)$/i.test(p) || p.charAt(p.length - 1) === '/';
}

self.addEventListener('install', function(event) {
  // Attivazione immediata: il nuovo SW non resta "in attesa".
  self.skipWaiting();
  event.waitUntil(caches.open(CACHE_NAME).then(function(cache) {
    return Promise.allSettled(APP_SHELL.map(function(url){ return cache.add(url); }));
  }));
});

self.addEventListener('activate', function(event) {
  event.waitUntil(
    caches.keys().then(function(keys) {
      // Elimina TUTTE le cache vecchie: nessuna versione precedente resta servita.
      return Promise.all(keys.filter(function(k){ return k !== CACHE_NAME; })
        .map(function(k){ return caches.delete(k); }));
    }).then(function(){ return self.clients.claim(); })
  );
  // §60 — al riavvio del SW prova subito la coda (notifiche puntuali)
  event.waitUntil(_swQueueRun().catch(function(){}));
});

// Rete-prima con fallback offline: la copia in cache viene aggiornata a ogni hit.
function _netFirst(req, fallbackUrl) {
  return fetch(req, { cache: 'no-cache' }).then(function(res) {
    if (res && res.ok) {
      var copy = res.clone();
      caches.open(CACHE_NAME).then(function(c){ c.put(req, copy).catch(function(){}); });
    }
    return res;
  }).catch(function() {
    return caches.match(req).then(function(r) {
      if (r) return r;
      return fallbackUrl ? caches.match(fallbackUrl) : null;
    }).then(function(r) {
      if (r) return r;
      return new Response('Offline', { status: 503, statusText: 'Offline', headers: { 'Content-Type': 'text/plain' } });
    });
  });
}

self.addEventListener('fetch', function(event) {
  var req = event.request;
  if (req.method !== 'GET') return;
  var url;
  try { url = new URL(req.url); } catch (e) { return; }
  // Solo same-origin: Firestore, Auth, meteo e API esterne NON vengono toccate.
  if (url.origin !== self.location.origin) return;
  if (/firestore|identitytoolkit|googleapis|securetoken/i.test(url.href)) return;
  if (url.pathname.indexOf('/__/') === 0) return;

  // 1 · Documenti HTML (navigazione) → network-first
  if (req.mode === 'navigate' || /\.html?$/i.test(url.pathname)) {
    event.respondWith(_netFirst(req, './index.html'));
    return;
  }
  // 2 · Script, CSS, manifest → network-first (anti-stale)
  if (_isFreshAsset(url)) {
    event.respondWith(_netFirst(req, null));
    return;
  }
  // 3 · Immagini/font/altri asset statici → cache-first + revalidate in background
  event.respondWith(caches.match(req).then(function(cached) {
    var net = fetch(req).then(function(res) {
      if (res && res.ok) {
        var copy = res.clone();
        caches.open(CACHE_NAME).then(function(c){ c.put(req, copy).catch(function(){}); });
      }
      return res;
    }).catch(function(){ return cached; });
    return cached || net;
  }));
});


firebase.initializeApp({
  apiKey:            "AIzaSyCKwzJACHHoWqqsqA9s_fGsajIdVJgZ5n4",
  authDomain:        "c-turni.firebaseapp.com",
  projectId:         "c-turni",
  storageBucket:     "c-turni.firebasestorage.app",
  messagingSenderId: "1085494457115",
  appId:             "1:1085494457115:web:bff6e0174afa4d7c3d99be"
});

const messaging = firebase.messaging();

// NOTA BENE: Nessun 'onBackgroundMessage' con 'showNotification'
// per evitare conflitti e notifiche doppie. Firebase ci pensa da solo!
// ══════════════════════════════════════════════════════════════════════
// §46 · NOTIFICHE IBRIDE — registro invii, coda, click che apre l'app
// ══════════════════════════════════════════════════════════════════════
var CT_NOTIF_DB = 'ct-notif-db';

function _swIdb(){
  return new Promise(function(res, rej){
    var rq = indexedDB.open(CT_NOTIF_DB, 1);
    rq.onupgradeneeded = function(){
      var db = rq.result;
      if(!db.objectStoreNames.contains('sent'))  db.createObjectStore('sent',  { keyPath: 'tag' });
      if(!db.objectStoreNames.contains('queue')) db.createObjectStore('queue', { keyPath: 'tag' });
    };
    rq.onsuccess = function(){ res(rq.result); };
    rq.onerror = function(){ rej(rq.error); };
  });
}
function _swIdbAll(store){
  return _swIdb().then(function(db){
    return new Promise(function(res){
      var out = [];
      var tx = db.transaction(store, 'readonly');
      var rq = tx.objectStore(store).getAll();
      rq.onsuccess = function(){ res(rq.result || []); };
      rq.onerror = function(){ res([]); };
    });
  }).catch(function(){ return []; });
}
function _swIdbPut(store, obj){
  return _swIdb().then(function(db){
    return new Promise(function(res){
      var tx = db.transaction(store, 'readwrite');
      tx.objectStore(store).put(obj);
      tx.oncomplete = function(){ res(true); };
      tx.onerror = function(){ res(false); };
    });
  }).catch(function(){ return false; });
}
/* Registro: tag già mostrato nelle ultime 12 ore? */
function _swNotifSeen(tag){
  if(!tag) return Promise.resolve(false);
  var cut = Date.now() - 12 * 3600 * 1000;
  return _swIdbAll('sent').then(function(all){
    var hit = null;
    (all || []).forEach(function(r){ if(r && r.tag === tag) hit = r; });
    if(!hit) return false;
    return (Number(hit.ts) || 0) > cut;
  }).catch(function(){ return false; });
}
function _swNotifMark(tag){
  if(!tag) return Promise.resolve(false);
  return _swIdbPut('sent', { tag: tag, ts: Date.now() });
}

/* Coda locale → notifica con tag + renotify:false (deduplica anche a livello OS) */
function _swQueueRun(){
  var now = Date.now();
  return _swIdbAll('queue').then(function(all){
    // §60 — pulizia: i turni già iniziati non devono più notificare
    (all || []).forEach(function(j){
      if(!j || !j.tag) return;
      var st = Number(j.startTs) || 0;
      if(st > 0 && st <= now) _swNotifMark(j.tag);
    });
    var jobs = (all || []).filter(function(j){
      if(!(j && j.tag && Number(j.fireAt) <= now && (now - Number(j.fireAt)) < 6 * 3600 * 1000)) return false;
      var st = Number(j.startTs) || 0;
      if(st > 0 && st <= now) return false;   // turno già iniziato → niente notifica
      return true;
    });
    if(!jobs.length) return;
    return jobs.reduce(function(chain, j){
      return chain.then(function(){
        return _swNotifSeen(j.tag).then(function(seen){
          if(seen) return;
          return _swNotifMark(j.tag).then(function(){
            return self.registration.showNotification(j.title || 'C-Turni', {
              body: j.body || '',
              icon: './icon-192.png',
              tag: j.tag,
              renotify: false,
              data: { url: j.url || './index.html', tag: j.tag }
            }).catch(function(){});
          });
        });
      });
    }, Promise.resolve());
  }).catch(function(){});
}

self.addEventListener('message', function(event) {
  var d = event.data || {};
  if (d && d.type === 'SKIP_WAITING') {
    self.skipWaiting();
    return;
  }
  /* §46 — la pagina chiede al SW di processare la coda (anche in background) */
  if (d && d.type === 'RUN_QUEUE') {
    event.waitUntil(_swQueueRun());
  }
});

/* §46 — push FCM: NON mostriamo nulla (lo fa Firebase), ma registriamo il tag
   così le notifiche locali non duplicano quella appena arrivata dal server. */
self.addEventListener('push', function(event) {
  try {
    var payload = null;
    try { payload = event.data ? event.data.json() : null; } catch(e){ payload = null; }
    var tag = (payload && payload.data && payload.data.tag) ||
              (payload && payload.notification && payload.notification.tag) || null;
    if (tag) event.waitUntil(_swNotifMark(tag));
  } catch(e){}
});

/* §46 — controllo periodico della coda (dove supportato) */
try {
  self.addEventListener('periodicsync', function(event) {
    if (event.tag === 'ct-notif-check') event.waitUntil(_swQueueRun());
  });
} catch(e){}
/* §60 — Background Sync: invio immediato appena la rete torna disponibile */
try {
  self.addEventListener('sync', function(event) {
    if (event.tag === 'ct-notif-check') event.waitUntil(_swQueueRun());
  });
} catch(e){}

/* §46 — click sulla notifica: apre l'app sulla sezione giusta */
function _swTargetTab(url){
  try {
    var u = new URL(url || './index.html', self.location.href);
    var h = (u.hash || '').replace('#', '').toLowerCase();
    if(h) return h;
  } catch(e){}
  return 'dash';
}

self.addEventListener('notificationclick', function(e) {
  e.notification.close();
  var nd = e.notification.data || {};
  var rawUrl = nd.url || './index.html';
  var targetUrl;
  try { targetUrl = new URL(rawUrl, self.location.href).href; }
  catch(err) { targetUrl = new URL('./index.html', self.location.href).href; }
  var targetTab = _swTargetTab(rawUrl);

  e.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function(cs) {
      // 1. App già aperta: portala in primo piano e chiedi la tab giusta
      for (var i = 0; i < cs.length; i++) {
        var c = cs[i];
        if (c.url && c.url.indexOf(self.registration.scope) === 0 && 'focus' in c) {
          try { c.postMessage({ type: 'OPEN_TAB', tab: targetTab }); } catch(err){}
          return c.focus();
        }
      }
      // 2. App chiusa: aprila sulla URL di destinazione
      if (clients.openWindow) return clients.openWindow(targetUrl);
    })
  );
});

