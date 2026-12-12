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

// 1384.6 -> "1.384,60 €"
export function euros(cantidad, { signo = false } = {}) {
  const negativo = cantidad < 0;
  const [entera, decimales] = Math.abs(cantidad).toFixed(2).split('.');
  const conPuntos = entera.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const prefijo = negativo ? '−' : signo ? '+' : '';
  return `${prefijo}${conPuntos},${decimales} €`;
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
