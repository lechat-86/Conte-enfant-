# -*- coding: utf-8 -*-
"""Export Word modifiable (texte + tableaux + figures) : sorties/chambre217_v2_texte.docx

La mise en page fine (languettes A/B, pieds de page, pagination exacte) reste dans HTML/CSS ;
le .docx sert à relire, corriger les textes et les réutiliser dans Word, Pages ou Affinity.
Les fichiers intermédiaires sont écrits dans le dossier temporaire du système.

Prérequis : python3, node + playwright, pandoc. Lancer d'abord build.py.
"""
import os
import re
import subprocess
import tempfile

ICI = os.path.dirname(os.path.abspath(__file__))
SORT = os.path.join(ICI, "..", "sorties")
src = open(os.path.join(SORT, "chambre217_v2.html"), encoding="utf-8").read()
tmp = tempfile.mkdtemp(prefix="chambre217_")
figs = os.path.join(tmp, "figs")
subprocess.run(["node", os.path.join(ICI, "svg2png.js"),
                os.path.join(SORT, "chambre217_v2.html"), figs], check=True)

body = src[src.index("<body>") + 6: src.index("</body>")]
compteur = [0]


def remplace_svg(_m):
    compteur[0] += 1
    return '<p><img src="%s/fig_%03d.png" style="width:15cm"></p>' % (figs, compteur[0])


body = re.sub(r"<svg.*?</svg>", remplace_svg, body, flags=re.S)
body = re.sub(r'<div class="foot">.*?</div></div>', "", body, flags=re.S)
body = re.sub(r'<div class="tab [AB]">.*?</div>', "", body, flags=re.S)
body = body.replace('<span class="cb"></span>', "☐ ")
body = re.sub(r'<div class="line[^"]*"></div>', "<p>" + "_" * 48 + "</p>", body)
body = re.sub(r'<span class="fill"[^>]*></span>', "<span>" + "_" * 14 + "</span>", body)
body = body.replace("</section>", '<div class="pagebreak"></div></section>')
body = re.sub(r'<p class="eyebrow">(.*?)</p>', r"<h3>\1</h3>", body, flags=re.S)

html = '<html><head><meta charset="utf-8"></head><body>%s</body></html>' % body
chemin_html = os.path.join(tmp, "x.html")
open(chemin_html, "w", encoding="utf-8").write(html)

lua = os.path.join(tmp, "pb.lua")
open(lua, "w").write(
    "function Div(el) if el.classes:includes('pagebreak') then "
    "return pandoc.RawBlock('openxml','<w:p><w:r><w:br w:type=\"page\"/></w:r></w:p>') end end")

sortie = os.path.join(SORT, "chambre217_v2_texte.docx")
subprocess.run(["pandoc", chemin_html, "-f", "html", "-t", "docx",
                "--lua-filter", lua, "-o", sortie], check=True)
print("DOCX :", sortie)
