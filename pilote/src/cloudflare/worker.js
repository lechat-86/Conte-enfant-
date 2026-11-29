/* Adaptateur Cloudflare Workers : formulaire statique + API + cron.
   NON DÉPLOYÉ, NON TESTÉ contre Cloudflare : voir README (section « Branchement »). */
import config from '../../pilote.config.json';
import { createApp } from '../core.js';
import { r2Storage } from './r2.js';
import { resendProvider } from '../providers/resend.js';

function build(env) {
  const cfg = structuredClone(config);
  // Les valeurs sensibles ou propres à l'installateur peuvent être posées en variables, hors du dépôt.
  if (env.DESTINATAIRES) cfg.destinataires = env.DESTINATAIRES.split(',').map((s) => s.trim()).filter(Boolean);
  if (env.ZONE_CODES) cfg.zone.codes = env.ZONE_CODES.split(/[\s,;]+/).filter(Boolean);
  if (env.EXPEDITEUR) cfg.expediteur = env.EXPEDITEUR;
  return createApp({
    config: cfg,
    storage: r2Storage(env.DOSSIERS),
    provider: resendProvider({ apiKey: env.RESEND_API_KEY, timeoutMs: cfg.envoi.delaiExpirationAppelSec * 1000 }),
    secrets: { webhook: env.WEBHOOK_SECRET, admin: env.ADMIN_TOKEN, turnstile: env.TURNSTILE_SECRET, turnstileSiteKey: env.TURNSTILE_SITE_KEY },
    // Canal d'alerte DISTINCT du prestataire d'e-mail (ex. ntfy, Slack, autre service) : simple POST JSON, sans donnée personnelle.
    alert: async (a) => {
      if (!env.ALERT_WEBHOOK_URL) return;
      await fetch(env.ALERT_WEBHOOK_URL, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text: `[pilote] ${a.kind} réf.${a.ref} — ${a.message}` }) }).catch(() => {});
    },
    log: (...a) => console.log(...a)   // aucune donnée personnelle ne doit être journalisée
  });
}

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (pathname.startsWith('/api/')) return build(env).handle(request);
    return env.ASSETS.fetch(request);
  },
  async scheduled(_event, env, ctx) {
    ctx.waitUntil(build(env).maintenance());
  }
};
