import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ocurrenciasFijo, cuotasRestantes, fechaFinPorCuotas, ocurreEl, leerImporte, euros, desdeClave } from '../js/fechas.js';

const d = desdeClave;

test('cargos mensuales con día 31 caen en el último día del mes', () => {
  const f = { fechaInicio: '2026-01-31', frecuencia: 'mensual' };
  assert.deepEqual(ocurrenciasFijo(f, d('2026-01-01'), d('2026-04-30')), ['2026-01-31', '2026-02-28', '2026-03-31', '2026-04-30']);
});

test('frecuencias bimestral, trimestral y anual', () => {
  assert.deepEqual(ocurrenciasFijo({ fechaInicio: '2026-12-20', frecuencia: 'bimestral' }, d('2027-01-01'), d('2027-06-30')), ['2027-02-20', '2027-04-20', '2027-06-20']);
  assert.deepEqual(ocurrenciasFijo({ fechaInicio: '2026-11-05', frecuencia: 'trimestral' }, d('2027-01-01'), d('2027-12-31')), ['2027-02-05', '2027-05-05', '2027-08-05', '2027-11-05']);
  assert.deepEqual(ocurrenciasFijo({ fechaInicio: '2024-02-29', frecuencia: 'anual' }, d('2026-01-01'), d('2028-12-31')), ['2026-02-28', '2027-02-28', '2028-02-29']);
});

test('sin fecha de inicio no hay cargos; la fecha de fin los corta', () => {
  assert.deepEqual(ocurrenciasFijo({ fechaInicio: null, frecuencia: 'mensual' }, d('2026-01-01'), d('2026-12-31')), []);
  const f = { fechaInicio: '2026-12-14', fechaFin: '2027-02-14', frecuencia: 'mensual' };
  assert.deepEqual(ocurrenciasFijo(f, d('2026-12-01'), d('2027-12-31')), ['2026-12-14', '2027-01-14', '2027-02-14']);
});

test('cuotas restantes y fecha de fin a partir de cuotas', () => {
  const hipoteca = { fechaInicio: '2026-12-14', frecuencia: 'mensual' };
  const fin = fechaFinPorCuotas(hipoteca, 228, d('2026-12-12'));
  assert.equal(fin, '2045-11-14');
  assert.equal(cuotasRestantes({ ...hipoteca, fechaFin: fin }, d('2026-12-12')), 228);
  assert.equal(cuotasRestantes({ ...hipoteca, fechaFin: fin }, d('2026-12-15')), 227);
  assert.equal(cuotasRestantes(hipoteca, d('2026-12-12')), null);
});

test('eventos con repetición', () => {
  assert.ok(ocurreEl({ fecha: '2026-12-12', repeticion: 'semanal' }, d('2026-12-19')));
  assert.ok(!ocurreEl({ fecha: '2026-12-12', repeticion: 'semanal' }, d('2026-12-05')));
  assert.ok(ocurreEl({ fecha: '2026-01-31', repeticion: 'mensual' }, d('2026-02-28')));
});

test('importes', () => {
  assert.equal(leerImporte('1.384,60'), 1384.6);
  assert.equal(leerImporte('12,5'), 12.5);
  assert.ok(Number.isNaN(leerImporte('abc')));
  assert.equal(euros(1384.6), '1.384,60 €');
  assert.equal(euros(-5), '−5,00 €');
});
