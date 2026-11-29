/* Stockage sur disque (simulation locale uniquement, Node). */
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { toBytes } from '../util.js';

export function fsStorage(root) {
  const locks = new Map();
  const abs = (key) => {
    const p = path.resolve(root, ...key.split('/'));
    if (!p.startsWith(path.resolve(root) + path.sep)) throw new Error('clé invalide');
    return p;
  };
  async function exclusive(key, fn) {
    const prev = locks.get(key) || Promise.resolve();
    let release;
    const next = new Promise((r) => (release = r));
    locks.set(key, prev.then(() => next));
    await prev;
    try { return await fn(); } finally { release(); if (locks.get(key) === next) locks.delete(key); }
  }
  const etagOf = (buf) => crypto.createHash('sha1').update(buf).digest('hex');
  async function read(key) {
    try {
      const p = abs(key);
      const [data, st] = await Promise.all([fs.readFile(p), fs.stat(p)]);
      return { data: new Uint8Array(data), etag: etagOf(data), uploaded: st.mtimeMs };
    } catch (e) { if (e.code === 'ENOENT') return null; throw e; }
  }
  return {
    async put(key, data, { ifAbsent = false, ifMatch = null } = {}) {
      return exclusive(key, async () => {
        const cur = await read(key);
        if (ifAbsent && cur) return { ok: false };
        if (ifMatch && (!cur || cur.etag !== ifMatch)) return { ok: false };
        const buf = Buffer.from(toBytes(data));
        const p = abs(key);
        await fs.mkdir(path.dirname(p), { recursive: true });
        await fs.writeFile(p, buf);
        return { ok: true, etag: etagOf(buf) };
      });
    },
    get: read,
    async list(prefix) {
      const out = [];
      async function walk(dir, rel) {
        let ents;
        try { ents = await fs.readdir(dir, { withFileTypes: true }); } catch { return; }
        for (const e of ents) {
          const r = rel ? `${rel}/${e.name}` : e.name;
          if (e.isDirectory()) await walk(path.join(dir, e.name), r);
          else if (r.startsWith(prefix)) out.push({ key: r, uploaded: (await fs.stat(path.join(dir, e.name))).mtimeMs });
        }
      }
      await walk(path.resolve(root), '');
      return out;
    },
    async delete(key) { await fs.rm(abs(key), { force: true }); },
    async deletePrefix(prefix) { for (const { key } of await this.list(prefix)) await fs.rm(abs(key), { force: true }); }
  };
}
