// Datos guardados en el teléfono (localStorage).
// Más adelante se sincronizarán con el servidor de Cloudflare.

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

function vacio() {
  return { version: 1, eventos: [], movimientos: [], categorias: structuredClone(CATEGORIAS_INICIALES) };
}

let estado = cargar();

function cargar() {
  try {
    const texto = localStorage.getItem(CLAVE);
    if (!texto) return vacio();
    const datos = JSON.parse(texto);
    return { ...vacio(), ...datos };
  } catch {
    return vacio();
  }
}

function guardar() {
  localStorage.setItem(CLAVE, JSON.stringify(estado));
}

function nuevoId() {
  return crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2);
}

export function eventos() { return estado.eventos; }
export function movimientos() { return estado.movimientos; }
export function categorias(tipo) { return estado.categorias[tipo] ?? []; }
export function categoria(tipo, id) { return categorias(tipo).find((c) => c.id === id); }
export function icono(nombre) { return ICONOS[nombre] ?? ICONOS.persona; }

export function anadirEvento(evento) {
  estado.eventos.push({ id: nuevoId(), creado: new Date().toISOString(), ...evento });
  guardar();
}

export function anadirMovimiento(movimiento) {
  estado.movimientos.push({ id: nuevoId(), creado: new Date().toISOString(), ...movimiento });
  guardar();
}
