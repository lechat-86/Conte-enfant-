/* Audit prix fournisseurs — logique de calcul (sans dépendance).
   Utilisable dans le navigateur (window.Audit) et sous Node (tests). */
(function (root) {
  'use strict';

  var UNITS = {
    kg:    { label: 'kg',     per: '€/kg' },
    L:     { label: 'litre',  per: '€/L' },
    piece: { label: 'pièce',  per: '€/pièce' }
  };

  /* "5,20" ou "5.20" -> 5.2 ; vide -> null ; invalide -> NaN */
  function parseNumber(v) {
    if (typeof v === 'number') return isFinite(v) ? v : NaN;
    var s = String(v == null ? '' : v).replace(/[\s  ]/g, '').replace(',', '.');
    if (s === '') return null;
    if (!/^-?\d+(\.\d+)?$/.test(s)) return NaN;
    return Number(s);
  }

  var r8 = function (x) { return Math.round(x * 1e12) / 1e12; };           // gomme le bruit flottant
  var r2 = function (x) { return Math.round(r8(x) * 100) / 100; };       // arrondi au centime
  var norm = function (s) { return String(s == null ? '' : s).trim().replace(/\s+/g, ' ').toUpperCase(); };
  var txt = function (s) { return String(s == null ? '' : s).trim(); };

  /* Prix unitaire d'une ligne : prix carton / (nb unités × contenu) */
  function lineInfo(line, tag) {
    var errors = [];
    var price = parseNumber(line.prix);
    var nb = parseNumber(line.nb);
    var content = parseNumber(line.contenu);

    if (price === null) errors.push('Prix HT du carton manquant (ligne ' + tag + ').');
    else if (isNaN(price) || price <= 0) errors.push('Prix HT du carton invalide (ligne ' + tag + ').');

    if (nb === null) errors.push('Nombre d’unités par carton manquant (ligne ' + tag + ').');
    else if (isNaN(nb) || nb <= 0 || Math.floor(nb) !== nb) errors.push('Nombre d’unités par carton invalide : entier ≥ 1 attendu (ligne ' + tag + ').');

    if (content === null) errors.push('Contenu par unité manquant (ligne ' + tag + ').');
    else if (isNaN(content) || content <= 0) errors.push('Contenu par unité invalide (ligne ' + tag + ').');

    if (!UNITS[line.unite]) errors.push('Unité manquante (ligne ' + tag + ').');

    if (errors.length) return { errors: errors, total: null, unitPrice: null, price: null };
    var total = r8(nb * content);
    return { errors: errors, total: total, unitPrice: r8(price / total), price: price };
  }

  /* Compare la ligne B à la ligne A (A = référence). */
  function compare(a, b, opts) {
    opts = opts || {};
    var threshold = typeof opts.threshold === 'number' && !isNaN(opts.threshold) ? opts.threshold : 5;
    var reasons = [];
    var notes = [];

    var la = lineInfo(a, 'A');
    var lb = lineInfo(b, 'B');
    reasons = reasons.concat(la.errors, lb.errors);

    var refA = norm(a.produit), refB = norm(b.produit);
    if (!refA || !refB) reasons.push('Référence produit manquante sur au moins une ligne.');
    else if (refA !== refB) reasons.push('Références produit différentes (« ' + txt(a.produit) + ' » et « ' + txt(b.produit) + ' ») : produits non comparables en l’état.');

    if (UNITS[a.unite] && UNITS[b.unite] && a.unite !== b.unite)
      reasons.push('Unités différentes (' + UNITS[a.unite].label + ' et ' + UNITS[b.unite].label + ') : comparaison impossible.');

    // Notes non bloquantes
    ['A', 'B'].forEach(function (tag) {
      var l = tag === 'A' ? a : b;
      if (!txt(l.etab)) notes.push('Établissement non renseigné (ligne ' + tag + ').');
      if (!txt(l.date)) notes.push('Date de facture non renseignée (ligne ' + tag + ').');
      if (!txt(l.facture)) notes.push('Référence de facture non renseignée (ligne ' + tag + ').');
    });
    var sameSite = norm(a.etab) === norm(b.etab);
    var sameDate = txt(a.date) === txt(b.date);
    if (txt(a.etab) && txt(b.etab) && txt(a.date) && txt(b.date)) {
      if (sameSite && sameDate) notes.push('Même établissement et même date sur les deux lignes : vérifier qu’il s’agit bien de deux factures distinctes.');
      if (!sameSite && !sameDate) notes.push('Établissements et dates différents : l’écart peut cumuler un effet site et un effet période.');
    }

    var out = {
      status: reasons.length ? 'verify' : 'ok',
      reasons: reasons, notes: notes, threshold: threshold,
      unit: null, unitA: null, unitB: null, totalA: la.total, totalB: lb.total,
      gap: null, pct: null, impact: null, volume: null, direction: null, flagged: false
    };
    if (reasons.length) { out.totalA = out.totalB = null; return out; }

    out.unit = a.unite;
    out.unitA = la.unitPrice;
    out.unitB = lb.unitPrice;
    out.gap = r8(lb.unitPrice - la.unitPrice);
    out.pct = r8(out.gap / la.unitPrice * 100);
    out.direction = Math.abs(out.gap) < 1e-9 ? 'same' : (out.gap > 0 ? 'higher' : 'lower');
    out.flagged = out.direction !== 'same' && Math.abs(out.pct) >= threshold;

    var vol = parseNumber(b.volume);
    if (vol === null) {
      if (parseNumber(a.volume) !== null) notes.push('Volume mensuel de la ligne B non renseigné : impact mensuel non calculé.');
    } else if (isNaN(vol) || vol < 0) {
      notes.push('Volume mensuel de la ligne B invalide : impact mensuel non calculé.');
    } else {
      out.volume = vol;
      out.impact = r2(out.gap * vol);
    }
    return out;
  }

  /* ---------- Formatage (fr-FR) ---------- */
  function nf(min, max, sign) {
    return new Intl.NumberFormat('fr-FR', {
      minimumFractionDigits: min, maximumFractionDigits: max,
      signDisplay: sign ? 'exceptZero' : 'auto'
    });
  }
  var fmt = {
    num:    function (n, min, max) { return nf(min == null ? 2 : min, max == null ? 4 : max, false).format(n); },
    eur:    function (n, min, max) { return nf(min == null ? 2 : min, max == null ? 2 : max, false).format(n) + ' €'; },
    eurSig: function (n, min, max) { return nf(min == null ? 2 : min, max == null ? 2 : max, true).format(n) + ' €'; },
    pct:    function (n) { return nf(2, 2, true).format(n) + ' %'; },
    unitPrice: function (n, unit) { return nf(2, 4, false).format(n) + ' ' + UNITS[unit].per; },
    gapUnit:   function (n, unit) { return nf(2, 4, true).format(n) + ' ' + UNITS[unit].per; },
    date: function (iso) {
      var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || '');
      return m ? m[3] + '/' + m[2] + '/' + m[1] : (iso || '');
    }
  };

  var api = { UNITS: UNITS, parseNumber: parseNumber, lineInfo: lineInfo, compare: compare, fmt: fmt };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Audit = api;
})(typeof window !== 'undefined' ? window : globalThis);
