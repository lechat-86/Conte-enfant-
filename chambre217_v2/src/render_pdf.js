// Rend un fichier HTML en PDF avec Chromium (Playwright). Usage : node render_pdf.js entrée.html sortie.pdf
const { chromium } = require('playwright');
(async () => {
  const [, , entree, sortie] = process.argv;
  const b = await chromium.launch();
  const p = await b.newPage();
  await p.goto('file://' + require('path').resolve(entree));
  await p.evaluate(() => document.fonts.ready);
  await p.pdf({ path: sortie, preferCSSPageSize: true, printBackground: true });
  await b.close();
})();
