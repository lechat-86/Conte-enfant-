/* Cœur du pilote : réception d'une demande, envoi, suivi des états, notifications, nettoyage.
   Aucune dépendance Node : fonctionne tel quel dans un Worker Cloudflare. */
import { ProviderError } from './errors.js';
import { json, hours, minutes } from './util.js';
import { publicConfig, validateFields, evaluate, isJpeg, isUuid } from './validate.js';
import { renderEmail, refOf } from './email.js';
import { verify } from './svix.js';
import { parseResendEvent } from './providers/resend.js';

/*
 États d'un dossier (state.json) :
   enregistree     dossier écrit, e-mail pas encore accepté par le prestataire
   incertain       un envoi a expiré/échoué : on ignore si le prestataire l'a accepté (rejeu avec la même clé)
   decision_humaine incertain au-delà de la fenêtre d'idempotence : plus aucun rejeu automatique
   acceptee        e-mail accepté par le prestataire (identifiant reçu ou événement « sent »)
   sans_nouvelles  accepté mais aucune livraison/rejet confirmé après 48 h
   livree          livraison confirmée par le prestataire
   rejetee         rebond, plainte ou refus définitif
*/
const PRE_ACCEPT = ['enregistree', 'incertain'];
const PRE_FINAL = ['enregistree', 'incertain', 'decision_humaine', 'acceptee', 'sans_nouvelles'];
const REJECTS = ['bounced', 'complained', 'failed'];

const ALERT_TEXT = {
  rejet: 'E-mail rejeté (rebond, plainte ou échec). Dossier conservé : décision humaine requise.',
  refus_envoi: 'Le prestataire a refusé l’envoi (erreur définitive). Dossier conservé.',
  envoi_incertain_hors_fenetre: 'Envoi incertain au-delà de la fenêtre d’idempotence : aucun rejeu automatique. Vérifier chez le prestataire puis décider (renvoi ou marquage accepté).',
  sans_confirmation_24h: 'Accepté depuis 24 h sans confirmation de livraison.',
  sans_confirmation_48h: 'Accepté depuis 48 h sans confirmation de livraison (état « sans nouvelles »).',
  purge_plafond: 'Plafond de conservation atteint : dossier supprimé alors qu’il n’était pas livré.',
  rejet_apres_suppression: 'Rejet reçu après la suppression du dossier : la demande ne peut plus être régénérée.'
};

const keys = (id) => ({
  state: `d/${id}/state.json`, request: `d/${id}/request.json`, prefix: `d/${id}/`,
  photo: (i) => `d/${id}/p${i}.jpg`, journal: `j/${id}.json`
});

function withTimeout(promise, ms) {
  let t;
  const timeout = new Promise((_, rej) => { t = setTimeout(() => rej(new ProviderError('expiration', { kind: 'timeout', retryable: true })), ms); });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(t));
}

export function createApp({ config: cfg, storage, provider, secrets = {}, now = () => Date.now(), alert = async () => {}, fetchImpl = fetch, log = () => {} }) {
  const jsonGet = async (key) => {
    const o = await storage.get(key);
    return o ? { value: JSON.parse(new TextDecoder().decode(o.data)), etag: o.etag, uploaded: o.uploaded } : null;
  };

  /* ---------- État : lecture-modification-écriture avec verrou optimiste ---------- */
  async function journal(s) {
    try {
      const prev = await jsonGet(keys(s.id).journal);
      const j = {
        ...(prev?.value || {}), id: s.id, creeAt: s.creeAt, zone: s.zone, complet: s.complet, nbManquants: s.nbManquants,
        nbPhotos: s.nbPhotos, generation: s.generation, tentatives: s.tentatives, statut: s.statut,
        accepteeAt: s.accepteeAt || null, livreeAt: s.livreeAt || null, rejetAt: s.rejetAt || null
      };
      await storage.put(keys(s.id).journal, JSON.stringify(j));
    } catch (e) { log('journal', e.message); }
  }

  /** fn reçoit une copie fraîche de l'état et renvoie true pour l'écrire. */
  async function updateState(id, fn) {
    for (let i = 0; i < 8; i++) {
      const cur = await jsonGet(keys(id).state);
      if (!cur) return { state: null, changed: false };
      const draft = structuredClone(cur.value);
      if (!fn(draft)) return { state: cur.value, changed: false };
      const w = await storage.put(keys(id).state, JSON.stringify(draft), { ifMatch: cur.etag });
      if (w.ok) { await journal(draft); return { state: draft, changed: true }; }
    }
    throw new Error('conflit d’écriture persistant');
  }

  /** Alerte unique par dossier et par type. Ne contient aucune donnée personnelle. */
  async function raise(id, kind) {
    const { state, changed } = await updateState(id, (s) => {
      s.alerts ||= {};
      if (s.alerts[kind]) return false;
      s.alerts[kind] = now();
      return true;
    });
    if (changed) await alert({ kind, id, ref: refOf(id), statut: state.statut, message: ALERT_TEXT[kind] });
  }

  async function deleteDossier(id, motif) {
    const cur = await jsonGet(keys(id).state);
    if (cur) {
      const s = cur.value;
      const prev = await jsonGet(keys(id).journal);
      await storage.put(keys(id).journal, JSON.stringify({ ...(prev?.value || {}), id, statut: s.statut, supprimeAt: now(), motif }));
      if (s.emailId) await storage.delete(`m/${s.emailId}`);
    }
    await storage.deletePrefix(keys(id).prefix);
  }

  /* ---------- Réception d'une demande ---------- */
  async function submit(req) {
    const len = Number(req.headers.get('content-length') || 0);
    if (len > cfg.limites.requeteMaxOctets) return json({ error: 'trop_volumineux', message: 'Les photos sont trop volumineuses.' }, 413);
    let form;
    try { form = await req.formData(); } catch { return json({ error: 'requete_invalide' }, 400); }

    if (String(form.get('site_web') || '').trim()) return json({ ok: true, ref: 'XXXXXXXX' }, 201); // piège à robots

    if (secrets.turnstile) {
      const body = new URLSearchParams({ secret: secrets.turnstile, response: String(form.get('cf-turnstile-response') || '') });
      let ok = false;
      try { ok = (await (await fetchImpl('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body })).json()).success === true; } catch { ok = false; }
      if (!ok) return json({ error: 'verification_echouee', message: 'Vérification anti-robot échouée. Réessayez.' }, 403);
    }

    const id = String(form.get('soumission') || '');
    if (!isUuid(id)) return json({ error: 'requete_invalide', message: 'Identifiant de soumission manquant.' }, 400);

    const { errors, data } = validateFields(form, cfg);
    const files = form.getAll('photos').filter((f) => f && typeof f === 'object' && typeof f.arrayBuffer === 'function' && f.size > 0);
    if (files.length > cfg.photos.max) errors.photos = `Maximum ${cfg.photos.max} photos.`;
    const photos = [];
    if (!errors.photos) {
      for (const f of files) {
        if (f.size > cfg.photos.maxOctets) { errors.photos = 'Une photo est trop volumineuse.'; break; }
        const bytes = new Uint8Array(await f.arrayBuffer());
        if (!isJpeg(bytes)) { errors.photos = 'Les photos doivent être des images JPEG.'; break; }
        photos.push(bytes);
      }
    }
    if (Object.keys(errors).length) return json({ error: 'validation', errors }, 400);

    const k = keys(id);
    const ev = evaluate(data, photos.length, cfg);
    const t = now();
    try {
      if (await storage.get(k.state)) return json({ ok: true, ref: refOf(id), doublon: true }, 200);
      for (let i = 0; i < photos.length; i++) await storage.put(k.photo(i + 1), photos[i]);
      await storage.put(k.request, JSON.stringify({ data, zone: ev.zone, complet: ev.complet, manquants: ev.manquants, nbPhotos: photos.length, createdAt: t }));
      const state = {
        id, statut: 'enregistree', creeAt: t, zone: ev.zone, complet: ev.complet, nbManquants: ev.manquants.length, nbPhotos: photos.length,
        generation: 1, tentatives: 0, nextAttempt: null, lease: null, premiereTentative: null, fenetreFin: null, emailId: null, events: [], alerts: {}
      };
      const claim = await storage.put(k.state, JSON.stringify(state), { ifAbsent: true });
      if (!claim.ok) return json({ ok: true, ref: refOf(id), doublon: true }, 200);
      await journal(state);
    } catch (e) {
      log('stockage', e.message);
      return json({ error: 'stockage', message: 'Votre demande n’a pas pu être enregistrée. Réessayez dans un instant.' }, 503);
    }
    await trySend(id).catch((e) => log('envoi', e.message));
    return json({ ok: true, ref: refOf(id) }, 201);
  }

  /* ---------- Envoi (idempotent, avec bail) ---------- */
  async function trySend(id) {
    const t0 = now();
    let go = false;
    await updateState(id, (s) => {
      go = false;                       // fn peut être rejouée après un conflit d'écriture : repartir de zéro
      if (!PRE_ACCEPT.includes(s.statut)) return false;
      if (s.lease && s.lease > t0) return false;
      if (s.statut === 'incertain' && s.fenetreFin && t0 > s.fenetreFin) {
        s.statut = 'decision_humaine'; s.nextAttempt = null; s.lease = null; return true;
      }
      if (s.nextAttempt && s.nextAttempt > t0) return false;
      s.lease = t0 + cfg.envoi.bailSecondes * 1000;
      s.tentatives += 1;
      s.premiereTentative ??= t0;
      s.fenetreFin ??= t0 + hours(cfg.envoi.fenetreIdempotenceHeures);
      go = true;
      return true;
    });
    const st = (await jsonGet(keys(id).state))?.value;
    if (st && st.statut === 'decision_humaine') await raise(id, 'envoi_incertain_hors_fenetre');
    if (!go || !st) return;

    const k = keys(id);
    const req = (await jsonGet(k.request)).value;
    const attachments = [];
    for (let i = 1; i <= req.nbPhotos; i++) {
      const o = await storage.get(k.photo(i));
      if (o) attachments.push({ filename: `photo-${i}.jpg`, content: o.data, contentId: cfg.emailPhotosIncrustees ? `photo${i}@pilote` : undefined });
    }
    const mail = renderEmail({ id, req, cfg, photos: attachments.map((a) => ({ cid: a.contentId, filename: a.filename })) });
    const message = {
      idempotencyKey: `pilote-${id}-g${st.generation}`,
      from: cfg.expediteur, to: cfg.destinataires, replyTo: req.data.email,
      subject: mail.subject, html: mail.html, text: mail.text, attachments, tags: { dossier: id }
    };

    try {
      const res = await withTimeout(provider.send(message), cfg.envoi.delaiExpirationAppelSec * 1000);
      const t = now();
      await updateState(id, (s) => {
        s.emailId = res.id; s.lease = null; s.nextAttempt = null; s.derniereErreur = null;
        if (PRE_ACCEPT.includes(s.statut)) { s.statut = 'acceptee'; s.accepteeAt = t; }
        return true;
      });
      await storage.put(`m/${res.id}`, JSON.stringify({ id }));
    } catch (e) {
      const err = e instanceof ProviderError ? e : new ProviderError(String(e.message || e), { kind: 'network', retryable: true });
      const t = now();
      const definitive = !err.retryable;
      await updateState(id, (s) => {
        s.lease = null;
        s.derniereErreur = { kind: err.kind, status: err.status, at: t };
        if (PRE_ACCEPT.includes(s.statut)) {
          if (definitive) { s.statut = 'rejetee'; s.rejetAt = t; s.rejetType = 'refus_prestataire'; s.nextAttempt = null; }
          else {
            const d = cfg.envoi.reprisesMinutes;
            s.statut = 'incertain';
            s.nextAttempt = t + minutes(d[Math.min(s.tentatives - 1, d.length - 1)]);
          }
        }
        return true;
      });
      if (definitive) await raise(id, 'refus_envoi');
    }
  }

  /* ---------- Notifications du prestataire ---------- */
  function applyEvent(s, evt, t) {
    if ((s.events || []).includes(evt.eventId)) return false;
    s.events = [...(s.events || []), evt.eventId].slice(-50);
    if (evt.emailId && !s.emailId) s.emailId = evt.emailId;
    if (evt.type === 'sent') {
      if (['enregistree', 'incertain', 'decision_humaine'].includes(s.statut)) { s.statut = 'acceptee'; s.accepteeAt = t; s.nextAttempt = null; }
    } else if (evt.type === 'delayed') {
      s.retardNotifie = t;
    } else if (evt.type === 'delivered') {
      if (PRE_FINAL.includes(s.statut)) { s.statut = 'livree'; s.livreeAt = t; s.accepteeAt ??= t; s.nextAttempt = null; }
    } else if (REJECTS.includes(evt.type)) {
      if (s.statut !== 'rejetee') { s.statut = 'rejetee'; s.rejetAt = t; s.rejetType = evt.type; s.nextAttempt = null; }
    }
    return true;
  }

  async function webhook(req) {
    const body = await req.text();
    if (!secrets.webhook) return json({ error: 'non_configure' }, 503);
    if (!(await verify(secrets.webhook, req.headers, body, now()))) return json({ error: 'signature_invalide' }, 401);
    let payload; try { payload = JSON.parse(body); } catch { return json({ error: 'requete_invalide' }, 400); }
    const evt = parseResendEvent(payload, req.headers.get('svix-id'));
    if (!evt) return json({ ok: true, ignore: true });
    let id = isUuid(evt.dossierId) ? evt.dossierId : null;
    if (!id && evt.emailId) id = (await jsonGet(`m/${evt.emailId}`))?.value?.id || null;
    if (!id) return json({ ok: true, inconnu: true });

    const { state, changed } = await updateState(id, (s) => applyEvent(s, evt, now()));
    if (!state) {
      const j = await jsonGet(keys(id).journal);
      if (j && REJECTS.includes(evt.type) && !j.value.rejetTardif) {
        await storage.put(keys(id).journal, JSON.stringify({ ...j.value, rejetTardif: now() }));
        await alert({ kind: 'rejet_apres_suppression', id, ref: refOf(id), statut: 'supprime', message: ALERT_TEXT.rejet_apres_suppression });
      }
      return json({ ok: true, supprime: true });
    }
    if (changed && state.statut === 'rejetee' && REJECTS.includes(evt.type)) await raise(id, 'rejet');
    return json({ ok: true });
  }

  /* ---------- Nettoyage et reprises (cron) ---------- */
  async function maintenance() {
    const out = { traites: 0, supprimes: 0, orphelins: 0 };
    const t = now();
    const all = await storage.list('d/');
    const ids = new Set(all.map((o) => o.key.split('/')[1]));
    for (const id of ids) {
      try {
        const cur = await jsonGet(keys(id).state);
        if (!cur) {
          const newest = Math.max(...all.filter((o) => o.key.startsWith(keys(id).prefix)).map((o) => o.uploaded));
          if (t - newest > hours(1)) { await storage.deletePrefix(keys(id).prefix); out.orphelins++; }
          continue;
        }
        out.traites++;
        let s = cur.value;
        if (t >= s.creeAt + hours(24) * cfg.envoi.plafondConservationJours) {
          if (s.statut !== 'livree') await raise(id, 'purge_plafond');
          await deleteDossier(id, `plafond_${s.statut}`); out.supprimes++; continue;
        }
        if (s.statut === 'livree' && t >= s.livreeAt + hours(cfg.envoi.suppressionApresLivraisonHeures)) {
          await deleteDossier(id, 'livree'); out.supprimes++; continue;
        }
        if (PRE_ACCEPT.includes(s.statut)) { await trySend(id); continue; }
        if (['acceptee', 'sans_nouvelles'].includes(s.statut)) {
          const [h1, h2] = cfg.envoi.alerteSansConfirmationHeures;
          const age = t - (s.accepteeAt || s.creeAt);
          if (age >= hours(h2)) {
            await updateState(id, (x) => { if (x.statut === 'acceptee') { x.statut = 'sans_nouvelles'; return true; } return false; });
            await raise(id, 'sans_confirmation_48h');
          } else if (age >= hours(h1)) await raise(id, 'sans_confirmation_24h');
        }
      } catch (e) { log('maintenance', `${id}: ${e.message}`); }
    }
    return out;
  }

  /* ---------- Administration (décision humaine) ---------- */
  async function admin(req) {
    if (!secrets.admin) return json({ error: 'non_configure' }, 503);
    if (req.headers.get('authorization') !== `Bearer ${secrets.admin}`) return json({ error: 'non_autorise' }, 401);
    const url = new URL(req.url);
    if (req.method === 'GET') {
      const list = [];
      for (const o of await storage.list('d/')) {
        if (!o.key.endsWith('/state.json')) continue;
        const s = (await jsonGet(o.key)).value;
        list.push({ id: s.id, ref: refOf(s.id), statut: s.statut, creeAt: s.creeAt, tentatives: s.tentatives, generation: s.generation, fenetreFin: s.fenetreFin, zone: s.zone, complet: s.complet, derniereErreur: s.derniereErreur || null });
      }
      return json({ dossiers: list });
    }
    const { id, action } = await req.json().catch(() => ({}));
    if (!isUuid(id)) return json({ error: 'requete_invalide' }, 400);
    const t = now();
    if (action === 'marquer_accepte') {
      const r = await updateState(id, (s) => { if (['decision_humaine', 'incertain', 'enregistree'].includes(s.statut)) { s.statut = 'acceptee'; s.accepteeAt = t; s.nextAttempt = null; return true; } return false; });
      return json({ ok: r.changed });
    }
    if (action === 'renvoyer' || action === 'renvoyer_nouvelle_cle') {
      const fresh = action === 'renvoyer_nouvelle_cle';
      const r = await updateState(id, (s) => {
        const allowed = fresh ? ['decision_humaine', 'incertain', 'rejetee', 'sans_nouvelles'] : ['decision_humaine', 'incertain'];
        if (!allowed.includes(s.statut)) return false;
        if (!fresh && s.fenetreFin && t > s.fenetreFin) return false; // même clé impossible hors fenêtre
        if (fresh) { s.generation += 1; s.premiereTentative = null; s.fenetreFin = null; s.tentatives = 0; s.alerts = {}; s.rejetAt = null; }
        s.statut = 'enregistree'; s.nextAttempt = null; s.lease = null;
        return true;
      });
      if (!r.changed) return json({ ok: false, error: 'non_applicable', message: 'Hors fenêtre d’idempotence : utilisez renvoyer_nouvelle_cle (risque de doublon si le premier envoi a été accepté).' }, 409);
      await trySend(id);
      return json({ ok: true });
    }
    return json({ error: 'action_inconnue', url: url.pathname }, 400);
  }

  async function handle(req) {
    const { pathname } = new URL(req.url);
    if (req.method === 'GET' && pathname === '/api/config') return json(publicConfig(cfg, secrets.turnstileSiteKey ? { turnstileSiteKey: secrets.turnstileSiteKey } : {}));
    if (req.method === 'POST' && pathname === '/api/demande') return submit(req);
    if (req.method === 'POST' && pathname === '/api/webhook') return webhook(req);
    if (pathname === '/api/admin') return admin(req);
    return json({ error: 'introuvable' }, 404);
  }

  return { handle, maintenance, trySend, getState: async (id) => (await jsonGet(keys(id).state))?.value || null, getJournal: async (id) => (await jsonGet(keys(id).journal))?.value || null };
}
