import { toBytes } from '../util.js';

/** Stockage en mémoire (tests). Même interface que le système de fichiers local et R2. */
export function memoryStorage(now = () => Date.now()) {
  const m = new Map();
  let n = 0;
  return {
    async put(key, data, { ifAbsent = false, ifMatch = null } = {}) {
      const cur = m.get(key);
      if (ifAbsent && cur) return { ok: false };
      if (ifMatch && (!cur || cur.etag !== ifMatch)) return { ok: false };
      const etag = String(++n);
      m.set(key, { data: toBytes(data), etag, uploaded: now() });
      return { ok: true, etag };
    },
    async get(key) {
      const v = m.get(key);
      return v ? { data: v.data, etag: v.etag, uploaded: v.uploaded } : null;
    },
    async list(prefix) {
      return [...m.entries()].filter(([k]) => k.startsWith(prefix)).map(([key, v]) => ({ key, uploaded: v.uploaded }));
    },
    async delete(key) { m.delete(key); },
    async deletePrefix(prefix) { for (const k of [...m.keys()]) if (k.startsWith(prefix)) m.delete(k); },
    _keys: () => [...m.keys()]
  };
}
