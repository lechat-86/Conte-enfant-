# Vidéos publicitaires — Chambre 217 · Édition couleur

| Fichier | Format | Usage |
|---|---|---|
| `sorties/Chambre217_EditionCouleur_Vertical_1080x1920_20s.mp4` | 1080×1920, 20 s, 30 i/s, H.264 + AAC | TikTok, Shorts |
| `sorties/Chambre217_EditionCouleur_Etsy_4x3_12s_sans-son.mp4` | 1440×1080 (4:3), 12 s, 30 i/s, H.264, **sans piste audio** | Fiche Etsy |

Les deux se comprennent sans le son : chaque message est écrit à l'écran.

## Contenu montré

Les extraits sont de **vrais pages des PDF vendus** (`sorties_num/`). Pour ne révéler aucun indice décisif ni aucune solution :
- le plan de l'affaire 02 est recadré **avant la vitrine** et fondu à droite ;
- les citations de la déposition et les heures des tableaux sont **floutées** ;
- `prep_assets.py` relit par programme les mots restés visibles et échoue si l'un est interdit (`assets/rapport_extraits.txt`).

Aucune interface de jeu web n'apparaît.

## Reconstruire

`bash build_video.sh` (voir les prérequis en tête du script). Tout le rendu est fait avec Chromium (Playwright) et ffmpeg : pas d'outil de montage ni de service payant.

## Fichiers

- `common.js`, `vertical.js`, `etsy.js` : scènes (chaque image = fonction du temps `t`).
- `prep_assets.py` : extraits des PDF ; `make_audio.py` : piste sonore originale synthétisée (version verticale).
- `render_frames.js` : rendu image par image ; `check_texte.js` : zone de sécurité et durées de lecture.
