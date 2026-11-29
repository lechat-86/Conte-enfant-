import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { memoryStorage } from '../../src/storage/memory.js';
import { fsStorage } from '../../src/storage/fs.js';

const impls = {
  memoire: () => memoryStorage(),
  fichiers: () => fsStorage(fs.mkdtempSync(path.join(os.tmpdir(), 'pilote-st-')))
};
for (const [name, make] of Object.entries(impls)) {
  test(`stockage ${name} : put, get, ifAbsent, ifMatch, list, deletePrefix`, async () => {
    const s = make();
    assert.equal(await s.get('a/x'), null);
    const w = await s.put('a/x', 'un'); assert.ok(w.ok);
    assert.equal((await s.put('a/x', 'deux', { ifAbsent: true })).ok, false);
    assert.equal((await s.put('a/x', 'trois', { ifMatch: 'mauvais' })).ok, false);
    const g = await s.get('a/x'); assert.equal(new TextDecoder().decode(g.data), 'un');
    assert.ok((await s.put('a/x', 'quatre', { ifMatch: g.etag })).ok);
    await s.put('a/y', 'y'); await s.put('b/z', 'z');
    assert.deepEqual((await s.list('a/')).map((o) => o.key).sort(), ['a/x', 'a/y']);
    await s.deletePrefix('a/');
    assert.deepEqual((await s.list('')).map((o) => o.key), ['b/z']);
  });
  test(`stockage ${name} : 10 écritures simultanées « si absent » → une seule réussit`, async () => {
    const s = make();
    const r = await Promise.all(Array.from({ length: 10 }, (_, i) => s.put('k', String(i), { ifAbsent: true })));
    assert.equal(r.filter((x) => x.ok).length, 1);
  });
}
test('stockage fichiers : une clé qui sort du dossier est refusée', async () => {
  const s = impls.fichiers();
  await assert.rejects(() => s.put('../evil', 'x'));
});
