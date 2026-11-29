/* Signature des notifications (format Svix, utilisé par Resend) : HMAC-SHA256 de "id.timestamp.corps". */
import { enc, fromBase64, toBase64 } from './util.js';

async function hmac(secret, content) {
  const raw = secret.startsWith('whsec_') ? secret.slice(6) : secret;
  const key = await crypto.subtle.importKey('raw', fromBase64(raw), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return toBase64(new Uint8Array(await crypto.subtle.sign('HMAC', key, enc.encode(content))));
}

export async function sign(secret, id, timestampSec, body) {
  return 'v1,' + (await hmac(secret, `${id}.${timestampSec}.${body}`));
}

function safeEqual(a, b) {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

/** true si la signature est valide et l'horodatage récent (tolérance 5 min). */
export async function verify(secret, headers, body, nowMs, toleranceSec = 300) {
  const id = headers.get('svix-id'), ts = headers.get('svix-timestamp'), sigs = headers.get('svix-signature');
  if (!secret || !id || !ts || !sigs) return false;
  if (!/^\d+$/.test(ts) || Math.abs(nowMs / 1000 - Number(ts)) > toleranceSec) return false;
  let expected;
  try { expected = await sign(secret, id, ts, body); } catch { return false; }
  return sigs.split(' ').some((s) => safeEqual(s, expected));
}
