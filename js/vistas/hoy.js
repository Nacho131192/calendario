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
    </section>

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
