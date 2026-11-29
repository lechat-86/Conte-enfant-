/* Simulateur local d'un prestataire d'e-mail + « boîte de test ». AUCUN e-mail réel n'est envoyé.
   Écrit chaque message en .eml + métadonnées dans local/data/boite-test/. Gère l'idempotence comme un vrai prestataire. */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { sign } from '../src/svix.js';

const b64 = (buf) => Buffer.from(buf).toString('base64').replace(/(.{76})/g, '$1\r\n');
const encWord = (s) => (/^[\x20-\x7e]*$/.test(s) ? s : `=?UTF-8?B?${Buffer.from(s).toString('base64')}?=`);

export function buildEml(m, id) {
  const b1 = 'mix' + crypto.randomBytes(6).toString('hex'), b2 = 'alt' + crypto.randomBytes(6).toString('hex'), b3 = 'rel' + crypto.randomBytes(6).toString('hex');
  const inline = m.attachments.filter((a) => a.contentId), plain = m.attachments.filter((a) => !a.contentId);
  const part = (a, disp) => `Content-Type: image/jpeg; name="${a.filename}"\r\nContent-Transfer-Encoding: base64\r\nContent-Disposition: ${disp}; filename="${a.filename}"\r\n${a.contentId ? `Content-ID: <${a.contentId}>\r\n` : ''}\r\n${b64(a.content)}\r\n`;
  let o = `From: ${m.from}\r\nTo: ${m.to.join(', ')}\r\nReply-To: ${m.replyTo}\r\nSubject: ${encWord(m.subject)}\r\nMessage-ID: <${id}@boite-test.local>\r\nDate: ${new Date().toUTCString()}\r\nMIME-Version: 1.0\r\nX-Pilote-Dossier: ${m.tags.dossier}\r\nContent-Type: multipart/mixed; boundary="${b1}"\r\n\r\n`;
  o += `--${b1}\r\nContent-Type: multipart/alternative; boundary="${b2}"\r\n\r\n`;
  o += `--${b2}\r\nContent-Type: text/plain; charset=utf-8\r\nContent-Transfer-Encoding: base64\r\n\r\n${b64(Buffer.from(m.text))}\r\n`;
  o += `--${b2}\r\nContent-Type: multipart/related; boundary="${b3}"\r\n\r\n`;
  o += `--${b3}\r\nContent-Type: text/html; charset=utf-8\r\nContent-Transfer-Encoding: base64\r\n\r\n${b64(Buffer.from(m.html))}\r\n`;
  for (const a of inline) o += `--${b3}\r\n${part(a, 'inline')}`;
  o += `--${b3}--\r\n--${b2}--\r\n`;
  for (const a of m.attachments) o += `--${b1}\r\n${part({ ...a, contentId: null }, 'attachment')}`;
  return o + `--${b1}--\r\n`;
}

export function createSimulator({ dir, webhookSecret, deliver }) {
  fs.mkdirSync(dir, { recursive: true });
  const idemFile = path.join(dir, 'idem.json');
  const idem = fs.existsSync(idemFile) ? JSON.parse(fs.readFileSync(idemFile, 'utf8')) : {};
  const metaPath = (id) => path.join(dir, `${id}.json`);

  const provider = {
    async send(m) {
      if (idem[m.idempotencyKey]) return { id: idem[m.idempotencyKey] };   // même clé : pas de second e-mail
      const id = 'sim_' + crypto.randomBytes(8).toString('hex');
      idem[m.idempotencyKey] = id;
      fs.writeFileSync(idemFile, JSON.stringify(idem));
      fs.writeFileSync(path.join(dir, `${id}.eml`), buildEml(m, id));
      fs.writeFileSync(metaPath(id), JSON.stringify({
        id, at: Date.now(), from: m.from, to: m.to, replyTo: m.replyTo, subject: m.subject, dossier: m.tags.dossier,
        html: m.html, attachments: m.attachments.map((a) => ({ filename: a.filename, contentId: a.contentId || null, size: a.content.length })), statut: 'accepté'
      }));
      return { id };
    }
  };

  /** Envoie au cœur une notification signée, comme le ferait le vrai prestataire. */
  async function emit(id, type) {
    const meta = JSON.parse(fs.readFileSync(metaPath(id), 'utf8'));
    const body = JSON.stringify({ type: `email.${type}`, created_at: new Date().toISOString(), data: { email_id: id, tags: { dossier: meta.dossier } } });
    const msgId = 'msg_' + crypto.randomBytes(6).toString('hex'), ts = String(Math.floor(Date.now() / 1000));
    const headers = { 'content-type': 'application/json', 'svix-id': msgId, 'svix-timestamp': ts, 'svix-signature': await sign(webhookSecret, msgId, ts, body) };
    meta.statut = type === 'delivered' ? 'livré' : type === 'sent' ? 'accepté' : 'rejeté';
    fs.writeFileSync(metaPath(id), JSON.stringify(meta));
    return deliver(headers, body);
  }

  const list = () => fs.readdirSync(dir).filter((f) => f.startsWith('sim_') && f.endsWith('.json')).map((f) => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'))).sort((a, b) => b.at - a.at);
  return { provider, emit, list, dir, metaPath };
}
