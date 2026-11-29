import test from 'node:test';
import assert from 'node:assert/strict';
import { resendProvider, parseResendEvent } from '../../src/providers/resend.js';
import { guardedProvider } from '../../src/providers/garde.js';
import { startMockResend, FAKE_KEY } from './mock-resend.js';
import { jpeg } from './helpers.js';

const msg = (o = {}) => ({
  idempotencyKey: 'pilote-aaaa-g1', from: 'Pilote test <onboarding@resend.dev>', to: ['moi@example.com'], replyTo: 'camille.test@example.com',
  subject: '[Dans la zone] Demande de devis clim — 69003', html: '<p>x</p>', text: 'x', tags: { dossier: '8482b1f1-0000-4000-8000-000000000001' },
  attachments: [1, 2, 3].map((i) => ({ filename: `photo-${i}.jpg`, content: jpeg(500 * i), contentId: `photo${i}@pilote` })), ...o
});

test('requête conforme à la doc Resend : en-têtes, to, reply_to, pièces jointes base64 + content_id, tags', async () => {
  const mock = await startMockResend();
  try {
    const p = resendProvider({ apiKey: FAKE_KEY, baseUrl: mock.url });
    const r = await p.send(msg());
    assert.ok(r.id);
    const s = mock.state.sends[0], b = s.body;
    assert.equal(s.headers['idempotency-key'], 'pilote-aaaa-g1');
    assert.equal(s.headers.authorization, `Bearer ${FAKE_KEY}`);
    assert.equal(b.from, 'Pilote test <onboarding@resend.dev>');
    assert.deepEqual(b.to, ['moi@example.com']);
    assert.equal(b.reply_to, 'camille.test@example.com');
    assert.equal(b.attachments.length, 3);
    assert.deepEqual(b.attachments.map((a) => a.filename), ['photo-1.jpg', 'photo-2.jpg', 'photo-3.jpg']);
    assert.deepEqual(b.attachments.map((a) => a.content_id), ['photo1@pilote', 'photo2@pilote', 'photo3@pilote']);
    assert.equal(Buffer.from(b.attachments[2].content, 'base64').length, 1500);          // vrai base64 des octets de la photo
    assert.deepEqual(b.tags, [{ name: 'dossier', value: '8482b1f1-0000-4000-8000-000000000001' }]);
    assert.ok(/^[A-Za-z0-9_-]{1,256}$/.test(b.tags[0].value));                           // règle des tags : ASCII, chiffres, _ et -
    assert.ok(s.key.length >= 1 && s.key.length <= 256);                                 // règle de la clé d'idempotence
    const total = JSON.stringify(b).length; assert.ok(total < 40 * 1024 * 1024);          // limite 40 Mo après base64
  } finally { await mock.close(); }
});

test('même clé d’idempotence rejouée : même identifiant, un seul envoi côté prestataire', async () => {
  const mock = await startMockResend();
  try {
    const p = resendProvider({ apiKey: FAKE_KEY, baseUrl: mock.url });
    const a = await p.send(msg()), b = await p.send(msg());
    assert.equal(a.id, b.id); assert.equal(mock.state.sends.length, 1);
  } finally { await mock.close(); }
});

test('classification des erreurs : 401/403 définitives ; 429, 500, 409 concurrent, expiration réessayables ; 409 « contenu différent » définitive', async () => {
  const mock = await startMockResend();
  try {
    const p = resendProvider({ apiKey: FAKE_KEY, baseUrl: mock.url, timeoutMs: 200 });
    const run = async (step) => { mock.state.script.push(step); try { await p.send(msg({ idempotencyKey: 'k-' + step })); return null; } catch (e) { return e; } };
    assert.equal((await run('http403')).retryable, false);
    assert.equal((await run('http429')).retryable, true);
    assert.equal((await run('http500')).retryable, true);
    assert.equal((await run('conc')).retryable, true);
    assert.equal((await run('diff')).retryable, false);
    const t = await run('hang'); assert.equal(t.kind, 'timeout'); assert.equal(t.retryable, true);
    const bad = resendProvider({ apiKey: 're_mauvaise', baseUrl: mock.url });
    await assert.rejects(() => bad.send(msg()), (e) => e.status === 401 && e.retryable === false && !e.message.includes('re_mauvaise'));
  } finally { await mock.close(); }
});

test('suivi : last_event lu via GET /emails/{id}', async () => {
  const mock = await startMockResend();
  try {
    const p = resendProvider({ apiKey: FAKE_KEY, baseUrl: mock.url });
    mock.state.lastEvent = 'bounced';
    assert.deepEqual(await p.retrieve('abc'), { lastEvent: 'bounced' });
  } finally { await mock.close(); }
});

test('notifications Resend : tags en objet (webhook) ou en tableau (API) acceptés', () => {
  const id = '8482b1f1-0000-4000-8000-000000000001';
  const a = parseResendEvent({ type: 'email.delivered', created_at: '2026-12-01T09:00:00Z', data: { email_id: 'e1', tags: { dossier: id } } }, 'x');
  const b = parseResendEvent({ type: 'email.bounced', data: { email_id: 'e1', tags: [{ name: 'dossier', value: id }] } }, 'y');
  assert.equal(a.dossierId, id); assert.equal(a.type, 'delivered'); assert.equal(b.dossierId, id); assert.equal(b.type, 'bounced');
  assert.equal(parseResendEvent({ type: 'email.opened', data: {} }, 'z'), null);
});

test('garde du mode test : un seul destinataire autorisé, expéditeur de test imposé, aucun appel sinon', async () => {
  const mock = await startMockResend();
  try {
    const g = guardedProvider(resendProvider({ apiKey: FAKE_KEY, baseUrl: mock.url }), { allowedTo: 'Moi@Example.com', allowedFromContains: 'onboarding@resend.dev' });
    await g.send(msg());                                                                    // autorisé (casse ignorée)
    for (const bad of [msg({ to: ['prospect@example.com'] }), msg({ to: ['moi@example.com', 'autre@example.com'] }), msg({ to: [] }), msg({ from: 'Vente <ventes@exemple.fr>' }), msg({ bcc: ['x@example.com'] })]) {
      await assert.rejects(() => g.send(bad), (e) => e.retryable === false && e.kind === 'garde');
    }
    assert.equal(mock.state.posts, 1);                                                      // une seule requête est partie
  } finally { await mock.close(); }
});
