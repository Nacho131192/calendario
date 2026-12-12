import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cifrar, deBase64Url, aBase64Url } from '../src/push.js';

// Ejemplo del apéndice A de la RFC 8291.
test('el cifrado coincide con el ejemplo de la RFC 8291', async () => {
  const suscripcion = {
    keys: {
      p256dh: 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4',
      auth: 'BTBZMqHH6r4Tts7J_aSIgg',
    },
  };
  const cuerpo = await cifrar('When I grow up, I want to be a watermelon', suscripcion, {
    sal: deBase64Url('DGv6ra1nlYgDCS1FRnbzlw'),
    privadaEfimera: deBase64Url('yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw'),
    publicaEfimera: deBase64Url('BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8'),
  });
  assert.equal(aBase64Url(cuerpo),
    'DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN');
});

// Comprobación independiente: el destinatario puede descifrar lo que ciframos.
test('el destinatario puede descifrar el aviso', async () => {
  const par = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const uaPublica = new Uint8Array(await crypto.subtle.exportKey('raw', par.publicKey));
  const auth = crypto.getRandomValues(new Uint8Array(16));
  const cuerpo = await cifrar('{"titulo":"Hola"}', { keys: { p256dh: aBase64Url(uaPublica), auth: aBase64Url(auth) } });

  const sal = cuerpo.slice(0, 16);
  const asPublica = cuerpo.slice(21, 86);
  const cifrado = cuerpo.slice(86);
  const h = async (k, d) => new Uint8Array(await crypto.subtle.sign('HMAC',
    await crypto.subtle.importKey('raw', k, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']), d));
  const e = new TextEncoder();
  const asClave = await crypto.subtle.importKey('raw', asPublica, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const ecdh = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: asClave }, par.privateKey, 256));
  const ikm = await h(await h(auth, ecdh), new Uint8Array([...e.encode('WebPush: info\0'), ...uaPublica, ...asPublica, 1]));
  const prk = await h(sal, ikm);
  const cek = (await h(prk, new Uint8Array([...e.encode('Content-Encoding: aes128gcm\0'), 1]))).slice(0, 16);
  const nonce = (await h(prk, new Uint8Array([...e.encode('Content-Encoding: nonce\0'), 1]))).slice(0, 12);
  const claro = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: nonce },
    await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['decrypt']), cifrado));
  assert.equal(new TextDecoder().decode(claro.slice(0, -1)), '{"titulo":"Hola"}');
  assert.equal(claro.at(-1), 2);
});
