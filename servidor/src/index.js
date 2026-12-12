// Servidor de la app: copia de los datos, sincronización y avisos push.
import { enviarPush } from './push.js';
import { avisosPendientes, textoAviso, eventoDeFijo } from './avisos.js';
import { tocaResumen, resumenSemanal } from './semanal.js';
import { autorizar, pedirCodigo, confirmarCodigo, cambiarClave } from './seguridad.js';

const TIPOS = new Set(['evento', 'movimiento', 'fijo', 'ajustes']);

function cabecerasCors(peticion, env) {
  const origen = peticion.headers.get('Origin') ?? '';
  const permitidos = (env.ORIGENES ?? '').split(',').map((o) => o.trim());
  return {
    'Access-Control-Allow-Origin': permitidos.includes(origen) ? origen : permitidos[0] ?? '',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Authorization, Content-Type',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
}

const json = (datos, estado, cors) => new Response(JSON.stringify(datos), {
  status: estado, headers: { 'Content-Type': 'application/json; charset=utf-8', ...cors },
});

function vapid(env) {
  return { publica: env.VAPID_PUBLICA, privadaJwk: JSON.parse(env.VAPID_PRIVADA), contacto: env.VAPID_CONTACTO };
}

async function sincronizar(peticion, env) {
  const { desde = 0, cambios = [] } = await peticion.json();
  if (!Array.isArray(cambios) || cambios.length > 2000) throw new Error('Petición no válida');

  const fila = await env.DB.prepare('SELECT COALESCE(MAX(version), 0) AS v FROM items').first();
  let version = fila.v;
  const sentencias = [];
  for (const c of cambios) {
    if (typeof c.id !== 'string' || !TIPOS.has(c.tipo) || !Number.isFinite(c.actualizado)) continue;
    version += 1;
    sentencias.push(env.DB.prepare(
      `INSERT INTO items (id, tipo, datos, actualizado, borrado, version) VALUES (?1, ?2, ?3, ?4, ?5, ?6)
       ON CONFLICT(id) DO UPDATE SET tipo = excluded.tipo, datos = excluded.datos,
         actualizado = excluded.actualizado, borrado = excluded.borrado, version = excluded.version
       WHERE excluded.actualizado > items.actualizado`,
    ).bind(c.id, c.tipo, JSON.stringify(c.datos ?? {}), c.actualizado, c.borrado ? 1 : 0, version));
  }
  if (sentencias.length) await env.DB.batch(sentencias);

  const { results } = await env.DB.prepare(
    'SELECT id, tipo, datos, actualizado, borrado, version FROM items WHERE version > ?1 ORDER BY version',
  ).bind(desde).all();
  const ultima = await env.DB.prepare('SELECT COALESCE(MAX(version), 0) AS v FROM items').first();
  return {
    version: ultima.v,
    cambios: results.map((r) => ({ ...r, datos: JSON.parse(r.datos), borrado: r.borrado === 1 })),
  };
}

async function avisarATodos(env, datos) {
  const { results } = await env.DB.prepare('SELECT endpoint, datos FROM suscripciones').all();
  let enviados = 0;
  for (const s of results) {
    try {
      const estado = await enviarPush(JSON.parse(s.datos), datos, vapid(env));
      if (estado === 404 || estado === 410) {
        await env.DB.prepare('DELETE FROM suscripciones WHERE endpoint = ?1').bind(s.endpoint).run();
      } else if (estado >= 200 && estado < 300) {
        enviados += 1;
      } else {
        console.log('Servicio push respondió', estado);
      }
    } catch (error) {
      console.log('Error al enviar aviso', error.message);
    }
  }
  return enviados;
}

async function revisarAvisos(env) {
  const ahora = Date.now();
  const { results } = await env.DB.prepare("SELECT tipo, datos FROM items WHERE tipo IN ('evento', 'fijo') AND borrado = 0").all();
  const eventos = results
    .map((r) => (r.tipo === 'fijo' ? eventoDeFijo(JSON.parse(r.datos)) : JSON.parse(r.datos)))
    .filter(Boolean);
  for (const aviso of avisosPendientes(eventos, ahora)) {
    // Se marca primero para no repetir el aviso aunque algo falle después.
    const nuevo = await env.DB.prepare('INSERT OR IGNORE INTO enviados (clave, enviado) VALUES (?1, ?2)')
      .bind(aviso.clave, ahora).run();
    if (nuevo.meta.changes === 0) continue;
    await avisarATodos(env, textoAviso(aviso, ahora));
  }
  // Resumen semanal del domingo por la noche (una sola vez).
  const domingo = tocaResumen(ahora);
  if (domingo) {
    const nuevo = await env.DB.prepare('INSERT OR IGNORE INTO enviados (clave, enviado) VALUES (?1, ?2)')
      .bind(`semanal|${domingo}`, ahora).run();
    if (nuevo.meta.changes > 0) {
      const movs = await env.DB.prepare("SELECT datos FROM items WHERE tipo = 'movimiento' AND borrado = 0").all();
      await avisarATodos(env, resumenSemanal(movs.results.map((r) => JSON.parse(r.datos)), domingo));
    }
  }
  if (new Date(ahora).getUTCMinutes() === 0) {
    await env.DB.prepare('DELETE FROM enviados WHERE enviado < ?1').bind(ahora - 30 * 86400000).run();
  }
}

export default {
  async fetch(peticion, env, ctx) {
    const cors = cabecerasCors(peticion, env);
    if (peticion.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    const ruta = new URL(peticion.url).pathname;

    if (ruta === '/' && peticion.method === 'GET') return json({ ok: true, servicio: 'calendario' }, 200, cors);

    // Recuperación de la clave por correo (sin clave, con sus propios límites).
    try {
      if (ruta === '/recuperar/pedir' && peticion.method === 'POST') {
        const r = await pedirCodigo(env);
        return json(r, r.estado, cors);
      }
      if (ruta === '/recuperar/confirmar' && peticion.method === 'POST') {
        const { codigo, nueva } = await peticion.json();
        const r = await confirmarCodigo(env, codigo, nueva);
        return json(r, r.estado, cors);
      }
    } catch (error) {
      return json({ error: error.message }, 500, cors);
    }

    const acceso = await autorizar(peticion, env, ctx);
    if (!acceso.ok) return json({ error: acceso.error }, acceso.estado, cors);

    try {
      if (ruta === '/clave' && peticion.method === 'POST') {
        const { nueva } = await peticion.json();
        await cambiarClave(env, nueva);
        return json({ ok: true }, 200, cors);
      }
      if (ruta === '/estado' && peticion.method === 'GET') {
        const s = await env.DB.prepare('SELECT COUNT(*) AS n FROM suscripciones').first();
        return json({ ok: true, vapidPublica: env.VAPID_PUBLICA, dispositivosConAvisos: s.n }, 200, cors);
      }
      if (ruta === '/sync' && peticion.method === 'POST') {
        return json(await sincronizar(peticion, env), 200, cors);
      }
      if (ruta === '/suscripcion' && peticion.method === 'POST') {
        const { suscripcion } = await peticion.json();
        if (!suscripcion?.endpoint?.startsWith('https://') || !suscripcion.keys?.p256dh || !suscripcion.keys?.auth) {
          return json({ error: 'Suscripción no válida' }, 400, cors);
        }
        await env.DB.prepare('INSERT OR REPLACE INTO suscripciones (endpoint, datos, creada) VALUES (?1, ?2, ?3)')
          .bind(suscripcion.endpoint, JSON.stringify(suscripcion), Date.now()).run();
        return json({ ok: true }, 200, cors);
      }
      if (ruta === '/prueba' && peticion.method === 'POST') {
        const enviados = await avisarATodos(env, { titulo: 'Aviso de prueba', cuerpo: 'Los avisos funcionan correctamente.', etiqueta: 'prueba' });
        return json({ ok: true, enviados }, 200, cors);
      }
      return json({ error: 'No encontrado' }, 404, cors);
    } catch (error) {
      return json({ error: error.message }, 400, cors);
    }
  },

  async scheduled(_evento, env, ctx) {
    ctx.waitUntil(revisarAvisos(env));
  },
};
