# Reste

Budget du mois, prélèvements et frais fixes. L'app répond à une question : **qu'est-ce qu'il me reste vraiment, chaque jour, une fois les prélèvements passés ?**

Aucun compte à créer, aucune connexion à la banque, aucune publicité. Les données restent sur l'appareil.

## Ce qu'elle fait

- **Mois** : solde prévu jour par jour, point le plus bas, calendrier des prélèvements, montant dépensable jusqu'au prochain revenu, alertes de découvert.
- **Charges** : loyer, assurances, abonnements, revenus. Fréquences de quotidienne à annuelle, date de fin ou nombre de paiements, partage à plusieurs, essai gratuit, fin d'engagement, pause, résiliation, historique des prix, autres devises.
- **Budget** : enveloppes par catégorie, dépenses ponctuelles, objectifs d'épargne datés, dettes et prêts.
- **Analyse** : poids des charges, mois les plus chargés, répartition par catégorie, hausses de prix, règle 50/30/20, solde sur 12 mois, simulateur « Et si tu arrêtais ? ».
- **Import** : relevé bancaire PDF, CSV ou OFX, un ou plusieurs mois à la fois (les prélèvements récurrents sont repérés, les montants d'un PDF sont contrôlés avec ses soldes), saisie rapide d'une ligne par charge, reprise de Finance2.
- **Rappels** : fichier calendrier (.ics) avec alerte avant chaque prélèvement.
- **Sauvegarde** : fichier JSON, chiffré ou non, et export CSV. Un code peut chiffrer les données sur l'appareil.
- Profils séparés, thèmes clair et sombre, cinq couleurs, montants masquables, fonctionnement hors connexion.

## Mettre en ligne avec GitHub Pages

1. Dans le dépôt : **Settings**, puis **Pages**.
2. **Source** : *Deploy from a branch*. **Branch** : `main`, dossier `/ (root)`. **Save**.
3. Une ou deux minutes plus tard, l'app est à l'adresse `https://<compte>.github.io/<dépôt>/`.
4. Sur iPhone, ouvrir cette adresse dans Safari, puis Partager, puis « Sur l'écran d'accueil ».

Le dépôt peut être public : il ne contient que le code. Ne jamais y déposer une sauvegarde ou un relevé.

## À savoir

- Sur iPhone, l'app installée et Safari ont chacun leur stockage. Installer l'app **avant** de saisir ses données, ou les transférer avec une sauvegarde.
- Une page web ne peut pas envoyer de notification programmée sans serveur. C'est le calendrier du téléphone qui s'en charge.
- Un code oublié ne se récupère pas : les données sont réellement chiffrées (AES-GCM, clé dérivée par PBKDF2).
- Le taux des devises étrangères vient de `open.er-api.com`. Seul le code de la devise est envoyé, jamais un montant.

- La lecture d'un PDF dépend de sa mise en page. Les relevés scannés (images) ne sont pas lus.

## Développer

Pas d'étape de compilation : HTML, CSS et modules JavaScript.

```bash
npm start   # http://localhost:8080
npm test    # calculs, import, rappels
```

| Fichier | Rôle |
|---|---|
| `js/model.js` | échéances, soldes, budgets, alertes |
| `js/dates.js` | dates sans heure ni fuseau |
| `js/importers.js` | relevés, saisie rapide, Finance2 |
| `js/pdf.js`, `js/pdf-worker.js`, `js/statement-pdf.js` | texte d'un PDF, puis reconstitution des opérations |
| `js/ics.js` | rappels calendrier |
| `js/store.js` | enregistrement, chiffrement, sauvegarde |
| `js/views.js`, `js/forms.js`, `js/charts.js` | écrans, feuilles, graphiques |
| `sw.js` | mode hors connexion |

Après une modification, changer le numéro de `CACHE` dans `sw.js`.

Police [Archivo](https://fonts.google.com/specimen/Archivo) (licence OFL), icônes [Lucide](https://lucide.dev) (licence ISC), lecture PDF [pdf.js](https://mozilla.github.io/pdf.js/) (licence Apache 2.0, dossier `vendor/pdfjs`, chargé seulement à l'ouverture d'un PDF). Code sous licence MIT.
