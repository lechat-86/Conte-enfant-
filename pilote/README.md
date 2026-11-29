# Pilote — demandes de devis climatisation → e-mail de l'installateur

Un particulier remplit un formulaire mobile (avec jusqu'à 3 photos) ; l'installateur reçoit un e-mail lisible avec le
statut de la zone (« Dans votre zone » / « Hors zone »), les informations du chantier, ce qui manque, et les photos.
Le bouton **Répondre** écrit à l'adresse saisie par le particulier.

> **État : construit et testé en local avec un simulateur d'e-mail. Rien n'est déployé. Aucun e-mail réel n'a été envoyé.**
> La réception dans une vraie boîte, avec un vrai prestataire d'envoi, reste à vérifier (voir « Ce qu'il reste à faire »).

La démo publique (`../demo-devis-clim/`) n'est pas modifiée.

## Tester sur Windows

Prérequis : [Node.js](https://nodejs.org) version 20 ou plus (aucune autre installation, aucune dépendance).

```bash
cd pilote
node local\server.js
```

(ou `npm start`). Le terminal affiche les adresses :

- PC : `http://localhost:8787/` — boîte de test : `http://localhost:8787/boite-test`
- Téléphone : l'adresse `http://<IP du PC>:8787/` affichée (même Wi-Fi ; accepter l'alerte du pare-feu Windows au premier lancement).

Le simulateur confirme la « livraison » après quelques secondes. `set SIM_MODE=manual` (cmd) ou `$env:SIM_MODE="manual"` (PowerShell)
avant de lancer donne des boutons « Simuler livré / rejet » dans la boîte de test. La page `/boite-test/dossiers` montre l'état
de chaque dossier et les décisions humaines possibles.

Tests : `npm test` (54 tests unitaires, sans dépendance). Test navigateur optionnel : `npm install playwright`,
`npx playwright install chromium`, puis `npm run test:e2e`.

## Premier envoi réel vers votre Gmail (données fictives, sans domaine)

D'après la documentation officielle de Resend (lue le 2026-11-29) : l'adresse d'expédition de test `onboarding@resend.dev` permet
d'envoyer **sans domaine vérifié**, mais **uniquement vers l'adresse e-mail du compte Resend** (« can only send emails to the email
address associated with your Resend account »). Votre Gmail doit donc être l'adresse avec laquelle vous créez le compte Resend.
Pièces jointes (contenu en base64, 40 Mo maximum par e-mail après encodage), images incrustées (`content_id`) et `reply_to` sont pris en charge.
Offre gratuite : 100 e-mails/jour, 3 000/mois.

Dans ce mode, **le serveur ne peut envoyer qu'à votre adresse** (garde de sécurité testée) : aucun prospect, aucun autre destinataire.

**1. Compte et clé API Resend (vous, dans votre navigateur)**
1. Allez sur https://resend.com, « Sign up », avec **votre adresse Gmail**, puis confirmez l'e-mail de vérification.
2. Menu **API Keys** (https://resend.com/api-keys), bouton **Create API Key**.
3. Nom : `pilote-test`. Permission : **Sending access** (envoi seulement). Laissez le domaine par défaut. Cliquez **Add**.
4. **Copiez la clé** (elle commence par `re_`) : Resend ne l'affiche qu'une fois. Ne la collez pas dans un message ni dans un fichier du dépôt.

**2. Récupérer le projet sur Windows** (si ce n'est pas déjà fait)
- Sur GitHub, branche `claude/inspiring-darwin-3efeio` : bouton **Code → Download ZIP**, puis « Extraire tout… » ; ou `git clone --branch claude/inspiring-darwin-3efeio https://github.com/lechat-86/Conte-enfant-.git`.
- Ouvrez **PowerShell** dans le dossier `pilote` (dans l'Explorateur : clic droit dans le dossier → « Ouvrir dans le terminal »), puis vérifiez `node -v` (20 ou plus ; sinon installez Node.js LTS depuis https://nodejs.org).

**3. Configurer la clé sans la montrer** (dans le dossier `pilote`)

```bash
npm run config-test
```

Tapez votre adresse Gmail, puis collez la clé (clic droit ou Ctrl+V) : elle s'affiche en `*`. Le script écrit `local\.env.local`, fichier
exclu de git, jamais affiché ni envoyé ailleurs que chez Resend. (Manuellement : copier `local\.env.example` en `local\.env.local` et le remplir avec le Bloc-notes.)

**4. Vérifier la clé : un seul e-mail de vérification, sans photo**

```bash
npm run envoi-test
```

Vous devez recevoir « Pilote — test de configuration (données fictives) » dans Gmail (regardez aussi **Spam**). En cas d'erreur 403 :
l'adresse saisie n'est pas celle du compte Resend. En cas d'erreur 401 : recréez une clé « Sending access ».

**5. Lancer le pilote**

```bash
npm start
```

Le terminal affiche `ENVOI RÉEL DE TEST`, votre adresse masquée, et l'adresse pour l'iPhone : `http://<IP du PC>:8787/`.
Si l'IP n'est pas affichée : `ipconfig`, ligne **Adresse IPv4** de la carte Wi-Fi.

**6. iPhone (même Wi-Fi que le PC)**
1. Safari : ouvrez `http://<IP du PC>:8787/`. Si la page ne charge pas : Windows demande d'autoriser Node.js sur les réseaux **privés** (acceptez) ; sinon passez le Wi-Fi en profil réseau « Privé » ; un Wi-Fi « invité » isole souvent les appareils.
   Règle de pare-feu manuelle si besoin (PowerShell en administrateur) : `netsh advfirewall firewall add rule name="Pilote 8787" dir=in action=allow protocol=TCP localport=8787 profile=private` — à supprimer ensuite : `netsh advfirewall firewall delete rule name="Pilote 8787"`.
2. Remplissez le dossier **fictif** : code postal `69003`, logement et pièces au choix, e-mail de réponse **fictif** `camille.test@example.com`, nom fictif.
3. Ajoutez **3 photos** (Appareil photo ou Photothèque), puis « Envoyer ma demande » : écran « Demande enregistrée » avec une référence.
4. Deuxième essai conseillé : code postal `75011` (hors zone), sans photo, « Je ne sais pas » pour la surface.

**7. À vérifier dans Gmail**
- L'objet commence par **[Dans la zone]** (ou **[Hors zone]** pour 75011).
- Les 3 photos s'affichent dans le message et sont aussi en pièces jointes.
- Cliquez **Répondre** : le champ « À » doit afficher `camille.test@example.com` (l'adresse du formulaire, pas la vôtre). **Ne rien envoyer** : fermez le brouillon.
- Le bouton bleu « Répondre à Camille » du message ouvre aussi un brouillon vers cette adresse.
- Suivi côté PC : http://localhost:8787/boite-test/dossiers (état « acceptee », puis « livree » quelques secondes après la confirmation de Resend).

**8. Après l'essai** : `Ctrl+C` dans le terminal ; dans Resend, API Keys → menu « … » → **Delete** pour révoquer la clé ; supprimez `local\.env.local`.

Note : Resend conserve les données d'envoi 30 jours sur l'offre gratuite (documentation, page des limites) : à indiquer dans la mention d'information avant tout vrai client.

## Adapter pour un installateur (tout est dans `pilote.config.json`)

| Je veux changer… | Où |
|---|---|
| Nom de l'entreprise, téléphone, couleur | `entreprise` |
| Zone d'intervention | `zone.codes` : codes postaux complets, ou préfixe (`69` = tout le département) |
| Destinataire(s) de l'e-mail | `destinataires` (plusieurs adresses possibles) |
| Adresse d'expéditeur | `expediteur` |
| Champs demandés / obligatoires / libellés | `champs` (`actif`, `obligatoire`, `libelle`) — `cp` et `email` restent toujours obligatoires (zone et bouton Répondre) |
| Activer téléphone ou zone de texte libre | `champs.telephone.actif`, `champs.message.actif` |
| Choix proposés (logement, pièces, délai) | `options` |
| Définition d'un « dossier complet » | `dossierComplet` (surface connue, nombre de photos minimum) |
| Texte d'information sur les données | `mentionDonnees` (à faire valider) |
| Bannière « Pilote de test » | `modeTest` (`false` pour la retirer) |
| Délais d'envoi, de suppression, plafond | `envoi` |

Sur Cloudflare, `DESTINATAIRES`, `ZONE_CODES` et `EXPEDITEUR` peuvent aussi être posés en variables pour ne pas les écrire dans le dépôt.
Le nom « Installateur de démonstration » est un nom fictif : le remplacer par celui du vrai installateur seulement après son accord.

## Les trois états d'un envoi

| État | Sens |
|---|---|
| **Enregistrée** | le dossier est écrit dans le stockage privé. Le particulier voit « Demande enregistrée » + une référence, jamais « livrée ». |
| **Acceptée** | le prestataire d'e-mail a pris le message en charge (pas une preuve d'arrivée). |
| **Livrée / Rejetée** | confirmation (ou rejet) signée envoyée par le prestataire. |

États techniques : `incertain` (l'appel a expiré : on ignore si le message a été accepté), `decision_humaine` (incertain au-delà de la
fenêtre d'idempotence : **plus aucun rejeu automatique**), `sans_nouvelles` (accepté, rien reçu après 48 h).

- **Doublons** : identifiant de soumission généré par le navigateur (double appui ou renvoi → même dossier), clé d'idempotence
  `pilote-<dossier>-g<génération>` à chaque appel au prestataire, bail d'envoi, et toute notification reçue annule les rejeux.
- **Incertain après la fenêtre** (23 h par défaut, sous les 24 h supposées de la clé d'idempotence) : alerte `envoi_incertain_hors_fenetre`,
  puis décision humaine : « Renvoyer (même clé) » refusé hors fenêtre ; « Renvoyer (nouvelle clé) » = risque de doublon assumé si le
  premier envoi avait en réalité été accepté ; « Marquer accepté » n'envoie rien. Local : `/boite-test/dossiers`. Cloudflare : `POST /api/admin`
  avec `Authorization: Bearer <ADMIN_TOKEN>`.
- **Rejet tardif** : le dossier reste conservé 24 h après la livraison pour pouvoir réagir ; un rejet après suppression déclenche une
  alerte sans donnée personnelle (la demande ne peut plus être régénérée).

## Suppression : délai visé et délai réel possible

| | Visé | Réel possible |
|---|---|---|
| Après livraison confirmée | **24 h** (`suppressionApresLivraisonHeures`) | 24 h + jusqu'à 15 min (passage du cron). Si le cron est en panne, le dossier reste jusqu'au plafond. |
| Plafond, tout dossier non résolu | **7 jours** (`plafondConservationJours`), suppression par le cron | jusqu'à 7 j + 15 min. |
| Filet côté stockage (règle de cycle de vie R2) | indépendante du code | durée en **jours entiers**, traitement **asynchrone** : l'objet peut subsister jusqu'à environ 24 h après l'échéance (à vérifier dans la documentation Cloudflare). Recommandation : règle à **6 jours**, pour que le pire cas reste ≈ 7 jours. |
| Fichiers orphelins (écriture interrompue) | 1 h | 1 h + 15 min |
| Simulateur local (disque) | — | pas de cycle de vie : seul le cron local (toutes les minutes) supprime. **Le filet R2 n'est pas testé localement.** |

Le journal (`j/<id>.json`) ne contient aucune donnée personnelle (identifiants aléatoires, dates, zone oui/non, complet oui/non, états) et sert à mesurer le pilote.
Hors de ce dépôt : l'e-mail lui-même reste dans la boîte de l'installateur, et le prestataire d'envoi peut conserver une copie des
messages selon sa propre politique (à vérifier et à indiquer dans la mention d'information).

## Qui accède aux photos

Destinataires configurés (via l'e-mail), le Worker (liaison au bucket, aucune URL publique), et vous via le tableau de bord Cloudflare
pour les dossiers non livrés pendant leur durée de conservation. Les journaux ne contiennent pas de données personnelles.
Photos réduites à 1280 px dans le navigateur : les métadonnées (dont la position GPS) ne sont pas transmises.

## Structure

```
pilote.config.json     tout ce qui s'adapte
public/                formulaire (HTML/CSS/JS, sans dépendance)
src/core.js            réception, états, envoi, notifications, nettoyage, administration
src/email.js           rendu de l'e-mail (HTML + texte)
src/validate.js        champs, zone, complétude
src/providers/resend.js, src/cloudflare/*, wrangler.toml   branchement Cloudflare + Resend (non déployé)
local/                 serveur local, simulateur d'e-mail, boîte de test
tests/                 unitaires (node:test) + bout en bout (Playwright, optionnel)
docs/                  exemple d'e-mail et captures
```

## Ce qu'il reste à faire pour brancher le premier installateur

Rien de ceci n'est fait ni acheté.

1. **Retour de l'installateur** : nom commercial, zone, adresses destinataires, champs indispensables, logo/couleur → `pilote.config.json`.
2. **RGPD** : valider la mention d'information et la durée de conservation ; accord de sous-traitance avec l'installateur ; vérifier les sous-traitants (Cloudflare, prestataire d'e-mail) et les régions de données.
3. **Prestataire d'e-mail** (Resend ou équivalent) : compte, **domaine d'envoi à acheter ou fournir (SPF/DKIM)**, clé d'API. Vérifier dans sa documentation les hypothèses faites ici : en-tête `Idempotency-Key` et sa durée, pièces jointes incrustées (`content_id`), étiquettes (`tags`) renvoyées dans les notifications, types d'événements, signature des notifications, conservation des messages. Si les images incrustées ne sont pas gérées : `emailPhotosIncrustees: false` (les photos restent jointes).
4. **Cloudflare** (compte à vous) : bucket R2 **privé** + règle de cycle de vie, secrets (`RESEND_API_KEY`, `WEBHOOK_SECRET`, `ADMIN_TOKEN`, `ALERT_WEBHOOK_URL`), enregistrement de l'URL `/api/webhook` chez le prestataire, déploiement (**sur accord explicite**).
5. **Canal d'alerte distinct** du prestataire d'e-mail (autre service ou autre adresse) pour `ALERT_WEBHOOK_URL`.
6. **Anti-spam** : Turnstile (clés) et limitation de débit ; le piège à robots est déjà là.
7. **Tests avec le vrai prestataire** : envoi réel vers une boîte de test (Gmail, Apple Mail, Outlook : rendu, photos, Répondre), rebond réel (adresse inexistante), notification de livraison réelle, panne simulée ; essai sur un vrai iPhone avec photos HEIC.
8. **Intégration au site** : un bouton/lien depuis le site de l'installateur vers la page du formulaire (pas d'iframe au départ).
