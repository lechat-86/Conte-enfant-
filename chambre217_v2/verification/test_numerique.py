# -*- coding: utf-8 -*-
"""
Contrôle des PDF numériques (V2.1) : 10 fichiers (Commencer ici + 3 affaires x [Joueur A, Joueur B, Solution]).
  1. fichiers présents, pages lisibles (texte extractible, polices intégrées), format iPhone ;
  2. aucun mot ne dépasse de la page (tableaux lisibles) ; taille minimale du texte ;
  3. aucun spoiler : le dossier B (partageable seul) ne contient ni indice de A, ni solution, ni mention de A ;
     le dossier A ne contient ni indice de B ni solution ; Commencer ici ne contient aucune solution ;
     aucun renvoi à des pages papier (recto, verso, paravent, « page 7 »).
Usage : python3 test_numerique.py   (après python3 ../src/build_num.py)
"""
import os, re, subprocess, sys, zipfile
ICI = os.path.dirname(os.path.abspath(__file__))
SORT = os.path.abspath(os.path.join(ICI, "..", "sorties_num"))
AFF = {"01": "Affaire_01_Le_billet", "02": "Affaire_02_La_bande", "03": "Affaire_03_Le_sceau"}
ECHECS = []
def check(c, m):
    print(("  [OK]  " if c else "  [ÉCHEC] ") + m)
    if not c: ECHECS.append(m)
def chemin(aff, role): return os.path.join(SORT, AFF[aff], f"Affaire_{aff}_{role}.pdf")
def norm(t): return re.sub(r"\s+", " ", t.replace(" ", " ").replace(" ", " ").replace("’", "'")).lower()
def texte(p): return norm(subprocess.run(["pdftotext", p, "-"], capture_output=True, text=True).stdout)

fichiers = [os.path.join(SORT, "00_Commencer_ici.pdf")] + [chemin(a, r) for a in AFF for r in ("Joueur_A", "Joueur_B", "Solution")]
print("1. Fichiers et format")
check(len(fichiers) == 10 and all(os.path.exists(f) for f in fichiers), "10 PDF présents (Commencer ici + 3 x [A, B, Solution])")
check(os.path.exists(os.path.join(SORT, "Chambre217_V2.1_numerique.zip")), "ZIP présent")
with zipfile.ZipFile(os.path.join(SORT, "Chambre217_V2.1_numerique.zip")) as z:
    noms = z.namelist()
check(len(noms) == 10 and all(n.endswith(".pdf") for n in noms), "le ZIP contient exactement les 10 PDF")
for f in fichiers:
    info = subprocess.run(["pdfinfo", "-f", "1", "-l", "99", f], capture_output=True, text=True).stdout
    tailles = set(re.findall(r"Page\s+\d+ size:\s+([\d.]+) x ([\d.]+)", info))
    portrait = [t for t in tailles if abs(float(t[0]) - 226.8) < 2]
    t = texte(f)
    pol = subprocess.run(["pdffonts", f], capture_output=True, text=True).stdout.splitlines()[2:]
    emb = all(l.split()[-5] == "yes" for l in pol if l.strip())
    check(bool(portrait) and len(t) > 800 and emb, f"{os.path.relpath(f, SORT)} : format téléphone (80 mm), texte sélectionnable, polices intégrées")

print("\n2. Lisibilité : aucun mot hors page")
for f in fichiers:
    xml = subprocess.run(["pdftotext", "-bbox", f, "-"], capture_output=True, text=True).stdout
    mal = 0
    for page in re.split(r"<page ", xml)[1:]:
        w = float(re.search(r'width="([\d.]+)"', page).group(1))
        for m in re.finditer(r'xMax="([\d.]+)"', page):
            if float(m.group(1)) > w - 8: mal += 1       # marge d'impression de 5,5 mm ~ 15,6 pt : tolérance 8 pt
    check(mal == 0, f"{os.path.relpath(f, SORT)} : aucun mot ne touche ou ne dépasse le bord ({mal} mot(s) à moins de 8 pt du bord)")

print("\n3. Absence de spoilers")
TOK_A = {"01": ["en cuisine avec clara", "à la lingerie, seul"], "02": ["pupitre du technicien dans le dos", "jade et gabriel ont signé", "0,8 m"],
         "03": ["carnet d'accueil de la verrière", "cliché 1"]}
TOK_B = {"01": ["n° 0314", "caméra du couloir en panne"], "02": ["voisin direct de farah", "personne ne s'est levé de sa chaise"],
         "03": ["étalonnages", "pendant que l'horloge de la réception affichait"]}
MARQ_SOL = ["le voleur est dorian", "le coupable est jade", "le voleur est jonas", "hors de cause", "spoiler", "vérification d'unicité", "éléments décisifs", "pourquoi pas les autres"]
PAPIER = ["recto", "verso", "paravent", "feuille dressée", "page 7", "page 8", "à imprimer", "dossier a (", "dossier b ("]
for aff in AFF:
    ta, tb, ts = (texte(chemin(aff, r)) for r in ("Joueur_A", "Joueur_B", "Solution"))
    autres = [x for x in AFF if x != aff]
    check(all(j in ta for j in TOK_A[aff]), f"[{aff}] le dossier A contient bien ses indices")
    check(all(j in tb for j in TOK_B[aff]), f"[{aff}] le dossier B contient bien ses indices")
    check(not any(j in tb for j in TOK_A[aff]), f"[{aff}] le dossier B (partageable seul) ne contient aucun indice de A")
    check(not any(j in ta for j in TOK_B[aff]), f"[{aff}] le dossier A ne contient aucun indice de B")
    check(not any(m in tb or m in ta for m in MARQ_SOL), f"[{aff}] ni A ni B ne contiennent de marqueur de solution")
    check("joueur a" not in tb and "joueur_a" not in tb and "solution" not in tb.replace("fichier solution", ""), f"[{aff}] le dossier B ne mentionne ni le fichier de A ni la solution")
    check(not any(j in tb or j in ta or j in ts for x in autres for j in TOK_A[x] + TOK_B[x]), f"[{aff}] aucun indice des autres affaires dans ses trois fichiers")
    check(not any(p in ta or p in tb or p in ts for p in PAPIER), f"[{aff}] aucun renvoi au papier (recto, verso, paravent, pages)")
print("\n4. Corrections V2.1 (dernière série)")
def lire(aff, r): return texte(chemin(aff, r))
check("j'étais au comptoir du bar" in lire("01", "Joueur_A"), "01 A : « J'étais au comptoir du bar. »")
check(not any("seule au comptoir" in texte(f) for f in fichiers), "01 : « seule au comptoir » n'apparaît plus nulle part")
check("ouverture de la vitrine" in lire("02", "Joueur_A") and "du centre de chaque chaise jusqu'à l'ouverture" in lire("02", "Joueur_A"), "02 A : distances mesurées du centre de chaque chaise jusqu'à l'ouverture de la vitrine")
b2 = lire("02", "Joueur_B")
check("j'ai vu les participants rester assis" in b2 and "casque" not in b2 and "bruit" not in b2, "02 B : le technicien a vu les participants rester assis (plus d'argument sur le bruit des chaises)")
for r in ("Joueur_A", "Joueur_B"):
    t3 = lire("03", r)
    check("depuis l'extérieur" in t3 and "sans surveiller la pièce en continu" in t3, f"03 {r[-1]} : photographe à l'extérieur, sans surveiller la pièce en continu")
    check("sous l'œil d'un photographe" not in t3, f"03 {r[-1]} : plus de « sous l'œil d'un photographe »")
for aff in AFF:
    for r in ("Joueur_A", "Joueur_B"):
        t = lire(aff, r)
        check("absente à partir de 21 h 58" in t and "la règle propre à l'affaire prime" in t, f"{aff} {r[-1]} : règle des horaires « absente à partir de 21 h 58 » + règle propre prioritaire")
tcs = texte(fichiers[0])
check("estimations" in tcs and "premier test réel" in tcs and "durée estimée" in tcs, "Commencer ici : durées données comme estimations jusqu'au premier test réel")
tc = texte(fichiers[0])
check(not any(m in tc for m in MARQ_SOL), "Commencer ici : aucune solution")
check(not any(j in tc for aff in AFF for j in TOK_A[aff] + TOK_B[aff]), "Commencer ici : aucun indice")
check(not any(p in tc for p in ["paravent", "recto", "verso"]), "Commencer ici : aucun renvoi au papier")
sys.exit(1 if ECHECS else 0)
