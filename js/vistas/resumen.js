// Resumen del mes: gasto por categoría comparado con el mes anterior y evolución de seis meses.
import * as datos from '../datos.js';
import { claveFecha, euros } from '../fechas.js';
import { SVG, html } from '../ui.js';

const MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
const hoy = () => new Date();
const estado = { mes: new Date(hoy().getFullYear(), hoy().getMonth(), 1) };

const sumarMeses = (f, n) => new Date(f.getFullYear(), f.getMonth() + n, 1);

// Totales de un mes: { ingresos, gastos, porCategoria: { id: importe } }
function totales(primero) {
  const prefijo = claveFecha(primero).slice(0, 7);
  const t = { ingresos: 0, gastos: 0, porCategoria: {} };
  for (const m of datos.movimientos()) {
    if (!m.fecha.startsWith(prefijo)) continue;
    if (m.tipo === 'ingreso') { t.ingresos += m.importe; continue; }
    t.gastos += m.importe;
    t.porCategoria[m.categoria] = (t.porCategoria[m.categoria] ?? 0) + m.importe;
  }
  return t;
}

const sinEuro = (n) => euros(n).replace(' €', '');

function tarjetaCategorias(actual, anterior, nombreAnterior) {
  const ids = new Set([...Object.keys(actual.porCategoria), ...Object.keys(anterior.porCategoria)]);
  if (!ids.size) return '<section class="tarjeta"><p class="vacio">Aún no hay gastos este mes.</p></section>';
  const filas = [...ids].map((id) => ({
    id,
    cat: datos.categoria('gasto', id) ?? { nombre: 'Sin categoría', color: '#3D4B42' },
    ahora: actual.porCategoria[id] ?? 0,
    antes: anterior.porCategoria[id] ?? 0,
  })).sort((a, b) => b.ahora - a.ahora || b.antes - a.antes);
  const max = Math.max(...filas.map((f) => Math.max(f.ahora, f.antes)));
  const hayAnterior = filas.some((f) => f.antes > 0);

  return `
    <section class="tarjeta categorias">
      <div class="categorias-cabecera">
        <span>Por categoría</span>
        ${hayAnterior ? `<span class="leyenda-marca"><i></i>${nombreAnterior.toLowerCase()}</span>` : ''}
      </div>
      ${filas.map((f) => {
        const d = f.ahora - f.antes;
        const delta = !hayAnterior ? '' : Math.abs(d) < 0.005 ? 'igual' : `${d > 0 ? '+' : '−'}${sinEuro(Math.abs(d))}`;
        const claseDelta = !hayAnterior || Math.abs(d) < 0.005 ? '' : d > 0 ? 'sube' : 'baja';
        return `
          <div class="categoria">
            <div class="categoria-linea">
              <span>${html(f.cat.nombre)}</span>
              <span><strong>${euros(f.ahora)}</strong>${delta ? ` <small class="${claseDelta}">${delta}</small>` : ''}</span>
            </div>
            <div class="barra" role="img" aria-label="${html(f.cat.nombre)}: ${euros(f.ahora)}${hayAnterior ? `, el mes anterior ${euros(f.antes)}` : ''}">
              <span class="barra-relleno" style="width:${(f.ahora / max) * 100}%;background:${f.cat.color}"></span>
              ${hayAnterior ? `<span class="barra-marca" style="left:calc(${(f.antes / max) * 100}% - 1px)"></span>` : ''}
            </div>
          </div>`;
      }).join('')}
    </section>`;
}

function tarjetaEvolucion(ultimo) {
  const meses = [];
  for (let i = 5; i >= 0; i--) {
    const primero = sumarMeses(ultimo, -i);
    meses.push({ primero, ...totales(primero) });
  }
  const max = Math.max(1, ...meses.map((m) => Math.max(m.ingresos, m.gastos)));
  const alto = 130;
  const ahorro = meses.reduce((n, m) => n + m.ingresos - m.gastos, 0);
  const columnas = meses.map((m, i) => `
    <div class="columna${i === 5 ? ' actual' : ''}">
      <span class="columna-cifra">${m.gastos ? Math.round(m.gastos) : ''}</span>
      <span class="columna-barras">
        <i class="ingresos" style="height:${(m.ingresos / max) * alto}px"></i>
        <i class="gastos" style="height:${(m.gastos / max) * alto}px"></i>
      </span>
      <span class="columna-mes">${MESES[m.primero.getMonth()].slice(0, 3)}</span>
    </div>`).join('');
  const texto = meses.map((m) => `${MESES[m.primero.getMonth()]}: ingresos ${euros(m.ingresos)}, gastos ${euros(m.gastos)}`).join('; ');

  return `
    <section class="tarjeta evolucion">
      <div class="categorias-cabecera">
        <span>Últimos seis meses</span>
        <span class="leyenda"><i class="ingresos"></i>Ingresos <i class="gastos"></i>Gastos</span>
      </div>
      <div class="grafico" role="img" aria-label="${html(texto)}">${columnas}</div>
      <p class="ahorro-seis">Ahorro en estos seis meses: <strong>${euros(ahorro)}</strong></p>
    </section>`;
}

export function pintar(vista) {
  const primero = estado.mes;
  const anteriorMes = sumarMeses(primero, -1);
  const actual = totales(primero);
  const anterior = totales(anteriorMes);
  const nombreAnterior = MESES[anteriorMes.getMonth()];
  const diferencia = actual.gastos - anterior.gastos;
  const ahorro = actual.ingresos - actual.gastos;

  let chipComparacion = '';
  if (anterior.gastos > 0) {
    chipComparacion = Math.abs(diferencia) < 0.005
      ? `<span class="chip-acento">Igual que en ${nombreAnterior.toLowerCase()}</span>`
      : `<span class="chip-acento">${euros(Math.abs(diferencia))} ${diferencia > 0 ? 'más' : 'menos'} que en ${nombreAnterior.toLowerCase()}</span>`;
  }
  const chipAhorro = actual.ingresos > 0
    ? `<span class="chip-oscuro">Ahorro ${euros(ahorro)} · ${Math.round((ahorro / actual.ingresos) * 100)} %</span>` : '';

  vista.innerHTML = `
    <header class="cabecera">
      <div>
        <h1>Resumen</h1>
        <div class="selector-mes">
          <button class="boton-flecha" data-res="anterior" aria-label="Mes anterior">${SVG.izquierda}</button>
          <span>${MESES[primero.getMonth()]} ${primero.getFullYear()}</span>
          <button class="boton-flecha" data-res="siguiente" aria-label="Mes siguiente">${SVG.derecha}</button>
        </div>
      </div>
    </header>

    <section class="saldo">
      <div class="saldo-cabecera"><span>Gastado en ${MESES[primero.getMonth()].toLowerCase()}</span></div>
      <div class="saldo-cifra resumen-cifra">${euros(actual.gastos)}</div>
      ${chipComparacion || chipAhorro ? `<div class="chips-resumen">${chipComparacion}${chipAhorro}</div>` : ''}
    </section>

    ${tarjetaCategorias(actual, anterior, nombreAnterior)}
    ${tarjetaEvolucion(primero)}`;
}

export function accion(nombre) {
  const paso = nombre === 'anterior' ? -1 : nombre === 'siguiente' ? 1 : 0;
  if (!paso) return false;
  estado.mes = sumarMeses(estado.mes, paso);
  return true;
}
