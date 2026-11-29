/* Démo statique — aucune requête réseau, aucun stockage persistant.
   Tout l'état vit dans cette page (mémoire) et disparaît à l'actualisation. */
(function () {
  'use strict';

  var DEFAULT_ZONE = '69001, 69002, 69003, 69004, 69005, 69006, 69007, 69008, 69009, 69100, 69200, 69300, 69500, 69800, 38';
  var MAX_PHOTOS = 3;
  var $ = function (id) { return document.getElementById(id); };

  var state = { photos: [], request: null, lastFocus: null };

  /* ---------- Photos de démonstration (SVG intégrés) ---------- */
  function svgUri(body) {
    var svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400">' + body + '</svg>';
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  }
  var DEMO_PHOTOS = [
    { name: 'Salon (démo)', src: svgUri(
      '<rect width="400" height="400" fill="#e9e2d6"/><rect y="290" width="400" height="110" fill="#b9a68a"/>' +
      '<rect x="40" y="70" width="130" height="150" fill="#bfe0f5" stroke="#fff" stroke-width="8"/><line x1="105" y1="70" x2="105" y2="220" stroke="#fff" stroke-width="6"/>' +
      '<rect x="210" y="60" width="150" height="40" rx="6" fill="#fff" stroke="#9aa5b1" stroke-width="3"/><text x="285" y="87" font-size="16" text-anchor="middle" fill="#5b6775" font-family="sans-serif">emplacement unité int.</text>' +
      '<rect x="200" y="215" width="170" height="80" rx="14" fill="#6c7f94"/><rect x="190" y="250" width="190" height="60" rx="14" fill="#7d90a5"/>' +
      '<text x="200" y="385" font-size="16" fill="#5b6775" font-family="sans-serif">Photo de démonstration — la pièce</text>') },
    { name: 'Balcon (démo)', src: svgUri(
      '<rect width="400" height="400" fill="#cfe6f7"/><rect y="0" width="400" height="260" fill="#d9a88a"/>' +
      '<g stroke="#c4906f" stroke-width="2"><path d="M0 40h400M0 80h400M0 120h400M0 160h400M0 200h400M0 240h400"/></g>' +
      '<rect y="260" width="400" height="140" fill="#9aa5b1"/><rect y="250" width="400" height="14" fill="#6c7f94"/>' +
      '<g fill="none" stroke="#3d4a58" stroke-width="5"><path d="M0 190h400M40 190v60M120 190v60M200 190v60M280 190v60M360 190v60"/></g>' +
      '<rect x="230" y="70" width="120" height="80" rx="6" fill="none" stroke="#fff" stroke-width="4" stroke-dasharray="10 6"/>' +
      '<text x="290" y="115" font-size="15" text-anchor="middle" fill="#fff" font-family="sans-serif">unité ext.</text>' +
      '<text x="200" y="385" font-size="16" text-anchor="middle" fill="#fff" font-family="sans-serif">Photo de démonstration — emplacement extérieur</text>') },
    { name: 'Mur extérieur (démo)', src: svgUri(
      '<rect width="400" height="400" fill="#dfe5ec"/><rect x="60" y="40" width="280" height="300" fill="#efe9de" stroke="#b9b0a0" stroke-width="4"/>' +
      '<rect x="120" y="90" width="70" height="90" fill="#bfe0f5" stroke="#fff" stroke-width="6"/>' +
      '<rect x="230" y="230" width="90" height="70" fill="none" stroke="#0b5cab" stroke-width="4" stroke-dasharray="8 6"/>' +
      '<text x="275" y="270" font-size="14" text-anchor="middle" fill="#0b5cab" font-family="sans-serif">passage câbles</text>' +
      '<text x="200" y="385" font-size="16" text-anchor="middle" fill="#5b6775" font-family="sans-serif">Photo de démonstration — façade</text>') }
  ];

  /* ---------- Navigation ---------- */
  function show(view) {
    var pro = view === 'pro';
    $('view-client').hidden = pro;
    $('view-pro').hidden = !pro;
    $('tab-client').classList.toggle('active', !pro);
    $('tab-pro').classList.toggle('active', pro);
    $('tab-client').removeAttribute('aria-current');
    $('tab-pro').removeAttribute('aria-current');
    (pro ? $('tab-pro') : $('tab-client')).setAttribute('aria-current', 'page');
    window.scrollTo(0, 0);
  }
  $('tab-client').addEventListener('click', function () { show('client'); });
  $('tab-pro').addEventListener('click', function () { if (state.request) show('pro'); });

  /* ---------- Photos ---------- */
  function renderPhotos() {
    var grid = $('photo-grid');
    grid.textContent = '';
    state.photos.forEach(function (p, i) {
      var box = document.createElement('div'); box.className = 'ph';
      var img = document.createElement('img'); img.src = p.src; img.alt = 'Photo ' + (i + 1) + ' : ' + p.name;
      var del = document.createElement('button'); del.type = 'button'; del.textContent = '✕';
      del.setAttribute('aria-label', 'Retirer la photo ' + (i + 1));
      del.addEventListener('click', function () { state.photos.splice(i, 1); renderPhotos(); });
      box.appendChild(img); box.appendChild(del);
      if (p.demo) { var t = document.createElement('span'); t.className = 'demo-tag'; t.textContent = 'démo'; box.appendChild(t); }
      grid.appendChild(box);
    });
    var full = state.photos.length >= MAX_PHOTOS;
    $('photo-add-label').hidden = full;
    $('photo-add-label').firstElementChild.textContent =
      state.photos.length ? '📷 Ajouter une autre photo (' + state.photos.length + '/' + MAX_PHOTOS + ')' : '📷 Ajouter une photo';
  }

  function readResized(file) {
    return new Promise(function (resolve, reject) {
      var fr = new FileReader();
      fr.onerror = function () { reject(new Error('lecture')); };
      fr.onload = function () {
        var raw = fr.result, img = new Image();
        img.onerror = function () { reject(new Error('format')); };
        img.onload = function () {
          try {
            var max = 1000, s = Math.min(1, max / Math.max(img.width, img.height));
            var c = document.createElement('canvas');
            c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
            c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
            resolve(c.toDataURL('image/jpeg', 0.8));
          } catch (e) { resolve(raw); }
        };
        img.src = raw;
      };
      fr.readAsDataURL(file);
    });
  }

  $('photo-input').addEventListener('change', function (ev) {
    var files = Array.prototype.slice.call(ev.target.files || []);
    ev.target.value = '';
    var room = MAX_PHOTOS - state.photos.length, msg = $('err-photos');
    msg.hidden = true;
    if (files.length > room) { msg.textContent = 'Maximum ' + MAX_PHOTOS + ' photos : les suivantes ont été ignorées.'; msg.hidden = false; }
    files = files.slice(0, room);
    files.reduce(function (chain, f) {
      return chain.then(function () {
        if (!/^image\//.test(f.type)) { throw new Error('format'); }
        return readResized(f).then(function (src) { state.photos.push({ name: f.name, src: src, demo: false }); });
      });
    }, Promise.resolve()).catch(function () {
      msg.textContent = 'Un fichier n’a pas pu être lu (image JPEG ou PNG attendue).'; msg.hidden = false;
    }).then(renderPhotos);
  });

  /* ---------- Formulaire ---------- */
  var surface = $('surface'), unknown = $('surface-unknown');
  unknown.addEventListener('change', function () {
    surface.disabled = unknown.checked;
    if (unknown.checked) { surface.value = ''; }
    clearErr('surface');
  });
  $('cp').addEventListener('input', function (e) { e.target.value = e.target.value.replace(/\D/g, '').slice(0, 5); });

  function setErr(key, text) {
    var e = $('err-' + key); e.textContent = text; e.hidden = false;
    var inp = $(key); if (inp && inp.classList) { inp.classList.add('invalid'); inp.setAttribute('aria-invalid', 'true'); }
  }
  function clearErr(key) {
    var e = $('err-' + key); if (e) { e.hidden = true; }
    var inp = $(key); if (inp && inp.classList) { inp.classList.remove('invalid'); inp.removeAttribute('aria-invalid'); }
  }
  ['cp', 'pieces', 'delai', 'nom', 'email', 'surface'].forEach(function (k) {
    $(k).addEventListener('input', function () { clearErr(k); });
  });
  Array.prototype.forEach.call(document.querySelectorAll('input[name=logement]'), function (r) {
    r.addEventListener('change', function () { clearErr('logement'); });
  });

  function getLogement() {
    var r = document.querySelector('input[name=logement]:checked'); return r ? r.value : '';
  }

  function validate() {
    var first = null, ok = true;
    function bad(key, text, focusEl) { setErr(key, text); ok = false; if (!first) { first = focusEl || $(key); } }
    ['cp', 'logement', 'pieces', 'surface', 'delai', 'nom', 'email', 'photos'].forEach(clearErr);
    if (!/^\d{5}$/.test($('cp').value)) { bad('cp', 'Indiquez un code postal à 5 chiffres.'); }
    if (!getLogement()) { bad('logement', 'Choisissez un type de logement.', document.querySelector('input[name=logement]')); }
    if (!$('pieces').value) { bad('pieces', 'Indiquez le nombre de pièces.'); }
    if (!unknown.checked) {
      var v = Number(surface.value);
      if (!surface.value || !isFinite(v) || v < 5 || v > 1000) { bad('surface', 'Indiquez une surface (5 à 1000 m²) ou cochez « Je ne sais pas ».'); }
    }
    if (!$('delai').value) { bad('delai', 'Choisissez un délai.'); }
    if (!$('nom').value.trim()) { bad('nom', 'Indiquez votre nom.'); }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test($('email').value.trim())) { bad('email', 'Indiquez une adresse e-mail valide.'); }
    if (first) { first.scrollIntoView({ block: 'center', behavior: 'smooth' }); first.focus({ preventScroll: true }); }
    return ok;
  }

  $('form').addEventListener('submit', function (ev) {
    ev.preventDefault();
    if (!validate()) { return; }
    state.request = {
      cp: $('cp').value,
      logement: getLogement(),
      pieces: $('pieces').value,
      surface: unknown.checked ? null : Number(surface.value),
      delai: $('delai').value,
      nom: $('nom').value.trim(),
      email: $('email').value.trim(),
      photos: state.photos.slice()
    };
    $('tab-pro').disabled = false; $('tab-pro').removeAttribute('aria-disabled');
    renderCard();
    show('pro');
  });

  $('btn-example').addEventListener('click', function () {
    $('cp').value = '69003';
    document.querySelector('input[name=logement][value="Appartement"]').checked = true;
    $('pieces').value = '3';
    unknown.checked = false; surface.disabled = false; surface.value = '62';
    $('delai').value = 'Sous 1 mois';
    $('nom').value = 'Camille Martin (exemple)';
    $('email').value = 'camille.exemple@example.fr';
    state.photos = DEMO_PHOTOS.map(function (p) { return { name: p.name, src: p.src, demo: true }; });
    ['cp', 'logement', 'pieces', 'surface', 'delai', 'nom', 'email', 'photos'].forEach(clearErr);
    renderPhotos();
  });

  /* ---------- Zone ---------- */
  function zoneTokens() {
    return ($('zone-input').value.match(/\d{2,5}/g) || []);
  }
  function inZone(cp) {
    return zoneTokens().some(function (t) { return cp.indexOf(t) === 0; });
  }
  $('zone-input').value = DEFAULT_ZONE;
  $('zone-input').addEventListener('input', function () { if (state.request) { renderCard(); } });
  $('zone-reset').addEventListener('click', function () { $('zone-input').value = DEFAULT_ZONE; if (state.request) { renderCard(); } });

  /* ---------- Fiche installateur ---------- */
  function missingItems(r) {
    var m = [];
    if (r.surface === null) { m.push('Surface non renseignée (« Je ne sais pas »)'); }
    if (r.photos.length === 0) { m.push('Aucune photo (ni de la pièce, ni de l’emplacement extérieur)'); }
    else if (r.photos.length < MAX_PHOTOS) { m.push(r.photos.length + ' photo' + (r.photos.length > 1 ? 's' : '') + ' sur 3 : vérifier que la pièce et l’emplacement extérieur sont couverts'); }
    return m;
  }
  function surfaceText(r) { return r.surface === null ? 'Non renseignée' : r.surface + ' m²'; }

  function renderCard() {
    var r = state.request, inz = inZone(r.cp), miss = missingItems(r);
    $('m-subject').textContent = 'Demande de devis clim — ' + r.cp + ' — ' + r.logement + ', ' + r.pieces + ' pièce(s)';
    var b = $('zone-badge');
    b.textContent = inz ? '✓ Dans votre zone' : '✕ Hors zone';
    b.className = 'badge ' + (inz ? 'in' : 'out');
    $('zone-cp').textContent = 'Code postal ' + r.cp;

    var v = $('verdict');
    if (!inz) { v.textContent = 'Chantier hors de votre zone de démonstration : déplacement probablement à écarter, sauf exception.'; }
    else if (miss.length === 0) { v.textContent = 'Dossier complet : vous avez de quoi décider si une visite vaut le déplacement.'; }
    else { v.textContent = 'Dossier exploitable mais incomplet : ' + miss.length + ' point' + (miss.length > 1 ? 's' : '') + ' à clarifier avant de vous déplacer.'; }

    var rows = [
      ['Nom', r.nom], ['E-mail', r.email], ['Logement', r.logement],
      ['Pièces à climatiser', r.pieces], ['Surface', surfaceText(r), r.surface === null], ['Délai souhaité', r.delai]
    ];
    var dl = $('facts'); dl.textContent = '';
    rows.forEach(function (row) {
      var dt = document.createElement('dt'); dt.textContent = row[0];
      var dd = document.createElement('dd'); dd.textContent = row[1]; if (row[2]) { dd.className = 'na'; }
      dl.appendChild(dt); dl.appendChild(dd);
    });

    var ml = $('missing-list'); ml.textContent = '';
    miss.forEach(function (t) { var li = document.createElement('li'); li.textContent = t; ml.appendChild(li); });
    $('missing-box').hidden = miss.length === 0;
    $('complete-box').hidden = miss.length !== 0;

    $('photo-count').textContent = '(' + r.photos.length + '/' + MAX_PHOTOS + ')';
    var g = $('gallery'); g.textContent = '';
    if (!r.photos.length) {
      var np = document.createElement('div'); np.className = 'nophoto'; np.textContent = 'Aucune photo fournie par le client'; g.appendChild(np);
    }
    r.photos.forEach(function (p, i) {
      var btn = document.createElement('button'); btn.type = 'button';
      btn.setAttribute('aria-label', 'Agrandir la photo ' + (i + 1));
      var img = document.createElement('img'); img.src = p.src; img.alt = 'Photo ' + (i + 1) + ' : ' + p.name;
      btn.appendChild(img);
      btn.addEventListener('click', function () { openLightbox(p); });
      g.appendChild(btn);
    });
  }

  $('btn-new').addEventListener('click', function () {
    state.request = null; state.photos = [];
    $('form').reset(); surface.disabled = false; renderPhotos();
    ['cp', 'logement', 'pieces', 'surface', 'delai', 'nom', 'email', 'photos'].forEach(clearErr);
    $('tab-pro').disabled = true; $('tab-pro').setAttribute('aria-disabled', 'true');
    show('client');
  });

  /* ---------- Zoom photo ---------- */
  function openLightbox(p) {
    state.lastFocus = document.activeElement;
    $('lb-img').src = p.src; $('lb-img').alt = p.name;
    $('lightbox').hidden = false; $('lb-close').focus();
  }
  function closeLightbox() { $('lightbox').hidden = true; if (state.lastFocus) { state.lastFocus.focus(); } }
  $('lb-close').addEventListener('click', closeLightbox);
  $('lightbox').addEventListener('click', function (e) { if (e.target === $('lightbox')) { closeLightbox(); } });

  /* ---------- Brouillons ---------- */
  function firstName(r) { return r.nom.replace(/\(.*?\)/g, '').trim().split(/\s+/)[0] || ''; }
  var SIGN = '\n\nCordialement,\nL’équipe AéroConfort Sud-Est (installateur fictif)';

  function visitDraft(r, inz) {
    var m = missingItems(r);
    var body = 'Bonjour ' + firstName(r) + ',\n\n' +
      'Merci pour votre demande de devis pour votre ' + r.logement.toLowerCase() + ' (' + r.cp + '), ' + r.pieces + ' pièce(s) à climatiser.\n\n' +
      'Pour établir un devis précis, nous vous proposons une visite technique à votre domicile (environ 45 minutes, sans engagement) :\n' +
      '  • Option 1 : [jour] à [heure]\n  • Option 2 : [jour] à [heure]\n\n' +
      'Merci de nous confirmer le créneau qui vous convient en répondant à cet e-mail.';
    if (m.length) { body += '\n\nSi vous le pouvez, vous pouvez aussi nous envoyer d’ici là :\n' + m.map(function (x) { return '  • ' + x; }).join('\n'); }
    return { to: r.email, subject: 'Votre demande de devis climatisation — proposition de visite technique', body: body + SIGN,
      warn: inz ? '' : 'Ce chantier est hors zone : vérifiez que vous souhaitez vraiment proposer une visite.' };
  }

  function clarifyDraft(r) {
    var asks = [];
    if (r.surface === null) { asks.push('la surface approximative des pièces à climatiser (même une estimation en m²)'); }
    if (r.photos.length === 0) { asks.push('une photo d’ensemble de la pièce (avec le mur envisagé pour l’unité intérieure)'); asks.push('une photo de l’emplacement extérieur envisagé (balcon, façade, jardin)'); }
    else if (r.photos.length < MAX_PHOTOS) { asks.push('si possible, une photo supplémentaire de la pièce ou de l’emplacement extérieur envisagé'); }
    if (!asks.length) { asks.push('[précisez votre question]'); }
    var body = 'Bonjour ' + firstName(r) + ',\n\n' +
      'Merci pour votre demande de devis (' + r.cp + '). Pour savoir si une visite technique est nécessaire, pourriez-vous nous préciser :\n' +
      asks.map(function (x) { return '  • ' + x; }).join('\n') +
      '\n\nUne simple réponse à cet e-mail suffit.';
    return { to: r.email, subject: 'Votre demande de devis climatisation — une précision pour avancer', body: body + SIGN, warn: '' };
  }

  function openSheet(title, d) {
    state.lastFocus = document.activeElement;
    $('sheet-title').textContent = title;
    $('d-to').value = d.to; $('d-subject').value = d.subject; $('d-body').value = d.body;
    $('sheet-warn').hidden = !d.warn; $('sheet-warn').textContent = d.warn;
    $('d-status').textContent = 'Brouillon uniquement : rien n’est envoyé.';
    $('sheet').hidden = false; document.body.style.overflow = 'hidden';
    $('d-body').focus({ preventScroll: true });
  }
  function closeSheet() {
    $('sheet').hidden = true; document.body.style.overflow = '';
    if (state.lastFocus) { state.lastFocus.focus(); }
  }
  $('btn-visit').addEventListener('click', function () {
    var r = state.request; openSheet('Proposer une visite', visitDraft(r, inZone(r.cp)));
  });
  $('btn-clarify').addEventListener('click', function () { openSheet('Demander une précision', clarifyDraft(state.request)); });
  $('sheet-close').addEventListener('click', closeSheet);
  $('d-close2').addEventListener('click', closeSheet);
  $('sheet').addEventListener('click', function (e) { if (e.target === $('sheet')) { closeSheet(); } });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') { if (!$('lightbox').hidden) { closeLightbox(); } else if (!$('sheet').hidden) { closeSheet(); } }
  });

  $('d-copy').addEventListener('click', function () {
    var text = 'À : ' + $('d-to').value + '\nObjet : ' + $('d-subject').value + '\n\n' + $('d-body').value;
    function done(okc) {
      $('d-status').textContent = okc ? '✓ Brouillon copié. Rien n’a été envoyé.' : 'Copie impossible : sélectionnez le texte et copiez-le manuellement.';
    }
    function fallback() {
      var ta = document.createElement('textarea'); ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select(); ta.setSelectionRange(0, text.length);
      var okc = false; try { okc = document.execCommand('copy'); } catch (e) { okc = false; }
      document.body.removeChild(ta); done(okc);
    }
    if (navigator.clipboard && window.isSecureContext) { navigator.clipboard.writeText(text).then(function () { done(true); }, fallback); }
    else { fallback(); }
  });

  renderPhotos();
})();
