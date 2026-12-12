import * as datos from './datos.js';
import * as sync from './sync.js';
import * as hoy from './vistas/hoy.js';
import * as calendario from './vistas/calendario.js';
import * as movimientos from './vistas/movimientos.js';
import * as hojas from './formularios.js';
import { avisar } from './ui.js';

const vista = document.getElementById('vista');

// ---------- Navegación ----------

const SECCIONES = {
  hoy: (v) => hoy.pintar(v),
  calendario: (v) => calendario.pintar(v),
  movimientos: (v) => movimientos.pintar(v),
  resumen: (v) => {
    v.innerHTML = '<section class="pendiente"><h1>Resumen</h1><p>Esta sección llega en la siguiente fase.</p></section>';
  },
};

const seccionActual = () => (location.hash.slice(1) in SECCIONES ? location.hash.slice(1) : 'hoy');

// Repinta la pantalla sin mover el desplazamiento.
function refrescar() {
  SECCIONES[seccionActual()](vista);
  hojas.refrescarHojas();
}

function navegar() {
  const seccion = seccionActual();
  SECCIONES[seccion](vista);
  document.querySelectorAll('.pestanas a').forEach((a) => {
    if (a.dataset.pestana === seccion) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });
  window.scrollTo(0, 0);
}

window.addEventListener('hashchange', navegar);

// ---------- Toques (delegados) ----------

document.addEventListener('click', (e) => {
  const el = e.target.closest('button, [data-dia]');
  if (!el) return;
  const d = el.dataset;
  if (d.confirmarFijo) return hojas.abrirConfirmar(d.confirmarFijo, d.fecha);
  if (d.editarEvento) return hojas.abrirEvento(d.editarEvento);
  if (d.editarMovimiento) return hojas.abrirMovimiento(d.editarMovimiento);
  if (d.editarFijo) return hojas.abrirFijo(d.editarFijo);
  if (d.nuevoDia) return hojas.abrirEvento(null, d.nuevoDia);
  if (d.dia) return hojas.abrirDia(d.dia);
  if (d.cal) {
    if (d.cal === 'nuevo') return hojas.abrirEvento();
    if (calendario.accion(d.cal)) refrescar();
    return;
  }
  if (d.mov && movimientos.accion(d.mov)) return refrescar();
  switch (d.accion) {
    case 'nuevo-evento': return hojas.abrirEvento();
    case 'nuevo-movimiento': return hojas.abrirMovimiento();
    case 'fijos': return hojas.abrirFijos();
    case 'avisos': return abrirAjustes();
    default:
  }
});

// ---------- Avisos y copia de seguridad ----------

const hojaAjustes = document.getElementById('hoja-ajustes');
const formClave = document.getElementById('form-clave');
const botonSincronizar = document.getElementById('boton-sincronizar');
const botonActivar = document.getElementById('boton-activar-avisos');
const botonPrueba = document.getElementById('boton-prueba');
const estadoCopia = document.getElementById('estado-copia');
const estadoAvisos = document.getElementById('estado-avisos');

const horaCorta = (ms) => new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(ms);

async function pintarAjustes() {
  const con = sync.conectado();
  formClave.hidden = con;
  botonSincronizar.hidden = !con;
  const ultima = sync.ultimaSync();
  estadoCopia.innerHTML = con
    ? `<strong>Conectado.</strong> Tus datos se guardan también en tu servidor.${ultima ? ` Última copia: ${horaCorta(ultima)}.` : ''}${datos.hayPendientes() ? ' Hay cambios pendientes de subir.' : ''}`
    : 'Escribe tu clave de acceso para guardar una copia en tu servidor y usar la app también en el ordenador.';

  botonActivar.hidden = true;
  botonPrueba.hidden = true;
  if (!con) {
    estadoAvisos.textContent = 'Primero conecta la copia de seguridad.';
  } else if (!sync.avisosDisponibles()) {
    estadoAvisos.textContent = sync.esAppInstalada()
      ? 'Este navegador no admite avisos.'
      : 'En el iPhone, los avisos solo funcionan abriendo la app desde su icono de la pantalla de inicio.';
  } else if (await sync.avisosActivos()) {
    estadoAvisos.innerHTML = '<strong>Activados.</strong> Recibirás los avisos de tus eventos y fijos aunque la app esté cerrada.';
    botonPrueba.hidden = false;
  } else if (Notification.permission === 'denied') {
    estadoAvisos.textContent = 'Has bloqueado los avisos. Actívalos en Ajustes del iPhone → Notificaciones → Calendario.';
  } else {
    estadoAvisos.textContent = 'Aún no están activados en este dispositivo.';
    botonActivar.hidden = false;
  }
}

function abrirAjustes() {
  formClave.reset();
  pintarAjustes();
  hojaAjustes.showModal();
}

hojaAjustes.querySelector('[data-cerrar]').addEventListener('click', () => hojaAjustes.close());
hojaAjustes.addEventListener('click', (e) => { if (e.target === hojaAjustes) hojaAjustes.close(); });

async function conAviso(boton, tarea, exito) {
  boton.disabled = true;
  try {
    await tarea();
    if (exito) avisar(exito);
  } catch (error) {
    avisar(error.estado === 401 ? 'Clave incorrecta' : error.message || 'Sin conexión con el servidor');
  } finally {
    boton.disabled = false;
    pintarAjustes();
    refrescar();
  }
}

formClave.addEventListener('submit', (e) => {
  e.preventDefault();
  const valor = formClave.clave.value.trim();
  conAviso(formClave.querySelector('button'), () => sync.conectar(valor), 'Conectado');
});
botonSincronizar.addEventListener('click', () => conAviso(botonSincronizar, () => sync.sincronizar(), 'Sincronizado'));
botonActivar.addEventListener('click', () => conAviso(botonActivar, () => sync.activarAvisos(), 'Avisos activados'));
botonPrueba.addEventListener('click', () => conAviso(botonPrueba, () => sync.avisoDePrueba(), 'Aviso de prueba enviado'));

// ---------- Sincronización ----------

let esperaSync;
function sincronizarLuego(retraso = 800) {
  clearTimeout(esperaSync);
  esperaSync = setTimeout(() => {
    sync.sincronizar().then((hecho) => { if (hecho && !hojas.hayFormularioAbierto()) refrescar(); }).catch(() => {});
  }, retraso);
}

datos.alCambiar(() => {
  refrescar();
  sincronizarLuego();
});
window.addEventListener('online', () => sincronizarLuego(0));

// ---------- Arranque ----------

navegar();
sincronizarLuego(0);

// Al volver a la app: refrescar (cambia el día, el saludo…) y traer cambios del ordenador.
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') return;
  if (!hojas.hayFormularioAbierto()) refrescar();
  sincronizarLuego(0);
});

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
