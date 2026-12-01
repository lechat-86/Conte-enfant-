/* Version verticale 1080 x 1920, 20 s — TikTok / Shorts.  Tout est fonction de t (rendu déterministe). */
const W = 1080, H = 1920, DUREE = 20;
const SAFE = { l: 90, r: 990, t: 240, b: 1500 };          // zone de sécurité du texte important
let stage, back, phoneA, phoneB, cardA, cardB, texts = {}, hud = {}, titleCards = [], fin = {};
const PH = { w: 450, h: 940 };
const PA = { x: 75, y: 545 }, PB = { x: 555, y: 545 };
const CARD = { x: 90, y: 545, w: 900, h: 845 };
const scrRect = p => ({ x: p.x + 16, y: p.y + 16, w: PH.w - 32, h: PH.h - 32 });

/* Segments « gros plan » : chaque carte (A ou B) montre un extrait réel du PDF */
const CUTS = [4.0, 6.0, 7.25, 8.5, 9.75, 11.0], OV = .14;
function views(name, kind) {
  const im = IMG[name], nw = im.naturalWidth, nh = im.naturalHeight;
  if (kind === 'plan') return { name, base: { x: 0, y: 0, w: nw, h: nh }, fx: .3, fy: 0 };
  if (kind === 'planzoom') return { name, base: { x: nw * .40, y: nh * .20, w: nw * .60, h: nh * .60 }, fx: .5, fy: .5 };
  if (kind === 'tete') return { name, base: { x: 0, y: 0, w: nw, h: nw * (CARD.h - 100) / CARD.w }, fx: 0, fy: 0 };
  return { name, base: { x: 0, y: 0, w: nw, h: Math.min(nh, nw * (CARD.h / CARD.w)) }, fx: 0, fy: 0 };
}
let SEGS;
function buildSegs() {
  SEGS = [
    { who: 'A', t0: 2.0, t1: CUTS[0] + OV, enter: { type: 'expand' }, exit: { dx: -1100, dy: 0 },
      views: [{ v: views('ph_a', 'page'), from: 2.0, to: 2.96, fi: 0, k: [1, 1] }, { v: views('plan', 'plan'), from: 2.45, to: 99, fi: .5, k: [1, 1.14] }] },
    { who: 'B', t0: CUTS[0] - OV, t1: CUTS[1] + OV, enter: { dx: 1100, dy: 0 }, exit: { dx: 1100, dy: 0 },
      views: [{ v: views('dep', 'page'), from: 0, to: 99, fi: 0, k: [1, 1.1] }] },
    { who: 'A', t0: CUTS[1] - OV, t1: CUTS[2] + OV, enter: { dx: -1100, dy: 0 }, exit: { dx: -1100, dy: 0 },
      views: [{ v: views('car', 'page'), from: 0, to: 99, fi: 0, k: [1, 1.1] }] },
    { who: 'B', t0: CUTS[2] - OV, t1: CUTS[3] + OV, enter: { dx: 1100, dy: 0 }, exit: { dx: 1100, dy: 0 },
      views: [{ v: views('cpt', 'page'), from: 0, to: 99, fi: 0, k: [1, 1.1] }] },
    { who: 'A', t0: CUTS[3] - OV, t1: CUTS[4] + OV, enter: { dx: -1100, dy: 0 }, exit: { dx: -1100, dy: 0 },
      views: [{ v: views('plan', 'planzoom'), from: 0, to: 99, fi: 0, k: [1, 1.12] }] },
    { who: 'B', t0: CUTS[4] - OV, t1: CUTS[5] + OV, enter: { dx: 1100, dy: 0 }, exit: { dx: 0, dy: 0, fade: true, dur: .42 },
      views: [{ v: views('dep', 'tete'), from: 0, to: 99, fi: 0, k: [1, 1.04] }] },
  ];
}

async function init() {
  await loadImages(['ph_a', 'ph_b', 'plan', 'dep', 'car', 'cpt', 'th01', 'th02', 'th03']);
  await document.fonts.ready;
  stage = document.getElementById('stage');
  back = buildBackground(stage, W, H, { reels: [[.12, .075], [.88, .075]], eqY: .955, eqN: 26 });
  buildSegs();

  phoneA = buildPhone(stage, PH.w, PH.h, COL.petrole, 'ph_a');
  phoneB = buildPhone(stage, PH.w, PH.h, COL.ambre, 'ph_b');
  cardA = buildCard(stage, COL.petrole, 'Joueur A', '#04161b');
  cardB = buildCard(stage, COL.ambre, 'Joueur B', '#241400');

  const Hs = { left: '90px', width: '900px', top: '240px', height: '270px', display: 'flex', flexDirection: 'column', justifyContent: 'center', textAlign: 'center', fontSize: '80px' };
  texts.h1 = buildText(stage, Hs, 'Vous n’avez ' + AM('pas') + '<br>' + AM('les mêmes') + ' indices.');
  texts.h2 = buildText(stage, Object.assign({}, Hs, { fontSize: '72px' }), '<span id="w_plan">' + PE('L’un a le plan.') + '</span><br>L’autre a les<br><span id="w_tem">' + AM('témoignages.') + '</span>');
  texts.h3 = buildText(stage, Object.assign({}, Hs, { fontSize: '78px' }), 'Croisez vos indices.<br>Désignez un ' + AM('suspect.'));
  texts.h4 = buildText(stage, Object.assign({}, Hs, { fontSize: '88px' }), AM('3 enquêtes') + '<br>à résoudre à deux');
  texts.ul1 = mk('', stage, { position: 'absolute', height: '8px', borderRadius: '4px', background: COL.petrole, opacity: 0 });
  texts.ul2 = mk('', stage, { position: 'absolute', height: '8px', borderRadius: '4px', background: COL.ambre, opacity: 0 });

  /* avatars A/B + ligne d'échange */
  hud.line = mk('', stage, { position: 'absolute', left: '350px', top: '1450px', width: '380px', height: '4px', borderRadius: '2px', background: 'repeating-linear-gradient(90deg, rgba(246,241,230,.55) 0 14px, rgba(0,0,0,0) 14px 26px)', opacity: 0 });
  hud.a = mk('imp', stage, { position: 'absolute', left: '262px', top: '1410px', width: '84px', height: '84px', borderRadius: '50%', background: COL.petrole, color: '#04161b', fontWeight: 800, fontSize: '42px', fontFamily: 'Inter', display: 'flex', alignItems: 'center', justifyContent: 'center', opacity: 0 });
  hud.b = mk('imp', stage, { position: 'absolute', left: '734px', top: '1410px', width: '84px', height: '84px', borderRadius: '50%', background: COL.ambre, color: '#241400', fontWeight: 800, fontSize: '42px', fontFamily: 'Inter', display: 'flex', alignItems: 'center', justifyContent: 'center', opacity: 0 });
  hud.a.textContent = 'A'; hud.b.textContent = 'B';
  hud.dot = mk('', stage, { position: 'absolute', width: '30px', height: '30px', borderRadius: '50%', background: '#fff', boxShadow: '0 0 28px 8px rgba(255,255,255,.7)', opacity: 0 });

  /* cartes de titres */
  const T = [
    { n: '01', t: 'Le billet de 23 h 14', s: 'Alibi à vérifier', th: 'th01' },
    { n: '02', t: 'La bande effacée', s: 'Plan à recouper', th: 'th02' },
    { n: '03', t: 'Le sceau de la verrière', s: 'Chronologie à reconstituer', th: 'th03' },
  ];
  T.forEach((d, i) => {
    const c = mk('imp', stage, { position: 'absolute', left: '90px', top: (545 + i * 285) + 'px', width: '900px', height: '250px', borderRadius: '34px', background: 'linear-gradient(135deg,rgba(255,255,255,.12),rgba(255,255,255,.05))', border: '3px solid rgba(255,255,255,.22)', overflow: 'hidden', opacity: 0, boxShadow: '0 22px 50px rgba(0,0,0,.45)' });
    const th = mk('', c, { position: 'absolute', left: 0, top: 0, width: '280px', height: '100%', overflow: 'hidden', background: '#fff' });
    const im = mkImg(th, d.th); im.style.width = '280px'; im.style.height = 'auto'; im.style.left = 0; im.style.top = 0;
    const tx = mk('', c, { position: 'absolute', left: '310px', top: 0, width: '566px', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'center' });
    tx.innerHTML = '<div style="font:800 34px Inter;color:' + COL.ambre + ';letter-spacing:.1em">' + d.n + '</div>' +
      '<div style="font:700 50px/1.06 \'Bitstream Charter\',Georgia,serif;color:#fff;margin:6px 0 10px">' + d.t + '</div>' +
      '<div style="font:700 30px Inter;color:' + COL.petroleClair + '">' + d.s + '</div>';
    titleCards.push({ c, i });
  });

  /* écran final */
  fin.pa = buildPhone(stage, 250, 522, COL.petrole, 'ph_a'); fin.pb = buildPhone(stage, 250, 522, COL.ambre, 'ph_b');
  const mid = { position: 'absolute', left: '90px', width: '900px', textAlign: 'center' };
  fin.t1 = buildText(stage, Object.assign({}, mid, { top: '775px', fontFamily: "'Bitstream Charter',Georgia,serif", fontWeight: 700, fontSize: '128px', letterSpacing: '-.02em' }), 'Chambre 217');
  fin.t2 = buildText(stage, Object.assign({}, mid, { top: '935px' }), '<span style="display:inline-block;padding:8px 38px 10px;border-radius:50px;background:' + COL.ambre + ';color:#241400;font-size:50px">Édition couleur</span>');
  fin.t3 = buildText(stage, Object.assign({}, mid, { top: '1048px', fontSize: '50px' }), 'Sur téléphone, <span style="white-space:nowrap">sans impression</span>');
  fin.t4 = buildText(stage, Object.assign({}, mid, { top: '1135px', fontSize: '138px', fontWeight: 900, color: COL.ambre }), '7,90 €');
  fin.t5 = buildText(stage, Object.assign({}, mid, { top: '1296px', fontSize: '46px' }), 'sur Etsy · <span style="color:' + COL.petroleClair + '">FeuilleVolanteCie</span>');
  fin.t6 = buildText(stage, Object.assign({}, mid, { top: '1372px', fontSize: '38px', fontWeight: 700, opacity: 0, color: '#f6f1e6', lineHeight: 1.25 }), '3 enquêtes + 1 guide<br>10 PDF couleur · en français');
  window.__ready = true;
}

function setRectCard(card, seg, t) {
  const enter = seg.enter;
  let rect, radius, border, glow, op = 1, tx = 0, ty = 0, blur = 0;
  if (enter.type === 'expand') {
    const k = P(t, seg.t0, seg.t0 + .7, eio3), s = scrRect(PA);
    rect = { x: lerp(s.x, CARD.x, k), y: lerp(s.y, CARD.y, k), w: lerp(s.w, CARD.w, k), h: lerp(s.h, CARD.h, k) };
    radius = lerp(46, 40, k); border = lerp(0, 6, k); glow = lerp(0, 60, k);
    op = P(t, seg.t0, seg.t0 + .12, eo3);
  } else {
    const ke = P(t, seg.t0, seg.t0 + 2 * OV, eo3);
    rect = CARD; radius = 40; border = 6; glow = 60;
    tx += enter.dx * (1 - ke); ty += enter.dy * (1 - ke); blur += (1 - ke) * 14;
  }
  const dur = seg.exit.dur || 2 * OV;
  const kx = P(t, seg.t1 - dur, seg.t1, seg.exit.fade ? eio3 : ei3);
  tx += seg.exit.dx * kx; ty += seg.exit.dy * kx; blur += seg.exit.fade ? 0 : kx * 14;
  setCard(card, rect, radius, border, glow);
  setBand(card, enter.type === 'expand' ? 84 * P(t, seg.t0 + .3, seg.t0 + .8, eio3) : 84);
  card.root.style.opacity = op;
  if (seg.exit.fade) { card.root.style.opacity = op * (1 - kx); }
  card.root.style.transform = 'translate(' + tx + 'px,' + ty + 'px)' + (seg.exit.fade ? ' scale(' + (1 - .05 * kx) + ')' : '');
  card.root.style.filter = blur > .5 ? 'blur(' + blur.toFixed(1) + 'px)' : 'none';
  card.root.style.display = 'block';
  Object.values(card.layers).forEach(l => (l.style.opacity = 0));
  seg.views.forEach(vw => {
    const tt = Math.max(t, seg.t0);
    const a = vw.fi ? P(t, vw.from, vw.from + vw.fi, eio3) : (t >= vw.from ? 1 : 0);
    const aOut = t > vw.to ? 0 : 1;
    const kz = lerp(vw.k[0], vw.k[1], clamp((tt - seg.t0) / (seg.t1 - seg.t0)));
    const crop = zoomCrop(vw.v.base, kz, vw.v.fx, vw.v.fy);
    cardView(card, vw.v.name, crop, rect, border, a * aOut);
  });
}

function renderAt(t) {
  back.update(t);
  const fl = Math.sin(t * 1.4) * 5;

  /* S1 : deux téléphones (0–2 s) */
  const kA = P(t, .05, .8, eob), kB = P(t, .2, .95, eob);
  const outA = P(t, 2.0, 2.45, eio3);
  const gA = phoneA.g.style, gB = phoneB.g.style;
  gA.left = PA.x + 'px'; gA.top = (PA.y + fl) + 'px'; gB.left = PB.x + 'px'; gB.top = (PB.y - fl) + 'px';
  gA.transform = 'translate(' + (-650 * (1 - kA)) + 'px,0) rotate(' + (-11 * (1 - kA)) + 'deg) scale(' + (1 + .05 * outA) + ')';
  gA.opacity = clamp(kA * 3) * (1 - outA);
  const outB = P(t, 2.0, 2.55, ei3);
  gB.transform = 'translate(' + (650 * (1 - kB) + 700 * outB) + 'px,0) rotate(' + (11 * (1 - kB)) + 'deg)';
  gB.opacity = clamp(kB * 3) * (1 - outB);

  /* S2 + S3 : gros plans (cartes A et B) */
  const active = { A: null, B: null };
  SEGS.forEach(s => { if (t >= s.t0 && t <= s.t1) active[s.who] = s; });
  [['A', cardA], ['B', cardB]].forEach(([w, c]) => {
    if (active[w]) setRectCard(c, active[w], t); else c.root.style.display = 'none';
  });

  /* textes d'accroche */
  showText(texts.h1, t, .1, 2.0, .3); showText(texts.h2, t, 2.0, 6.0, .3); showText(texts.h3, t, 6.0, 11.0, .3); showText(texts.h4, t, 11.0, 15.0, .3);
  /* soulignements synchronisés avec les deux téléphones (« le plan » / « les témoignages ») */
  const rp = document.getElementById('w_plan').getBoundingClientRect(), rt = document.getElementById('w_tem').getBoundingClientRect();
  const u1 = P(t, 2.3, 2.9), u2 = P(t, 4.25, 4.85);
  texts.ul1.style.left = rp.left + 'px'; texts.ul1.style.top = (rp.bottom - 2) + 'px'; texts.ul1.style.width = (u1 * rp.width) + 'px';
  texts.ul1.style.opacity = t >= 2.3 && t < 4.1 ? 1 : 0;
  texts.ul2.style.left = rt.left + 'px'; texts.ul2.style.top = (rt.bottom - 2) + 'px'; texts.ul2.style.width = (u2 * rt.width) + 'px';
  texts.ul2.style.opacity = t >= 4.2 && t < 6 ? 1 : 0;

  /* HUD d'échange (A <-> B) */
  const hudA = P(t, 2.5, 2.9) * (1 - P(t, 10.85, 11.15));
  hud.line.style.opacity = hudA * .9; hud.a.style.opacity = hudA; hud.b.style.opacity = hudA;
  const rmp = c => P(t, c - .1, c + .2, eio3);
  const aA = P(t, 2.5, 2.8) - rmp(CUTS[0]) + rmp(CUTS[1]) - rmp(CUTS[2]) + rmp(CUTS[3]) - rmp(CUTS[4]);
  const aB = rmp(CUTS[0]) - rmp(CUTS[1]) + rmp(CUTS[2]) - rmp(CUTS[3]) + rmp(CUTS[4]);
  const act = (el, vv, c) => { el.style.transform = 'scale(' + (.9 + .22 * vv) + ')'; el.style.boxShadow = '0 0 ' + (40 * vv) + 'px ' + (10 * vv) + 'px ' + c + 'aa'; };
  act(hud.a, clamp(aA), COL.petrole); act(hud.b, clamp(aB), COL.ambre);
  /* impulsion qui part de celui qui parle vers l'autre, juste après chaque changement */
  let dotOp = 0, dotX = 0;
  [2.6].concat(CUTS.slice(0, 5)).forEach((c, i) => {
    const k = (t - c) / .6;
    if (k >= 0 && k <= 1) {
      const from = (i % 2 === 0) ? 'A' : 'B';          // A parle d'abord, puis B...
      const kk = eio3(k);
      const x0 = 304, x1 = 776;
      dotX = from === 'A' ? lerp(x0, x1, kk) : lerp(x1, x0, kk); dotOp = Math.sin(Math.PI * k) ;
    }
  });
  hud.dot.style.left = (dotX - 15) + 'px'; hud.dot.style.top = '1437px'; hud.dot.style.opacity = dotOp * hudA;

  /* S4 : trois titres (11–15 s) */
  titleCards.forEach(({ c, i }) => {
    const t0 = 11.25 + i * .75;
    const k = P(t, t0, t0 + .55, eob), out = P(t, 14.72, 15.02, ei3);
    c.style.opacity = clamp(k * 2.2) * (1 - out);
    c.style.transform = 'translateX(' + (260 * (1 - k) + 140 * out) + 'px) scale(' + (1 - .04 * out) + ')';
  });

  /* S5 : écran final (15–20 s) */
  const fa = P(t, 14.95, 15.7, eob);
  const A = fin.pa.g.style, B = fin.pb.g.style;
  A.left = '270px'; A.top = (232 + (1 - fa) * 120 + Math.sin(t * 1.6) * 4) + 'px'; B.left = '560px'; B.top = (256 + (1 - fa) * 120 - Math.sin(t * 1.6) * 4) + 'px';
  A.transform = 'rotate(-5deg) scale(' + (.7 + .3 * fa) + ')'; B.transform = 'rotate(5deg) scale(' + (.7 + .3 * fa) + ')';
  A.opacity = B.opacity = clamp(fa * 2);
  showText(fin.t1, t, 15.1, 99, .4, 0, 30); showText(fin.t2, t, 15.35, 99, .4, 0, 30); showText(fin.t3, t, 15.6, 99, .4, 0, 30);
  showText(fin.t4, t, 15.85, 99, .45, 0, 40); showText(fin.t5, t, 16.1, 99, .4, 0, 30); showText(fin.t6, t, 16.35, 99, .4, 0, 24);
}
window.renderAt = renderAt; window.init = init; window.DUREE = DUREE;
