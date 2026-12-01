# -*- coding: utf-8 -*-
"""
Prépare les extraits des VRAIS PDF vendus pour la vidéo publicitaire (aucun indice décisif, aucune solution).

    python3 prep_assets.py

Sorties : video/assets/*.png  +  video/assets/rapport_extraits.txt

Principe :
  - chaque page est rastérisée à 400 dpi depuis le PDF livré (sorties_num/) ;
  - on recadre (plan avant la vitrine, déposition, tables) et on FLOUTE les zones qui contiennent
    des indices décisifs (citations de la déposition, heures des tableaux) ;
  - un contrôle lit les mots RESTÉS VISIBLES (via pdftotext) et échoue si l'un d'eux est interdit.
"""
import os
import re
import subprocess
import sys

from PIL import Image, ImageFilter

ICI = os.path.dirname(os.path.abspath(__file__))
SORT = os.path.abspath(os.path.join(ICI, "..", "sorties_num"))
OUT = os.path.join(ICI, "assets")
os.makedirs(OUT, exist_ok=True)
DPI = 400
K = DPI / 72.0

PDF = {
    "a02": os.path.join(SORT, "Affaire_02_La_bande", "Affaire_02_Joueur_A.pdf"),
    "b02": os.path.join(SORT, "Affaire_02_La_bande", "Affaire_02_Joueur_B.pdf"),
    "a01": os.path.join(SORT, "Affaire_01_Le_billet", "Affaire_01_Joueur_A.pdf"),
    "a03": os.path.join(SORT, "Affaire_03_Le_sceau", "Affaire_03_Joueur_A.pdf"),
    "b03": os.path.join(SORT, "Affaire_03_Le_sceau", "Affaire_03_Joueur_B.pdf"),
}

# Mots qui ne doivent JAMAIS rester lisibles dans la vidéo (indices décisifs, solutions)
INTERDITS = [
    "voisin", "farah", "gabriel", "hana", "émile", "jade", "ilan", "levé", "assis", "rester",
    "vitrine", "fenêtre", "ertênef", "0,8", "1,6", "2,2", "3,6", "3,9", "2,6",
    "bastien", "clara", "dorian", "agathe", "élodie", "retranchez", "ajoutez", "avance", "retarde",
    "solution", "voleur est", "coupable est", "hors de cause", "étalonnage", "cliché 1", "cliché 2",
]
RE_HEURE = re.compile(r"\d\d\s*h\s*\d\d|^\d\d$|^h$")


def mots(pdf, page):
    x = subprocess.run(["pdftotext", "-f", str(page), "-l", str(page), "-bbox", pdf, "-"],
                       capture_output=True, text=True).stdout
    w, h = map(float, re.search(r'<page width="([\d.]+)" height="([\d.]+)"', x).groups())
    ws = [(float(a), float(b), float(c), float(d), t) for a, b, c, d, t in
          re.findall(r'<word xMin="([\d.]+)" yMin="([\d.]+)" xMax="([\d.]+)" yMax="([\d.]+)">(.*?)</word>', x)]
    return w, h, ws


def raster(cle, page):
    base = os.path.join(OUT, "_page_%s_%d" % (cle, page))
    subprocess.run(["pdftoppm", "-r", str(DPI), "-png", "-singlefile", "-f", str(page), "-l", str(page),
                    PDF[cle], base], check=True)
    return Image.open(base + ".png").convert("RGB")


def flouter(img, rects_pt, rayon=22):
    """Floute les rectangles (en points PDF) puis les voile pour qu'aucun mot ne reste lisible."""
    for (x0, y0, x1, y1) in rects_pt:
        box = (int(x0 * K), int(y0 * K), int(x1 * K), int(y1 * K))
        zone = img.crop(box).filter(ImageFilter.GaussianBlur(rayon))
        voile = Image.new("RGB", zone.size, (236, 236, 240))
        img.paste(Image.blend(zone, voile, 0.35), box)
    return img


def recadrer(img, rect_pt):
    x0, y0, x1, y1 = rect_pt
    return img.crop((int(x0 * K), int(y0 * K), int(x1 * K), int(y1 * K)))


def mots_visibles(cle, page, crop, flous):
    """Mots situés dans le recadrage et hors des zones floutées (centre du mot)."""
    _, _, ws = mots(PDF[cle], page)
    x0, y0, x1, y1 = crop
    res = []
    for (a, b, c, d, t) in ws:
        cx, cy = (a + c) / 2, (b + d) / 2
        if not (x0 <= cx <= x1 and y0 <= cy <= y1):
            continue
        if any(fx0 <= cx <= fx1 and fy0 <= cy <= fy1 for (fx0, fy0, fx1, fy1) in flous):
            continue
        res.append(t)
    return res


RAPPORT = []
ECHECS = []


def controle(nom, cle, page, crop, flous, extra_interdits=(), autorises=()):
    """autorises : mots du CONTEXTE COMMUN (lisible par les deux joueurs, non décisif) tolérés sur une page neutre."""
    vis = mots_visibles(cle, page, crop, flous)
    texte = " ".join(vis).lower()
    mauvais = [m for m in list(INTERDITS) + list(extra_interdits) if m in texte and m not in autorises]
    heures = [m for m in vis if RE_HEURE.search(m)] if nom in ("car", "cpt") else []
    RAPPORT.append("%s  (%s p.%d)\n   mots visibles : %s\n   floutées : %d zone(s)\n   interdits visibles : %s"
                   % (nom, cle, page, " ".join(vis), len(flous), mauvais or "aucun"))
    if mauvais or heures:
        ECHECS.append("%s : %s %s" % (nom, mauvais, heures))


def sauver(img, nom):
    img.save(os.path.join(OUT, nom + ".png"))
    print("asset :", nom, img.size)


def main():
    # --- Pages entières pour les téléphones (première page de chaque dossier, contexte neutre)
    for role, cle in (("a", "a02"), ("b", "b02")):
        img = raster(cle, 1)
        w, h, _ = mots(PDF[cle], 1)
        controle("ph_" + role, cle, 1, (0, 0, w, h), [], autorises=("vitrine", "assis"))
        sauver(img, "ph_" + role)

    # --- Plan (dossier A, affaire 02) : recadré AVANT la vitrine, fondu à droite
    w, h, ws = mots(PDF["a02"], 7)
    x3 = [m for m in ws if m[4] == "3"][0][0]
    cut = x3 - 10                                   # coupe avant la chaise 3 (et donc avant la vitrine)
    img = raster("a02", 7)
    crop = (6, 8, cut, 262)
    out = recadrer(img, crop)
    fond = int(44 * K)                              # fondu sur les 44 derniers points
    for x in range(out.width - fond, out.width):
        a = (x - (out.width - fond)) / float(fond)
        for y in range(out.height):
            r, g, b = out.getpixel((x, y))
            out.putpixel((x, y), (int(r + (255 - r) * a), int(g + (255 - g) * a), int(b + (255 - b) * a)))
    controle("plan", "a02", 7, crop, [], extra_interdits=["pincez", "trait épais"])
    sauver(out, "plan")

    # --- Déposition (dossier B, affaire 02) : intitulé net, citations floutées
    img = raster("b02", 5)
    flous = [(12, 304, 216, 442)]
    img = flouter(img, flous, 24)
    crop = (0, 142, 227, 446)
    controle("dep", "b02", 5, crop, flous)
    sauver(recadrer(img, crop), "dep")

    # --- Carnet d'accueil (dossier A, affaire 03) : noms nets, heures floutées
    img = raster("a03", 4)
    flous = [(104, 146, 222, 268)]
    img = flouter(img, flous, 24)
    crop = (0, 8, 227, 268)
    controle("car", "a03", 4, crop, flous)
    sauver(recadrer(img, crop), "car")

    # --- Compteur de la porte (dossier B, affaire 03) : noms nets, heures floutées
    img = raster("b03", 3)
    flous = [(104, 308, 222, 410)]
    img = flouter(img, flous, 24)
    crop = (0, 186, 227, 410)
    controle("cpt", "b03", 3, crop, flous)
    sauver(recadrer(img, crop), "cpt")

    # --- Vignettes de titres (haut de la première page : bandeau + début du contexte)
    for nom, cle in (("th01", "a01"), ("th02", "b02"), ("th03", "a03")):
        img = raster(cle, 1)
        w, h, _ = mots(PDF[cle], 1)
        crop = (0, 0, w, 228)
        controle(nom, cle, 1, crop, [], autorises=("vitrine", "assis"))
        sauver(recadrer(img, crop), nom)

    # ménage : les pages brutes ne sont pas des livrables
    for f in os.listdir(OUT):
        if f.startswith("_page_"):
            os.remove(os.path.join(OUT, f))

    open(os.path.join(OUT, "rapport_extraits.txt"), "w", encoding="utf-8").write("\n\n".join(RAPPORT) + "\n")
    print("\n".join(RAPPORT))
    if ECHECS:
        print("\nÉCHEC : mots interdits visibles ->", ECHECS)
        sys.exit(1)
    print("\nEXTRAITS VALIDES : aucun mot interdit ni heure lisible dans les zones visibles.")


if __name__ == "__main__":
    main()
