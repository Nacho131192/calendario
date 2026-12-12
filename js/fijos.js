// Cargos de los fijos en un intervalo de fechas.
import * as datos from './datos.js';
import { ocurrenciasFijo, desdeClave } from './fechas.js';

// [{ fijo, fecha, estado }] ordenados por fecha
export function cargosEntre(desde, hasta) {
  const salida = [];
  for (const fijo of datos.fijos()) {
    for (const fecha of ocurrenciasFijo(fijo, desde, hasta)) {
      salida.push({ fijo, fecha, estado: datos.estadoOcurrencia(fijo, fecha) });
    }
  }
  return salida.sort((a, b) => a.fecha.localeCompare(b.fecha));
}

export const pendientesEntre = (desde, hasta) => cargosEntre(desde, hasta).filter((c) => c.estado === 'pendiente');

// Pendientes de un mes (para la pantalla de movimientos), sin pasar de `tope`.
export function pendientesDelMes(primeroDelMes, tope) {
  const ultimo = new Date(primeroDelMes.getFullYear(), primeroDelMes.getMonth() + 1, 0);
  return pendientesEntre(primeroDelMes, ultimo < tope ? ultimo : tope);
}

export const fechaDe = desdeClave;
