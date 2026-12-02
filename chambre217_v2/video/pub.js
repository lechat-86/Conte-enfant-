/* Chambre 217 — pub verticale 1080 x 1920, 21 s : « Ton partenaire a l'indice qui te manque ».
   Direction artistique : bleu nuit, doré, touches bordeaux. Tout est fonction de t (rendu image par image). */
const W = 1080, H = 1920, DUREE = 21;
const G = { gold: '#dcb65a', goldL: '#f4dd96', goldD: '#a67f2a', bord: '#7d1f35', bordL: '#b02c4a', ivoire: '#f6efdf', nuit: '#0a1430' };
const GOLDTXT = 'linear-gradient(180deg,#f8e6a6,#d9ae4c 55%,#a97f2a)';
let stage, bg, S = {}, T = {}, K = {};

const PH = { w: 380, h: 810 }, PHA = { x: 130, y: 590 }, PHB = { x: 550, y: 590 };
const CTR = { x: 540, y: 995 };                               // centre de l'action

/* ============ décor ============ */
function buildBgPub() {
  mk('', stage, { position: 'absolute', inset: 0, background: 'radial-gradient(120% 85% at 50% 24%, #1a2c55 0%, #0c1a38 52%, #050a19 100%)' });
  const fan = mk('', stage, { position: 'absolute', inset: 0, opacity: .5 });
  let svg = '<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1920" viewBox="0 0 1080 1920">';
  for (let i = 0; i <= 26; i++) { const a = Math.PI * (.12 + .76 * i / 26); svg += '<line x1="540" y1="2020" x2="' + (540 + 2400 * Math.cos(a)) + '" y2="' + (2020 - 2400 * Math.sin(a)) + '" stroke="#dcb65a" stroke-opacity=".10" stroke-width="2"/>'; }
  for (let r = 380; r <= 1500; r += 190) svg += '<circle cx="540" cy="2020" r="' + r + '" fill="none" stroke="#dcb65a" stroke-opacity=".09" stroke-width="2"/>';
  svg += '</svg>'; fan.innerHTML = svg;
  const lg = mk('', stage, { position: 'absolute', left: '-300px', top: '420px', width: '900px', height: '900px', background: 'radial-gradient(closest-side, rgba(220,182,90,.55), rgba(220,182,90,0))', filter: 'blur(6px)' });
  const lb = mk('', stage, { position: 'absolute', left: '500px', top: '1000px', width: '900px', height: '900px', background: 'radial-gradient(closest-side, rgba(176,44,74,.5), rgba(176,44,74,0))', filter: 'blur(6px)' });
  mk('', stage, { position: 'absolute', left: 0, right: 0, bottom: 0, height: '420px', background: 'linear-gradient(0deg, rgba(125,31,53,.45), rgba(125,31,53,0))' });
  const frame = mk('', stage, { position: 'absolute', inset: 0 });
  frame.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1920"><rect x="34" y="34" width="1012" height="1852" rx="26" fill="none" stroke="#dcb65a" stroke-opacity=".38" stroke-width="2"/><rect x="48" y="48" width="984" height="1824" rx="18" fill="none" stroke="#dcb65a" stroke-opacity=".18" stroke-width="1.5"/></svg>';
  const dust = []; let s = 7;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 34; i++) { const sz = 3 + rnd() * 8; dust.push({ x: rnd() * 1080, y: rnd() * 1920, v: 14 + rnd() * 30, sz, ph: rnd() * 6.28, el: mk('', stage, { position: 'absolute', width: sz + 'px', height: sz + 'px', borderRadius: '50%', background: 'radial-gradient(circle, rgba(250,225,150,.95), rgba(250,225,150,0))' }) }); }
  mk('', stage, { position: 'absolute', inset: 0, background: 'repeating-linear-gradient(0deg, rgba(255,255,255,.03) 0 1px, rgba(0,0,0,0) 1px 4px)' });
  mk('', stage, { position: 'absolute', inset: 0, background: 'radial-gradient(130% 100% at 50% 45%, rgba(0,0,0,0) 52%, rgba(0,0,0,.6) 100%)' });
  const grain = mk('', stage, { position: 'absolute', inset: 0, backgroundImage: 'url(' + makeGrain() + ')', backgroundSize: '256px', opacity: .07, mixBlendMode: 'overlay' });
  return {
    update(t) {
      const hall = P(t, 12.8, 13.4) * (1 - P(t, 16.9, 17.3));
      lg.style.opacity = .75 + .2 * Math.sin(t * 1.3) + .25 * hall; lb.style.opacity = .8 + .15 * Math.sin(t * 1.1 + 1.7);
      dust.forEach(d => { const y = ((d.y - t * d.v) % 1980 + 1980) % 1980 - 30; d.el.style.left = (d.x + 12 * Math.sin(t * .7 + d.ph)) + 'px'; d.el.style.top = y + 'px'; d.el.style.opacity = .2 + .35 * (.5 + .5 * Math.sin(t * 2 + d.ph)); });
      const f = Math.floor(t * 30); grain.style.backgroundPosition = ((f * 37) % 256) + 'px ' + ((f * 91) % 256) + 'px';
    }
  };
}

/* ============ téléphone (écran = papier ou page réelle d'un PDF) ============ */
function phone(parent, left, top, paper) {
  const g = mk('phone', parent, { position: 'absolute', left: left + 'px', top: top + 'px', width: PH.w + 'px', height: PH.h + 'px', transformOrigin: (CTR.x - left) + 'px ' + (CTR.y - top) + 'px' });
  mk('', g, { position: 'absolute', inset: 0, borderRadius: '58px', background: 'linear-gradient(160deg,#252c3f,#080b14)', border: '3px solid ' + G.gold, boxShadow: '0 0 60px rgba(220,182,90,.38), 0 26px 60px rgba(0,0,0,.6)' });
  const sw = PH.w - 28, sh = PH.h - 28;
  const scr = mk('', g, { position: 'absolute', left: '14px', top: '14px', width: sw + 'px', height: sh + 'px', borderRadius: '44px', overflow: 'hidden', background: paper ? 'linear-gradient(180deg,#f7f0de,#e9dfc4)' : '#fff' });
  if (paper) scr.style.backgroundImage = 'repeating-linear-gradient(180deg, rgba(120,95,40,.0) 0 41px, rgba(120,95,40,.12) 41px 43px), linear-gradient(180deg,#f7f0de,#e9dfc4)';
  mk('', g, { position: 'absolute', left: (PH.w / 2 - 52) + 'px', top: '22px', width: '104px', height: '24px', borderRadius: '20px', background: '#05070d' });
  mk('', g, { position: 'absolute', left: '14px', top: '14px', width: sw + 'px', height: sh + 'px', borderRadius: '44px', background: 'linear-gradient(120deg, rgba(255,255,255,.13), rgba(255,255,255,0) 36%)', pointerEvents: 'none' });
  return { g, scr, sw, sh, left, top, layers: {} };
}
function pageLayer(ph, name) { if (!ph.layers[name]) ph.layers[name] = mkImg(ph.scr, name); return ph.layers[name]; }
function setPage(ph, name, crop, op) { const im = pageLayer(ph, name); place(im, crop, ph.sw, ph.sh); im.style.opacity = op; }
function camTransform(ph, scale, dx, dy, extra) { ph.g.style.transform = 'translate(' + dx + 'px,' + dy + 'px) scale(' + scale + ')' + (extra || ''); }

/* ============ étiquette Joueur A / B ============ */
function chip(parent, label, bg, fg, side) {
  const pos = side === 'l' ? { left: '0px' } : side === 'r' ? { right: '0px' } : { left: '50%' };
  const c = mk('imp', parent, Object.assign({ position: 'absolute', top: '-62px', transform: side ? 'none' : 'translateX(-50%)', padding: '8px 30px 9px', borderRadius: '40px', background: bg, color: fg, fontFamily: 'Inter, sans-serif', fontWeight: 800, fontSize: '34px', letterSpacing: '.1em', textTransform: 'uppercase', whiteSpace: 'nowrap', boxShadow: '0 6px 18px rgba(0,0,0,.45)', border: '2px solid ' + G.gold, opacity: 0 }, pos));
  c.textContent = label; return c;
}

/* ============ objets (SVG) ============ */
function svgBillet() {
  return '<svg xmlns="http://www.w3.org/2000/svg" width="500" height="326" viewBox="0 0 460 300"><defs><linearGradient id="bp" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fcf6e6"/><stop offset="1" stop-color="#e6d9ba"/></linearGradient></defs>' +
    '<rect x="2" y="2" width="456" height="296" rx="18" fill="url(#bp)" stroke="#b79a52" stroke-width="3"/>' +
    '<circle cx="2" cy="150" r="22" fill="#0f1c3d"/><circle cx="458" cy="150" r="22" fill="#0f1c3d"/>' +
    '<line x1="132" y1="16" x2="132" y2="284" stroke="#b79a52" stroke-width="3" stroke-dasharray="7 8"/>' +
    [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(i => '<rect x="' + (26 + i * 8.5) + '" y="196" width="' + (i % 3 === 0 ? 5 : 3) + '" height="62" fill="#5a4a22"/>').join('') +
    '<text x="66" y="66" text-anchor="middle" font-family="Inter" font-weight="700" font-size="17" fill="#6a5524" letter-spacing="2">N° 217</text>' +
    '<text x="66" y="150" text-anchor="middle" font-family="Inter" font-weight="800" font-size="19" fill="#6a5524" letter-spacing="3" transform="rotate(-90 66 130)">VALABLE UNE FOIS</text>' +
    '<text x="162" y="62" font-family="Inter" font-weight="800" font-size="18" fill="#7d1f35" letter-spacing="4">BILLET DE CONTRÔLE</text>' +
    '<text x="158" y="168" font-family="Bitstream Charter, Georgia, serif" font-weight="700" font-size="104" fill="#7d1f35">23:14</text>' +
    '<text x="162" y="214" font-family="Inter" font-weight="700" font-size="20" fill="#5a4a22" letter-spacing="3">ÉTAGE 2</text>' +
    '<g transform="rotate(-14 366 226)"><circle cx="366" cy="226" r="46" fill="none" stroke="#7d1f35" stroke-width="5" stroke-opacity=".75"/><circle cx="366" cy="226" r="37" fill="none" stroke="#7d1f35" stroke-width="2" stroke-opacity=".75"/><text x="366" y="233" text-anchor="middle" font-family="Inter" font-weight="800" font-size="16" fill="#7d1f35" fill-opacity=".8" letter-spacing="1">CONTRÔLE</text></g></svg>';
}
function svgCassette() {
  return '<svg xmlns="http://www.w3.org/2000/svg" width="500" height="326" viewBox="0 0 460 300"><defs><linearGradient id="cb" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2b3145"/><stop offset="1" stop-color="#12151f"/></linearGradient><linearGradient id="gs" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#a67f2a"/><stop offset=".5" stop-color="#f4dd96"/><stop offset="1" stop-color="#a67f2a"/></linearGradient></defs>' +
    '<rect x="6" y="6" width="448" height="288" rx="22" fill="url(#cb)" stroke="#dcb65a" stroke-width="3"/>' +
    '<rect x="34" y="30" width="392" height="138" rx="10" fill="#f6efdf"/><rect x="34" y="30" width="392" height="16" fill="url(#gs)"/><rect x="34" y="152" width="392" height="16" fill="#7d1f35"/>' +
    '<text x="230" y="92" text-anchor="middle" font-family="Bitstream Charter, Georgia, serif" font-weight="700" font-size="30" fill="#7d1f35">BANDE ORIGINALE</text>' +
    '<line x1="70" y1="106" x2="390" y2="106" stroke="#5a4a22" stroke-width="1.5"/><line x1="70" y1="126" x2="390" y2="126" stroke="#5a4a22" stroke-width="1.5"/>' +
    '<text x="230" y="123" text-anchor="middle" font-family="Inter" font-weight="700" font-size="16" fill="#5a4a22" letter-spacing="3">SALLE D’ÉCOUTE · FACE A</text>' +
    '<path d="M92 190 H368 L392 270 H68 Z" fill="#0b0e17" stroke="#dcb65a" stroke-width="2"/>' +
    '<g id="reelL"><circle cx="150" cy="232" r="34" fill="#f1ead8"/><circle cx="150" cy="232" r="10" fill="#0b0e17"/>' + [0, 60, 120, 180, 240, 300].map(a => '<line x1="150" y1="232" x2="' + (150 + 30 * Math.cos(a * Math.PI / 180)) + '" y2="' + (232 + 30 * Math.sin(a * Math.PI / 180)) + '" stroke="#0b0e17" stroke-width="5"/>').join('') + '</g>' +
    '<g id="reelR"><circle cx="310" cy="232" r="34" fill="#f1ead8"/><circle cx="310" cy="232" r="10" fill="#0b0e17"/>' + [0, 60, 120, 180, 240, 300].map(a => '<line x1="310" y1="232" x2="' + (310 + 30 * Math.cos(a * Math.PI / 180)) + '" y2="' + (232 + 30 * Math.sin(a * Math.PI / 180)) + '" stroke="#0b0e17" stroke-width="5"/>').join('') + '</g>' +
    '<circle cx="24" cy="24" r="6" fill="#dcb65a"/><circle cx="436" cy="24" r="6" fill="#dcb65a"/><circle cx="24" cy="276" r="6" fill="#dcb65a"/><circle cx="436" cy="276" r="6" fill="#dcb65a"/></svg>';
}
function svgSceau() {
  let pts = ''; const N = 60; for (let i = 0; i < N; i++) { const a = 2 * Math.PI * i / N; const r = 84 + 7 * Math.sin(a * 5 + .6) + 4 * Math.sin(a * 11 + 2.1) + 3 * Math.cos(a * 3); pts += (i ? 'L' : 'M') + (230 + r * Math.cos(a)).toFixed(1) + ' ' + (166 + r * Math.sin(a)).toFixed(1); }
  pts += 'Z';
  return '<svg xmlns="http://www.w3.org/2000/svg" width="500" height="326" viewBox="0 0 460 300"><defs><linearGradient id="ep" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fbf4e2"/><stop offset="1" stop-color="#e4d7b6"/></linearGradient><radialGradient id="wx" cx=".38" cy=".32" r=".8"><stop offset="0" stop-color="#cf3a5b"/><stop offset=".55" stop-color="#8e2139"/><stop offset="1" stop-color="#4c1020"/></radialGradient></defs>' +
    '<rect x="22" y="30" width="416" height="246" rx="10" fill="url(#ep)" stroke="#b79a52" stroke-width="3"/>' +
    '<path d="M22 34 L230 168 L438 34" fill="none" stroke="#b79a52" stroke-width="3"/><path d="M22 274 L190 150 M438 274 L270 150" fill="none" stroke="#c9b27a" stroke-width="2"/>' +
    '<path d="' + pts + '" fill="url(#wx)" stroke="#3c0b18" stroke-width="2"/><circle cx="230" cy="166" r="62" fill="none" stroke="#e86a86" stroke-opacity=".55" stroke-width="3"/><circle cx="230" cy="166" r="52" fill="none" stroke="#3c0b18" stroke-opacity=".5" stroke-width="2"/>' +
    '<text x="230" y="186" text-anchor="middle" font-family="Bitstream Charter, Georgia, serif" font-weight="700" font-size="58" fill="#5d1226" stroke="#e86a86" stroke-opacity=".5" stroke-width="1.2">217</text>' +
    '<path d="M168 130 Q196 104 236 100" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="6" stroke-linecap="round"/></svg>';
}
function svgKey() {
  return '<svg xmlns="http://www.w3.org/2000/svg" width="360" height="780" viewBox="0 0 360 780"><defs><linearGradient id="kg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f8e6a6"/><stop offset=".5" stop-color="#d9ae4c"/><stop offset="1" stop-color="#8f6a22"/></linearGradient><linearGradient id="kl" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#b02c4a"/><stop offset="1" stop-color="#5a1426"/></linearGradient></defs>' +
    '<line x1="180" y1="-60" x2="180" y2="78" stroke="url(#kg)" stroke-width="7" stroke-dasharray="14 5"/><circle cx="180" cy="100" r="26" fill="none" stroke="url(#kg)" stroke-width="9"/>' +
    '<rect x="62" y="126" width="236" height="350" rx="118" fill="url(#kl)" stroke="url(#kg)" stroke-width="8"/><rect x="82" y="146" width="196" height="310" rx="100" fill="none" stroke="#f4dd96" stroke-opacity=".55" stroke-width="3" stroke-dasharray="10 8"/>' +
    '<text x="180" y="226" text-anchor="middle" font-family="Inter" font-weight="800" font-size="28" fill="#f4dd96" letter-spacing="6">CHAMBRE</text>' +
    '<text x="180" y="372" text-anchor="middle" font-family="Bitstream Charter, Georgia, serif" font-weight="700" font-size="150" fill="url(#kg)" stroke="#6a4a12" stroke-width="2">217</text>' +
    '<circle cx="180" cy="446" r="12" fill="#2a0a14" stroke="url(#kg)" stroke-width="4"/>' +
    '<circle cx="180" cy="500" r="22" fill="none" stroke="url(#kg)" stroke-width="8"/>' +
    '<circle cx="180" cy="566" r="46" fill="none" stroke="url(#kg)" stroke-width="18"/><circle cx="180" cy="566" r="16" fill="none" stroke="url(#kg)" stroke-width="7"/>' +
    '<rect x="171" y="610" width="18" height="150" rx="6" fill="url(#kg)"/><path d="M189 700 H224 V716 H206 V732 H224 V748 H189 Z" fill="url(#kg)"/></svg>';
}

/* ============ construction ============ */
async function init() {
  await loadImages(['a01_pa', 'a01_pb', 'plan', 'dep', 'verdict']);
  await document.fonts.ready;
  stage = document.getElementById('stage');
  bg = buildBgPub();

  /* S1–S2 : deux téléphones avec papier + deux indices inventés (cartes) */
  S.p1 = phone(stage, PHA.x, PHA.y, true); S.p2 = phone(stage, PHB.x, PHB.y, true);
  const clue = (html, bgc) => { const c = mk('imp', stage, { position: 'absolute', width: '330px', height: '262px', left: '-165px', top: '-131px', borderRadius: '24px', background: bgc || 'linear-gradient(160deg,#fbf5e4,#eadfc2)', border: '3px solid ' + G.gold, boxShadow: '0 22px 50px rgba(0,0,0,.55), 0 0 40px rgba(220,182,90,.3)', display: 'flex', alignItems: 'center', justifyContent: 'center', textAlign: 'center', fontFamily: 'Inter, sans-serif', fontWeight: 800, fontSize: '47px', lineHeight: 1.12, color: '#0f1c3d', opacity: 0 }); c.innerHTML = '<div>' + html + '</div>'; return c; };
  S.cA = clue('Le billet<br>indique<br><span style="color:' + G.bord + '">23&nbsp;h&nbsp;14</span>');
  S.cB = clue('Le dernier<br>départ était<br>à <span style="color:' + G.bord + '">23&nbsp;h&nbsp;10</span>');
  S.chA = chip(S.cA, 'Joueur A', G.gold, '#1a1405', 'l'); S.chB = chip(S.cB, 'Joueur B', G.bord, G.ivoire, 'r');
  S.neq = mk('imp', stage, { position: 'absolute', left: (CTR.x - 40) + 'px', top: (CTR.y - 40) + 'px', width: '80px', height: '80px', borderRadius: '50%', background: G.bord, border: '3px solid ' + G.gold, color: G.goldL, fontFamily: 'Inter', fontWeight: 800, fontSize: '50px', display: 'flex', alignItems: 'center', justifyContent: 'center', opacity: 0, boxShadow: '0 0 36px rgba(176,44,74,.8)' });
  S.neq.textContent = '≠';
  S.demo = mk('imp', stage, { position: 'absolute', left: '50%', top: '1430px', transform: 'translateX(-50%)', padding: '7px 24px 8px', border: '2px solid rgba(246,239,223,.55)', borderRadius: '30px', fontFamily: 'Inter', fontWeight: 600, fontSize: '28px', letterSpacing: '.06em', color: 'rgba(246,239,223,.92)', background: 'rgba(8,14,32,.55)', whiteSpace: 'nowrap', opacity: 0 });
  S.demo.textContent = 'Scène de démonstration';
  S.ring = mk('', stage, { position: 'absolute', borderRadius: '50%', border: '5px solid ' + G.goldL, opacity: 0, boxShadow: '0 0 40px rgba(244,221,150,.9)' });
  S.sparks = []; for (let i = 0; i < 14; i++) S.sparks.push(mk('', stage, { position: 'absolute', width: '10px', height: '10px', borderRadius: '50%', background: G.goldL, boxShadow: '0 0 16px 4px rgba(244,221,150,.9)', opacity: 0 }));

  /* S3 : vrais dossiers A et B sur téléphone */
  S.r1 = phone(stage, PHA.x, PHA.y, false); S.r2 = phone(stage, PHB.x, PHB.y, false);
  [[S.r1, 'a01_pa', 'plan'], [S.r2, 'a01_pb', 'dep']].forEach(([p, n1, n2]) => { pageLayer(p, n1); p.veil = mk('', p.scr, { position: 'absolute', inset: 0, background: '#fff', opacity: 0 }); pageLayer(p, n2); });
  S.rc1 = chip(S.r1.g, 'Joueur A', G.gold, '#1a1405'); S.rc2 = chip(S.r2.g, 'Joueur B', G.bord, G.ivoire);
  S.orbs = []; for (let i = 0; i < 12; i++) S.orbs.push(mk('', stage, { position: 'absolute', width: '26px', height: '26px', borderRadius: '50%', background: 'radial-gradient(circle,#fff6d0,rgba(244,221,150,.0) 70%)', opacity: 0 }));
  S.thread = mk('', stage, { position: 'absolute', inset: 0, opacity: 0 });
  S.thread.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1920"><path id="thr" d="M 330 980 Q 540 720 750 980" fill="none" stroke="#f4dd96" stroke-width="9" stroke-linecap="round" style="filter:drop-shadow(0 0 12px #dcb65a)"/></svg>';
  S.thrLen = document.getElementById('thr').getTotalLength();
  S.node = mk('', stage, { position: 'absolute', width: '64px', height: '64px', left: (CTR.x - 32) + 'px', top: '820px', borderRadius: '50%', background: 'radial-gradient(circle,#fff6d0,#dcb65a 55%,rgba(220,182,90,0) 72%)', opacity: 0 });
  S.vcard = mk('', stage, { position: 'absolute', left: '110px', top: '600px', width: '860px', height: (860 * 1011 / 1194) + 'px', borderRadius: '26px', overflow: 'hidden', background: '#e8e8ee', border: '4px solid ' + G.gold, boxShadow: '0 30px 70px rgba(0,0,0,.6), 0 0 50px rgba(220,182,90,.35)', opacity: 0 });
  const vi = mkImg(S.vcard, 'verdict'); vi.style.width = '852px'; vi.style.height = 'auto'; vi.style.left = 0; vi.style.top = 0;
  S.seal = mk('', stage, { position: 'absolute', width: '210px', height: '210px', left: '735px', top: '545px', opacity: 0 });
  S.seal.innerHTML = svgSceau().replace('width="500" height="326" viewBox="0 0 460 300"', 'width="210" height="210" viewBox="130 70 200 200"').replace(/<rect x="22".*?<path d="M22 274[^>]*>/s, '');

  /* S4 : objets (billet, cassette, sceau) sur médaillons dorés */
  S.objs = [
    { svg: svgBillet(), cap: 'Le billet de 23 h 14', rot: -7 },
    { svg: svgCassette(), cap: 'La bande effacée', rot: 5 },
    { svg: svgSceau(), cap: 'Le sceau de la verrière', rot: -4 },
  ].map(o => {
    const m = mk('', stage, { position: 'absolute', width: '640px', height: '640px', left: '220px', top: '600px', opacity: 0 });
    mk('', m, { position: 'absolute', inset: 0, borderRadius: '50%', background: 'radial-gradient(circle at 50% 38%, #1e3262, #0c1632 70%)', border: '8px solid transparent', backgroundClip: 'padding-box', boxShadow: '0 0 0 6px #dcb65a, 0 0 70px rgba(220,182,90,.45), inset 0 0 90px rgba(0,0,0,.6)' });
    const holder = mk('', m, { position: 'absolute', left: '70px', top: '157px', width: '500px', height: '326px', transform: 'rotate(' + o.rot + 'deg)', filter: 'drop-shadow(0 24px 30px rgba(0,0,0,.6))' });
    holder.innerHTML = o.svg;
    const cap = mk('imp', stage, { position: 'absolute', left: '140px', width: '800px', top: '1265px', textAlign: 'center', fontFamily: "'Bitstream Charter',Georgia,serif", fontWeight: 700, fontSize: '52px', color: G.goldL, opacity: 0, textShadow: '0 3px 16px rgba(0,0,0,.6)' });
    cap.textContent = o.cap;
    return { m, cap };
  });

  /* S5 : clé 217 + titre */
  S.keyWrap = mk('', stage, { position: 'absolute', left: '360px', top: '250px', width: '360px', height: '780px', transformOrigin: '180px 0px', transform: 'scale(.9)', opacity: 0 });
  S.keyWrap.innerHTML = svgKey();
  S.glints = []; for (let i = 0; i < 4; i++) { const g = mk('', stage, { position: 'absolute', width: '46px', height: '46px', opacity: 0 }); g.innerHTML = '<svg width="46" height="46" viewBox="-23 -23 46 46"><path d="M0 -22 L4 -4 L22 0 L4 4 L0 22 L-4 4 L-22 0 L-4 -4Z" fill="#fff6d0"/></svg>'; S.glints.push(g); }

  /* textes */
  const Hs = { left: '140px', width: '800px', top: '270px', height: '230px', display: 'flex', flexDirection: 'column', justifyContent: 'center', textAlign: 'center', fontSize: '80px' };
  T.s1 = buildText(stage, Hs, 'Quelque chose<br><span style="color:' + G.goldL + '">cloche…</span>');
  T.s2 = buildText(stage, Object.assign({}, Hs, { fontSize: '72px' }), 'Chacun a une <span style="color:' + G.goldL + '">partie</span><br>de l’histoire.');
  T.b1 = buildText(stage, Hs, '<span style="color:' + G.goldL + '">Échangez</span> vos<br>indices.');
  T.b2 = buildText(stage, Hs, '<span style="color:' + G.goldL + '">Recoupez</span> vos<br>versions.');
  T.b3 = buildText(stage, Hs, '<span style="color:' + G.goldL + '">Rendez</span> votre<br>verdict.');
  T.o1 = buildText(stage, Hs, '<span style="color:' + G.goldL + '">3 enquêtes</span><br>à résoudre à deux');
  T.o2 = buildText(stage, Object.assign({}, Hs, { fontSize: '66px' }), '<span style="color:' + G.goldL + '">10 PDF couleur</span><br><span style="font-size:64px;line-height:.9;color:' + G.gold + '">•</span><br>Jouable sur téléphone');
  const E = { position: 'absolute', left: '140px', width: '800px', textAlign: 'center' };
  T.title = buildText(stage, Object.assign({}, E, { top: '1010px', fontFamily: "'Bitstream Charter',Georgia,serif", fontWeight: 700, fontSize: '132px', letterSpacing: '-.02em', color: 'transparent', backgroundImage: GOLDTXT, webkitBackgroundClip: 'text', backgroundClip: 'text', textShadow: 'none', lineHeight: 1.1 }), 'Chambre 217');
  T.title.style.webkitBackgroundClip = 'text';
  T.sell = buildText(stage, Object.assign({}, E, { top: '1190px', fontSize: '50px', fontWeight: 700 }), 'Retrouvez Chambre 217 sur Etsy');
  T.shop = buildText(stage, Object.assign({}, E, { top: '1285px' }), '<span style="display:inline-block;padding:10px 40px 12px;border-radius:60px;background:' + 'linear-gradient(180deg,#f4dd96,#d4a84a)' + ';color:#2a1a05;font-size:56px;box-shadow:0 10px 30px rgba(0,0,0,.45), 0 0 40px rgba(220,182,90,.45)">FeuilleVolanteCie</span>');
  window.__ready = true;
}

/* ============ rendu à l'instant t ============ */
function carousel(t) {                          // position (0, 1, 2) du défilement des objets
  const stops = [[13.0, -1], [13.62, 0], [14.55, 0], [14.98, 1], [15.7, 1], [16.12, 2], [17.2, 2]];
  for (let i = 0; i < stops.length - 1; i++) { const [a, pa] = stops[i], [b, pb] = stops[i + 1]; if (t >= a && t <= b) return pa + (pb - pa) * (pa === pb ? 0 : eio3((t - a) / (b - a))); }
  return t < 13 ? -1 : 2;
}

function renderAt(t) {
  bg.update(t);

  /* ---- S1 (0–3) + S2 (3–7) : indices inventés ---- */
  const recede = P(t, 3.7, 5.2, eio3), pOut = P(t, 6.62, 6.88);
  const pop = k => 1 + .02 * Math.sin(t * 2 + k);
  [[S.p1, -1], [S.p2, 1]].forEach(([p, d]) => {
    p.g.style.opacity = (1 - .68 * recede) * (1 - pOut);
    camTransform(p, lerp(1, .9, recede) * (t < .5 ? lerp(.965, 1, P(t, 0, .5)) : 1), d * 70 * recede, 8 * recede, '');
  });
  const cin = k => .55 + .45 * P(t, 0, .45 + k * .1, eob);
  const mv = P(t, 3.7, 5.25, eio3);
  const ax = lerp(320, 375, mv), bx = lerp(740, 705, mv), cy = lerp(995, 915, mv), sc = lerp(1, 1.14, mv);
  const breathe = t > 5.25 ? 1 + .012 * Math.sin((t - 5.25) * 3) : 1;
  const cardOp = pOut ? 1 - pOut : 1;
  [[S.cA, ax, -2, 0], [S.cB, bx, 2, 1]].forEach(([c, x, r, k]) => {
    const i = cin(k);
    c.style.left = (x - 165) + 'px'; c.style.top = (cy - 131) + 'px';
    c.style.opacity = cardOp * (t < 7.2 ? 1 : 0);
    c.style.transform = 'rotate(' + (r * (1 - mv)) + 'deg) scale(' + (sc * breathe * (.86 + .14 * (i - .55) / .45)) + ')';
  });
  const chIn = P(t, 3.0, 3.4, eob) * cardOp;
  S.chA.style.opacity = S.chB.style.opacity = clamp(chIn * 2);
  S.chA.style.transform = S.chB.style.transform = 'scale(' + (.7 + .3 * chIn) + ')';
  S.neq.style.opacity = P(t, 1.3, 1.7) * (1 - P(t, 3.45, 3.9)) * (1 + .0);
  S.neq.style.transform = 'scale(' + (1 + .08 * Math.sin(t * 6)) + ')';
  S.demo.style.opacity = P(t, 0, .3) * (1 - P(t, 6.62, 6.88));
  // « clac » quand les deux indices se rejoignent
  const jk = (t - 5.25) / .65;
  if (jk >= 0 && jk <= 1) {
    const e = eo3(jk), d = 60 + 460 * e;
    S.ring.style.opacity = 1 - jk; S.ring.style.width = S.ring.style.height = d + 'px'; S.ring.style.left = (540 - d / 2) + 'px'; S.ring.style.top = (cy - d / 2) + 'px';
    S.sparks.forEach((s, i) => { const a = 2 * Math.PI * i / S.sparks.length; const r = 90 + 230 * e * (.7 + .3 * ((i * 7) % 5) / 4); s.style.left = (540 + r * Math.cos(a) - 5) + 'px'; s.style.top = (cy + r * Math.sin(a) - 5) + 'px'; s.style.opacity = (1 - jk); });
  } else { S.ring.style.opacity = 0; S.sparks.forEach(s => (s.style.opacity = 0)); }

  /* ---- S3 (7–13) : vrais dossiers couleur ---- */
  const rIn = P(t, 6.86, 7.4, eob), rOut = P(t, 12.85, 13.1);
  const cam = 1 + .03 * clamp((t - 7) / 4) + .07 * P(t, 9.0, 11.0, eio3);
  const dim = P(t, 11.0, 11.4, eio3);
  [[S.r1, 'a01_pa', 'plan', -1], [S.r2, 'a01_pb', 'dep', 1]].forEach(([p, n1, n2, d]) => {
    p.g.style.opacity = clamp(rIn * 2) * (1 - rOut) * (1 - .65 * dim);
    camTransform(p, cam * (1 - .08 * dim), d * 0, (1 - rIn) * 170 + (-16 * P(t, 9, 11)), '');
    const sw = p.sw, sh = p.sh;
    const pg1 = cropFull(n1, 1);
    const c2 = n2 === 'plan' ? (() => { const im = IMG.plan; return zoomCrop({ x: im.naturalWidth * .50, y: im.naturalHeight * .18, w: im.naturalWidth * .50, h: im.naturalHeight * .74 }, 1 + .10 * clamp((t - 9) / 2), .5, .5); })()
      : (() => { const im = IMG.dep; const hh = im.naturalWidth * sh / sw; return { x: 0, y: -hh * .075, w: im.naturalWidth, h: hh }; })();
    const x2 = P(t, 9.0, 9.45, eio3);
    setPage(p, n1, pg1, 1);
    p.veil.style.opacity = x2;
    setPage(p, n2, c2, x2);
  });
  S.rc1.style.opacity = S.rc2.style.opacity = clamp(rIn * 2) * (1 - rOut) * (1 - .65 * dim);
  S.rc1.style.transform = S.rc2.style.transform = 'translateX(-50%)';
  // échange : deux orbes dorées qui vont et viennent entre les téléphones (7,3–9,0)
  S.orbs.forEach((o, i) => {
    const lead = i < 6, k = i % 6, tt = t - k * .045;
    const u = lead ? P(tt, 7.45, 8.25, eio3) : P(tt, 8.1, 8.9, eio3);
    const x = lead ? lerp(330, 750, u) : lerp(750, 330, u), y = 1030 - 120 * Math.sin(Math.PI * u) * (lead ? 1 : -1);
    o.style.left = (x - 13) + 'px'; o.style.top = (y - 13) + 'px';
    const on = (lead ? tt > 7.45 && tt < 8.25 : tt > 8.1 && tt < 8.9) ? 1 : 0;
    o.style.opacity = on * (1 - k * .14); o.style.transform = 'scale(' + (1.4 - k * .12) + ')';
  });
  // recoupement : fil doré entre les deux écrans (9,3–10,3) et étincelle au milieu
  const th = P(t, 9.3, 10.2, eio3);
  document.getElementById('thr').style.strokeDasharray = S.thrLen + ' ' + S.thrLen; document.getElementById('thr').style.strokeDashoffset = S.thrLen * (1 - th);
  S.thread.style.opacity = th * (1 - P(t, 10.85, 11.2));
  const nd = P(t, 10.15, 10.5, eob);
  S.node.style.opacity = nd * (1 - P(t, 10.9, 11.2)); S.node.style.transform = 'scale(' + (.4 + .6 * nd + .1 * Math.sin(t * 9)) + ')';
  // verdict : carte réelle « Votre verdict » + sceau de cire
  const vk = P(t, 11.15, 11.7, eob), vo = P(t, 12.85, 13.1);
  S.vcard.style.opacity = clamp(vk * 2) * (1 - vo); S.vcard.style.transform = 'scale(' + (.86 + .14 * vk) + ')';
  S.vcard.style.top = (CTR.y - (860 * 1011 / 1194) / 2 + 10) + 'px';
  const sk = P(t, 12.15, 12.45, eob), shake = t > 12.15 && t < 12.5 ? Math.sin((t - 12.15) * 70) * 3 * (1 - (t - 12.15) / .35) : 0;
  S.seal.style.opacity = clamp(sk * 3) * (1 - vo);
  S.seal.style.transform = 'scale(' + (1.7 - .7 * sk) + ') rotate(' + (-12 + shake) + 'deg)';

  /* ---- S4 (13–17) : objets d'hôtel ---- */
  const pos = carousel(t), hallOn = P(t, 12.95, 13.25) * (1 - P(t, 16.8, 17.2));
  S.objs.forEach((o, k) => {
    const dx = (k - pos) * 760, near = clamp(1 - Math.abs(k - pos));
    o.m.style.opacity = hallOn * clamp(1.15 - Math.abs(k - pos));
    o.m.style.transform = 'translateX(' + dx + 'px) scale(' + (.78 + .22 * near) + ') rotate(' + ((k - pos) * 6) + 'deg)';
    o.cap.style.opacity = hallOn * clamp(near * 1.6 - .5);
    o.cap.style.transform = 'translateY(' + ((1 - near) * 18) + 'px)';
  });
  const spin = t * 55;
  const rl = document.getElementById('reelL'), rr = document.getElementById('reelR');
  if (rl) { rl.setAttribute('transform', 'rotate(' + spin + ' 150 232)'); rr.setAttribute('transform', 'rotate(' + spin * 1.15 + ' 310 232)'); }

  /* ---- S5 (17–21) : la clé 217 ---- */
  const kk = P(t, 16.9, 17.6, eob), ang = 8 * Math.sin((t - 17.0) * 3.0) * Math.exp(-.45 * Math.max(0, t - 17.0));
  S.keyWrap.style.opacity = clamp(kk * 2.5);
  S.keyWrap.style.transform = 'translateY(' + ((1 - kk) * -240) + 'px) rotate(' + ang + 'deg) scale(.9)';
  S.glints.forEach((g, i) => {
    const t0 = 17.7 + i * .55, u = (t - t0) / .7, pts = [[455, 610], [625, 500], [510, 800], [595, 720]][i];
    g.style.left = (pts[0] - 23) + 'px'; g.style.top = (pts[1] - 23) + 'px';
    g.style.opacity = u >= 0 && u <= 1 ? Math.sin(Math.PI * u) : 0; g.style.transform = 'scale(' + (.5 + .8 * Math.sin(Math.PI * Math.min(1, Math.max(0, u)))) + ') rotate(' + (u * 60) + 'deg)';
  });

  /* ---- textes ---- */
  showText(T.s1, t, .5, 3.0, .35); showText(T.s2, t, 3.2, 7.0, .35);
  showText(T.b1, t, 7.05, 9.0, .3); showText(T.b2, t, 9.05, 11.0, .3); showText(T.b3, t, 11.05, 13.0, .3);
  showText(T.o1, t, 13.05, 14.95, .25, .12); showText(T.o2, t, 14.95, 16.85, .25, .12);
  showText(T.title, t, 17.1, 99, .4, 0, 30); showText(T.sell, t, 17.4, 99, .4, 0, 24); showText(T.shop, t, 17.7, 99, .4, 0, 24);
}
window.renderAt = renderAt; window.init = init; window.DUREE = DUREE;
