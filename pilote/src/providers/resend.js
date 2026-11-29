/* Adaptateur Resend. Conforme à la documentation officielle lue le 2026-11-29 (resend.com/docs) :
   POST /emails (from, to, reply_to, attachments[{filename, content base64, content_id}], tags, en-tête Idempotency-Key),
   GET /emails/{id} (last_event). Testé contre un FAUX serveur local, pas encore contre le vrai service. */
import { ProviderError } from '../errors.js';
import { toBase64 } from '../util.js';

export function resendProvider({ apiKey, fetchImpl = fetch, timeoutMs = 8000, baseUrl = 'https://api.resend.com' }) {
  return {
    async send(msg) {
      const body = {
        from: msg.from,
        to: msg.to,
        reply_to: msg.replyTo,
        subject: msg.subject,
        html: msg.html,
        text: msg.text,
        tags: Object.entries(msg.tags || {}).map(([name, value]) => ({ name, value })),
        attachments: (msg.attachments || []).map((a) => ({
          filename: a.filename,
          content: toBase64(a.content),
          ...(a.contentId ? { content_id: a.contentId } : {})
        }))
      };
      const ctl = new AbortController();
      const timer = setTimeout(() => ctl.abort(), timeoutMs);
      let res;
      try {
        res = await fetchImpl(`${baseUrl}/emails`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json', 'Idempotency-Key': msg.idempotencyKey },
          body: JSON.stringify(body),
          signal: ctl.signal
        });
      } catch (e) {
        throw new ProviderError(e.name === 'AbortError' ? 'expiration' : 'réseau', { kind: e.name === 'AbortError' ? 'timeout' : 'network', retryable: true });
      } finally { clearTimeout(timer); }
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        const name = typeof err.name === 'string' ? err.name.replace(/[^a-z0-9_]/gi, '').slice(0, 60) : '';
        // 409 « requête identique en cours » : on réessaiera ; 409 « même clé, contenu différent » : définitif.
        const retryable = res.status === 429 || res.status >= 500 || (res.status === 409 && name !== 'invalid_idempotent_request');
        throw new ProviderError(`HTTP ${res.status}${name ? ' ' + name : ''}`, { kind: 'http', status: res.status, retryable });
      }
      const j = await res.json().catch(() => ({}));
      if (!j.id) throw new ProviderError('réponse sans identifiant', { kind: 'http', status: res.status, retryable: true });
      return { id: j.id };
    },

    /** Dernier événement connu d'un e-mail (delivered, bounced, …). Sert au suivi local, sans adresse publique pour les notifications. */
    async retrieve(id) {
      const res = await fetchImpl(`${baseUrl}/emails/${encodeURIComponent(id)}`, { headers: { Authorization: `Bearer ${apiKey}` } });
      if (!res.ok) throw new ProviderError(`HTTP ${res.status}`, { kind: 'http', status: res.status, retryable: true });
      const j = await res.json();
      return { lastEvent: j.last_event || null };
    }
  };
}

const TYPES = {
  'email.sent': 'sent', 'email.delivered': 'delivered', 'email.delivery_delayed': 'delayed',
  'email.bounced': 'bounced', 'email.complained': 'complained', 'email.failed': 'failed'
};

/** Normalise une notification Resend (ou du simulateur, qui utilise le même format). */
export function parseResendEvent(payload, eventId) {
  const type = TYPES[payload?.type];
  if (!type) return null;
  const d = payload.data || {};
  let tags = d.tags || {};
  if (Array.isArray(tags)) tags = Object.fromEntries(tags.map((t) => [t.name, t.value]));
  return { eventId, type, emailId: d.email_id || null, dossierId: tags.dossier || null, at: Date.parse(payload.created_at) || null };
}
