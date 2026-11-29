import test from 'node:test';
import assert from 'node:assert/strict';
import { makeEnv, submit, jpeg, H, MIN, SECRET } from './helpers.js';
import { sign } from '../../src/svix.js';

const go = async (env, opts = {}) => {
  if (opts.script) env.provider.script.push(...opts.script);
  const r = await submit(env, opts.fields || {}, opts.photos ?? [jpeg(), jpeg()]);
  return r.id;
};
const statut = async (env, id) => (await env.app.getState(id))?.statut;

test('1. nominal : enregistrée → acceptée → livrée ; suppression 24 h après la livraison, pas avant', async () => {
  const env = makeEnv(); const id = await go(env);
  assert.equal(await statut(env, id), 'acceptee');
  assert.equal((await env.hook('delivered', { id, emailId: 'em_1' })).status, 200);
  assert.equal(await statut(env, id), 'livree');
  env.clock.advance(23 * H + 59 * MIN); await env.app.maintenance();
  assert.equal(await statut(env, id), 'livree');                    // encore là
  env.clock.advance(2 * MIN); const r = await env.app.maintenance();
  assert.equal(r.supprimes, 1); assert.equal(await env.app.getState(id), null);
  assert.deepEqual(env.storage._keys().filter((k) => k.startsWith(`d/${id}`)), []);
  assert.equal((await env.app.getJournal(id)).motif, 'livree');
});

test('2. accepté sans confirmation : alerte à 24 h puis 48 h (une seule fois chacune), purge au plafond de 7 jours', async () => {
  const env = makeEnv(); const id = await go(env);
  env.clock.advance(25 * H); await env.app.maintenance(); await env.app.maintenance();
  assert.deepEqual(env.alerts.map((a) => a.kind), ['sans_confirmation_24h']);
  env.clock.advance(24 * H); await env.app.maintenance(); await env.app.maintenance();
  assert.deepEqual(env.alerts.map((a) => a.kind), ['sans_confirmation_24h', 'sans_confirmation_48h']);
  assert.equal(await statut(env, id), 'sans_nouvelles');
  env.clock.advance(5 * 24 * H);                                     // > 7 jours depuis la création
  await env.app.maintenance();
  assert.equal(await env.app.getState(id), null);
  assert.equal(env.alerts.at(-1).kind, 'purge_plafond');
  assert.equal((await env.app.getJournal(id)).motif, 'plafond_sans_nouvelles');
  assert.deepEqual(env.storage._keys().filter((k) => k.startsWith('d/')), []);
});

test('3. rejet : dossier conservé, rejeux arrêtés, alerte', async () => {
  const env = makeEnv(); const id = await go(env);
  await env.hook('bounced', { id });
  assert.equal(await statut(env, id), 'rejetee');
  assert.deepEqual(env.alerts.map((a) => a.kind), ['rejet']);
  const calls = env.provider.calls;
  env.clock.advance(3 * 24 * H); await env.app.maintenance();
  assert.equal(await statut(env, id), 'rejetee'); assert.equal(env.provider.calls, calls);
});

test('4. rejet arrivant après la livraison mais avant la suppression : le dossier est conservé', async () => {
  const env = makeEnv(); const id = await go(env);
  await env.hook('delivered', { id }); env.clock.advance(2 * H);
  await env.hook('bounced', { id });
  assert.equal(await statut(env, id), 'rejetee');
  env.clock.advance(30 * H); await env.app.maintenance();
  assert.equal(await statut(env, id), 'rejetee');
});

test('5. rejet après la suppression : alerte sans données, aucune erreur', async () => {
  const env = makeEnv(); const id = await go(env);
  await env.hook('delivered', { id }); env.clock.advance(25 * H); await env.app.maintenance();
  assert.equal(await env.app.getState(id), null);
  const r = await env.hook('bounced', { id });
  assert.equal(r.status, 200);
  assert.equal(env.alerts.at(-1).kind, 'rejet_apres_suppression');
  await env.hook('bounced', { id });                                  // pas de seconde alerte
  assert.equal(env.alerts.filter((a) => a.kind === 'rejet_apres_suppression').length, 1);
});

test('6. appel expiré alors que le prestataire a accepté : rejeu avec la même clé → un seul e-mail', async () => {
  const env = makeEnv(); const id = await go(env, { script: ['timeout_after_accept'] });
  assert.equal(await statut(env, id), 'incertain');
  assert.equal(env.provider.sent.length, 1);
  env.clock.advance(2 * MIN); await env.app.maintenance();
  assert.equal(await statut(env, id), 'acceptee');
  assert.equal(env.provider.sent.length, 1);                          // pas de doublon
  assert.equal(new Set(env.provider.keys).size, 1);                   // même clé d'idempotence
});

test('7. la notification arrive avant le rejeu : aucun nouvel appel au prestataire', async () => {
  const env = makeEnv(); const id = await go(env, { script: ['timeout_after_accept'] });
  const calls = env.provider.calls;
  await env.hook('sent', { id });
  assert.equal(await statut(env, id), 'acceptee');
  env.clock.advance(10 * MIN); await env.app.maintenance();
  assert.equal(env.provider.calls, calls);
  await env.hook('delivered', { id });
  assert.equal(await statut(env, id), 'livree');
});

test('8. incertain au-delà de la fenêtre : alerte, plus aucun rejeu automatique ; renvoi = décision humaine', async () => {
  const env = makeEnv();
  const id = await go(env, { script: ['timeout_after_accept', 'http500', 'http500', 'http500', 'http500', 'http500', 'http500', 'http500', 'http500', 'http500', 'http500', 'http500', 'http500', 'http500', 'http500', 'http500', 'http500', 'http500', 'http500', 'http500', 'http500', 'http500', 'http500', 'http500', 'http500', 'http500', 'http500', 'http500', 'http500', 'http500'] });
  for (let i = 0; i < 25; i++) { env.clock.advance(1 * H); await env.app.maintenance(); }   // 25 h
  assert.equal(await statut(env, id), 'decision_humaine');
  assert.deepEqual(env.alerts.filter((a) => a.kind === 'envoi_incertain_hors_fenetre').length, 1);
  const calls = env.provider.calls;
  env.clock.advance(3 * H); await env.app.maintenance();
  assert.equal(env.provider.calls, calls);                            // aucun rejeu automatique
  assert.equal(env.provider.sent.length, 1);                          // et toujours un seul e-mail
  // même clé impossible hors fenêtre
  const refus = await env.admin({ id, action: 'renvoyer' });
  assert.equal(refus.status, 409);
  // décision humaine explicite : nouvelle clé (risque de doublon assumé par la personne)
  env.provider.script.length = 0;
  const ok = await env.admin({ id, action: 'renvoyer_nouvelle_cle' });
  assert.equal(ok.status, 200);
  assert.equal(await statut(env, id), 'acceptee');
  assert.equal(env.provider.sent.length, 2);
  assert.ok(env.provider.keys.at(-1).endsWith('-g2'));
});

test('8b. décision humaine : « marquer accepté » n’envoie rien', async () => {
  const env = makeEnv();
  const id = await go(env, { script: ['http500', 'http500', 'http500', 'http500', 'http500', 'http500', 'http500', 'http500', 'http500', 'http500', 'http500', 'http500', 'http500', 'http500', 'http500', 'http500', 'http500', 'http500', 'http500', 'http500', 'http500', 'http500', 'http500', 'http500', 'http500', 'http500'] });
  for (let i = 0; i < 25; i++) { env.clock.advance(1 * H); await env.app.maintenance(); }
  assert.equal(await statut(env, id), 'decision_humaine');
  const calls = env.provider.calls;
  assert.equal((await env.admin({ id, action: 'marquer_accepte' })).status, 200);
  assert.equal(await statut(env, id), 'acceptee'); assert.equal(env.provider.calls, calls);
});

test('9. deux passages de maintenance simultanés : un seul rejeu', async () => {
  const env = makeEnv(); const id = await go(env, { script: ['timeout_not_accepted'] });
  assert.equal(env.provider.calls, 1);
  env.clock.advance(2 * MIN);
  await Promise.all([env.app.maintenance(), env.app.maintenance()]);
  assert.equal(env.provider.calls, 2);
  assert.equal(env.provider.sent.length, 1); assert.equal(await statut(env, id), 'acceptee');
});

test('10. erreurs 500 puis 429 puis succès : rejeux espacés, un seul e-mail', async () => {
  const env = makeEnv(); const id = await go(env, { script: ['http500', 'http429'] });
  assert.equal(await statut(env, id), 'incertain');
  env.clock.advance(30 * 1000); await env.app.maintenance();        // trop tôt : 1 min de délai
  assert.equal(env.provider.calls, 1);
  env.clock.advance(1 * MIN); await env.app.maintenance();          // 2e tentative → 429
  assert.equal(env.provider.calls, 2);
  env.clock.advance(6 * MIN); await env.app.maintenance();          // 3e tentative → succès
  assert.equal(await statut(env, id), 'acceptee');
  assert.equal(env.provider.sent.length, 1);
});

test('11. refus définitif (400) : rejetée, alerte, aucun rejeu', async () => {
  const env = makeEnv(); const id = await go(env, { script: ['http400'] });
  assert.equal(await statut(env, id), 'rejetee');
  assert.deepEqual(env.alerts.map((a) => a.kind), ['refus_envoi']);
  env.clock.advance(1 * H); await env.app.maintenance();
  assert.equal(env.provider.calls, 1);
});

test('12. appel qui ne répond jamais : expiration → incertain', async () => {
  const cfg = (await import('./helpers.js')).baseConfig(); cfg.envoi.delaiExpirationAppelSec = 0.05;
  const env = makeEnv({ cfg }); const id = await go(env, { script: ['hang'] });
  assert.equal(await statut(env, id), 'incertain');
});

test('13. notifications : signature absente/fausse/trop ancienne → 401, état inchangé', async () => {
  const env = makeEnv(); const id = await go(env);
  const body = JSON.stringify({ type: 'email.delivered', created_at: new Date().toISOString(), data: { email_id: 'em_1', tags: { dossier: id } } });
  const ts = String(Math.floor(env.clock.now() / 1000));
  const mk = (h) => env.app.handle(new Request('http://t/api/webhook', { method: 'POST', headers: h, body }));
  assert.equal((await mk({})).status, 401);
  assert.equal((await mk({ 'svix-id': 'x', 'svix-timestamp': ts, 'svix-signature': 'v1,AAAA' })).status, 401);
  const old = String(Math.floor(env.clock.now() / 1000) - 3600);
  assert.equal((await mk({ 'svix-id': 'y', 'svix-timestamp': old, 'svix-signature': await sign(SECRET, 'y', old, body) })).status, 401);
  assert.equal(await statut(env, id), 'acceptee');
});

test('14. notifications en double ou dans le désordre : état final cohérent', async () => {
  const env = makeEnv(); const id = await go(env);
  await env.hook('delivered', { id, eventId: 'evt_A' }); await env.hook('delivered', { id, eventId: 'evt_A' });
  const t = (await env.app.getState(id)).livreeAt;
  env.clock.advance(MIN); await env.hook('delivered', { id, eventId: 'evt_A' });
  assert.equal((await env.app.getState(id)).livreeAt, t);             // rejouée : sans effet
  await env.hook('sent', { id, eventId: 'evt_B' });                    // « sent » tardif
  assert.equal(await statut(env, id), 'livree');
  await env.hook('delivered', { id: '00000000-0000-4000-8000-0000000000ff' });   // dossier inconnu
});

test('15. rejet puis « livré » tardif : le rejet l’emporte', async () => {
  const env = makeEnv(); const id = await go(env);
  await env.hook('bounced', { id }); await env.hook('delivered', { id });
  assert.equal(await statut(env, id), 'rejetee');
});

test('16. rien de personnel dans les alertes, le journal ni le suivi administrateur', async () => {
  const env = makeEnv(); const id = await go(env, { photos: [jpeg()], fields: { nom: 'Prénom Secret', email: 'secret.perso@example.invalid' } });
  await env.hook('bounced', { id });
  env.clock.advance(8 * 24 * H); await env.app.maintenance();
  const adminList = await (await env.app.handle(new Request('http://t/api/admin', { headers: { authorization: 'Bearer tok-admin' } }))).text();
  const all = JSON.stringify(env.alerts) + JSON.stringify(await env.app.getJournal(id)) + adminList;
  for (const pii of ['Secret', 'secret.perso', '69003', 'Camille']) assert.ok(!all.includes(pii), pii);
});

test('17. administration : refusée sans jeton ou avec un mauvais jeton', async () => {
  const env = makeEnv();
  assert.equal((await env.app.handle(new Request('http://t/api/admin'))).status, 401);
  assert.equal((await env.app.handle(new Request('http://t/api/admin', { headers: { authorization: 'Bearer faux' } }))).status, 401);
  const sans = makeEnv({ secrets: { admin: undefined } });
  assert.equal((await sans.app.handle(new Request('http://t/api/admin'))).status, 503);
});

test('18. fichiers orphelins (sans état) supprimés après 1 h', async () => {
  const env = makeEnv();
  await env.storage.put('d/aaaaaaaa-0000-4000-8000-000000000000/p1.jpg', jpeg());
  await env.app.maintenance(); assert.equal(env.storage._keys().length, 1);
  env.clock.advance(61 * MIN); const r = await env.app.maintenance();
  assert.equal(r.orphelins, 1); assert.deepEqual(env.storage._keys(), []);
});
