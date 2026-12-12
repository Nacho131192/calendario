// Periodos de dinero: de una nómina a la siguiente.
// Antes de la primera nómina apuntada se usan meses de calendario.
import { claveFecha, desdeClave, sumarDias } from './fechas.js';

const MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
const CORTOS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
// Una nómina a menos de estos días de la anterior (p. ej. una paga extra) no abre periodo nuevo.
const SEPARACION_MINIMA = 10;

const corta = (f) => `${f.getDate()} ${CORTOS[f.getMonth()]}`;

// Fechas de inicio de periodo a partir de los movimientos.
export function iniciosDeNomina(movimientos) {
  const fechas = [...new Set(movimientos
    .filter((m) => m.tipo === 'ingreso' && m.categoria === 'nomina')
    .map((m) => m.fecha))].sort();
  const inicios = [];
  for (const f of fechas) {
    const anterior = inicios.at(-1);
    if (!anterior || (desdeClave(f) - desdeClave(anterior)) / 86400000 >= SEPARACION_MINIMA) inicios.push(f);
  }
  return inicios;
}

function nombrePorInicio(inicio) {
  // Si se cobra en la segunda quincena, el periodo es del mes siguiente.
  const mes = inicio.getDate() > 15 ? new Date(inicio.getFullYear(), inicio.getMonth() + 1, 1) : inicio;
  return { nombre: MESES[mes.getMonth()], anio: mes.getFullYear() };
}

/**
 * Periodo que contiene la fecha.
 * { inicio, fin (Date o null si sigue abierto), finEstimado, nombre, anio, etiqueta, porNomina }
 */
export function periodoDe(fecha, inicios) {
  const clave = claveFecha(fecha);
  const i = inicios.findLastIndex((f) => f <= clave);
  if (i >= 0) {
    const inicio = desdeClave(inicios[i]);
    const fin = inicios[i + 1] ? sumarDias(desdeClave(inicios[i + 1]), -1) : null;
    const finEstimado = fin ?? sumarDias(new Date(inicio.getFullYear(), inicio.getMonth() + 1, inicio.getDate()), -1);
    return {
      inicio, fin, finEstimado, ...nombrePorInicio(inicio), porNomina: true,
      etiqueta: fin ? `${corta(inicio)} – ${corta(fin)}` : `desde el ${corta(inicio)}`,
    };
  }
  // Mes de calendario, cortado antes de la primera nómina.
  const inicio = new Date(fecha.getFullYear(), fecha.getMonth(), 1);
  let fin = new Date(fecha.getFullYear(), fecha.getMonth() + 1, 0);
  if (inicios[0] && desdeClave(inicios[0]) <= fin) fin = sumarDias(desdeClave(inicios[0]), -1);
  return {
    inicio, fin, finEstimado: fin, nombre: MESES[inicio.getMonth()], anio: inicio.getFullYear(), porNomina: false,
    etiqueta: fin.getDate() === new Date(fecha.getFullYear(), fecha.getMonth() + 1, 0).getDate() ? '' : `${corta(inicio)} – ${corta(fin)}`,
  };
}

export const periodoAnterior = (p, inicios) => periodoDe(sumarDias(p.inicio, -1), inicios);
// El periodo abierto (el actual, sin nómina siguiente) no tiene siguiente.
export const periodoSiguiente = (p, inicios) => (p.fin ? periodoDe(sumarDias(p.fin, 1), inicios) : null);

// ¿Cae la fecha (AAAA-MM-DD) dentro del periodo?
export function dentro(clave, p) {
  return clave >= claveFecha(p.inicio) && (!p.fin || clave <= claveFecha(p.fin));
}

export const mismoPeriodo = (a, b) => claveFecha(a.inicio) === claveFecha(b.inicio);
