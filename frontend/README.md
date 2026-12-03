# Front D.A.T.A.S.E.T. — EV Battery Health

Site du projet, en ligne sur Cloud Run (service `datasett-web`, URL : `make web_url`).
Le MVP affiche les **deux modèles retenus** (décision du 2/12) : le **risque de casse**
et la **durée de vie restante (RUL)**. Le SOH reste visible comme indicateur et
colore les cellules, les voitures et le paysage. Tant que le modèle de risque n'est
pas dans le bucket, l'API renvoie `failure_risk: null` et le site affiche
« bientôt disponible ». Stack : React 19 + Vite 8 + TypeScript, react-three-fiber / drei /
postprocessing (3D, bloom), framer-motion (animations UI), Tailwind 4, recharts.

## Les pages (routage par ancre)

| Ancre | Page |
|---|---|
| `#cockpit` (accueil) | cockpit 3D, décrit ci-dessous |
| `#voitures` | vue voiture : parking de 6 voitures de démonstration (`src/garage/fleet.ts`, modèle 3D réaliste `src/garage/CarModel.tsx`), clic sur une voiture → risque, RUL, SOH, courbe et profil envoyé au modèle. Prédictions de la flotte en un seul `POST /predict/batch`, base d'une future vue « parc automobile » |
| `#pack` | dashboard du pack 3D |
| `#projet` | « Découvrir le projet » : dataset, architecture, les 8 informations et leur origine, les 4 modèles (score réel et raison du choix), limites. Le statut de chaque modèle est lu en direct sur `GET /health`. L'ancienne ancre `#apropos` y redirige |

Dans la navigation, Cockpit, Vue voiture et Pack 3D sont regroupés sous « Mise en situation » (bleu) ;
« Découvrir le projet » a sa propre couleur (ambre).

Chaque page est chargée à la demande (`React.lazy`) : la page explicative n'embarque pas three.js.

La capacité du pack est bornée selon la chimie, aux plages du dataset :
LFP 55–82 kWh, NMC 60–100, NCA 65–100, LMO 40–60 (`CAPACITY_BY_CHEMISTRY` dans
`src/api/types.ts`). Changer de chimie ramène la capacité dans la nouvelle plage.

## Deux expériences 3D

- **Cockpit** (page d'accueil, `/`) : landing page dans l'habitacle éteint, bouton
  « Démarrer » qui allume les systèmes, puis conduite en vue conducteur.
  Le SOH, le RUL et le risque s'affichent sur le combiné d'instruments derrière
  le volant et en HUD sur le pare-brise ; le bandeau LED d'ambiance prend la
  couleur de la santé prédite. Les capteurs se règlent sur le grand écran
  central façon Tesla (format 4:3, du volant au côté passager : chimie et
  scénarios, capteurs, prédiction avec mini-courbe), directement dans la 3D.
  Le regard suit la souris, sauf quand elle survole l'écran ; souris en bas, on baisse
  les yeux sur la console (levier de vitesses manuel, placage noyer). Sur mobile,
  un tiroir « Capteurs » reprend les mêmes réglages.
  Le paysage suit la santé prédite, en continu : vallée verte au soleil
  (SOH ≥ 92 %), crépuscule orangé (≈ 84 %, risque modéré), enfer volcanique
  (≤ 77 %) avec sol de lave, braises et halo rouge. Un seul paramètre lissé
  (`src/cockpit/world.ts`) pilote ciel, soleil, brouillard, lumières, sol,
  arbres, nuages, montagne-volcan et particules : aucune coupure entre décors.
  Ciel : deux panoramas photo (jour, soir) fondus selon la santé, virés au rouge en enfer ;
  le même ciel sert d'environnement pour les reflets. Sol, chaussée et habitacle
  utilisent des textures photo (voir « Décors 3D : sources et licences »).
- **Pack 3D** (`/#pack`, bouton « Voir le pack 3D ») : le dashboard avec le pack
  de cellules, la jauge, le compteur RUL, le badge et la courbe.

Astuce de mise au point : `/?debugcam=x,y,z,lx,ly,lz` place la caméra du cockpit
librement (position puis point visé, en mètres).

**Performance** (cible : une trentaine de visiteurs, surtout sur téléphone). Chaque scène 3D
démarre à la densité de l'écran plafonnée à 1,5, descend à 1 si les images ralentissent, puis
coupe bloom et anticrénelage si le débit reste mauvais (`src/lib/adaptiveQuality.ts`, drei
`PerformanceMonitor`). Autres réglages : shaders compilés pendant le chargement (`Preload`),
ombre du soleil limitée à la cabine et redessinée seulement quand le soleil bouge, vitres en une
passe, matrices figées pour les pièces fixes de l'habitacle, boîtes de clic invisibles sur les
voitures (le pointeur ne teste plus les 25 000 triangles de chaque modèle), ciel en 2048 px sur
petit écran (≈ 12 Mo de mémoire graphique au lieu de ≈ 46 Mo).

Mesure du 3/12/2026, même sonde WebGL dans les deux cas (draw calls et triangles par image) :

| | Avant (prod) | Après (local) |
|---|---|---|
| Cockpit : draw calls / triangles | 229 / 66 k | 105 / 82 k |
| Parking : draw calls / triangles | 263 / 58 k | 170 / 147 k |
| Décors téléchargés | 0 | 1,6 Mo, cache d'un jour (nginx) |

Les animations d'interface respectent `prefers-reduced-motion`.

## Décors 3D : sources et licences

Tous les fichiers sont dans `public/` et ont été retravaillés (recadrage, 512 px, compression).

| Fichier | Source | Auteur | Licence |
|---|---|---|---|
| `cockpit/sky/flower_road.jpg`, `_2k.jpg` (ciel de jour, moitié haute du panorama) | [Poly Haven](https://polyhaven.com/a/flower_road) | Greg Zaal | CC0 |
| `cockpit/sky/evening_field.jpg`, `_2k.jpg` (ciel du soir) | [Poly Haven](https://polyhaven.com/a/evening_field) | Sergej Majboroda | CC0 |
| `cockpit/textures/aerial_grass_rock_*` (sol) | [Poly Haven](https://polyhaven.com/a/aerial_grass_rock) | Rob Tuytel | CC0 |
| `cockpit/textures/asphalt_02_*` (chaussée) | [Poly Haven](https://polyhaven.com/a/asphalt_02) | Rob Tuytel | CC0 |
| `cockpit/textures/fabric_leather_02_*` (cuir) | [Poly Haven](https://polyhaven.com/a/fabric_leather_02) | Rob Tuytel | CC0 |
| `cockpit/textures/black_walnut_veneer_01_*` (noyer) | [Poly Haven](https://polyhaven.com/a/black_walnut_veneer_01) | Jenelle van Heerden | CC0 |
| `garage/car-concept.glb` (voiture) | [Khronos glTF Sample Assets, CarConcept](https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/CarConcept) | © 2024 Darmstadt Graphics Group GmbH ; modèle et textures Eric Chadwick, d'après un modèle CC0 de « Unity Fan » | CC BY 4.0 (attribution obligatoire) |

Marques et logos : la voiture est un concept sans marque de constructeur. Le fichier d'origine
portait le logo Khronos (marque déposée, hors licence CC BY) sur la plaque, les flancs des pneus
et l'emblème du volant : ces trois logos ont été retirés. La plaque affiche l'identifiant de la
voiture de démonstration (VE-01…).

## Lancer en local

Prérequis : Node 20.19+ ou 22.12+ (Node 20.17 fonctionne avec un avertissement).

```bash
cd frontend
npm install
npm run dev
```

Puis ouvrir http://localhost:5173. Sans `.env.local`, le front tourne sur une
**simulation locale** (badge « Simulation locale » en haut à droite).

Autres commandes : `npm run build` (typecheck + build dans `dist/`),
`npm run preview` (sert le build), `npm run lint`.

> Si `npm run dev` échoue avec « Cannot find native binding » (bug npm sur les
> dépendances optionnelles), lancer :
> `rm -rf node_modules package-lock.json && npm install`, puis si besoin
> `npm install --no-save @rolldown/binding-darwin-arm64@<version de rolldown>`.

## Brancher l'API FastAPI

L'URL de l'API est lue au build dans `VITE_API_URL` :

- **production** : `.env.production` contient l'URL Cloud Run de `datasett-api`.
  `make deploy_web` passe en plus l'URL courante du service (`make api_url`) au
  Dockerfile, ce qui est prioritaire sur le fichier ;
- **développement** : copier `.env.example` en `.env.local` (non versionné) et y
  mettre `http://127.0.0.1:8000` (API locale) ou l'URL Cloud Run.

Dès que `VITE_API_URL` est définie, le client HTTP est utilisé (badge « API
connectée »). `VITE_API_MODE=mock` force la simulation même avec une URL.
L'API autorise le CORS pour toutes les origines (`allow_origins=["*"]` dans `api/fast.py`).

## Contrat d'API (source : `src/api/types.ts`)

| Endpoint | Entrée | Sortie |
|---|---|---|
| `GET /health` | — | `{ "status": "ok", "model": "hgb-soh-v1" }` |
| `POST /predict` | `PredictionInput` | `PredictionResponse` |
| `POST /predict/batch` | `{ "items": PredictionInput[] }` | `{ "predictions": PredictionResponse[] }` (même ordre) |

`PredictionInput` (noms identiques aux colonnes du dataset) :

| Champ | Type | Obligatoire | Description |
|---|---|---|---|
| `chemistry` | `"LFP" \| "NMC" \| "NCA" \| "LMO"` | oui | chimie de la batterie |
| `cycle_count` | number ≥ 0 | oui | cycles complets de charge/décharge |
| `battery_age_days` | number ≥ 0 | oui | âge calendaire en jours |
| `total_energy_throughput_kwh` | number ≥ 0 | oui | énergie totale transitée (kWh) |
| `pack_capacity_kwh` | number > 0 | oui | capacité nominale du pack (kWh) |
| `avg_ambient_temp_c` | number | non | température ambiante moyenne (°C) |
| `avg_depth_of_discharge_pct` | number 0–100 | non | profondeur de décharge moyenne (%) |
| `fast_charge_ratio` | number 0–1 | non | part des charges rapides |

`PredictionResponse` (chaque champ vaut `null` si son modèle est indisponible) :

| Champ | Type | Description |
|---|---|---|
| `soh_pct` | number (55–100) \| null | State of Health prédit, en % |
| `rul_cycles` | number ≥ 0 \| null | cycles restants avant SOH < 80 % |
| `failure_risk` | `"Low" \| "Medium" \| "High"` \| null | risque de casse (`null` au 3/12) |
| `degradation_category` | `"Normal" \| "Accelerated" \| "Critical"` \| null | hors MVP, non affichée |
| `unavailable` | string[] | modèles indisponibles, ex. `["failure_risk"]` |

Exemple :

```bash
curl -X POST http://127.0.0.1:8000/predict \
  -H "Content-Type: application/json" \
  -d '{"chemistry":"NMC","cycle_count":500,"battery_age_days":700,"total_energy_throughput_kwh":28000,"pack_capacity_kwh":75,"avg_ambient_temp_c":22,"avg_depth_of_discharge_pct":65,"fast_charge_ratio":0.3}'
# -> {"soh_pct": 92.7, "rul_cycles": 1504, "degradation_category": "Normal", "failure_risk": null, "unavailable": ["failure_risk"]}
```

`/predict/batch` sert à tracer la courbe de dégradation : le front envoie ~50
entrées identiques où seuls `cycle_count`, `battery_age_days` et
`total_energy_throughput_kwh` varient proportionnellement. Si l'endpoint n'existe
pas encore, le front peut être adapté pour appeler `/predict` en boucle.

## Simulation locale

`src/api/simulation.ts` reproduit les ordres de grandeur du dataset : perte par
100 cycles LFP 0,78 / NMC 1,45 / NCA 1,55 / LMO 2,07 pt, dégradation accélérant
avec les cycles, chute brutale du NCA vers 1 400 cycles, vieillissement
calendaire, surcoût de stress (chaleur, DoD élevée, charge rapide), SOH borné
55–100. Le RUL est le nombre de cycles avant de passer sous 80 % à usage
constant ; le risque est dérivé du SOH et du RUL (règles V1).

## Structure

```
src/
  api/        types.ts (contrat), client.ts (mock + HTTP), simulation.ts
  hooks/      usePrediction.ts (prédiction + courbe), useAnimatedNumber.ts
  lib/        health.ts (couleurs SOH), trajectory.ts (projection d'usage), adaptiveQuality.ts (qualité 3D adaptative)
  cockpit/
    CockpitView.tsx      landing + overlay + tiroir mobile
    runtime.ts           état mutable partagé par la scène (allumage, vitesse, LED)
    world.ts             palette des 3 paysages + SOH -> paramètre de paysage
    scene/               CockpitScene (Canvas, post-traitement),
                         World (ciel, lumières, sol, arbres, nuages, volcan, particules),
                         Interior (planche, volant, levier de vitesses, montants, capot, LED),
                         materials (cuir, noyer, alu brossé : textures photo partagées),
                         Road (chaussée, lampadaires, phares),
                         Screens (combiné, HUD, grand écran), Driver (caméra, lissage)
    textures/            painters.ts (combiné, HUD, marquage au sol, alu brossé, grille de vitesses),
                         centerScreen.ts (grand écran : dessin + zones tactiles)
  components/
    scene/    BatteryScene.tsx, BatteryPack.tsx, CameraRig.tsx
    panel/    ControlPanel.tsx, Slider.tsx
    results/  SohGauge.tsx, RulCounter.tsx, RiskBadge.tsx (gère failure_risk: null)
    chart/    DegradationChart.tsx
  garage/     GarageView.tsx (vue voiture), GarageScene.tsx (parking 3D), CarModel.tsx (voiture glTF), fleet.ts (voitures)
  about/      AboutPage.tsx (« Découvrir le projet »)
  components/nav/  SiteNav.tsx (navigation, pastille d'état de l'API)
  App.tsx     dashboard du pack ; Root.tsx aiguille les pages selon l'ancre
design/mockups/  maquettes HTML des directions explorées (h-refonte-propositions.html : refonte de décembre)
public/
  cockpit/    ciel (sky/) et textures photo (textures/) du cockpit
  garage/     car-concept.glb
```

## Déploiement (Cloud Run)

Depuis la racine du repo (variables dans `.env`) :

```bash
make deploy_web   # Cloud Build construit l'image (Node + Vite, puis nginx) et Cloud Run la sert
make web_url      # URL publique du site
```

- `Dockerfile` : étape Node 22 (`npm ci`, `npm run build`), puis `nginx:alpine` sur le port 8080.
- `nginx.conf` : cache long sur `/assets/` (noms avec empreinte), un jour sur `/cockpit/` et `/garage/` (décors 3D), `index.html` toujours revalidé.
- `cloudbuild.yaml` : build avec `--build-arg VITE_API_URL`, image poussée dans Artifact Registry (dépôt `datasett`).
- `.gcloudignore` : `node_modules/`, `dist/` et `.env.local` ne partent pas à Cloud Build.
- Le service `datasett-web` utilise le compte de service sans droits du Streamlit (`datasett-front`).
