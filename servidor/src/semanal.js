// Resumen de la semana por notificación (domingo a las 21:00, hora de Madrid).
import { partesMadrid } from './avisos.js';

const CATEGORIAS = {
  vivienda: 'Vivienda', comida: 'Comida', transporte: 'Transporte', vehiculos: 'Vehículos', ocio: 'Ocio', gimnasio: 'Gimnasio', caprichos: 'Caprichos', regalos: 'Regalos', compromisos: 'Compromisos',
  suscripciones: 'Suscripciones', seguros: 'Seguros', prestamos: 'Préstamos', suministros: 'Suministros', extra: 'Extra',
};

const dos = (n) => String(n).padStart(2, '0');
const euros = (n) => `${n.toFixed(2).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, '.')} €`;

// ¿Toca enviar ahora? Domingo entre las 21:00 y las 21:09.
export function tocaResumen(ahora) {
  const p = partesMadrid(new Date(ahora));
  const dia = new Date(Date.UTC(p.a, p.m - 1, p.d)).getUTCDay();
  return dia === 0 && p.h === 21 && p.min < 10 ? `${p.a}-${dos(p.m)}-${dos(p.d)}` : null;
}

// Lunes a domingo de la semana que termina en `domingo` (AAAA-MM-DD).
export function resumenSemanal(movimientos, domingo) {
  const [a, m, d] = domingo.split('-').map(Number);
  const lunesUtc = new Date(Date.UTC(a, m - 1, d - 6));
  const lunes = `${lunesUtc.getUTCFullYear()}-${dos(lunesUtc.getUTCMonth() + 1)}-${dos(lunesUtc.getUTCDate())}`;
  const gastos = movimientos.filter((x) => x.tipo === 'gasto' && x.fecha >= lunes && x.fecha <= domingo);
  if (!gastos.length) {
    return { titulo: 'Tu semana', cuerpo: 'Esta semana no has apuntado ningún gasto. ¿Se te ha olvidado alguno?', etiqueta: `semanal|${domingo}` };
  }
  const total = gastos.reduce((n, x) => n + x.importe, 0);
  const porCat = {};
  for (const x of gastos) porCat[x.categoria] = (porCat[x.categoria] ?? 0) + x.importe;
  const [cat, importe] = Object.entries(porCat).sort((p, q) => q[1] - p[1])[0];
  return {
    titulo: 'Tu semana',
    cuerpo: `Has gastado ${euros(total)} esta semana, sobre todo en ${(CATEGORIAS[cat] ?? cat).toLowerCase()} (${euros(importe)}).`,
    etiqueta: `semanal|${domingo}`,
  };
}
