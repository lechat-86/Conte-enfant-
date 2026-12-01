// Contrôle des textes importants : zone de sécurité, débordement, durée de lisibilité.
// Usage : node check_texte.js scene.html largeur hauteur duree l t r b   (zone de sécurité : gauche haut droite bas)
const { chromium } = require('playwright');
const path = require('path');

(async () => {
  const [, , html, w, h, dur, sl, st, sr, sb] = process.argv;
  const S = { l: +sl, t: +st, r: +sr, b: +sb };
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: +w, height: +h } });
  await p.goto('file://' + path.resolve(html));
  await p.waitForFunction(() => window.__ready === true);
  const duree = +dur, pas = 0.05;
  const vis = {};            // texte -> liste de t où il est pleinement visible
  const viol = [];
  for (let t = 0; t <= duree - 0.0001; t += pas) {
    const res = await p.evaluate(t => {
      window.renderAt(t);
      const out = [];
      document.querySelectorAll('.imp').forEach(el => {
        const cs = getComputedStyle(el);
        // opacité effective = produit des opacités de l'élément et de ses parents
        let op = 1, n = el;
        while (n && n.id !== 'stage') { op *= parseFloat(getComputedStyle(n).opacity); if (getComputedStyle(n).display === 'none') op = 0; n = n.parentElement; }
        if (op < 0.95) return;
        const txt = el.textContent.trim().replace(/\s+/g, ' ');
        if (!txt) return;
        const r = document.createRange(); r.selectNodeContents(el);
        const bb = r.getBoundingClientRect();
        out.push({ txt, l: bb.left, t: bb.top, r: bb.right, b: bb.bottom, sw: el.scrollWidth - el.clientWidth, sh: el.scrollHeight - el.clientHeight });
      });
      return out;
    }, t);
    for (const e of res) {
      (vis[e.txt] = vis[e.txt] || []).push(+t.toFixed(2));
      const dedans = e.l >= S.l - 0.5 && e.r <= S.r + 0.5 && e.t >= S.t - 0.5 && e.b <= S.b + 0.5;
      if (!dedans) viol.push({ t: +t.toFixed(2), txt: e.txt.slice(0, 40), l: Math.round(e.l), t0: Math.round(e.t), r: Math.round(e.r), b: Math.round(e.b), tag: 'hors zone' });
      if (e.sw > 1 || e.sh > 12) viol.push({ t: +t.toFixed(2), txt: e.txt.slice(0, 40), tag: 'déborde (' + e.sw + ',' + e.sh + ')' });
    }
  }
  // intervalles continus de pleine visibilité
  console.log('--- durée de pleine visibilité des textes importants (s) ---');
  Object.entries(vis).forEach(([txt, ts]) => {
    let a = ts[0], prev = ts[0]; const iv = [];
    for (let i = 1; i <= ts.length; i++) { if (i === ts.length || ts[i] - prev > pas * 1.5) { iv.push([a, prev]); a = ts[i]; } prev = ts[i]; }
    console.log(iv.map(([x, y]) => x.toFixed(2) + '–' + y.toFixed(2) + ' (' + (y - x + pas).toFixed(2) + ' s)').join(' ; ').padEnd(60) + ' ' + txt.slice(0, 60));
  });
  console.log('\n--- violations (texte pleinement visible hors zone de sécurité ou débordant) ---');
  // on regroupe : pendant les changements de plan, une carte en mouvement n'est pas « pleinement visible »
  const uniq = {}; viol.forEach(v => { const k = v.tag + '|' + v.txt; (uniq[k] = uniq[k] || []).push(v.t); });
  Object.entries(uniq).forEach(([k, ts]) => console.log(k, 'de', ts[0], 'à', ts[ts.length - 1], '(' + ts.length + ' échantillons)'));
  console.log(viol.length ? '\nRÉSULTAT : ' + viol.length + ' échantillon(s) en violation' : '\nRÉSULTAT : aucun texte important hors zone de sécurité, aucun débordement');
  await b.close();
})();
