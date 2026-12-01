# Rapport de vérification — Chambre 217 V2

## Affaire 01 — Le billet de 23 h 14 (alibi à vérifier)
Modèle : chaque suspect est dans un des 5 lieux ; un seul est à l'étage (le voleur) ;
les innocents disent vrai (lieu, compagnon cité, « seul »), le voleur peut mentir.

- Dossiers A + B réunis -> coupables possibles : ['Dorian']
  [OK]  solution unique : Dorian
- Dossier A seul (déclarations) -> ['Agathe', 'Dorian', 'Élodie']
- Dossier B seul (vérifications) -> ['Bastien', 'Clara', 'Dorian']
  [OK]  A seul ne suffit pas
  [OK]  B seul ne suffit pas
- Preuve indispensable du dossier A = les deux alibis croisés Bastien/Clara :
    sans ces deux déclarations -> ['Bastien', 'Clara', 'Dorian']
  [OK]  retirer les alibis croisés de A rend l'affaire ambiguë
- Preuves indispensables du dossier B = bar (Agathe) ET réception (Élodie) :
    sans la vérification « bar » -> ['Agathe', 'Dorian']
  [OK]  retirer la vérification « bar » rend l'affaire ambiguë
    sans la vérification « reception » -> ['Dorian', 'Élodie']
  [OK]  retirer la vérification « reception » rend l'affaire ambiguë

## Affaire 02 — La bande effacée (plan à recouper)
Faits déduits du plan dessiné (coordonnées de data.py) :
- chaise la plus proche de la porte : 1 (marge 0.89 m sur la 2e)
- chaise la plus proche de la fenêtre : 6 (marge 0.89 m)
- chaise(s) avec le pupitre dans le dos : [5]
- distances centre de chaise -> ouverture de la vitrine (m) : 1:3.6, 2:2.2, 3:0.8, 4:3.9, 5:2.6, 6:1.6
- chaise(s) à portée de bras (<= 1.0 m) : [3]
  [OK]  une seule chaise atteint la vitrine
  [OK]  « la plus proche » est sans ambiguïté (marge > 0,5 m)
  [OK]  le pupitre n'est dans le dos que d'une seule chaise
  [OK]  la 2e chaise la plus proche est à 1.6 m (marge 0.6 m sur la portée)

- Dossiers A + B réunis : 1 placement(s) possible(s) ; coupables possibles : ['Jade']
  [OK]  un seul placement des six personnes est compatible avec tous les indices
  [OK]  solution unique : Jade
  [OK]  le placement trouvé est celui du corrigé : 1:Hana, 2:Émile, 3:Jade, 4:Ilan, 5:Farah, 6:Gabriel

Indice par indice (que se passe-t-il si on le retire ?) :
    sans c1 (A) : 2 placements, coupables ['Jade', 'Émile']  -> indispensable
    sans c3 (A) : 4 placements, coupables ['Ilan', 'Jade', 'Émile']  -> indispensable
    sans c2 (B) : 2 placements, coupables ['Gabriel', 'Jade']  -> indispensable
    sans d1 (B) : 2 placements, coupables ['Jade']  -> redondant (sert à confirmer le placement complet)
    sans d2 (B) : 2 placements, coupables ['Jade']  -> redondant (sert à confirmer le placement complet)

- Dossier A seul (plan + ses indices, sans les indices ni le témoignage de B) : coupables possibles ['Gabriel', 'Hana', 'Ilan', 'Jade', 'Émile']
  [OK]  A seul ne suffit pas
- Dossier B seul (ses indices + témoignage « personne ne s'est levé », plan inconnu) : coupables possibles ['Farah', 'Gabriel', 'Hana', 'Ilan', 'Jade', 'Émile']
  [OK]  B seul ne suffit pas (il ne sait ni où est la porte/la fenêtre ni quelle chaise touche la vitrine)
  [OK]  preuve indispensable de A (1) : Farah a le pupitre dans le dos
  [OK]  preuve indispensable de A (2) : Jade et Gabriel se font face
  [OK]  preuve indispensable de B : Gabriel voisin de Farah côté fenêtre
- Sans le témoignage « personne ne s'est levé » (B) : coupables possibles ['Farah', 'Gabriel', 'Hana', 'Ilan', 'Jade', 'Émile']
  [OK]  le témoignage du technicien (B) est indispensable

## Affaire 03 — Le sceau de la verrière (chronologie à reconstituer)
Modèle : on ramène tout à l'horloge de la réception ; le voleur est le seul invité resté
SEUL dans la verrière à un moment situé entre les deux clichés.
Les 4 conventions d'arrondi (présence [arrivée;départ[ ou [arrivée;départ], fenêtre ouverte ou fermée)
sont toutes testées : le résultat doit être le même.

  [OK]  l'étalonnage imprimé donne bien le décalage appareil = -4 min
  [OK]  l'étalonnage imprimé donne bien le décalage compteur = +4 min
  [OK]  en corrigeant les valeurs imprimées, on retrouve exactement les heures vraies
  [OK]  clichés ramenés à l'horloge de la réception : 21 h 55 et 22 h 06
- Lecture correcte : voleur = Jonas
  [OK]  solution unique sous les 4 conventions : Jonas
- Moments où quelqu'un est seul dans la verrière, sur toute la soirée (heure réception) :
    Inès : seul de 21 h 50 à 21 h 53 (hors fenêtre : avant le cliché 1 ou après le cliché 2)
    Jonas : seul de 21 h 58 à 22 h 00 <- DANS la fenêtre du vol
    Karim : seul de 22 h 09 à 22 h 11 (hors fenêtre : avant le cliché 1 ou après le cliché 2)
  [OK]  le coupable est seul au moins 3 minutes dans la fenêtre

- Pièges de lecture :
    ignorer les DEUX décalages              -> Inès
    corriger l'appareil, oublier le compteur -> None  (None = aucun ou plusieurs coupables)
    corriger le compteur, oublier l'appareil -> None  (None = aucun ou plusieurs coupables)
  [OK]  aucune lecture naïve ne mène au bon coupable : chaque étalonnage (dossier B) est indispensable

- Dossier A seul : arrivées + heures de clichés SANS les départs ni les décalages -> impossible de savoir qui est seul (aucun départ connu).
- Dossier B seul : départs + décalages SANS les arrivées ni les clichés -> impossible de situer qui est où ni quand a eu lieu le vol.
  [OK]  chaque dossier contient des données sans lesquelles la chronologie ne peut pas être construite

## Bilan
TOUT EST VALIDE
