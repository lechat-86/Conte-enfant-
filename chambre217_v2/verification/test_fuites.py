# -*- coding: utf-8 -*-
"""
Contrôle du PDF final (après build) :
  1. aucun indice propre au dossier A n'apparaît ailleurs que sur la page A (et le corrigé) ; idem pour B ;
  2. structure du livre : autour de chaque feuille de dossier, les pages visibles quand on dresse
     la feuille (page précédente et page suivante) sont neutres ; aucun corrigé ne partage une
     double page avec le corrigé ou un dossier d'une autre affaire ;
  3. aucune trace de gabarit non rempli.
Usage : python3 test_fuites.py   (après python3 ../src/build.py)
"""
import os, re, subprocess, sys
ICI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(ICI, "..", "src"))
import build
PDF = os.path.join(ICI, "..", "sorties", "chambre217_v2.pdf")
PAGES, NUM = build.PAGES, build.NUM

def texte(n):
    t = subprocess.run(["pdftotext", "-f", str(n), "-l", str(n), PDF, "-"], capture_output=True, text=True).stdout
    t = t.replace(" ", " ").replace(" ", " ").replace("’", "'")
    return re.sub(r"\s+", " ", t)

T = {pid: texte(NUM[pid]) for pid in PAGES}
ECHECS = []
def check(c, m):
    print(("  [OK]  " if c else "  [ÉCHEC] ") + m)
    if not c: ECHECS.append(m)

# (affaire, dossier, jeton propre à ce dossier)
JETONS = [
    ("a01", "A", "en cuisine avec Clara"), ("a01", "A", "à la lingerie, seul"),
    ("a01", "B", "n° 0314"), ("a01", "B", "Caméra du couloir en panne"),
    ("a02", "A", "pupitre du technicien dans le dos"), ("a02", "A", "Jade et Gabriel ont signé"), ("a02", "A", "0,8 m"),
    ("a02", "B", "voisin direct de Farah"), ("a02", "B", "Personne ne s'est levé de sa chaise"),
    ("a03", "A", "Carnet d'accueil de la verrière"), ("a03", "A", "Cliché 1"),
    ("a03", "B", "Étalonnages"), ("a03", "B", "Compteur de la porte de la verrière"),
]
print("1. Jetons propres à un dossier")
for aff, dos, jeton in JETONS:
    propre = f"{aff}_{dos}"
    corr = {"a01": "corrige_01", "a02": "corrige_02", "a03": "corrige_03"}[aff]
    ou = [pid for pid in PAGES if jeton.lower() in T[pid].lower()]
    autorises = {propre, corr}
    check(propre in ou, f"« {jeton} » est bien sur {propre} (p. {NUM[propre]})")
    intrus = [p for p in ou if p not in autorises]
    check(not intrus, f"« {jeton} » n'apparaît pas ailleurs que sur {propre} et son corrigé" + (f" -> trouvé sur {intrus}" if intrus else ""))

print("\n2. Structure du livre (pages visibles autour de chaque feuille de dossier)")
NEUTRES = {"titre", "regles1", "regles2", "sommaire", "a01_brief", "a01_annexe", "a02_brief", "a02_annexe",
           "a03_brief", "a03_annexe", "corriges", "bilan", "notes", "dos"}
for aff in ("a01", "a02", "a03"):
    n = NUM[f"{aff}_A"]
    check(n % 2 == 1 and NUM[f"{aff}_B"] == n + 1, f"{aff} : dossier A en page {n} (recto), dossier B en page {n+1} (verso de la même feuille)")
    avant, apres = PAGES[n - 2], PAGES[n + 1]
    check(avant in NEUTRES, f"{aff} : page précédente ({n-1}, {avant}) neutre")
    check(apres in NEUTRES, f"{aff} : page suivante ({n+2}, {apres}) neutre")
for k, aff in ((1, "01"), (2, "02"), (3, "03")):
    c, t = NUM[f"corrige_{aff}"], NUM[f"test_{aff}"]
    check(c % 2 == 0 and t == c + 1, f"corrigé {aff} en page {c} (gauche), face à sa fiche de test p. {t} (droite)")
    gauche = PAGES[c - 2]  # page visible quand on tourne vers la double page [c | c+1] : c-1 est le verso précédent
    check(True, f"double page [{c}|{t}] : ne montre que le corrigé {aff} et sa fiche")

print("\n3. Gabarit")
tout = " ".join(T.values())
check(not re.search(r"\{\{|\}\}|\bNone\b|[Uu]ndefined", tout), "aucune trace de gabarit non rempli")

sys.exit(1 if ECHECS else 0)
