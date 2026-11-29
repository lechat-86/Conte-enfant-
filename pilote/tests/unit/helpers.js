import fs from 'node:fs';
import { createApp } from '../../src/core.js';
import { memoryStorage } from '../../src/storage/memory.js';
import { ProviderError } from '../../src/errors.js';
import { sign } from '../../src/svix.js';

export const baseConfig = () => JSON.parse(fs.readFileSync(new URL('../../pilote.config.json', import.meta.url), 'utf8'));
export const SECRET = 'whsec_' + Buffer.from('secret-de-test-0123456789abcdef').toString('base64');
export const H = 3600 * 1000, MIN = 60 * 1000;

export function jpeg(n = 2000) {
  const b = new Uint8Array(n); b[0] = 0xff; b[1] = 0xd8; b[2] = 0xff; b[3] = 0xe0;
  for (let i = 4; i < n; i++) b[i] = (i * 31) & 0xff;
  return b;
}

/** Faux prestataire : idempotence 24 h comme un vrai, comportements scriptables. */
export class FakeProvider {
  constructor(clock) { this.clock = clock; this.sent = []; this.idem = new Map(); this.script = []; this.calls = 0; this.keys = []; this.idemTtl = 24 * H; }
  async send(m) {
    this.calls++; this.keys.push(m.idempotencyKey);
    const step = this.script.shift() || 'ok';
    if (step === 'timeout_not_accepted') throw new ProviderError('expiration', { kind: 'timeout', retryable: true });
    if (step === 'http500') throw new ProviderError('HTTP 500', { kind: 'http', status: 500, retryable: true });
    if (step === 'http429') throw new ProviderError('HTTP 429', { kind: 'http', status: 429, retryable: true });
    if (step === 'http400') throw new ProviderError('HTTP 400', { kind: 'http', status: 400, retryable: false });
    if (step === 'hang') return new Promise(() => {});
    const c = this.idem.get(m.idempotencyKey);
    let id;
    if (c && this.clock.now() - c.at < this.idemTtl) id = c.id;
    else { id = 'em_' + (this.sent.length + 1); this.sent.push({ ...m, id }); this.idem.set(m.idempotencyKey, { id, at: this.clock.now() }); }
    if (step === 'timeout_after_accept') throw new ProviderError('expiration', { kind: 'timeout', retryable: true });
    return { id };
  }
}

export function makeEnv({ cfg = baseConfig(), secrets = {}, fetchImpl } = {}) {
  const clock = { t: Date.parse('2026-12-01T09:00:00Z'), now() { return this.t; }, advance(ms) { this.t += ms; } };
  const storage = memoryStorage(() => clock.now());
  const provider = new FakeProvider(clock);
  const alerts = [];
  const app = createApp({
    config: cfg, storage, provider, now: () => clock.now(), fetchImpl,
    secrets: { webhook: SECRET, admin: 'tok-admin', ...secrets },
    alert: async (a) => { alerts.push(a); }
  });
  let evt = 0;
  async function hook(type, { id, emailId, eventId, ts } = {}) {
    const body = JSON.stringify({ type: 'email.' + type, created_at: new Date(clock.now()).toISOString(), data: { email_id: emailId || 'em_1', tags: id ? { dossier: id } : {} } });
    const mid = eventId || 'evt_' + ++evt, tsec = String(ts ?? Math.floor(clock.now() / 1000));
    return app.handle(new Request('http://t/api/webhook', { method: 'POST', headers: { 'svix-id': mid, 'svix-timestamp': tsec, 'svix-signature': await sign(SECRET, mid, tsec, body) }, body }));
  }
  const admin = (body) => app.handle(new Request('http://t/api/admin', { method: 'POST', headers: { authorization: 'Bearer tok-admin' }, body: JSON.stringify(body) }));
  return { app, clock, storage, provider, alerts, hook, admin, cfg };
}

let n = 0;
export const newId = () => `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}`;

export const VALID = { cp: '69003', logement: 'Appartement', pieces: '3', surface: '62', delai: 'Sous 1 mois', nom: 'Camille Martin (test)', email: 'camille.test@example.invalid' };

export function formRequest(fields = {}, photos = [], id = newId()) {
  const fd = new FormData();
  const f = { soumission: id, ...VALID, ...fields };
  for (const [k, v] of Object.entries(f)) if (v !== undefined && v !== null) fd.append(k, v);
  photos.forEach((p, i) => fd.append('photos', new Blob([p], { type: 'image/jpeg' }), `photo-${i + 1}.jpg`));
  return { req: new Request('http://t/api/demande', { method: 'POST', body: fd }), id };
}
export async function submit(env, fields, photos, id) {
  const { req, id: realId } = formRequest(fields, photos, id);
  const res = await env.app.handle(req);
  return { res, body: await res.json(), id: realId };
}
