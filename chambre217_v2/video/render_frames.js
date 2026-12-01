// Rend les images d'une scène HTML (window.renderAt(t)) en JPEG, en parallèle.
// Usage : node render_frames.js scene.html dossier_sortie largeur hauteur fps duree workers [t1,t2,...]
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
(async () => {
  const [, , html, out, w, h, fps, dur, nw, only] = process.argv;
  const W = +w, H = +h, FPS = +fps, N = Math.round(+dur * FPS), WK = +nw;
  fs.mkdirSync(out, { recursive: true });
  const times = only ? only.split(',').map(Number) : null;
  const frames = times ? times.map((t, k) => ({ i: k, t })) : Array.from({ length: N }, (_, i) => ({ i, t: i / FPS }));
  const b = await chromium.launch();
  const work = async k => {
    const p = await b.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
    await p.goto('file://' + path.resolve(html));
    await p.waitForFunction(() => window.__ready === true, null, { timeout: 60000 });
    for (let j = k; j < frames.length; j += WK) {
      const f = frames[j];
      await p.evaluate(t => window.renderAt(t), f.t);
      await p.screenshot({ path: path.join(out, 'f' + String(f.i).padStart(4, '0') + '.jpg'), type: 'jpeg', quality: 93 });
    }
    await p.close();
  };
  await Promise.all(Array.from({ length: WK }, (_, k) => work(k)));
  await b.close();
  console.log('frames:', frames.length);
})();
