// Calendario: vista mensual (eventos escritos en cada día) y semanal.
import * as datos from '../datos.js';
import { claveFecha, sumarDias, ocurreEl, nombreDia, desdeClave } from '../fechas.js';
import { SVG, html, categoriaEvento, filaEvento, filaFijoPendiente, iconoCategoria, COLOR_FIJO } from '../ui.js';
import { cargosEntre } from '../fijos.js';

const MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
const COLOR_INGRESO = { fondo: '#E2F1EA', color: '#21603F' };

const hoyDia = () => { const a = new Date(); return new Date(a.getFullYear(), a.getMonth(), a.getDate()); };
const lunesDe = (f) => sumarDias(f, -((f.getDay() + 6) % 7));

const estado = {
  modo: 'mes',
  mes: new Date(hoyDia().getFullYear(), hoyDia().getMonth(), 1),
  semana: lunesDe(hoyDia()),
};

// Lo que pasa cada día del intervalo: { 'AAAA-MM-DD': [{ tipo, titulo, hora, colores, ... }] }
function contenidoEntre(desde, hasta) {
  const porDia = {};
  const poner = (clave, item) => { (porDia[clave] ??= []).push(item); };
  for (const c of cargosEntre(desde, hasta)) {
    if (c.estado === 'omitido') continue;
    poner(c.fecha, { tipo: 'fijo', ...c, titulo: c.fijo.nombre, colores: c.fijo.tipo === 'ingreso' ? COLOR_INGRESO : COLOR_FIJO });
  }
  const eventos = datos.eventos();
  for (let d = new Date(desde); d <= hasta; d = sumarDias(d, 1)) {
    for (const e of eventos) {
      if (ocurreEl(e, d)) {
        const cat = categoriaEvento(e);
        poner(claveFecha(d), { tipo: 'evento', evento: e, titulo: e.titulo, hora: e.hora, colores: { fondo: cat.fondo, color: cat.color } });
      }
    }
  }
  for (const lista of Object.values(porDia)) {
    lista.sort((a, b) => (a.tipo === b.tipo ? (a.hora ?? '').localeCompare(b.hora ?? '') : a.tipo === 'fijo' ? -1 : 1));
  }
  return porDia;
}

function cabecera(titulo) {
  return `
    <header class="cabecera">
      <h1 class="titulo-mes">${titulo}</h1>
      <div class="grupo-botones">
        <button class="boton-icono" data-cal="anterior" aria-label="${estado.modo === 'mes' ? 'Mes anterior' : 'Semana anterior'}">${SVG.izquierda}</button>
        <button class="boton-icono" data-cal="siguiente" aria-label="${estado.modo === 'mes' ? 'Mes siguiente' : 'Semana siguiente'}">${SVG.derecha}</button>
      </div>
    </header>
    <div class="barra-cal">
      <div class="segmentado segmentado-botones" role="group" aria-label="Vista">
        <button data-cal="mes" aria-pressed="${estado.modo === 'mes'}">Mes</button>
        <button data-cal="semana" aria-pressed="${estado.modo === 'semana'}">Semana</button>
      </div>
      <button class="boton-chip" data-cal="hoy">Hoy</button>
      <button class="boton-icono boton-acento-redondo" data-cal="nuevo" aria-label="Nuevo evento">${SVG.mas}</button>
    </div>`;
}

function celda(d, contenido, hoy, fuera = false) {
  const clave = claveFecha(d);
  const items = contenido[clave] ?? [];
  const visibles = items.slice(0, 3);
  const clases = ['celda'];
  if (fuera) clases.push('fuera');
  if (clave === hoy) clases.push('hoy');
  const etiqueta = `${d.getDate()} de ${MESES[d.getMonth()].toLowerCase()}${items.length ? `, ${items.length} ${items.length === 1 ? 'cosa' : 'cosas'}` : ''}`;
  return `
      <button class="${clases.join(' ')}" data-dia="${clave}" aria-label="${etiqueta}">
        <span class="celda-numero">${d.getDate()}</span>
        ${visibles.map((i) => `<span class="pastilla${i.estado === 'confirmado' ? ' hecha' : ''}" style="background:${i.colores.fondo};color:${i.colores.color}">${html(i.titulo)}</span>`).join('')}
        ${items.length > 3 ? `<span class="mas-items">+${items.length - 3}</span>` : ''}
      </button>`;
}

// Semana móvil para la pantalla Hoy: ayer, hoy y los 5 días siguientes,
// con la estética del mes. Las letras de los días se ajustan a cada columna.
const LETRAS = ['D', 'L', 'M', 'X', 'J', 'V', 'S'];

export function semanaCompacta() {
  const inicio = sumarDias(hoyDia(), -1);
  const fin = sumarDias(inicio, 6);
  const contenido = contenidoEntre(inicio, fin);
  const hoy = claveFecha(hoyDia());
  let letras = '';
  let celdas = '';
  for (let d = new Date(inicio); d <= fin; d = sumarDias(d, 1)) {
    letras += `<span${claveFecha(d) === hoy ? ' class="hoy"' : ''}>${LETRAS[d.getDay()]}</span>`;
    celdas += celda(d, contenido, hoy, claveFecha(d) < hoy);
  }
  return `
    <section class="mes semana-compacta" aria-label="Tu semana: de ayer a dentro de cinco días">
      <div class="semana-compacta-cabecera">
        <h2>Tu semana</h2>
        <a href="#calendario">Ver calendario</a>
      </div>
      <div class="dias-semana" aria-hidden="true">${letras}</div>
      <div class="rejilla-mes">${celdas}</div>
    </section>`;
}

function pintarMes(vista) {
  const primero = estado.mes;
  const ultimo = new Date(primero.getFullYear(), primero.getMonth() + 1, 0);
  const inicio = lunesDe(primero);
  const fin = sumarDias(lunesDe(ultimo), 6);
  const contenido = contenidoEntre(inicio, fin);
  const hoy = claveFecha(hoyDia());

  let celdas = '';
  for (let d = new Date(inicio); d <= fin; d = sumarDias(d, 1)) {
    celdas += celda(d, contenido, hoy, d.getMonth() !== primero.getMonth());
  }

  vista.innerHTML = `
    ${cabecera(`${MESES[primero.getMonth()]} <span>${primero.getFullYear()}</span>`)}
    <section class="mes" aria-label="Mes">
      <div class="dias-semana" aria-hidden="true"><span>L</span><span>M</span><span>X</span><span>J</span><span>V</span><span>S</span><span>D</span></div>
      <div class="rejilla-mes">${celdas}</div>
    </section>`;
}

function pintarSemana(vista) {
  const inicio = estado.semana;
  const fin = sumarDias(inicio, 6);
  const contenido = contenidoEntre(inicio, fin);
  const hoy = claveFecha(hoyDia());
  const titulo = inicio.getMonth() === fin.getMonth()
    ? `${inicio.getDate()}–${fin.getDate()} <span>${MESES[fin.getMonth()].toLowerCase()}</span>`
    : `${inicio.getDate()} ${MESES[inicio.getMonth()].slice(0, 3).toLowerCase()} – ${fin.getDate()} <span>${MESES[fin.getMonth()].slice(0, 3).toLowerCase()}</span>`;

  let dias = '';
  for (let d = new Date(inicio); d <= fin; d = sumarDias(d, 1)) {
    const clave = claveFecha(d);
    const items = contenido[clave] ?? [];
    const filas = items.map((i) => {
      if (i.tipo === 'evento') return filaEvento(i.evento);
      if (i.estado === 'pendiente') return filaFijoPendiente(i.fijo, i.fecha);
      return `<button class="fila" data-dia="${clave}">${iconoCategoria(datos.categoria(i.fijo.tipo, i.fijo.categoria) ?? COLOR_FIJO)}<span class="fila-texto"><span class="fila-titulo">${html(i.titulo)}</span><span class="fila-detalle">Fijo confirmado</span></span></button>`;
    });
    dias += `
      <div class="dia-semana${clave === hoy ? ' hoy' : ''}">
        <button class="dia-fecha" data-dia="${clave}" aria-label="Abrir ${nombreDia(d)} ${d.getDate()}">
          <span>${nombreDia(d).slice(0, 3).toUpperCase()}</span><strong>${d.getDate()}</strong>
        </button>
        <div class="tarjeta dia-contenido">${filas.length ? filas.join('') : `<button class="fila vacia" data-nuevo-dia="${clave}">Libre · añadir</button>`}</div>
      </div>`;
  }
  vista.innerHTML = `${cabecera(titulo)}<section class="semana">${dias}</section>`;
}

export function pintar(vista) {
  if (estado.modo === 'mes') pintarMes(vista); else pintarSemana(vista);
}

// Acciones de los botones de la cabecera. Devuelve true si hay que repintar.
export function accion(nombre) {
  const hoy = hoyDia();
  switch (nombre) {
    case 'mes': estado.modo = 'mes'; estado.mes = new Date(estado.semana.getFullYear(), estado.semana.getMonth(), 1); break;
    case 'semana': {
      estado.modo = 'semana';
      const enEsteMes = hoy.getMonth() === estado.mes.getMonth() && hoy.getFullYear() === estado.mes.getFullYear();
      estado.semana = lunesDe(enEsteMes ? hoy : estado.mes);
      break;
    }
    case 'hoy': estado.mes = new Date(hoy.getFullYear(), hoy.getMonth(), 1); estado.semana = lunesDe(hoy); break;
    case 'anterior':
    case 'siguiente': {
      const paso = nombre === 'anterior' ? -1 : 1;
      if (estado.modo === 'mes') estado.mes = new Date(estado.mes.getFullYear(), estado.mes.getMonth() + paso, 1);
      else estado.semana = sumarDias(estado.semana, 7 * paso);
      break;
    }
    default: return false;
  }
  return true;
}

export const fechaDeClave = desdeClave;
