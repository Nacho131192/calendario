// Funcionamiento sin conexión y avisos push.
// Cambia VERSION cada vez que publiques cambios para que el teléfono los recoja.
const VERSION = 'v15';
const CACHE = `calendario-${VERSION}`;
const ARCHIVOS = [
  './',
  'index.html',
  'css/estilos.css',
  'js/app.js',
  'js/config.js',
  'js/datos.js',
  'js/dinero.js',
  'js/fechas.js',
  'js/fijos.js',
  'js/formularios.js',
  'js/periodos.js',
  'js/sync.js',
  'js/ui.js',
  'js/vistas/hoy.js',
  'js/vistas/calendario.js',
  'js/vistas/movimientos.js',
  'js/vistas/resumen.js',
  'manifest.webmanifest',
  'iconos/icono.svg',
  'iconos/icono-180.png',
  'iconos/icono-192.png',
  'iconos/icono-512.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ARCHIVOS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((claves) => Promise.all(claves.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

// Primero la red (para recibir cambios); si no hay conexión, la copia guardada.
// Las peticiones al servidor de datos no se guardan nunca.
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  const propio = url.origin === location.origin;
  const fuentes = url.hostname.endsWith('fonts.googleapis.com') || url.hostname.endsWith('fonts.gstatic.com');
  if (!propio && !fuentes) return;
  e.respondWith(
    fetch(e.request)
      .then((respuesta) => {
        if (respuesta.ok) {
          const copia = respuesta.clone();
          caches.open(CACHE).then((c) => c.put(e.request, copia));
        }
        return respuesta;
      })
      .catch(() => caches.match(e.request).then((r) => r ?? caches.match('index.html'))),
  );
});

// Aviso recibido del servidor.
self.addEventListener('push', (e) => {
  let datos = {};
  try { datos = e.data ? e.data.json() : {}; } catch { datos = { cuerpo: e.data?.text() }; }
  e.waitUntil(self.registration.showNotification(datos.titulo ?? 'Calendario', {
    body: datos.cuerpo ?? '',
    tag: datos.etiqueta,
    icon: 'iconos/icono-192.png',
    badge: 'iconos/icono-192.png',
    data: { url: './' },
  }));
});

// Tocar el aviso abre la app.
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil((async () => {
    const ventanas = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const v of ventanas) if ('focus' in v) return v.focus();
    return self.clients.openWindow(e.notification.data?.url ?? './');
  })());
});
