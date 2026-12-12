import * as datos from './datos.js';
import * as sync from './sync.js';
import {
  claveFecha, sumarDias, fechaLarga, fechaCorta, saludo, ocurreEl,
  euros, leerImporte, describirAviso,
} from './fechas.js';

const NOMBRE = 'Nacho';
const vista = document.getElementById('vista');

const html = (texto) => String(texto)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

const SVG_MAS = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>';
const SVG_CAMPANA = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 16v-5a6 6 0 0 1 12 0v5l2 2H4z"/><path d="M10 20a2 2 0 0 0 4 0"/></svg>';

// ---------- Pantalla «Hoy» ----------

function eventosDelDia(fecha) {
  return datos.eventos()
    .filter((e) => ocurreEl(e, fecha))
    .sort((a, b) => (a.hora ?? '').localeCompare(b.hora ?? ''));
}

function filaEvento(evento) {
  const cat = datos.categoria('evento', evento.categoria) ?? datos.categorias('evento')[0];
  const partes = [evento.hora ?? 'Todo el día'];
  if (evento.avisos?.length) partes.push(`aviso ${describirAviso(Math.min(...evento.avisos))}`);
  else partes.push(cat.nombre);
  return `
    <div class="evento">
      <div class="evento-icono" style="background:${cat.fondo};color:${cat.color}">
        <svg viewBox="0 0 24 24" aria-hidden="true">${datos.icono(cat.icono)}</svg>
      </div>
      <div class="evento-texto">
        <div class="evento-titulo">${html(evento.titulo)}</div>
        <div class="evento-detalle">${html(partes.join(' · '))}</div>
      </div>
    </div>`;
}

function tarjetaDia(titulo, lista, vacioTexto) {
  return `
    <section class="tarjeta">
      <h2>${titulo}</h2>
      ${lista.length ? lista.map(filaEvento).join('') : `<p class="vacio">${vacioTexto}</p>`}
    </section>`;
}

function saldoDelMes(hoy) {
  const prefijo = claveFecha(hoy).slice(0, 7);
  let ingresos = 0, gastos = 0;
  for (const m of datos.movimientos()) {
    if (!m.fecha.startsWith(prefijo)) continue;
    if (m.tipo === 'ingreso') ingresos += m.importe; else gastos += m.importe;
  }
  return { ingresos, gastos, queda: ingresos - gastos };
}

function pintarHoy() {
  const ahora = new Date();
  const hoy = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate());
  const { ingresos, gastos, queda } = saldoDelMes(hoy);
  const porcentaje = ingresos > 0 ? Math.round((gastos / ingresos) * 100) : null;
  const mes = new Intl.DateTimeFormat('es-ES', { month: 'long' }).format(hoy);
  const manana = sumarDias(hoy, 1);
  const pasado = sumarDias(hoy, 2);

  vista.innerHTML = `
    <header class="cabecera">
      <div>
        <div class="fecha">${fechaLarga(hoy)}</div>
        <h1>${saludo(ahora)}, ${NOMBRE}</h1>
      </div>
      <button class="boton-icono${sync.conectado() ? '' : ' punto-aviso'}" aria-label="Avisos y copia de seguridad" data-accion="avisos">${SVG_CAMPANA}</button>
    </header>

    <section class="saldo" aria-label="Saldo del mes">
      <div class="saldo-cabecera">
        <span>Te queda en ${mes}</span>
        ${porcentaje !== null ? `<span class="etiqueta-acento">${porcentaje} % gastado</span>` : ''}
      </div>
      <div class="saldo-cifra${queda < 0 ? ' negativo' : ''}">${euros(queda)}</div>
      <div class="saldo-partes">
        <div><small>Ingresos</small><strong>${euros(ingresos, { signo: true })}</strong></div>
        <div><small>Gastos</small><strong>${euros(-gastos)}</strong></div>
      </div>
    </section>

    <div class="acciones">
      <button class="boton boton-blanco" data-accion="nuevo-evento">${SVG_MAS}Nuevo evento</button>
      <button class="boton boton-acento" data-accion="nuevo-movimiento">${SVG_MAS}Nuevo movimiento</button>
    </div>

    ${tarjetaDia('Hoy', eventosDelDia(hoy), 'Nada apuntado para hoy.')}

    <div class="rejilla-dias">
      ${tarjetaDia(fechaCorta(manana), eventosDelDia(manana), 'Libre.')}
      ${tarjetaDia(fechaCorta(pasado), eventosDelDia(pasado), 'Libre.')}
    </div>`;
}

function pintarPendiente(titulo) {
  vista.innerHTML = `
    <section class="pendiente">
      <h1>${titulo}</h1>
      <p>Esta sección llega en la siguiente fase.</p>
    </section>`;
}

// ---------- Navegación ----------

const SECCIONES = {
  hoy: pintarHoy,
  calendario: () => pintarPendiente('Calendario'),
  movimientos: () => pintarPendiente('Movimientos'),
  resumen: () => pintarPendiente('Resumen'),
};

function navegar() {
  const seccion = location.hash.slice(1) in SECCIONES ? location.hash.slice(1) : 'hoy';
  SECCIONES[seccion]();
  document.querySelectorAll('.pestanas a').forEach((a) => {
    if (a.dataset.pestana === seccion) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });
  window.scrollTo(0, 0);
}

window.addEventListener('hashchange', navegar);

// ---------- Formularios ----------

const hojaEvento = document.getElementById('hoja-evento');
const hojaMovimiento = document.getElementById('hoja-movimiento');
const formEvento = document.getElementById('form-evento');
const formMovimiento = document.getElementById('form-movimiento');

function rellenarCategorias(select, tipo) {
  select.innerHTML = datos.categorias(tipo)
    .map((c) => `<option value="${html(c.id)}">${html(c.nombre)}</option>`).join('');
}

function abrirEvento() {
  formEvento.reset();
  rellenarCategorias(formEvento.categoria, 'evento');
  formEvento.fecha.value = claveFecha(new Date());
  formEvento.hora.disabled = false;
  hojaEvento.showModal();
}

function abrirMovimiento() {
  formMovimiento.reset();
  rellenarCategorias(formMovimiento.categoria, 'gasto');
  formMovimiento.fecha.value = claveFecha(new Date());
  formMovimiento.importe.setCustomValidity('');
  hojaMovimiento.showModal();
}

formEvento.todoElDia.addEventListener('change', () => {
  formEvento.hora.disabled = formEvento.todoElDia.checked;
  if (formEvento.todoElDia.checked) formEvento.hora.value = '';
});

formMovimiento.querySelectorAll('input[name="tipo"]').forEach((radio) => {
  radio.addEventListener('change', () => rellenarCategorias(formMovimiento.categoria, formMovimiento.tipo.value));
});

formMovimiento.importe.addEventListener('input', () => formMovimiento.importe.setCustomValidity(''));

formEvento.addEventListener('submit', (e) => {
  e.preventDefault();
  const f = formEvento;
  const avisos = [...f.querySelectorAll('input[name="aviso"]:checked')].map((i) => Number(i.value));
  const cantidad = Number(f.avisoCantidad.value);
  if (cantidad > 0) avisos.push(cantidad * Number(f.avisoUnidad.value));
  datos.anadirEvento({
    titulo: f.titulo.value.trim(),
    fecha: f.fecha.value,
    hora: f.todoElDia.checked || !f.hora.value ? null : f.hora.value,
    categoria: f.categoria.value,
    repeticion: f.repeticion.value,
    avisos: [...new Set(avisos)].sort((a, b) => a - b),
    nota: f.nota.value.trim(),
  });
  hojaEvento.close();
  navegar();
  avisar('Evento guardado');
});

formMovimiento.addEventListener('submit', (e) => {
  e.preventDefault();
  const f = formMovimiento;
  const importe = leerImporte(f.importe.value);
  if (!(importe > 0)) {
    f.importe.setCustomValidity('Escribe un importe válido, por ejemplo 12,50');
    f.importe.reportValidity();
    return;
  }
  datos.anadirMovimiento({
    tipo: f.tipo.value,
    importe,
    fecha: f.fecha.value,
    categoria: f.categoria.value,
    nota: f.nota.value.trim(),
  });
  hojaMovimiento.close();
  navegar();
  avisar(f.tipo.value === 'gasto' ? 'Gasto guardado' : 'Ingreso guardado');
});

document.querySelectorAll('[data-cerrar]').forEach((b) => b.addEventListener('click', () => b.closest('dialog').close()));

// Cerrar la hoja al tocar fuera de ella.
[hojaEvento, hojaMovimiento, document.getElementById('hoja-ajustes')].forEach((hoja) => hoja.addEventListener('click', (e) => {
  if (e.target === hoja) hoja.close();
}));

vista.addEventListener('click', (e) => {
  const accion = e.target.closest('[data-accion]')?.dataset.accion;
  if (accion === 'nuevo-evento') abrirEvento();
  if (accion === 'nuevo-movimiento') abrirMovimiento();
  if (accion === 'avisos') abrirAjustes();
});

let temporizador;
function avisar(texto) {
  const caja = document.getElementById('aviso-flotante');
  caja.textContent = texto;
  caja.classList.add('visible');
  clearTimeout(temporizador);
  temporizador = setTimeout(() => caja.classList.remove('visible'), 2200);
}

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
    estadoAvisos.innerHTML = '<strong>Activados.</strong> Recibirás los avisos de tus eventos aunque la app esté cerrada.';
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
    navegarSiNoHayHojaDeFormulario();
  }
}

function navegarSiNoHayHojaDeFormulario() {
  if (!hojaEvento.open && !hojaMovimiento.open) navegar();
}

formClave.addEventListener('submit', (e) => {
  e.preventDefault();
  const valor = formClave.clave.value.trim();
  conAviso(formClave.querySelector('button'), () => sync.conectar(valor), 'Conectado');
});
botonSincronizar.addEventListener('click', () => conAviso(botonSincronizar, () => sync.sincronizar(), 'Sincronizado'));
botonActivar.addEventListener('click', () => conAviso(botonActivar, () => sync.activarAvisos(), 'Avisos activados'));
botonPrueba.addEventListener('click', () => conAviso(botonPrueba, () => sync.avisoDePrueba(), 'Aviso de prueba enviado'));

// Sincroniza en segundo plano tras cada cambio (agrupando los cambios seguidos).
let esperaSync;
function sincronizarLuego(retraso = 800) {
  clearTimeout(esperaSync);
  esperaSync = setTimeout(() => {
    sync.sincronizar().then((hecho) => { if (hecho) navegarSiNoHayHojaDeFormulario(); }).catch(() => {});
  }, retraso);
}
datos.alCambiar(() => sincronizarLuego());
window.addEventListener('online', () => sincronizarLuego(0));

// ---------- Arranque ----------

navegar();
sincronizarLuego(0);

// Al volver a la app: refrescar «Hoy» (cambia el día, el saludo…) y traer cambios del ordenador.
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') return;
  if (!document.querySelector('dialog[open]')) navegar();
  sincronizarLuego(0);
});

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
