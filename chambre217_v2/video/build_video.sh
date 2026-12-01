#!/usr/bin/env bash
# Reconstruit les deux vidéos publicitaires de Chambre 217 – Édition couleur.
# Prérequis : python3 + Pillow + numpy, pdftoppm/pdftotext (poppler), node + playwright, ffmpeg (libx264, aac).
# Aucun service externe, aucune appli de montage.
set -euo pipefail
cd "$(dirname "$0")"
TMP="${TMPDIR:-/tmp}/chambre217_frames"
mkdir -p "$TMP/v" "$TMP/e" sorties

python3 prep_assets.py                       # 1. extraits des vrais PDF (recadrés, flous, contrôle des mots visibles)
python3 make_audio.py                        # 2. piste sonore synthétisée (version verticale uniquement)

node render_frames.js vertical.html "$TMP/v" 1080 1920 30 20 4     # 3. rendu image par image
node render_frames.js etsy.html     "$TMP/e" 1440 1080 30 12 4

VF="scale=in_range=full:out_range=limited:out_color_matrix=bt709,format=yuv420p"
COMMON="-c:v libx264 -preset slow -crf 16 -profile:v high -level 4.1 -pix_fmt yuv420p -colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv -movflags +faststart"

# 4. encodage : vertical avec son (limiteur à -1 dBFS), Etsy sans piste audio
ffmpeg -y -framerate 30 -i "$TMP/v/f%04d.jpg" -i build/audio_vertical.wav -vf "$VF" $COMMON \
  -af "alimiter=limit=0.891:level=disabled" -c:a aac -b:a 192k -ar 48000 -ac 2 -t 20 \
  sorties/Chambre217_EditionCouleur_Vertical_1080x1920_20s.mp4
ffmpeg -y -framerate 30 -i "$TMP/e/f%04d.jpg" -vf "$VF" $COMMON -an -t 12 \
  sorties/Chambre217_EditionCouleur_Etsy_4x3_12s_sans-son.mp4

# 5. contrôles : textes dans la zone de sécurité + durée de lisibilité
node check_texte.js vertical.html 1080 1920 20 90 240 990 1500
node check_texte.js etsy.html     1440 1080 12 100 80 1340 1010
