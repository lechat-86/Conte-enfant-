/* Serveur local de test : formulaire + API + simulateur d'e-mail + boîte de test. Node 20+, aucune dépendance.
   Lancer :  node local/server.js   (puis ouvrir l'adresse affichée, aussi depuis un téléphone sur le même Wi-Fi) */
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Readable } from 'node:stream';
import { fileURLToPath } from 'node:url';
import { createApp } from '../src/core.js';
import { fsStorage } from '../src/storage/fs.js';
import { createSimulator } from './simulator.js';
import { escapeHtml as h } from '../src/util.js';
import { loadEnvFile } from './env.js';
import { resendProvider } from '../src/providers/resend.js';
import { guardedProvider } from '../src/providers/garde.js';
import { sign } from '../src/svix.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
loadEnvFile(process.env.ENV_FILE || path.join(root, 'local', '.env.local'));   // secrets locaux, jamais versionnés
const PORT = Number(process.env.PORT || 8787);
const DATA = process.env.DATA_DIR ? path.resolve(process.env.DATA_DIR) : path.join(root, 'local', 'data');
const MODE = process.env.MODE_ENVOI || 'simulateur';             // « simulateur » (par défaut) ou « resend » (envoi réel vers UNE adresse de test)
const SIM_MODE = process.env.SIM_MODE || 'auto';                 // simulateur : « auto » ou « manual »
const SIM_DELAY_MS = Number(process.env.SIM_DELAY_MS || 2500);
const POLL_MS = Number(process.env.POLL_MS || 15000);
const WEBHOOK_SECRET = 'whsec_' + Buffer.from('secret-local-de-test-0123456789ab').toString('base64');
const ADMIN_TOKEN = 'admin-local-test';

const config = JSON.parse(fs.readFileSync(path.join(root, 'pilote.config.json'), 'utf8'));
const storage = fsStorage(path.join(DATA, 'store'));
const alertsFile = path.join(DATA, 'alertes.log');
fs.mkdirSync(DATA, { recursive: true });

const maskMail = (a) => a.replace(/^(.{2}).*(@.*)$/, '$1***$2');
let provider, rawResend = null, sim = null, app;
if (MODE === 'resend') {
  const key = process.env.RESEND_API_KEY || '', to = (process.env.DESTINATAIRE_TEST || '').trim();
  if (!/^re_[A-Za-z0-9_]+$/.test(key) || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(to)) {
    console.error('\nMode d’envoi réel : configuration incomplète (clé API ou adresse du destinataire manquante ou invalide).');
    console.error('Lancez :  npm run config-test   (la clé est saisie de façon masquée et n’est jamais affichée).\n');
    process.exit(1);
  }
  config.destinataires = [to];                                              // SEUL destinataire possible
  config.expediteur = 'Pilote test <onboarding@resend.dev>';               // adresse de test Resend : aucun domaine à acheter
  rawResend = resendProvider({ apiKey: key, timeoutMs: config.envoi.delaiExpirationAppelSec * 1000, baseUrl: process.env.RESEND_API_URL || 'https://api.resend.com' });
  provider = guardedProvider(rawResend, { allowedTo: to, allowedFromContains: 'onboarding@resend.dev' });
} else {
  sim = createSimulator({
    dir: path.join(DATA, 'boite-test'), webhookSecret: WEBHOOK_SECRET,
    deliver: (headers, body) => app.handle(new Request('http://local/api/webhook', { method: 'POST', headers, body }))
  });
  provider = sim.provider;
}
app = createApp({
  config, storage, provider,
  secrets: { webhook: WEBHOOK_SECRET, admin: ADMIN_TOKEN },
  alert: async (a) => { const line = `${new Date().toISOString()} ALERTE ${a.kind} réf.${a.ref} — ${a.message}`; console.log(line); fs.appendFileSync(alertsFile, line + '\n'); },
  log: (...a) => console.log('[log]', ...a)
});

/* Envoi réel : pas d'adresse publique pour recevoir les notifications du prestataire, donc on interroge
   périodiquement « dernier événement » de chaque e-mail accepté et on le traduit en notification signée. */
async function pollResend() {
  for (const o of await storage.list('d/')) {
    if (!o.key.endsWith('/state.json')) continue;
    const s = JSON.parse(new TextDecoder().decode((await storage.get(o.key)).data));
    if (!s.emailId || !['acceptee', 'sans_nouvelles'].includes(s.statut)) continue;
    let last; try { last = (await rawResend.retrieve(s.emailId)).lastEvent; } catch { continue; }
    const type = { delivered: 'delivered', sent: 'sent', bounced: 'bounced', failed: 'failed', complained: 'complained', suppressed: 'bounced' }[last];
    if (!type || (type === 'sent')) continue;
    const body = JSON.stringify({ type: `email.${type}`, created_at: new Date().toISOString(), data: { email_id: s.emailId, tags: { dossier: s.id } } });
    const mid = `poll_${s.emailId}_${last}`, ts = String(Math.floor(Date.now() / 1000));
    await app.handle(new Request('http://local/api/webhook', { method: 'POST', headers: { 'svix-id': mid, 'svix-timestamp': ts, 'svix-signature': await sign(WEBHOOK_SECRET, mid, ts, body) }, body }));
  }
}
if (MODE === 'resend') setInterval(() => pollResend().catch(() => {}), POLL_MS);
setInterval(() => app.maintenance().catch((e) => console.log('maintenance', e.message)), 60_000);

const MIME = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png' };

async function send(res, resp) {
  const headers = {}; resp.headers.forEach((v, k) => (headers[k] = v));
  res.writeHead(resp.status, headers);
  res.end(Buffer.from(await resp.arrayBuffer()));
}
const page = (title, body) => new Response(`<!DOCTYPE html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${h(title)}</title>
<style>body{font:15px/1.45 system-ui,sans-serif;margin:0;background:#f3f5f8;color:#18212b}main{max-width:900px;margin:0 auto;padding:16px}h1{font-size:20px}
.top{background:#18212b;color:#ffe9a8;padding:8px 16px;font-weight:600;font-size:13px}table{border-collapse:collapse;width:100%;background:#fff}td,th{border:1px solid #d9e0e8;padding:8px;text-align:left;vertical-align:top}
a{color:#0b5cab}button{font:inherit;padding:6px 10px;margin:2px;cursor:pointer}.meta{background:#fff;border:1px solid #d9e0e8;border-radius:10px;padding:12px;margin:12px 0}iframe{width:100%;height:1100px;border:1px solid #d9e0e8;background:#fff;border-radius:10px}.pill{display:inline-block;padding:2px 8px;border-radius:99px;background:#e3effb}</style>
<div class="top">BOÎTE DE TEST LOCALE — simulateur : aucun e-mail réel n’est envoyé · données fictives uniquement</div><main>${body}</main></html>`, { headers: { 'content-type': 'text/html; charset=utf-8' } });

async function mailbox(url, req) {
  const p = url.pathname;
  if (MODE === 'resend' && p !== '/boite-test/dossiers' && p !== '/boite-test/action') {
    return page('Envoi réel', `<h1>Mode envoi réel (Resend)</h1><p>Les e-mails ne sont pas stockés ici : ils arrivent dans la boîte de <b>${h(maskMail(config.destinataires[0]))}</b> (pensez au dossier Spam).</p>
      <p><a href="/boite-test/dossiers">Suivi des dossiers (acceptée → livrée)</a> · <a href="/">Formulaire</a></p>`);
  }
  if (p === '/boite-test') {
    const rows = sim.list().map((m) => `<tr><td>${new Date(m.at).toLocaleString('fr-FR')}</td><td><a href="/boite-test/${m.id}">${h(m.subject)}</a></td><td>${h(m.replyTo)}</td><td><span class="pill">${h(m.statut)}</span></td></tr>`).join('');
    return page('Boîte de test', `<h1>Boîte de test (${h(config.destinataires.join(', '))})</h1><p><a href="/boite-test/dossiers">Suivi des dossiers (états et décisions humaines)</a> · <a href="/">Formulaire</a></p>
      <table><tr><th>Reçu</th><th>Objet</th><th>Répondre à</th><th>Statut simulateur</th></tr>${rows || '<tr><td colspan="4">Aucun message pour l’instant.</td></tr>'}</table>`);
  }
  if (p === '/boite-test/dossiers') {
    const r = await app.handle(new Request('http://local/api/admin', { headers: { authorization: `Bearer ${ADMIN_TOKEN}` } }));
    const { dossiers } = await r.json();
    const rows = dossiers.map((d) => `<tr><td>${h(d.ref)}</td><td><b>${h(d.statut)}</b></td><td>${d.zone === 'dans' ? 'Dans la zone' : 'Hors zone'}</td><td>${d.tentatives}</td><td>g${d.generation}</td>
      <td>${['decision_humaine', 'incertain'].includes(d.statut) ? `<button data-a="renvoyer" data-id="${d.id}">Renvoyer (même clé)</button>` : ''}${['decision_humaine', 'incertain', 'rejetee', 'sans_nouvelles'].includes(d.statut) ? `<button data-a="renvoyer_nouvelle_cle" data-id="${d.id}">Renvoyer (nouvelle clé)</button>` : ''}${['decision_humaine', 'incertain'].includes(d.statut) ? `<button data-a="marquer_accepte" data-id="${d.id}">Marquer accepté</button>` : ''}</td></tr>`).join('');
    return page('Dossiers', `<h1>Dossiers en cours</h1><p><a href="/boite-test">← Boîte de test</a></p><table><tr><th>Réf.</th><th>État</th><th>Zone</th><th>Tentatives</th><th>Clé</th><th>Décision humaine (local)</th></tr>${rows || '<tr><td colspan="6">Aucun dossier.</td></tr>'}</table>
      <script>document.querySelectorAll('button[data-a]').forEach(b=>b.onclick=async()=>{const r=await fetch('/boite-test/action',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({id:b.dataset.id,action:b.dataset.a})});alert((await r.json()).message||'Fait');location.reload()})</script>`);
  }
  if (p === '/boite-test/action' && req.method === 'POST') {
    const body = await req.json();
    const r = await app.handle(new Request('http://local/api/admin', { method: 'POST', headers: { authorization: `Bearer ${ADMIN_TOKEN}` }, body: JSON.stringify(body) }));
    return r;
  }
  let m;
  if ((m = p.match(/^\/boite-test\/(sim_[0-9a-f]+)\/(livrer|rejeter|cid\/.+|eml)$/))) {
    const id = m[1], act = m[2];
    if (act === 'livrer' || act === 'rejeter') { await sim.emit(id, act === 'livrer' ? 'delivered' : 'bounced'); return Response.redirect(new URL(`/boite-test/${id}`, url), 303); }
    if (act === 'eml') return new Response(fs.readFileSync(path.join(sim.dir, `${id}.eml`)), { headers: { 'content-type': 'message/rfc822', 'content-disposition': `attachment; filename="${id}.eml"` } });
    return new Response(null, { status: 404 });
  }
  if ((m = p.match(/^\/boite-test\/(sim_[0-9a-f]+)$/))) {
    const meta = JSON.parse(fs.readFileSync(sim.metaPath(m[1]), 'utf8'));
    const eml = fs.readFileSync(path.join(sim.dir, `${m[1]}.eml`), 'latin1');
    // photos incrustées : on remplace cid: par un data: URI relu dans le .eml
    let html = meta.html;
    for (const a of meta.attachments.filter((x) => x.contentId)) {
      const re = new RegExp(`Content-ID: <${a.contentId.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}>\\r\\n\\r\\n([A-Za-z0-9+/=\\r\\n]+?)\\r\\n--`);
      const found = eml.match(re);
      if (found) html = html.split(`cid:${a.contentId}`).join(`data:image/jpeg;base64,${found[1].replace(/\s+/g, '')}`);
    }
    const body = `<p><a href="/boite-test">← Boîte de test</a></p><div class="meta"><div><b>De</b> ${h(meta.from)}</div><div><b>À</b> ${h(meta.to.join(', '))}</div>
      <div><b>Répondre à</b> ${h(meta.replyTo)} <small>(en-tête Reply-To : le bouton « Répondre » vise cette adresse)</small></div><div><b>Objet</b> ${h(meta.subject)}</div>
      <div><b>Pièces jointes</b> ${meta.attachments.map((a) => `${h(a.filename)} (${Math.round(a.size / 1024)} Ko)`).join(', ') || 'aucune'}</div>
      <div><b>Simulateur</b> <span class="pill">${h(meta.statut)}</span> <a href="/boite-test/${meta.id}/eml">télécharger le .eml</a><br>
      <form method="post" action="/boite-test/${meta.id}/livrer" style="display:inline"><button>Simuler « livré »</button></form>
      <form method="post" action="/boite-test/${meta.id}/rejeter" style="display:inline"><button>Simuler un rejet (rebond)</button></form></div></div>
      <iframe sandbox srcdoc="${h(html)}"></iframe>`;
    return page(meta.subject, body);
  }
  return new Response('Introuvable', { status: 404 });
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://${req.headers.host}`);
    const init = { method: req.method, headers: req.headers };
    if (!['GET', 'HEAD'].includes(req.method)) { init.body = Readable.toWeb(req); init.duplex = 'half'; }
    const request = new Request(url, init);

    if (url.pathname.startsWith('/api/')) {
      const resp = await app.handle(request);
      // En mode automatique, le simulateur confirme la livraison après un court délai.
      if (sim && SIM_MODE === 'auto' && url.pathname === '/api/demande' && resp.status === 201) {
        setTimeout(() => sim.list().filter((m) => m.statut === 'accepté').forEach((m) => sim.emit(m.id, 'delivered').catch(() => {})), SIM_DELAY_MS);
      }
      return send(res, resp);
    }
    if (url.pathname.startsWith('/boite-test')) return send(res, await mailbox(url, request));

    let f = url.pathname === '/' ? '/index.html' : url.pathname;
    const file = path.resolve(root, 'public', '.' + f);
    if (!file.startsWith(path.join(root, 'public') + path.sep) || !fs.existsSync(file)) { res.writeHead(404); return res.end('Introuvable'); }
    res.writeHead(200, { 'content-type': MIME[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' });
    fs.createReadStream(file).pipe(res);
  } catch (e) {
    console.error(e);
    res.writeHead(500); res.end('Erreur serveur');
  }
});

server.listen(PORT, '0.0.0.0', () => {
  const lan = Object.values(os.networkInterfaces()).flat().filter((i) => i && i.family === 'IPv4' && !i.internal).map((i) => i.address);
  if (MODE === 'resend') {
    console.log('\nPilote — ENVOI RÉEL DE TEST via Resend (adresse d’expédition de test, sans domaine)');
    console.log(`  Seul destinataire possible : ${maskMail(config.destinataires[0])}   (clé API : chargée, jamais affichée)\n`);
  } else {
    console.log('\nPilote — SERVEUR LOCAL DE TEST (simulateur d’e-mail : rien n’est envoyé)\n');
  }
  console.log(`  Formulaire (PC)        : http://localhost:${PORT}/`);
  lan.forEach((ip) => console.log(`  Formulaire (iPhone)    : http://${ip}:${PORT}/   (même Wi-Fi que le PC)`));
  console.log(`  ${MODE === 'resend' ? 'Suivi des dossiers' : 'Boîte de test'}          : http://localhost:${PORT}/${MODE === 'resend' ? 'boite-test/dossiers' : 'boite-test'}`);
  if (MODE !== 'resend') console.log(`  Mode de livraison simulée : ${SIM_MODE}${SIM_MODE === 'auto' ? ` (livré après ${SIM_DELAY_MS} ms)` : ' (boutons dans la boîte de test)'}`);
  console.log('');
});
