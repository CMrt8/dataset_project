# Rapport d'exploration — `ev_battery_health.csv`

Projet D.A.T.A.S.E.T. (Le Wagon), 2 décembre 2026. Jeu de données : `raw_data/ev_battery_health.csv` (50 000 lignes, 35 colonnes, non versionné).

Tous les chiffres de ce rapport sont produits par les scripts de `reports/scripts/`. Chaque script écrit ses résultats bruts dans `reports/results/<script>.md` et ses graphiques dans `reports/figures/`. Pour tout reproduire depuis la racine du repo :

```bash
for s in reports/scripts/0*.py; do uv run python "$s"; done
```

Le dernier script, `08_pdf.py`, assemble tout (rapport, figures et résultats bruts) dans `reports/dataset_report.pdf`. Il se relance lui-même avec `uv run --with markdown`, car la bibliothèque `markdown` n'est pas dans le projet.

Durée totale : environ 12 minutes, dont 3 pour `03_fuites.py` et 6 pour `07_baselines.py`. Les scripts 01 à 07 n'utilisent que les dépendances de `pyproject.toml`.

---

## Résumé : les insights clés

1. **Les modèles qui utilisent `capacity_fade_pct` ou `internal_resistance_mohm` s'effondrent derrière l'API.** Le front remplit les colonnes non saisies par la médiane. Un modèle de risque entraîné avec ces deux colonnes, comme `train_failure_risk.py`, prédit alors **100 % « Low »** (balanced accuracy 0,333, celle du hasard). Un modèle de dégradation entraîné avec l'IR seule, comme `train_degradation.py`, ne détecte plus aucun « Critical ». → §7.4
2. **Les 8 champs du front suffisent.** Pour le SOH, un gradient boosting sur ces 8 champs fait une MAE de 0,88 point (R² 0,970), exactement comme avec toute la télémétrie sans fuite (0,88). Les 20 autres colonnes n'apportent rien. → §7.1
3. **Les quatre cibles viennent du même état latent.** `capacity_fade_pct` = 100 − SOH, au millième près. `degradation_category` est un seuillage du SOH à 98,5 % (Critical < 70, Accelerated 70–80, plus les batteries entre 80 et 90 exposées à la chaleur). `failure_risk_label` est reproduit à 95 % par deux seuils sur le SOH (~79 et ~86). L'IR vaut R0(chimie) × exp(k × fade) × bruit. → §2, §3
4. **Le RUL dépend d'abord de la chimie** (la chimie seule explique R² = 0,73 du RUL) et contient un bruit d'environ 18 % par observation. Le modèle RUL actuel n'utilise pas la chimie : il plafonne à R² 0,14, contre 0,875 pour un gradient boosting sur les 8 champs. → §2.4, §7.2
5. **Hiérarchie des facteurs de dégradation.** Chimie (LFP 0,70 pt par 100 cycles, NMC 1,33, NCA 1,42, LMO 1,92), puis cycles, puis âge calendaire (à cycles égaux, +6 à +7 points de perte entre moins d'un an et plus de quatre ans). Viennent ensuite, beaucoup plus faibles, la chaleur, la profondeur de décharge (DoD) et la charge rapide : chacune déplace le fade de ±5 à 15 %, et leurs effets s'additionnent. Le constructeur, le modèle de véhicule, le firmware, l'humidité, l'altitude et le rappel n'ont aucun effet. → §4
6. **Il existe un plancher de bruit.** Le SOH fluctue d'environ 0,85 point (écart-type) autour de la trajectoire de sa propre batterie, avec un bruit tiré indépendamment à chaque observation. Aucun modèle ne descendra sous ~0,65–0,7 point de MAE. On en est à 0,88 : la marge restante est faible. → §5.2, §7.1
7. **86 % de l'écart de vitesse de vieillissement entre batteries est invisible.** L'usage et le contexte moyens n'expliquent que R² 0,09 à 0,14 de cet écart. Le reste vient d'un « facteur qualité » propre à chaque batterie, que le générateur ne publie pas. → §5.3
8. **Les données sont synthétiques et ça se voit.** Énergie = cycles × capacité × U(0,85 ; 1,00). Temps de charge = énergie rechargée / puissance. Capacité tirée uniformément dans une plage propre à chaque chimie. Humidité identique dans tous les climats. Compteurs cumulés qui baissent dans 16 % des cas. SOH qui remonte dans 31 % des cas. → §6
9. **Les 4 180 valeurs aberrantes injectées (8,4 % des lignes) se repèrent exactement** : elles ont 11 à 17 décimales au lieu de 1 ou 2. La règle 3×IQR n'en attrape que 6 % et signale à tort plus de 3 000 valeurs légitimes. Les manquants (3,2 à 7 % par colonne) sont parfaitement aléatoires. → §1
10. **Le découpage par ligne gonfle les scores**, modérément : MAE du SOH 0,80 au lieu de 0,88, RUL 287 au lieu de 316 cycles. `train.py` (RUL) et `train_failure_risk.py` découpent encore par ligne. → §7.3

---

## 1. Structure et qualité

Script : `01_structure_qualite.py`. Figures : `01_manquants.png`, `01_batteries_periode.png`.

### 1.1 Dimensions

| | |
|---|---|
| Lignes | 50 000 |
| Colonnes | 35 : 22 float, 1 int, 12 texte/dates |
| Batteries (`battery_id`) | 2 600 |
| Observations par batterie | min 7, médiane 19, moyenne 19,2, max 37 |
| `manufacture_date` | 29/09/2020 → 29/07/2026 |
| `observation_date` | 07/10/2020 → 27/09/2026 (la moitié des lignes est de 2025–2026) |
| Âge à l'observation | 1 à 2 184 jours (6 ans) ; première observation à 33 jours en médiane |
| Durée de suivi par batterie | médiane 968 jours (19 à 2 161) |

La description du fichier correspond au contenu : 35 colonnes, 2 600 batteries, 50 000 observations, quatre cibles complètes.

### 1.2 Valeurs manquantes

- Les quatre cibles, `battery_id` et `observation_id` sont complets.
- Les autres colonnes ont **3,2 à 7,0 %** de manquants (médiane 4,8 %).
- `last_service_date` a 37,7 % de manquants, mais ce manque est **structurel** : la date manque sur 100 % des lignes avec `service_count = 0`, et ne manque sur aucune ligne avec `service_count > 0`. Ce n'est pas une panne de capteur.
- **Le motif est aléatoire.** Le nombre de colonnes manquantes par ligne suit exactement la loi attendue si chaque colonne manquait indépendamment (23,1 % de lignes complètes, contre 23,2 % attendu). La corrélation maximale entre deux indicateurs de manque est de 0,013. Le manque ne dépend ni du SOH ni du risque : 0 test significatif sur 56 après correction de Bonferroni.
- Conséquence : une imputation simple (médiane) suffit, et les indicateurs de manque n'apportent aucune information.
- Deux reconstructions sont possibles :
  - Les 6 colonnes constantes par batterie (chimie, constructeur, modèle, capacité, date de fabrication, climat) se retrouvent à 100 % depuis une autre ligne de la même batterie.
  - `battery_age_days` est égal à `observation_date − manufacture_date` sur 100 % des 43 199 lignes où les deux existent. Sur ses 3 002 manquants, 2 764 se récupèrent par les dates.

### 1.3 Doublons

Aucun : 0 ligne identique, 0 `observation_id` dupliqué, 0 couple (batterie, date) dupliqué.

### 1.4 Valeurs aberrantes

La documentation annonce 1 à 2 % de valeurs aberrantes injectées. **On les identifie exactement par leur précision** : les colonnes sont arrondies à 1 ou 2 décimales, mais certaines valeurs en ont 11 à 17, parce qu'elles ont été multipliées après l'arrondi.

| colonne | valeurs injectées | % | dans la plage normale |
|---|---|---|---|
| avg_charging_power_kw | 700 | 1,46 | 96 % |
| avg_ambient_temp_c | 732 | 1,57 | 89 % |
| internal_resistance_mohm | 715 | 1,49 | 67 % |
| current_avg_a | 495 | 1,04 | 18 % |
| charge_time_avg_min | 901 | 1,88 | 96 % |
| peak_temp_during_fast_charge_c | 803 | 1,68 | 92 % |

- 4 180 lignes sont touchées (8,4 %).
- La valeur est soit divisée (ratio de 0,2 à 0,5 par rapport aux autres valeurs de la batterie), soit multipliée (ratio de 1,5 à 2,5). La plupart restent donc dans la plage normale.
- La règle 3×IQR n'en retrouve que 281 sur 4 346. Elle signale en revanche des centaines de valeurs légitimes sur les variables à queue lourde (cycles, énergie, distance, altitude).
- Toutes les températures ambiantes au-dessus de 50 °C (76 lignes) sont injectées.
- **Recommandation** : mettre ces valeurs à NaN (règle « plus de 3 décimales ») puis imputer. L'effet reste marginal, car aucune de ces six colonnes n'est utile au SOH.

### 1.5 Plages et unités

Les unités sont cohérentes avec le dictionnaire de données. Bornes notables :
- SOH entre 55 et 100, avec 2 276 lignes exactement à 100 et 94 exactement à 55, qui est un plancher.
- `capacity_fade_pct` va jusqu'à 45 (= 100 − 55).
- DoD entre 10 et 100 %.
- Capacité entre 40 et 100 kWh.
- Jusqu'à 5 073 cycles et 402 000 kWh d'énergie cumulée.

### 1.6 Ce qui est constant ou aléatoire par batterie

Part de la variance d'une colonne qui distingue les batteries entre elles (le reste varie d'une observation à l'autre au sein d'une même batterie) :

| ≈ 1 (trait de la batterie) | ≈ 0,5 (évolue avec l'âge) | ≈ 0 (tiré au hasard à chaque ligne) |
|---|---|---|
| capacité 1,00 ; fast_charge_ratio 0,92 ; DoD 0,86 ; charges/mois 0,86 ; temp. ambiante 0,82 ; RUL 0,87 | SOH 0,54 ; cycles 0,53 ; énergie 0,55 ; IR 0,58 | altitude 0,05 ; humidité 0,05 ; recall_flag 0,05 ; current 0,28 ; service_count 0,23 |

- Le firmware BMS prend en médiane 5 versions différentes par batterie sur ~19 observations : il change au hasard, y compris vers une version plus ancienne.
- `recall_flag` change d'une observation à l'autre pour 24 % des batteries.

---

## 2. Les quatre cibles

Script : `02_cibles.py`. Figures : `02_distributions_soh_rul.png`, `02_soh_vs_rul.png`, `02_classes_selon_soh.png`.

### 2.1 Distributions

| | moyenne | médiane | q05 | q95 | asymétrie |
|---|---|---|---|---|---|
| SOH (%) | 92,9 | 95,2 | 78,4 | 99,9 | −1,78 |
| RUL (cycles) | 1 491 | 1 142 | 0 | 3 828 | 0,81 |

- Le SOH est très asymétrique : la plupart des lignes concernent des batteries jeunes. 6,2 % des lignes sont à SOH ≤ 80 %. 574 batteries sur 2 600 passent sous 80 % au moins une fois.
- 9,5 % des lignes ont RUL = 0.

Par chimie :

| chimie | SOH moyen | RUL moyen | RUL médian |
|---|---|---|---|
| LFP | 96,1 | 3 055 | 3 104 |
| NMC | 92,6 | 998 | 1 051 |
| NCA | 91,5 | 782 | 807 |
| LMO | 89,3 | 466 | 490 |

### 2.2 Classes : un fort déséquilibre

| degradation_category | n | % | | failure_risk_label | n | % |
|---|---|---|---|---|---|---|
| Normal | 46 133 | 92,3 | | Low | 42 735 | 85,5 |
| Accelerated | 3 148 | 6,3 | | Medium | 4 409 | 8,8 |
| Critical | 719 | 1,4 | | High | 2 856 | 5,7 |

Pire classe atteinte par batterie :
- dégradation : 1 892 Normal, 529 Accelerated, 179 Critical ;
- risque : 1 505 Low, 534 Medium, 561 High.

Les classes rares ne concernent donc qu'un petit nombre de batteries : la stratification par groupe est importante.

### 2.3 Liens entre les cibles

- Corrélation de Spearman SOH–RUL : 0,665. Elle est plus forte pour les chimies qui s'usent vite (LMO 0,85) que pour le LFP (0,61).
- Catégorie × risque : V de Cramér 0,58. Tout « Critical » est « High ». En revanche, 253 lignes « Normal » sont « High » et 344 lignes « Accelerated » sont « Low ».

Par tranche de SOH (% en ligne) :

| SOH | RUL = 0 | Normal | Accelerated | Critical | Low | Medium | High |
|---|---|---|---|---|---|---|---|
| 55–70 | 99,9 | 0 | 0,1 | 99,9 | 0 | 0 | 100 |
| 70–75 | 98,7 | 0 | 100 | 0 | 0 | 1,4 | 98,6 |
| 75–80 | 84,4 | 0 | 100 | 0 | 0,2 | 34,5 | 65,3 |
| 80–82 | 58,0 | 91,6 | 8,4 | 0 | 2,0 | 78,3 | 19,8 |
| 82–85 | 37,1 | 91,5 | 8,5 | 0 | 18,9 | 77,3 | 3,8 |
| 85–88 | 12,6 | 92,0 | 8,0 | 0 | 65,6 | 34,3 | 0,2 |
| 88–90 | 2,8 | 92,3 | 7,7 | 0 | 92,2 | 7,8 | 0 |
| 90–95 | 0,0 | 100 | 0 | 0 | 99,4 | 0,6 | 0 |
| 95–100 | 0,0 | 100 | 0 | 0 | 100 | 0 | 0 |

### 2.4 Cohérence

- **`degradation_category` est une règle.**
  - Critical correspond exactement à SOH < 70 (max 69,99). Accelerated couvre 70 à 90. Normal commence à 80,01.
  - La règle « Critical < 70, Accelerated 70–80, Normal sinon » est juste sur 98,5 % des lignes.
  - Les 749 écarts sont tous des « Accelerated » entre 80 et 90 % de SOH. Dans cette tranche, la part d'Accelerated dépend de la chaleur : 0,1 % si le pic de température en charge rapide est sous 35 °C, 45 % entre 43 et 45 °C, 84 % au-dessus de 50 °C (de 0,1 % sous 25 °C à 81 % au-dessus de 40 °C en température ambiante).
  - La catégorie n'est donc pas un « motif de dégradation » appris : c'est un seuillage du SOH, plus un drapeau chaleur.
- **`failure_risk_label` se déduit surtout du SOH.**
  - Un arbre de profondeur 2 sur le SOH seul (High < 78,9, Medium < 85,9, Low au-delà) reproduit 95,0 % des labels.
  - Ajouter le RUL et l'IR ne monte qu'à 96,5 %.
  - Il existe une zone ambiguë entre 78,5 et 88,5 de SOH : 7 620 lignes, réparties en 41 % Low, 52 % Medium et 7 % High.
- **Le RUL contredit parfois le SOH.**
  - 1 875 lignes (3,8 %) ont un SOH au-dessus de 80 % mais un RUL de 0, dont 496 au-dessus de 85 %.
  - 255 lignes ont un SOH sous 80 % mais un RUL positif (jusqu'à 837).
  - Pour une batterie neuve (SOH > 95 %), le RUL va de 192 à 5 928 cycles.
  - Pour une même batterie, RUL + cycles est presque constant : coefficient de variation 0,18, contre 0,32 pour le RUL seul. Le RUL vaut donc à peu près « durée de vie propre à la batterie − cycles faits », avec un bruit d'environ 18 % à chaque observation.
- **Les labels oscillent dans le temps.** Entre deux observations successives d'une même batterie, 2,2 % des transitions de risque vont vers une classe meilleure, par exemple High → Low (984 cas), contre 2 357 vers une classe pire. Ce sont les fluctuations du SOH qui font franchir les seuils dans les deux sens.

---

## 3. Fuites de la cible et colonnes dérivées

Script : `03_fuites.py`. Figures : `03_correlations.png`, `03_formules_generateur.png`. Tableau complet : `results/03_score_colonne_seule.csv`.

### 3.1 Ce que vaut chaque colonne seule

Protocole : un gradient boosting sur une seule colonne, en validation croisée groupée par batterie (3 plis). On mesure le R² pour le SOH et le RUL, et la balanced accuracy (BA) pour les classes, où le hasard donne 0,333.

| colonne | R² SOH | R² RUL | BA dégradation | BA risque |
|---|---|---|---|---|
| **capacity_fade_pct** | **0,962** | 0,358 | **0,893** | **0,815** |
| **internal_resistance_mohm** | **0,832** | 0,357 | 0,677 | 0,756 |
| cycle_count | 0,727 | 0,139 | 0,553 | 0,565 |
| total_energy_throughput_kwh | 0,642 | 0,136 | 0,457 | 0,494 |
| battery_age_days | 0,623 | 0,096 | 0,345 | 0,438 |
| service_count | 0,324 | 0,051 | 0,335 | 0,343 |
| chemistry | 0,105 | **0,731** | 0,333 | 0,333 |
| pack_capacity_kwh | −0,021 | 0,133 | 0,333 | 0,333 |
| les 20 autres colonnes | ≤ 0,06 | ≤ 0,02 | 0,333 | 0,333 |

`capacity_fade_pct` n'atteint pas R² = 1 parce que 3,7 % de ses valeurs manquent.

Prédire une cible à partir d'une autre (même protocole) :
- le SOH prédit la dégradation avec une BA de 0,913 et le risque avec 0,836 ;
- le RUL prédit le SOH avec un R² de 0,70.

### 3.2 Colonnes calculées à partir des cibles : à exclure

| colonne | lien avec la cible | verdict |
|---|---|---|
| `capacity_fade_pct` | = 100 − SOH (écart max 7e-15) | fuite totale |
| `internal_resistance_mohm` | log(IR) = a(chimie) + b(chimie) × fade ; R² 0,73 à 0,86 selon la chimie, bruit log-normal de 13 à 15 %. Les autres colonnes n'ajoutent que +0,025 de R². Chimie + IR seules redonnent le SOH à 2,15 points près | fuite (dérivée du SOH), et non saisissable par l'utilisateur |
| `remaining_useful_life_cycles`, `degradation_category`, `failure_risk_label` | dérivées du même état latent | jamais en entrée d'un autre modèle, sauf sous forme de **prédiction** hors pli |

Paramètres de l'IR par chimie :

| chimie | R0 (mΩ à SOH 100) | hausse par point de fade |
|---|---|---|
| LFP | 30,8 | +6,6 % |
| NMC | 32,5 | +5,0 % |
| NCA | 33,4 | +4,7 % |
| LMO | 35,3 | +4,1 % |

### 3.3 Colonnes redondantes entre elles

| relation retrouvée | précision |
|---|---|
| `total_energy_throughput_kwh` = cycles × capacité × U(0,85 ; 1,00) | ratio min 0,8499, max 1,0000 ; test KS contre la loi uniforme : 0,007 ; corrélation 0,998 |
| `charge_time_avg_min` = capacité × DoD / puissance × 60 | corrélation des logs 0,995, bruit ±6 % |
| `peak_temp_during_fast_charge_c` = 0,07 + 0,998 × ambiante + 18,9 × fast_charge_ratio | R² 0,956, résidu 2,7 °C |
| `avg_charging_power_kw` ~ `fast_charge_ratio` | corrélation 0,83 |
| log(cycles) ~ log(âge) + 0,6 log(charges/mois) + 0,14 log(km/jour) | R² 0,968 |
| `age_days_from_dates` = `battery_age_days` | identiques |
| `avg_state_of_charge_pct` ~ DoD | Spearman −0,77 |

Conséquences :
- **Dans les 8 champs, `total_energy_throughput_kwh` est redondant** avec cycles × capacité. Il sert surtout à imputer les cycles manquants.
- Le pic de température ne contient rien de plus que l'ambiante et la charge rapide.
- Le temps de charge et la puissance de charge sont des reformulations de la charge rapide et de la DoD.

### 3.4 Features sûres

| usage | features |
|---|---|
| **Mode front (8 champs)** | chemistry, pack_capacity_kwh, cycle_count, battery_age_days, total_energy_throughput_kwh, avg_ambient_temp_c, avg_depth_of_discharge_pct, fast_charge_ratio |
| Utiles en plus, si un jour on a de la télémétrie | charge_cycles_per_month, avg_daily_distance_km, service_count (proxy de l'âge), days_since_service |
| Sans valeur (bruit pur) | humidity_pct, altitude_m, bms_firmware_version, recall_flag, manufacturer, vehicle_model, voltage_avg_v, current_avg_a |
| Redondantes | peak_temp (= ambiante + charge rapide), charge_time et charging_power (= charge rapide, DoD, capacité), age_days_from_dates |
| **Interdites** | capacity_fade_pct, internal_resistance_mohm, les trois autres cibles |

---

## 4. Facteurs de dégradation

Script : `04_facteurs.py`. Figures : `04_facteurs_degradation.png`, `04_classement_facteurs.png`.

### 4.1 La chimie, les cycles, l'âge

Perte de SOH pour 100 cycles (observations au-delà de 200 cycles) : **LFP 0,70, NMC 1,33, NCA 1,42, LMO 1,92 point** (médianes). La session SOH précédente trouvait 0,78 / 1,45 / 1,55 / 2,07 en moyennes ; c'est cohérent.

| cycles | LFP | NMC | NCA | LMO |
|---|---|---|---|---|
| 0–250 | 99,0 | 98,3 | 98,2 | 97,5 |
| 500–1000 | 94,9 | 90,5 | 89,6 | 86,1 |
| 1000–1500 | 92,2 | 85,0 | 83,7 | 78,6 |
| 1500–2000 | 89,7 | 80,4 | 78,1 | 71,9 |
| 2000–3000 | 86,8 | 74,8 | 72,0 | 63,9 |

(SOH médian par tranche de cycles.)

Le **vieillissement calendaire** est réel. À cycles égaux, chaque année ajoute environ 1,5 à 2 points de perte :

| cycles \ âge | < 1 an | 1–2 ans | 2–3 ans | 3–4 ans | > 4 ans |
|---|---|---|---|---|---|
| 250–500 | 4,0 | 5,5 | 7,2 | 8,5 | 9,9 |
| 500–1000 | 6,3 | 7,9 | 10,1 | 12,0 | 13,5 |
| 1500–2500 | – | 15,8 | 17,3 | 20,0 | 22,5 |

(Fade moyen en points.)

Un modèle de référence par chimie, fade = a·cycles + b·√âge + c·√cycles, explique R² 0,93 (LFP) à 0,96 (autres chimies) du fade. **La part calendaire domine** : LFP 3,2 points calendaires contre 1,1 de cyclage, LMO 7,0 contre 5,5, en moyenne sur le jeu.

### 4.2 Les autres facteurs, à chimie, cycles et âge égaux

Méthode : on calcule le ratio fade observé / fade attendu par le modèle de référence, où 1,10 signifie 10 % de perte en plus. Le ratio médian est de 0,98, avec un écart-type de 0,21.

| facteur | meilleure modalité | pire modalité | écart |
|---|---|---|---|
| pic de température en charge rapide | 10–20 °C : 0,94 | > 50 °C : 1,14 | 0,19 |
| température ambiante | 10–20 °C : 0,95 | > 40 °C : 1,11 | 0,16 |
| profondeur de décharge | < 40 % : 0,92 | > 90 % : 1,04 | 0,13 |
| charges par mois | < 10 : 0,91 | > 40 : 1,02 | 0,11 |
| SOC moyen | > 90 % : 0,93 | < 50 % : 1,03 | 0,10 |
| part de charge rapide | < 0,1 : 0,94 | > 0,7 : 1,04 | 0,10 |
| zone climatique | temperate 0,96 | hot_arid 1,00 | 0,04 |
| constructeur, modèle, capacité | | | ≤ 0,02 |
| rappel, altitude, humidité, firmware | | | ≤ 0,014 |

Lecture :
- **La chaleur est le premier facteur d'usage**, avec un seuil vers 30 °C. En dessous, le ratio est plat, entre 0,95 et 0,97. Au-dessus, il monte d'environ 1 % par degré. Le très froid (sous 0 °C) ressort légèrement (0,99), probablement un effet du modèle de référence.
- **La DoD et la charge rapide ont un effet linéaire et modeste.** Passer de 0 à 100 % de charges rapides augmente le fade d'environ 15 % (régression sur le log du ratio).
- **Le SOC moyen semble protecteur, mais c'est un artefact** : il est l'inverse de la DoD (Spearman −0,77). Physiquement, un SOC élevé use davantage.
- Les charges par mois, la distance et `service_count` ressortent en partie parce que le modèle de référence ne capte pas parfaitement l'intensité d'usage. Il ne faut pas les interpréter comme des causes.
- Les sensibilités sont **presque identiques d'une chimie à l'autre** : de 1,07 à 1,09 au-dessus de 35 °C, de 1,02 à 1,06 au-dessus de 85 % de DoD. Le générateur applique les mêmes multiplicateurs à des taux de base différents.

### 4.3 Interactions

| charge rapide \ ambiante | < 20 °C | 20–30 | 30–35 | > 35 |
|---|---|---|---|---|
| 0–0,2 | 0,93 | 0,94 | 0,99 | 1,05 |
| 0,2–0,4 | 0,95 | 0,96 | 1,01 | 1,08 |
| 0,4–0,6 | 0,98 | 0,98 | 1,04 | 1,11 |
| 0,6–1,0 | 1,00 | 1,00 | 1,10 | 1,13 |

- La pire combinaison, charge rapide fréquente par grande chaleur, perd environ 21 % de plus que la meilleure.
- Les effets **s'additionnent sans synergie** : le terme d'interaction de la régression vaut −0,16 % par unité, soit pratiquement rien.
- Même constat pour DoD × chaleur : de 0,92 dans la meilleure case à 1,14 dans la pire.
- Le seul vrai effet d'interaction se trouve dans le **label** « Accelerated » (§2.4) : chaleur ET SOH entre 80 et 90.

---

## 5. Trajectoires par batterie

Script : `05_trajectoires.py`. Figures : `05_trajectoires.png`, `05_vitesse_batteries.png`.

### 5.1 Vitesse de perte

| chimie | points / 100 cycles (médiane, q10–q90) | points / an (médiane, q10–q90) | cycles / jour |
|---|---|---|---|
| LFP | 0,67 (0,49–1,09) | 2,35 (1,55–3,48) | 0,93 |
| NMC | 1,31 (0,96–1,93) | 4,42 (2,92–6,51) | 0,93 |
| NCA | 1,41 (1,07–2,06) | 5,02 (3,33–7,50) | 0,94 |
| LMO | 1,91 (1,44–2,76) | 6,53 (4,40–9,40) | 0,94 |

Le rythme d'usage, en cycles par jour, est le même pour toutes les chimies.

Première observation à SOH ≤ 80 % :

| chimie | batteries concernées | âge médian | cycles médians |
|---|---|---|---|
| LFP | 0,8 % | 5,2 ans | 3 107 |
| NMC | 24 % | 3,9 ans | 1 730 |
| NCA | 33 % | 3,5 ans | 1 581 |
| LMO | 46 % | 2,9 ans | 1 178 |

### 5.2 Bruit autour de la trajectoire

- On ajuste pour chaque batterie SOH ~ cycles + √âge. Le résidu a un écart-type de 0,85 point, une distribution proche de la normale (aplatissement 0,45) et une autocorrélation lag-1 de −0,12 : **le bruit est indépendant d'une observation à l'autre**.
- 90 % des batteries voient leur SOH remonter d'au moins 1 point entre deux observations successives.
- Conséquence pour la modélisation : lisser les observations d'une même batterie ou utiliser son historique (features de lag) n'apporterait presque rien. Il n'y a pas de dérive capteur à suivre.

### 5.3 Ce qui distingue les batteries qui vieillissent vite

Indicateur : médiane, par batterie, du ratio fade observé / attendu. Médiane 0,97, q10 0,82, q90 1,13.

| moyenne par batterie | Q1 (lentes) | Q4 (rapides) | Spearman |
|---|---|---|---|
| cycles / jour | 0,86 | 1,11 | +0,23 |
| pic de température (°C) | 24,1 | 30,5 | +0,23 |
| km / jour | 42,5 | 55,6 | +0,23 |
| DoD (%) | 60,2 | 68,5 | +0,22 |
| SOC moyen (%) | 69,9 | 65,7 | −0,22 |
| température ambiante (°C) | 19,2 | 24,2 | +0,19 |
| part de charge rapide | 0,26 | 0,33 | +0,17 |
| humidité, altitude, capacité | ≈ | ≈ | ≈ 0 |

- Les climats chauds sont surreprésentés parmi les batteries rapides : 31 % de hot_arid et 29 % de tropical_humid dans le quartile Q4, contre 20–22 % de cold et temperate.
- La chimie, le constructeur et le modèle de véhicule se répartissent uniformément entre les quartiles.
- **Toutes ces variables réunies n'expliquent que R² 0,14** (régression linéaire, validation croisée 5 plis ; 0,09 en gradient boosting) de l'écart entre batteries.
- Le reste est le « facteur de qualité de fabrication » que décrit la documentation du jeu. Il est propre à chaque batterie et absent des colonnes. C'est la limite principale de toute prédiction sur une batterie inconnue.

---

## 6. Caractère synthétique

Script : `06_synthetique.py`. Figure : `06_empreintes_synthetiques.png`. La documentation le dit d'ailleurs : « fully synthetic, seed=42 ».

### 6.1 Empreintes du générateur

| empreinte | preuve |
|---|---|
| Formules exactes | fade = 100 − SOH ; énergie = cycles × capacité × U(0,85 ; 1) ; temps de charge = énergie / puissance ; pic = ambiante + 18,9 × charge rapide ; IR = R0 × exp(k × fade) (§3) |
| Cibles obtenues par seuillage | catégorie : seuils 70 / 80 ; risque : ~79 / ~86 (§2.4) |
| Distributions uniformes | capacité uniforme dans [55, 82] LFP, [60, 100] NMC, [65, 100] NCA, [40, 60] LMO (KS p de 0,52 à 0,99) ; dates de fabrication uniformes (p = 0,89) ; climat, constructeur et modèle quasi équiprobables |
| Écrêtage | 2 276 SOH à 100, 472 DoD à 100 %, 640 lignes à 0 de charge rapide, 712 lignes à 2 charges/mois, 279 lignes à 100 % d'humidité, pic de température bloqué à −10 °C |
| Indépendances irréalistes | humidité identique dans tous les climats (ANOVA p = 0,32 ; tropical_humid 54,8 % contre hot_arid 55,2 %) ; modèle de véhicule indépendant de la chimie (p = 0,16) et de la capacité (un Pickup a 72 kWh en moyenne, comme une Compact) ; tension et courant sans lien avec le SOH (corrélations 0,05 et −0,01) |
| Températures peu physiques | ±9,7 °C d'écart-type sur une « moyenne » ambiante au sein d'une même zone ; une batterie « cold » atteint 44 °C |
| Séries impossibles | cycles cumulés en baisse dans 16 % des transitions, révisions dans 26 %, SOH en hausse dans 31 % ; firmware qui change au hasard |
| Bruit injecté identifiable | valeurs aberrantes à 11–17 décimales ; manquants indépendants de tout |

### 6.2 Limites pour les modèles et la soutenance

- **Les performances mesurent la capacité à retrouver le générateur, pas la physique des batteries.** Un R² de 0,97 sur le SOH ne dit rien de ce qu'on obtiendrait sur une vraie flotte.
- **Les classes n'apportent rien de plus que le SOH.** Prédire la catégorie revient à prédire le SOH puis à le seuiller. On peut le présenter honnêtement comme une couche de lecture métier (« Critical = sous 70 % »).
- **Pas de vraie dynamique temporelle.** Les observations successives sont des tirages indépendants autour d'une courbe. Il ne faut pas vendre de modèle « séquentiel » ni de détection d'anomalie temporelle.
- **Les combinaisons absentes du jeu sont hors distribution.** Le front permet de saisir un LFP de 95 kWh, alors que le LFP n'existe qu'entre 55 et 82 kWh dans les données, ou 3 000 cycles en 200 jours. Le modèle extrapole à plat sur ces cas : il vaut mieux borner les sliders par chimie.
- **Recommandations de « conduite » à présenter avec prudence.** Les effets de la chaleur, de la DoD et de la charge rapide (±5 à 15 %) sont ceux que l'auteur du générateur a codés. Ils vont dans le sens de la littérature, mais leur amplitude n'a aucune valeur empirique.
- **Points positifs à mettre en avant** : nous avons détecté la fuite, découpé par batterie, identifié le plancher de bruit et nettoyé les valeurs injectées. Ce sont les compétences que le jeu permet de démontrer.

---

## 7. Recommandations pour les modèles

Script : `07_baselines.py`. Figure : `07_baselines_soh.png`. Tous les scores sont calculés **hors pli, en GroupKFold à 5 plis par `battery_id`**, avec un gradient boosting (HistGradientBoosting, 400 itérations), pondéré par classe pour les classifieurs.

Jeux de features :
- **U** : les 8 champs du front.
- **T** : toute la télémétrie sans fuite (20 colonnes numériques et 5 catégorielles).

### 7.1 SOH

| modèle | MAE | RMSE | R² |
|---|---|---|---|
| Médiane par chimie | 4,81 | 7,00 | 0,03 |
| **HGB — U (8 champs)** | **0,879** | 1,235 | **0,970** |
| HGB — T (télémétrie sans fuite) | 0,880 | 1,233 | 0,970 |
| HGB — T + IR | 0,628 | 0,865 | 0,985 |
| HGB — T + capacity_fade (fuite) | 0,090 | 0,355 | 0,998 |
| Régression linéaire « physique » sur U | 0,905 | – | 0,968 |

- La MAE du modèle U dépend du niveau de SOH : 0,64 point au-dessus de 95, 1,21 entre 80 et 90, 1,92 entre 70 et 80, 2,86 sous 70. Les fins de vie sont rares et plus bruitées.
- Par chimie : LFP 0,70, NMC 0,88, NCA 0,97, LMO 1,10.
- Importance par permutation (hausse de la MAE quand on mélange la colonne) :

| colonne | hausse de la MAE (points) |
|---|---|
| cycle_count | +2,50 |
| battery_age_days | +1,76 |
| chemistry | +1,75 |
| total_energy_throughput_kwh | +0,48 |
| capacité | +0,09 |
| ambiante | +0,06 |
| DoD | +0,05 |
| charge rapide | +0,03 |

- **Le SOH est la cible la plus prometteuse et elle est presque saturée** : 0,88 de MAE, contre un plancher de bruit d'environ 0,68.
- La régression linéaire « physique » est construite par chimie (cycles, √âge, √cycles) avec des termes de stress (chaleur, charge rapide, DoD) multipliés par l'usure. Elle fait 0,905, presque aussi bien que le gradient boosting, et chaque coefficient se lit : c'est un bon support de soutenance.

### 7.2 RUL

| modèle | MAE (cycles) | R² |
|---|---|---|
| Médiane par chimie | 487 | 0,730 |
| **HGB — U** | **317** | **0,875** |
| HGB — T | 315 | 0,877 |
| HGB — T + IR | 267 | 0,918 |
| HGB — U + SOH prédit hors pli | 318 | 0,874 |
| Régression linéaire actuelle (5 features sans chimie) | 951 | 0,138 |

- L'erreur relative médiane est de 19 % sur les RUL au-delà de 500 cycles, soit au niveau du bruit du label (~18 %).
- **La correction prioritaire est d'ajouter `chemistry`** : la médiane par chimie seule fait déjà mieux que le modèle actuel.
- Empiler le SOH prédit n'apporte rien. Le gradient boosting capte déjà l'information.

### 7.3 Découpage par ligne ou par batterie

| modèle | découpage par ligne | découpage par batterie |
|---|---|---|
| HGB — T, SOH (MAE) | 0,802 | 0,880 |
| HGB — T, RUL (MAE) | 287 | 316 |
| HGB — U, RUL (MAE) | 295 | 318 |
| Linéaire RUL actuel (MAE) | 949 | 951 |

Le découpage par ligne surestime la qualité de 9 à 10 %. Il faut **toujours grouper par `battery_id`** : `GroupShuffleSplit` pour un test unique, `StratifiedGroupKFold` pour les classes. `train_soh.py` et `train_degradation.py` le font déjà ; `train.py` (RUL) et `train_failure_risk.py` doivent passer à un découpage groupé.

### 7.4 Classes, et ce qui se passe derrière l'API

| degradation_category | balanced acc. | F1 macro | rappel Accelerated | rappel Critical |
|---|---|---|---|---|
| Classe majoritaire | 0,333 | 0,320 | 0 | 0 |
| **HGB pondéré — U** | **0,895** | 0,838 | 0,891 | 0,829 |
| HGB pondéré — T | 0,890 | 0,839 | 0,894 | 0,805 |
| Règle 70/80 appliquée au SOH prédit par U | 0,798 | 0,831 | 0,617 | 0,783 |
| Plafond : règle 70/80 sur le SOH réel | 0,921 | 0,952 | 0,762 | 1,000 |

| failure_risk_label | balanced acc. | F1 macro | rappel Medium | rappel High |
|---|---|---|---|---|
| Classe majoritaire | 0,333 | 0,307 | 0 | 0 |
| **HGB pondéré — U** | **0,817** | 0,761 | 0,762 | 0,773 |
| HGB pondéré — T | 0,821 | 0,773 | 0,758 | 0,777 |
| Plafond : arbre sur le SOH réel | 0,882 | 0,820 | 0,873 | 0,849 |

**Une fuite combinée à l'imputation donne un modèle inutile en production.** On entraîne avec les colonnes fuyantes, puis on teste sur des batteries jamais vues en remplaçant les colonnes non saisies par la médiane d'entraînement, comme le fait l'API :

| cible | colonnes en plus | test avec les vraies colonnes | test façon API |
|---|---|---|---|
| risque | capacity_fade + IR | BA 0,903 | **BA 0,333 : 100 % Low** |
| dégradation | capacity_fade + IR | BA 0,980 | **BA 0,333 : 100 % Normal** |
| dégradation | IR seule | BA 0,928 | BA 0,524 : 0 % Critical |

**Recommandation : entraîner chaque modèle exclusivement sur les colonnes que l'API reçoit.** La même règle vaut pour le SOH et le RUL. Avec seulement 8 champs, on ne perd rien (§7.1).

### 7.5 Features

- **À garder** : les 8 champs du front, qui suffisent. Ajouter la reconstruction de `chemistry` et de `pack_capacity_kwh` par batterie à l'entraînement, et compléter `battery_age_days` par les dates.
- **À retirer** : `capacity_fade_pct`, `internal_resistance_mohm`, les trois autres cibles, les identifiants, ainsi que les colonnes de bruit (humidité, altitude, firmware, rappel, constructeur, modèle, tension, courant).
- **Nettoyage** : mettre à NaN les valeurs à plus de 3 décimales (valeurs injectées) dans les 6 colonnes concernées.
- **Nouvelles features testées sur U** (MAE du SOH) :
  - cycles/jour : 0,875 ;
  - cycles équivalents (énergie / capacité) : 0,877 ;
  - cycles manquants imputés par énergie / (capacité × 0,925) : 0,872.

  Les gains sont négligeables : le gradient boosting trouve déjà ces relations. L'imputation des cycles par l'énergie reste utile dans l'API si l'utilisateur ne connaît pas ses cycles.
- **Idées pour un modèle linéaire ou pour la soutenance** : √âge, √cycles, termes de stress (température au-delà de 30 °C, DoD au-delà de 80 %, charge rapide) multipliés par l'usure, interaction chimie × cycles.

### 7.6 Ordre de priorité suggéré avant la V1 (vendredi 5 décembre)

1. Réentraîner le risque et la dégradation sur les 8 champs, avec un découpage groupé et des classes pondérées (§7.4). C'est le seul changement qui modifie réellement ce que voit l'utilisateur.
2. Ajouter `chemistry` au modèle RUL et passer au gradient boosting avec un découpage groupé (§7.2).
3. Garder le SOH tel quel (HGB sans IR). Option : un modèle SOH limité aux 8 champs, pour aligner l'entraînement sur l'API.
4. Dans le front, borner la capacité selon la chimie, et signaler les combinaisons cycles/âge improbables.

---

## Annexe : fichiers

| script | contenu | résultats | figures |
|---|---|---|---|
| `common.py` | chargement, chemins, helpers | – | – |
| `01_structure_qualite.py` | dimensions, manquants, doublons, aberrantes, dates, constance par batterie | `results/01_structure_qualite.md` | `01_manquants.png`, `01_batteries_periode.png` |
| `02_cibles.py` | distributions, classes, liens et cohérence des cibles | `results/02_cibles.md` | `02_distributions_soh_rul.png`, `02_soh_vs_rul.png`, `02_classes_selon_soh.png` |
| `03_fuites.py` | score de chaque colonne seule, formules, redondances | `results/03_fuites.md`, `results/03_score_colonne_seule.csv` | `03_correlations.png`, `03_formules_generateur.png` |
| `04_facteurs.py` | chimie, cycles, âge, facteurs d'usage, interactions | `results/04_facteurs.md` | `04_facteurs_degradation.png`, `04_classement_facteurs.png` |
| `05_trajectoires.py` | pentes par batterie, bruit, batteries rapides, fin de vie | `results/05_trajectoires.md` | `05_trajectoires.png`, `05_vitesse_batteries.png` |
| `06_synthetique.py` | empreintes du générateur | `results/06_synthetique.md` | `06_empreintes_synthetiques.png` |
| `07_baselines.py` | modèles de référence groupés par batterie, effet du découpage, fuite + imputation, nouvelles features | `results/07_baselines.md` | `07_baselines_soh.png` |
| `08_pdf.py` | assemble rapport, figures et résultats bruts en un PDF (Chrome sans interface) | `dataset_report.pdf` | – |
