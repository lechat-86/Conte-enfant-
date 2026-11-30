# V2 « émotion » — les V1 (dossiers 02, 03, 04) sont conservées intactes
- `routine-foot/export/routine-foot_V2_1080x1920.mp4` : pub finale (34,9 s, 1080×1920, 30 i/s, H.264 + AAC, −14,2 LUFS). `.srt` et miniature à côté. `textes_publication.md` : légendes/hashtags TikTok, Reels, Shorts, Pinterest.
- `pinterest_benefices/` : 5 épingles centrées sur le bénéfice parent + `pins_benefices.csv`.
- `campagne_noel/` : 3 épingles + `CAMPAGNE_NOEL.md` (vidéo Noël à faire après validation).
- `PDF_A_TRANSMETTRE.md` : PDF introuvables, liste de ce que tu dois m'envoyer.
Régénérer : `routine-foot/voix.py` → `audio.py` → `render.py` (voir en-têtes).

## Contrôle qualité effectué sur le MP4 final
OK : 1046 images = 34,87 s à 30 i/s ; audio et vidéo de même durée ; −14,2 LUFS ; aucun silence > 1 s ; aucun écran noir ; synchronisation vérifiée image par image sur la 1re case cochée (absente à 15,10 s, cochée à 15,50 s, voix « Il se lève » à 14,9 s) ; lisibilité vérifiée sur 24 images réparties.
Défauts corrigés après relecture : titre « frigo » trop tôt dans la transition, légende superposée aux lignes, 1re bulle trop tardive, fin trop statique.
Limite connue : un quasi-arrêt de 0,7 s vers 12,9 s (caméra presque immobile, léger tremblé conservé).
Non vérifiable par moi : la qualité ressentie de la voix et de la musique à l'écoute (je n'ai pas d'oreille). Écoute le MP4 avant publication.
