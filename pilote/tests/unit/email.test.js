import test from 'node:test';
import assert from 'node:assert/strict';
import { renderEmail, subjectOf } from '../../src/email.js';
import { baseConfig } from './helpers.js';

const req = (o = {}) => ({ data: { cp: '69003', logement: 'Maison', pieces: '4', surface: 80, delai: 'Dès que possible', nom: 'Test Fictif', email: 'test@example.invalid' }, zone: 'dans', complet: true, manquants: [], createdAt: Date.parse('2026-12-01T09:00:00Z'), ...o });
const id = '12345678-aaaa-4bbb-8ccc-123456789012';

test('e-mail : photos incrustées + liste de pièces jointes, bouton Répondre, bannière de test', () => {
  const cfg = baseConfig();
  const m = renderEmail({ id, req: req(), cfg, photos: [{ cid: 'photo1@pilote', filename: 'photo-1.jpg' }] });
  assert.ok(m.html.includes('cid:photo1@pilote'));
  assert.ok(m.html.includes('mailto:test@example.invalid'));
  assert.ok(m.html.includes('Pilote de test — données fictives'));
  assert.ok(m.html.includes('Réf. 12345678'));
  assert.ok(m.text.includes('photo-1.jpg (jointe)'));
});

test('e-mail : option « photos incrustées » désactivée → pas de cid', () => {
  const cfg = baseConfig(); cfg.emailPhotosIncrustees = false; cfg.modeTest = false;
  const m = renderEmail({ id, req: req(), cfg, photos: [{ cid: undefined, filename: 'photo-1.jpg' }] });
  assert.ok(!m.html.includes('cid:') && !m.html.includes('Pilote de test'));
  assert.ok(m.html.includes('photo-1.jpg'));
});

test('objet : sans saut de ligne, statut de zone en tête', () => {
  assert.equal(subjectOf(req({ zone: 'hors' })).startsWith('[Hors zone]'), true);
  assert.ok(!/[\r\n]/.test(subjectOf(req({ data: { ...req().data, logement: 'a\r\nBcc: x' } }))));
});

test('e-mail : le nom de l’entreprise et la couleur viennent de la configuration', () => {
  const cfg = baseConfig(); cfg.entreprise.nom = 'Climat Contrôle (essai)'; cfg.entreprise.couleur = '#aa3300';
  const m = renderEmail({ id, req: req(), cfg, photos: [] });
  assert.ok(m.html.includes('Climat Contrôle (essai)') && m.html.includes('#aa3300'));
});
