/* ══════════════════════════════════════════════════
   AMBI241 — Service Worker
   Push Notifications + Badge + Cache offline
   ══════════════════════════════════════════════════ */

const CACHE_NAME    = 'ambi241-v66';
const SHELL_CACHE   = CACHE_NAME + '-shell';
const RUNTIME_CACHE = CACHE_NAME + '-runtime';

/* App shell : tout ce qu'il faut pour afficher l'app hors-ligne.
   Complète cette liste si tu ajoutes d'autres fichiers "cœur". */
const OFFLINE_ASSETS = [
  './',
  './index.html',
  './guide-widget.js',
  './manifest.json',
  './core-app.js',
  './style.css',
  './styles.css',
  './favicon.png',
  './apple-touch-icon.png',
  './og-image.jpg',
  './icon-72.png',
  './icon-96.png',
  './icon-128.png',
  './icon-144.png',
  './icon-152.png',
  './icon-192.png',
  './icon-384.png',
  './icon-512.png'
];

/* Jamais interceptés : temps réel / auth, la donnée live ne doit
   jamais être servie depuis un cache obsolète */
const NEVER_CACHE_HOSTS = [
  'firestore.googleapis.com',
  'identitytoolkit.googleapis.com',
  'firebasestorage.googleapis.com',
  'firebaseinstallations.googleapis.com',
  'securetoken.googleapis.com',
  'maps.googleapis.com'
];

/* CDN versionnées dans l'URL → sans risque en cache-first */
const CDN_CACHE_HOSTS = [
  'unpkg.com',
  'cdnjs.cloudflare.com',
  'fonts.gstatic.com',
  'fonts.googleapis.com',
  'www.gstatic.com'
];

// ── INSTALLATION : mise en cache de l'app shell ──
self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(SHELL_CACHE).then(function (cache) {
      return Promise.all(
        OFFLINE_ASSETS.map(function (url) {
          return cache.add(url).catch(function (err) {
            console.warn('[SW] pré-cache raté pour', url, err);
          });
        })
      );
    }).then(function () { self.skipWaiting(); })
  );
});

// ── ACTIVATION : suppression des anciens caches ──
self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(
        keys
          .filter(function (key) { return key.startsWith('ambi241-') && key !== SHELL_CACHE && key !== RUNTIME_CACHE; })
          .map(function (key) { return caches.delete(key); })
      );
    }).then(function () { self.clients.claim(); })
  );
});

// ── FETCH ──
self.addEventListener('fetch', function (event) {
  var request = event.request;
  if (request.method !== 'GET') return;

  var url = new URL(request.url);

  // Firebase / Auth / Maps : toujours en direct, jamais de cache
  if (NEVER_CACHE_HOSTS.some(function (host) { return url.hostname.includes(host); })) {
    return;
  }

  // Navigation (ouverture / rechargement de page) → network-first
  if (request.mode === 'navigate') {
    event.respondWith(networkFirst(request));
    return;
  }

  // CDN versionnées (Leaflet, polices, qrcode.js...) → cache-first
  if (CDN_CACHE_HOSTS.some(function (host) { return url.hostname.includes(host); })) {
    event.respondWith(cacheFirst(request, RUNTIME_CACHE));
    return;
  }

  // Assets même origine (JS/CSS/images locaux) → stale-while-revalidate
  if (url.origin === self.location.origin) {
    event.respondWith(staleWhileRevalidate(request));
    return;
  }
  // Tout le reste : laisser passer normalement
});

function networkFirst(request) {
  return caches.open(SHELL_CACHE).then(function (cache) {
    return fetch(request).then(function (fresh) {
      cache.put(request, fresh.clone());
      return fresh;
    }).catch(function () {
      return cache.match(request).then(function (cached) {
        return cached || cache.match('./index.html');
      });
    });
  });
}

function cacheFirst(request, cacheName) {
  return caches.open(cacheName).then(function (cache) {
    return cache.match(request).then(function (cached) {
      if (cached) return cached;
      return fetch(request).then(function (fresh) {
        cache.put(request, fresh.clone());
        return fresh;
      }).catch(function () { return cached; });
    });
  });
}

function staleWhileRevalidate(request) {
  return caches.open(RUNTIME_CACHE).then(function (cache) {
    return cache.match(request).then(function (cached) {
      var fetchPromise = fetch(request).then(function (fresh) {
        cache.put(request, fresh.clone());
        return fresh;
      }).catch(function () { return cached; });
      return cached || fetchPromise;
    });
  });
}

// ══════════════════════════════════════════════════
// ── PUSH NOTIFICATIONS ── (inchangé)
// ══════════════════════════════════════════════════
self.addEventListener('push', function(event) {
  var data = {};
  try {
    data = event.data ? event.data.json() : {};
    if (data && data.data && typeof data.data === 'object') { data = data.data; data.__fcm = 1; } // ambi241-fcm
  } catch(e) {
    data = { title: 'AMBI241', body: event.data ? event.data.text() : 'Nouvelle notification' };
  }

  var title   = data.title   || 'AMBI241 🎶';
  var body    = data.body    || 'Découvrez l\'ambiance en direct à Libreville !';
  var icon    = data.icon    || './icon-512.png';
  var badge   = data.badge   || './favicon.png';
  var tag     = data.tag     || 'ambi241-notif';
  var url     = data.url     || './index.html';
  var count   = data.count   || 0;

  var options = {
    body:    body,
    icon:    icon,
    badge:   badge,
    tag:     tag,
    data:    { url: url },
    vibrate: [200, 100, 200],
    actions: [
      { action: 'open',    title: '👀 Voir',    icon: './favicon.png' },
      { action: 'dismiss', title: '✕ Ignorer' }
    ]
  };

  event.waitUntil(
    Promise.all([
      self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (l) { if (data.__fcm && l.some(function (c) { return c.visibilityState === 'visible'; })) return; return _ambiShow(title, options, data); }),
      count > 0 && self.registration.setAppBadge
        ? self.registration.setAppBadge(count)
        : Promise.resolve()
    ])
  );
});

// ── Clic sur la notification ── (inchangé)
self.addEventListener('notificationclick', function(event) {
  event.notification.close();

  var action = event.action;
  var url = (event.notification.data && event.notification.data.url) || './index.html';

  if (action === 'dismiss') return;

  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true })
      .then(function(clientList) {
        for (var i = 0; i < clientList.length; i++) {
          var client = clientList[i];
          if ('focus' in client) {
            client.focus();
            if ('navigate' in client) client.navigate(url);
            return;
          }
        }
        if (clients.openWindow) {
          return clients.openWindow(url);
        }
      })
  );
});

// ── Fermeture de la notification ── (inchangé)
self.addEventListener('notificationclose', function(event) {
  // Optionnel : analytics de fermeture
});

// ══════════════════════════════════════════════════
// ── MESSAGE depuis l'app principale ── (inchangé)
// ══════════════════════════════════════════════════
self.addEventListener('message', function(event) {
  if (!event.data) return;

  if (event.data.type === 'SET_BADGE' && self.registration.setAppBadge) {
    var n = parseInt(event.data.count) || 0;
    if (n > 0) {
      self.registration.setAppBadge(n);
    } else {
      self.registration.clearAppBadge && self.registration.clearAppBadge();
    }
  }

  if (event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});


// ── AMBI241 notif pro : vibration par type, urgence persistante, ne pas déranger ──
var _AMBI_VIB = { message:[120,60,120], friend:[100,50,100,50,200], paiement:[80,40,80,40,240], payment:[80,40,80,40,240], alert:[300,100,300,100,300,100,500], urgent:[300,100,300,100,300,100,500] };
function _ambiShow(title, options, data) {
  return caches.open('ambi241-notif-settings')
    .then(function (c) { return c.match(self.registration.scope + '__notif_settings__'); })
    .then(function (r) { return r ? r.json() : {}; })
    .catch(function () { return {}; })
    .then(function (s) {
      s = s || {};
      var k = String((data && (data.type || data.key || data.tag)) || '').toLowerCase();
      var urgent = !!(data && data.urgent) || /urgent|alert/.test(k);
      var pat = null;
      Object.keys(_AMBI_VIB).forEach(function (n) { if (!pat && k.indexOf(n) !== -1) pat = _AMBI_VIB[n]; });
      options.vibrate = pat || [200, 100, 200];
      if (s.vibration === false) delete options.vibrate;
      if (urgent) options.requireInteraction = true;
      options.renotify = true;
      var d = s.dnd;
      if (d && d.on && !urgent) {
        var t = new Date(), n = t.getHours() * 60 + t.getMinutes();
        var f = function (h) { var p = String(h || '0:0').split(':'); return (parseInt(p[0], 10) || 0) * 60 + (parseInt(p[1], 10) || 0); };
        var a = f(d.from), b = f(d.to);
        var dedans = a <= b ? (n >= a && n < b) : (n >= a || n < b);
        if (dedans) { options.silent = true; delete options.vibrate; }
      }
      return self.registration.showNotification(title, options);
    });
}
