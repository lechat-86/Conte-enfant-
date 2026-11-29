/* Génère docs/exemple-email.html et docs/exemple-email.txt à partir de données fictives (aucun envoi). */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderEmail } from '../src/email.js';
import { evaluate } from '../src/validate.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const cfg = JSON.parse(fs.readFileSync(path.join(root, 'pilote.config.json'), 'utf8'));
const data = { cp: '69003', logement: 'Appartement', pieces: '3', surface: 62, delai: 'Sous 1 mois', nom: 'Camille Martin (fictif)', email: 'camille.test@example.invalid' };
const files = ['piece.jpg', 'exterieur.jpg', 'facade.jpg'];
const ev = evaluate(data, files.length, cfg);
const req = { data, zone: ev.zone, complet: ev.complet, manquants: ev.manquants, createdAt: Date.parse('2026-12-01T09:42:00Z') };
const photos = files.map((f, i) => ({ cid: `photo${i + 1}@pilote`, filename: `photo-${i + 1}.jpg` }));
const mail = renderEmail({ id: '8482b1f1-0000-4000-8000-000000000001', req, cfg, photos });
let html = mail.html;
photos.forEach((p, i) => { html = html.split(`cid:${p.cid}`).join('data:image/jpeg;base64,' + fs.readFileSync(path.join(root, 'tests', 'fixtures', files[i])).toString('base64')); });
fs.mkdirSync(path.join(root, 'docs'), { recursive: true });
fs.writeFileSync(path.join(root, 'docs', 'exemple-email.html'), html);
fs.writeFileSync(path.join(root, 'docs', 'exemple-email.txt'), `Objet : ${mail.subject}\nDe : ${cfg.expediteur}\nÀ : ${cfg.destinataires.join(', ')}\nRépondre à : ${data.email}\nPièces jointes : photo-1.jpg, photo-2.jpg, photo-3.jpg\n\n${mail.text}\n`);
console.log('docs/exemple-email.html et .txt générés');
