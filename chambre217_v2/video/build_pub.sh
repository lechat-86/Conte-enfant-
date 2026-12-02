#!/usr/bin/env bash
# Reconstruit la pub « Ton partenaire a l'indice qui te manque » (9:16, 1080x1920, 21 s).
# Prérequis : python3 + Pillow + numpy, poppler (pdftoppm/pdftotext), node + playwright, ffmpeg (libx264, aac).
# Aucun service externe : décor, objets et son sont générés localement (son 100 % synthétisé, libre de droits).
set -euo pipefail
cd "$(dirname "$0")"
TMP="${TMPDIR:-/tmp}/chambre217_pub_frames"
mkdir -p "$TMP" sorties

python3 prep_assets.py        # extraits réels recadrés/floutés (plan, déposition, tableaux) + contrôle des mots visibles
python3 pub_assets.py         # pages 1 des dossiers de l'affaire 01 + encadré « Votre verdict » + contrôle
python3 make_audio_pub.py     # tic-tac, papier, clochette d'hôtel, nappe

node render_frames.js pub.html "$TMP" 1080 1920 30 21 4

VF="scale=in_range=full:out_range=limited:out_color_matrix=bt709,format=yuv420p"
ffmpeg -y -framerate 30 -i "$TMP/f%04d.jpg" -i build/audio_pub.wav -vf "$VF" \
  -c:v libx264 -preset slow -crf 16 -profile:v high -level 4.1 -pix_fmt yuv420p \
  -colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv -r 30 \
  -af "alimiter=limit=0.891:level=disabled" -c:a aac -b:a 192k -ar 48000 -ac 2 -movflags +faststart -t 21 \
  sorties/chambre217-pub-shorts-tiktok.mp4

# contrôle des textes : zone centrale, hors boutons TikTok / Shorts
node check_texte.js pub.html 1080 1920 21 130 260 950 1480
