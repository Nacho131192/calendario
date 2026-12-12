// Utilidades de fechas e importes en español.

const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

const dos = (n) => String(n).padStart(2, '0');

// Fecha local en formato AAAA-MM-DD.
export function claveFecha(fecha) {
  return `${fecha.getFullYear()}-${dos(fecha.getMonth() + 1)}-${dos(fecha.getDate())}`;
}

export function desdeClave(clave) {
  const [a, m, d] = clave.split('-').map(Number);
  return new Date(a, m - 1, d);
}

export function sumarDias(fecha, dias) {
  const f = new Date(fecha);
  f.setDate(f.getDate() + dias);
  return f;
}

export const nombreDia = (fecha) => DIAS[fecha.getDay()];
export const nombreMes = (fecha) => MESES[fecha.getMonth()];
const mayuscula = (t) => t.charAt(0).toUpperCase() + t.slice(1);

export function fechaLarga(fecha) {
  return `${mayuscula(nombreDia(fecha))}, ${fecha.getDate()} de ${nombreMes(fecha)}`;
}

export function fechaCorta(fecha) {
  return `${mayuscula(nombreDia(fecha))} ${fecha.getDate()}`;
}

export function saludo(fecha) {
  const h = fecha.getHours();
  if (h >= 6 && h < 14) return 'Buenos días';
  if (h >= 14 && h < 21) return 'Buenas tardes';
  return 'Buenas noches';
}

// ¿El evento ocurre en esta fecha (teniendo en cuenta la repetición)?
export function ocurreEl(evento, fecha) {
  const inicio = desdeClave(evento.fecha);
  if (fecha < inicio) return false;
  switch (evento.repeticion) {
    case 'semanal': return fecha.getDay() === inicio.getDay();
    case 'mensual': {
      // Si el mes no tiene ese día (p. ej. 31), cae en el último día del mes.
      const ultimo = new Date(fecha.getFullYear(), fecha.getMonth() + 1, 0).getDate();
      return fecha.getDate() === Math.min(inicio.getDate(), ultimo);
    }
    case 'anual': return fecha.getMonth() === inicio.getMonth() && fecha.getDate() === inicio.getDate();
    default: return claveFecha(fecha) === evento.fecha;
  }
}

// ---------- Fijos ----------

export const PASOS = { mensual: 1, bimestral: 2, trimestral: 3, anual: 12 };
export const NOMBRES_FRECUENCIA = { mensual: 'Mensual', bimestral: 'Cada 2 meses', trimestral: 'Cada 3 meses', anual: 'Anual' };

// Fecha del cargo número k (0 = el de fechaInicio), ajustando días 29-31 al fin de mes.
function cargoNumero(fijo, k) {
  const inicio = desdeClave(fijo.fechaInicio);
  const meses = inicio.getMonth() + k * (PASOS[fijo.frecuencia] ?? 1);
  const ultimo = new Date(inicio.getFullYear(), meses + 1, 0).getDate();
  return new Date(inicio.getFullYear(), meses, Math.min(inicio.getDate(), ultimo));
}

// Fechas (AAAA-MM-DD) de los cargos entre dos fechas, ambas incluidas.
export function ocurrenciasFijo(fijo, desde, hasta) {
  if (!fijo.fechaInicio) return [];
  const fin = fijo.fechaFin ? desdeClave(fijo.fechaFin) : null;
  const inicio = desdeClave(fijo.fechaInicio);
  const paso = PASOS[fijo.frecuencia] ?? 1;
  const mesesHastaDesde = (desde.getFullYear() - inicio.getFullYear()) * 12 + desde.getMonth() - inicio.getMonth();
  let k = Math.max(0, Math.floor(mesesHastaDesde / paso) - 1);
  const salida = [];
  for (; ; k++) {
    const f = cargoNumero(fijo, k);
    if (f > hasta || (fin && f > fin)) break;
    if (f >= desde) salida.push(claveFecha(f));
  }
  return salida;
}

// Cuántos cargos quedan desde hoy (incluido) hasta la fecha de fin.
export function cuotasRestantes(fijo, hoy) {
  if (!fijo.fechaInicio || !fijo.fechaFin) return null;
  return ocurrenciasFijo(fijo, hoy, desdeClave(fijo.fechaFin)).length;
}

// Fecha del último cargo si quedan `n` cargos contando desde `desde`.
export function fechaFinPorCuotas(fijo, n, desde) {
  if (!fijo.fechaInicio || !(n > 0)) return null;
  const lejos = new Date(desde.getFullYear() + Math.ceil(n * (PASOS[fijo.frecuencia] ?? 1) / 12) + 1, 0, 1);
  const cargos = ocurrenciasFijo({ ...fijo, fechaFin: null }, desde, lejos);
  return cargos[n - 1] ?? null;
}

export const fijoCompleto = (fijo) => !!fijo.fechaInicio;

// 1384.6 -> "1.384,60 €"
export function euros(cantidad, { signo = false } = {}) {
  const negativo = cantidad < 0;
  const [entera, decimales] = Math.abs(cantidad).toFixed(2).split('.');
  const conPuntos = entera.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const prefijo = negativo ? '−' : signo ? '+' : '';
  return `${prefijo}${conPuntos},${decimales} €`;
}

// Como leerImporte, pero admite un signo menos delante (saldo en números rojos).
export function leerImporteConSigno(texto) {
  const t = String(texto).trim().replace(/^[−–]/, '-');
  return t.startsWith('-') ? -leerImporte(t.slice(1)) : leerImporte(t);
}

// "1.384,60" o "12.5" -> número (o NaN)
export function leerImporte(texto) {
  const limpio = String(texto).trim().replace(/\s|€/g, '');
  const normal = limpio.includes(',') ? limpio.replace(/\./g, '').replace(',', '.') : limpio;
  if (!/^\d+(\.\d{1,2})?$/.test(normal)) return NaN;
  return Number(normal);
}

export function describirAviso(minutos) {
  if (minutos === 0) return 'a la hora';
  if (minutos % 1440 === 0) { const d = minutos / 1440; return `${d} ${d === 1 ? 'día' : 'días'} antes`; }
  if (minutos % 60 === 0) return `${minutos / 60} h antes`;
  return `${minutos} min antes`;
}
