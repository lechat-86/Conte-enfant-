/* Bibliothèque commune du compositeur vidéo (rendu image par image : tout est fonction de t). */
const COL = { nuit: '#0a1730', petrole: '#14a0b4', petroleSombre: '#0b6f82', petroleClair: '#6fdbe8', ambre: '#ffb02e', ivoire: '#f6f1e6' };

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, k) => a + (b - a) * k;
const eo3 = t => 1 - Math.pow(1 - t, 3);
const ei3 = t => t * t * t;
const eio3 = t => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const eob = t => { const c1 = 1.25, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); };
const P = (t, a, b, e = eo3) => e(clamp((t - a) / (b - a)));
const mk = (cls, parent, css) => { const d = document.createElement('div'); if (cls) d.className = cls; if (css) Object.assign(d.style, css); parent.appendChild(d); return d; };

/* ---------- images ---------- */
const IMG = {};
function loadImages(names) {
  return Promise.all(names.map(n => new Promise(res => {
    const im = new Image();
    im.onload = () => { IMG[n] = im; res(); };
    im.src = 'assets/' + n + '.png';
  })));
}
function place(img, crop, sw, sh) {
  const nw = IMG[img.dataset.name].naturalWidth, nh = IMG[img.dataset.name].naturalHeight;
  const s = Math.max(sw / crop.w, sh / crop.h);
  img.style.width = (nw * s) + 'px';
  img.style.height = (nh * s) + 'px';
  img.style.left = ((sw - crop.w * s) / 2 - crop.x * s) + 'px';
  img.style.top = ((sh - crop.h * s) / 2 - crop.y * s) + 'px';
}
function mkImg(parent, name) {
  const im = document.createElement('img');
  im.src = 'assets/' + name + '.png'; im.dataset.name = name;
  Object.assign(im.style, { position: 'absolute', maxWidth: 'none', userSelect: 'none' });
  parent.appendChild(im); return im;
}
/* recadrage (en pixels de l'image) : fraction pleine largeur / hauteur utile */
function cropFull(name, hRatio, y0 = 0) { const im = IMG[name]; return { x: 0, y: y0, w: im.naturalWidth, h: im.naturalHeight * hRatio }; }
function zoomCrop(c, k, fx = .5, fy = .5) {           /* rétrécit le recadrage de k (>=1) autour du point (fx, fy) */
  const w = c.w / k, h = c.h / k;
  return { x: c.x + (c.w - w) * fx, y: c.y + (c.h - h) * fy, w, h };
}
const mixCrop = (a, b, k) => ({ x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k), w: lerp(a.w, b.w, k), h: lerp(a.h, b.h, k) });

/* ---------- décor rétro : salle d'écoute ---------- */
function makeGrain() {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d'), d = g.createImageData(256, 256);
  let s = 12345; const rnd = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
  for (let i = 0; i < d.data.length; i += 4) { const v = 90 + rnd() * 110; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; }
  g.putImageData(d, 0, 0); return c.toDataURL();
}
function reelSVG(size) {
  return '<svg xmlns="http://www.w3.org/2000/svg" width="' + size + '" height="' + size + '" viewBox="-50 -50 100 100">' +
    '<circle r="46" fill="none" stroke="#9fb8d8" stroke-width="3"/><circle r="38" fill="none" stroke="#9fb8d8" stroke-width="1.5"/>' +
    [0, 60, 120, 180, 240, 300].map(a => '<path d="M0 0 L' + (30 * Math.cos(a * Math.PI / 180)) + ' ' + (30 * Math.sin(a * Math.PI / 180)) + '" stroke="#9fb8d8" stroke-width="5" stroke-linecap="round"/>').join('') +
    '<circle r="9" fill="#9fb8d8"/></svg>';
}
function buildBackground(stage, W, H, opts) {
  const o = Object.assign({ reels: [[.11, .06], [.89, .06]], eqY: .93, eqN: 26 }, opts || {});
  const bg = mk('bg', stage, { position: 'absolute', inset: 0, background: 'radial-gradient(120% 90% at 50% 30%, #16345f 0%, #0b1c38 52%, #050c1a 100%)' });
  const glowA = mk('', stage, { position: 'absolute', left: (W * .02) + 'px', top: (H * .30) + 'px', width: (W * .62) + 'px', height: (H * .5) + 'px', background: 'radial-gradient(closest-side, rgba(20,160,180,.55), rgba(20,160,180,0))', filter: 'blur(8px)' });
  const glowB = mk('', stage, { position: 'absolute', left: (W * .36) + 'px', top: (H * .32) + 'px', width: (W * .66) + 'px', height: (H * .5) + 'px', background: 'radial-gradient(closest-side, rgba(255,176,46,.42), rgba(255,176,46,0))', filter: 'blur(8px)' });
  const reels = o.reels.map(([fx, fy]) => { const d = mk('', stage, { position: 'absolute', left: (W * fx - 110) + 'px', top: (H * fy - 110) + 'px', width: '220px', height: '220px', opacity: .10 }); d.innerHTML = reelSVG(220); return d; });
  const bars = []; const bw = (W - 2 * 90) / o.eqN;
  for (let i = 0; i < o.eqN; i++) bars.push(mk('', stage, { position: 'absolute', left: (90 + i * bw + 3) + 'px', width: (bw - 6) + 'px', borderRadius: '4px', background: 'linear-gradient(0deg,' + COL.petrole + ',' + COL.ambre + ')', opacity: .28 }));
  const lines = mk('', stage, { position: 'absolute', inset: 0, background: 'repeating-linear-gradient(0deg, rgba(255,255,255,.035) 0 1px, rgba(0,0,0,0) 1px 4px)', pointerEvents: 'none' });
  const vig = mk('', stage, { position: 'absolute', inset: 0, background: 'radial-gradient(130% 100% at 50% 45%, rgba(0,0,0,0) 55%, rgba(0,0,0,.55) 100%)', pointerEvents: 'none' });
  const grain = mk('', stage, { position: 'absolute', inset: 0, backgroundImage: 'url(' + makeGrain() + ')', backgroundSize: '256px', opacity: .07, mixBlendMode: 'overlay', pointerEvents: 'none' });
  return {
    update(t) {
      glowA.style.opacity = .85 + .15 * Math.sin(t * 1.3); glowB.style.opacity = .85 + .15 * Math.sin(t * 1.1 + 1.7);
      reels.forEach((r, i) => { r.style.transform = 'rotate(' + ((i ? -1 : 1) * t * 38) + 'deg)'; });
      bars.forEach((b, i) => {
        const h = 14 + 78 * (.5 + .5 * Math.sin(t * 5.2 + i * .75)) * (.55 + .45 * Math.sin(t * 2.1 + i * 1.9));
        b.style.height = h + 'px'; b.style.top = (H * o.eqY - h) + 'px';
      });
      const f = Math.floor(t * 30); grain.style.backgroundPosition = ((f * 37) % 256) + 'px ' + ((f * 91) % 256) + 'px';
    }
  };
}

/* ---------- téléphone (corps + écran) ---------- */
function buildPhone(stage, w, h, color, imgName) {
  const g = mk('phone', stage, { position: 'absolute', width: w + 'px', height: h + 'px', transformOrigin: '50% 50%' });
  const ins = Math.round(w * .036), rad = Math.round(w * .14);
  const body = mk('', g, { position: 'absolute', inset: 0, borderRadius: rad + 'px', background: 'linear-gradient(160deg,#1d2433,#070a12)', border: '3px solid ' + color, boxShadow: '0 0 ' + Math.round(w * .16) + 'px ' + color + '99, 0 24px 60px rgba(0,0,0,.55)' });
  const sw = w - 2 * ins, sh = h - 2 * ins;
  const scr = mk('', g, { position: 'absolute', left: ins + 'px', top: ins + 'px', width: sw + 'px', height: sh + 'px', borderRadius: (rad - ins) + 'px', overflow: 'hidden', background: '#fff' });
  const im = mkImg(scr, imgName);
  place(im, cropFull(imgName, 1), sw, sh);
  const notch = mk('', g, { position: 'absolute', left: (w / 2 - w * .13) + 'px', top: (ins + 6) + 'px', width: (w * .26) + 'px', height: (w * .06) + 'px', borderRadius: '30px', background: '#05070d' });
  const gloss = mk('', g, { position: 'absolute', left: ins + 'px', top: ins + 'px', width: sw + 'px', height: sh + 'px', borderRadius: (rad - ins) + 'px', background: 'linear-gradient(120deg, rgba(255,255,255,.14), rgba(255,255,255,0) 38%)', pointerEvents: 'none' });
  return { g, body, scr, im, w, h, ins, sw, sh };
}

/* ---------- carte « gros plan » (écran agrandi) ---------- */
function buildCard(stage, color, label, ink) {
  const root = mk('card', stage, { position: 'absolute', overflow: 'hidden', background: '#fff', opacity: 0 });
  const band = mk('imp', root, { position: 'absolute', left: 0, top: 0, right: 0, height: '0px', background: color, color: ink || '#06141a', fontWeight: 800, fontSize: '36px', letterSpacing: '.12em', textTransform: 'uppercase', fontFamily: 'Inter, sans-serif', display: 'flex', alignItems: 'center', paddingLeft: '34px', overflow: 'hidden', whiteSpace: 'nowrap' });
  band.textContent = label;
  const area = mk('', root, { position: 'absolute', left: 0, right: 0, bottom: 0, top: '0px', overflow: 'hidden' });
  const layers = {};
  return { root, layers, band, area, color, bh: 0,
    view(name) { if (!layers[name]) layers[name] = mkImg(area, name); return layers[name]; } };
}
function setBand(card, h) { card.bh = h; card.band.style.height = h + 'px'; card.area.style.top = h + 'px'; }
function setCard(card, rect, radius, border, glow) {
  const s = card.root.style;
  s.left = rect.x + 'px'; s.top = rect.y + 'px'; s.width = rect.w + 'px'; s.height = rect.h + 'px';
  s.borderRadius = radius + 'px'; s.border = border + 'px solid ' + card.color;
  s.boxShadow = '0 0 ' + glow + 'px ' + card.color + '88, 0 26px 60px rgba(0,0,0,.5)';
}
function cardView(card, name, crop, rect, border, op) {
  const im = card.view(name); const iw = rect.w - 2 * border, ih = rect.h - 2 * border - card.bh;
  place(im, crop, iw, ih); im.style.opacity = op;
}

/* ---------- texte ---------- */
function buildText(stage, css, html) {
  const d = mk('imp', stage, Object.assign({ position: 'absolute', fontFamily: 'Inter, sans-serif', fontWeight: 800, color: COL.ivoire, lineHeight: 1.08, textShadow: '0 3px 18px rgba(0,0,0,.55)', opacity: 0, letterSpacing: '-.01em' }, css));
  d.innerHTML = '<div>' + html + '</div>'; return d;
}
function showText(d, t, t0, t1, fadeIn = .38, fadeOut = .14, rise = 26) {
  const a = P(t, t0, t0 + fadeIn) * (1 - P(t, t1 - fadeOut, t1, eio3));
  d.style.opacity = a;
  d.style.transform = 'translateY(' + ((1 - P(t, t0, t0 + fadeIn)) * rise) + 'px)';
}
const AM = t => '<span style="color:' + COL.ambre + '">' + t + '</span>';
const PE = t => '<span style="color:' + COL.petroleClair + '">' + t + '</span>';
