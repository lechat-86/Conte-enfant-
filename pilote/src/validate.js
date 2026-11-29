import { cleanLine } from './util.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (s) => typeof s === 'string' && UUID.test(s);

/** Champs actifs / obligatoires, avec cp et email forcés (zone + bouton Répondre). */
export function champsEffectifs(cfg) {
  const out = {};
  for (const [k, v] of Object.entries(cfg.champs)) out[k] = { ...v };
  for (const k of ['cp', 'email']) out[k] = { ...out[k], actif: true, obligatoire: true };
  for (const k of Object.keys(out)) if (!out[k].actif) out[k].obligatoire = false;
  return out;
}

/** Sous-ensemble de la configuration exposé au navigateur (ni zone, ni destinataires). */
export function publicConfig(cfg, extra = {}) {
  return {
    entreprise: { nom: cfg.entreprise.nom, telephone: cfg.entreprise.telephone || '', couleur: cfg.entreprise.couleur },
    modeTest: !!cfg.modeTest,
    mentionDonnees: cfg.mentionDonnees,
    champs: champsEffectifs(cfg),
    options: cfg.options,
    photos: { max: cfg.photos.max },
    ...extra
  };
}

export function isInZone(cp, cfg) {
  return cfg.zone.codes.some((c) => /^\d{2,5}$/.test(c) && cp.startsWith(c));
}

const JPEG_SIG = (b) => b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;
export const isJpeg = JPEG_SIG;

/** Valide les champs texte. Renvoie { errors, data }. */
export function validateFields(form, cfg) {
  const ch = champsEffectifs(cfg);
  const errors = {};
  const data = {};
  const get = (k) => cleanLine(form.get(k) ?? '', 1000);
  const required = (k, msg) => { if (ch[k].obligatoire && !data[k]) errors[k] = msg; };

  data.cp = get('cp');
  if (!/^\d{5}$/.test(data.cp)) errors.cp = 'Indiquez un code postal à 5 chiffres.';

  data.email = get('email');
  if (data.email.length > 254 || !/^[^\s@<>",;]+@[^\s@<>",;]+\.[^\s@<>",;]{2,}$/.test(data.email)) errors.email = 'Indiquez une adresse e-mail valide.';

  for (const k of ['logement', 'pieces', 'delai']) {
    if (!ch[k].actif) continue;
    data[k] = get(k);
    if (data[k] && !cfg.options[k].includes(data[k])) errors[k] = 'Choix non valide.';
    else required(k, 'Ce champ est obligatoire.');
  }

  if (ch.surface.actif) {
    const unknown = get('surfaceInconnue') === '1';
    const raw = get('surface');
    data.surface = null;
    if (!unknown && raw) {
      const v = Number(raw.replace(',', '.'));
      if (!isFinite(v) || v < 5 || v > 1000) errors.surface = 'Indiquez une surface entre 5 et 1000 m² ou « Je ne sais pas ».';
      else data.surface = Math.round(v);
    } else if (!unknown && ch.surface.obligatoire) {
      errors.surface = 'Indiquez une surface ou cochez « Je ne sais pas ».';
    }
  }

  if (ch.nom.actif) {
    data.nom = get('nom').slice(0, 100);
    required('nom', 'Indiquez votre nom.');
  }
  if (ch.telephone.actif) {
    data.telephone = get('telephone');
    if (data.telephone && !/^[0-9 +().-]{6,20}$/.test(data.telephone)) errors.telephone = 'Numéro non valide.';
    else required('telephone', 'Indiquez un numéro de téléphone.');
  }
  if (ch.message.actif) {
    data.message = cleanLine(form.get('message') ?? '', 1000);
    required('message', 'Ce champ est obligatoire.');
  }
  return { errors, data };
}

/** Zone, complétude et éléments manquants (même logique que la fiche de la démo). */
export function evaluate(data, nbPhotos, cfg) {
  const manquants = [];
  const ch = champsEffectifs(cfg);
  if (ch.surface.actif && data.surface == null) manquants.push('Surface non renseignée (« Je ne sais pas »)');
  const min = cfg.dossierComplet.photosMin;
  if (nbPhotos === 0) manquants.push('Aucune photo (ni de la pièce, ni de l’emplacement extérieur)');
  else if (nbPhotos < min) manquants.push(`${nbPhotos} photo sur ${cfg.photos.max} : vérifier que la pièce et l’emplacement extérieur sont couverts`);
  const complet =
    (!cfg.dossierComplet.surfaceConnue || !ch.surface.actif || data.surface != null) && nbPhotos >= min;
  return { zone: isInZone(data.cp, cfg) ? 'dans' : 'hors', complet, manquants };
}
