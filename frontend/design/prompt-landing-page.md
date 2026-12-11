# Prompt : landing page de présentation D.A.T.A.S.E.T.

Copier tout ce qui suit dans l'outil qui génère la page.

---

Construis une landing page de présentation, en français, qui remplace un PowerPoint pour une soutenance de 5 à 7 minutes au Demo Day du Wagon (bootcamp data science). Le projet s'appelle D.A.T.A.S.E.T. : un modèle de machine learning qui prédit la santé, la fin de vie et le risque de panne des batteries de véhicules électriques.

## Comment la page sera utilisée

- Un orateur parle pendant que la page défile derrière lui sur grand écran. Chaque section correspond à un moment de l'oral.
- Navigation section par section : flèches du clavier, barre espace et molette font passer à la section suivante (scroll snap plein écran). Une section = un écran 16:9, lisible du fond d'une salle.
- Les animations se déclenchent à l'arrivée sur la section, et les animations en plusieurs temps avancent à chaque appui sur la flèche droite, pour que l'orateur garde la main sur le rythme.
- Un petit indicateur de progression discret (points sur le côté), pas de menu.
- Peu de texte à l'écran : l'orateur dit le reste. Pas de paragraphes, des phrases courtes.

## Direction visuelle

- Fond clair #F9F9F9, texte quasi noir #1A1A1A, gris secondaire #595959.
- Deux couleurs d'accent, une par défi, utilisées partout avec le même sens :
  - Orange #E07B39 : prévenir la défaillance, le risque de panne, la sécurité.
  - Bleu-vert #0F8A8D : prolonger la vie, la seconde vie, la valeur résiduelle.
- Rouge #D92626 réservé au seuil de fin de vie à 80 %.
- Titres en Montserrat gras, texte en Lato. Titres de 40 à 56 px, texte de 20 à 24 px minimum.
- Section d'ouverture et section de fin sur fond sombre #1F3A3A.
- Illustrations en SVG ou CSS, style plat et sobre, cohérentes entre elles. Pas de photos de banque d'images, pas d'emoji, pas de barres décoratives sous les titres.
- Animations douces et courtes, avec une version réduite si `prefers-reduced-motion` est activé.

## Contenu, section par section

### 1. Ouverture (fond sombre)
- Titre : « Jusqu'au dernier électron »
- Sous-titre : « Prédire la santé, la fin de vie et le risque de panne des batteries de véhicules électriques »
- Pied : « D.A.T.A.S.E.T. · Le Wagon · décembre 2026 »
- Animation possible : une jauge de batterie qui se remplit doucement.

### 2. Contexte et enjeu
- Titre : « Contexte et enjeu : la batterie, pièce la plus chère du véhicule »
- Graphique en barres animé, ventes mondiales de voitures électriques en millions : 2019 : 2,2 · 2020 : 3 · 2021 : 6,6 · 2022 : 10,5 · 2023 : 14 · 2024 : 17 · 2025 : 20. Les barres montent l'une après l'autre.
- Grand chiffre : « 30 à 40 % » avec « du prix d'un véhicule électrique, c'est la batterie¹ ».
- Conclusion en gras : « Maximiser sa durée de vie et sa fiabilité devient vital. »
- Sources en petit : « 1. McKinsey, The future of affordable EVs, 2026 · Ventes : IEA, Global EV Outlook 2023 à 2026 »
- Ne pas parler de la baisse du prix des packs batterie.

### 3. Les deux défis (section centrale, animation en trois temps)
- Titre : « Deux défis pour tirer le maximum d'une batterie »
- Graphique en courbes : état de santé (SOH, % de la capacité initiale) en ordonnée de 40 à 100, années d'usage en abscisse de 0 à 23. Mention « Courbe illustrative ».
- Données de la courbe actuelle, vie sur véhicule (années 0 à 11) : 100 ; 98,8 ; 97,4 ; 96 ; 94,4 ; 92,8 ; 91 ; 89,1 ; 87,2 ; 85,2 ; 83 ; 80,8.
- Données de la seconde vie (années 11 à 23) : 80,8 ; 78,4 ; 76 ; 73,4 ; 70,8 ; 68 ; 65,2 ; 62,2 ; 59,2 ; 56 ; 52,8 ; 49,4 ; 46.
- Données de la courbe avec prévention des pannes (années 0 à 13, illustrative) : 100 ; 99 ; 97,9 ; 96,7 ; 95,5 ; 94,1 ; 92,8 ; 91,3 ; 89,7 ; 88,2 ; 86,5 ; 84,8 ; 83 ; 81,2.
- Temps 1, situation actuelle : la courbe grise se dessine jusqu'à la ligne rouge pointillée à 80 %, étiquetée « Fin de vie sur véhicule ». La zone au-dessus de 80 % est teintée « Vie sur véhicule ».
- Temps 2, prévenir la défaillance (orange) : la courbe orange se dessine au-dessus de la grise, la pente se redresse et le point de passage à 80 % glisse vers la droite. Texte : « Prévenir la défaillance : moins de pannes redresse la courbe de la flotte et repousse la fin de vie. »
- Temps 3, prolonger la vie (bleu-vert) : la courbe bleu-vert prolonge la vie sous 80 % jusqu'à une ligne grise à 50 %, dans une zone teintée « Seconde vie, stockage stationnaire ». Texte : « Prolonger la vie : sous 80 %, la batterie quitte la voiture pour du stockage stationnaire, jusqu'à 50 %. »
- Visuel d'appoint au temps 3 : une batterie de voiture qui glisse vers un module de stockage domestique.

### 4. Les données qu'un véhicule fournit déjà
- Titre : « Un véhicule électrique produit déjà, gratuitement, les données utiles »
- Illustration en plan large, pas de boîtes de texte : une usine au loin d'où sortent des voitures en file qui forment une flotte au premier plan ; une voiture mise en avant avec ses capteurs signalés par des points lumineux ; des nuages et un thermomètre pour le climat.
- Quatre étiquettes courtes posées sur l'illustration :
  - Usine : chimie, capacité, firmware du BMS
  - Capteurs de la voiture : tension, courant, cycles, décharge
  - Climat : température, humidité, altitude
  - Usage et entretien : km par jour, charge rapide, entretiens
- Phrase finale : « Chaque voiture qui sort de l'usine enrichit la base. »
- Aucun chiffre sur la taille du dataset.

### 5. Le modèle
- Titre : « Entraîné sur la flotte, le modèle prédit l'état de santé à ±0,9 point »
- Schéma visuel de gauche à droite : icônes des données d'entrée qui convergent vers un cerveau stylisé (le modèle), qui produit les sorties. Pas de terme technique (pas de « gradient boosting », pas de « boîte noire »).
- Sorties regroupées sous les deux défis, avec les couleurs correspondantes :
  - Orange, prévenir la défaillance : risque de panne, catégorie de dégradation
  - Bleu-vert, prolonger la vie : état de santé (SOH), durée de vie restante, date de remplacement
- Tableau des scores, sobre, avec le chiffre du modèle mis en valeur face à la baseline naïve :
  - État de santé (SOH), erreur moyenne en points : modèle 0,86 · baseline 4,94
  - Risque de panne, balanced accuracy : modèle 0,82 · baseline 0,33
  - Catégorie de dégradation, balanced accuracy : modèle 0,90 · baseline 0,33
  - Date de remplacement, erreur moyenne en mois : modèle 6,4 · baseline 49,9
- Ces scores sont provisoires : mets-les dans un seul objet de configuration en haut du code, avec un commentaire « À confirmer avant la soutenance », pour pouvoir les remplacer en une ligne.
- Note en petit : « Test sur 520 batteries jamais vues, découpage groupé par batterie. Baselines : médiane par chimie, classe majoritaire, ancien modèle. »
- Prévoir un emplacement pour une matrice de confusion du modèle de risque de panne, à insérer plus tard (image).

### 6. L'impact financier pour le conducteur
- Titre : « L'impact financier : traduire la prédiction en euros »
- Sous-titre : « Pour le conducteur »
- Deux cartes côte à côte :
  - Orange, « Éviter une panne » : grand chiffre « 7 000 à 12 000 € ». Lignes : « Batterie remplacée sur un modèle courant, pose comprise³ » ; « Le modèle signale le risque élevé avant la panne, le véhicule passe en atelier à temps ».
  - Bleu-vert, « Offrir une seconde vie » : grand chiffre « 15 000 à 22 000 € ». Lignes : « Prix d'un stockage domestique neuf de 50 kWh, installé, en Europe⁴ » ; « À 70 à 80 % de SOH, une batterie garde 45 à 75 kWh utiles⁴ » ; « Cyclage doux : 10 à 15 ans de plus avant 50 % de capacité⁴ ».
- Les grands chiffres défilent en compteur à l'arrivée.
- Sources : « 3. Autohero, Remplacement de batterie, 2025 · 4. Estimations de l'équipe, à sourcer ». Laisse « à sourcer » visible tant que la source n'est pas fournie.

### 7. L'impact pour le constructeur
- Transition orale, à afficher en une ligne en haut : « Mais c'est le constructeur qui détient les données. »
- Titre : « Pour le constructeur, la même prédiction protège la marque et la conformité »
- Deux cartes :
  - Orange, « Éviter l'incident » : grand chiffre « 3 à 4 Md$ ». Lignes : « Oct. 2013 : une vidéo de Model S en feu fait chuter l'action Tesla de 15 % en deux jours¹ » ; « Le constructeur détient les données de toute la flotte : lui seul peut déployer la prédiction ». Visuel possible : une coupure de presse stylisée.
  - Bleu-vert, « Être conforme » : grand chiffre « Février 2027 ». Lignes : « Passeport batterie obligatoire pour les batteries de VE, avec leur état de santé² » ; « Le SOH prédit par le modèle alimente directement ce passeport ».
- Prévoir une ligne vide, commentée dans le code, pour le montant des pénalités en cas de non-conformité : il sera ajouté plus tard. N'invente aucun montant.
- Sources : « 1. HeraldNet, « Tesla shares fall again after Model S fire », 3 oct. 2013 · 2. Règlement (UE) 2023/1542 relatif aux batteries, art. 77 »

### 8. Démo (fond sombre)
- Titre : « Démo : l'application en ligne »
- Grand emplacement pour une vidéo de démo (balise video, fichier `demo.mp4` à déposer à côté de la page, lecture au clic, sans son par défaut).
- QR code vers https://datasett-web-744291448867.europe-west1.run.app avec « Scanner pour ouvrir l'appli » et l'adresse en petit.
- Une ligne : « Saisir une batterie, obtenir son état de santé, son risque de panne et sa date de remplacement. »
- Aucune mention technique (pas de nom d'algorithme, de framework ni d'hébergeur).

## Règles

- N'invente aucun chiffre, aucune source et aucune citation. Utilise uniquement ceux de ce prompt ; là où il manque une donnée, laisse un emplacement commenté.
- Garde les numéros de note tels qu'indiqués : la numérotation repart de 1 sur chaque section.
- Une seule page HTML autonome (HTML, CSS, JavaScript), sans étape de build, qui fonctionne hors ligne une fois les polices chargées. Les graphiques sont dessinés en SVG ou avec une petite bibliothèque chargée par CDN.
- Tout le texte affiché est en français, avec les espaces avant « : », « % » et « € ».
- Teste le rendu en 1920 × 1080 et en 1280 × 720 : aucun texte ne doit déborder ni être coupé.
