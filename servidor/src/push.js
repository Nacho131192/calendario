// Notificaciones push web sin librerías externas.
// Cifrado del contenido: RFC 8291 (aes128gcm). Firma del servidor: RFC 8292 (VAPID).

const codificador = new TextEncoder();

export function aBase64Url(bytes) {
  let texto = '';
  for (const b of new Uint8Array(bytes)) texto += String.fromCharCode(b);
  return btoa(texto).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function deBase64Url(texto) {
  const normal = texto.replace(/-/g, '+').replace(/_/g, '/');
  const binario = atob(normal + '='.repeat((4 - (normal.length % 4)) % 4));
  return Uint8Array.from(binario, (c) => c.charCodeAt(0));
}

function unir(...partes) {
  const total = partes.reduce((n, p) => n + p.length, 0);
  const salida = new Uint8Array(total);
  let i = 0;
  for (const p of partes) { salida.set(p, i); i += p.length; }
  return salida;
}

async function hmac(clave, datos) {
  const k = await crypto.subtle.importKey('raw', clave, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return new Uint8Array(await crypto.subtle.sign('HMAC', k, datos));
}

// Clave pública P-256 sin comprimir (65 bytes) -> JWK
function jwkPublica(bruta) {
  return { kty: 'EC', crv: 'P-256', x: aBase64Url(bruta.slice(1, 33)), y: aBase64Url(bruta.slice(33, 65)), ext: true };
}

/**
 * Cifra el contenido para una suscripción.
 * `pruebas` permite fijar la sal y la clave efímera (solo para los tests).
 */
export async function cifrar(contenido, suscripcion, pruebas = {}) {
  const uaPublica = deBase64Url(suscripcion.keys.p256dh);
  const secretoAuth = deBase64Url(suscripcion.keys.auth);
  const sal = pruebas.sal ?? crypto.getRandomValues(new Uint8Array(16));

  let parEfimero;
  if (pruebas.privadaEfimera) {
    const pub = pruebas.publicaEfimera;
    const privada = await crypto.subtle.importKey('jwk',
      { ...jwkPublica(pub), d: aBase64Url(pruebas.privadaEfimera) },
      { name: 'ECDH', namedCurve: 'P-256' }, false, ['deriveBits']);
    parEfimero = { privateKey: privada, bruta: pub };
  } else {
    const par = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
    parEfimero = { privateKey: par.privateKey, bruta: new Uint8Array(await crypto.subtle.exportKey('raw', par.publicKey)) };
  }

  const uaClave = await crypto.subtle.importKey('raw', uaPublica, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const secretoEcdh = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: uaClave }, parEfimero.privateKey, 256));

  const prkClave = await hmac(secretoAuth, secretoEcdh);
  const infoClave = unir(codificador.encode('WebPush: info\0'), uaPublica, parEfimero.bruta, new Uint8Array([1]));
  const ikm = await hmac(prkClave, infoClave);
  const prk = await hmac(sal, ikm);
  const cek = (await hmac(prk, unir(codificador.encode('Content-Encoding: aes128gcm\0'), new Uint8Array([1])))).slice(0, 16);
  const nonce = (await hmac(prk, unir(codificador.encode('Content-Encoding: nonce\0'), new Uint8Array([1])))).slice(0, 12);

  const texto = typeof contenido === 'string' ? codificador.encode(contenido) : contenido;
  const claro = unir(texto, new Uint8Array([2]));
  const claveAes = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']);
  const cifrado = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, claveAes, claro));

  const tamRegistro = new Uint8Array([0, 0, 0x10, 0]); // 4096
  return unir(sal, tamRegistro, new Uint8Array([parEfimero.bruta.length]), parEfimero.bruta, cifrado);
}

// Firma VAPID: JWT ES256 para el origen del servicio push.
export async function cabeceraVapid(endpoint, vapid) {
  const audiencia = new URL(endpoint).origin;
  const cabecera = aBase64Url(codificador.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const cuerpo = aBase64Url(codificador.encode(JSON.stringify({
    aud: audiencia,
    exp: Math.floor(Date.now() / 1000) + 12 * 3600,
    sub: vapid.contacto,
  })));
  const firmar = `${cabecera}.${cuerpo}`;
  const clave = await crypto.subtle.importKey('jwk', vapid.privadaJwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const firma = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, clave, codificador.encode(firmar));
  return `vapid t=${firmar}.${aBase64Url(firma)}, k=${vapid.publica}`;
}

/** Envía un aviso. Devuelve el código HTTP del servicio push. */
export async function enviarPush(suscripcion, datos, vapid) {
  const cuerpo = await cifrar(JSON.stringify(datos), suscripcion);
  const respuesta = await fetch(suscripcion.endpoint, {
    method: 'POST',
    headers: {
      Authorization: await cabeceraVapid(suscripcion.endpoint, vapid),
      'Content-Encoding': 'aes128gcm',
      'Content-Type': 'application/octet-stream',
      TTL: '86400',
      Urgency: 'high',
    },
    body: cuerpo,
  });
  return respuesta.status;
}
