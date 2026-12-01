# -*- coding: utf-8 -*-
"""Figures SVG générées à partir de data.py (le plan imprimé = le plan vérifié)."""
import math
from data import A02, A03, hm

FONT = "Inter, 'Liberation Sans', sans-serif"
INK, MUTE, LINE, TINT = "#1b1b1b", "#5a5a5a", "#b9b9b9", "#eeece7"


def _rect_dist_point(p, r):
    cx = min(max(p[0], r["x0"]), r["x1"]); cy = min(max(p[1], r["y0"]), r["y1"])
    return (cx, cy), math.hypot(p[0] - cx, p[1] - cy)


def dist_ouverture(p, ouv):
    """Distance du point p (centre de chaise) à l'ouverture de la vitrine (segment vertical)."""
    cy = min(max(p[1], ouv["y0"]), ouv["y1"])
    return math.hypot(p[0] - ouv["x"], p[1] - cy)


def plan_svg(placement=None, surligne=None, cotes=False, largeur_mm=170):
    """Plan de la salle d'écoute. placement={chaise: nom} pour le corrigé."""
    S = 18.0          # px par mètre (viewBox) -> on laisse le SVG se redimensionner
    S = 20.0
    pad = 34; padt = 14
    W, H = A02["pieces"]["largeur"], A02["pieces"]["hauteur"]
    vw, vh = W * S + 2 * pad, H * S + padt + 44
    X = lambda x: pad + x * S
    Y = lambda y: padt + y * S
    o = []
    o.append(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {vw:.0f} {vh:.0f}" width="{largeur_mm}mm" '
             f'font-family="{FONT}" role="img" aria-label="Plan de la salle d’écoute">')
    # sol
    o.append(f'<rect x="{X(0)}" y="{Y(0)}" width="{W*S}" height="{H*S}" fill="#fff"/>')
    # table
    t = A02["table"]
    o.append(f'<rect x="{X(t["x0"])}" y="{Y(t["y0"])}" width="{(t["x1"]-t["x0"])*S}" height="{(t["y1"]-t["y0"])*S}" rx="6" fill="{TINT}" stroke="{MUTE}" stroke-width="1.2"/>')
    o.append(f'<text x="{X((t["x0"]+t["x1"])/2)}" y="{Y((t["y0"]+t["y1"])/2)+4}" text-anchor="middle" font-size="9.5" fill="{MUTE}" letter-spacing="1.5">TABLE</text>')
    # murs (traits épais) avec ouvertures
    wall = 4
    po, fe = A02["porte"], A02["fenetre"]
    segs = [
        (X(0), Y(0), X(W), Y(0)),                                    # nord
        (X(0), Y(H), X(W), Y(H)),                                    # sud
        (X(0), Y(0), X(0), Y(po["y0"])), (X(0), Y(po["y1"]), X(0), Y(H)),   # ouest avec porte
        (X(W), Y(0), X(W), Y(fe["y0"])), (X(W), Y(fe["y1"]), X(W), Y(H)),   # est avec fenêtre
    ]
    for (a, b, c, d) in segs:
        o.append(f'<line x1="{a}" y1="{b}" x2="{c}" y2="{d}" stroke="{INK}" stroke-width="{wall}" stroke-linecap="square"/>')
    # porte : battant + arc
    py0, py1 = Y(po["y0"]), Y(po["y1"]); L = py1 - py0
    o.append(f'<line x1="{X(0)}" y1="{py0}" x2="{X(0)+L}" y2="{py0}" stroke="{INK}" stroke-width="1.6"/>')
    o.append(f'<path d="M {X(0)+L} {py0} A {L} {L} 0 0 1 {X(0)} {py1}" fill="none" stroke="{MUTE}" stroke-width="1" stroke-dasharray="3 3"/>')
    o.append(f'<text x="{X(0)-8}" y="{(py0+py1)/2}" font-size="9.5" font-weight="700" text-anchor="middle" fill="{INK}" '
             f'transform="rotate(-90 {X(0)-8} {(py0+py1)/2})" letter-spacing="1.5">PORTE</text>')
    # fenêtre : triple trait
    fy0, fy1 = Y(fe["y0"]), Y(fe["y1"])
    for dx in (-3, 0, 3):
        o.append(f'<line x1="{X(W)+dx}" y1="{fy0}" x2="{X(W)+dx}" y2="{fy1}" stroke="{INK}" stroke-width="1.2"/>')
    o.append(f'<text x="{X(W)+16}" y="{(fy0+fy1)/2}" font-size="9.5" font-weight="700" text-anchor="middle" fill="{INK}" '
             f'transform="rotate(90 {X(W)+16} {(fy0+fy1)/2})" letter-spacing="1.5">FENÊTRE</text>')
    # pupitre
    p = A02["pupitre"]
    o.append(f'<rect x="{X(p["x0"])}" y="{Y(p["y0"])}" width="{(p["x1"]-p["x0"])*S}" height="{(p["y1"]-p["y0"])*S}" fill="#d9d6cf" stroke="{INK}" stroke-width="1.4"/>')
    o.append(f'<text x="{X((p["x0"]+p["x1"])/2)}" y="{Y(p["y0"])-6}" text-anchor="middle" font-size="9" font-weight="700" fill="{INK}" letter-spacing="1">PUPITRE</text>')
    # vitrine (ouverture côté table = trait épais face ouest)
    v = A02["vitrine"]
    o.append(f'<rect x="{X(v["x0"])}" y="{Y(v["y0"])}" width="{(v["x1"]-v["x0"])*S}" height="{(v["y1"]-v["y0"])*S}" fill="#d9d6cf" stroke="{INK}" stroke-width="1.4"/>')
    o.append(f'<line x1="{X(v["x0"])}" y1="{Y(v["y0"])+3}" x2="{X(v["x0"])}" y2="{Y(v["y1"])-3}" stroke="{INK}" stroke-width="3.2"/>')
    o.append(f'<text x="{X((v["x0"]+v["x1"])/2)}" y="{Y(v["y0"])-6}" text-anchor="middle" font-size="9" font-weight="700" fill="{INK}" letter-spacing="1">VITRINE</text>')
    # chaises
    w = A02["demi_largeur_chaise"]
    for c, (cx, cy) in A02["chaises"].items():
        nord = cy < 3.0
        gx, gy = X(cx - w), Y(cy - w)
        fill = "#fff"
        if surligne == c: fill = "#1b1b1b"
        o.append(f'<rect x="{gx}" y="{gy}" width="{2*w*S}" height="{2*w*S}" rx="5" fill="{fill}" stroke="{INK}" stroke-width="1.6"/>')
        # dossier de la chaise (côté mur)
        by = gy if nord else gy + 2 * w * S
        o.append(f'<line x1="{gx}" y1="{by}" x2="{gx+2*w*S}" y2="{by}" stroke="{INK}" stroke-width="4.5" stroke-linecap="round"/>')
        col = "#fff" if surligne == c else INK
        o.append(f'<text x="{X(cx)}" y="{Y(cy)+5}" text-anchor="middle" font-size="14" font-weight="700" fill="{col}">{c}</text>')
        if placement:
            ny = Y(cy) - (w * S + 7) if nord else Y(cy) + (w * S + 14)
            o.append(f'<text x="{X(cx)}" y="{ny}" text-anchor="middle" font-size="10.5" font-weight="700" fill="{INK}">{placement[c]}</text>')
    # cotes éventuelles (corrigé) : chaise 3 -> vitrine
    if cotes:
        for c in (3, 2, 6):
            pt, d = _rect_dist_point(A02["chaises"][c], v)
            cx, cy = A02["chaises"][c]
            o.append(f'<line x1="{X(cx)}" y1="{Y(cy)}" x2="{X(pt[0])}" y2="{Y(pt[1])}" stroke="{INK}" stroke-width="1" stroke-dasharray="4 3"/>')
            mx, my = (cx + pt[0]) / 2, (cy + pt[1]) / 2
            o.append(f'<text x="{X(mx)+4}" y="{Y(my)-4}" font-size="9" fill="{INK}" font-weight="700">{d:.1f} m</text>'.replace(".", ","))
    # échelle + nord
    sx, sy = X(0), Y(H) + 20
    o.append(f'<line x1="{sx}" y1="{sy}" x2="{sx+S*2}" y2="{sy}" stroke="{INK}" stroke-width="1.6"/>')
    for k in (0, 1, 2):
        o.append(f'<line x1="{sx+S*k}" y1="{sy-3}" x2="{sx+S*k}" y2="{sy+3}" stroke="{INK}" stroke-width="1.2"/>')
    o.append(f'<text x="{sx+S*2+6}" y="{sy+3.5}" font-size="9" fill="{MUTE}">2 m</text>')
    nx, ny = X(W) - 16, Y(H) + 20
    o.append(f'<path d="M {nx} {ny+8} L {nx} {ny-8} M {nx-4} {ny-3} L {nx} {ny-8} L {nx+4} {ny-3}" stroke="{INK}" stroke-width="1.4" fill="none"/>')
    o.append(f'<text x="{nx+9}" y="{ny+3}" font-size="9.5" font-weight="700" fill="{INK}">N</text>')
    o.append('</svg>')
    return "".join(o)


def croquis_vierge_svg(largeur_mm=120):
    """Table + 6 chaises numérotées, SANS aucun repère de salle (page neutre)."""
    vw, vh = 300, 170
    xs = {1: 70, 2: 150, 3: 230, 4: 70, 5: 150, 6: 230}
    o = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {vw} {vh}" width="{largeur_mm}mm" font-family="{FONT}">']
    o.append(f'<rect x="38" y="62" width="224" height="46" rx="7" fill="{TINT}" stroke="{MUTE}" stroke-width="1.2"/>')
    for c, x in xs.items():
        nord = c <= 3
        y = 22 if nord else 118
        o.append(f'<rect x="{x-16}" y="{y}" width="32" height="32" rx="5" fill="#fff" stroke="{INK}" stroke-width="1.6"/>')
        by = y if nord else y + 32
        o.append(f'<line x1="{x-16}" y1="{by}" x2="{x+16}" y2="{by}" stroke="{INK}" stroke-width="4.5" stroke-linecap="round"/>')
        o.append(f'<text x="{x}" y="{y+22}" text-anchor="middle" font-size="16" font-weight="700" fill="{INK}">{c}</text>')
    o.append('</svg>')
    return "".join(o)


def paravent_svg(largeur_mm=150):
    """Vue de dessus : le livre ouvert à plat, la feuille dressée entre les deux joueurs."""
    vw, vh = 640, 200
    o = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {vw} {vh}" width="{largeur_mm}mm" font-family="{FONT}">']
    o.append(f'<defs><marker id="ar" markerWidth="8" markerHeight="8" refX="6" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" fill="{INK}"/></marker></defs>')
    # pages à plat (neutres)
    o.append(f'<rect x="190" y="42" width="130" height="118" fill="#fff" stroke="{MUTE}" stroke-width="1.5"/>')
    o.append(f'<rect x="320" y="42" width="130" height="118" fill="#fff" stroke="{MUTE}" stroke-width="1.5"/>')
    o.append(f'<text x="255" y="148" text-anchor="middle" font-size="11" fill="{MUTE}">page neutre</text>')
    o.append(f'<text x="385" y="148" text-anchor="middle" font-size="11" fill="{MUTE}">page neutre</text>')
    # feuille dressée
    o.append(f'<line x1="320" y1="26" x2="320" y2="174" stroke="{INK}" stroke-width="6" stroke-linecap="round"/>')
    o.append(f'<text x="320" y="16" text-anchor="middle" font-size="12" font-weight="700" fill="{INK}">feuille dressée = paravent</text>')
    # joueur B (gauche) -> verso
    o.append(f'<circle cx="52" cy="100" r="26" fill="#fff" stroke="{INK}" stroke-width="2"/>')
    o.append(f'<text x="52" y="108" text-anchor="middle" font-size="22" font-weight="700" fill="{INK}">B</text>')
    o.append(f'<line x1="86" y1="100" x2="308" y2="100" stroke="{INK}" stroke-width="1.5" stroke-dasharray="5 4" marker-end="url(#ar)"/>')
    o.append(f'<text x="128" y="86" text-anchor="middle" font-size="11.5" font-weight="700" fill="{INK}">lit le verso : dossier B</text>')
    # joueur A (droite) -> recto
    o.append(f'<circle cx="588" cy="100" r="26" fill="{INK}"/>')
    o.append(f'<text x="588" y="108" text-anchor="middle" font-size="22" font-weight="700" fill="#fff">A</text>')
    o.append(f'<line x1="554" y1="100" x2="332" y2="100" stroke="{INK}" stroke-width="1.5" stroke-dasharray="5 4" marker-end="url(#ar)"/>')
    o.append(f'<text x="512" y="86" text-anchor="middle" font-size="11.5" font-weight="700" fill="{INK}">lit le recto : dossier A</text>')
    o.append(f'<text x="320" y="194" text-anchor="middle" font-size="10.5" fill="{MUTE}">Vue de dessus : le livre est posé à plat, ouvert sur la page du dossier A (page de droite).</text>')
    o.append('</svg>')
    return "".join(o)


def timeline_svg(largeur_mm=170):
    """Frise du corrigé 03 : présences vraies (horloge réception), fenêtre du vol, moments de solitude."""
    t0, t1 = 21 * 60 + 46, 22 * 60 + 14
    L, R, T = 62, 14, 34
    rowh = 30
    n = len(A03["invites"])
    vw = 640; vh = T + rowh * n + 46
    sx = lambda m: L + (m - t0) * (vw - L - R) / (t1 - t0)
    o = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {vw} {vh}" width="{largeur_mm}mm" font-family="{FONT}">']
    p1, p2 = A03["photo1_R"], A03["photo2_R"]
    # fenêtre du vol
    o.append(f'<rect x="{sx(p1)}" y="{T-8}" width="{sx(p2)-sx(p1)}" height="{rowh*n+14}" fill="#ddd9d0" opacity="0.75"/>')
    o.append(f'<line x1="{sx(p1)}" y1="{T-14}" x2="{sx(p1)}" y2="{T+rowh*n+8}" stroke="{INK}" stroke-width="1.5" stroke-dasharray="4 3"/>')
    o.append(f'<line x1="{sx(p2)}" y1="{T-14}" x2="{sx(p2)}" y2="{T+rowh*n+8}" stroke="{INK}" stroke-width="1.5" stroke-dasharray="4 3"/>')
    o.append(f'<text x="{sx(p1)}" y="{T-18}" text-anchor="middle" font-size="9.5" font-weight="700" fill="{INK}">{hm(p1)} · lettre là</text>')
    o.append(f'<text x="{sx(p2)}" y="{T-18}" text-anchor="middle" font-size="9.5" font-weight="700" fill="{INK}">{hm(p2)} · lettre partie</text>')
    pres = A03["presence_R"]
    for i, g in enumerate(A03["invites"]):
        y = T + i * rowh
        a, d = pres[g]
        o.append(f'<text x="{L-8}" y="{y+13}" text-anchor="end" font-size="11" font-weight="700" fill="{INK}">{g}</text>')
        o.append(f'<line x1="{sx(t0)}" y1="{y+9}" x2="{sx(t1)}" y2="{y+9}" stroke="#e2e0da" stroke-width="1"/>')
        o.append(f'<rect x="{sx(a)}" y="{y+2}" width="{sx(d)-sx(a)}" height="14" rx="2" fill="#a6a39b"/>')
        # moments de solitude
        for m in range(a, d):
            qui = [h for h, (aa, dd) in pres.items() if aa <= m < dd]
            if len(qui) == 1:
                o.append(f'<rect x="{sx(m)}" y="{y+2}" width="{sx(m+1)-sx(m)}" height="14" fill="{INK}"/>')
    # axe
    ya = T + rowh * n + 14
    for m in range(t0, t1 + 1):
        if m % 2 == 0:
            major = m % 4 == 0
            o.append(f'<line x1="{sx(m)}" y1="{ya}" x2="{sx(m)}" y2="{ya+(6 if major else 3)}" stroke="{INK}" stroke-width="1"/>')
            if major:
                o.append(f'<text x="{sx(m)}" y="{ya+18}" text-anchor="middle" font-size="9" fill="{MUTE}">{m//60}:{m%60:02d}</text>')
    o.append(f'<line x1="{sx(t0)}" y1="{ya}" x2="{sx(t1)}" y2="{ya}" stroke="{INK}" stroke-width="1"/>')
    o.append('</svg>')
    return "".join(o)


def schema_noms_svg(placement, surligne=3, largeur_mm=150):
    """Schéma lisible du corrigé 02 : table, chaises, noms et repères de la salle."""
    vw, vh = 560, 290
    xs = {1: 190, 2: 290, 3: 390, 4: 190, 5: 290, 6: 390}
    yN, yS = 92, 196
    o = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {vw} {vh}" width="{largeur_mm}mm" font-family="{FONT}">']
    o.append(f'<rect x="150" y="116" width="280" height="56" rx="8" fill="{TINT}" stroke="{MUTE}" stroke-width="1.3"/>')
    o.append(f'<text x="290" y="149" text-anchor="middle" font-size="11" fill="{MUTE}" letter-spacing="2">TABLE</text>')
    for c, x in xs.items():
        nord = c <= 3
        y = yN if nord else yS
        fill = INK if c == surligne else "#fff"; col = "#fff" if c == surligne else INK
        o.append(f'<rect x="{x-17}" y="{y-14}" width="34" height="34" rx="6" fill="{fill}" stroke="{INK}" stroke-width="1.8"/>')
        by = y - 14 if nord else y + 20
        o.append(f'<line x1="{x-17}" y1="{by}" x2="{x+17}" y2="{by}" stroke="{INK}" stroke-width="5" stroke-linecap="round"/>')
        o.append(f'<text x="{x}" y="{y+9}" text-anchor="middle" font-size="17" font-weight="700" fill="{col}">{c}</text>')
        ny = y - 26 if nord else y + 42
        o.append(f'<text x="{x}" y="{ny}" text-anchor="middle" font-size="14" font-weight="700" fill="{INK}">{placement[c]}</text>')
    # repères
    o.append(f'<text x="38" y="{yN+4}" font-size="11" font-weight="700" fill="{INK}" letter-spacing="1.5">PORTE</text>')
    o.append(f'<path d="M 24 {yN-14} L 24 {yN+22}" stroke="{INK}" stroke-width="5"/>')
    o.append(f'<text x="536" y="{yS+4}" text-anchor="end" font-size="11" font-weight="700" fill="{INK}" letter-spacing="1.5">FENÊTRE</text>')
    for dx in (-3, 0, 3):
        o.append(f'<line x1="{548+dx}" y1="{yS-18}" x2="{548+dx}" y2="{yS+22}" stroke="{INK}" stroke-width="1.3"/>')
    o.append(f'<rect x="446" y="{yN-22}" width="52" height="48" fill="#d9d6cf" stroke="{INK}" stroke-width="1.5"/>')
    o.append(f'<line x1="446" y1="{yN-18}" x2="446" y2="{yN+22}" stroke="{INK}" stroke-width="4"/>')
    o.append(f'<text x="472" y="{yN-28}" text-anchor="middle" font-size="10" font-weight="700" fill="{INK}" letter-spacing="1">VITRINE</text>')
    o.append(f'<rect x="248" y="262" width="84" height="20" fill="#d9d6cf" stroke="{INK}" stroke-width="1.5"/>')
    o.append(f'<text x="290" y="276" text-anchor="middle" font-size="10" font-weight="700" fill="{INK}" letter-spacing="1">PUPITRE</text>')
    o.append('</svg>')
    return "".join(o)
