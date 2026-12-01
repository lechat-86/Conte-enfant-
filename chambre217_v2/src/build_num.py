# -*- coding: utf-8 -*-
"""
Version NUMÉRIQUE (V2.1) : 10 PDF lisibles sur iPhone + un ZIP.

    python3 build_num.py

Sorties dans ../sorties_num/ :
    00_Commencer_ici.pdf
    Affaire_0N_<titre>/Affaire_0N_Joueur_A.pdf | _Joueur_B.pdf | _Solution.pdf   (N = 1..3)
    Chambre217_V2.1_numerique.zip

Les énigmes viennent de data.py (inchangées : la vérification de verifier.py reste valable).
Chaque dossier joueur ne contient que le contexte commun + les indices de son rôle.
"""
import os
import subprocess
import zipfile

from jinja2 import Environment, FileSystemLoader

import data
import figures
from build import typo

ICI = os.path.dirname(os.path.abspath(__file__))
SORT = os.path.abspath(os.path.join(ICI, "..", "sorties_num"))
TMP = os.path.join(SORT, "_html")           # HTML intermédiaires (conservés, utiles pour modifier)
os.makedirs(TMP, exist_ok=True)

env = Environment(loader=FileSystemLoader(os.path.join(ICI, "templates_num")),
                  autoescape=False, trim_blocks=True, lstrip_blocks=True)
CSS = open(os.path.join(ICI, "style_num.css"), encoding="utf-8").read()

dist_vitrine = {c: figures._rect_dist_point(xy, data.A02["vitrine"])[1]
                for c, xy in data.A02["chaises"].items()}
CTX = dict(A01=data.A01, A02=data.A02, A03=data.A03, hm=data.hm, dist_vitrine=dist_vitrine,
           virg=lambda x, nd=1: ("%.*f" % (nd, x)).replace(".", ","),
           plan_svg=figures.plan_svg, croquis_vierge_svg=figures.croquis_vierge_svg,
           schema_noms_svg=figures.schema_noms_svg, timeline_svg=figures.timeline_svg)

AFFAIRES = [
    dict(n="01", cle="01", titre=data.A01["titre"], dossier="Affaire_01_Le_billet", mec="Alibi à vérifier",
         specifiques=["Avez-vous d'abord soupçonné Bastien et Clara ? Quand avez-vous compris leur alibi croisé",
                      "La règle « les innocents ne mentent jamais » était-elle claire"]),
    dict(n="02", cle="02", titre=data.A02["titre"], dossier="Affaire_02_La_bande", mec="Plan à recouper",
         specifiques=["Le vocabulaire a-t-il suffi ? Quel terme a gêné",
                      "Décrire le plan à voix haute : combien de temps, quelles difficultés"]),
    dict(n="03", cle="03", titre=data.A03["titre"], dossier="Affaire_03_Le_sceau", mec="Chronologie à reconstituer",
         specifiques=["Sens des décalages d'horloge compris du premier coup ? Frise utilisée",
                      "Avez-vous accusé quelqu'un à tort ? Qui, pourquoi"]),
]


def page(classe, role, titre, sous, corps):
    bandeau = ('<div class="bandeau"><div class="role">%s</div><div class="titre">%s</div>'
               '<div class="sous">%s</div></div>' % (role, titre, sous))
    html = ('<!doctype html><html lang="fr"><head><meta charset="utf-8">'
            '<meta name="viewport" content="width=device-width, initial-scale=1">'
            '<title>%s — %s</title><style>%s</style></head><body class="%s">%s%s</body></html>'
            % (role, titre, CSS, classe, bandeau, corps))
    return typo(html)


def rendre(nom_tpl, **kw):
    return env.get_template(nom_tpl).render(**CTX, **kw)


def vers_pdf(html, nom_html, chemin_pdf):
    chemin_html = os.path.join(TMP, nom_html)
    open(chemin_html, "w", encoding="utf-8").write(html)
    os.makedirs(os.path.dirname(chemin_pdf), exist_ok=True)
    subprocess.run(["node", os.path.join(ICI, "render_pdf.js"), chemin_html, chemin_pdf], check=True)
    print("PDF :", os.path.relpath(chemin_pdf, SORT))


def construire():
    sorties = []
    # --- Commencer ici
    html = page("C", "Chambre 217 · V2.1 numérique", "Commencer ici",
                "Enquêtes à deux, sur deux téléphones", rendre("commencer.html"))
    p = os.path.join(SORT, "00_Commencer_ici.pdf")
    vers_pdf(html, "00_commencer.html", p); sorties.append(p)

    for a in AFFAIRES:
        n, cle = a["n"], a["cle"]
        contexte = rendre("ctx_%s.html" % cle)
        regles = rendre("regles_communes.html")
        commun_apres = rendre("notes_%s.html" % cle)
        frise = rendre("frise.html") if cle == "03" else ""
        for role in ("A", "B"):
            corps = contexte + rendre("role_%s_%s.html" % (cle, role)) + frise + regles + commun_apres
            sous = ("Dossier confidentiel : décrivez-le, ne le montrez pas." if role == "A"
                    else "Dossier partageable seul : il ne contient que votre moitié des indices.")
            html = page(role, "Joueur %s · Affaire %s" % (role, n), a["titre"], sous, corps)
            p = os.path.join(SORT, a["dossier"], "Affaire_%s_Joueur_%s.pdf" % (n, role))
            vers_pdf(html, "aff%s_%s.html" % (n, role), p); sorties.append(p)
        corps = rendre("solution_%s.html" % cle) + rendre("fiche_test.html", num=n, titre=a["titre"],
                                                          specifiques=a["specifiques"])
        html = page("S", "Solution · Affaire %s" % n, a["titre"],
                    "À ouvrir après le verdict. Ne pas partager avant.", corps)
        p = os.path.join(SORT, a["dossier"], "Affaire_%s_Solution.pdf" % n)
        vers_pdf(html, "aff%s_S.html" % n, p); sorties.append(p)

    zpath = os.path.join(SORT, "Chambre217_V2.1_numerique.zip")
    with zipfile.ZipFile(zpath, "w", zipfile.ZIP_DEFLATED) as z:
        for p in sorties:
            z.write(p, os.path.relpath(p, SORT))
    print("ZIP :", os.path.relpath(zpath, SORT), "(%d PDF)" % len(sorties))
    return sorties


if __name__ == "__main__":
    construire()
