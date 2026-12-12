// Cuentas de dinero por periodo (de nómina a nómina).
import * as datos from './datos.js';
import { iniciosDeNomina, periodoDe, periodoAnterior, periodoSiguiente, dentro } from './periodos.js';

export const inicios = () => iniciosDeNomina(datos.movimientos());

export function hoy() {
  const a = new Date();
  return new Date(a.getFullYear(), a.getMonth(), a.getDate());
}

export const periodoActual = () => periodoDe(hoy(), inicios());
export const anterior = (p) => periodoAnterior(p, inicios());
export const siguiente = (p) => periodoSiguiente(p, inicios());
// Vuelve a calcular un periodo (por si se ha apuntado o borrado una nómina).
export const recalcular = (p) => periodoDe(p.inicio, inicios());

export const movimientosDe = (p) => datos.movimientos().filter((m) => dentro(m.fecha, p));

// { ingresos, gastos, queda, porCategoria: { id: importe de gasto } }
export function totales(p) {
  const t = { ingresos: 0, gastos: 0, porCategoria: {} };
  for (const m of movimientosDe(p)) {
    if (m.tipo === 'ingreso') { t.ingresos += m.importe; continue; }
    t.gastos += m.importe;
    t.porCategoria[m.categoria] = (t.porCategoria[m.categoria] ?? 0) + m.importe;
  }
  t.queda = t.ingresos - t.gastos;
  return t;
}
