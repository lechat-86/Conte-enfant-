# Chambre 217 — Prototype V2 (3 affaires)

## Fichiers livrés

| Fichier | Rôle |
|---|---|
| `sorties/chambre217_v2.pdf` | **Le prototype imprimable** : 26 pages A4, à imprimer **recto verso, bord long**. |
| `sorties/guide_testeur.pdf` | Guide de l'animateur (2 p.) : protocole, coups de pouce, grille d'observation, critères de décision. Contient les solutions : ne pas le donner aux joueurs. |
| `sorties/chambre217_v2_texte.docx` | Texte, tableaux et figures éditables dans Word (mise en forme simplifiée). |
| `sorties/chambre217_v2.html` | Même contenu, ouvrable dans un navigateur. |
| `sorties/plan_affaire_02.svg` | Plan de l'affaire 02 (éditable dans Inkscape, Illustrator, Affinity). |

## Sources modifiables

- `src/data.py` : **source unique des énigmes** (déclarations, relevés, coordonnées du plan, heures). Le PDF et la vérification lisent ce fichier.
- `src/templates/*.html` : une page = un fichier (textes, mise en page).
- `src/style.css` : typographie et format (changer `--largeur`, `--hauteur` et `@page` pour un autre format de livre).
- `src/figures.py` : génère les figures SVG à partir de `data.py`.
- `src/build.py` : assemble les pages. L'ordre des pages et les renvois (« p. 7 ») sont calculés automatiquement.

## Reconstruire

```bash
cd src
python3 ../verification/verifier.py      # 1. prouve que chaque solution est unique
python3 build.py                         # 2. produit les PDF + HTML (nécessite node + playwright)
python3 ../verification/test_fuites.py   # 3. contrôle des fuites entre dossiers et de la structure du livre
python3 export_docx.py                   # 4. (facultatif) export Word, nécessite pandoc
```

Si vous modifiez un indice dans `data.py`, relancez 1 puis 2 : la vérification dira si l'affaire reste soluble de façon unique.

## Structure du livre (dispositif « un seul exemplaire »)

Chaque affaire = 1 feuille : dossier A au recto (page de droite), dossier B au verso. Les pages visibles autour de cette feuille quand on la dresse en paravent sont neutres (présentation, annexe). Chaque corrigé est sur une page de gauche, face à sa fiche de test : ouvrir un corrigé ne montre jamais la solution d'une autre affaire.

## Ajouter une affaire

Ajouter ses données dans `data.py`, ses modèles `aNN_brief / aNN_annexe / aNN_A / aNN_B / corrige_NN / test_NN` dans `src/templates`, les déclarer dans `PAGES` (`build.py`), puis un bloc de vérification dans `verifier.py`.

## Version numérique V2.1 (deux téléphones)

`sorties_num/` : `00_Commencer_ici.pdf` + 3 dossiers d'affaire (Joueur A, Joueur B, Solution) + `Chambre217_V2.1_numerique.zip`.

```bash
cd src
python3 build_num.py                          # génère les 10 PDF + le ZIP
python3 ../verification/test_numerique.py     # format, lisibilité, absence de spoilers
```

Sources : `src/templates_num/` (textes), `src/style_num.css` (format 80 mm, texte 13 pt, pages « paysage » pour plan et frises), `src/build_num.py`. Les énigmes viennent toujours de `src/data.py`.
