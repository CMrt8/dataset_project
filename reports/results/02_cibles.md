
## Distributions

|  | count | mean | std | min | 1% | 5% | 25% | 50% | 75% | 95% | 99% | max | asymétrie |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| state_of_health_pct | 50000.00 | 92.94 | 7.12 | 55.00 | 67.62 | 78.40 | 90.08 | 95.20 | 98.05 | 99.94 | 100.00 | 100.00 | -1.78 |
| remaining_useful_life_cycles | 50000.00 | 1491.18 | 1213.87 | 0.00 | 0.00 | 0.00 | 600.00 | 1142.00 | 2322.00 | 3828.00 | 4483.01 | 5928.00 | 0.81 |

- SOH = 100 exactement : 2276 lignes (4.6 %) ; SOH = 55 (plancher) : 94
- SOH ≤ 80 % (fin de vie usuelle) : 6.2 % des lignes ; batteries passées au moins une fois sous 80 % : 574 / 2600
- RUL = 0 : 4738 lignes (9.5 %)

SOH et RUL par chimie :
| chemistry | SOH_mean | SOH_median | SOH_std | RUL_mean | RUL_median | RUL_std |
|---|---|---|---|---|---|---|
| LFP | 96.1 | 97.0 | 3.5 | 3055.2 | 3104.0 | 841.4 |
| NMC | 92.6 | 94.6 | 6.7 | 997.7 | 1051.0 | 562.0 |
| NCA | 91.5 | 93.7 | 7.8 | 781.5 | 807.0 | 518.2 |
| LMO | 89.3 | 92.0 | 9.6 | 466.0 | 490.0 | 356.6 |


### Classes

| degradation_category | n | % |
|---|---|---|
| Normal | 46133 | 92.27 |
| Accelerated | 3148 | 6.30 |
| Critical | 719 | 1.44 |

Pire classe atteinte par batterie (degradation_category) : Normal 1892, Accelerated 529, Critical 179

| failure_risk_label | n | % |
|---|---|---|
| Low | 42735 | 85.47 |
| Medium | 4409 | 8.82 |
| High | 2856 | 5.71 |

Pire classe atteinte par batterie (failure_risk_label) : Low 1505, Medium 534, High 561


## Liens entre cibles

- Corrélation de Spearman SOH–RUL : 0.665 (Pearson 0.575)
  - LFP : Spearman 0.606
  - NMC : Spearman 0.748
  - NCA : Spearman 0.775
  - LMO : Spearman 0.845

Catégorie de dégradation × risque de panne (effectifs) :
| degradation_category | Low | Medium | High |
|---|---|---|---|
| Normal | 42391 | 3489 | 253 |
| Accelerated | 344 | 920 | 1884 |
| Critical | 0 | 0 | 719 |

- V de Cramér : 0.583

Par tranche de SOH : part de RUL = 0, catégorie et risque (% en ligne) :
| SOH | n | RUL=0_% | RUL_médian | Normal | Accelerated | Critical | Low | Medium | High |
|---|---|---|---|---|---|---|---|---|---|
| (54.99, 70.0] | 720 | 99.9 | 0.0 | 0.0 | 0.1 | 99.9 | 0.0 | 0.0 | 100.0 |
| (70.0, 75.0] | 840 | 98.7 | 0.0 | 0.0 | 100.0 | 0.0 | 0.0 | 1.4 | 98.6 |
| (75.0, 80.0] | 1558 | 84.4 | 0.0 | 0.0 | 100.0 | 0.0 | 0.2 | 34.5 | 65.3 |
| (80.0, 82.0] | 1021 | 58.0 | 0.0 | 91.6 | 8.4 | 0.0 | 2.0 | 78.3 | 19.8 |
| (82.0, 85.0] | 2122 | 37.1 | 117.5 | 91.5 | 8.5 | 0.0 | 18.9 | 77.3 | 3.8 |
| (85.0, 88.0] | 3260 | 12.6 | 409.0 | 92.0 | 8.0 | 0.0 | 65.6 | 34.3 | 0.2 |
| (88.0, 90.0] | 2855 | 2.8 | 646.0 | 92.3 | 7.7 | 0.0 | 92.2 | 7.8 | 0.0 |
| (90.0, 95.0] | 11992 | 0.0 | 1079.0 | 100.0 | 0.0 | 0.0 | 99.4 | 0.6 | 0.0 |
| (95.0, 100.0] | 25632 | 0.0 | 1634.0 | 100.0 | 0.0 | 0.0 | 100.0 | 0.0 | 0.0 |


## Cohérence des cibles


### degradation_category est une règle sur le SOH

| degradation_category | min | max | count |
|---|---|---|---|
| Normal | 80.01 | 100.00 | 46133 |
| Accelerated | 70.00 | 90.00 | 3148 |
| Critical | 55.00 | 69.99 | 719 |

- Règle « Critical si SOH < 70, Accelerated si 70 ≤ SOH ≤ 80, Normal sinon » : 98.50 % d'accord
- Désaccords : 749 lignes, toutes Accelerated au lieu de Normal : 1.000 ; SOH entre 80.01 et 90.0
- Dans la tranche 80 < SOH ≤ 90 (9258 lignes), part Accelerated : 8.1 %. Elle dépend de la chaleur :
| peak_temp_during_fast_charge_c | %Acc_selon_pic_temp |
|---|---|
| (-50, 35] | 0.1 |
| (35, 40] | 4.4 |
| (40, 43] | 21.5 |
| (43, 45] | 45.4 |
| (45, 47] | 68.6 |
| (47, 50] | 77.6 |
| (50, 200] | 84.0 |

| avg_ambient_temp_c | %Acc_selon_temp_ambiante |
|---|---|
| (-50, 25] | 0.1 |
| (25, 30] | 0.8 |
| (30, 35] | 9.6 |
| (35, 40] | 39.6 |
| (40, 45] | 80.9 |
| (45, 200] | 83.0 |

| fast_charge_ratio | %Acc_selon_charge_rapide |
|---|---|
| (-0.01, 0.2] | 4.3 |
| (0.2, 0.4] | 6.9 |
| (0.4, 0.6] | 13.2 |
| (0.6, 0.8] | 21.2 |
| (0.8, 1.0] | 30.8 |

→ « Accelerated » au-dessus de 80 % = batterie entre 80 et 90 % de SOH ET exposée à la chaleur (pic de charge rapide au-delà de ~45 °C, ambiance > 35 °C). Le reste de la catégorie est un seuillage du SOH.

### failure_risk_label : surtout le SOH, plus le RUL et la résistance

| failure_risk_label | min | median | max |
|---|---|---|---|
| Low | 78.48 | 96.17 | 100.00 |
| Medium | 73.88 | 83.52 | 97.44 |
| High | 55.00 | 74.48 | 88.38 |

Accuracy d'un arbre de décision ajusté sur tout le jeu (mesure à quel point le label est une fonction de ces variables) :
| variables | profondeur_2 | profondeur_4 | profondeur_8 |
|---|---|---|---|
| SOH seul | 0.950 | 0.950 | 0.950 |
| SOH + RUL | 0.950 | 0.957 | 0.959 |
| SOH + RUL + résistance | 0.950 | 0.958 | 0.965 |

Arbre de profondeur 2 sur le SOH seul :
```
|--- SOH <= 85.92
|   |--- SOH <= 78.88
|   |   |--- class: High
|   |--- SOH >  78.88
|   |   |--- class: Medium
|--- SOH >  85.92
|   |--- SOH <= 87.69
|   |   |--- class: Low
|   |--- SOH >  87.69
|   |   |--- class: Low
```
- Zone ambiguë 78,5 < SOH < 88,5 : 7620 lignes ; mélange Low 40.8 %, Medium 52.0 %, High 7.2 %

### RUL et SOH : incohérences

- SOH > 80 % mais RUL = 0 : 1875 lignes (3.8 %) ; dont SOH > 85 % : 496, SOH > 90 % : 5
- SOH < 80 % mais RUL > 0 : 255 lignes ; RUL max dans ce cas : 837
- SOH > 95 % : RUL de 192 à 5928 (médiane 1634)
- Pour une même batterie (lignes RUL > 0), RUL + cycle_count est à peu près constant : coefficient de variation médian 0.182 (contre 0.318 pour le RUL seul)
  → le RUL ressemble à « durée de vie totale propre à la batterie − cycles déjà faits », avec un bruit multiplicatif d'environ 15–20 % à chaque observation. Ce bruit plafonne ce qu'un modèle peut atteindre.

RUL médian par chimie et tranche de SOH :
| state_of_health_pct | LFP | NMC | NCA | LMO |
|---|---|---|---|---|
| (80, 85] | 410 | 69 | 29 | 8 |
| (85, 90] | 1557 | 573 | 436 | 290 |
| (90, 95] | 2550 | 983 | 812 | 530 |
| (95, 100] | 3337 | 1345 | 1140 | 773 |


### Stabilité des labels dans le temps

- degradation_category : transitions vers une classe meilleure (ex. High → Low) entre deux observations successives : 412 (0.9 % des transitions), vers une classe pire : 1161
- failure_risk_label : transitions vers une classe meilleure (ex. High → Low) entre deux observations successives : 984 (2.2 % des transitions), vers une classe pire : 2357
