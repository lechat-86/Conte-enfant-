# -*- coding: utf-8 -*-
"""
Construit le PDF imprimable de CHAMBRE 217 V2 à partir de data.py + templates/ + style.css.

    python3 build.py            -> sorties/chambre217_v2.html + sorties/chambre217_v2.pdf
    python3 build.py --html     -> seulement le HTML (ouvrable dans un navigateur, Ctrl+P pour imprimer)

Mise en page : A4 portrait, à imprimer RECTO VERSO (retournement bord long).
La page 1 est un recto ; chaque feuille d'affaire = dossier A (recto) + dossier B (verso).
"""
import os, re, subprocess, sys
from jinja2 import Environment, FileSystemLoader
import data, figures

ICI = os.path.dirname(os.path.abspath(__file__))
SORTIES = os.path.join(ICI, "..", "sorties")
os.makedirs(SORTIES, exist_ok=True)

# Ordre des pages = ordre du livre. Une feuille = 2 pages (recto impair, verso pair).
PAGES = [
    "titre", "regles1", "regles2", "sommaire",
    "a01_brief", "a01_annexe", "a01_A", "a01_B",
    "a02_brief", "a02_annexe", "a02_A", "a02_B",
    "a03_brief", "a03_annexe", "a03_A", "a03_B",
    "corriges", "corrige_01", "test_01", "corrige_02", "test_02", "corrige_03", "test_03",
    "bilan", "notes", "dos",
]
GUIDE = ["guide1", "guide2"]
GUIDE_CSS = """body{font-size:9.7pt;line-height:1.42} h1{font-size:23pt} h2{font-size:11pt;margin:4.5mm 0 1.6mm}
table.t{font-size:9.1pt} table.t td{padding:1.5mm 2.6mm} table.t th{padding:1.6mm 2.6mm} .chapo{font-size:10.5pt;margin-bottom:3mm}
table.grid td{height:6.4mm} li{margin-bottom:.9mm} .page{padding-top:15mm}"""
assert len(PAGES) % 2 == 0, "le nombre de pages doit être pair (recto/verso)"
NUM = {pid: i + 1 for i, pid in enumerate(PAGES)}

env = Environment(loader=FileSystemLoader(os.path.join(ICI, "templates")), autoescape=False,
                  trim_blocks=True, lstrip_blocks=True)

def typo(html):
    """Typographie française dans les nœuds texte : espaces insécables."""
    NB, NNB = " ", " "
    def fix(txt):
        txt = re.sub(r"(\d) h (\d\d)", lambda m: f"{m.group(1)}{NB}h{NB}{m.group(2)}", txt)
        txt = re.sub(r"(\d) m\b", lambda m: f"{m.group(1)}{NB}m", txt)
        txt = re.sub(r"\bp\. (\d)", lambda m: f"p.{NB}{m.group(1)}", txt)
        txt = re.sub(r" ([;!?])", NNB + r"\1", txt)
        txt = re.sub(r" :", NB + ":", txt)
        txt = txt.replace("« ", "«" + NNB).replace(" »", NNB + "»")
        return txt
    parts = re.split(r"(<[^>]+>)", html)
    out, in_style = [], False
    for p in parts:
        if p.startswith("<"):
            low = p.lower()
            if low.startswith("<style"): in_style = True
            if low.startswith("</style"): in_style = False
            out.append(p)
        else:
            out.append(p if in_style else fix(p))
    return "".join(out)

def rendre(pages=None, titre="Chambre 217 — Prototype V2", mention="Prototype V2", css_extra=""):
    pages = pages or PAGES
    num = {pid: i + 1 for i, pid in enumerate(pages)}
    css = open(os.path.join(ICI, "style.css"), encoding="utf-8").read()
    dist_vitrine = {c: figures._rect_dist_point(xy, data.A02["vitrine"])[1] for c, xy in data.A02["chaises"].items()}
    ctx_base = dict(A01=data.A01, A02=data.A02, A03=data.A03, hm=data.hm, P=NUM, dist_vitrine=dist_vitrine,
                    virg=lambda x, nd=1: f"{x:.{nd}f}".replace(".", ","),
                    plan_svg=figures.plan_svg, croquis_vierge_svg=figures.croquis_vierge_svg,
                    paravent_svg=figures.paravent_svg, schema_noms_svg=figures.schema_noms_svg, timeline_svg=figures.timeline_svg)
    sections = []
    for pid in pages:
        n = num[pid]
        side = "recto" if n % 2 == 1 else "verso"
        corps = env.get_template(f"{pid}.html").render(n=n, side=side, **ctx_base)
        pied = (f'<div class="foot"><div class="in"><span>Chambre 217 &nbsp;/&nbsp; Feuille Volante Éditions &nbsp;·&nbsp; {mention}</span>'
                f'<span class="num">{n}</span></div></div>')
        sections.append(f'<section class="page {side}" id="p{n}" data-id="{pid}">{corps}{pied}</section>')
    html = ("<!doctype html><html lang=\"fr\"><head><meta charset=\"utf-8\">"
            f"<title>{titre}</title>"
            f"<style>{css}{css_extra}</style></head><body>" + "\n".join(sections) + "</body></html>")
    return typo(html)

if __name__ == "__main__":
    html = rendre()
    chemin_html = os.path.join(SORTIES, "chambre217_v2.html")
    open(chemin_html, "w", encoding="utf-8").write(html)
    # plan de l'affaire 02 en fichier SVG autonome (source modifiable)
    open(os.path.join(SORTIES, "plan_affaire_02.svg"), "w", encoding="utf-8").write(figures.plan_svg())
    print("HTML :", chemin_html, f"({len(PAGES)} pages)")
    guide_html = os.path.join(SORTIES, "guide_testeur.html")
    open(guide_html, "w", encoding="utf-8").write(rendre(GUIDE, "Chambre 217 — Guide du testeur", "Guide du testeur", GUIDE_CSS))
    if "--html" not in sys.argv:
        for src, pdf in ((chemin_html, "chambre217_v2.pdf"), (guide_html, "guide_testeur.pdf")):
            subprocess.run(["node", os.path.join(ICI, "render_pdf.js"), src, os.path.join(SORTIES, pdf)], check=True)
            print("PDF  :", os.path.join(SORTIES, pdf))
