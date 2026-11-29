/* Formulaire du pilote. Aucune donnée n'est conservée dans le navigateur (ni localStorage, ni cookies). */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var cfg = null, photos = [], sending = false;
  var soumission = null;            // identifiant unique de la demande : sert à éviter les doublons si on réessaie

  function uuid() {
    if (window.crypto && crypto.randomUUID) { return crypto.randomUUID(); }
    var b = new Uint8Array(16); crypto.getRandomValues(b);   // repli : http sur le réseau local = contexte non sécurisé
    b[6] = (b[6] & 0x0f) | 0x40; b[8] = (b[8] & 0x3f) | 0x80;
    var h = Array.prototype.map.call(b, function (x) { return ('0' + x.toString(16)).slice(-2); }).join('');
    return h.slice(0, 8) + '-' + h.slice(8, 12) + '-' + h.slice(12, 16) + '-' + h.slice(16, 20) + '-' + h.slice(20);
  }

  function setErr(key, text) {
    var e = $('err-' + key); if (e) { e.textContent = text; e.hidden = false; }
    var i = $(key); if (i && i.classList) { i.classList.add('invalid'); i.setAttribute('aria-invalid', 'true'); }
  }
  function clearErr(key) {
    var e = $('err-' + key); if (e) { e.hidden = true; }
    var i = $(key); if (i && i.classList) { i.classList.remove('invalid'); i.removeAttribute('aria-invalid'); }
  }
  var KEYS = ['cp', 'logement', 'pieces', 'surface', 'delai', 'nom', 'email', 'telephone', 'message', 'photos', 'global'];

  /* ---------- Configuration (nom, champs, options) ---------- */
  function applyConfig(c) {
    cfg = c;
    document.documentElement.style.setProperty('--brand', c.entreprise.couleur);
    $('brand-name').textContent = c.entreprise.nom;
    document.title = 'Demande de devis — ' + c.entreprise.nom;
    $('test-bar').hidden = !c.modeTest;
    $('mention').textContent = c.mentionDonnees || '';
    $('photo-max').textContent = c.photos.max;
    Object.keys(c.champs).forEach(function (k) {
      var box = document.querySelector('[data-champ="' + k + '"]'); if (!box) { return; }
      var ch = c.champs[k];
      box.hidden = !ch.actif;
      var lbl = box.querySelector('.lbl'); lbl.textContent = ch.libelle;
      if (!ch.obligatoire && ch.actif && k !== 'surface') {
        var f = document.createElement('span'); f.className = 'facultatif'; f.textContent = ' (facultatif)'; lbl.appendChild(f);
      }
    });
    var lg = $('logement'); lg.textContent = '';
    c.options.logement.forEach(function (v) {
      var l = document.createElement('label'); l.className = 'chip';
      var i = document.createElement('input'); i.type = 'radio'; i.name = 'logement'; i.value = v;
      i.addEventListener('change', function () { clearErr('logement'); });
      var s = document.createElement('span'); s.textContent = v; l.appendChild(i); l.appendChild(s); lg.appendChild(l);
    });
    ['pieces', 'delai'].forEach(function (k) {
      var sel = $(k); sel.textContent = '';
      var o = document.createElement('option'); o.value = ''; o.textContent = 'Choisir…'; sel.appendChild(o);
      c.options[k].forEach(function (v) { var x = document.createElement('option'); x.value = v; x.textContent = v; sel.appendChild(x); });
    });
    if (c.turnstileSiteKey) {
      var s = document.createElement('script'); s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js'; s.async = true;
      document.head.appendChild(s);
      $('turnstile').className = 'cf-turnstile'; $('turnstile').setAttribute('data-sitekey', c.turnstileSiteKey);
    }
  }

  /* ---------- Photos : réduites dans le navigateur (qualité suffisante, EXIF/GPS supprimé) ---------- */
  function renderPhotos() {
    var grid = $('photo-grid'); grid.textContent = '';
    photos.forEach(function (p, i) {
      var box = document.createElement('div'); box.className = 'ph';
      var img = document.createElement('img'); img.src = p.url; img.alt = 'Photo ' + (i + 1);
      var del = document.createElement('button'); del.type = 'button'; del.textContent = '✕'; del.setAttribute('aria-label', 'Retirer la photo ' + (i + 1));
      del.addEventListener('click', function () { URL.revokeObjectURL(p.url); photos.splice(i, 1); renderPhotos(); });
      box.appendChild(img); box.appendChild(del); grid.appendChild(box);
    });
    var full = photos.length >= cfg.photos.max;
    $('photo-add-label').hidden = full;
    $('photo-add-label').firstElementChild.textContent = photos.length ? '📷 Ajouter une autre photo (' + photos.length + '/' + cfg.photos.max + ')' : '📷 Ajouter une photo';
  }
  function reduce(file) {
    return new Promise(function (resolve, reject) {
      var url = URL.createObjectURL(file), img = new Image();
      img.onerror = function () { URL.revokeObjectURL(url); reject(new Error('format')); };
      img.onload = function () {
        var max = 1280, s = Math.min(1, max / Math.max(img.width, img.height));
        var c = document.createElement('canvas'); c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        c.toBlob(function (b) { b ? resolve(b) : reject(new Error('encodage')); }, 'image/jpeg', 0.8);
      };
      img.src = url;
    });
  }
  $('photo-input').addEventListener('change', function (ev) {
    var files = Array.prototype.slice.call(ev.target.files || []); ev.target.value = '';
    clearErr('photos');
    var room = cfg.photos.max - photos.length;
    if (files.length > room) { setErr('photos', 'Maximum ' + cfg.photos.max + ' photos : les suivantes ont été ignorées.'); }
    files = files.slice(0, room);
    files.reduce(function (chain, f) {
      return chain.then(function () {
        return reduce(f).then(function (blob) { photos.push({ blob: blob, url: URL.createObjectURL(blob) }); });
      });
    }, Promise.resolve()).catch(function () {
      setErr('photos', 'Une photo n’a pas pu être lue. Essayez avec une image JPEG ou PNG.');
    }).then(renderPhotos);
  });

  /* ---------- Saisie ---------- */
  var surface = $('surface'), unknown = $('surface-unknown');
  unknown.addEventListener('change', function () { surface.disabled = unknown.checked; if (unknown.checked) { surface.value = ''; } clearErr('surface'); });
  $('cp').addEventListener('input', function (e) { e.target.value = e.target.value.replace(/\D/g, '').slice(0, 5); });
  KEYS.forEach(function (k) { var i = $(k); if (i && i.addEventListener) { i.addEventListener('input', function () { clearErr(k); }); } });

  function logement() { var r = document.querySelector('input[name=logement]:checked'); return r ? r.value : ''; }
  function active(k) { return cfg.champs[k] && cfg.champs[k].actif; }
  function required(k) { return active(k) && cfg.champs[k].obligatoire; }

  function validate() {
    var first = null;
    function bad(k, t, el) { setErr(k, t); if (!first) { first = el || $(k); } }
    KEYS.forEach(clearErr);
    if (!/^\d{5}$/.test($('cp').value)) { bad('cp', 'Indiquez un code postal à 5 chiffres.'); }
    if (required('logement') && !logement()) { bad('logement', 'Choisissez un type de logement.', document.querySelector('input[name=logement]')); }
    if (required('pieces') && !$('pieces').value) { bad('pieces', 'Indiquez le nombre de pièces.'); }
    if (required('surface') && !unknown.checked) {
      var v = Number(surface.value);
      if (!surface.value || !isFinite(v) || v < 5 || v > 1000) { bad('surface', 'Indiquez une surface (5 à 1000 m²) ou cochez « Je ne sais pas ».'); }
    }
    if (required('delai') && !$('delai').value) { bad('delai', 'Choisissez un délai.'); }
    if (required('nom') && !$('nom').value.trim()) { bad('nom', 'Indiquez votre nom.'); }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test($('email').value.trim())) { bad('email', 'Indiquez une adresse e-mail valide.'); }
    if (required('telephone') && !$('telephone').value.trim()) { bad('telephone', 'Indiquez un numéro de téléphone.'); }
    if (required('message') && !$('message').value.trim()) { bad('message', 'Ce champ est obligatoire.'); }
    if (first) { first.scrollIntoView({ block: 'center', behavior: 'smooth' }); if (first.focus) { first.focus({ preventScroll: true }); } }
    return !first;
  }

  /* ---------- Envoi ---------- */
  function showDone(ref) {
    $('done-ref').textContent = ref;
    $('done-nom').textContent = (active('nom') ? $('nom').value.trim().split(/\s+/)[0] : '') || '';
    $('done-company').textContent = cfg.entreprise.nom;
    $('done-email').textContent = $('email').value.trim();
    $('view-form').hidden = true; $('view-done').hidden = false;
    window.scrollTo(0, 0); $('done-card').focus();
  }
  function resetForm() {
    $('form').reset(); surface.disabled = false;
    photos.forEach(function (p) { URL.revokeObjectURL(p.url); }); photos = []; renderPhotos();
    KEYS.forEach(clearErr); soumission = null;
    $('view-done').hidden = true; $('view-form').hidden = false; window.scrollTo(0, 0);
  }
  $('btn-again').addEventListener('click', resetForm);

  $('form').addEventListener('submit', function (ev) {
    ev.preventDefault();
    if (sending || !validate()) { return; }
    sending = true;
    var btn = $('submit'); btn.disabled = true; btn.textContent = 'Envoi en cours…';
    soumission = soumission || uuid();
    var fd = new FormData();
    fd.append('soumission', soumission);
    ['cp', 'pieces', 'delai', 'nom', 'email', 'telephone', 'message', 'site_web'].forEach(function (k) {
      if (k === 'site_web' || active(k)) { fd.append(k, $(k).value); }
    });
    if (active('logement')) { fd.append('logement', logement()); }
    if (active('surface')) { fd.append('surface', surface.value); fd.append('surfaceInconnue', unknown.checked ? '1' : '0'); }
    var t = document.querySelector('[name="cf-turnstile-response"]'); if (t) { fd.append('cf-turnstile-response', t.value); }
    photos.forEach(function (p, i) { fd.append('photos', p.blob, 'photo-' + (i + 1) + '.jpg'); });

    var ctl = new AbortController(), timer = setTimeout(function () { ctl.abort(); }, 40000);
    fetch('/api/demande', { method: 'POST', body: fd, signal: ctl.signal })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { return { status: r.status, body: j }; }); })
      .then(function (r) {
        if (r.status === 201 || r.status === 200) { showDone(r.body.ref); return; }
        if (r.status === 400 && r.body.errors) {
          Object.keys(r.body.errors).forEach(function (k) { setErr(k, r.body.errors[k]); });
          var f = Object.keys(r.body.errors)[0]; if ($(f) && $(f).focus) { $(f).focus(); }
          return;
        }
        setErr('global', r.body.message || 'L’envoi a échoué. Vos réponses sont conservées dans cette page : réessayez.');
      })
      .catch(function () {
        setErr('global', 'Connexion impossible. Vos réponses et vos photos sont conservées dans cette page : appuyez à nouveau sur « Envoyer ».' + (cfg.entreprise.telephone ? ' Ou appelez le ' + cfg.entreprise.telephone + '.' : ''));
      })
      .then(function () { clearTimeout(timer); sending = false; btn.disabled = false; btn.textContent = 'Envoyer ma demande'; });
  });

  fetch('/api/config').then(function (r) { return r.json(); }).then(function (c) { applyConfig(c); renderPhotos(); })
    .catch(function () { setErr('global', 'Le formulaire n’a pas pu se charger. Actualisez la page.'); $('view-form').hidden = false; });
})();
