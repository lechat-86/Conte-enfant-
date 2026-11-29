import test from 'node:test';
import assert from 'node:assert/strict';
import { makeEnv, submit, jpeg, baseConfig, formRequest, newId } from './helpers.js';

test('la configuration publique n’expose ni la zone ni les destinataires', async () => {
  const env = makeEnv();
  const j = await (await env.app.handle(new Request('http://t/api/config'))).json();
  const txt = JSON.stringify(j);
  assert.ok(!txt.includes('example.invalid'));
  assert.ok(!txt.includes('69001'));
  assert.equal(j.champs.cp.obligatoire, true);
});

test('dans la zone, 3 photos : e-mail envoyé au destinataire, Répondre = adresse du formulaire', async () => {
  const env = makeEnv();
  const { res, body, id } = await submit(env, {}, [jpeg(), jpeg(), jpeg()]);
  assert.equal(res.status, 201); assert.equal(body.ref, id.slice(0, 8).toUpperCase());
  assert.equal(env.provider.sent.length, 1);
  const m = env.provider.sent[0];
  assert.deepEqual(m.to, env.cfg.destinataires);
  assert.equal(m.replyTo, 'camille.test@example.invalid');
  assert.ok(m.subject.startsWith('[Dans la zone]'));
  assert.equal(m.attachments.length, 3);
  assert.ok(m.html.includes('Dans votre zone') && m.html.includes('cid:photo1@pilote'));
  assert.equal((await env.app.getState(id)).statut, 'acceptee');
});

test('hors zone : envoyé quand même, marqué « Hors zone »', async () => {
  const env = makeEnv();
  await submit(env, { cp: '75011' }, [jpeg()]);
  const m = env.provider.sent[0];
  assert.ok(m.subject.startsWith('[Hors zone]'));
  assert.ok(m.html.includes('Hors zone') && m.text.includes('HORS ZONE'));
});

test('sans photo et surface inconnue : les manques sont visibles dans l’e-mail', async () => {
  const env = makeEnv();
  const { res } = await submit(env, { surface: '', surfaceInconnue: '1' }, []);
  assert.equal(res.status, 201);
  const m = env.provider.sent[0];
  assert.ok(m.html.includes('Informations manquantes'));
  assert.ok(m.html.includes('Surface non renseignée') && m.html.includes('Aucune photo fournie par le client'));
  assert.ok(m.text.includes('INFORMATIONS MANQUANTES'));
  assert.equal(m.attachments.length, 0);
});

test('validation : code postal et e-mail invalides → 400, rien d’enregistré ni d’envoyé', async () => {
  const env = makeEnv();
  const { res, body } = await submit(env, { cp: '6903', email: 'pas-un-email' }, []);
  assert.equal(res.status, 400);
  assert.ok(body.errors.cp && body.errors.email);
  assert.equal(env.provider.calls, 0);
  assert.deepEqual(env.storage._keys(), []);
});

test('photos : 4 photos, fichier non JPEG, photo trop lourde → refusés', async () => {
  const env = makeEnv();
  assert.equal((await submit(env, {}, [jpeg(), jpeg(), jpeg(), jpeg()])).res.status, 400);
  assert.equal((await submit(env, {}, [new TextEncoder().encode('pas une image')])).res.status, 400);
  assert.equal((await submit(env, {}, [jpeg(1600000)])).res.status, 400);
  assert.equal(env.provider.calls, 0);
});

test('piège à robots : champ caché rempli → fausse réussite, rien enregistré', async () => {
  const env = makeEnv();
  const { res } = await submit(env, { site_web: 'http://spam' }, []);
  assert.equal(res.status, 201);
  assert.equal(env.provider.calls, 0); assert.deepEqual(env.storage._keys(), []);
});

test('champs adaptables : téléphone activé et obligatoire, surface facultative', async () => {
  const cfg = baseConfig();
  cfg.champs.telephone = { actif: true, obligatoire: true, libelle: 'Téléphone' };
  cfg.champs.surface.obligatoire = false;
  const env = makeEnv({ cfg });
  assert.equal((await submit(env, {}, [])).res.status, 400);                          // téléphone manquant
  const ok = await submit(env, { telephone: '06 12 34 56 78', surface: '' }, []);     // surface vide acceptée
  assert.equal(ok.res.status, 201);
  assert.ok(env.provider.sent[0].html.includes('06 12 34 56 78'));
});

test('champ désactivé : sa valeur envoyée est ignorée', async () => {
  const cfg = baseConfig(); cfg.champs.delai.actif = false;
  const env = makeEnv({ cfg });
  const { res } = await submit(env, { delai: 'Dès que possible' }, []);
  assert.equal(res.status, 201);
  assert.ok(!env.provider.sent[0].html.includes('Délai souhaité'));
});

test('injection : HTML et retours à la ligne neutralisés, e-mail avec retour ligne refusé', async () => {
  const env = makeEnv();
  await submit(env, { nom: '<script>alert(1)</script>\r\nBcc: x@y.z', message: '<img src=x onerror=1>' }, []);
  const m = env.provider.sent[0];
  assert.ok(!m.html.includes('<script>alert') && m.html.includes('&lt;script&gt;'));
  assert.ok(!/[\r\n]/.test(m.subject));
  const bad = await submit(env, { email: 'a@example.invalid\r\nBcc: x@y.zz' }, []);
  assert.equal(bad.res.status, 400);
});

test('double envoi (même identifiant de soumission) : un dossier, un e-mail', async () => {
  const env = makeEnv();
  const id = newId();
  const a = await submit(env, {}, [jpeg()], id);
  const b = await submit(env, {}, [jpeg()], id);
  assert.equal(a.res.status, 201); assert.equal(b.res.status, 200); assert.equal(b.body.doublon, true);
  assert.equal(env.provider.sent.length, 1);
});

test('deux requêtes simultanées avec le même identifiant : un seul e-mail', async () => {
  const env = makeEnv();
  const id = newId();
  await Promise.all([submit(env, {}, [jpeg()], id), submit(env, {}, [jpeg()], id)]);
  assert.equal(env.provider.sent.length, 1);
});

test('stockage en panne : 503, aucun e-mail', async () => {
  const env = makeEnv();
  env.storage.put = async () => { throw new Error('R2 indisponible'); };
  const { res, body } = await submit(env, {}, []);
  assert.equal(res.status, 503); assert.equal(body.error, 'stockage');
  assert.equal(env.provider.calls, 0);
});

test('anti-robot (Turnstile) : jeton refusé → 403 ; accepté → 201', async () => {
  let success = false;
  const fetchImpl = async () => new Response(JSON.stringify({ success }));
  const env = makeEnv({ secrets: { turnstile: 'secret-ts' }, fetchImpl });
  assert.equal((await submit(env, { 'cf-turnstile-response': 'x' }, [])).res.status, 403);
  success = true;
  assert.equal((await submit(env, { 'cf-turnstile-response': 'x' }, [])).res.status, 201);
});

test('requête trop volumineuse annoncée → 413', async () => {
  const env = makeEnv();
  const { req } = formRequest({}, []);
  const big = new Request(req.url, { method: 'POST', body: await req.blob(), headers: { 'content-length': '9000000', 'content-type': req.headers.get('content-type') } });
  assert.equal((await env.app.handle(big)).status, 413);
});
