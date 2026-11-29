/* Mode « envoi réel » du serveur local, testé contre un FAUX Resend : aucun e-mail ne part, aucun accès externe. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { startMockResend, FAKE_KEY } from './mock-resend.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const fx = (f) => fs.readFileSync(path.join(root, 'tests', 'fixtures', f));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const MOI = 'ma.boite.test@example.com';
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'pilote-reel-'));

async function startServer(extraEnv, envFileContent) {
  const dir = tmp(), envFile = path.join(dir, 'env.local');
  if (envFileContent !== null) fs.writeFileSync(envFile, envFileContent ?? `MODE_ENVOI=resend\nDESTINATAIRE_TEST=${MOI}\nRESEND_API_KEY=${FAKE_KEY}\n`);
  const port = 9100 + Math.floor(Math.random() * 400);
  const env = { PATH: process.env.PATH, ENV_FILE: envFile, DATA_DIR: path.join(dir, 'data'), PORT: String(port), POLL_MS: '250', ...extraEnv };
  const child = spawn(process.execPath, [path.join(root, 'local', 'server.js')], { env });
  let out = ''; child.stdout.on('data', (d) => (out += d)); child.stderr.on('data', (d) => (out += d));
  const base = `http://127.0.0.1:${port}`;
  for (let i = 0; i < 60; i++) { try { if ((await fetch(base + '/api/config')).ok) break; } catch {} await sleep(100); }
  return { base, child, output: () => out, stop: () => child.kill() };
}
function form(extra = {}, photos = []) {
  const fd = new FormData();
  const f = { soumission: crypto.randomUUID(), cp: '69003', logement: 'Appartement', pieces: '3', surface: '62', delai: 'Sous 1 mois', nom: 'Camille Martin (test)', email: 'camille.test@example.com', ...extra };
  for (const [k, v] of Object.entries(f)) fd.append(k, v);
  photos.forEach((b, i) => fd.append('photos', new Blob([b], { type: 'image/jpeg' }), `photo-${i + 1}.jpg`));
  return fd;
}

test('envoi réel (faux Resend) : 3 photos, un seul destinataire, Reply-To = adresse du formulaire, objet avec la zone, suivi jusqu’à « livrée »', async () => {
  const mock = await startMockResend();
  const srv = await startServer({ RESEND_API_URL: mock.url });          // la clé vient du fichier ENV_FILE, pas de l'environnement
  try {
    const cfg = await (await fetch(srv.base + '/api/config')).text();
    assert.ok(!cfg.includes(MOI) && !cfg.includes(FAKE_KEY));            // rien de sensible côté navigateur
    const r = await fetch(srv.base + '/api/demande', { method: 'POST', body: form({}, [fx('piece.jpg'), fx('exterieur.jpg'), fx('facade.jpg')]) });
    assert.equal(r.status, 201);
    assert.equal(mock.state.sends.length, 1);
    const b = mock.state.sends[0].body;
    assert.deepEqual(b.to, [MOI]);
    assert.equal(b.from, 'Pilote test <onboarding@resend.dev>');
    assert.equal(b.reply_to, 'camille.test@example.com');
    assert.ok(b.subject.startsWith('[Dans la zone] Demande de devis clim — 69003'));
    assert.equal(b.attachments.length, 3);
    assert.ok(b.attachments.every((a) => Buffer.from(a.content, 'base64')[0] === 0xff));       // vraies photos JPEG
    assert.ok(b.html.includes('cid:photo1@pilote') && b.html.includes('Dans votre zone'));
    assert.equal(mock.state.sends[0].headers['idempotency-key'].startsWith('pilote-'), true);

    // hors zone, sans photo
    const r2 = await fetch(srv.base + '/api/demande', { method: 'POST', body: form({ cp: '75011', email: 'hors.zone@example.com' }) });
    assert.equal(r2.status, 201);
    assert.equal(mock.state.sends.length, 2);
    assert.ok(mock.state.sends[1].body.subject.startsWith('[Hors zone]'));
    assert.equal(mock.state.sends[1].body.reply_to, 'hors.zone@example.com');
    assert.deepEqual(mock.state.sends[1].body.to, [MOI]);                // toujours le seul destinataire

    // le suivi interroge « dernier événement » et passe à livrée
    mock.state.lastEvent = 'delivered';
    let page = '';
    for (let i = 0; i < 30 && !/livree/.test(page); i++) { await sleep(200); page = await (await fetch(srv.base + '/boite-test/dossiers')).text(); }
    assert.match(page, /livree/);
    assert.ok(mock.state.retrieves >= 1);

    // la clé ne fuit ni dans les journaux du serveur ni dans les pages
    assert.ok(!srv.output().includes(FAKE_KEY));
    assert.ok(!page.includes(FAKE_KEY));
    assert.ok(srv.output().includes('ENVOI RÉEL DE TEST') && !srv.output().includes(MOI));   // adresse masquée à l'écran
  } finally { srv.stop(); await mock.close(); }
});

test('envoi réel : rejet signalé par le prestataire → « rejetee » (aucun rejeu)', async () => {
  const mock = await startMockResend();
  const srv = await startServer({ RESEND_API_URL: mock.url });
  try {
    await fetch(srv.base + '/api/demande', { method: 'POST', body: form() });
    mock.state.lastEvent = 'bounced';
    let page = '';
    for (let i = 0; i < 30 && !/rejetee/.test(page); i++) { await sleep(200); page = await (await fetch(srv.base + '/boite-test/dossiers')).text(); }
    assert.match(page, /rejetee/);
    assert.equal(mock.state.sends.length, 1);
  } finally { srv.stop(); await mock.close(); }
});

test('envoi réel sans configuration : refus clair, code 1, aucun secret affiché', () => {
  const dir = tmp();
  const r = spawnSync(process.execPath, [path.join(root, 'local', 'server.js')], { env: { PATH: process.env.PATH, MODE_ENVOI: 'resend', ENV_FILE: path.join(dir, 'absent'), PORT: '9999', DATA_DIR: dir }, encoding: 'utf8', timeout: 8000 });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /npm run config-test/);
});

test('configuration guidée : écrit .env.local sans afficher la clé ; entrées invalides = rien d’écrit', () => {
  const run = (input) => { const dir = tmp(), f = path.join(dir, 'env.local'); const r = spawnSync(process.execPath, [path.join(root, 'local', 'configurer-test.js')], { env: { PATH: process.env.PATH, ENV_FILE: f }, input, encoding: 'utf8' }); return { r, f }; };
  const ok = run(`${MOI}\n${FAKE_KEY}\n`);
  assert.equal(ok.r.status, 0);
  assert.ok(!ok.r.stdout.includes(FAKE_KEY) && !ok.r.stderr.includes(FAKE_KEY));
  const c = fs.readFileSync(ok.f, 'utf8');
  assert.ok(c.includes('MODE_ENVOI=resend') && c.includes(`DESTINATAIRE_TEST=${MOI}`) && c.includes(`RESEND_API_KEY=${FAKE_KEY}`));
  const badMail = run(`pas-un-mail\n${FAKE_KEY}\n`); assert.equal(badMail.r.status, 1); assert.ok(!fs.existsSync(badMail.f));
  const badKey = run(`${MOI}\nsk_pas_resend\n`); assert.equal(badKey.r.status, 1); assert.ok(!fs.existsSync(badKey.f)); assert.ok(!badKey.r.stdout.includes('sk_pas_resend'));
});

test('e-mail de vérification : un seul message au destinataire configuré, clé jamais affichée ; erreurs expliquées', async () => {
  const mock = await startMockResend();
  const dir = tmp(), f = path.join(dir, 'env.local');
  fs.writeFileSync(f, `MODE_ENVOI=resend\nDESTINATAIRE_TEST=${MOI}\nRESEND_API_KEY=${FAKE_KEY}\n`);
  const run = (file, env = {}) => new Promise((res) => { const c = spawn(process.execPath, [path.join(root, 'local', 'envoyer-test.js')], { env: { PATH: process.env.PATH, ENV_FILE: file, RESEND_API_URL: mock.url, ...env } }); let o = ''; c.stdout.on('data', (d) => (o += d)); c.stderr.on('data', (d) => (o += d)); c.on('close', (code) => res({ code, o })); });
  try {
    const ok = await run(f);
    assert.equal(ok.code, 0); assert.ok(!ok.o.includes(FAKE_KEY)); assert.equal(mock.state.sends.length, 1);
    assert.deepEqual(mock.state.sends[0].body.to, [MOI]); assert.equal(mock.state.sends[0].body.attachments.length, 0);
    const f2 = path.join(dir, 'env2'); fs.writeFileSync(f2, `DESTINATAIRE_TEST=${MOI}\nRESEND_API_KEY=re_mauvaise_cle\n`);
    const ko = await run(f2); assert.equal(ko.code, 1); assert.match(ko.o, /401/); assert.match(ko.o, /Sending access/); assert.ok(!ko.o.includes('re_mauvaise_cle'));
    mock.state.script.push('http403');
    const ko2 = await run(f); assert.equal(ko2.code, 1); assert.match(ko2.o, /adresse e-mail de votre compte Resend/);
  } finally { await mock.close(); }
});
