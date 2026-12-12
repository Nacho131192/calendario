// Hojas (formularios) para crear, editar y borrar.
import * as datos from './datos.js';
import {
  claveFecha, desdeClave, fechaLarga, euros, leerImporte, ocurreEl,
  NOMBRES_FRECUENCIA, cuotasRestantes, fechaFinPorCuotas, ocurrenciasFijo,
} from './fechas.js';
import { html, avisar, prepararBorrado, filaEvento, filaFijoPendiente, iconoCategoria, COLOR_FIJO } from './ui.js';
import { cargosEntre } from './fijos.js';
import * as dinero from './dinero.js';
import { leerImporteConSigno } from './fechas.js';

const $ = (id) => document.getElementById(id);
const hojas = {
  evento: $('hoja-evento'), movimiento: $('hoja-movimiento'), fijo: $('hoja-fijo'),
  confirmar: $('hoja-confirmar'), dia: $('hoja-dia'), fijos: $('hoja-fijos'), saldo: $('hoja-saldo'),
  categoria: $('hoja-categoria'),
  limites: $('hoja-limites'),
  buscar: $('hoja-buscar'),
};
const forms = { evento: $('form-evento'), movimiento: $('form-movimiento'), fijo: $('form-fijo'), confirmar: $('form-confirmar'), saldo: $('form-saldo') };

const hoyClave = () => claveFecha(new Date());
const importeTexto = (n) => (n == null ? '' : String(n.toFixed(2)).replace('.', ','));

function rellenarCategorias(select, tipo, elegida) {
  select.innerHTML = datos.categorias(tipo)
    .map((c) => `<option value="${html(c.id)}"${c.id === elegida ? ' selected' : ''}>${html(c.nombre)}</option>`).join('');
}

function modoEdicion(form, editando) {
  form.querySelectorAll('[data-solo-edicion]').forEach((el) => { el.hidden = !editando; });
}

function validarImporte(input, obligatorio = true) {
  const texto = input.value.trim();
  if (!texto && !obligatorio) return null;
  const valor = leerImporte(texto);
  if (!(valor > 0)) {
    input.setCustomValidity('Escribe un importe válido, por ejemplo 12,50');
    input.reportValidity();
    return undefined;
  }
  return valor;
}

// ---------- Evento ----------

export function abrirEvento(id = null, fecha = null) {
  const f = forms.evento;
  const evento = id ? datos.obtener('evento', id) : null;
  f.reset();
  rellenarCategorias(f.categoria, 'evento', evento?.categoria);
  $('titulo-hoja-evento').textContent = evento ? 'Editar evento' : 'Nuevo evento';
  f.id.value = evento?.id ?? '';
  f.titulo.value = evento?.titulo ?? '';
  f.fecha.value = evento?.fecha ?? fecha ?? hoyClave();
  f.hora.value = evento?.hora ?? '';
  f.todoElDia.checked = !!evento && !evento.hora;
  f.hora.disabled = f.todoElDia.checked;
  f.repeticion.value = evento?.repeticion ?? 'no';
  f.nota.value = evento?.nota ?? '';
  const atajos = new Set(['0', '15', '60', '1440']);
  const avisos = evento?.avisos ?? [];
  f.querySelectorAll('input[name="aviso"]').forEach((i) => { i.checked = avisos.map(String).includes(i.value); });
  const propio = avisos.find((m) => !atajos.has(String(m)));
  if (propio != null) {
    const unidad = propio % 1440 === 0 ? 1440 : propio % 60 === 0 ? 60 : 1;
    f.avisoCantidad.value = propio / unidad;
    f.avisoUnidad.value = String(unidad);
  }
  modoEdicion(f, !!evento);
  reiniciarBorrados.evento();
  hojas.evento.showModal();
}

forms.evento.todoElDia.addEventListener('change', () => {
  const f = forms.evento;
  f.hora.disabled = f.todoElDia.checked;
  if (f.todoElDia.checked) f.hora.value = '';
});

forms.evento.addEventListener('submit', (e) => {
  e.preventDefault();
  const f = forms.evento;
  const avisos = [...f.querySelectorAll('input[name="aviso"]:checked')].map((i) => Number(i.value));
  const cantidad = Number(f.avisoCantidad.value);
  if (cantidad > 0) avisos.push(cantidad * Number(f.avisoUnidad.value));
  datos.guardarItem('evento', {
    ...(f.id.value ? { id: f.id.value } : {}),
    titulo: f.titulo.value.trim(),
    fecha: f.fecha.value,
    hora: f.todoElDia.checked || !f.hora.value ? null : f.hora.value,
    categoria: f.categoria.value,
    repeticion: f.repeticion.value,
    avisos: [...new Set(avisos)].sort((a, b) => a - b),
    nota: f.nota.value.trim(),
  });
  hojas.evento.close();
  avisar(f.id.value ? 'Evento actualizado' : 'Evento guardado');
});

// ---------- Movimiento ----------

export function abrirMovimiento(id = null) {
  const f = forms.movimiento;
  const m = id ? datos.obtener('movimiento', id) : null;
  f.reset();
  $('titulo-hoja-movimiento').textContent = m ? 'Editar movimiento' : 'Nuevo movimiento';
  f.id.value = m?.id ?? '';
  f.tipo.value = m?.tipo ?? 'gasto';
  rellenarCategorias(f.categoria, f.tipo.value, m?.categoria);
  f.importe.value = importeTexto(m?.importe);
  f.importe.setCustomValidity('');
  f.fecha.value = m?.fecha ?? hoyClave();
  f.nota.value = m?.nota ?? '';
  f.pagaExtra.checked = !!m?.pagaExtra;
  actualizarPagaExtra();
  categoriaElegida = !!m;
  prepararRapido();
  const notaFijo = f.querySelector('[data-nota-fijo]');
  const fijo = m?.fijoId ? datos.obtener('fijo', m.fijoId) : null;
  notaFijo.hidden = !m?.fijoId;
  notaFijo.textContent = m?.fijoId
    ? `Cargo del fijo «${fijo?.nombre ?? 'borrado'}». Si lo borras, volverá a aparecer como pendiente.` : '';
  modoEdicion(f, !!m);
  reiniciarBorrados.movimiento();
  f.dataset.anterior = m ? JSON.stringify({ categoria: m.categoria, fecha: m.fecha, tipo: m.tipo }) : '';
  hojas.movimiento.showModal();
  if (!m) f.importe.focus();
}

// ---------- Apuntar más rápido ----------
// Notas ya usadas (autocompletar) y las categorías más usadas en los últimos 90 días.

let categoriaElegida = false;

function recientes(tipo) {
  const limite = claveFecha(new Date(Date.now() - 90 * 86400000));
  return datos.movimientos().filter((m) => m.tipo === tipo && m.fecha >= limite);
}

function prepararRapido() {
  const f = forms.movimiento;
  const tipo = f.tipo.value;
  // Notas: la más reciente de cada texto, con su categoría.
  const notas = new Map();
  for (const m of [...datos.movimientos()].filter((x) => x.tipo === tipo && x.nota).sort((a, b) => b.fecha.localeCompare(a.fecha))) {
    const clave = m.nota.trim().toLowerCase();
    if (!notas.has(clave)) notas.set(clave, m);
  }
  $('notas-previas').innerHTML = [...notas.values()].slice(0, 80).map((m) => `<option value="${html(m.nota)}"></option>`).join('');
  f.dataset.notas = JSON.stringify(Object.fromEntries([...notas].map(([k, m]) => [k, m.categoria])));
  // Categorías más usadas
  const cuenta = {};
  for (const m of recientes(tipo)) cuenta[m.categoria] = (cuenta[m.categoria] ?? 0) + 1;
  const top = Object.entries(cuenta).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([id]) => datos.categoria(tipo, id)).filter(Boolean);
  const caja = f.querySelector('[data-rapidas]');
  caja.innerHTML = top.map((c) => `<button type="button" class="chip-rapido${c.id === f.categoria.value && categoriaElegida ? ' activo' : ''}" data-rapida="${html(c.id)}">${html(c.nombre)}</button>`).join('');
  caja.hidden = !top.length;
}

forms.movimiento.querySelector('[data-rapidas]').addEventListener('click', (e) => {
  const b = e.target.closest('[data-rapida]');
  if (!b) return;
  forms.movimiento.categoria.value = b.dataset.rapida;
  categoriaElegida = true;
  actualizarPagaExtra();
  prepararRapido();
});

// Al escribir una nota ya usada, se pone sola su categoría (si no la has elegido tú).
forms.movimiento.nota.addEventListener('input', () => {
  const f = forms.movimiento;
  if (categoriaElegida) return;
  const notas = JSON.parse(f.dataset.notas || '{}');
  const cat = notas[f.nota.value.trim().toLowerCase()];
  if (cat && [...f.categoria.options].some((o) => o.value === cat)) {
    f.categoria.value = cat;
    actualizarPagaExtra();
    prepararRapido();
  }
});

// La casilla de paga extra solo aparece en ingresos de nómina.
function actualizarPagaExtra() {
  const f = forms.movimiento;
  const esNomina = f.tipo.value === 'ingreso' && f.categoria.value === 'nomina';
  f.querySelector('[data-paga-extra]').hidden = !esNomina;
  f.querySelector('[data-ayuda-nomina]').hidden = !esNomina;
  if (!esNomina) f.pagaExtra.checked = false;
}

forms.movimiento.querySelectorAll('input[name="tipo"]').forEach((radio) => {
  radio.addEventListener('change', () => {
    rellenarCategorias(forms.movimiento.categoria, forms.movimiento.tipo.value);
    categoriaElegida = false;
    actualizarPagaExtra();
    prepararRapido();
  });
});
forms.movimiento.categoria.addEventListener('change', () => { categoriaElegida = true; actualizarPagaExtra(); prepararRapido(); });
forms.movimiento.importe.addEventListener('input', () => forms.movimiento.importe.setCustomValidity(''));

forms.movimiento.addEventListener('submit', (e) => {
  e.preventDefault();
  const f = forms.movimiento;
  const importe = validarImporte(f.importe);
  if (importe === undefined) return;
  const antes = f.tipo.value === 'gasto' ? porcentajeLimite(f.categoria.value, f.fecha.value) : null;
  datos.guardarItem('movimiento', {
    ...(f.id.value ? { id: f.id.value } : {}),
    tipo: f.tipo.value,
    importe,
    fecha: f.fecha.value,
    categoria: f.categoria.value,
    pagaExtra: f.pagaExtra.checked,
    nota: f.nota.value.trim(),
  });
  hojas.movimiento.close();
  const cartel = f.tipo.value === 'gasto' ? cartelLimite(f.categoria.value, f.fecha.value, antes) : null;
  if (cartel) avisar(cartel, 5000);
  else avisar(f.id.value ? 'Movimiento actualizado' : f.tipo.value === 'gasto' ? 'Gasto guardado' : 'Ingreso guardado');
});

// ---------- Fijo ----------

function actualizarFin() {
  const f = forms.fijo;
  f.querySelectorAll('[data-fin]').forEach((el) => { el.hidden = el.dataset.fin !== f.modoFin.value; });
  const resumen = f.querySelector('[data-resumen-fin]');
  const borrador = { fechaInicio: f.fechaInicio.value || null, frecuencia: f.frecuencia.value };
  const hoy = desdeClave(hoyClave());
  let texto = '';
  if (f.modoFin.value === 'cuotas' && Number(f.cuotas.value) > 0) {
    const fin = fechaFinPorCuotas(borrador, Number(f.cuotas.value), hoy);
    texto = fin ? `Último cargo: ${fechaLarga(desdeClave(fin)).toLowerCase()} de ${fin.slice(0, 4)}.` : 'Pon primero la fecha del próximo cargo.';
  } else if (f.modoFin.value === 'fecha' && f.fechaFin.value && borrador.fechaInicio) {
    const n = cuotasRestantes({ ...borrador, fechaFin: f.fechaFin.value }, hoy);
    texto = `Quedan ${n} ${n === 1 ? 'cargo' : 'cargos'}.`;
  }
  resumen.textContent = texto;
}

export function abrirFijo(id = null) {
  const f = forms.fijo;
  const fijo = id ? datos.obtener('fijo', id) : null;
  f.reset();
  $('titulo-hoja-fijo').textContent = fijo ? 'Editar fijo' : 'Nuevo fijo';
  f.id.value = fijo?.id ?? '';
  f.tipo.value = fijo?.tipo ?? 'gasto';
  rellenarCategorias(f.categoria, f.tipo.value, fijo?.categoria);
  f.nombre.value = fijo?.nombre ?? '';
  f.importe.value = importeTexto(fijo?.importe);
  f.importe.setCustomValidity('');
  f.frecuencia.value = fijo?.frecuencia ?? 'mensual';
  f.fechaInicio.value = fijo?.fechaInicio ?? '';
  f.modoFin.value = fijo?.fechaFin ? 'fecha' : 'nunca';
  f.fechaFin.value = fijo?.fechaFin ?? '';
  f.aviso.value = fijo ? String(fijo.avisos?.[0] ?? '') : '1440';
  f.nota.value = fijo?.nota ?? '';
  modoEdicion(f, !!fijo);
  actualizarFin();
  reiniciarBorrados.fijo();
  hojas.fijo.showModal();
}

['modoFin', 'cuotas', 'fechaFin', 'fechaInicio', 'frecuencia'].forEach((n) => forms.fijo[n].addEventListener('input', actualizarFin));
forms.fijo.querySelectorAll('input[name="tipo"]').forEach((radio) => {
  radio.addEventListener('change', () => rellenarCategorias(forms.fijo.categoria, forms.fijo.tipo.value));
});
forms.fijo.importe.addEventListener('input', () => forms.fijo.importe.setCustomValidity(''));

forms.fijo.addEventListener('submit', (e) => {
  e.preventDefault();
  const f = forms.fijo;
  const importe = validarImporte(f.importe, false);
  if (importe === undefined) return;
  const fechaInicio = f.fechaInicio.value || null;
  let fechaFin = null;
  if (f.modoFin.value === 'fecha') fechaFin = f.fechaFin.value || null;
  if (f.modoFin.value === 'cuotas') {
    fechaFin = fechaFinPorCuotas({ fechaInicio, frecuencia: f.frecuencia.value }, Number(f.cuotas.value), desdeClave(hoyClave()));
    if (!fechaFin) {
      f.cuotas.setCustomValidity('Pon la fecha del próximo cargo y el número de cuotas');
      f.cuotas.reportValidity();
      f.cuotas.addEventListener('input', () => f.cuotas.setCustomValidity(''), { once: true });
      return;
    }
  }
  const anterior = f.id.value ? datos.obtener('fijo', f.id.value) : null;
  datos.guardarItem('fijo', {
    ...(f.id.value ? { id: f.id.value } : {}),
    tipo: f.tipo.value,
    nombre: f.nombre.value.trim(),
    importe,
    categoria: f.categoria.value,
    frecuencia: f.frecuencia.value,
    fechaInicio,
    fechaFin,
    avisos: f.aviso.value === '' ? [] : [Number(f.aviso.value)],
    omitidos: anterior?.omitidos ?? [],
    nota: f.nota.value.trim(),
  });
  hojas.fijo.close();
  avisar(anterior ? 'Fijo actualizado' : 'Fijo guardado');
});

// ---------- Confirmar un cargo fijo ----------

export function abrirConfirmar(fijoId, fecha) {
  const f = forms.confirmar;
  const fijo = datos.obtener('fijo', fijoId);
  if (!fijo) return;
  f.reset();
  f.dataset.fijo = fijoId;
  f.dataset.ocurrencia = fecha;
  $('titulo-hoja-confirmar').textContent = fijo.nombre;
  const ingreso = fijo.tipo === 'ingreso';
  f.querySelector('[data-detalle]').textContent = ingreso
    ? `Cobro previsto el ${fechaLarga(desdeClave(fecha)).toLowerCase()}. Ajusta la cantidad si este mes ha sido distinta (horas extra…) y la fecha si has cobrado otro día.`
    : `Cargo previsto el ${fechaLarga(desdeClave(fecha)).toLowerCase()}${fijo.importe == null ? '. Escribe el importe que te han cobrado.' : '.'}`;
  f.querySelector('[data-texto-fecha]').textContent = ingreso ? 'Fecha del cobro' : 'Fecha del cargo';
  f.querySelector('[data-texto-confirmar]').textContent = ingreso ? 'Confirmar cobro' : 'Confirmar cargo';
  f.querySelector('[data-omitir]').textContent = ingreso ? 'Este mes no hubo cobro' : 'Este mes no hubo cargo';
  f.importe.value = importeTexto(fijo.importe);
  f.importe.setCustomValidity('');
  f.fecha.value = fecha;
  f.guardarImporte.checked = false;
  f.guardarImporte.closest('label').hidden = fijo.importe == null;
  hojas.confirmar.showModal();
  if (fijo.importe == null) f.importe.focus();
}

forms.confirmar.importe.addEventListener('input', () => forms.confirmar.importe.setCustomValidity(''));

forms.confirmar.addEventListener('submit', (e) => {
  e.preventDefault();
  const f = forms.confirmar;
  const fijo = datos.obtener('fijo', f.dataset.fijo);
  const importe = validarImporte(f.importe);
  if (importe === undefined || !fijo) return;
  datos.guardarItem('movimiento', {
    tipo: fijo.tipo,
    importe,
    fecha: f.fecha.value,
    categoria: fijo.categoria,
    nota: fijo.nombre,
    fijoId: fijo.id,
    ocurrencia: f.dataset.ocurrencia,
  });
  if (f.guardarImporte.checked) datos.guardarItem('fijo', { id: fijo.id, importe });
  hojas.confirmar.close();
  avisar(`Confirmado: ${fijo.nombre}`);
});

forms.confirmar.querySelector('[data-omitir]').addEventListener('click', () => {
  const f = forms.confirmar;
  const fijo = datos.obtener('fijo', f.dataset.fijo);
  if (!fijo) return;
  datos.guardarItem('fijo', { id: fijo.id, omitidos: [...new Set([...(fijo.omitidos ?? []), f.dataset.ocurrencia])] });
  hojas.confirmar.close();
  avisar('Marcado sin cargo');
});

// ---------- Saldo de la cuenta ----------

export function abrirSaldo() {
  const f = forms.saldo;
  f.reset();
  const cuenta = dinero.saldoCuenta();
  f.importe.value = cuenta ? importeTexto(Math.abs(cuenta.total)).replace(/^/, cuenta.total < 0 ? '-' : '') : '';
  f.importe.setCustomValidity('');
  hojas.saldo.showModal();
}

forms.saldo.importe.addEventListener('input', () => forms.saldo.importe.setCustomValidity(''));
forms.saldo.addEventListener('submit', (e) => {
  e.preventDefault();
  const f = forms.saldo;
  const importe = leerImporteConSigno(f.importe.value);
  if (!Number.isFinite(importe)) {
    f.importe.setCustomValidity('Escribe una cantidad válida, por ejemplo 2.345,67');
    f.importe.reportValidity();
    return;
  }
  dinero.fijarSaldo(importe);
  hojas.saldo.close();
  avisar('Saldo guardado');
});

// ---------- Día del calendario ----------

export function abrirDia(fecha) {
  hojas.dia.dataset.fecha = fecha;
  pintarDia();
  hojas.dia.showModal();
}

function pintarDia() {
  const fecha = hojas.dia.dataset.fecha;
  const dia = desdeClave(fecha);
  $('titulo-hoja-dia').textContent = fechaLarga(dia);
  const cargos = cargosEntre(dia, dia).filter((c) => c.estado !== 'omitido');
  const eventos = datos.eventos().filter((e) => ocurreEl(e, dia)).sort((a, b) => (a.hora ?? '').localeCompare(b.hora ?? ''));
  const filas = [
    ...cargos.map((c) => (c.estado === 'pendiente' ? filaFijoPendiente(c.fijo, c.fecha) : filaCargoHecho(c))),
    ...eventos.map(filaEvento),
  ];
  hojas.dia.querySelector('[data-lista]').innerHTML = filas.length ? filas.join('') : '<p class="vacio">Nada apuntado este día.</p>';
}

function filaCargoHecho({ fijo, fecha }) {
  const m = datos.movimientoDeFijo(fijo.id, fecha);
  return `
    <button class="fila" data-editar-movimiento="${html(m.id)}">
      ${iconoCategoria(datos.categoria(fijo.tipo, fijo.categoria) ?? COLOR_FIJO)}
      <span class="fila-texto">
        <span class="fila-titulo">${html(fijo.nombre)} · ${euros(m.importe)}</span>
        <span class="fila-detalle">Fijo confirmado</span>
      </span>
    </button>`;
}

hojas.dia.querySelector('[data-nuevo-en-dia]').addEventListener('click', () => abrirEvento(null, hojas.dia.dataset.fecha));

// ---------- Gastos de una categoría (desde el resumen) ----------

let categoriaAbierta = null;

export function abrirCategoria(id, periodo) {
  categoriaAbierta = { id, periodo };
  pintarCategoria();
  hojas.categoria.showModal();
}

function pintarCategoria() {
  const { id, periodo } = categoriaAbierta;
  const cat = datos.categoria('gasto', id) ?? { nombre: 'Sin categoría' };
  const gastos = dinero.movimientosDe(dinero.recalcular(periodo))
    .filter((m) => m.tipo === 'gasto' && m.categoria === id)
    .sort((a, b) => b.fecha.localeCompare(a.fecha) || b.importe - a.importe);
  const total = gastos.reduce((n, m) => n + m.importe, 0);
  $('titulo-hoja-categoria').textContent = cat.nombre;
  hojas.categoria.querySelector('[data-subtitulo]').textContent =
    `${periodo.nombre} ${periodo.anio}${periodo.etiqueta ? ` · ${periodo.etiqueta}` : ''} · ${gastos.length} ${gastos.length === 1 ? 'gasto' : 'gastos'} · ${euros(total)}`;
  const fila = (m) => {
    const f = desdeClave(m.fecha);
    return `
      <button class="fila" data-editar-movimiento="${html(m.id)}">
        <span class="fecha-mini"><strong>${f.getDate()}</strong>${['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'][f.getMonth()]}</span>
        <span class="fila-texto">
          <span class="fila-titulo">${html(m.nota || cat.nombre)}</span>
          <span class="fila-detalle">${m.fijoId ? 'Fijo' : 'Gasto'}</span>
        </span>
        <span class="fila-importe">${euros(-m.importe)}</span>
      </button>`;
  };
  hojas.categoria.querySelector('[data-lista]').innerHTML = gastos.length
    ? `<div class="tarjeta">${gastos.map(fila).join('')}</div>`
    : '<p class="vacio">No hay gastos de esta categoría en este periodo.</p>';
}

// ---------- Límites (orientativos) ----------

function periodoDeFecha(fecha) {
  return dinero.periodoDeFecha(desdeClave(fecha));
}

function porcentajeLimite(cat, fecha) {
  const limite = dinero.limites()[cat];
  if (!limite || !fecha) return null;
  return (dinero.gastadoEnCategoria(cat, periodoDeFecha(fecha)) / limite) * 100;
}

// Mensaje si este gasto ha hecho pasar el 80 % o el 100 % del límite.
function cartelLimite(cat, fecha, antes) {
  const despues = porcentajeLimite(cat, fecha);
  if (despues == null) return null;
  const nombre = (datos.categoria('gasto', cat)?.nombre ?? '').toLowerCase();
  const limite = dinero.limites()[cat];
  const gastado = dinero.gastadoEnCategoria(cat, periodoDeFecha(fecha));
  if (despues >= 100 && (antes ?? 0) < 100) return `Has llegado al límite de ${nombre}: ${euros(gastado)} de ${euros(limite)}`;
  if (despues >= dinero.UMBRAL_AVISO && (antes ?? 0) < dinero.UMBRAL_AVISO) return `Llevas el ${Math.round(despues)} % del límite de ${nombre} (${euros(gastado)} de ${euros(limite)})`;
  return null;
}

export function abrirLimites() {
  const limites = dinero.limites();
  hojas.limites.querySelector('[data-lista]').innerHTML = datos.categorias('gasto').map((c) => `
    <label class="fila fila-limite">
      ${iconoCategoria(c)}
      <span class="fila-texto"><span class="fila-titulo">${html(c.nombre)}</span></span>
      <span class="importe-limite"><input name="limite-${html(c.id)}" inputmode="decimal" autocomplete="off" placeholder="Sin límite" value="${limites[c.id] != null ? importeTexto(limites[c.id]) : ''}" aria-label="Límite de ${html(c.nombre)}"> €</span>
    </label>`).join('');
  hojas.limites.showModal();
}

$('form-limites').addEventListener('submit', (e) => {
  e.preventDefault();
  const valores = {};
  for (const input of hojas.limites.querySelectorAll('input[name^="limite-"]')) {
    const texto = input.value.trim();
    if (!texto) continue;
    const v = leerImporte(texto);
    if (!(v > 0)) {
      input.setCustomValidity('Escribe una cantidad válida o déjalo vacío');
      input.reportValidity();
      input.addEventListener('input', () => input.setCustomValidity(''), { once: true });
      return;
    }
    valores[input.name.slice(7)] = v;
  }
  dinero.fijarLimites(valores);
  hojas.limites.close();
  avisar('Límites guardados');
});

// ---------- Buscar movimientos ----------

const sinAcentos = (t) => String(t ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

export function abrirBuscador() {
  const input = hojas.buscar.querySelector('[name=texto]');
  input.value = '';
  pintarBusqueda();
  hojas.buscar.showModal();
  input.focus();
}

function pintarBusqueda() {
  const texto = hojas.buscar.querySelector('[name=texto]').value.trim();
  const lista = hojas.buscar.querySelector('[data-lista]');
  const resumen = hojas.buscar.querySelector('[data-resumen]');
  if (texto.length < 2) {
    lista.innerHTML = '';
    resumen.textContent = 'Escribe al menos dos letras. Busca en todos tus movimientos, de cualquier fecha.';
    return;
  }
  const palabras = sinAcentos(texto).split(/\s+/);
  const encontrados = datos.movimientos().filter((m) => {
    const cat = datos.categoria(m.tipo === 'ingreso' ? 'ingreso' : 'gasto', m.categoria)?.nombre ?? '';
    const donde = sinAcentos(`${m.nota} ${cat} ${euros(m.importe)} ${String(m.importe).replace('.', ',')}`);
    return palabras.every((p) => donde.includes(p));
  }).sort((a, b) => b.fecha.localeCompare(a.fecha));
  const gastado = encontrados.filter((m) => m.tipo === 'gasto').reduce((n, m) => n + m.importe, 0);
  resumen.textContent = encontrados.length
    ? `${encontrados.length} ${encontrados.length === 1 ? 'resultado' : 'resultados'}${gastado ? ` · ${euros(gastado)} en gastos` : ''}`
    : 'No hay movimientos que coincidan.';
  const CORTOS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  lista.innerHTML = encontrados.length ? `<div class="tarjeta">${encontrados.slice(0, 150).map((m) => {
    const f = desdeClave(m.fecha);
    const cat = datos.categoria(m.tipo === 'ingreso' ? 'ingreso' : 'gasto', m.categoria);
    const ingreso = m.tipo === 'ingreso';
    return `
      <button class="fila" data-editar-movimiento="${html(m.id)}">
        <span class="fecha-mini"><strong>${f.getDate()}</strong>${CORTOS[f.getMonth()]} ${String(f.getFullYear()).slice(2)}</span>
        <span class="fila-texto">
          <span class="fila-titulo">${html(m.nota || cat?.nombre || 'Movimiento')}</span>
          <span class="fila-detalle">${html(cat?.nombre ?? '')}</span>
        </span>
        <span class="fila-importe${ingreso ? ' ingreso' : ''}">${euros(ingreso ? m.importe : -m.importe, { signo: ingreso })}</span>
      </button>`;
  }).join('')}</div>` : '';
}

hojas.buscar.querySelector('[name=texto]').addEventListener('input', pintarBusqueda);

// ---------- Lista de fijos ----------

export function abrirFijos() {
  pintarFijos();
  hojas.fijos.showModal();
}

function pintarFijos() {
  const hoy = desdeClave(hoyClave());
  const grupos = { incompletos: [], mensual: [], otros: [] };
  for (const f of datos.fijos()) {
    if (!f.fechaInicio) grupos.incompletos.push(f);
    else if (f.frecuencia === 'mensual') grupos.mensual.push(f);
    else grupos.otros.push(f);
  }
  const fila = (f) => {
    const detalle = [];
    if (!f.fechaInicio) detalle.push('Fecha por completar');
    else {
      const proximo = ocurrenciasFijo(f, hoy, new Date(hoy.getFullYear() + 2, 0, 1))[0];
      detalle.push(NOMBRES_FRECUENCIA[f.frecuencia]);
      detalle.push(proximo ? `próximo: ${desdeClave(proximo).getDate()}/${desdeClave(proximo).getMonth() + 1}` : 'terminado');
      const quedan = cuotasRestantes(f, hoy);
      if (quedan != null) {
        detalle.push(`quedan ${quedan} cuotas`);
        if (f.importe != null) detalle.push(`${euros(quedan * f.importe)} pendientes`);
      }
    }
    const importe = f.importe != null
      ? `<span class="fila-importe${f.tipo === 'ingreso' ? ' ingreso' : ''}">${euros(f.tipo === 'ingreso' ? f.importe : -f.importe, { signo: f.tipo === 'ingreso' })}</span>`
      : `<span class="fila-importe apagado">${f.fechaInicio ? 'Variable' : 'Completar'}</span>`;
    return `
      <button class="fila" data-editar-fijo="${html(f.id)}">
        ${iconoCategoria(datos.categoria(f.tipo, f.categoria) ?? COLOR_FIJO)}
        <span class="fila-texto">
          <span class="fila-titulo">${html(f.nombre)}</span>
          <span class="fila-detalle">${html(detalle.join(' · '))}</span>
        </span>
        ${importe}
      </button>`;
  };
  const bloque = (titulo, lista) => (lista.length
    ? `<h3 class="titulo-grupo">${titulo}</h3><div class="tarjeta">${lista.map(fila).join('')}</div>` : '');
  hojas.fijos.querySelector('[data-lista]').innerHTML =
    bloque('Por completar', grupos.incompletos) + bloque('Mensuales', grupos.mensual) + bloque('Otras frecuencias', grupos.otros)
    || '<p class="vacio">Aún no tienes fijos.</p>';
}

hojas.fijos.querySelector('[data-nuevo-fijo]').addEventListener('click', () => abrirFijo());

// ---------- Borrar ----------

const reiniciarBorrados = {
  evento: prepararBorrado(forms.evento.querySelector('[data-borrar]'), () => {
    datos.borrarItem('evento', forms.evento.id.value);
    hojas.evento.close();
    avisar('Evento borrado');
  }),
  movimiento: prepararBorrado(forms.movimiento.querySelector('[data-borrar]'), () => {
    datos.borrarItem('movimiento', forms.movimiento.id.value);
    hojas.movimiento.close();
    avisar('Movimiento borrado');
  }),
  fijo: prepararBorrado(forms.fijo.querySelector('[data-borrar]'), () => {
    datos.borrarItem('fijo', forms.fijo.id.value);
    hojas.fijo.close();
    avisar('Fijo borrado');
  }),
};

// ---------- Comunes ----------

Object.values(hojas).forEach((hoja) => {
  hoja.querySelectorAll('[data-cerrar]').forEach((b) => b.addEventListener('click', () => hoja.close()));
  hoja.addEventListener('click', (e) => { if (e.target === hoja) hoja.close(); });
});

// Al cambiar los datos, las hojas de lista abiertas se repintan.
export function refrescarHojas() {
  if (hojas.dia.open) pintarDia();
  if (hojas.fijos.open) pintarFijos();
  if (hojas.categoria.open) pintarCategoria();
  if (hojas.buscar.open) pintarBusqueda();
}

export const hayFormularioAbierto = () => [hojas.evento, hojas.movimiento, hojas.fijo, hojas.confirmar, hojas.saldo].some((h) => h.open);
