// Exporte chaque <svg> du HTML en PNG (fig_001.png, ...) pour l'export Word.
// Usage : node svg2png.js entrée.html dossier_sortie
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');

(async () => {
  const [, , entree, dossier] = process.argv;
  fs.mkdirSync(dossier, { recursive: true });
  const b = await chromium.launch();
  const p = await b.newPage({ deviceScaleFactor: 2, viewport: { width: 900, height: 1200 } });
  await p.goto('file://' + path.resolve(entree));
  await p.evaluate(() => document.fonts.ready);
  const svgs = await p.$$('svg');
  for (let i = 0; i < svgs.length; i++) {
    const nom = 'fig_' + String(i + 1).padStart(3, '0') + '.png';
    await svgs[i].screenshot({ path: path.join(dossier, nom) });
  }
  console.log(svgs.length + ' figures');
  await b.close();
})();
