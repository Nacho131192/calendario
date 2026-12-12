import * as datos from './datos.js';
import * as sync from './sync.js';
import * as hoy from './vistas/hoy.js';
import * as calendario from './vistas/calendario.js';
import * as movimientos from './vistas/movimientos.js';
import * as resumen from './vistas/resumen.js';
import * as dinero from './dinero.js';
import * as hojas from './formularios.js';
import { avisar } from './ui.js';

const vista = document.getElementById('vista');

// ---------- Navegación ----------

const SECCIONES = {
  hoy: (v) => hoy.pintar(v),
  calendario: (v) => calendario.pintar(v),
  movimientos: (v) => movimientos.pintar(v),
  resumen: (v) => resumen.pintar(v),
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

// ---------- Tirar hacia abajo para recargar ----------
// Arriba del todo, arrastrar hacia abajo y soltar: sincroniza, busca actualizaciones y recarga.

const indicador = document.getElementById('recarga');
const UMBRAL_RECARGA = 70;
let tiron = null;

document.addEventListener('touchstart', (e) => {
  if (window.scrollY > 0 || e.touches.length !== 1 || document.querySelector('dialog[open]') || indicador.classList.contains('cargando')) { tiron = null; return; }
  tiron = { x: e.touches[0].clientX, y: e.touches[0].clientY, d: 0 };
}, { passive: true });

document.addEventListener('touchmove', (e) => {
  if (!tiron) return;
  const dy = e.touches[0].clientY - tiron.y;
  const dx = e.touches[0].clientX - tiron.x;
  if (dy <= 0 || Math.abs(dx) > dy) { tiron.d = 0; indicador.style.transform = ''; indicador.classList.remove('visible'); return; }
  tiron.d = Math.min(dy * 0.5, 110);
  indicador.classList.add('visible');
  indicador.classList.toggle('listo', tiron.d >= UMBRAL_RECARGA);
  indicador.style.transform = `translate(-50%, ${tiron.d}px) rotate(${tiron.d * 3}deg)`;
}, { passive: true });

document.addEventListener('touchend', async () => {
  if (!tiron) return;
  const listo = tiron.d >= UMBRAL_RECARGA;
  tiron = null;
  if (!listo) { indicador.style.transform = ''; indicador.classList.remove('visible', 'listo'); return; }
  indicador.classList.add('cargando');
  indicador.style.transform = `translate(-50%, ${UMBRAL_RECARGA}px)`;
  const esperar = (ms) => new Promise((r) => setTimeout(r, ms));
  try {
    await Promise.race([sync.sincronizar().catch(() => {}), esperar(5000)]);
    const registro = await navigator.serviceWorker?.getRegistration();
    await Promise.race([registro?.update().catch(() => {}), esperar(3000)]);
  } finally {
    location.reload();
  }
});

// ---------- Deslizar en el calendario ----------
// Hacia la izquierda: mes (o semana) siguiente. Hacia la derecha: anterior.

let toque = null;
let finDeslizamiento = 0;
vista.addEventListener('touchstart', (e) => {
  if (seccionActual() !== 'calendario' || e.touches.length !== 1) { toque = null; return; }
  toque = { x: e.touches[0].clientX, y: e.touches[0].clientY, t: Date.now() };
}, { passive: true });

vista.addEventListener('touchend', (e) => {
  if (!toque) return;
  const fin = e.changedTouches[0];
  const dx = fin.clientX - toque.x;
  const dy = fin.clientY - toque.y;
  const rapido = Date.now() - toque.t < 700;
  toque = null;
  if (!rapido || Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
  finDeslizamiento = Date.now(); // que no se abra el día sobre el que empezó el gesto
  const direccion = dx < 0 ? 'siguiente' : 'anterior';
  // Se repinta después de terminar el gesto, no en mitad de él.
  setTimeout(() => {
    if (!calendario.accion(direccion)) return;
    refrescar();
    vista.querySelector('.mes, .semana')?.classList.add(dx < 0 ? 'entra-derecha' : 'entra-izquierda');
  }, 0);
}, { passive: true });

// ---------- Toques (delegados) ----------

document.addEventListener('click', (e) => {
  if (Date.now() - finDeslizamiento < 400) return;
  const el = e.target.closest('button, [data-dia]');
  if (!el) return;
  const d = el.dataset;
  if (d.confirmarFijo) return hojas.abrirConfirmar(d.confirmarFijo, d.fecha);
  if (d.editarEvento) return hojas.abrirEvento(d.editarEvento);
  if (d.editarMovimiento) return hojas.abrirMovimiento(d.editarMovimiento);
  if (d.editarFijo) return hojas.abrirFijo(d.editarFijo);
  if (d.verCategoria) return hojas.abrirCategoria(d.verCategoria, seccionActual() === 'resumen' ? resumen.periodoVisto() : dinero.periodoActual());
  if (d.nuevoDia) return hojas.abrirEvento(null, d.nuevoDia);
  if (d.dia) return hojas.abrirDia(d.dia);
  if (d.cal) {
    if (d.cal === 'nuevo') return hojas.abrirEvento();
    if (calendario.accion(d.cal)) refrescar();
    return;
  }
  if (d.mov && movimientos.accion(d.mov)) return refrescar();
  if (d.res && resumen.accion(d.res)) return refrescar();
  switch (d.accion) {
    case 'nuevo-evento': return hojas.abrirEvento();
    case 'nuevo-movimiento': return hojas.abrirMovimiento();
    case 'fijos': return hojas.abrirFijos();
    case 'saldo': return hojas.abrirSaldo();
    case 'limites': return hojas.abrirLimites();
    case 'buscar': return hojas.abrirBuscador();
    case 'posponer-fijos':
      localStorage.setItem('calendario.fijosPospuestos', String(Date.now() + 7 * 86400000));
      return refrescar();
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

const formRecuperar = document.getElementById('form-recuperar');
const formCambiar = document.getElementById('form-cambiar');
const botonCambiarClave = document.getElementById('boton-cambiar-clave');
let recuperando = false;
let cambiando = false;

async function pintarAjustes() {
  const con = sync.conectado();
  if (con) recuperando = false;
  formClave.hidden = con || recuperando;
  formRecuperar.hidden = con || !recuperando;
  botonSincronizar.hidden = !con;
  botonCambiarClave.hidden = !con || cambiando;
  formCambiar.hidden = !con || !cambiando;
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
  formRecuperar.reset();
  formCambiar.reset();
  recuperando = false;
  cambiando = false;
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
    avisar(error.estado === 401 ? 'Clave incorrecta' : error.message || 'Sin conexión con el servidor', 4000);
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
// Recuperar y cambiar la clave
const igualesONo = (form) => {
  if (form.nueva.value !== form.repetida.value) {
    form.repetida.setCustomValidity('Las dos claves no coinciden');
    form.repetida.reportValidity();
    form.repetida.addEventListener('input', () => form.repetida.setCustomValidity(''), { once: true });
    return false;
  }
  return true;
};
document.getElementById('boton-olvido').addEventListener('click', () => { recuperando = true; pintarAjustes(); });
document.getElementById('boton-volver-clave').addEventListener('click', () => { recuperando = false; pintarAjustes(); });
const botonPedir = document.getElementById('boton-pedir-codigo');
botonPedir.addEventListener('click', () => conAviso(botonPedir, () => sync.pedirCodigo(), 'Código enviado a tu correo'));
formRecuperar.addEventListener('submit', (e) => {
  e.preventDefault();
  if (!formRecuperar.codigo.value.trim()) { avisar('Escribe el código del correo'); return; }
  if (!igualesONo(formRecuperar)) return;
  conAviso(formRecuperar.querySelector('[type=submit]'),
    () => sync.recuperarClave(formRecuperar.codigo.value.trim(), formRecuperar.nueva.value), 'Clave cambiada');
});
botonCambiarClave.addEventListener('click', () => { cambiando = true; pintarAjustes(); });
formCambiar.addEventListener('submit', (e) => {
  e.preventDefault();
  if (!igualesONo(formCambiar)) return;
  conAviso(formCambiar.querySelector('[type=submit]'), async () => {
    await sync.cambiarClave(formCambiar.nueva.value);
    cambiando = false;
    formCambiar.reset();
  }, 'Clave cambiada');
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
