/* Version 4:3 (1440 x 1080), 12 s, SANS SON — fiche Etsy.
   Cadrage composé séparément : les deux dossiers (A et B) restent visibles côte à côte pendant l'échange. */
const W = 1440, H = 1080, DUREE = 12;
const SAFE = { l: 100, r: 1340, t: 80, b: 1010 };
let stage, back, phoneA, phoneB, cardA, cardB, texts = {}, hud = {}, fin = {};
const PH = { w: 330, h: 690 };
const PA = { x: 375, y: 305 }, PB = { x: 735, y: 305 };
const RA = { x: 100, y: 290, w: 600, h: 630 }, RB = { x: 740, y: 290, w: 600, h: 630 };
const BAND = 70, BORDER = 6;
const T_EXP = 3.0, T_END = 7.2;                          // début de l'échange / début de l'écran final
const SW = [T_EXP + .75, 4.85, 6.0];                      // instants où la parole passe A -> B -> A
const scrRect = p => ({ x: p.x + 12, y: p.y + 12, w: PH.w - 24, h: PH.h - 24 });

function pageCrop(name) { const im = IMG[name]; const w = im.naturalWidth, h = w * (RA.h - 2 * BORDER - BAND) / (RA.w - 2 * BORDER); return { x: 0, y: 0, w, h: Math.min(h, im.naturalHeight) }; }
function fullCrop(name) { const im = IMG[name]; return { x: 0, y: 0, w: im.naturalWidth, h: im.naturalHeight }; }

async function init() {
  await loadImages(['ph_a', 'ph_b', 'plan', 'dep', 'car', 'cpt']);
  await document.fonts.ready;
  stage = document.getElementById('stage');
  back = buildBackground(stage, W, H, { reels: [[.07, .09], [.93, .09]], eqY: .985, eqN: 30 });

  phoneA = buildPhone(stage, PH.w, PH.h, COL.petrole, 'ph_a');
  phoneB = buildPhone(stage, PH.w, PH.h, COL.ambre, 'ph_b');
  cardA = buildCard(stage, COL.petrole, 'Joueur A', '#04161b');
  cardB = buildCard(stage, COL.ambre, 'Joueur B', '#241400');

  const Hs = { left: '100px', width: '1240px', top: '70px', height: '200px', display: 'flex', flexDirection: 'column', justifyContent: 'center', textAlign: 'center', fontSize: '74px' };
  texts.h1 = buildText(stage, Hs, 'Vous n’avez ' + AM('pas') + '<br>' + AM('les mêmes') + ' indices.');
  texts.h2 = buildText(stage, Object.assign({}, Hs, { fontSize: '70px' }), 'Croisez vos indices.<br>Désignez un ' + AM('suspect.'));

  /* avatars A/B sous les cartes + impulsion d'échange */
  hud.line = mk('', stage, { position: 'absolute', left: '440px', top: '966px', width: '560px', height: '4px', borderRadius: '2px', background: 'repeating-linear-gradient(90deg, rgba(246,241,230,.55) 0 14px, rgba(0,0,0,0) 14px 26px)', opacity: 0 });
  const av = (c, ink, x, l) => { const d = mk('imp', stage, { position: 'absolute', left: x + 'px', top: '940px', width: '56px', height: '56px', borderRadius: '50%', background: c, color: ink, fontWeight: 800, fontSize: '30px', fontFamily: 'Inter', display: 'flex', alignItems: 'center', justifyContent: 'center', opacity: 0 }); d.textContent = l; return d; };
  hud.a = av(COL.petrole, '#04161b', 372, 'A'); hud.b = av(COL.ambre, '#241400', 1012, 'B');
  hud.dot = mk('', stage, { position: 'absolute', width: '24px', height: '24px', borderRadius: '50%', background: '#fff', boxShadow: '0 0 24px 7px rgba(255,255,255,.7)', opacity: 0 });

  /* écran final : texte à gauche, téléphones à droite */
  fin.pa = buildPhone(stage, 232, 484, COL.petrole, 'ph_a'); fin.pb = buildPhone(stage, 232, 484, COL.ambre, 'ph_b');
  const L = { position: 'absolute', left: '100px', width: '740px', textAlign: 'left' };
  fin.t1 = buildText(stage, Object.assign({}, L, { top: '150px', fontFamily: "'Bitstream Charter',Georgia,serif", fontWeight: 700, fontSize: '112px', letterSpacing: '-.02em' }), 'Chambre 217');
  fin.t2 = buildText(stage, Object.assign({}, L, { top: '290px' }), '<span style="display:inline-block;padding:8px 34px 10px;border-radius:50px;background:' + COL.ambre + ';color:#241400;font-size:48px">Édition couleur</span>');
  fin.t3 = buildText(stage, Object.assign({}, L, { top: '400px', fontSize: '56px' }), 'Sur téléphone,<br>sans impression');
  fin.t4 = buildText(stage, Object.assign({}, L, { top: '548px', fontSize: '150px', fontWeight: 900, color: COL.ambre, lineHeight: 1.12 }), '7,90 €');
  fin.t5 = buildText(stage, Object.assign({}, L, { top: '722px', fontSize: '46px' }), 'sur Etsy · <span style="color:' + COL.petroleClair + '">FeuilleVolanteCie</span>');
  fin.t6 = buildText(stage, Object.assign({}, L, { top: '846px', fontSize: '40px', fontWeight: 700, lineHeight: 1.25 }), '3 enquêtes + 1 guide<br>10 PDF couleur · en français');
  window.__ready = true;
}

/* état d'une carte : s = 'A' ou 'B' */
function cardState(card, rectFinal, phone, t, who, speakers) {
  const k = P(t, T_EXP, T_EXP + .75, eio3), s = scrRect(phone);
  const rect = { x: lerp(s.x, rectFinal.x, k), y: lerp(s.y, rectFinal.y, k), w: lerp(s.w, rectFinal.w, k), h: lerp(s.h, rectFinal.h, k) };
  const kOut = P(t, T_END - .35, T_END + .05, ei3);
  const dir = who === 'A' ? -1 : 1;
  const R = a => P(t, a, a + .3, eio3);
  const swA = R(SW[0]) - R(SW[1]) + R(SW[2]), swB = R(SW[1]) - R(SW[2]);
  const a = who === 'A' ? swA : swB;                                     // 1 = carte active, 0 = en retrait (tout est continu)
  const dim = 1 - .45 * (1 - a) * R(SW[0]);
  const sc = 1 + .025 * (2 * a - 1) * R(SW[0]);
  setCard(card, rect, lerp(40, 34, k), lerp(0, BORDER, k), lerp(0, 20 + 50 * a, k));
  setBand(card, BAND * P(t, T_EXP + .3, T_EXP + .85, eio3));
  card.root.style.opacity = P(t, T_EXP, T_EXP + .12) * (1 - kOut);
  card.root.style.transform = 'translateX(' + (dir * 900 * kOut) + 'px) scale(' + sc + ')';
  card.root.style.filter = 'brightness(' + dim + ')';
  card.root.style.display = (t >= T_EXP && t < T_END + .1) ? 'block' : 'none';
  return rect;
}

function renderAt(t) {
  back.update(t);
  const fl = Math.sin(t * 1.4) * 5;

  /* S1 : deux téléphones (0–3 s) */
  const kA = P(t, .05, .85, eob), kB = P(t, .22, 1.0, eob);
  const outP = P(t, T_EXP, T_EXP + .35, eio3);
  const gA = phoneA.g.style, gB = phoneB.g.style;
  gA.left = PA.x + 'px'; gA.top = (PA.y + fl) + 'px'; gB.left = PB.x + 'px'; gB.top = (PB.y - fl) + 'px';
  gA.transform = 'translate(' + (-700 * (1 - kA)) + 'px,0) rotate(' + (-10 * (1 - kA)) + 'deg)'; gA.opacity = clamp(kA * 3) * (1 - outP);
  gB.transform = 'translate(' + (700 * (1 - kB)) + 'px,0) rotate(' + (10 * (1 - kB)) + 'deg)'; gB.opacity = clamp(kB * 3) * (1 - outP);

  /* S2 : échange d'indices — A et B visibles ensemble (3–7,4 s) */
  const SP = [[SW[0], 'A'], [SW[1], 'B'], [SW[2], 'A']];            // qui « parle »
  let current = null; SP.forEach(([ts, w]) => { if (t >= ts) current = w; });
  if (t >= T_END) current = null;
  const sp = { current };
  const rA = cardState(cardA, RA, PA, t, 'A', sp), rB = cardState(cardB, RB, PB, t, 'B', sp);
  [[cardA, rA, 'A'], [cardB, rB, 'B']].forEach(([c, r, w]) => {
    Object.values(c.layers).forEach(l => (l.style.opacity = 0));
    const iw = r.w - 2 * (c.root.style.borderWidth ? parseFloat(c.root.style.borderWidth) : 0);
    if (w === 'A') {
      const kz = lerp(1, 1.1, clamp((t - T_EXP) / (T_END - T_EXP)));
      cardView(c, 'ph_a', fullCrop('ph_a'), r, parseFloat(c.root.style.borderWidth) || 0, t < 3.95 ? 1 : 0);
      const a2 = P(t, 3.55, 4.05, eio3) * (t < 6.2 ? 1 : 1 - P(t, 6.2, 6.55, eio3));
      cardView(c, 'plan', zoomCrop(fullCrop('plan'), kz, .3, 0), r, parseFloat(c.root.style.borderWidth) || 0, a2);
      cardView(c, 'car', pageCrop('car'), r, parseFloat(c.root.style.borderWidth) || 0, P(t, 6.2, 6.65, eio3));
    } else {
      cardView(c, 'ph_b', fullCrop('ph_b'), r, parseFloat(c.root.style.borderWidth) || 0, t < 3.95 ? 1 : 0);
      const a2 = P(t, 3.55, 4.05, eio3) * (t < 6.7 ? 1 : 1 - P(t, 6.7, 7.0, eio3));
      cardView(c, 'dep', zoomCrop(pageCrop('dep'), lerp(1, 1.04, clamp((t - T_EXP) / 3)), 0, 0), r, parseFloat(c.root.style.borderWidth) || 0, a2);
      cardView(c, 'cpt', pageCrop('cpt'), r, parseFloat(c.root.style.borderWidth) || 0, P(t, 6.7, 7.05, eio3));
    }
  });

  /* textes */
  showText(texts.h1, t, .3, T_EXP - .05); showText(texts.h2, t, T_EXP, T_END - .05, .3);

  /* HUD */
  const hudA = P(t, T_EXP + .8, T_EXP + 1.2) * (1 - P(t, T_END - .3, T_END, eio3));
  hud.line.style.opacity = hudA * .9; hud.a.style.opacity = hudA; hud.b.style.opacity = hudA;
  const Rr = a => P(t, a, a + .3, eio3);
  const swA = Rr(SW[0]) - Rr(SW[1]) + Rr(SW[2]), swB = Rr(SW[1]) - Rr(SW[2]);
  const act = (el, v, c) => { el.style.transform = 'scale(' + (.9 + .25 * v) + ')'; el.style.boxShadow = '0 0 ' + (34 * v) + 'px ' + (9 * v) + 'px ' + c + 'aa'; };
  act(hud.a, swA, COL.petrole); act(hud.b, swB, COL.ambre);
  let dotOp = 0, dotX = 0;
  SP.forEach(([c, w]) => { const k = (t - c) / .6; if (k >= 0 && k <= 1) { const kk = eio3(k); dotX = w === 'A' ? lerp(400, 1040, kk) : lerp(1040, 400, kk); dotOp = Math.sin(Math.PI * k); } });
  hud.dot.style.left = (dotX - 12) + 'px'; hud.dot.style.top = '954px'; hud.dot.style.opacity = dotOp * hudA;

  /* S3 : écran final */
  const fa = P(t, T_END + .05, T_END + .85, eob);
  const A = fin.pa.g.style, B = fin.pb.g.style;
  A.left = '866px'; A.top = (250 + (1 - fa) * 110 + Math.sin(t * 1.6) * 4) + 'px'; B.left = '1098px'; B.top = (290 + (1 - fa) * 110 - Math.sin(t * 1.6) * 4) + 'px';
  A.transform = 'rotate(-5deg) scale(' + (.72 + .28 * fa) + ')'; B.transform = 'rotate(5deg) scale(' + (.72 + .28 * fa) + ')';
  A.opacity = B.opacity = clamp(fa * 2);
  [[fin.t1, .1], [fin.t2, .32], [fin.t3, .54], [fin.t4, .76], [fin.t5, .98], [fin.t6, 1.2]].forEach(([el, dl]) => showText(el, t, T_END + dl, 99, .45, 0, 30));
}
window.renderAt = renderAt; window.init = init; window.DUREE = DUREE;
