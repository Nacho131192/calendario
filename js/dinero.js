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
export const periodoDeFecha = (fecha) => periodoDe(fecha, inicios());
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

// ---------- Previsión hasta la próxima nómina ----------

import { pendientesEntre } from './fijos.js';
import { sumarDias, desdeClave } from './fechas.js';

const esNomina = (fijo) => fijo.tipo === 'ingreso' && fijo.categoria === 'nomina';

/**
 * Cuánto quedará el día antes de la próxima nómina si no se gasta nada más,
 * descontando los fijos pendientes hasta entonces.
 * { fecha (Date de la próxima nómina), importe, base: 'cuenta'|'periodo', gastos: [...], sinImporte: [...] }
 */
export function prevision() {
  const periodo = periodoActual();
  const h = hoy();
  const nomina = pendientesEntre(h, sumarDias(h, 62)).find((c) => esNomina(c.fijo));
  const fecha = nomina ? desdeClave(nomina.fecha) : sumarDias(periodo.finEstimado, 1);
  const hasta = sumarDias(fecha, -1);
  const cuenta = saldoCuenta();
  let importe = cuenta ? cuenta.total : totales(periodo).queda;
  const gastos = [];
  const sinImporte = [];
  if (hasta >= periodo.inicio) {
    for (const c of pendientesEntre(periodo.inicio, hasta)) {
      if (esNomina(c.fijo)) continue;
      if (c.fijo.importe == null) { sinImporte.push(c); continue; }
      importe += c.fijo.tipo === 'ingreso' ? c.fijo.importe : -c.fijo.importe;
      if (c.fijo.tipo === 'gasto') gastos.push(c);
    }
  }
  return { fecha, importe, base: cuenta ? 'cuenta' : 'periodo', gastos, sinImporte };
}

// ---------- Límites por categoría (orientativos) ----------

export function limites() {
  return datos.obtener('ajustes', 'limites')?.valores ?? {};
}

export function fijarLimites(valores) {
  datos.guardarItem('ajustes', { id: 'limites', valores });
}

export function gastadoEnCategoria(id, periodo) {
  return movimientosDe(periodo).filter((m) => m.tipo === 'gasto' && m.categoria === id).reduce((n, m) => n + m.importe, 0);
}

// [{ id, nombre, gastado, limite, porcentaje }] de las categorías con límite
export function estadoLimites(periodo) {
  return Object.entries(limites()).map(([id, limite]) => {
    const gastado = gastadoEnCategoria(id, periodo);
    return { id, nombre: datos.categoria('gasto', id)?.nombre ?? id, gastado, limite, porcentaje: Math.round((gastado / limite) * 100) };
  }).sort((a, b) => b.porcentaje - a.porcentaje);
}

export const UMBRAL_AVISO = 80;
