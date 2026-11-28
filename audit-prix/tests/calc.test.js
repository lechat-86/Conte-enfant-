const test = require('node:test');
const assert = require('node:assert/strict');
const { compare, parseNumber, fmt, toCsv } = require('../calc.js');

const L = (o) => Object.assign({ etab: 'S', date: '2026-11-12', facture: 'F1', produit: 'P1',
  prix: '10', nb: '1', contenu: '1', unite: 'kg', volume: '' }, o);
const near = (x, y) => assert.ok(Math.abs(x - y) < 1e-9, x + ' != ' + y);

test('parseNumber : virgule, point, vide, invalide', () => {
  assert.equal(parseNumber('5,20'), 5.2);
  assert.equal(parseNumber('5.20'), 5.2);
  assert.equal(parseNumber(' 1 234,5 '), 1234.5);
  assert.equal(parseNumber(''), null);
  assert.ok(Number.isNaN(parseNumber('abc')));
  assert.ok(Number.isNaN(parseNumber('1,2,3')));
});

test('CAS DE RÉFÉRENCE : mozzarella 5,20 vs 5,90 €/kg, 200 kg/mois => +140 €', () => {
  const r = compare(L({ produit: 'MOZ', prix: '52', nb: '1', contenu: '10' }),
                    L({ produit: 'MOZ', prix: '59', nb: '1', contenu: '10', volume: '200' }));
  assert.equal(r.status, 'ok');
  near(r.unitA, 5.2); near(r.unitB, 5.9); near(r.gap, 0.7);
  near(r.pct, 13.4615384615);
  assert.equal(r.impact, 140);
  assert.equal(fmt.eurSig(r.impact), '+140,00 €');
  assert.equal(fmt.pct(r.pct), '+13,46 %');
});

test('conditionnements différents, même prix au kg', () => {
  // 4 × 2,5 kg à 52 € = 5,20 €/kg ; 2 × 5 kg à 52 € = 5,20 €/kg ; 1 × 10 kg à 52 €
  const a = L({ prix: '52', nb: '4', contenu: '2,5' });
  const b = L({ prix: '52', nb: '2', contenu: '5' });
  const r = compare(a, b);
  near(r.unitA, 5.2); near(r.unitB, 5.2);
  assert.equal(r.direction, 'same'); assert.equal(r.gap, 0); assert.equal(r.flagged, false);
});

test('conditionnements différents, prix différents', () => {
  const r = compare(L({ prix: '52', nb: '4', contenu: '2,5' }),
                    L({ prix: '59', nb: '2', contenu: '5', volume: '200' }));
  near(r.gap, 0.7); assert.equal(r.impact, 140);
});

test('sac de 25 kg', () => {
  const r = compare(L({ prix: '21,50', nb: '1', contenu: '25' }), L({ prix: '22,75', nb: '1', contenu: '25', volume: '400' }));
  near(r.unitA, 0.86); near(r.unitB, 0.91); near(r.gap, 0.05); assert.equal(r.impact, 20);
});

test('litres : 4 × 5 L à 98 € vs 2 × 5 L à 52 €', () => {
  const r = compare(L({ unite: 'L', prix: '98', nb: '4', contenu: '5' }),
                    L({ unite: 'L', prix: '52', nb: '2', contenu: '5', volume: '60' }));
  near(r.unitA, 4.9); near(r.unitB, 5.2); assert.equal(r.impact, 18);
});

test('pièces, écart négatif => impact négatif', () => {
  const r = compare(L({ unite: 'piece', prix: '64', nb: '40', contenu: '1' }),
                    L({ unite: 'piece', prix: '62', nb: '40', contenu: '1', volume: '1200' }));
  near(r.unitA, 1.6); near(r.unitB, 1.55); assert.equal(r.direction, 'lower'); assert.equal(r.impact, -60);
});

test('pas de volume => pas d’impact, calcul des écarts maintenu', () => {
  const r = compare(L({ prix: '14,40', nb: '48' }), L({ prix: '15', nb: '48' }));
  assert.equal(r.status, 'ok'); assert.equal(r.impact, null); assert.ok(r.gap > 0);
});

test('prix unitaire non exact (14,99 € pour 3 kg)', () => {
  const r = compare(L({ prix: '14,99', contenu: '3' }), L({ prix: '15,50', contenu: '3', volume: '30' }));
  near(r.unitA, 14.99 / 3); near(r.gap, 0.17); assert.equal(r.impact, 5.1);
  assert.equal(fmt.unitPrice(r.unitA, 'kg'), '4,9967 €/kg');
});

test('unités différentes => À vérifier, calcul bloqué', () => {
  const r = compare(L({ unite: 'kg' }), L({ unite: 'L' }));
  assert.equal(r.status, 'verify'); assert.equal(r.gap, null); assert.equal(r.pct, null);
  assert.equal(r.impact, null); assert.equal(r.unitA, null);
  assert.match(r.reasons.join(' '), /Unités différentes/);
});

test('références différentes => À vérifier ; casse et espaces ignorés', () => {
  assert.equal(compare(L({ produit: 'MOZ-1' }), L({ produit: 'MOZ-2' })).status, 'verify');
  assert.equal(compare(L({ produit: ' moz-1 ' }), L({ produit: 'MOZ-1' })).status, 'ok');
  assert.equal(compare(L({ produit: '' }), L({ produit: '' })).status, 'verify');
});

test('saisies invalides => À vérifier', () => {
  for (const bad of [{ prix: '' }, { prix: '0' }, { prix: '-3' }, { prix: 'abc' },
                     { nb: '0' }, { nb: '1,5' }, { contenu: '0' }, { unite: '' }]) {
    const r = compare(L({}), L(bad));
    assert.equal(r.status, 'verify', JSON.stringify(bad));
    assert.equal(r.gap, null);
  }
});

test('volume invalide ignoré avec note, volume 0 accepté', () => {
  let r = compare(L({}), L({ prix: '11', volume: 'xx' }));
  assert.equal(r.status, 'ok'); assert.equal(r.impact, null); assert.ok(r.notes.length);
  r = compare(L({}), L({ prix: '11', volume: '0' })); assert.equal(r.impact, 0);
});

test('seuil de signalement', () => {
  assert.equal(compare(L({ prix: '100' }), L({ prix: '104' }), { threshold: 5 }).flagged, false);
  assert.equal(compare(L({ prix: '100' }), L({ prix: '105' }), { threshold: 5 }).flagged, true);
});

test('export CSV : en-tête, mozzarella, bloqué, injection de formule', () => {
  const items = [
    { a: L({ produit: 'MOZ', prix: '52', nb: '4', contenu: '2,5' }), b: L({ produit: 'MOZ', prix: '59', nb: '2', contenu: '5', volume: '200', etab: '=cmd|x' }) },
    { a: L({ unite: 'kg' }), b: L({ unite: 'L' }) }
  ];
  const csv = toCsv(items, 'Fourn "X"', { threshold: 5 });
  assert.ok(csv.startsWith('﻿"N°";'));
  const lines = csv.trim().split('\r\n');
  assert.equal(lines.length, 3);
  assert.ok(lines[1].includes(';5,2;') && lines[1].includes(';5,9;'));
  assert.ok(lines[1].includes(';0,7;13,4615;200;140;"oui";"Comparable";'));
  assert.ok(lines[1].includes('"\'=cmd|x"'));
  assert.ok(lines[1].includes('"Fourn ""X"""'));
  assert.ok(lines[2].includes('"À vérifier"') && lines[2].includes('Unités différentes'));
  assert.equal(lines[1].split(';').length, lines[0].split(';').length);
});
