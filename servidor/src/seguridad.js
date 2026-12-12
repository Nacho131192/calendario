// Clave de acceso, bloqueo por intentos fallidos y recuperación por correo.

const MINUTO = 60000;
export const LIMITES = {
  fallosPorIp: 5, ventanaIp: 15 * MINUTO, // 5 fallos desde la misma conexión: 15 min bloqueada
  fallosTotales: 30, ventanaTotal: 60 * MINUTO, // 30 fallos en total en una hora: todo bloqueado
  codigosPorHora: 3, // correos de recuperación por hora
  duracionCodigo: 15 * MINUTO,
  intentosPorCodigo: 5,
  largoMinimo: 10,
};

const codificador = new TextEncoder();
const hex = (bytes) => [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, '0')).join('');

async function resumen(texto) {
  return hex(await crypto.subtle.digest('SHA-256', codificador.encode(texto)));
}

function igualesSeguro(a, b) {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

async function leerConfig(env, clave) {
  const fila = await env.DB.prepare('SELECT valor FROM config WHERE clave = ?1').bind(clave).first();
  return fila ? JSON.parse(fila.valor) : null;
}

async function guardarConfig(env, clave, valor) {
  await env.DB.prepare('INSERT OR REPLACE INTO config (clave, valor) VALUES (?1, ?2)').bind(clave, JSON.stringify(valor)).run();
}

// ---------- Clave ----------

async function comprobarClave(env, dada) {
  const guardada = await leerConfig(env, 'clave');
  if (guardada) return igualesSeguro(await resumen(guardada.sal + dada), guardada.hash);
  // Antes de cambiarla por primera vez, vale la del secreto de Cloudflare.
  if (!env.CLAVE_ACCESO) return false;
  return igualesSeguro(await resumen(dada), await resumen(env.CLAVE_ACCESO));
}

export async function cambiarClave(env, nueva) {
  if (typeof nueva !== 'string' || nueva.trim().length < LIMITES.largoMinimo) {
    throw new Error(`La clave debe tener al menos ${LIMITES.largoMinimo} caracteres`);
  }
  const sal = hex(crypto.getRandomValues(new Uint8Array(16)));
  await guardarConfig(env, 'clave', { sal, hash: await resumen(sal + nueva.trim()), cambiada: Date.now() });
  await env.DB.prepare('DELETE FROM fallos').run();
}

// ---------- Bloqueo ----------

export function ipDe(peticion) {
  return peticion.headers.get('CF-Connecting-IP') ?? 'desconocida';
}

async function bloqueo(env, ip, ahora) {
  const porIp = await env.DB.prepare('SELECT COUNT(*) AS n, MIN(momento) AS primero FROM fallos WHERE ip = ?1 AND momento > ?2')
    .bind(ip, ahora - LIMITES.ventanaIp).first();
  if (porIp.n >= LIMITES.fallosPorIp) return Math.ceil((porIp.primero + LIMITES.ventanaIp - ahora) / MINUTO);
  const total = await env.DB.prepare('SELECT COUNT(*) AS n, MIN(momento) AS primero FROM fallos WHERE momento > ?1')
    .bind(ahora - LIMITES.ventanaTotal).first();
  if (total.n >= LIMITES.fallosTotales) return Math.ceil((total.primero + LIMITES.ventanaTotal - ahora) / MINUTO);
  return 0;
}

/**
 * Comprueba la clave de la petición.
 * Devuelve { ok: true } o { ok: false, estado, error }.
 */
export async function autorizar(peticion, env, ctx) {
  const ahora = Date.now();
  const ip = ipDe(peticion);
  const minutos = await bloqueo(env, ip, ahora);
  if (minutos > 0) {
    return { ok: false, estado: 429, error: `Demasiados intentos fallidos. Espera ${minutos} min o recupera la clave por correo.` };
  }
  const cabecera = peticion.headers.get('Authorization') ?? '';
  const dada = cabecera.startsWith('Bearer ') ? cabecera.slice(7) : '';
  if (dada && await comprobarClave(env, dada)) {
    await env.DB.prepare('DELETE FROM fallos WHERE ip = ?1').bind(ip).run();
    return { ok: true };
  }
  await env.DB.prepare('INSERT INTO fallos (ip, momento) VALUES (?1, ?2)').bind(ip, ahora).run();
  // Si este fallo provoca el bloqueo general, avisa por correo (una vez).
  const total = await env.DB.prepare('SELECT COUNT(*) AS n FROM fallos WHERE momento > ?1').bind(ahora - LIMITES.ventanaTotal).first();
  if (total.n === LIMITES.fallosTotales) {
    ctx?.waitUntil(enviarCorreo(env, 'Calendario: accesos bloqueados',
      `Ha habido ${total.n} intentos fallidos de entrar en tu calendario en la última hora, así que el acceso queda bloqueado durante una hora.\n\nSi no has sido tú, te recomendamos cambiar la clave desde la app (Avisos y copia → ¿Olvidaste la clave?).`).catch(() => {}));
  }
  await env.DB.prepare('DELETE FROM fallos WHERE momento < ?1').bind(ahora - 24 * 60 * MINUTO).run();
  return { ok: false, estado: 401, error: 'Clave incorrecta' };
}

// ---------- Recuperación por correo ----------

export async function enviarCorreo(env, asunto, texto) {
  if (!env.RESEND_API_KEY || !env.CORREO_RECUPERACION) throw new Error('El envío de correos no está configurado');
  const respuesta = await fetch(env.RESEND_URL ?? 'https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: 'Calendario <onboarding@resend.dev>', to: [env.CORREO_RECUPERACION], subject: asunto, text: texto }),
  });
  if (!respuesta.ok) throw new Error(`El servicio de correo respondió ${respuesta.status}`);
}

export async function pedirCodigo(env) {
  const ahora = Date.now();
  const recientes = await env.DB.prepare("SELECT COUNT(*) AS n FROM solicitudes WHERE tipo = 'codigo' AND momento > ?1")
    .bind(ahora - 60 * MINUTO).first();
  if (recientes.n >= LIMITES.codigosPorHora) {
    return { estado: 429, error: 'Ya se han enviado varios códigos. Espera un rato antes de pedir otro.' };
  }
  const numero = crypto.getRandomValues(new Uint32Array(1))[0] % 1000000;
  const codigo = String(numero).padStart(6, '0');
  const sal = hex(crypto.getRandomValues(new Uint8Array(16)));
  await guardarConfig(env, 'recuperacion', { sal, hash: await resumen(sal + codigo), expira: ahora + LIMITES.duracionCodigo, intentos: 0 });
  await env.DB.prepare("INSERT INTO solicitudes (tipo, momento) VALUES ('codigo', ?1)").bind(ahora).run();
  await enviarCorreo(env, `Tu código del Calendario: ${codigo}`,
    `Tu código para cambiar la clave del Calendario es:\n\n${codigo}\n\nCaduca en 15 minutos. Si no lo has pedido tú, ignora este correo: tu clave sigue siendo la misma.`);
  return { estado: 200, ok: true };
}

export async function confirmarCodigo(env, codigo, nueva) {
  const r = await leerConfig(env, 'recuperacion');
  const ahora = Date.now();
  if (!r || r.expira < ahora || r.intentos >= LIMITES.intentosPorCodigo) {
    return { estado: 400, error: 'El código ha caducado o ya no es válido. Pide uno nuevo.' };
  }
  if (!igualesSeguro(await resumen(r.sal + String(codigo ?? '').trim()), r.hash)) {
    await guardarConfig(env, 'recuperacion', { ...r, intentos: r.intentos + 1 });
    const quedan = LIMITES.intentosPorCodigo - r.intentos - 1;
    return { estado: 400, error: quedan > 0 ? `Código incorrecto. Te quedan ${quedan} intentos.` : 'Código incorrecto. Pide uno nuevo.' };
  }
  try {
    await cambiarClave(env, nueva);
  } catch (error) {
    return { estado: 400, error: error.message };
  }
  await env.DB.prepare("DELETE FROM config WHERE clave = 'recuperacion'").run();
  return { estado: 200, ok: true };
}
