// Conexión con el servidor de Cloudflare: copia de seguridad, sincronización y avisos.
import * as datos from './datos.js';
import { SERVIDOR } from './config.js';

const CLAVE_ACCESO = 'calendario.clave';
const ULTIMA = 'calendario.ultimaSync';

export const clave = () => localStorage.getItem(CLAVE_ACCESO) ?? '';
export const conectado = () => !!(SERVIDOR && clave());
export const ultimaSync = () => Number(localStorage.getItem(ULTIMA)) || null;

async function peticion(ruta, { metodo = 'GET', cuerpo, claveUsar = clave() } = {}) {
  const respuesta = await fetch(SERVIDOR + ruta, {
    method: metodo,
    headers: { Authorization: `Bearer ${claveUsar}`, ...(cuerpo ? { 'Content-Type': 'application/json' } : {}) },
    body: cuerpo ? JSON.stringify(cuerpo) : undefined,
  });
  const json = await respuesta.json().catch(() => ({}));
  if (!respuesta.ok) {
    const error = new Error(json.error ?? `Error ${respuesta.status}`);
    error.estado = respuesta.status;
    throw error;
  }
  return json;
}

// Comprueba la clave y la guarda si es correcta.
export async function conectar(nuevaClave) {
  await peticion('/estado', { claveUsar: nuevaClave });
  localStorage.setItem(CLAVE_ACCESO, nuevaClave);
  return sincronizar();
}

// ---------- Clave ----------

export async function pedirCodigo() {
  return peticion('/recuperar/pedir', { metodo: 'POST', claveUsar: '' });
}

// Cambia la clave con el código del correo y conecta este dispositivo con la nueva.
export async function recuperarClave(codigo, nueva) {
  await peticion('/recuperar/confirmar', { metodo: 'POST', cuerpo: { codigo, nueva }, claveUsar: '' });
  return conectar(nueva);
}

export async function cambiarClave(nueva) {
  await peticion('/clave', { metodo: 'POST', cuerpo: { nueva } });
  localStorage.setItem(CLAVE_ACCESO, nueva);
}

export function desconectar() {
  localStorage.removeItem(CLAVE_ACCESO);
}

let enCurso = null;
export function sincronizar() {
  if (!conectado()) return Promise.resolve(false);
  if (enCurso) return enCurso;
  enCurso = (async () => {
    try {
      const enviados = datos.cambiosPendientes();
      const respuesta = await peticion('/sync', { metodo: 'POST', cuerpo: { desde: datos.versionSync(), cambios: enviados } });
      datos.aplicarServidor(respuesta, enviados);
      localStorage.setItem(ULTIMA, String(Date.now()));
      return true;
    } catch (error) {
      // La clave guardada ya no vale (se cambió en otro dispositivo): se olvida
      // para no seguir sumando intentos fallidos. La campana mostrará el punto.
      if (error.estado === 401) desconectar();
      throw error;
    } finally {
      enCurso = null;
    }
  })();
  return enCurso;
}

// ---------- Avisos push ----------

export const avisosDisponibles = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
export const esAppInstalada = () => window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

function claveBytes(base64url) {
  const b = base64url.replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(b + '='.repeat((4 - (b.length % 4)) % 4));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

export async function avisosActivos() {
  if (!avisosDisponibles() || Notification.permission !== 'granted') return false;
  const registro = await navigator.serviceWorker.ready;
  return !!(await registro.pushManager.getSubscription());
}

export async function activarAvisos() {
  const permiso = await Notification.requestPermission();
  if (permiso !== 'granted') throw new Error('No has dado permiso para mostrar avisos.');
  const { vapidPublica } = await peticion('/estado');
  const registro = await navigator.serviceWorker.ready;
  let suscripcion = await registro.pushManager.getSubscription();
  if (!suscripcion) {
    suscripcion = await registro.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: claveBytes(vapidPublica) });
  }
  await peticion('/suscripcion', { metodo: 'POST', cuerpo: { suscripcion: suscripcion.toJSON() } });
}

export async function avisoDePrueba() {
  return peticion('/prueba', { metodo: 'POST' });
}
