// Piezas de interfaz compartidas.
import * as datos from './datos.js';
import { describirAviso, euros } from './fechas.js';

export const html = (texto) => String(texto ?? '')
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

const svg = (d, extra = '') => `<svg viewBox="0 0 24 24" aria-hidden="true"${extra}>${d}</svg>`;
export const SVG = {
  mas: svg('<path d="M12 5v14M5 12h14"/>'),
  campana: svg('<path d="M6 16v-5a6 6 0 0 1 12 0v5l2 2H4z"/><path d="M10 20a2 2 0 0 0 4 0"/>'),
  izquierda: svg('<path d="m15 6-6 6 6 6"/>'),
  derecha: svg('<path d="m9 6 6 6-6 6"/>'),
  cerrar: svg('<path d="M6 6l12 12M18 6 6 18"/>'),
};

export const COLOR_FIJO = { fondo: '#FBE3D0', color: '#6E3A12' };

export function iconoCategoria(cat) {
  const c = cat ?? { fondo: '#EEF0EA', color: '#3D4B42', icono: 'persona' };
  return `<span class="evento-icono" style="background:${c.fondo};color:${c.color}">${svg(datos.icono(c.icono))}</span>`;
}

export function categoriaEvento(evento) {
  return datos.categoria('evento', evento.categoria) ?? datos.categorias('evento')[0];
}

export function categoriaMovimiento(m) {
  return datos.categoria(m.tipo === 'ingreso' ? 'ingreso' : 'gasto', m.categoria);
}

// Fila de evento que se puede tocar para editarlo.
export function filaEvento(evento) {
  const cat = categoriaEvento(evento);
  const partes = [evento.hora ?? 'Todo el día'];
  if (evento.avisos?.length) partes.push(`aviso ${describirAviso(Math.min(...evento.avisos))}`);
  else partes.push(cat.nombre);
  return `
    <button class="fila" data-editar-evento="${html(evento.id)}">
      ${iconoCategoria(cat)}
      <span class="fila-texto">
        <span class="fila-titulo">${html(evento.titulo)}</span>
        <span class="fila-detalle">${html(partes.join(' · '))}</span>
      </span>
    </button>`;
}

// Fila de un cargo fijo pendiente (con botón para confirmar).
export function filaFijoPendiente(fijo, fecha, { conFecha = '' } = {}) {
  const importe = fijo.importe != null ? ` · ${euros(fijo.importe)}` : '';
  const accion = fijo.importe != null ? 'Confirmar' : 'Poner importe';
  return `
    <div class="fila fila-fijo">
      ${iconoCategoria(datos.categoria(fijo.tipo, fijo.categoria) ?? COLOR_FIJO)}
      <span class="fila-texto">
        <span class="fila-titulo">${html(fijo.nombre)}${importe}</span>
        <span class="fila-detalle">${conFecha ? `${html(conFecha)} · ` : ''}Fijo previsto</span>
      </span>
      <button class="boton-pequeno" data-confirmar-fijo="${html(fijo.id)}" data-fecha="${fecha}">${accion}</button>
    </div>`;
}

let temporizador;
export function avisar(texto, duracion = 2200) {
  const caja = document.getElementById('aviso-flotante');
  caja.textContent = texto;
  caja.classList.add('visible');
  clearTimeout(temporizador);
  temporizador = setTimeout(() => caja.classList.remove('visible'), duracion);
}

// Botón de borrar que pide una segunda pulsación.
export function prepararBorrado(boton, alConfirmar) {
  let armado = false;
  let espera;
  const texto = boton.textContent;
  boton.addEventListener('click', () => {
    if (!armado) {
      armado = true;
      boton.textContent = 'Pulsa otra vez para borrar';
      boton.classList.add('armado');
      espera = setTimeout(() => { armado = false; boton.textContent = texto; boton.classList.remove('armado'); }, 3000);
      return;
    }
    clearTimeout(espera);
    armado = false;
    boton.textContent = texto;
    boton.classList.remove('armado');
    alConfirmar();
  });
  return () => { clearTimeout(espera); armado = false; boton.textContent = texto; boton.classList.remove('armado'); };
}
