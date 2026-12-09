# Prompt : landing page de soutenance D.A.T.A.S.E.T.

Copier tout ce qui suit dans l'outil qui génère la page.

---

Construis une landing page de présentation, en français, qui remplace un PowerPoint pour une soutenance de 5 à 7 minutes au Demo Day du Wagon (bootcamp data science). Le projet s'appelle D.A.T.A.S.E.T. : un modèle de machine learning qui prédit la santé, la fin de vie et le risque de panne des batteries de véhicules électriques.

Livrable : un seul fichier `index.html` autonome (HTML, CSS, JavaScript inline), sans étape de build. Seules dépendances externes autorisées : les polices Google Fonts, GSAP 3.12.5 (`gsap.min.js`) et la bibliothèque `qrcode-generator` 1.4.4, chargées par CDN avec des versions épinglées. Si GSAP ne charge pas, la page reste navigable et lisible : les animations tombent en transitions CSS simples.

## 1. Comment la page sera utilisée

- Un orateur parle pendant que la page défile derrière lui sur grand écran. Chaque section correspond à un moment de l'oral.
- Navigation section par section : flèches du clavier, barre espace et molette font passer à la section suivante (scroll snap plein écran). Une section = un écran 16:9, lisible du fond d'une salle.
- Les animations se déclenchent à l'arrivée sur la section, et les animations en plusieurs temps avancent à chaque appui sur la flèche droite, pour que l'orateur garde la main sur le rythme.
- Un petit indicateur de progression discret (points sur le côté), pas de menu.
- Peu de texte à l'écran : l'orateur dit le reste. Pas de paragraphes, des phrases courtes.

## 2. Mécanique de navigation, à implémenter exactement ainsi

Modèle mental : la page est une liste de **sections**, et chaque section a un nombre de **temps** (0 pour la plupart, 3 pour la section « Deux défis »). L'état de la page est le couple (section courante, temps courant).

- **Snap.** `html { scroll-snap-type: y mandatory }`, chaque `section` fait `100vh`, `scroll-snap-align: start`, `scroll-snap-stop: always`. Mais le changement de section est toujours fait par le code (`scrollTo` avec `behavior: smooth`), jamais laissé au navigateur seul, pour que l'état reste cohérent avec l'écran.
- **Clavier.** Flèche droite, flèche bas, barre espace, Page suivante : si la section a encore un temps à jouer, jouer le temps suivant ; sinon passer à la section suivante. Flèche gauche, flèche haut, Page précédente : si un temps est joué, revenir au temps précédent (animation inversée) ; sinon aller à la section précédente, affichée dans son état final (tous ses temps joués). Début et Fin : première et dernière section. Ignorer les répétitions de touche (`event.repeat`).
- **Télécommande de présentation.** Un clicker envoie Page suivante / Page précédente, parfois flèche droite / gauche ou Espace : tous ces codes font la même chose que ci-dessus.
- **Molette et trackpad.** Un geste = une section, jamais deux. Intercepter `wheel` (non passif, `preventDefault`), cumuler le delta, déclencher au-delà d'un seuil (environ 40 px) puis ignorer tout nouveau delta pendant 900 ms. La molette ne joue pas les temps : elle change de section (section suivante dans son état initial, section précédente dans son état final).
- **Points de progression.** Une colonne de points fixée à droite, un par section, le point courant plus grand et dans la couleur d'accent de la section. Clic sur un point : aller à la section. Pas d'étiquettes.
- **Lien profond.** `?s=3` ouvre la page directement sur la section 3 (pour répéter). L'URL est mise à jour à chaque changement de section avec `history.replaceState`, sans rechargement.
- **Arrivée sur une section.** Son animation d'entrée se joue une fois (titre, puis visuel, puis textes, décalés de 100 à 150 ms). Si on revient sur une section déjà vue, elle s'affiche directement dans son état final, sans rejouer l'entrée.
- **Mode réduit.** Si `prefers-reduced-motion: reduce` : pas de défilement animé, les entrées sont des fondus de 200 ms, les temps s'affichent instantanément, les compteurs montrent leur valeur finale.

## 3. Direction visuelle

- Fond clair #F9F9F9, texte quasi noir #1A1A1A, gris secondaire #595959.
- Deux couleurs d'accent, une par défi, utilisées partout avec le même sens :
  - Orange #E07B39 : prévenir la défaillance, le risque de panne, la sécurité.
  - Bleu-vert #0F8A8D : prolonger la vie, la seconde vie, la valeur résiduelle.
- Rouge #D92626 réservé au seuil de fin de vie à 80 %.
- Titres en Montserrat gras, texte en Lato. Titres de 40 à 56 px, texte de 20 à 24 px minimum. Chiffres en `font-variant-numeric: tabular-nums`.
- Section d'ouverture et section de fin sur fond sombre #1F3A3A, texte #F9F9F9.
- Illustrations en SVG ou CSS, style plat et sobre, cohérentes entre elles : mêmes épaisseurs de trait (2 px), mêmes arrondis, même palette (les deux accents, le gris, le quasi noir). Pas de photos de banque d'images, pas d'emoji, pas de barres décoratives sous les titres, pas d'ombres portées.
- Animations douces et courtes (300 à 900 ms, `ease-out`), avec une version réduite si `prefers-reduced-motion` est activé.
- Mise en page de chaque section : une zone sûre centrée de 1600 × 900 px maximum, marges intérieures de 64 px, titre en haut à gauche, visuel au centre, phrases courtes et sources en bas. Rien ne touche les bords. Tout tient sans défilement interne à 1920 × 1080 et à 1280 × 720.

## 4. Squelette de code imposé

En haut du script, dans cet ordre :

```js
// À confirmer avant la soutenance
const SCORES = {
  soh:          { label: 'État de santé (SOH)',       unite: 'erreur moyenne, points', modele: 0.86, baseline: 4.94 },
  risque:       { label: 'Risque de panne',            unite: 'balanced accuracy',       modele: 0.82, baseline: 0.33 },
  degradation:  { label: 'Catégorie de dégradation',   unite: 'balanced accuracy',       modele: 0.90, baseline: 0.33 },
  remplacement: { label: 'Date de remplacement',       unite: 'erreur moyenne, mois',    modele: 6.4,  baseline: 49.9 },
};
const VENTES_VE = [[2019, 2.2], [2020, 3], [2021, 6.6], [2022, 10.5], [2023, 14], [2024, 17], [2025, 20]]; // millions
const COURBE_ACTUELLE   = [100, 98.8, 97.4, 96, 94.4, 92.8, 91, 89.1, 87.2, 85.2, 83, 80.8];                 // années 0 à 11
const COURBE_SECONDE_VIE = [80.8, 78.4, 76, 73.4, 70.8, 68, 65.2, 62.2, 59.2, 56, 52.8, 49.4, 46];           // années 11 à 23
const COURBE_PREVENTION = [100, 99, 97.9, 96.7, 95.5, 94.1, 92.8, 91.3, 89.7, 88.2, 86.5, 84.8, 83, 81.2];   // années 0 à 13
const URL_APPLI = 'https://datasett-web-744291448867.europe-west1.run.app';
```

Puis un tableau `SECTIONS` qui déclare, pour chaque section, son identifiant, son nombre de temps et trois fonctions : `enter()` (animation d'arrivée), `step(n, sens)` (jouer ou inverser le temps n), `final()` (poser l'état final sans animation). Toutes les animations passent par GSAP (timelines mises en pause et jouées, `reverse()` pour revenir en arrière). Les courbes se dessinent par `stroke-dasharray` / `stroke-dashoffset`. Les compteurs montent de 0 à la valeur en 1,2 s. Les nombres sont formatés en français (`Intl.NumberFormat('fr-FR')`, espace insécable avant « % », « € » et « : »).

## 5. Contenu, section par section

### 1. Ouverture (fond sombre)

- Titre : « Jusqu'au dernier électron »
- Sous-titre : « Prédire la santé, la fin de vie et le risque de panne des batteries de véhicules électriques »
- Pied : « D.A.T.A.S.E.T. · Le Wagon · décembre 2026 »
- Visuel : une jauge de batterie horizontale en SVG, trait clair sur le fond sombre, qui se remplit doucement de 0 à 100 % en 2 s à l'arrivée, remplissage en bleu-vert. Le titre apparaît pendant le remplissage, le sous-titre à la fin.
- En bas à droite, en petit et discret : « → pour avancer ».

### 2. Contexte et enjeu

- Titre : « Contexte et enjeu : la batterie, pièce la plus chère du véhicule »
- Graphique en barres animé, ventes mondiales de voitures électriques en millions : 2019 : 2,2 · 2020 : 3 · 2021 : 6,6 · 2022 : 10,5 · 2023 : 14 · 2024 : 17 · 2025 : 20. Les barres montent l'une après l'autre (120 ms d'écart), gris, la dernière en bleu-vert ; valeur affichée au-dessus de chaque barre ; axe des années en bas ; pas de grille lourde.
- À droite du graphique, grand chiffre : « 30 à 40 % » avec « du prix d'un véhicule électrique, c'est la batterie¹ ».
- Conclusion en gras, sous l'ensemble : « Maximiser sa durée de vie et sa fiabilité devient vital. »
- Sources en petit : « 1. McKinsey, The future of affordable EVs, 2026 · Ventes : IEA, Global EV Outlook 2023 à 2026 »
- Ne pas parler de la baisse du prix des packs batterie.

### 3. Les deux défis (section centrale, animation en trois temps)

- Titre : « Deux défis pour tirer le maximum d'une batterie »
- Graphique en courbes, SVG, pleine largeur de la zone sûre : état de santé (SOH, % de la capacité initiale) en ordonnée de 40 à 100, années d'usage en abscisse de 0 à 23. Mention « Courbe illustrative » en petit sous le graphique. Lignes de référence : rouge pointillé à 80 % étiqueté « Fin de vie sur véhicule », gris pointillé à 50 % étiqueté « Fin de seconde vie » (visible seulement au temps 3).
- Données : `COURBE_ACTUELLE`, `COURBE_SECONDE_VIE`, `COURBE_PREVENTION` du squelette.
- À l'arrivée sur la section : titre, axes et ligne rouge seulement. Puis trois temps, chacun déclenché par la flèche droite :
  - **Temps 1, situation actuelle** : la courbe grise se dessine de l'année 0 à l'année 11, jusqu'à la ligne rouge à 80 %. La zone au-dessus de 80 % se teinte en gris très clair, étiquette « Vie sur véhicule ». Un point gris marque le passage à 80 % (année 11).
  - **Temps 2, prévenir la défaillance (orange)** : la courbe orange se dessine au-dessus de la grise, de l'année 0 à l'année 13 ; le point de passage à 80 % glisse de l'année 11 à l'année 13 le long de la ligne rouge, et devient orange. Texte à droite, en orange : « Prévenir la défaillance : moins de pannes redresse la courbe de la flotte et repousse la fin de vie. »
  - **Temps 3, prolonger la vie (bleu-vert)** : la courbe bleu-vert prolonge la courbe grise sous 80 %, de l'année 11 à l'année 23, jusqu'à la ligne grise à 50 % ; la zone entre 50 et 80 % se teinte en bleu-vert très clair, étiquette « Seconde vie, stockage stationnaire ». Texte à droite, en bleu-vert : « Prolonger la vie : sous 80 %, la batterie quitte la voiture pour du stockage stationnaire, jusqu'à 50 %. »
  - Visuel d'appoint au temps 3, dans le coin inférieur droit du graphique : une batterie de voiture (silhouette plate de voiture avec son pack dessous) qui glisse vers un module de stockage domestique (silhouette de maison avec un boîtier mural), en 900 ms.
- Flèche gauche : inverse le dernier temps joué.

### 4. Les données qu'un véhicule fournit déjà

- Titre : « Un véhicule électrique produit déjà, gratuitement, les données utiles »
- Illustration en plan large, SVG, occupant toute la zone sous le titre, pas de boîtes de texte : une usine au loin à gauche (toits en dents de scie, cheminée) d'où sortent des voitures en file qui forment une flotte au premier plan à droite ; une voiture mise en avant, plus grande, avec ses capteurs signalés par des points lumineux qui pulsent doucement (tension, courant, cycles, décharge) ; des nuages et un thermomètre en haut pour le climat.
- Quatre étiquettes courtes posées sur l'illustration, reliées par un trait fin à l'élément concerné, qui apparaissent une par une à l'arrivée (200 ms d'écart) :
  - Usine : chimie, capacité, firmware du BMS
  - Capteurs de la voiture : tension, courant, cycles, décharge
  - Climat : température, humidité, altitude
  - Usage et entretien : km par jour, charge rapide, entretiens
- Phrase finale, en bas : « Chaque voiture qui sort de l'usine enrichit la base. »
- Aucun chiffre sur la taille du dataset.

### 5. Le modèle

- Titre : « Entraîné sur la flotte, le modèle prédit l'état de santé à ±0,9 point »
- Schéma visuel de gauche à droite, SVG : à gauche, quatre icônes des données d'entrée (usine, capteurs, climat, usage, les mêmes que la section 4) ; au centre, un cerveau stylisé, trait simple (le modèle) ; à droite, les sorties. Des traits relient les entrées au cerveau puis le cerveau aux sorties ; à l'arrivée, un point lumineux parcourt chaque trait de gauche à droite. Pas de terme technique (pas de « gradient boosting », pas de « boîte noire »).
- Sorties regroupées sous les deux défis, avec les couleurs correspondantes :
  - Orange, prévenir la défaillance : risque de panne, catégorie de dégradation
  - Bleu-vert, prolonger la vie : état de santé (SOH), durée de vie restante, date de remplacement
- Sous le schéma, tableau des scores, sobre, quatre lignes, trois colonnes (cible et unité · modèle · baseline naïve), lu depuis `SCORES`. Le chiffre du modèle en gras et plus grand, la baseline en gris ; les lignes apparaissent une par une.
- Note en petit : « Test sur 520 batteries jamais vues, découpage groupé par batterie. Baselines : médiane par chimie, classe majoritaire, ancien modèle. »
- À droite du tableau, un emplacement de 480 × 360 px, cadre fin gris, pour une matrice de confusion du modèle de risque de panne, à insérer plus tard : balise `<img src="matrice-confusion.png" alt="Matrice de confusion, risque de panne">` commentée, avec un commentaire HTML « Image à fournir ». Tant que l'image manque, l'emplacement reste vide et sans texte.

### 6. L'impact financier pour le conducteur

- Titre : « L'impact financier : traduire la prédiction en euros »
- Sous-titre : « Pour le conducteur »
- Deux cartes côte à côte, fond blanc, liseré de 4 px à gauche dans la couleur du défi :
  - Orange, « Éviter une panne » : grand chiffre « 7 000 à 12 000 € ». Lignes : « Batterie remplacée sur un modèle courant, pose comprise³ » ; « Le modèle signale le risque élevé avant la panne, le véhicule passe en atelier à temps ».
  - Bleu-vert, « Offrir une seconde vie » : grand chiffre « 15 000 à 22 000 € ». Lignes : « Prix d'un stockage domestique neuf de 50 kWh, installé, en Europe⁴ » ; « À 70 à 80 % de SOH, une batterie garde 45 à 75 kWh utiles⁴ » ; « Cyclage doux : 10 à 15 ans de plus avant 50 % de capacité⁴ ».
- Les grands chiffres défilent en compteur à l'arrivée (les deux bornes montent ensemble).
- Sources : « 3. Autohero, Remplacement de batterie, 2025 · 4. Estimations de l'équipe, à sourcer ». Laisse « à sourcer » visible tant que la source n'est pas fournie.

### 7. L'impact pour le constructeur

- Transition orale, à afficher en une ligne en haut, en gris : « Mais c'est le constructeur qui détient les données. »
- Titre : « Pour le constructeur, la même prédiction protège la marque et la conformité »
- Deux cartes, même gabarit que la section 6 :
  - Orange, « Éviter l'incident » : grand chiffre « 3 à 4 Md$ ». Lignes : « Oct. 2013 : une vidéo de Model S en feu fait chuter l'action Tesla de 15 % en deux jours¹ » ; « Le constructeur détient les données de toute la flotte : lui seul peut déployer la prédiction ». Visuel : une coupure de presse stylisée en SVG (colonne de texte figurée par des traits, titre en gras, légèrement inclinée), sans texte réel.
  - Bleu-vert, « Être conforme » : grand chiffre « Février 2027 ». Lignes : « Passeport batterie obligatoire pour les batteries de VE, avec leur état de santé² » ; « Le SOH prédit par le modèle alimente directement ce passeport ».
- Prévoir une ligne vide, commentée dans le code, pour le montant des pénalités en cas de non-conformité : il sera ajouté plus tard. N'invente aucun montant.
- Sources : « 1. HeraldNet, « Tesla shares fall again after Model S fire », 3 oct. 2013 · 2. Règlement (UE) 2023/1542 relatif aux batteries, art. 77 »

### 8. Démo (fond sombre)

- Titre : « Démo : l'application en ligne »
- Grand emplacement à gauche, 16:9, pour une vidéo de démo : balise `<video src="demo.mp4" muted playsinline preload="metadata" controls>`, fichier à déposer à côté de la page, lecture au clic, sans son par défaut. Tant que le fichier manque, l'emplacement montre un cadre fin et la mention « demo.mp4 à déposer à côté de la page ».
- À droite, QR code vers `URL_APPLI`, généré au chargement avec `qrcode-generator` en SVG inline, 280 × 280 px, modules quasi noirs sur fond blanc avec une marge, légende « Scanner pour ouvrir l'appli » et l'adresse en petit dessous. Si la bibliothèque ne charge pas, afficher l'adresse en grand à la place.
- Une ligne : « Saisir une batterie, obtenir son état de santé, son risque de panne et sa date de remplacement. »
- Aucune mention technique (pas de nom d'algorithme, de framework ni d'hébergeur).

## 6. Règles

- N'invente aucun chiffre, aucune source et aucune citation. Utilise uniquement ceux de ce prompt ; là où il manque une donnée, laisse un emplacement commenté.
- Garde les numéros de note tels qu'indiqués : la numérotation repart de 1 sur chaque section.
- Tout le texte affiché est en français, avec les espaces avant « : », « % » et « € » (espace insécable).
- Aucun texte ne déborde ni n'est coupé à 1920 × 1080 et à 1280 × 720 : réduis la taille du visuel avant celle du texte si une section ne tient pas.
- Pas de barre de défilement visible, pas de curseur de texte, pas d'élément survolable qui change de couleur : la page n'est jamais manipulée à la souris pendant l'oral.
- Fonctionne hors ligne une fois chargée : les polices déclarent un repli système (`Montserrat, Arial Black, sans-serif` ; `Lato, Helvetica, Arial, sans-serif`), et les bibliothèques manquantes ne cassent rien.

## 7. Avant de livrer

1. Parcourir les huit sections au clavier seulement, du début à la fin puis de la fin au début : chaque temps de la section 3 se joue et s'inverse, chaque section déjà vue revient dans son état final.
2. Faire la même chose à la molette : jamais deux sections d'un coup.
3. Ouvrir `?s=5` : la page démarre sur la section 5, point de progression à jour.
4. Vérifier le rendu à 1920 × 1080 et à 1280 × 720, et avec `prefers-reduced-motion` activé.
5. Remplacer une valeur de `SCORES` et recharger : le tableau suit sans autre modification.
