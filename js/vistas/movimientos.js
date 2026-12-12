// Movimientos del mes: fijos por confirmar arriba y la lista por días.
import * as datos from '../datos.js';
import { claveFecha, desdeClave, fechaCorta, euros } from '../fechas.js';
import { SVG, html, iconoCategoria, categoriaMovimiento, filaFijoPendiente } from '../ui.js';
import { pendientesEntre } from '../fijos.js';
import { saldoDelMes } from './hoy.js';

const MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
const hoy = () => { const a = new Date(); return new Date(a.getFullYear(), a.getMonth(), a.getDate()); };

const estado = { mes: new Date(hoy().getFullYear(), hoy().getMonth(), 1) };

function filaMovimiento(m) {
  const cat = categoriaMovimiento(m);
  const titulo = m.nota || cat?.nombre || 'Movimiento';
  const detalle = [cat?.nombre ?? '', m.fijoId ? 'fijo' : ''].filter(Boolean).join(' · ');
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
  const primero = estado.mes;
  const ultimo = new Date(primero.getFullYear(), primero.getMonth() + 1, 0);
  const prefijo = claveFecha(primero).slice(0, 7);
  const { ingresos, gastos, queda } = saldoDelMes(primero);
  const pendientes = pendientesEntre(primero, ultimo);
  const claveHoy = claveFecha(hoy());

  const lista = datos.movimientos().filter((m) => m.fecha.startsWith(prefijo))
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
          <button class="boton-flecha" data-mov="anterior" aria-label="Mes anterior">${SVG.izquierda}</button>
          <span>${MESES[primero.getMonth()]} ${primero.getFullYear()}</span>
          <button class="boton-flecha" data-mov="siguiente" aria-label="Mes siguiente">${SVG.derecha}</button>
        </div>
      </div>
      <div class="grupo-botones">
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

    ${grupos || '<p class="vacio centrado">No hay movimientos este mes.</p>'}`;
}

export function accion(nombre) {
  const paso = nombre === 'anterior' ? -1 : nombre === 'siguiente' ? 1 : 0;
  if (!paso) return false;
  estado.mes = new Date(estado.mes.getFullYear(), estado.mes.getMonth() + paso, 1);
  return true;
}
