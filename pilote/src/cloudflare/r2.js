/* Stockage R2 (bucket PRIVÉ, aucune URL publique). NON TESTÉ contre Cloudflare dans ce dépôt. */
import { toBytes } from '../util.js';

export function r2Storage(bucket) {
  return {
    async put(key, data, { ifAbsent = false, ifMatch = null } = {}) {
      const opts = {};
      if (ifAbsent) opts.onlyIf = { etagDoesNotMatch: '*' };
      if (ifMatch) opts.onlyIf = { etagMatches: ifMatch };
      const r = await bucket.put(key, toBytes(data), opts);
      return r ? { ok: true, etag: r.etag } : { ok: false };
    },
    async get(key) {
      const o = await bucket.get(key);
      if (!o) return null;
      return { data: new Uint8Array(await o.arrayBuffer()), etag: o.etag, uploaded: o.uploaded.getTime() };
    },
    async list(prefix) {
      const out = []; let cursor;
      do {
        const r = await bucket.list({ prefix, cursor });
        for (const o of r.objects) out.push({ key: o.key, uploaded: o.uploaded.getTime() });
        cursor = r.truncated ? r.cursor : undefined;
      } while (cursor);
      return out;
    },
    async delete(key) { await bucket.delete(key); },
    async deletePrefix(prefix) {
      const items = await this.list(prefix);
      for (let i = 0; i < items.length; i += 100) await bucket.delete(items.slice(i, i + 100).map((o) => o.key));
    }
  };
}
