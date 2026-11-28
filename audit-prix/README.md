# Audit prix fournisseurs (prototype local)

Ouvrir : double-cliquer `ouvrir.bat`, ou dans PowerShell/cmd depuis ce dossier : `start index.html`
Tests (Node.js 18+ requis, facultatif) : `node --test tests/calc.test.js`

Aucune dépendance, aucun réseau. Saisie manuelle. PDF : bouton « Imprimer / enregistrer en PDF » (A4 paysage, une page, 8 lignes max).

Sauvegarde automatique : les saisies et le rapport sont conservés dans le navigateur (localStorage) sur ce PC. « Recharger la démo fictive » remplace les données ; « Vider le rapport » vide la liste.

Export CSV : bouton « Exporter en CSV » (séparateur `;`, décimale `,`, UTF-8 : s'ouvre directement dans Excel français).
