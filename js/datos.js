// Datos guardados en el teléfono (localStorage) y preparados para sincronizar.
// Cada elemento lleva `actualizado` (ms) y `borrado`; gana el cambio más reciente.

const CLAVE = 'calendario.v1';

const ICONOS = {
  vehiculo: '<circle cx="6" cy="16" r="3"/><circle cx="18" cy="16" r="3"/><path d="M6 16l4-7h5l3 7M10 9 8 6H5"/>',
  cubiertos: '<path d="M7 3v6a2 2 0 0 0 4 0V3M9 11v10M16 21V3c-2 1.5-3 4-3 7s1 3 3 3"/>',
  dado: '<rect x="4" y="4" width="16" height="16" rx="4"/><circle cx="9" cy="9" r="1"/><circle cx="15" cy="15" r="1"/><circle cx="15" cy="9" r="1"/><circle cx="9" cy="15" r="1"/>',
  maletin: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5h6v2M3 13h18"/>',
  corazon: '<path d="M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.5-7 10-7 10z"/>',
  persona: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  casa: '<path d="M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1z"/>',
  euro: '<path d="M17 6.5A6 6 0 1 0 17 17.5M5 10h8M5 14h8"/>',
  bolsa: '<path d="M5 8h14l-1.5 11a1 1 0 0 1-1 1h-9a1 1 0 0 1-1-1zM9 8V6a3 3 0 0 1 6 0v2"/>',
  surtidor: '<path d="M5 21V5a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v16M3 21h14M15 9h2a2 2 0 0 1 2 2v5a1.5 1.5 0 0 0 3 0V8l-3-3"/>',
  autobus: '<rect x="5" y="3" width="14" height="15" rx="3"/><path d="M5 11h14M8 18v3M16 18v3"/><circle cx="8.5" cy="14.5" r="0.5"/><circle cx="15.5" cy="14.5" r="0.5"/>',
  repetir: '<path d="M4 12a8 8 0 0 1 14-5.3L20 9M20 4v5h-5M20 12a8 8 0 0 1-14 5.3L4 15M4 20v-5h5"/>',
  escudo: '<path d="M12 3 5 6v6c0 4.5 3 7.5 7 9 4-1.5 7-4.5 7-9V6z"/>',
  llave: '<circle cx="8" cy="15" r="4"/><path d="m11 12 9-9M17 6l3 3M15 8l2 2"/>',
  rayo: '<path d="M13 3 5 13h6l-1 8 8-10h-6z"/>',
  estrella: '<path d="m12 4 2.4 5 5.6.6-4.2 3.8 1.2 5.6L12 16.3 7 19l1.2-5.6L4 9.6 9.6 9z"/>',
  pesa: '<path d="M6 8v8M18 8v8M3 10v4M21 10v4M6 12h12"/>',
  regalo: '<rect x="4" y="9" width="16" height="11" rx="1.5"/><path d="M3 9h18M12 9v11M12 9c-1.5-3-5-3.5-5-1.2C7 9 9.5 9 12 9zm0 0c1.5-3 5-3.5 5-1.2C17 9 14.5 9 12 9z"/>',
  destellos: '<path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z"/><path d="M18.5 15.5l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z"/>',
  anillos: '<circle cx="9" cy="14" r="5"/><circle cx="15" cy="14" r="5"/><path d="M10 5.5 12 3l2 2.5"/>',
  hucha: '<path d="M4 11a7 6 0 0 1 13-3h2v3l2 1v3h-2a7 6 0 0 1-3 3v2h-3v-1.5a8 8 0 0 1-3 0V20H7v-2.5A6 6 0 0 1 4 11z"/><circle cx="15" cy="11" r="0.6"/>',
};

const CATEGORIAS_INICIALES = {
  evento: [
    { id: 'vehiculos', nombre: 'Vehículos', fondo: '#E3ECF4', color: '#2C4A66', icono: 'vehiculo' },
    { id: 'ocio', nombre: 'Ocio', fondo: '#F6E6EE', color: '#7A3558', icono: 'cubiertos' },
    { id: 'aficiones', nombre: 'Aficiones', fondo: '#ECE6F6', color: '#4F3A7A', icono: 'dado' },
    { id: 'trabajo', nombre: 'Trabajo', fondo: '#F4EEDF', color: '#6B5420', icono: 'maletin' },
    { id: 'salud', nombre: 'Salud', fondo: '#E2F1EA', color: '#21603F', icono: 'corazon' },
    { id: 'personal', nombre: 'Personal', fondo: '#EEF0EA', color: '#3D4B42', icono: 'persona' },
  ],
  gasto: [
    { id: 'vivienda', nombre: 'Vivienda', fondo: '#F4EEDF', color: '#6B5420', icono: 'casa' },
    { id: 'comida', nombre: 'Comida', fondo: '#E2F1EA', color: '#21603F', icono: 'bolsa' },
    { id: 'transporte', nombre: 'Transporte', fondo: '#E3ECF4', color: '#2C4A66', icono: 'autobus' },
    { id: 'vehiculos', nombre: 'Vehículos', fondo: '#E3ECF4', color: '#2C4A66', icono: 'surtidor' },
    { id: 'ocio', nombre: 'Ocio', fondo: '#F6E6EE', color: '#7A3558', icono: 'cubiertos' },
    { id: 'gimnasio', nombre: 'Gimnasio', fondo: '#DDF0EF', color: '#1F5E5B', icono: 'pesa' },
    { id: 'caprichos', nombre: 'Caprichos', fondo: '#F9E3EA', color: '#8A2E4E', icono: 'destellos' },
    { id: 'regalos', nombre: 'Regalos', fondo: '#FDEBD3', color: '#8A4B0F', icono: 'regalo' },
    { id: 'compromisos', nombre: 'Compromisos', fondo: '#E8E4F4', color: '#43397A', icono: 'anillos' },
    { id: 'suscripciones', nombre: 'Suscripciones', fondo: '#ECE6F6', color: '#4F3A7A', icono: 'repetir' },
    { id: 'seguros', nombre: 'Seguros', fondo: '#EEF0EA', color: '#3D4B42', icono: 'escudo' },
    { id: 'prestamos', nombre: 'Préstamos', fondo: '#FBE3D0', color: '#6E3A12', icono: 'llave' },
    { id: 'suministros', nombre: 'Suministros', fondo: '#FFF2C9', color: '#6B5313', icono: 'rayo' },
    { id: 'extra', nombre: 'Extra', fondo: '#F6E6EE', color: '#7A3558', icono: 'estrella' },
  ],
  ingreso: [
    { id: 'nomina', nombre: 'Nómina', fondo: '#E2F1EA', color: '#21603F', icono: 'euro' },
    { id: 'otros', nombre: 'Otros ingresos', fondo: '#E2F1EA', color: '#21603F', icono: 'hucha' },
  ],
};

// Fijos de partida. Ids fijos para que el móvil y el ordenador no los dupliquen.
const FIJOS_INICIALES = [
  { id: 'fijo-hipoteca', nombre: 'Hipoteca', tipo: 'gasto', categoria: 'prestamos', frecuencia: 'mensual' },
  { id: 'fijo-luz', nombre: 'Luz', tipo: 'gasto', categoria: 'suministros', frecuencia: 'mensual' },
  { id: 'fijo-agua', nombre: 'Agua', tipo: 'gasto', categoria: 'suministros', frecuencia: 'mensual' },
  { id: 'fijo-seguro-coche', nombre: 'Seguro del coche', tipo: 'gasto', categoria: 'seguros', frecuencia: 'anual' },
  { id: 'fijo-seguro-moto', nombre: 'Seguro de la moto', tipo: 'gasto', categoria: 'seguros', frecuencia: 'anual' },
  { id: 'fijo-seguro-autocaravana', nombre: 'Seguro de la autocaravana', tipo: 'gasto', categoria: 'seguros', frecuencia: 'anual' },
].map((f) => ({ importe: null, fechaInicio: null, fechaFin: null, avisos: [1440], omitidos: [], nota: '', ...f, actualizado: 1, borrado: false }));

const LISTAS = { evento: 'eventos', movimiento: 'movimientos', fijo: 'fijos', ajustes: 'ajustes' };

function vacio() {
  return {
    version: 3,
    eventos: [],
    movimientos: [],
    fijos: [],
    ajustes: [],
    categorias: structuredClone(CATEGORIAS_INICIALES),
    sync: { version: 0, pendientes: {} },
  };
}

function migrar(datos) {
  const base = { ...vacio(), ...datos };
  if (!datos.version || datos.version < 2) {
    const ahora = Date.now();
    base.sync = { version: 0, pendientes: {} };
    for (const lista of ['eventos', 'movimientos']) {
      base[lista] = (base[lista] ?? []).map((x) => ({ actualizado: ahora, borrado: false, ...x }));
      for (const x of base[lista]) base.sync.pendientes[x.id] = x.actualizado;
    }
  }
  for (const tipo of Object.keys(CATEGORIAS_INICIALES)) {
    const actuales = base.categorias[tipo] ?? [];
    CATEGORIAS_INICIALES[tipo].forEach((c, i) => {
      const existente = actuales.find((x) => x.id === c.id);
      if (existente) Object.assign(existente, { icono: c.icono, fondo: c.fondo, color: c.color });
      else actuales.splice(Math.min(i, actuales.length), 0, structuredClone(c));
    });
    base.categorias[tipo] = actuales;
  }
  if (base.version < 3) {
    // Las categorías de gasto e ingreso ganan icono y color.
    base.categorias.gasto = structuredClone(CATEGORIAS_INICIALES.gasto);
    base.categorias.ingreso = structuredClone(CATEGORIAS_INICIALES.ingreso);
    base.version = 3;
  }
  return base;
}

function sembrar() {
  if (estado.fijosSembrados) return;
  for (const f of FIJOS_INICIALES) {
    if (!estado.fijos.some((x) => x.id === f.id)) {
      estado.fijos.push(structuredClone(f));
      estado.sync.pendientes[f.id] = f.actualizado;
    }
  }
  estado.fijosSembrados = true;
  guardar();
}

// Nómina como fijo de ingreso: el 27 de cada mes, a partir del próximo 27.
function sembrarNomina() {
  if (estado.nominaSembrada) return;
  if (!estado.fijos.some((x) => x.id === 'fijo-nomina')) {
    const hoy = new Date();
    let proximo = new Date(hoy.getFullYear(), hoy.getMonth(), 27);
    const nominaEsteMes = estado.movimientos.some((m) => !m.borrado && m.tipo === 'ingreso' && m.categoria === 'nomina'
      && m.fecha >= `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, '0')}-20`);
    if (hoy.getDate() > 27 || nominaEsteMes) proximo = new Date(hoy.getFullYear(), hoy.getMonth() + 1, 27);
    const dos = (n) => String(n).padStart(2, '0');
    const ultima = estado.movimientos.filter((m) => !m.borrado && m.tipo === 'ingreso' && m.categoria === 'nomina' && !m.pagaExtra)
      .sort((a, b) => a.fecha.localeCompare(b.fecha)).at(-1);
    const fijo = {
      id: 'fijo-nomina', nombre: 'Nómina', tipo: 'ingreso', categoria: 'nomina', frecuencia: 'mensual',
      importe: ultima?.importe ?? null,
      fechaInicio: `${proximo.getFullYear()}-${dos(proximo.getMonth() + 1)}-${dos(proximo.getDate())}`,
      fechaFin: null, avisos: [0], omitidos: [], nota: '', actualizado: 1, borrado: false,
    };
    estado.fijos.push(fijo);
    estado.sync.pendientes[fijo.id] = fijo.actualizado;
  }
  estado.nominaSembrada = true;
  guardar();
}

let estado = cargar();
sembrar();
sembrarNomina();
const oyentes = new Set();

function cargar() {
  try {
    const texto = localStorage.getItem(CLAVE);
    return texto ? migrar(JSON.parse(texto)) : vacio();
  } catch {
    return vacio();
  }
}

function guardar() {
  localStorage.setItem(CLAVE, JSON.stringify(estado));
}

function avisarCambio() {
  for (const f of oyentes) f();
}

function nuevoId() {
  return crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2);
}

export function alCambiar(funcion) { oyentes.add(funcion); }

export function eventos() { return estado.eventos.filter((e) => !e.borrado); }
export function movimientos() { return estado.movimientos.filter((m) => !m.borrado); }
export function fijos() { return estado.fijos.filter((f) => !f.borrado); }
export function obtener(tipo, id) { return estado[LISTAS[tipo]].find((x) => x.id === id && !x.borrado); }
export function categorias(tipo) { return estado.categorias[tipo] ?? []; }
export function categoria(tipo, id) { return categorias(tipo).find((c) => c.id === id); }
export function icono(nombre) { return ICONOS[nombre] ?? ICONOS.persona; }

// Crea un elemento nuevo o, si lleva id, actualiza el existente.
export function guardarItem(tipo, valores) {
  const lista = estado[LISTAS[tipo]];
  let item;
  const i = valores.id ? lista.findIndex((x) => x.id === valores.id) : -1;
  // Siempre más reciente que la versión anterior, aunque los relojes no coincidan.
  const ahora = i >= 0 ? Math.max(Date.now(), lista[i].actualizado + 1) : Date.now();
  if (i >= 0) {
    item = { ...lista[i], ...valores, actualizado: ahora, borrado: false };
    lista[i] = item;
  } else {
    item = { id: nuevoId(), creado: new Date().toISOString(), ...valores, actualizado: ahora, borrado: false };
    lista.push(item);
  }
  estado.sync.pendientes[item.id] = item.actualizado;
  guardar();
  avisarCambio();
  return item;
}

export function borrarItem(tipo, id) {
  const lista = estado[LISTAS[tipo]];
  const i = lista.findIndex((x) => x.id === id);
  if (i < 0) return;
  lista[i] = { id, actualizado: Math.max(Date.now(), lista[i].actualizado + 1), borrado: true };
  estado.sync.pendientes[id] = lista[i].actualizado;
  guardar();
  avisarCambio();
}

// Compatibilidad con la fase 1
export const anadirEvento = (evento) => guardarItem('evento', evento);
export const anadirMovimiento = (movimiento) => guardarItem('movimiento', movimiento);

// ---------- Fijos ----------

export function movimientoDeFijo(fijoId, fecha) {
  return movimientos().find((m) => m.fijoId === fijoId && m.ocurrencia === fecha);
}

export function estadoOcurrencia(fijo, fecha) {
  if (movimientoDeFijo(fijo.id, fecha)) return 'confirmado';
  if ((fijo.omitidos ?? []).includes(fecha)) return 'omitido';
  return 'pendiente';
}

// ---------- Sincronización ----------

export function versionSync() { return estado.sync.version; }
export function hayPendientes() { return Object.keys(estado.sync.pendientes).length > 0; }

export function cambiosPendientes() {
  const salida = [];
  for (const [tipo, lista] of Object.entries(LISTAS)) {
    for (const item of estado[lista]) {
      if (item.id in estado.sync.pendientes) {
        salida.push({ id: item.id, tipo, datos: item, actualizado: item.actualizado, borrado: !!item.borrado });
      }
    }
  }
  return salida;
}

// Aplica la respuesta del servidor. `enviados` son los cambios que se mandaron.
export function aplicarServidor(respuesta, enviados) {
  for (const c of enviados) {
    if (estado.sync.pendientes[c.id] === c.actualizado) delete estado.sync.pendientes[c.id];
  }
  for (const c of respuesta.cambios) {
    const lista = estado[LISTAS[c.tipo]];
    if (!lista) continue;
    const i = lista.findIndex((x) => x.id === c.id);
    if (i >= 0 && lista[i].actualizado > c.actualizado) continue;
    const item = { ...c.datos, id: c.id, actualizado: c.actualizado, borrado: c.borrado };
    if (i >= 0) lista[i] = item; else lista.push(item);
  }
  estado.sync.version = respuesta.version;
  guardar();
}
