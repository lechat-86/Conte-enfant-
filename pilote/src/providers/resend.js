/* Adaptateur Resend. NON TESTÉ contre le vrai service dans ce dépôt :
   à vérifier dans la documentation de Resend avant usage (Idempotency-Key, content_id, tags, événements). */
import { ProviderError } from '../errors.js';
import { toBase64 } from '../util.js';

export function resendProvider({ apiKey, fetchImpl = fetch, timeoutMs = 8000 }) {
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
        res = await fetchImpl('https://api.resend.com/emails', {
          method: 'POST',
          headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json', 'Idempotency-Key': msg.idempotencyKey },
          body: JSON.stringify(body),
          signal: ctl.signal
        });
      } catch (e) {
        throw new ProviderError(e.name === 'AbortError' ? 'expiration' : 'réseau', { kind: e.name === 'AbortError' ? 'timeout' : 'network', retryable: true });
      } finally { clearTimeout(timer); }
      if (!res.ok) {
        const retryable = res.status === 429 || res.status >= 500 || res.status === 409;
        throw new ProviderError(`HTTP ${res.status}`, { kind: 'http', status: res.status, retryable });
      }
      const j = await res.json().catch(() => ({}));
      if (!j.id) throw new ProviderError('réponse sans identifiant', { kind: 'http', status: res.status, retryable: true });
      return { id: j.id };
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
