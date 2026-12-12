import * as datos from '../datos.js';
import * as sync from '../sync.js';
import { claveFecha, sumarDias, fechaLarga, fechaCorta, saludo, ocurreEl, euros, desdeClave } from '../fechas.js';
import { SVG, filaEvento, filaFijoPendiente } from '../ui.js';
import { pendientesEntre } from '../fijos.js';

const NOMBRE = 'Nacho';

export function eventosDelDia(fecha) {
  return datos.eventos()
    .filter((e) => ocurreEl(e, fecha))
    .sort((a, b) => (a.hora ?? '').localeCompare(b.hora ?? ''));
}

export function saldoDelMes(primero) {
  const prefijo = claveFecha(primero).slice(0, 7);
  let ingresos = 0, gastos = 0;
  for (const m of datos.movimientos()) {
    if (!m.fecha.startsWith(prefijo)) continue;
    if (m.tipo === 'ingreso') ingresos += m.importe; else gastos += m.importe;
  }
  return { ingresos, gastos, queda: ingresos - gastos };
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

export function pintar(vista) {
  const ahora = new Date();
  const hoy = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate());
  const primero = new Date(hoy.getFullYear(), hoy.getMonth(), 1);
  const { ingresos, gastos, queda } = saldoDelMes(primero);
  const porcentaje = ingresos > 0 ? Math.round((gastos / ingresos) * 100) : null;
  const mes = new Intl.DateTimeFormat('es-ES', { month: 'long' }).format(hoy);
  const manana = sumarDias(hoy, 1);
  const pasado = sumarDias(hoy, 2);

  // Fijos: hoy incluye los vencidos de este mes que siguen sin confirmar.
  const cargos = pendientesEntre(primero, pasado);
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
      <button class="boton boton-blanco" data-accion="nuevo-evento">${SVG.mas}Nuevo evento</button>
      <button class="boton boton-acento" data-accion="nuevo-movimiento">${SVG.mas}Nuevo movimiento</button>
    </div>

    ${tarjetaDia('Hoy', hoy, deHoy, 'Nada apuntado para hoy.', hoy)}

    <div class="rejilla-dias">
      ${tarjetaDia(fechaCorta(manana), manana, deManana, 'Libre.', hoy)}
      ${tarjetaDia(fechaCorta(pasado), pasado, dePasado, 'Libre.', hoy)}
    </div>`;
}
