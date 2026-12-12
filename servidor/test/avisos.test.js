import { test } from 'node:test';
import assert from 'node:assert/strict';
import { avisosPendientes, instanteMadrid, partesMadrid, textoAviso, ocurreEl, eventoDeFijo } from '../src/avisos.js';

const ev = (extra) => ({ id: 'e1', titulo: 'Revisión de la moto', fecha: '2026-12-12', hora: '10:00', repeticion: 'no', avisos: [60], ...extra });

test('instanteMadrid respeta invierno y verano', () => {
  assert.equal(new Date(instanteMadrid(2026, 12, 12, 10, 0)).toISOString(), '2026-12-12T09:00:00.000Z');
  assert.equal(new Date(instanteMadrid(2026, 7, 1, 10, 0)).toISOString(), '2026-07-01T08:00:00.000Z');
  assert.deepEqual(partesMadrid(new Date('2026-12-12T09:00:00Z')), { a: 2026, m: 12, d: 12, h: 10, min: 0 });
});

test('aviso 1 h antes salta a las 9:00 y no antes', () => {
  const nueve = instanteMadrid(2026, 12, 12, 9, 0);
  assert.equal(avisosPendientes([ev()], nueve - 60000).length, 0);
  const r = avisosPendientes([ev()], nueve);
  assert.equal(r.length, 1);
  assert.equal(r[0].clave, 'e1|2026-12-12|60');
  // Sigue dentro de la ventana de 10 minutos, pero no después.
  assert.equal(avisosPendientes([ev()], nueve + 9 * 60000).length, 1);
  assert.equal(avisosPendientes([ev()], nueve + 10 * 60000).length, 0);
});

test('aviso de 1 día antes cruza el cambio de día', () => {
  const e = ev({ fecha: '2026-12-13', hora: '00:30', avisos: [1440] });
  const r = avisosPendientes([e], instanteMadrid(2026, 12, 12, 0, 32));
  assert.equal(r.length, 1);
  assert.equal(r[0].fecha, '2026-12-13');
});

test('eventos que se repiten', () => {
  const semanal = ev({ repeticion: 'semanal' }); // sábado
  assert.equal(avisosPendientes([semanal], instanteMadrid(2026, 12, 19, 9, 0)).length, 1);
  assert.equal(avisosPendientes([semanal], instanteMadrid(2026, 12, 20, 9, 0)).length, 0);
  const mensual = ev({ fecha: '2026-01-31', repeticion: 'mensual' });
  assert.ok(ocurreEl(mensual, 2026, 2, 28));
  assert.ok(!ocurreEl(mensual, 2025, 12, 31));
  const anual = ev({ fecha: '2025-12-12', repeticion: 'anual' });
  assert.equal(avisosPendientes([anual], instanteMadrid(2026, 12, 12, 9, 0)).length, 1);
});

test('todo el día avisa respecto a las 9:00', () => {
  const e = ev({ hora: null, avisos: [0] });
  assert.equal(avisosPendientes([e], instanteMadrid(2026, 12, 12, 9, 0)).length, 1);
});

test('texto de la notificación', () => {
  const ahora = instanteMadrid(2026, 12, 12, 9, 0);
  const [p] = avisosPendientes([ev()], ahora);
  assert.deepEqual(textoAviso(p, ahora), { titulo: 'Revisión de la moto', cuerpo: 'Hoy a las 10:00', etiqueta: 'e1|2026-12-12' });
  const m = { evento: ev({ hora: '17:00' }), fecha: '2026-12-13', minutos: 1440 };
  assert.equal(textoAviso(m, ahora).cuerpo, 'Mañana a las 17:00');
});

test('los fijos avisan el día anterior a las 9:00 y respetan frecuencia y fin', () => {
  const fijo = eventoDeFijo({ id: 'h', nombre: 'Hipoteca', importe: 612, fechaInicio: '2026-12-14', frecuencia: 'mensual', fechaFin: '2027-01-14', avisos: [1440] });
  assert.equal(fijo.titulo, 'Hipoteca · 612,00 €');
  assert.equal(avisosPendientes([fijo], instanteMadrid(2026, 12, 13, 9, 0)).length, 1);
  assert.equal(avisosPendientes([fijo], instanteMadrid(2027, 1, 13, 9, 0)).length, 1);
  assert.equal(avisosPendientes([fijo], instanteMadrid(2027, 2, 13, 9, 0)).length, 0);
  const agua = eventoDeFijo({ id: 'a', nombre: 'Agua', importe: null, fechaInicio: '2026-12-20', frecuencia: 'bimestral', avisos: [0] });
  assert.equal(avisosPendientes([agua], instanteMadrid(2027, 2, 20, 9, 0)).length, 1);
  assert.equal(avisosPendientes([agua], instanteMadrid(2027, 1, 20, 9, 0)).length, 0);
  assert.equal(eventoDeFijo({ id: 's', nombre: 'Seguro', fechaInicio: null }), null);
  const fin = eventoDeFijo({ id: 'f', nombre: 'X', fechaInicio: '2026-01-31', frecuencia: 'mensual', avisos: [0] });
  assert.equal(avisosPendientes([fin], instanteMadrid(2026, 2, 28, 9, 0)).length, 1);
});

test('texto del aviso de un fijo', () => {
  const ahora = instanteMadrid(2026, 12, 13, 9, 0);
  const fijo = eventoDeFijo({ id: 'h', nombre: 'Hipoteca', importe: 612, fechaInicio: '2026-12-14', frecuencia: 'mensual', avisos: [1440] });
  const [p] = avisosPendientes([fijo], ahora);
  assert.equal(textoAviso(p, ahora).cuerpo, 'Cargo previsto mañana');
});

test('el aviso de la nómina habla de cobro', () => {
  const ahora = instanteMadrid(2026, 12, 27, 9, 0);
  const nomina = eventoDeFijo({ id: 'fijo-nomina', nombre: 'Nómina', tipo: 'ingreso', importe: 2150, fechaInicio: '2026-12-27', frecuencia: 'mensual', avisos: [0] });
  const [p] = avisosPendientes([nomina], ahora);
  assert.equal(textoAviso(p, ahora).cuerpo, 'Cobro previsto hoy');
});
