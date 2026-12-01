# -*- coding: utf-8 -*-
"""
Données des trois affaires de CHAMBRE 217 (V2).

Ce fichier est la SOURCE UNIQUE : il alimente à la fois
  - le PDF (build.py)           -> ce qui est imprimé
  - la vérification (verifier.py) -> ce qui est prouvé unique
Si vous modifiez un indice ici, relancez verifier.py puis build.py.
"""

# ---------------------------------------------------------------------------
# AFFAIRE 01 — Le billet de 23 h 14 — mécanique : ALIBI À VÉRIFIER
# ---------------------------------------------------------------------------
A01 = {
    "titre": "Le billet de 23 h 14",
    "suspects": [
        ("Agathe", "serveuse au bar"),
        ("Bastien", "cuisinier"),
        ("Clara", "commis de cuisine"),
        ("Dorian", "valet de chambre"),
        ("Élodie", "réceptionniste"),
    ],
    "lieux": ["Bar", "Cuisine", "Lingerie", "Réception", "Étage"],
    # Déclarations (dossier A). "avec" = compagnon cité ; "seul" = affirme être seul(e)
    "declarations": [
        {"qui": "Agathe",  "lieu": "Bar",       "avec": None,     "seul": False,
         "texte": "J’étais au comptoir du bar."},
        {"qui": "Bastien", "lieu": "Cuisine",   "avec": "Clara",  "seul": False,
         "texte": "J’étais en cuisine avec Clara."},
        {"qui": "Clara",   "lieu": "Cuisine",   "avec": "Bastien", "seul": False,
         "texte": "J’étais en cuisine avec Bastien."},
        {"qui": "Dorian",  "lieu": "Lingerie",  "avec": None,     "seul": True,
         "texte": "J’étais à la lingerie, seul."},
        {"qui": "Élodie",  "lieu": "Réception", "avec": None,     "seul": False,
         "texte": "J’étais à la réception, à mon poste."},
    ],
    # Vérifications (dossier B). Les faits "prouve" sont des certitudes.
    "verifications": [
        {"id": "bar", "prouve": ("Agathe", "Bar"),
         "lieu": "Bar",
         "texte": "Le ticket n° 0314 est horodaté 23 h 14. Le barman a servi Agathe "
                  "en personne et la reconnaît."},
        {"id": "reception", "prouve": ("Élodie", "Réception"),
         "lieu": "Réception",
         "texte": "La caméra de la réception montre Élodie à son poste de 23 h 10 à 23 h 20."},
    ],
    "sans_preuve": [
        {"lieu": "Cuisine",  "texte": "Ni caméra, ni badge, ni témoin extérieur."},
        {"lieu": "Lingerie", "texte": "Ni caméra, ni badge, ni témoin extérieur."},
        {"lieu": "Étage",    "texte": "Caméra du couloir en panne depuis 22 h : aucun visage enregistré."},
    ],
    "coupable": "Dorian",
}

# ---------------------------------------------------------------------------
# AFFAIRE 02 — La bande effacée — mécanique : PLAN À RECOUPER
# ---------------------------------------------------------------------------
# Géométrie en mètres. Origine en haut à gauche, x vers l'est, y vers le sud.
A02 = {
    "titre": "La bande effacée",
    "pieces": {"largeur": 9.0, "hauteur": 6.0},
    "table": {"x0": 2.5, "y0": 2.4, "x1": 6.3, "y1": 3.6},
    # Chaises : numéro -> centre (x, y) ; rangée nord = 1,2,3 ; rangée sud = 4,5,6 (ouest -> est)
    "chaises": {
        1: (3.1, 2.0), 2: (4.5, 2.0), 3: (5.9, 2.0),
        4: (3.1, 4.0), 5: (4.5, 4.0), 6: (5.9, 4.0),
    },
    "demi_largeur_chaise": 0.4,
    "porte":    {"mur": "ouest", "centre": (0.0, 1.4), "y0": 0.9, "y1": 1.9},
    "fenetre":  {"mur": "est",   "centre": (9.0, 4.6), "y0": 4.0, "y1": 5.2},
    "pupitre":  {"x0": 3.9, "y0": 5.3, "x1": 5.1, "y1": 5.9},
    "vitrine":  {"x0": 6.7, "y0": 1.4, "x1": 7.5, "y1": 2.6},
    # Ouverture de la vitrine = sa face ouest (côté table), trait épais sur le plan : segment x = 6.7, y de 1.4 à 2.6
    "ouverture": {"x": 6.7, "y0": 1.4, "y1": 2.6},
    "portee_bras": 1.0,   # mètres, du centre de la chaise
    "participants": [
        ("Émile",   "ingénieur du son"),
        ("Farah",   "journaliste"),
        ("Gabriel", "collectionneur"),
        ("Hana",    "musicienne"),
        ("Ilan",    "libraire"),
        ("Jade",    "restauratrice"),
    ],
    # Indices. "dossier" = qui le détient. "type" = sémantique vérifiée par le programme.
    "indices": [
        {"id": "c1", "dossier": "A", "type": "dos_a", "qui": "Farah", "repere": "pupitre",
         "texte": "Farah avait le pupitre du technicien dans le dos."},
        {"id": "c3", "dossier": "A", "type": "face", "qui": "Jade", "autre": "Gabriel",
         "texte": "Jade et Gabriel ont signé sur des tablettes qui se faisaient face, de part et d’autre de la table."},
        {"id": "c2", "dossier": "B", "type": "voisin", "qui": "Gabriel", "autre": "Farah", "cote": "fenetre",
         "texte": "Gabriel était le voisin direct de Farah, du côté de la fenêtre."},
        {"id": "d1", "dossier": "B", "type": "plus_proche", "qui": "Hana", "repere": "porte",
         "texte": "Hana occupait la place la plus proche de la porte."},
        {"id": "d2", "dossier": "B", "type": "meme_rangee", "qui": "Émile", "autre": "Hana",
         "texte": "Émile était assis du même côté de la table que Hana."},
    ],
    "personne_ne_se_leve": True,   # témoignage du technicien (dossier B)
    "coupable": "Jade",
    "placement_attendu": {1: "Hana", 2: "Émile", 3: "Jade", 4: "Ilan", 5: "Farah", 6: "Gabriel"},
}

# ---------------------------------------------------------------------------
# AFFAIRE 03 — Le sceau de la verrière — mécanique : CHRONOLOGIE À RECONSTITUER
# ---------------------------------------------------------------------------
def hm(minutes):
    return f"{minutes // 60} h {minutes % 60:02d}"

def t(h, m):
    return h * 60 + m

A03 = {
    "titre": "Le sceau de la verrière",
    # Horloge de référence = horloge de la RÉCEPTION (R).
    # Appareil photo P : P = R - 4  (il retarde de 4 minutes)
    # Compteur de la porte D : D = R + 4 (il avance de 4 minutes)
    "decalage_photo": -4,
    "decalage_porte": +4,
    "invites": ["Inès", "Jonas", "Karim", "Léa"],
    # Heures VRAIES (horloge de la réception), présence = [arrivée ; départ[
    "presence_R": {
        "Inès":  (t(21, 50), t(21, 58)),
        "Jonas": (t(21, 54), t(22, 3)),
        "Karim": (t(22, 1),  t(22, 12)),
        "Léa":   (t(22, 3),  t(22, 9)),
    },
    "photo1_R": t(21, 55),   # lettre présente
    "photo2_R": t(22, 6),    # lettre absente
    # Étalonnages (dossier B) : (heure appareil/compteur, heure réception) à un même instant
    "etalonnage_photo": (t(21, 49), t(21, 53)),
    "etalonnage_porte": (t(22, 4),  t(22, 0)),    # (compteur, réception)
    "coupable": "Jonas",
}
# Valeurs imprimées (calculées à partir des vraies heures et des décalages)
A03["arrivees_imprimees"] = {g: A03["presence_R"][g][0] for g in A03["invites"]}               # horloge R
A03["departs_imprimes"]   = {g: A03["presence_R"][g][1] + A03["decalage_porte"] for g in A03["invites"]}  # horloge D
A03["photo1_imprimee"]    = A03["photo1_R"] + A03["decalage_photo"]                             # horloge P
A03["photo2_imprimee"]    = A03["photo2_R"] + A03["decalage_photo"]
