// Cuentas de dinero por periodo (de nómina a nómina).
import * as datos from './datos.js';
import { iniciosDeNomina, periodoDe, periodoAnterior, periodoSiguiente, dentro } from './periodos.js';
import { claveFecha } from './fechas.js';

const claveHoy = () => claveFecha(new Date());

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

// ---------- Total en la cuenta ----------

// El saldo que Nacho indicó de su banco, más lo apuntado después.
// Cuenta lo apuntado con fecha posterior, o del mismo día pero creado después de ajustar.
// Lo que tiene fecha futura aún no se suma.
export function saldoCuenta() {
  const ajuste = datos.obtener('ajustes', 'saldo');
  if (!ajuste) return null;
  const limite = claveHoy();
  let total = ajuste.importe;
  for (const m of datos.movimientos()) {
    if (m.fecha > limite) continue;
    const despues = m.fecha > ajuste.fecha || (m.fecha === ajuste.fecha && (m.creado ?? '') > ajuste.fijadoEn);
    if (despues) total += m.tipo === 'ingreso' ? m.importe : -m.importe;
  }
  return { total, fecha: ajuste.fecha };
}

export function fijarSaldo(importe) {
  const ahora = new Date();
  datos.guardarItem('ajustes', { id: 'saldo', importe, fecha: claveHoy(), fijadoEn: ahora.toISOString() });
}
