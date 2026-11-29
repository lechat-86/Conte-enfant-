import { escapeHtml as h, cleanLine } from './util.js';

const fmtDate = (ms) =>
  new Intl.DateTimeFormat('fr-FR', { dateStyle: 'long', timeStyle: 'short', timeZone: 'Europe/Paris' }).format(new Date(ms));

export const refOf = (id) => id.slice(0, 8).toUpperCase();

/** Objet : une seule ligne, statut de zone en tête. */
export function subjectOf(req) {
  const d = req.data;
  const tag = req.zone === 'dans' ? '[Dans la zone]' : '[Hors zone]';
  const bits = [d.cp, [d.logement, d.pieces ? `${d.pieces} pièce(s)` : ''].filter(Boolean).join(', ')].filter(Boolean).join(' — ');
  return cleanLine(`${tag} Demande de devis clim — ${bits}`, 150);
}

function factRows(req) {
  const d = req.data;
  const rows = [];
  if (d.nom !== undefined) rows.push(['Nom', d.nom]);
  rows.push(['E-mail', d.email]);
  if (d.telephone) rows.push(['Téléphone', d.telephone]);
  if (d.logement !== undefined) rows.push(['Logement', d.logement]);
  if (d.pieces !== undefined) rows.push(['Pièces à climatiser', d.pieces]);
  if ('surface' in d) rows.push(['Surface', d.surface == null ? null : `${d.surface} m²`]);
  if (d.delai !== undefined) rows.push(['Délai souhaité', d.delai]);
  rows.push(['Code postal', d.cp]);
  if (d.message) rows.push(['Précisions', d.message]);
  return rows;
}

function verdictOf(req) {
  const n = req.manquants.length;
  if (req.zone === 'hors') return 'Chantier hors de votre zone : déplacement probablement à écarter, sauf exception.';
  if (req.complet) return 'Dossier complet : vous avez de quoi décider si une visite vaut le déplacement.';
  return `Dossier à compléter : ${n} point${n > 1 ? 's' : ''} à clarifier avant de vous déplacer.`;
}

/**
 * Rend l'e-mail (HTML + texte). photos : [{ cid, filename }]. Tout texte saisi est échappé.
 */
export function renderEmail({ id, req, cfg, photos }) {
  const inz = req.zone === 'dans';
  const color = /^#[0-9a-f]{6}$/i.test(cfg.entreprise.couleur) ? cfg.entreprise.couleur : '#0b5cab';
  const subject = subjectOf(req);
  const verdict = verdictOf(req);
  const date = fmtDate(req.createdAt);
  const ref = refOf(id);
  const prenom = cleanLine((req.data.nom || '').split(/\s+/)[0] || 'le client', 40);
  const badgeBg = inz ? '#e6f4ec' : '#fdebe9', badgeFg = inz ? '#17794a' : '#b3261e';

  const rows = factRows(req).map(([k, v]) => `
    <tr><td style="padding:6px 12px 6px 0;color:#5b6775;font-size:14px;vertical-align:top;white-space:nowrap">${h(k)}</td>
    <td style="padding:6px 0;font-size:15px;font-weight:600;color:${v == null ? '#8a5a00' : '#18212b'};word-break:break-word">${v == null ? 'Non renseignée' : h(v)}</td></tr>`).join('');

  const missing = req.manquants.length
    ? `<div style="background:#fff4dc;border:1px solid #f1d9a0;border-radius:10px;padding:12px 16px;margin:18px 0 0">
         <div style="font-size:13px;font-weight:700;color:#8a5a00;text-transform:uppercase;letter-spacing:.04em">⚠ Informations manquantes</div>
         <ul style="margin:8px 0 0;padding-left:20px;color:#5b3d00;font-size:14.5px">${req.manquants.map((m) => `<li>${h(m)}</li>`).join('')}</ul></div>`
    : `<div style="background:#e6f4ec;color:#17794a;border-radius:10px;padding:10px 16px;margin:18px 0 0;font-size:14.5px;font-weight:600">✓ Aucune information manquante.</div>`;

  let photoHtml;
  if (!photos.length) {
    photoHtml = `<div style="border:2px dashed #e0b95c;background:#fff4dc;color:#8a5a00;border-radius:10px;padding:16px;text-align:center;font-weight:600;font-size:14.5px">Aucune photo fournie par le client</div>`;
  } else if (cfg.emailPhotosIncrustees) {
    photoHtml = `<table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr>${photos.map((p, i) => `
      <td width="${Math.floor(100 / photos.length)}%" style="padding:${i ? '0 0 0 6px' : '0 6px 0 0'};vertical-align:top">
        <img src="cid:${h(p.cid)}" alt="Photo ${i + 1}" width="170" style="display:block;width:100%;height:auto;border-radius:8px;border:1px solid #d9e0e8"></td>`).join('')}</tr></table>
      <div style="font-size:12.5px;color:#5b6775;margin-top:6px">Les photos sont aussi jointes à cet e-mail en pleine taille.</div>`;
  } else {
    photoHtml = `<div style="font-size:14.5px">${photos.length} photo${photos.length > 1 ? 's jointes' : ' jointe'} à cet e-mail : ${photos.map((p) => h(p.filename)).join(', ')}.</div>`;
  }

  const testBanner = cfg.modeTest
    ? `<div style="background:#18212b;color:#ffe9a8;text-align:center;font-size:12.5px;font-weight:600;padding:6px 12px">Pilote de test — données fictives</div>` : '';

  const html = `<!DOCTYPE html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${h(subject)}</title></head>
<body style="margin:0;padding:0;background:#f3f5f8;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#18212b">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${h(inz ? 'Dans la zone' : 'Hors zone')} · ${h(req.data.cp)} · ${h(req.data.logement || '')} ${h(req.data.pieces || '')} pièce(s)</div>
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f3f5f8"><tr><td align="center" style="padding:16px 8px">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;background:#ffffff;border:1px solid #d9e0e8;border-radius:14px;overflow:hidden">
  <tr><td>${testBanner}</td></tr>
  <tr><td style="background:${color};color:#ffffff;padding:16px 20px">
    <div style="font-size:13px;opacity:.9">${h(cfg.entreprise.nom)}</div>
    <div style="font-size:20px;font-weight:700;margin-top:2px">Nouvelle demande de devis</div>
    <div style="font-size:13px;opacity:.9;margin-top:4px">Réf. ${h(ref)} · reçue le ${h(date)}</div>
  </td></tr>
  <tr><td style="padding:20px">
    <span style="display:inline-block;background:${badgeBg};color:${badgeFg};font-weight:800;font-size:15px;padding:6px 14px;border-radius:999px">${inz ? '✓ Dans votre zone' : '✕ Hors zone'}</span>
    <span style="color:#5b6775;font-size:14px;margin-left:8px">Code postal ${h(req.data.cp)}</span>
    <div style="background:#f1f4f8;border-radius:10px;padding:10px 14px;margin-top:14px;font-size:14.5px">${h(verdict)}</div>

    <div style="font-size:13px;font-weight:700;color:#5b6775;text-transform:uppercase;letter-spacing:.04em;margin:22px 0 6px">Demande</div>
    <table role="presentation" cellspacing="0" cellpadding="0" width="100%">${rows}</table>
    ${missing}

    <div style="font-size:13px;font-weight:700;color:#5b6775;text-transform:uppercase;letter-spacing:.04em;margin:22px 0 8px">Photos (${photos.length}/${cfg.photos.max})</div>
    ${photoHtml}

    <div style="margin-top:24px;text-align:center">
      <a href="mailto:${h(req.data.email)}?subject=${encodeURIComponent('Votre demande de devis climatisation')}" style="display:inline-block;background:${color};color:#ffffff;text-decoration:none;font-weight:700;padding:13px 22px;border-radius:12px;font-size:15px">Répondre à ${h(prenom)}</a>
      <div style="font-size:12.5px;color:#5b6775;margin-top:8px">Le bouton « Répondre » de votre messagerie écrit aussi directement à ${h(req.data.email)}.</div>
    </div>
  </td></tr>
  <tr><td style="background:#f6f8fb;border-top:1px solid #d9e0e8;padding:12px 20px;font-size:12px;color:#5b6775">
    Message généré automatiquement à partir du formulaire de demande de devis. Réf. ${h(ref)}.
  </td></tr>
</table></td></tr></table></body></html>`;

  const text = [
    `NOUVELLE DEMANDE DE DEVIS — ${cfg.entreprise.nom}`,
    `Réf. ${ref} · reçue le ${date}`,
    cfg.modeTest ? '(Pilote de test — données fictives)' : '',
    '',
    inz ? '✓ DANS VOTRE ZONE' : '✕ HORS ZONE',
    verdict,
    '',
    'DEMANDE',
    ...factRows(req).map(([k, v]) => `- ${k} : ${v == null ? 'Non renseignée' : v}`),
    '',
    req.manquants.length ? 'INFORMATIONS MANQUANTES\n' + req.manquants.map((m) => `- ${m}`).join('\n') : 'Aucune information manquante.',
    '',
    `PHOTOS (${photos.length}/${cfg.photos.max})`,
    photos.length ? photos.map((p) => `- ${p.filename} (jointe)`).join('\n') : '- Aucune photo fournie par le client',
    '',
    `Pour répondre : utilisez « Répondre » (adresse : ${req.data.email}).`
  ].filter((l, i, a) => !(l === '' && a[i - 1] === '')).join('\n');

  return { subject, html, text };
}
