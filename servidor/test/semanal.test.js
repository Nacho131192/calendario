import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tocaResumen, resumenSemanal } from '../src/semanal.js';
import { instanteMadrid } from '../src/avisos.js';

test('solo toca el domingo de 21:00 a 21:09, hora de Madrid', () => {
  assert.equal(tocaResumen(instanteMadrid(2026, 12, 13, 21, 0)), '2026-12-13');
  assert.equal(tocaResumen(instanteMadrid(2026, 12, 13, 21, 9)), '2026-12-13');
  assert.equal(tocaResumen(instanteMadrid(2026, 12, 13, 21, 10)), null);
  assert.equal(tocaResumen(instanteMadrid(2026, 12, 12, 21, 0)), null);
});

test('texto del resumen semanal', () => {
  const g = (fecha, importe, categoria) => ({ tipo: 'gasto', fecha, importe, categoria });
  const r = resumenSemanal([g('2026-12-07', 50, 'comida'), g('2026-12-13', 70.3, 'comida'), g('2026-12-10', 90, 'ocio'),
    g('2026-12-06', 999, 'ocio'), { tipo: 'ingreso', fecha: '2026-12-08', importe: 2000, categoria: 'nomina' }], '2026-12-13');
  assert.equal(r.cuerpo, 'Has gastado 210,30 € esta semana, sobre todo en comida (120,30 €).');
  assert.match(resumenSemanal([], '2026-12-13').cuerpo, /no has apuntado/);
});
