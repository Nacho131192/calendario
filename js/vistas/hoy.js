import * as datos from '../datos.js';
import * as sync from '../sync.js';
import { claveFecha, sumarDias, fechaLarga, fechaCorta, saludo, ocurreEl, euros, desdeClave } from '../fechas.js';
import { SVG, filaEvento, filaFijoPendiente } from '../ui.js';
import { pendientesEntre } from '../fijos.js';
import * as dinero from '../dinero.js';
import { semanaCompacta } from './calendario.js';

const NOMBRE = 'Nacho';

export function eventosDelDia(fecha) {
  return datos.eventos()
    .filter((e) => ocurreEl(e, fecha))
    .sort((a, b) => (a.hora ?? '').localeCompare(b.hora ?? ''));
}

function tarjetaDia(titulo, fecha, cargos, vacioTexto, hoy) {
  const eventos = eventosDelDia(fecha);
  const filas = [
    ...cargos.map((c) => filaFijoPendiente(c.fijo, c.fecha, { conFecha: c.fecha < claveFecha(hoy) ? `Vencido el ${desdeClave(c.fecha).getDate()}` : '' })),
    ...eventos.map(filaEvento),
  ];
  return `
    <section class="tarjeta">
      <h2>${titulo}</h2>
      ${filas.length ? filas.join('') : `<p class="vacio">${vacioTexto}</p>`}
    </section>`;
}

// Previsión hasta la próxima nómina, al pie del recuadro del periodo.
function lineaPrevision() {
  const p = dinero.prevision();
  const dia = `${p.fecha.getDate()} ${CORTOS[p.fecha.getMonth()]}`;
  const descuento = p.gastos.reduce((n, c) => n + c.fijo.importe, 0);
  const partes = [];
  if (p.gastos.length) partes.push(`descontando ${p.gastos.length} ${p.gastos.length === 1 ? 'fijo' : 'fijos'} (${euros(descuento)})`);
  if (p.sinImporte.length) partes.push(`sin contar ${p.sinImporte.map((c) => c.fijo.nombre.toLowerCase()).join(', ')}, que aún no tiene${p.sinImporte.length === 1 ? '' : 'n'} importe`);
  return `
    <div class="prevision">
      <div class="prevision-linea">
        <span>Previsión al cobrar el ${dia}</span>
        <strong class="${p.importe < 0 ? 'negativo' : ''}">${euros(p.importe)}</strong>
      </div>
      <p>${p.base === 'cuenta' ? 'Lo que tendrás en la cuenta' : 'Lo que te quedará de este periodo'} si no gastas nada más${partes.length ? `, ${partes.join(' y ')}` : ''}.</p>
    </div>`;
}

// Avisos de límites (desde el 80 %) y de fijos sin completar.
function avisos(periodo) {
  const salida = [];
  for (const l of dinero.estadoLimites(periodo)) {
    if (l.porcentaje < dinero.UMBRAL_AVISO) continue;
    const pasado = l.porcentaje >= 100;
    salida.push(`
      <button class="cartel${pasado ? ' cartel-fuerte' : ''}" data-ver-categoria="${l.id}">
        <strong>${pasado ? `Has llegado al límite de ${l.nombre.toLowerCase()}` : `Cerca del límite de ${l.nombre.toLowerCase()}`}</strong>
        <span>${euros(l.gastado)} de ${euros(l.limite)} · ${l.porcentaje} %</span>
      </button>`);
  }
  const incompletos = datos.fijos().filter((f) => !f.fechaInicio);
  const pospuesto = Number(localStorage.getItem('calendario.fijosPospuestos')) || 0;
  if (incompletos.length && Date.now() > pospuesto) {
    salida.push(`
      <div class="cartel cartel-neutro">
        <strong>${incompletos.length === 1 ? 'Tienes 1 fijo sin completar' : `Tienes ${incompletos.length} fijos sin completar`}</strong>
        <span>${incompletos.map((f) => f.nombre).join(', ')}. Sin fecha no aparecen en el calendario ni te avisan.</span>
        <span class="cartel-botones">
          <button class="boton-pequeno" data-accion="fijos">Completar</button>
          <button class="enlace" data-accion="posponer-fijos">Recordar en una semana</button>
        </span>
      </div>`);
  }
  return salida.join('');
}

const CORTOS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

function tarjetaCuenta() {
  const cuenta = dinero.saldoCuenta();
  if (!cuenta) {
    return `
      <section class="tarjeta cuenta cuenta-vacia">
        <div>
          <h2>¿Cuánto tienes en tu cuenta?</h2>
          <p class="vacio">Indícalo una vez y la app irá sumando tus ingresos y restando tus gastos.</p>
        </div>
        <button class="boton-pequeno" data-accion="saldo">Indicar saldo</button>
      </section>`;
  }
  const f = desdeClave(cuenta.fecha);
  return `
    <section class="tarjeta cuenta" aria-label="Total en tu cuenta">
      <div>
        <div class="cuenta-etiqueta">En tu cuenta</div>
        <div class="cuenta-cifra${cuenta.total < 0 ? ' negativo' : ''}">${euros(cuenta.total)}</div>
        <div class="cuenta-detalle">Cuadrado con tu banco el ${f.getDate()} ${CORTOS[f.getMonth()]}</div>
      </div>
      <button class="boton-chip" data-accion="saldo">Ajustar</button>
    </section>`;
}

export function pintar(vista) {
  const ahora = new Date();
  const hoy = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate());
  const periodo = dinero.periodoActual();
  const { ingresos, gastos, queda } = dinero.totales(periodo);
  const porcentaje = ingresos > 0 ? Math.round((gastos / ingresos) * 100) : null;
  const manana = sumarDias(hoy, 1);
  const pasado = sumarDias(hoy, 2);

  // Fijos: hoy incluye los vencidos de este periodo que siguen sin confirmar.
  const cargos = pendientesEntre(periodo.inicio, pasado);
  const deHoy = cargos.filter((c) => c.fecha <= claveFecha(hoy));
  const deManana = cargos.filter((c) => c.fecha === claveFecha(manana));
  const dePasado = cargos.filter((c) => c.fecha === claveFecha(pasado));

  vista.innerHTML = `
    <header class="cabecera">
      <div>
        <div class="fecha">${fechaLarga(hoy)}</div>
        <h1>${saludo(ahora)}, ${NOMBRE}</h1>
      </div>
      <button class="boton-icono${sync.conectado() ? '' : ' punto-aviso'}" aria-label="Avisos y copia de seguridad" data-accion="avisos">${SVG.campana}</button>
    </header>

    ${tarjetaCuenta()}

    <section class="saldo" aria-label="Saldo del periodo">
      <div class="saldo-cabecera">
        <span>Te queda en ${periodo.nombre.toLowerCase()}${periodo.etiqueta ? ` <small>· ${periodo.etiqueta}</small>` : ''}</span>
        ${porcentaje !== null ? `<span class="etiqueta-acento">${porcentaje} % gastado</span>` : ''}
      </div>
      <div class="saldo-cifra${queda < 0 ? ' negativo' : ''}">${euros(queda)}</div>
      <div class="saldo-partes">
        <div><small>Ingresos</small><strong>${euros(ingresos, { signo: true })}</strong></div>
        <div><small>Gastos</small><strong>${euros(-gastos)}</strong></div>
      </div>
      ${lineaPrevision()}
    </section>

    ${avisos(periodo)}

    <div class="acciones">
      <button class="boton boton-blanco" data-accion="nuevo-evento">${SVG.mas}Nuevo evento</button>
      <button class="boton boton-acento" data-accion="nuevo-movimiento">${SVG.mas}Nuevo movimiento</button>
    </div>

    ${tarjetaDia('Hoy', hoy, deHoy, 'Nada apuntado para hoy.', hoy)}

    <div class="rejilla-dias">
      ${tarjetaDia(fechaCorta(manana), manana, deManana, 'Libre.', hoy)}
      ${tarjetaDia(fechaCorta(pasado), pasado, dePasado, 'Libre.', hoy)}
    </div>

    ${semanaCompacta()}`;
}
