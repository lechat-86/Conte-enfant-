/* Envoie UN e-mail de vérification (sans photo, données fictives) au seul destinataire configuré, pour valider la clé et l'adresse. */
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadEnvFile } from './env.js';
import { resendProvider } from '../src/providers/resend.js';
import { guardedProvider } from '../src/providers/garde.js';

loadEnvFile(process.env.ENV_FILE || path.join(path.dirname(fileURLToPath(import.meta.url)), '.env.local'));
const key = process.env.RESEND_API_KEY || '', to = process.env.DESTINATAIRE_TEST || '';
if (!key || !to) { console.error('Configuration absente : lancez d’abord  npm run config-test'); process.exit(1); }
const p = guardedProvider(resendProvider({ apiKey: key, baseUrl: process.env.RESEND_API_URL || 'https://api.resend.com', timeoutMs: 15000 }), { allowedTo: to, allowedFromContains: 'onboarding@resend.dev' });
try {
  const r = await p.send({
    idempotencyKey: `pilote-verif-${Date.now()}`, from: 'Pilote test <onboarding@resend.dev>', to: [to], replyTo: to,
    subject: 'Pilote — test de configuration (données fictives)', text: 'Si vous lisez ceci, la clé et l’adresse sont correctes. Aucune donnée réelle.', html: '<p>Si vous lisez ceci, la clé et l’adresse sont correctes. Aucune donnée réelle.</p>',
    attachments: [], tags: { dossier: 'verification' }
  });
  console.log(`E-mail de vérification accepté par Resend (id ${r.id}). Regardez votre boîte Gmail (et le dossier Spam).`);
} catch (e) {
  console.error(`Échec : ${e.message}`);
  if (/403/.test(e.message)) console.error('→ Le destinataire doit être exactement l’adresse e-mail de votre compte Resend.');
  if (/401/.test(e.message)) console.error('→ Clé API refusée : recréez-en une (permission « Sending access ») et relancez  npm run config-test.');
  process.exit(1);
}
