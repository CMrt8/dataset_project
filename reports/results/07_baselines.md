
## SOH (state_of_health_pct)

| modèle | MAE | RMSE | R² |
|---|---|---|---|
| Médiane par chimie | 4.808 | 7.003 | 0.032 |
| HGB — U : 8 champs utilisateur | 0.879 | 1.235 | 0.970 |
| HGB — T : télémétrie sans fuite | 0.880 | 1.233 | 0.970 |
| HGB — T + IR (résistance interne) | 0.628 | 0.865 | 0.985 |
| HGB — T + capacity_fade (fuite) | 0.090 | 0.355 | 0.998 |

Erreur absolue moyenne du modèle U par tranche de SOH réel :
| soh | mean | count |
|---|---|---|
| (54.9, 70.0] | 2.86 | 720 |
| (70.0, 80.0] | 1.92 | 2398 |
| (80.0, 90.0] | 1.21 | 9258 |
| (90.0, 95.0] | 0.82 | 11992 |
| (95.0, 100.0] | 0.64 | 25632 |

Erreur absolue moyenne du modèle U par chimie :
| chem | abs_err |
|---|---|
| LFP | 0.70 |
| LMO | 1.10 |
| NCA | 0.97 |
| NMC | 0.88 |

Plancher de bruit : le SOH fluctue de ~0,85 pt (écart-type) autour de la trajectoire de sa propre batterie (script 05), soit une MAE incompressible d'environ 0,65–0,7 pt même avec un modèle parfait.
Importance par permutation (hausse de la MAE en points de SOH quand on mélange la colonne), modèle U, pli 1 :
|  | hausse_MAE |
|---|---|
| cycle_count | 2.501 |
| battery_age_days | 1.757 |
| chemistry | 1.749 |
| total_energy_throughput_kwh | 0.483 |
| pack_capacity_kwh | 0.087 |
| avg_ambient_temp_c | 0.062 |
| avg_depth_of_discharge_pct | 0.045 |
| fast_charge_ratio | 0.032 |


## RUL (remaining_useful_life_cycles)

| modèle | MAE | RMSE | R² |
|---|---|---|---|
| Médiane par chimie | 487.082 | 631.192 | 0.730 |
| HGB — U : 8 champs utilisateur | 317.222 | 429.064 | 0.875 |
| HGB — T : télémétrie sans fuite | 315.179 | 425.098 | 0.877 |
| HGB — T + IR (résistance interne) | 267.278 | 348.502 | 0.918 |
| HGB — U + SOH prédit (hors pli) | 318.227 | 430.536 | 0.874 |

Erreur relative du modèle U sur les lignes RUL > 500 : médiane 0.186
Plancher de bruit : pour une même batterie, RUL + cycles varie de ~18 % (coefficient de variation, script 02).

### Effet du découpage : par ligne vs par batterie

Même modèle, deux validations croisées à 5 plis. Le découpage par ligne laisse des observations de la même batterie des deux côtés.
|  | MAE | RMSE | R² |
|---|---|---|---|
| ('Régression linéaire, 5 features du train.py RUL actuel', 'par ligne (KFold)') | 949.414 | 1125.328 | 0.141 |
| ('Régression linéaire, 5 features du train.py RUL actuel', 'par batterie (GroupKFold)') | 950.931 | 1127.301 | 0.138 |
| ('HGB — U : 8 champs utilisateur', 'par ligne (KFold)') | 295.072 | 390.996 | 0.896 |
| ('HGB — U : 8 champs utilisateur', 'par batterie (GroupKFold)') | 317.665 | 429.099 | 0.875 |
| ('HGB — T : télémétrie sans fuite', 'par ligne (KFold)') | 286.900 | 375.616 | 0.904 |
| ('HGB — T : télémétrie sans fuite', 'par batterie (GroupKFold)') | 315.724 | 425.136 | 0.877 |
| ('HGB — T : télémétrie sans fuite (SOH)', 'par ligne (KFold)') | 0.802 | 1.072 | 0.977 |
| ('HGB — T : télémétrie sans fuite (SOH)', 'par batterie (GroupKFold)') | 0.880 | 1.233 | 0.970 |


## degradation_category

| modèle | accuracy | balanced_acc | F1_macro | rappel_Normal | rappel_Accelerated | rappel_Critical |
|---|---|---|---|---|---|---|
| Classe majoritaire | 0.923 | 0.333 | 0.320 | 1.000 | 0.000 | 0.000 |
| HGB équilibré — U : 8 champs utilisateur | 0.960 | 0.895 | 0.838 | 0.966 | 0.891 | 0.829 |
| HGB équilibré — T : télémétrie sans fuite | 0.962 | 0.890 | 0.839 | 0.969 | 0.894 | 0.805 |
| HGB équilibré — T + IR (résistance interne) | 0.976 | 0.928 | 0.894 | 0.981 | 0.930 | 0.873 |
| Règle 70/80 appliquée au SOH prédit par U | 0.967 | 0.798 | 0.831 | 0.993 | 0.617 | 0.783 |
| Plafond : règle 70/80 sur le SOH réel | 0.985 | 0.921 | 0.952 | 1.000 | 0.762 | 1.000 |
| HGB équilibré — U + SOH prédit (hors pli) | 0.961 | 0.898 | 0.841 | 0.968 | 0.890 | 0.834 |
| Plafond : arbre (prof. 3, équilibré) sur le SOH réel | 0.830 | 0.938 | 0.773 | 0.816 | 0.998 | 0.999 |


## failure_risk_label

| modèle | accuracy | balanced_acc | F1_macro | rappel_Low | rappel_Medium | rappel_High |
|---|---|---|---|---|---|---|
| Classe majoritaire | 0.855 | 0.333 | 0.307 | 1.000 | 0.000 | 0.000 |
| HGB équilibré — U : 8 champs utilisateur | 0.895 | 0.817 | 0.761 | 0.917 | 0.762 | 0.773 |
| HGB équilibré — T : télémétrie sans fuite | 0.904 | 0.821 | 0.773 | 0.928 | 0.758 | 0.777 |
| HGB équilibré — T + IR (résistance interne) | 0.934 | 0.893 | 0.845 | 0.946 | 0.862 | 0.873 |
| HGB équilibré — U + SOH prédit (hors pli) | 0.896 | 0.816 | 0.762 | 0.919 | 0.767 | 0.763 |
| Plafond : arbre (prof. 3, équilibré) sur le SOH réel | 0.914 | 0.882 | 0.820 | 0.923 | 0.873 | 0.849 |

Lecture : « Plafond » = ce qu'on obtiendrait si l'on connaissait le vrai SOH ; ce n'est pas un modèle utilisable, juste la borne supérieure due au bruit des labels.

## Ce que devient un modèle entraîné avec une fuite quand l'API impute la colonne

Scénario du front : seules 8 colonnes sont saisies, les autres sont remplies par la médiane d'entraînement. On entraîne sur la télémétrie + `capacity_fade_pct` et/ou `internal_resistance_mohm` (comme le train_failure_risk.py actuel ; IR seule pour train_degradation.py), puis on teste (batteries jamais vues) en remplaçant ces deux colonnes et toutes les colonnes non saisies par leur médiane d'entraînement.
|  | accuracy | balanced_acc | F1_macro | classes_prédites |
|---|---|---|---|---|
| ('failure_risk_label', 'capacity_fade_pct + internal_resistance_mohm', 'test avec les vraies colonnes') | 0.938 | 0.903 | 0.856 | Low 81 % / Medium 13 % / High 6 % |
| ('failure_risk_label', 'capacity_fade_pct + internal_resistance_mohm', 'test façon API (non saisies = médiane)') | 0.855 | 0.333 | 0.307 | Low 100 % / Medium 0 % / High 0 % |
| ('degradation_category', 'capacity_fade_pct + internal_resistance_mohm', 'test avec les vraies colonnes') | 0.993 | 0.980 | 0.976 | Normal 92 % / Accelerated 7 % / Critical 1 % |
| ('degradation_category', 'capacity_fade_pct + internal_resistance_mohm', 'test façon API (non saisies = médiane)') | 0.923 | 0.333 | 0.320 | Normal 100 % / Accelerated 0 % / Critical 0 % |
| ('degradation_category', 'internal_resistance_mohm', 'test avec les vraies colonnes') | 0.976 | 0.928 | 0.894 | Normal 91 % / Accelerated 8 % / Critical 1 % |
| ('degradation_category', 'internal_resistance_mohm', 'test façon API (non saisies = médiane)') | 0.953 | 0.524 | 0.560 | Normal 95 % / Accelerated 5 % / Critical 0 % |

À comparer aux modèles « U : 8 champs utilisateur » ci-dessus, entraînés directement sur ce que le front fournit.

## Nouvelles features à partir des 8 champs

| variante | MAE | RMSE | R² |
|---|---|---|---|
| U (référence) | 0.879 | 1.235 | 0.970 |
| U + cycles_per_day | 0.875 | 1.224 | 0.970 |
| U + equiv_full_cycles | 0.877 | 1.228 | 0.970 |
| U + cycles imputés par l'énergie | 0.872 | 1.222 | 0.971 |

Régression linéaire « physique » (par chimie : cycles, √âge, √cycles ; + termes de stress chaleur, charge rapide, DoD multipliés par l'usure) sur les 8 champs : MAE 0.905, R² 0.968. Moins précise que le gradient boosting mais lisible coefficient par coefficient.
