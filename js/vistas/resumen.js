// Resumen del mes: gasto por categoría comparado con el mes anterior y evolución de seis meses.
import * as datos from '../datos.js';
import { claveFecha, euros } from '../fechas.js';
import { SVG, html } from '../ui.js';
import * as dinero from '../dinero.js';

const MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
const estado = { periodo: null };

const totales = (p) => dinero.totales(p);

const sinEuro = (n) => euros(n).replace(' €', '');

function tarjetaCategorias(actual, anterior, nombreAnterior) {
  const limites = dinero.limites();
  const ids = new Set([...Object.keys(actual.porCategoria), ...Object.keys(anterior.porCategoria), ...Object.keys(limites)]);
  if (!ids.size) {
    return `<section class="tarjeta categorias">
      <div class="categorias-cabecera"><span>Por categoría</span><button class="enlace enlace-pequeno" data-accion="limites">Límites</button></div>
      <p class="vacio">Aún no hay gastos en este periodo.</p></section>`;
  }
  const filas = [...ids].map((id) => ({
    id,
    cat: datos.categoria('gasto', id) ?? { nombre: 'Sin categoría', color: '#3D4B42' },
    ahora: actual.porCategoria[id] ?? 0,
    antes: anterior.porCategoria[id] ?? 0,
    limite: limites[id] ?? null,
  })).sort((a, b) => b.ahora - a.ahora || b.antes - a.antes);
  const max = Math.max(1, ...filas.map((f) => Math.max(f.ahora, f.antes, f.limite ?? 0)));
  const hayAnterior = filas.some((f) => f.antes > 0);

  return `
    <section class="tarjeta categorias">
      <div class="categorias-cabecera">
        <span>Por categoría</span>
        <span class="leyendas">
          ${hayAnterior ? `<span class="leyenda-marca"><i></i>${nombreAnterior.toLowerCase()}</span>` : ''}
          <button class="enlace enlace-pequeno" data-accion="limites">Límites</button>
        </span>
      </div>
      ${filas.map((f) => {
        const d = f.ahora - f.antes;
        const delta = !hayAnterior ? '' : Math.abs(d) < 0.005 ? 'igual' : `${d > 0 ? '+' : '−'}${sinEuro(Math.abs(d))}`;
        const claseDelta = !hayAnterior || Math.abs(d) < 0.005 ? '' : d > 0 ? 'sube' : 'baja';
        return `
          <button class="categoria" data-ver-categoria="${html(f.id)}" aria-label="Ver los gastos de ${html(f.cat.nombre)}: ${euros(f.ahora)}${hayAnterior ? `, el periodo anterior ${euros(f.antes)}` : ''}">
            <span class="categoria-linea">
              <span>${html(f.cat.nombre)}</span>
              <span><strong>${euros(f.ahora)}</strong>${f.limite ? ` <small class="${f.ahora >= f.limite ? 'sube' : ''}">de ${sinEuro(f.limite)}</small>` : ''}${delta ? ` <small class="${claseDelta}">${delta}</small>` : ''}${SVG.derecha}</span>
            </span>
            <span class="barra" aria-hidden="true">
              <span class="barra-relleno" style="width:${(f.ahora / max) * 100}%;background:${f.cat.color}"></span>
              ${hayAnterior ? `<span class="barra-marca" style="left:calc(${(f.antes / max) * 100}% - 1px)"></span>` : ''}
              ${f.limite ? `<span class="barra-limite" style="left:calc(${(f.limite / max) * 100}% - 1px)"></span>` : ''}
            </span>
          </button>`;
      }).join('')}
    </section>`;
}

function tarjetaEvolucion(ultimo) {
  const periodos = [ultimo];
  for (let i = 0; i < 5; i++) periodos.unshift(dinero.anterior(periodos[0]));
  const meses = periodos.map((p) => ({ periodo: p, ...totales(p) }));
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
      <span class="columna-mes">${m.periodo.nombre.slice(0, 3)}</span>
    </div>`).join('');
  const texto = meses.map((m) => `${m.periodo.nombre}: ingresos ${euros(m.ingresos)}, gastos ${euros(m.gastos)}`).join('; ');

  return `
    <section class="tarjeta evolucion">
      <div class="categorias-cabecera">
        <span>Últimos seis periodos</span>
        <span class="leyenda"><i class="ingresos"></i>Ingresos <i class="gastos"></i>Gastos</span>
      </div>
      <div class="grafico" role="img" aria-label="${html(texto)}">${columnas}</div>
      <p class="ahorro-seis">Ahorro en estos seis periodos: <strong>${euros(ahorro)}</strong></p>
    </section>`;
}

export function pintar(vista) {
  const periodo = estado.periodo ? dinero.recalcular(estado.periodo) : dinero.periodoActual();
  estado.periodo = periodo;
  const periodoAnterior = dinero.anterior(periodo);
  const actual = totales(periodo);
  const anterior = totales(periodoAnterior);
  const nombreAnterior = periodoAnterior.nombre;
  const haySiguiente = !!dinero.siguiente(periodo);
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
          <button class="boton-flecha" data-res="anterior" aria-label="Periodo anterior">${SVG.izquierda}</button>
          <span>${periodo.nombre} ${periodo.anio}${periodo.etiqueta ? ` <small>· ${periodo.etiqueta}</small>` : ''}</span>
          <button class="boton-flecha" data-res="siguiente" aria-label="Periodo siguiente"${haySiguiente ? '' : ' disabled'}>${SVG.derecha}</button>
        </div>
      </div>
    </header>

    <section class="saldo">
      <div class="saldo-cabecera"><span>Gastado en ${periodo.nombre.toLowerCase()}</span></div>
      <div class="saldo-cifra resumen-cifra">${euros(actual.gastos)}</div>
      ${chipComparacion || chipAhorro ? `<div class="chips-resumen">${chipComparacion}${chipAhorro}</div>` : ''}
    </section>

    ${tarjetaCategorias(actual, anterior, nombreAnterior)}
    ${tarjetaEvolucion(periodo)}`;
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

// Periodo que se está viendo (para la lista de gastos de una categoría).
export const periodoVisto = () => (estado.periodo ? dinero.recalcular(estado.periodo) : dinero.periodoActual());
