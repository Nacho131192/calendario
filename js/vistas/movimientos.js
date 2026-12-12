// Movimientos del mes: fijos por confirmar arriba y la lista por días.
import * as datos from '../datos.js';
import { claveFecha, desdeClave, fechaCorta, euros } from '../fechas.js';
import { SVG, html, iconoCategoria, categoriaMovimiento, filaFijoPendiente } from '../ui.js';
import { pendientesEntre } from '../fijos.js';
import * as dinero from '../dinero.js';

const MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
const hoy = () => { const a = new Date(); return new Date(a.getFullYear(), a.getMonth(), a.getDate()); };

const estado = { periodo: null };

function filaMovimiento(m) {
  const cat = categoriaMovimiento(m);
  const titulo = m.nota || cat?.nombre || 'Movimiento';
  const detalle = [cat?.nombre ?? '', m.fijoId ? 'fijo' : '', m.pagaExtra ? 'paga extra' : ''].filter(Boolean).join(' · ');
  const ingreso = m.tipo === 'ingreso';
  return `
    <button class="fila" data-editar-movimiento="${html(m.id)}">
      ${iconoCategoria(cat)}
      <span class="fila-texto">
        <span class="fila-titulo">${html(titulo)}</span>
        <span class="fila-detalle">${html(detalle)}</span>
      </span>
      <span class="fila-importe${ingreso ? ' ingreso' : ''}">${euros(ingreso ? m.importe : -m.importe, { signo: ingreso })}</span>
    </button>`;
}

export function pintar(vista) {
  const periodo = estado.periodo ? dinero.recalcular(estado.periodo) : dinero.periodoActual();
  estado.periodo = periodo;
  const { ingresos, gastos, queda } = dinero.totales(periodo);
  const tope = periodo.fin ?? (hoy() > periodo.finEstimado ? hoy() : periodo.finEstimado);
  const pendientes = pendientesEntre(periodo.inicio, tope);
  const haySiguiente = !!dinero.siguiente(periodo);
  const claveHoy = claveFecha(hoy());

  const lista = dinero.movimientosDe(periodo)
    .sort((a, b) => b.fecha.localeCompare(a.fecha) || (b.creado ?? '').localeCompare(a.creado ?? ''));
  const porDia = new Map();
  for (const m of lista) (porDia.get(m.fecha) ?? porDia.set(m.fecha, []).get(m.fecha)).push(m);

  const grupos = [...porDia.entries()].map(([fecha, ms]) => `
    <h3 class="titulo-grupo">${fecha === claveHoy ? 'Hoy · ' : ''}${fechaCorta(desdeClave(fecha))}</h3>
    <div class="tarjeta">${ms.map(filaMovimiento).join('')}</div>`).join('');

  vista.innerHTML = `
    <header class="cabecera">
      <div>
        <h1>Movimientos</h1>
        <div class="selector-mes">
          <button class="boton-flecha" data-mov="anterior" aria-label="Periodo anterior">${SVG.izquierda}</button>
          <span>${periodo.nombre} ${periodo.anio}${periodo.etiqueta ? ` <small>· ${periodo.etiqueta}</small>` : ''}</span>
          <button class="boton-flecha" data-mov="siguiente" aria-label="Periodo siguiente"${haySiguiente ? '' : ' disabled'}>${SVG.derecha}</button>
        </div>
      </div>
      <div class="grupo-botones">
        <button class="boton-icono" data-accion="buscar" aria-label="Buscar movimientos"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/></svg></button>
        <button class="boton-chip" data-accion="fijos">Fijos</button>
        <button class="boton-icono boton-acento-redondo" data-accion="nuevo-movimiento" aria-label="Nuevo movimiento">${SVG.mas}</button>
      </div>
    </header>

    <div class="totales">
      <div><small>Ingresos</small><strong class="ingreso">${euros(ingresos).replace(' €', '')}</strong></div>
      <div><small>Gastos</small><strong class="gasto">${euros(gastos).replace(' €', '')}</strong></div>
      <div class="oscuro"><small>Queda</small><strong>${euros(queda).replace(' €', '')}</strong></div>
    </div>

    ${pendientes.length ? `
      <section class="tarjeta tarjeta-fijos">
        <h2>Fijos por confirmar</h2>
        ${pendientes.map((c) => filaFijoPendiente(c.fijo, c.fecha, { conFecha: fechaCorta(desdeClave(c.fecha)) })).join('')}
      </section>` : ''}

    ${grupos || '<p class="vacio centrado">No hay movimientos en este periodo.</p>'}`;
}

export function accion(nombre) {
  const paso = nombre === 'anterior' ? -1 : nombre === 'siguiente' ? 1 : 0;
  if (!paso) return false;
  const actual = estado.periodo ?? dinero.periodoActual();
  const otro = paso < 0 ? dinero.anterior(actual) : dinero.siguiente(actual);
  if (!otro) return false;
  estado.periodo = otro;
  return true;
}
