import { test } from 'node:test';
import assert from 'node:assert/strict';
import { iniciosDeNomina, periodoDe, periodoAnterior, periodoSiguiente, dentro } from '../js/periodos.js';
import { desdeClave as d, claveFecha as k } from '../js/fechas.js';

const nomina = (fecha) => ({ tipo: 'ingreso', categoria: 'nomina', fecha });

test('la nómina del 27 de noviembre abre el periodo de diciembre', () => {
  const inicios = iniciosDeNomina([nomina('2026-11-27'), { tipo: 'gasto', categoria: 'comida', fecha: '2026-11-28' }]);
  const p = periodoDe(d('2026-12-12'), inicios);
  assert.equal(k(p.inicio), '2026-11-27');
  assert.equal(p.fin, null);
  assert.equal(p.nombre, 'Diciembre');
  assert.equal(p.etiqueta, 'desde el 27 nov');
  assert.equal(k(p.finEstimado), '2026-12-26');
  assert.ok(dentro('2026-11-27', p));
  assert.ok(dentro('2027-01-05', p));
  assert.ok(!dentro('2026-11-26', p));
});

test('si la siguiente nómina se adelanta, el periodo se cierra el día antes', () => {
  const inicios = iniciosDeNomina([nomina('2026-11-27'), nomina('2026-12-24')]);
  const dic = periodoDe(d('2026-12-12'), inicios);
  assert.equal(k(dic.fin), '2026-12-23');
  assert.equal(dic.etiqueta, '27 nov – 23 dic');
  const ene = periodoSiguiente(dic, inicios);
  assert.equal(ene.nombre, 'Enero');
  assert.equal(ene.anio, 2027);
  assert.equal(periodoSiguiente(ene, inicios), null);
});

test('antes de la primera nómina se usan meses de calendario recortados', () => {
  const inicios = iniciosDeNomina([nomina('2026-11-27')]);
  const nov = periodoAnterior(periodoDe(d('2026-12-01'), inicios), inicios);
  assert.equal(k(nov.inicio), '2026-11-01');
  assert.equal(k(nov.fin), '2026-11-26');
  assert.equal(nov.nombre, 'Noviembre');
  const oct = periodoAnterior(nov, inicios);
  assert.equal(k(oct.inicio), '2026-10-01');
  assert.equal(k(oct.fin), '2026-10-31');
  assert.equal(oct.etiqueta, '');
});

test('la paga extra cuenta como ingreso pero no abre periodo', () => {
  const inicios = iniciosDeNomina([nomina('2026-11-27'), { ...nomina('2026-12-15'), pagaExtra: true }, nomina('2026-12-18')]);
  assert.deepEqual(inicios, ['2026-11-27', '2026-12-18']);
});

test('sin nóminas, todo funciona por meses', () => {
  const p = periodoDe(d('2026-12-12'), []);
  assert.equal(k(p.inicio), '2026-12-01');
  assert.equal(k(p.fin), '2026-12-31');
  assert.equal(p.nombre, 'Diciembre');
});
