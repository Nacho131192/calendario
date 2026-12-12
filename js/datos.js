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
};

// Categorías de partida (editables más adelante).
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
    { id: 'vivienda', nombre: 'Vivienda' },
    { id: 'comida', nombre: 'Comida' },
    { id: 'transporte', nombre: 'Transporte' },
    { id: 'vehiculos', nombre: 'Vehículos' },
    { id: 'ocio', nombre: 'Ocio' },
    { id: 'suscripciones', nombre: 'Suscripciones' },
    { id: 'seguros', nombre: 'Seguros' },
    { id: 'prestamos', nombre: 'Préstamos' },
    { id: 'suministros', nombre: 'Suministros' },
    { id: 'extra', nombre: 'Extra' },
  ],
  ingreso: [
    { id: 'nomina', nombre: 'Nómina' },
    { id: 'otros', nombre: 'Otros ingresos' },
  ],
};

const LISTAS = { evento: 'eventos', movimiento: 'movimientos' };

function vacio() {
  return {
    version: 2,
    eventos: [],
    movimientos: [],
    categorias: structuredClone(CATEGORIAS_INICIALES),
    sync: { version: 0, pendientes: {} },
  };
}

// Versión 1 (sin sincronización) -> versión 2
function migrar(datos) {
  const base = { ...vacio(), ...datos };
  if (!datos.version || datos.version < 2) {
    const ahora = Date.now();
    base.sync = { version: 0, pendientes: {} };
    for (const lista of ['eventos', 'movimientos']) {
      base[lista] = (base[lista] ?? []).map((x) => ({ actualizado: ahora, borrado: false, ...x }));
      for (const x of base[lista]) base.sync.pendientes[x.id] = x.actualizado;
    }
    base.version = 2;
  }
  return base;
}

let estado = cargar();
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
export function categorias(tipo) { return estado.categorias[tipo] ?? []; }
export function categoria(tipo, id) { return categorias(tipo).find((c) => c.id === id); }
export function icono(nombre) { return ICONOS[nombre] ?? ICONOS.persona; }

function anadir(tipo, valores) {
  const ahora = Date.now();
  const item = { id: nuevoId(), creado: new Date(ahora).toISOString(), ...valores, actualizado: ahora, borrado: false };
  estado[LISTAS[tipo]].push(item);
  estado.sync.pendientes[item.id] = ahora;
  guardar();
  avisarCambio();
  return item;
}

export const anadirEvento = (evento) => anadir('evento', evento);
export const anadirMovimiento = (movimiento) => anadir('movimiento', movimiento);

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
