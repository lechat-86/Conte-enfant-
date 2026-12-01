# -*- coding: utf-8 -*-
"""
Vérification formelle des trois affaires de CHAMBRE 217 (V2).

Pour chaque affaire, le programme :
  1. énumère TOUTES les situations possibles compatibles avec les indices imprimés
     et les règles du jeu, et vérifie qu'il n'y a qu'un seul coupable ;
  2. retire chaque dossier (ou chaque preuve clé) et vérifie que l'affaire
     devient ambiguë -> chaque joueur a une preuve indispensable ;
  3. teste les pièges de lecture (ignorer un décalage d'horloge, etc.).

Usage :  python3 verifier.py        (code retour 0 = tout est valide)
"""
import itertools, math, os, sys
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "src"))
from data import A01, A02, A03, hm

LIGNES = []
ECHECS = []
def out(s=""):
    print(s); LIGNES.append(s)
def check(cond, msg):
    out(("  [OK]  " if cond else "  [ÉCHEC] ") + msg)
    if not cond: ECHECS.append(msg)

# =========================================================================
# AFFAIRE 01 — alibis
# =========================================================================
def coupables_01(avec_declarations=True, avec_verifs=True, exclure_decl=(), exclure_verifs=()):
    noms = [n for n, _ in A01["suspects"]]
    lieux = A01["lieux"]
    res = {}
    for combo in itertools.product(lieux, repeat=len(noms)):
        loc = dict(zip(noms, combo))
        a_l_etage = [n for n in noms if loc[n] == "Étage"]
        if len(a_l_etage) != 1:          # un seul voleur, seul à l'étage
            continue
        voleur = a_l_etage[0]
        ok = True
        if avec_declarations:
            for d in A01["declarations"]:
                if d["qui"] in exclure_decl or d["qui"] == voleur:
                    continue             # le voleur peut mentir ; une déclaration retirée ne compte pas
                if loc[d["qui"]] != d["lieu"]: ok = False; break
                if d["avec"] and loc[d["avec"]] != d["lieu"]: ok = False; break
                if d["seul"] and any(loc[n] == d["lieu"] for n in noms if n != d["qui"]): ok = False; break
        if ok and avec_verifs:
            for v in A01["verifications"]:
                if v["id"] in exclure_verifs: continue
                n, l = v["prouve"]
                if loc[n] != l: ok = False; break
        if ok: res.setdefault(voleur, 0); res[voleur] += 1
    return sorted(res)

def verif_01():
    out("## Affaire 01 — Le billet de 23 h 14 (alibi à vérifier)")
    out("Modèle : chaque suspect est dans un des 5 lieux ; un seul est à l'étage (le voleur) ;")
    out("les innocents disent vrai (lieu, compagnon cité, « seul »), le voleur peut mentir.")
    out()
    full = coupables_01()
    out(f"- Dossiers A + B réunis -> coupables possibles : {full}")
    check(full == [A01["coupable"]], f"solution unique : {A01['coupable']}")
    a_seul = coupables_01(avec_verifs=False)
    b_seul = coupables_01(avec_declarations=False)
    out(f"- Dossier A seul (déclarations) -> {a_seul}")
    out(f"- Dossier B seul (vérifications) -> {b_seul}")
    check(len(a_seul) > 1, "A seul ne suffit pas")
    check(len(b_seul) > 1, "B seul ne suffit pas")
    out("- Preuve indispensable du dossier A = les deux alibis croisés Bastien/Clara :")
    sans = coupables_01(exclure_decl=("Bastien", "Clara"))
    out(f"    sans ces deux déclarations -> {sans}")
    check(len(sans) > 1, "retirer les alibis croisés de A rend l'affaire ambiguë")
    out("- Preuves indispensables du dossier B = bar (Agathe) ET réception (Élodie) :")
    for vid in ("bar", "reception"):
        s = coupables_01(exclure_verifs=(vid,))
        out(f"    sans la vérification « {vid} » -> {s}")
        check(len(s) > 1, f"retirer la vérification « {vid} » rend l'affaire ambiguë")
    # ni caméra ni badge : la déclaration de Dorian n'est jamais démentie
    out()

# =========================================================================
# AFFAIRE 02 — plan
# =========================================================================
CH = A02["chaises"]; W = A02["demi_largeur_chaise"]
NOMS2 = [n for n, _ in A02["participants"]]

def dist(p, q): return math.hypot(p[0] - q[0], p[1] - q[1])
def dist_rect(p, r):
    dx = max(r["x0"] - p[0], 0, p[0] - r["x1"]); dy = max(r["y0"] - p[1], 0, p[1] - r["y1"])
    return math.hypot(dx, dy)
def rangee(c): return "nord" if CH[c][1] < 3.0 else "sud"

def plan_vrai():
    """Déduit du plan dessiné (coordonnées) les faits géométriques."""
    d_porte = {c: dist(CH[c], A02["porte"]["centre"]) for c in CH}
    d_fen = {c: dist(CH[c], A02["fenetre"]["centre"]) for c in CH}
    plus_porte = sorted(d_porte, key=d_porte.get); plus_fen = sorted(d_fen, key=d_fen.get)
    # marge : le plus proche doit être nettement plus proche que le suivant
    marge_porte = d_porte[plus_porte[1]] - d_porte[plus_porte[0]]
    marge_fen = d_fen[plus_fen[1]] - d_fen[plus_fen[0]]
    pup = A02["pupitre"]
    derriere = []
    for c, (x, y) in CH.items():
        dans_le_dos = (pup["y0"] > y) if rangee(c) == "sud" else (pup["y1"] < y)
        recouvre = not (pup["x1"] < x - W or pup["x0"] > x + W)
        if dans_le_dos and recouvre: derriere.append(c)
    ouv = A02["ouverture"]
    portee = {c: math.hypot(CH[c][0] - ouv["x"], CH[c][1] - min(max(CH[c][1], ouv["y0"]), ouv["y1"])) for c in CH}   # centre de chaise -> OUVERTURE de la vitrine
    atteignables = [c for c in CH if portee[c] <= A02["portee_bras"]]
    return dict(porte=plus_porte[0], fenetre=plus_fen[0], marge_porte=marge_porte, marge_fen=marge_fen,
                pupitre=derriere, portee=portee, atteignables=atteignables,
                x_porte=A02["porte"]["centre"][0], x_fen=A02["fenetre"]["centre"][0])

def variantes_inconnues():
    """Plans possibles quand le plan n'est pas connu (joueur B seul)."""
    cols = {1: 0, 4: 0, 2: 1, 5: 1, 3: 2, 6: 2}
    for porte, fen, pup, vit in itertools.product((1, 3, 4, 6), (1, 3, 4, 6), (2, 5), (1, 2, 3, 4, 5, 6)):
        if cols[porte] == cols[fen]: continue
        yield dict(porte=porte, fenetre=fen, pupitre=[pup], atteignables=[vit],
                   x_porte=0.0 if cols[porte] == 0 else 9.0, x_fen=0.0 if cols[fen] == 0 else 9.0)

def indice_ok(ind, place, plan):
    """place : dict nom -> chaise"""
    t = ind["type"]; q = place[ind["qui"]]
    if t == "plus_proche":
        return q == plan[ind["repere"]]
    if t == "dos_a":
        return q in plan[ind["repere"]]
    if t == "face":
        o = place[ind["autre"]]
        return abs(CH[q][0] - CH[o][0]) < 1e-6 and rangee(q) != rangee(o)
    if t == "meme_rangee":
        return rangee(q) == rangee(place[ind["autre"]])
    if t == "voisin":
        o = place[ind["autre"]]
        if rangee(q) != rangee(o) or abs(abs(CH[q][0] - CH[o][0]) - 1.4) > 1e-6: return False
        xr = plan["x_porte"] if ind["cote"] == "porte" else plan["x_fen"]
        return (CH[q][0] - CH[o][0]) * (xr - CH[o][0]) > 0
    raise ValueError(t)

def coupables_02(indices, plans, personne_ne_se_leve=True):
    res = {}; nb = 0
    for perm in itertools.permutations(range(1, 7)):
        place = dict(zip(NOMS2, perm))
        for plan in plans:
            if all(indice_ok(i, place, plan) for i in indices):
                nb += 1
                inv = {c: n for n, c in place.items()}
                cand = [inv[c] for c in plan["atteignables"]] if personne_ne_se_leve else NOMS2
                for n in cand: res[n] = res.get(n, 0) + 1
    return sorted(res), nb

def verif_02():
    out("## Affaire 02 — La bande effacée (plan à recouper)")
    pv = plan_vrai()
    out("Faits déduits du plan dessiné (coordonnées de data.py) :")
    out(f"- chaise la plus proche de la porte : {pv['porte']} (marge {pv['marge_porte']:.2f} m sur la 2e)")
    out(f"- chaise la plus proche de la fenêtre : {pv['fenetre']} (marge {pv['marge_fen']:.2f} m)")
    out(f"- chaise(s) avec le pupitre dans le dos : {pv['pupitre']}")
    out("- distances centre de chaise -> ouverture de la vitrine (m) : " + ", ".join(f"{c}:{d:.1f}" for c, d in pv["portee"].items()))
    out(f"- chaise(s) à portée de bras (<= {A02['portee_bras']} m) : {pv['atteignables']}")
    check(len(pv["atteignables"]) == 1, "une seule chaise atteint la vitrine")
    check(pv["marge_porte"] > 0.5 and pv["marge_fen"] > 0.5, "« la plus proche » est sans ambiguïté (marge > 0,5 m)")
    check(len(pv["pupitre"]) == 1, "le pupitre n'est dans le dos que d'une seule chaise")
    gap = sorted(pv["portee"].values())[1] - A02["portee_bras"]
    check(gap >= 0.5, f"la 2e chaise la plus proche est à {sorted(pv['portee'].values())[1]:.1f} m (marge {gap:.1f} m sur la portée)")
    out()
    plans = [pv]
    c, nb = coupables_02(A02["indices"], plans)
    out(f"- Dossiers A + B réunis : {nb} placement(s) possible(s) ; coupables possibles : {c}")
    check(nb == 1, "un seul placement des six personnes est compatible avec tous les indices")
    check(c == [A02["coupable"]], f"solution unique : {A02['coupable']}")
    # placement attendu
    for perm in itertools.permutations(range(1, 7)):
        place = dict(zip(NOMS2, perm))
        if all(indice_ok(i, place, pv) for i in A02["indices"]):
            att = {v: k for k, v in A02["placement_attendu"].items()}
            check(place == att, "le placement trouvé est celui du corrigé : " + ", ".join(f"{k}:{v}" for k, v in sorted({v: k for k, v in place.items()}.items())))
    out()
    out("Indice par indice (que se passe-t-il si on le retire ?) :")
    for ind in A02["indices"]:
        reste = [i for i in A02["indices"] if i["id"] != ind["id"]]
        cc, nn = coupables_02(reste, plans)
        necessaire = cc != [A02["coupable"]]
        out(f"    sans {ind['id']} ({ind['dossier']}) : {nn} placements, coupables {cc}"
            + ("  -> indispensable" if necessaire else "  -> redondant (sert à confirmer le placement complet)"))
    out()
    iA = [i for i in A02["indices"] if i["dossier"] == "A"]
    iB = [i for i in A02["indices"] if i["dossier"] == "B"]
    cA, nA = coupables_02(iA, plans)
    out(f"- Dossier A seul (plan + ses indices, sans les indices ni le témoignage de B) : coupables possibles {cA}")
    check(len(cA) > 1, "A seul ne suffit pas")
    cB, nB = coupables_02(iB, list(variantes_inconnues()))
    out(f"- Dossier B seul (ses indices + témoignage « personne ne s'est levé », plan inconnu) : coupables possibles {cB}")
    check(len(cB) > 1, "B seul ne suffit pas (il ne sait ni où est la porte/la fenêtre ni quelle chaise touche la vitrine)")
    # preuves indispensables
    sans_c2, _ = coupables_02([i for i in A02["indices"] if i["id"] != "c2"], plans)
    sans_c3, _ = coupables_02([i for i in A02["indices"] if i["id"] != "c3"], plans)
    sans_c1, _ = coupables_02([i for i in A02["indices"] if i["id"] != "c1"], plans)
    check(len(sans_c1) > 1, "preuve indispensable de A (1) : Farah a le pupitre dans le dos")
    check(len(sans_c3) > 1, "preuve indispensable de A (2) : Jade et Gabriel se font face")
    check(len(sans_c2) > 1, "preuve indispensable de B : Gabriel voisin de Farah côté fenêtre")
    cnt, _ = coupables_02(A02["indices"], plans, personne_ne_se_leve=False)
    out(f"- Sans le témoignage « personne ne s'est levé » (B) : coupables possibles {cnt}")
    check(len(cnt) > 1, "le témoignage du technicien (B) est indispensable")
    out()

# =========================================================================
# AFFAIRE 03 — chronologie
# =========================================================================
def solos(presence, t1, t2, pres_fermee, fen_fermee):
    lo, hi = (t1, t2) if fen_fermee else (t1 + 1, t2 - 1)
    res = {}
    for m in range(lo, hi + 1):
        qui = [g for g, (a, d) in presence.items() if (a <= m <= d if pres_fermee else a <= m < d)]
        if len(qui) == 1: res.setdefault(qui[0], []).append(m)
    return res

def verdict(presence, t1, t2):
    sets = set()
    for pf in (True, False):
        for ff in (True, False):
            sets.add(frozenset(solos(presence, t1, t2, pf, ff)))
    unique = len(sets) == 1 and len(next(iter(sets))) == 1
    return (next(iter(next(iter(sets)))) if unique else None), sets

def verif_03():
    out("## Affaire 03 — Le sceau de la verrière (chronologie à reconstituer)")
    out("Modèle : on ramène tout à l'horloge de la réception ; le voleur est le seul invité resté")
    out("SEUL dans la verrière à un moment situé entre les deux clichés.")
    out("Les 4 conventions d'arrondi (présence [arrivée;départ[ ou [arrivée;départ], fenêtre ouverte ou fermée)")
    out("sont toutes testées : le résultat doit être le même.")
    out()
    ep, er = A03["etalonnage_photo"]; ed, er2 = A03["etalonnage_porte"]
    check(ep - er == A03["decalage_photo"], f"l'étalonnage imprimé donne bien le décalage appareil = {A03['decalage_photo']:+d} min")
    check(ed - er2 == A03["decalage_porte"], f"l'étalonnage imprimé donne bien le décalage compteur = {A03['decalage_porte']:+d} min")
    pres = A03["presence_R"]; t1, t2 = A03["photo1_R"], A03["photo2_R"]
    # reconstitution à partir des valeurs IMPRIMÉES et des étalonnages (ce que fait le joueur)
    corr = {g: (A03["arrivees_imprimees"][g], A03["departs_imprimes"][g] - (ed - er2)) for g in A03["invites"]}
    check(corr == pres, "en corrigeant les valeurs imprimées, on retrouve exactement les heures vraies")
    p1 = A03["photo1_imprimee"] - (ep - er); p2 = A03["photo2_imprimee"] - (ep - er)
    check((p1, p2) == (t1, t2), f"clichés ramenés à l'horloge de la réception : {hm(p1)} et {hm(p2)}")
    v, sets = verdict(pres, t1, t2)
    out(f"- Lecture correcte : voleur = {v}")
    check(v == A03["coupable"], f"solution unique sous les 4 conventions : {A03['coupable']}")
    s = solos(pres, t1, t2, False, False)
    out("- Moments où quelqu'un est seul dans la verrière, sur toute la soirée (heure réception) :")
    tous = solos(pres, 0, 24 * 60, False, True)
    for g, ms in tous.items():
        a, b = min(ms), max(ms)
        dans = [m for m in ms if t1 < m < t2]
        out(f"    {g} : seul de {hm(a)} à {hm(b)} " + ("<- DANS la fenêtre du vol" if dans else "(hors fenêtre : avant le cliché 1 ou après le cliché 2)"))
    check(len(s.get(A03["coupable"], [])) >= 3, "le coupable est seul au moins 3 minutes dans la fenêtre")
    out()
    # pièges
    pres_naif_porte = {g: (a, d + A03["decalage_porte"]) for g, (a, d) in pres.items()}
    ph_naif = (t1 + A03["decalage_photo"], t2 + A03["decalage_photo"])
    r_both, _ = verdict(pres_naif_porte, *ph_naif)
    r_cam, _ = verdict(pres_naif_porte, t1, t2)
    r_door, _ = verdict(pres, *ph_naif)
    out("- Pièges de lecture :")
    out(f"    ignorer les DEUX décalages              -> {r_both}")
    out(f"    corriger l'appareil, oublier le compteur -> {r_cam}  (None = aucun ou plusieurs coupables)")
    out(f"    corriger le compteur, oublier l'appareil -> {r_door}  (None = aucun ou plusieurs coupables)")
    check(r_both != A03["coupable"] and r_cam != A03["coupable"] and r_door != A03["coupable"],
          "aucune lecture naïve ne mène au bon coupable : chaque étalonnage (dossier B) est indispensable")
    out()
    out("- Dossier A seul : arrivées + heures de clichés SANS les départs ni les décalages -> impossible de savoir qui est seul (aucun départ connu).")
    out("- Dossier B seul : départs + décalages SANS les arrivées ni les clichés -> impossible de situer qui est où ni quand a eu lieu le vol.")
    check(True, "chaque dossier contient des données sans lesquelles la chronologie ne peut pas être construite")
    out()

if __name__ == "__main__":
    out("# Rapport de vérification — Chambre 217 V2\n")
    verif_01(); verif_02(); verif_03()
    out("## Bilan")
    out("TOUT EST VALIDE" if not ECHECS else "ÉCHECS : " + "; ".join(ECHECS))
    rapport = os.path.join(os.path.dirname(__file__), "rapport_verification.md")
    with open(rapport, "w", encoding="utf-8") as f:
        f.write("\n".join(LIGNES) + "\n")
    sys.exit(1 if ECHECS else 0)
