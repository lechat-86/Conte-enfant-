/* Audit prix fournisseurs — interface (aucune dépendance, aucun appel réseau). */
(function () {
  'use strict';
  var A = window.Audit, fmt = A.fmt;
  var MAX_ROWS = 8;
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };

  var FIELDS = [
    { k: 'etab',    label: 'Établissement',        type: 'text',   full: true },
    { k: 'date',    label: 'Date de facture',      type: 'date' },
    { k: 'facture', label: 'Référence de facture', type: 'text' },
    { k: 'produit', label: 'Référence produit',    type: 'text',   full: true },
    { k: 'prix',    label: 'Prix HT du carton (€)', type: 'num' },
    { k: 'unite',   label: 'Unité',                type: 'unit' },
    { k: 'nb',      label: 'Conditionnement : unités par carton', type: 'num' },
    { k: 'contenu', label: 'Contenu de chaque unité (dans l’unité choisie)', type: 'num' },
    { k: 'volume',  label: 'Volume mensuel acheté (facultatif)', type: 'num', full: true }
  ];

  var state = { report: [], editing: -1 };
  var KEY = 'audit-prix-fournisseurs:v1';

  /* ---------- Sauvegarde automatique (localStorage, ce navigateur uniquement) ---------- */
  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify({
        supplier: $('supplier').value, threshold: $('threshold').value,
        report: state.report, a: readLine('A'), b: readLine('B')
      }));
      $('save-msg').textContent = 'Sauvegardé automatiquement dans ce navigateur.';
    } catch (e) { $('save-msg').textContent = 'Sauvegarde automatique indisponible (stockage bloqué).'; }
  }
  function restore() {
    try {
      var d = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (!d || !Array.isArray(d.report) || !d.a || !d.b) return false;
      $('supplier').value = d.supplier || ''; $('threshold').value = d.threshold || '5';
      state.report = d.report; state.editing = -1;
      writeLine('A', d.a); writeLine('B', d.b);
      renderList(); refresh();
      return true;
    } catch (e) { return false; }
  }

  /* ---------- Formulaire ---------- */
  function buildForm(tag) {
    var box = $('box-' + tag.toLowerCase());
    var wrap = document.createElement('div');
    wrap.className = 'fields';
    FIELDS.forEach(function (f) {
      var id = tag + '-' + f.k, input;
      if (f.type === 'unit') {
        input = '<select id="' + id + '">' + Object.keys(A.UNITS).map(function (u) {
          return '<option value="' + u + '">' + A.UNITS[u].label + '</option>';
        }).join('') + '</select>';
      } else {
        var t = f.type === 'date' ? 'date' : 'text';
        var im = f.type === 'num' ? ' inputmode="decimal"' : '';
        input = '<input id="' + id + '" type="' + t + '"' + im + ' autocomplete="off">';
      }
      var extra = f.k === 'volume' ? '<span class="hint"> — utilisé pour l’impact mensuel (ligne B)</span>' : '';
      wrap.insertAdjacentHTML('beforeend',
        '<label class="' + (f.full ? 'full' : '') + '">' + f.label + extra + input + '</label>');
    });
    wrap.insertAdjacentHTML('beforeend', '<p class="derived full" id="' + tag + '-derived"></p>');
    box.appendChild(wrap);
    wrap.addEventListener('input', refresh);
    wrap.addEventListener('change', refresh);
  }

  function readLine(tag) {
    var o = {};
    FIELDS.forEach(function (f) { o[f.k] = $(tag + '-' + f.k).value; });
    return o;
  }
  function writeLine(tag, o) {
    FIELDS.forEach(function (f) { $(tag + '-' + f.k).value = o[f.k] == null ? '' : o[f.k]; });
  }
  var opts = function () { return { threshold: A.parseNumber($('threshold').value) }; };

  /* ---------- Résultat ---------- */
  function derivedText(tag, line) {
    var info = A.lineInfo(line, tag);
    if (info.errors.length) return '';
    var u = A.UNITS[line.unite];
    return 'Soit ' + fmt.num(info.total, 0, 4) + ' ' + u.label + ' par carton → ' + fmt.unitPrice(info.unitPrice, line.unite) + ' HT';
  }

  function resultHtml(r, b) {
    if (r.status === 'verify') {
      return '<p><span class="badge-verify">À vérifier</span> Calcul bloqué : les deux lignes ne sont pas comparables en l’état.</p>' +
        '<ul class="plain">' + r.reasons.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' + notesHtml(r);
    }
    var u = r.unit;
    var dirTxt = r.direction === 'same' ? 'Prix unitaires identiques.'
      : 'Le prix de la ligne B est ' + (r.direction === 'higher' ? 'supérieur' : 'inférieur') + ' à celui de la ligne A.';
    var impactTxt = r.impact == null
      ? '<b>—</b><span>Impact mensuel (volume non renseigné)</span>'
      : '<b>' + fmt.eurSig(r.impact) + '</b><span>Impact mensuel estimé (' + fmt.num(r.volume, 0, 2) + ' ' + A.UNITS[u].label + '/mois sur la ligne B)</span>';
    return '<div class="kpis">' +
      '<div class="kpi"><b>' + fmt.unitPrice(r.unitA, u) + '</b><span>Prix HT unitaire — ligne A</span></div>' +
      '<div class="kpi"><b>' + fmt.unitPrice(r.unitB, u) + '</b><span>Prix HT unitaire — ligne B</span></div>' +
      '<div class="kpi"><b>' + fmt.gapUnit(r.gap, u) + ' · ' + fmt.pct(r.pct) + '</b><span>Écart B vs A (€ et %)</span></div>' +
      '<div class="kpi">' + impactTxt + '</div></div>' +
      '<p>' + dirTxt + (r.flagged ? ' L’écart atteint le seuil de ' + fmt.num(r.threshold, 0, 2) + ' % : à examiner.' : '') +
      ' <span class="hint">Constat chiffré, sans présumer d’une erreur de facturation.</span></p>' + notesHtml(r);
  }
  function notesHtml(r) {
    return r.notes.length ? '<ul class="plain notes">' + r.notes.map(function (n) { return '<li>' + esc(n) + '</li>'; }).join('') + '</ul>' : '';
  }

  function refresh() {
    var a = readLine('A'), b = readLine('B');
    $('A-derived').textContent = derivedText('A', a);
    $('B-derived').textContent = derivedText('B', b);
    $('result').innerHTML = resultHtml(A.compare(a, b, opts()), b);
    var full = state.report.length >= MAX_ROWS && state.editing < 0;
    save();
    $('btn-add').disabled = full;
    $('btn-add').textContent = state.editing >= 0 ? 'Mettre à jour la ligne ' + (state.editing + 1) : 'Ajouter cette comparaison au rapport';
    $('btn-cancel-edit').hidden = state.editing < 0;
    $('add-msg').textContent = full ? 'Rapport plein (' + MAX_ROWS + ' lignes max pour tenir sur une page).' : '';
  }

  /* ---------- Rapport ---------- */
  function lineCell(l, unitPriceTxt) {
    var info = A.lineInfo(l, '');
    var cond = info.errors.length ? '' : fmt.num(A.parseNumber(l.nb), 0, 0) + ' × ' + fmt.num(A.parseNumber(l.contenu), 0, 4) + ' ' + A.UNITS[l.unite].label;
    return '<b>' + esc(l.etab || '—') + '</b><br>' + esc(fmt.date(l.date) || '—') + ' · fact. ' + esc(l.facture || '—') +
      '<br>Carton : ' + (info.price != null ? fmt.eur(info.price) : '—') + ' HT' + (cond ? ' (' + cond + ')' : '') +
      '<br>' + (unitPriceTxt ? '<b>' + unitPriceTxt + '</b>' : '<i>prix unitaire non calculé</i>');
  }

  function verdictText(r) {
    if (r.status === 'verify') return '<span class="st-verify">À vérifier</span> — calcul bloqué';
    if (r.direction === 'same') return 'Prix unitaires identiques';
    return 'Prix B ' + (r.direction === 'higher' ? 'supérieur' : 'inférieur') + ' à A' + (r.flagged ? ' — <b>à examiner</b>' : '');
  }

  function buildReport() {
    save();
    var el = $('report');
    var supplier = $('supplier').value.trim();
    var o = opts();
    var today = new Date().toLocaleDateString('fr-FR');
    var head = '<h1>Rapport de comparaison des prix fournisseur</h1>' +
      '<div class="meta"><span><b>Fournisseur :</b> ' + esc(supplier || '—') + '</span>' +
      '<span><b>Édité le :</b> ' + today + ' · Seuil d’examen : ' + fmt.num(isNaN(o.threshold) || o.threshold == null ? 5 : o.threshold, 0, 2) + ' %</span></div>' +
      '<p class="intro">Constats établis à partir des lignes de facture saisies manuellement. Ils décrivent des écarts de prix unitaires et ne préjugent d’aucune erreur de facturation : un écart peut tenir aux conditions commerciales, au conditionnement ou à la période.</p>';
    if (!state.report.length) {
      el.innerHTML = head + '<p class="empty">Aucune comparaison ajoutée au rapport.</p>';
      return;
    }
    var rows = '', points = '', total = 0, hasImpact = false;
    state.report.forEach(function (it, i) {
      var r = A.compare(it.a, it.b, o), n = i + 1, u = r.unit;
      var ref = it.a.produit.trim() === it.b.produit.trim() ? esc(it.a.produit.trim()) : esc(it.a.produit.trim()) + ' / ' + esc(it.b.produit.trim());
      rows += '<tr class="' + (r.status === 'verify' ? 'verify' : '') + '"><td>' + n + '</td><td>' + ref + '</td>' +
        '<td>' + lineCell(it.a, r.status === 'ok' ? fmt.unitPrice(r.unitA, u) : '') + '</td>' +
        '<td>' + lineCell(it.b, r.status === 'ok' ? fmt.unitPrice(r.unitB, u) : '') + '</td>' +
        '<td class="num">' + (r.status === 'ok' ? fmt.gapUnit(r.gap, u) + '<br>' + fmt.pct(r.pct) : '—') + '</td>' +
        '<td class="num">' + (r.impact != null ? fmt.eurSig(r.impact) + '/mois<br><span style="font-weight:400">' + fmt.num(r.volume, 0, 2) + ' ' + A.UNITS[u].label + '/mois</span>' : '—') + '</td>' +
        '<td>' + verdictText(r) + '</td></tr>';
      if (r.impact != null) { total += r.impact; hasImpact = true; }
      if (r.status === 'verify') {
        points += '<li><b>Ligne ' + n + ' — À vérifier :</b> ' + r.reasons.map(esc).join(' ') + '</li>';
      } else {
        if (r.flagged) {
          points += '<li><b>Ligne ' + n + ' (' + esc(it.a.produit.trim()) + ') :</b> écart constaté de ' + fmt.gapUnit(r.gap, u) + ' (' + fmt.pct(r.pct) + ')' +
            (r.impact != null ? ' ; impact mensuel estimé <b>' + fmt.eurSig(r.impact) + '/mois</b> (' + fmt.num(r.volume, 0, 2) + ' ' + A.UNITS[u].label + '/mois sur B, par rapport au prix de A)' : '') +
            ' — à rapprocher des conditions commerciales.</li>';
        }
        r.notes.forEach(function (nt) { points += '<li>Ligne ' + n + ' — note : ' + esc(nt) + '</li>'; });
      }
    });
    el.innerHTML = head +
      '<table><colgroup><col style="width:3%"><col style="width:11%"><col style="width:25%"><col style="width:25%"><col style="width:10%"><col style="width:10%"><col style="width:16%"></colgroup>' +
      '<thead><tr><th>#</th><th>Réf. produit</th><th>Ligne A (référence)</th><th>Ligne B (comparée)</th><th class="num">Écart B − A</th><th class="num">Impact mensuel</th><th>Constat</th></tr></thead>' +
      '<tbody>' + rows + '</tbody></table>' +
      (hasImpact ? '<p class="total">Impact mensuel estimé cumulé (lignes avec volume renseigné) : ' + fmt.eurSig(total) + '/mois</p>' : '') +
      '<h2>Points à examiner</h2>' + (points ? '<ul>' + points + '</ul>' : '<p style="margin:0;font-size:8pt">Aucun écart au-dessus du seuil et aucune comparaison bloquée.</p>') +
      '<p class="foot">Écart = prix unitaire HT de la ligne B − prix unitaire HT de la ligne A (A = référence). Impact mensuel = écart × volume mensuel de la ligne B. Montants HT. Estimation indicative, établie sur saisie manuelle.</p>';
  }

  function renderList() {
    $('count').textContent = state.report.length;
    $('btn-csv').disabled = !state.report.length;
    $('max').textContent = MAX_ROWS;
    var o = opts();
    $('report-list').innerHTML = state.report.length ? '<table class="list"><thead><tr><th>#</th><th>Produit</th><th>A → B</th><th>Résultat</th><th></th></tr></thead><tbody>' +
      state.report.map(function (it, i) {
        var r = A.compare(it.a, it.b, o);
        var res = r.status === 'verify' ? '<b>À vérifier</b>' : fmt.gapUnit(r.gap, r.unit) + ' (' + fmt.pct(r.pct) + ')' + (r.impact != null ? ' · ' + fmt.eurSig(r.impact) + '/mois' : '');
        return '<tr><td>' + (i + 1) + '</td><td>' + esc(it.a.produit) + '</td><td>' + esc(it.a.etab) + ' → ' + esc(it.b.etab) + '</td><td>' + res +
          '</td><td><button type="button" class="secondary" data-act="edit" data-i="' + i + '">Modifier</button><button type="button" class="secondary" data-act="del" data-i="' + i + '">Retirer</button></td></tr>';
      }).join('') + '</tbody></table>' : '<p class="hint">Aucune comparaison dans le rapport.</p>';
    buildReport();
  }

  /* ---------- Démo fictive ---------- */
  var DEMO = (function () {
    var sA = 'Pizzeria Bella — Lyon 3e (fictif)', sB = 'Pizzeria Bella — Villeurbanne (fictif)';
    function mk(ref, pA, nbA, cA, pB, nbB, cB, unite, vol) {
      return {
        a: { etab: sA, date: '2026-11-12', facture: 'F-2611-0412', produit: ref, prix: pA, nb: nbA, contenu: cA, unite: unite, volume: '' },
        b: { etab: sB, date: '2026-11-12', facture: 'F-2611-0587', produit: ref, prix: pB, nb: nbB, contenu: cB, unite: unite, volume: vol }
      };
    }
    return {
      supplier: 'Grossiste Démo Alimentaire (fictif)',
      items: [
        mk('MOZ-FIOR-10KG', '52,00', '4', '2,5', '59,00', '2', '5', 'kg', '200'),        // 5,20 vs 5,90 €/kg → +140 €
        mk('FAR-T45-25KG',  '21,50', '1', '25',  '22,75', '1', '25', 'kg', '400'),
        mk('HUI-OLI-5L',    '98,00', '4', '5',   '52,00', '2', '5',  'L',  '60'),
        mk('BOE-HACHE-150G', '64,00', '40', '1', '62,00', '40', '1', 'piece', '1200'),
        mk('PAIN-BRIOCHE-90', '14,40', '48', '1', '14,40', '48', '1', 'piece', '')
      ]
    };
  })();

  function loadDemo() {
    $('supplier').value = DEMO.supplier;
    $('threshold').value = '5';
    state.report = DEMO.items.map(function (it) { return { a: Object.assign({}, it.a), b: Object.assign({}, it.b) }; });
    state.editing = -1;
    writeLine('A', DEMO.items[0].a);
    writeLine('B', DEMO.items[0].b);
    renderList(); refresh();
  }

  /* ---------- Événements ---------- */
  function init() {
    buildForm('A'); buildForm('B');
    $('btn-demo').addEventListener('click', loadDemo);
    $('supplier').addEventListener('input', buildReport);
    $('threshold').addEventListener('input', function () { refresh(); renderList(); });
    $('btn-add').addEventListener('click', function () {
      var item = { a: readLine('A'), b: readLine('B') };
      if (state.editing >= 0) { state.report[state.editing] = item; state.editing = -1; }
      else if (state.report.length < MAX_ROWS) state.report.push(item);
      renderList(); refresh();
    });
    $('btn-cancel-edit').addEventListener('click', function () { state.editing = -1; refresh(); });
    $('btn-clear').addEventListener('click', function () { state.report = []; state.editing = -1; renderList(); refresh(); });
    $('btn-csv').addEventListener('click', function () {
      var csv = A.toCsv(state.report, $('supplier').value.trim(), opts());
      var url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
      var link = document.createElement('a');
      link.href = url; link.download = 'audit-prix-' + new Date().toISOString().slice(0, 10) + '.csv';
      document.body.appendChild(link); link.click(); link.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    });
    $('btn-print').addEventListener('click', function () { buildReport(); window.print(); });
    $('report-list').addEventListener('click', function (e) {
      var t = e.target.closest('button[data-act]'); if (!t) return;
      var i = +t.getAttribute('data-i');
      if (t.getAttribute('data-act') === 'del') { state.report.splice(i, 1); state.editing = -1; }
      else { state.editing = i; writeLine('A', state.report[i].a); writeLine('B', state.report[i].b); window.scrollTo({ top: 0, behavior: 'smooth' }); }
      renderList(); refresh();
    });
    if (!restore()) loadDemo();
  }
  init();
})();
