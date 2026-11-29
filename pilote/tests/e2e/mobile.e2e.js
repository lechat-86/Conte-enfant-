/* Test de bout en bout : vrai navigateur (iPhone émulé + ordinateur) contre le serveur local et le simulateur d'e-mail.
   Prérequis (optionnel) : npm install playwright  puis  npx playwright install chromium
   Utilise uniquement des données fictives. Captures dans tests/e2e/captures/. */
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const { chromium, devices } = createRequire(import.meta.url)('playwright');

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..', '..');
const fx = (f) => path.join(root, 'tests', 'fixtures', f);
const caps = path.join(here, 'captures'); fs.mkdirSync(caps, { recursive: true });
const PORT = 8800 + Math.floor(Math.random() * 100), BASE = `http://localhost:${PORT}`;
const DATA = fs.mkdtempSync(path.join(os.tmpdir(), 'pilote-e2e-'));
const results = [];
const check = (name, ok, extra = '') => { results.push(`${ok ? 'OK  ' : 'ÉCHEC'} ${name}${ok ? '' : ' ' + extra}`); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const srv = spawn(process.execPath, [path.join(root, 'local', 'server.js')], { env: { ...process.env, PORT, DATA_DIR: DATA, SIM_MODE: 'auto', SIM_DELAY_MS: '400' }, stdio: 'ignore' });
for (let i = 0; i < 50; i++) { try { if ((await fetch(BASE + '/api/config')).ok) break; } catch {} await sleep(100); }

async function fill(p, o = {}) {
  const v = { cp: '69003', logement: 'Appartement', pieces: '3', surface: '62', delai: 'Sous 1 mois', nom: 'Camille Martin (test)', email: 'camille.test@example.invalid', ...o };
  await p.fill('#cp', v.cp);
  await p.locator('label.chip', { hasText: v.logement }).click();
  await p.selectOption('#pieces', v.pieces);
  if (v.surface === null) await p.check('#surface-unknown'); else await p.fill('#surface', v.surface);
  await p.selectOption('#delai', v.delai);
  await p.fill('#nom', v.nom); await p.fill('#email', v.email);
}
const mails = async () => (await (await fetch(BASE + '/boite-test')).text()).match(/\/boite-test\/sim_[0-9a-f]+/g) || [];

try {
  const b = await chromium.launch();
  for (const mode of ['iphone', 'ordinateur']) {
    const ctx = await b.newContext(mode === 'iphone' ? { ...devices['iPhone 13'] } : { viewport: { width: 1280, height: 900 } });
    const p = await ctx.newPage();
    const errs = []; p.on('pageerror', (e) => errs.push(e.message));
    const m = mode + ' · ';
    const before = (await mails()).length;
    await p.goto(BASE + '/');
    await p.waitForSelector('#logement .chip');
    check(m + 'bannière de test + nom depuis la config', await p.isVisible('#test-bar') && (await p.textContent('#brand-name')).includes('Installateur de démonstration'));

    // 1. validation
    await p.click('#submit');
    check(m + 'formulaire vide : erreurs, rien envoyé', await p.isVisible('#err-cp') && await p.isVisible('#err-email') && (await mails()).length === before);

    // 2. dans la zone, 3 photos + un 4e refusé
    await fill(p);
    await p.setInputFiles('#photo-input', [fx('piece.jpg'), fx('exterieur.jpg'), fx('facade.jpg')]);
    await p.waitForFunction(() => document.querySelectorAll('#photo-grid .ph').length === 3);
    check(m + '3 photos ajoutées, bouton d’ajout masqué', await p.isHidden('#photo-add-label'));
    check(m + 'pas de défilement horizontal', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await p.screenshot({ path: path.join(caps, `${mode}-1-formulaire.png`), fullPage: true });

    // 3. coupure réseau au premier envoi : saisies conservées, nouvel essai sans doublon
    let blocked = true;
    await p.route('**/api/demande', (r) => (blocked ? r.abort() : r.continue()));
    await p.click('#submit');
    await p.waitForSelector('#err-global:not([hidden])');
    check(m + 'coupure réseau : message clair, photos et saisies conservées', (await p.locator('#photo-grid .ph').count()) === 3 && (await p.inputValue('#nom')).startsWith('Camille'));
    blocked = false;
    await p.click('#submit');
    await p.waitForSelector('#view-done:not([hidden])');
    const done = await p.textContent('#view-done');
    check(m + 'confirmation « enregistrée » avec référence, sans promesse de livraison', done.includes('Demande enregistrée') && /[0-9A-F]{8}/.test(done) && !/livr|lu\b/i.test(done));
    await p.screenshot({ path: path.join(caps, `${mode}-2-confirmation.png`) });
    await sleep(900);
    const after = await mails();
    check(m + 'une seule demande reçue dans la boîte de test (pas de doublon)', after.length === before + 1, `${after.length - before}`);

    // 4. lecture de l'e-mail
    await p.goto(BASE + after[0]);
    const head = await p.textContent('.meta');
    check(m + 'objet avec statut de zone', head.includes('[Dans la zone]'));
    check(m + 'Répondre → adresse du formulaire', head.includes('camille.test@example.invalid'));
    check(m + '3 pièces jointes', (head.match(/photo-\d\.jpg/g) || []).length === 3);
    const frame = p.frameLocator('iframe');
    await frame.locator('img').first().waitFor();
    const okImgs = await frame.locator('img').evaluateAll((l) => l.filter((i) => i.naturalWidth > 0).length);
    check(m + '3 photos visibles dans l’e-mail', okImgs === 3, String(okImgs));
    check(m + 'e-mail : badge « Dans votre zone » et dossier complet', (await frame.locator('body').textContent()).includes('Dans votre zone') && (await frame.locator('body').textContent()).includes('Aucune information manquante'));
    const eml = await (await fetch(BASE + after[0] + '/eml')).text();
    check(m + 'en-tête Reply-To du .eml', /^Reply-To: camille\.test@example\.invalid/m.test(eml));
    await p.setViewportSize(mode === 'iphone' ? { width: 390, height: 844 } : { width: 1000, height: 900 });
    await p.screenshot({ path: path.join(caps, `${mode}-3-email.png`), fullPage: true });

    // 5. livraison confirmée par le simulateur
    await p.goto(BASE + '/boite-test/dossiers');
    check(m + 'suivi : état « livree » après confirmation du simulateur', (await p.textContent('table')).includes('livree'));

    // 6. hors zone, sans photo, surface inconnue
    await p.goto(BASE + '/');
    await p.waitForSelector('#logement .chip');
    await fill(p, { cp: '75011', logement: 'Maison', surface: null, nom: 'Test Hors Zone', email: 'hors.zone@example.invalid' });
    await p.click('#submit');
    await p.waitForSelector('#view-done:not([hidden])');
    await sleep(700);
    const all = await mails();
    check(m + 'hors zone sans photo : reçu', all.length === before + 2);
    await p.goto(BASE + all[0]);
    const h2 = await p.textContent('.meta');
    const f2 = await p.frameLocator('iframe').locator('body').textContent();
    check(m + 'hors zone : objet [Hors zone]', h2.includes('[Hors zone]'));
    check(m + 'hors zone : manques visibles (surface, photo)', f2.includes('Surface non renseignée') && f2.includes('Aucune photo fournie par le client'));
    await p.screenshot({ path: path.join(caps, `${mode}-4-email-hors-zone.png`), fullPage: true });

    // 7. fichier non image
    await p.goto(BASE + '/'); await p.waitForSelector('#logement .chip');
    await p.setInputFiles('#photo-input', [fx('not-an-image.txt')]);
    await p.waitForSelector('#err-photos:not([hidden])');
    check(m + 'fichier non image refusé avec un message', true);
    check(m + 'aucune erreur JavaScript', errs.length === 0, errs.join(';'));
    check(m + 'aucun stockage navigateur', await p.evaluate(() => localStorage.length === 0 && sessionStorage.length === 0 && document.cookie === ''));
    await ctx.close();
  }
  await b.close();
} catch (e) { results.push('ÉCHEC exception : ' + e.message); }
srv.kill();
console.log(results.join('\n'));
process.exit(results.some((r) => r.startsWith('ÉCHEC')) ? 1 : 0);
