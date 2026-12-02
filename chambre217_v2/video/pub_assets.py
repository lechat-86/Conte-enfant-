# -*- coding: utf-8 -*-
"""
Extraits supplémentaires (vrais PDF du jeu) pour la vidéo « Ton partenaire a l'indice qui te manque ».
Complète video/assets (plan.png, dep.png… déjà recadrés/floutés par prep_assets.py).

    python3 pub_assets.py

  a01_pa.png / a01_pb.png : première page des dossiers Joueur A et Joueur B de l'affaire 01 (contexte commun, sans indice)
  verdict.png             : encadré « Votre verdict » de « Commencer ici » (règle de notation, sans solution)
Le contrôle relit les mots visibles et échoue si un mot décisif apparaît.
"""
import os
import re
import subprocess
import sys

from PIL import Image

ICI = os.path.dirname(os.path.abspath(__file__))
SORT = os.path.abspath(os.path.join(ICI, "..", "sorties_num"))
OUT = os.path.join(ICI, "assets")
DPI = 400
K = DPI / 72.0

PDF = {
    "a01a": os.path.join(SORT, "Affaire_01_Le_billet", "Affaire_01_Joueur_A.pdf"),
    "a01b": os.path.join(SORT, "Affaire_01_Le_billet", "Affaire_01_Joueur_B.pdf"),
    "ci": os.path.join(SORT, "00_Commencer_ici.pdf"),
}
# Mots décisifs / solutions qui ne doivent jamais rester lisibles
INTERDITS = ["bastien", "clara", "dorian", "agathe", "élodie", "farah", "gabriel", "hana", "émile", "jade", "ilan",
             "voisin", "levé", "0314", "caméra", "retranchez", "ajoutez", "voleur est", "coupable est", "hors de cause",
             "étalonnage", "cliché", "barman", "lingerie", "comptoir"]


def mots(pdf, page):
    x = subprocess.run(["pdftotext", "-f", str(page), "-l", str(page), "-bbox", pdf, "-"], capture_output=True, text=True).stdout
    w, h = map(float, re.search(r'<page width="([\d.]+)" height="([\d.]+)"', x).groups())
    ws = [(float(a), float(b), float(c), float(d), t) for a, b, c, d, t in
          re.findall(r'<word xMin="([\d.]+)" yMin="([\d.]+)" xMax="([\d.]+)" yMax="([\d.]+)">(.*?)</word>', x)]
    return w, h, ws


def raster(cle, page):
    base = os.path.join(OUT, "_tmp_%s_%d" % (cle, page))
    subprocess.run(["pdftoppm", "-r", str(DPI), "-png", "-singlefile", "-f", str(page), "-l", str(page), PDF[cle], base], check=True)
    img = Image.open(base + ".png").convert("RGB")
    os.remove(base + ".png")
    return img


def visibles(cle, page, crop):
    _, _, ws = mots(PDF[cle], page)
    x0, y0, x1, y1 = crop
    return [t for (a, b, c, d, t) in ws if x0 <= (a + c) / 2 <= x1 and y0 <= (b + d) / 2 <= y1]


def main():
    os.makedirs(OUT, exist_ok=True)
    echecs = []
    rapport = []
    for nom, cle in (("a01_pa", "a01a"), ("a01_pb", "a01b")):
        w, h, _ = mots(PDF[cle], 1)
        vis = " ".join(visibles(cle, 1, (0, 0, w, h))).lower()
        mauvais = [m for m in INTERDITS if m in vis]
        rapport.append("%s : %s | interdits visibles : %s" % (nom, vis[:160] + "…", mauvais or "aucun"))
        echecs += mauvais
        raster(cle, 1).save(os.path.join(OUT, nom + ".png"))
    # encadré « Votre verdict » (page 3 de « Commencer ici »)
    crop = (6, 140, 221, 322)
    vis = " ".join(visibles("ci", 3, crop)).lower()
    mauvais = [m for m in INTERDITS if m in vis]
    rapport.append("verdict : %s | interdits visibles : %s" % (vis, mauvais or "aucun"))
    echecs += mauvais
    img = raster("ci", 3)
    img.crop((int(crop[0] * K), int(crop[1] * K), int(crop[2] * K), int(crop[3] * K))).save(os.path.join(OUT, "verdict.png"))
    open(os.path.join(OUT, "rapport_extraits_pub.txt"), "w", encoding="utf-8").write("\n\n".join(rapport) + "\n")
    print("\n".join(rapport))
    if echecs:
        print("ÉCHEC :", echecs)
        sys.exit(1)
    print("EXTRAITS PUB VALIDES")


if __name__ == "__main__":
    main()
