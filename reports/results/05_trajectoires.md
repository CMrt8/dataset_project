
## Vitesse de perte de SOH par batterie

Pentes estimées par moindres carrés pour les batteries avec ≥ 5 observations exploitables (2600 batteries).
| chemistry | pts/100cyc_médiane | pts/100cyc_q10 | pts/100cyc_q90 | pts/an_médiane | pts/an_q10 | pts/an_q90 | cycles/jour_médiane | cycles/jour_q10 | cycles/jour_q90 |
|---|---|---|---|---|---|---|---|---|---|
| LFP | 0.67 | 0.49 | 1.09 | 2.35 | 1.55 | 3.48 | 0.93 | 0.44 | 1.66 |
| NMC | 1.31 | 0.96 | 1.93 | 4.42 | 2.92 | 6.51 | 0.93 | 0.45 | 1.64 |
| NCA | 1.41 | 1.07 | 2.06 | 5.02 | 3.33 | 7.50 | 0.94 | 0.47 | 1.73 |
| LMO | 1.91 | 1.44 | 2.76 | 6.53 | 4.40 | 9.40 | 0.94 | 0.50 | 1.66 |


### Bruit autour de la trajectoire individuelle

- Résidu d'un ajustement SOH ~ cycles + √âge propre à chaque batterie (bornes 55/100 exclues) : écart-type 0.85 pt, MAD×1,4826 0.81 pt, aplatissement 0.45
- Autocorrélation lag-1 des résidus successifs d'une même batterie : -0.115 → le bruit est tiré indépendamment à chaque observation (pas de dérive capteur).
- Batteries dont le SOH remonte d'au moins 1 point entre deux observations successives : 90.1 %

## Ce qui distingue les batteries qui vieillissent vite

Indicateur : médiane par batterie du ratio fade observé / fade attendu (modèle de référence par chimie, cycles et âge, cf. script 04). 1,2 = la batterie a perdu 20 % de capacité de plus que prévu.
- 2474 batteries ; ratio médian 0.973, q10 0.824, q90 1.132
|  | Q1 lentes | Q2 | Q3 | Q4 rapides | écart_Q4-Q1 | spearman_avec_ratio |
|---|---|---|---|---|---|---|
| cycles_per_day | 0.859 | 1.033 | 1.068 | 1.112 | 0.253 | 0.227 |
| peak_temp | 24.108 | 24.157 | 26.967 | 30.514 | 6.406 | 0.226 |
| km_day | 42.531 | 50.988 | 52.730 | 55.623 | 13.092 | 0.225 |
| dod | 60.169 | 63.880 | 66.930 | 68.523 | 8.354 | 0.223 |
| charges_month | 17.183 | 20.619 | 21.193 | 22.064 | 4.882 | 0.219 |
| soc | 69.919 | 68.043 | 66.521 | 65.719 | -4.199 | -0.218 |
| temp | 19.151 | 18.867 | 21.249 | 24.178 | 5.027 | 0.190 |
| fcr | 0.260 | 0.278 | 0.303 | 0.333 | 0.073 | 0.173 |
| power | 29.262 | 30.766 | 32.790 | 35.168 | 5.906 | 0.162 |
| altitude | 303.312 | 301.077 | 297.134 | 298.712 | -4.600 | -0.030 |
| pack_capacity_kwh | 72.787 | 72.857 | 72.716 | 72.216 | -0.571 | -0.021 |
| humidity | 54.961 | 54.970 | 54.855 | 55.083 | 0.121 | 0.016 |

Répartition des quartiles par climate_zone (% en ligne) :
| climate_zone | Q1 lentes | Q2 | Q3 | Q4 rapides | ratio_médian |
|---|---|---|---|---|---|
| cold | 26.7 | 28.7 | 23.1 | 21.5 | 0.956 |
| hot_arid | 19.2 | 22.6 | 27.3 | 30.9 | 1 |
| mixed | 27 | 24.9 | 24.9 | 23.3 | 0.964 |
| temperate | 29.8 | 26.4 | 23.6 | 20.2 | 0.955 |
| tropical_humid | 22.7 | 22.5 | 25.9 | 28.9 | 0.989 |

Répartition des quartiles par chemistry (% en ligne) :
| chemistry | Q1 lentes | Q2 | Q3 | Q4 rapides | ratio_médian |
|---|---|---|---|---|---|
| LFP | 23.5 | 23.7 | 24.6 | 28.2 | 0.983 |
| LMO | 26.3 | 24.5 | 26.6 | 22.6 | 0.97 |
| NCA | 25.4 | 25.8 | 24.3 | 24.5 | 0.97 |
| NMC | 25.4 | 25.8 | 25 | 23.8 | 0.968 |

Répartition des quartiles par manufacturer (% en ligne) :
| manufacturer | Q1 lentes | Q2 | Q3 | Q4 rapides | ratio_médian |
|---|---|---|---|---|---|
| Amperion | 25.5 | 24.8 | 26.9 | 22.7 | 0.969 |
| CellTech | 20.6 | 26.1 | 25.8 | 27.6 | 0.98 |
| GigaWatt Labs | 28.1 | 22.7 | 23.6 | 25.7 | 0.963 |
| IonFlux | 23.2 | 26.5 | 25.8 | 24.5 | 0.974 |
| NexCell | 27 | 20.7 | 27 | 25.4 | 0.98 |
| PowerGrid Batteries | 25.9 | 24.1 | 22.8 | 27.2 | 0.972 |
| StormCell | 22.6 | 30.6 | 22.6 | 24.2 | 0.965 |
| VoltaCore | 26.8 | 25.6 | 25.2 | 22.4 | 0.966 |

Répartition des quartiles par vehicle_model (% en ligne) :
| vehicle_model | Q1 lentes | Q2 | Q3 | Q4 rapides | ratio_médian |
|---|---|---|---|---|---|
| Compact-E1 | 23.5 | 23.2 | 28.8 | 24.5 | 0.98 |
| Crossover-X2 | 21.5 | 31 | 23.9 | 23.6 | 0.965 |
| Hatch-E3 | 28.7 | 27 | 23.6 | 20.6 | 0.961 |
| Pickup-E7 | 25.8 | 23.7 | 25.1 | 25.4 | 0.973 |
| SUV-E5 | 25.2 | 22.7 | 24 | 28.1 | 0.976 |
| Sedan-E1 | 26.6 | 21.5 | 27 | 24.9 | 0.98 |
| Sport-E9 | 23.7 | 26 | 22.7 | 27.6 | 0.973 |
| Van-E4 | 25.6 | 24.4 | 24.7 | 25.3 | 0.972 |

- Part de la variance du ratio entre batteries expliquée par l'usage et le contexte moyens (validation croisée 5 plis) : régression linéaire R² 0.143, gradient boosting R² 0.089
  → la majorité de l'écart entre batteries vient d'un facteur caché propre à chaque batterie (« qualité de fabrication » d'après la documentation du jeu), invisible dans les colonnes.
- Régression linéaire du ratio sur les 4 facteurs d'usage moyens (coefficients) : fcr +0.1300, dod +0.0013, temp +0.0020, soc -0.0011

### Fin de vie

Première observation à SOH ≤ 80 % (batteries qui l'atteignent) :
| chemistry | n | âge_médian_ans | cycles_médians | %_des_batteries |
|---|---|---|---|---|
| LFP | 6 | 5.2 | 3107.0 | 0.8 |
| NMC | 216 | 3.9 | 1729.5 | 24.3 |
| NCA | 177 | 3.5 | 1581.0 | 32.5 |
| LMO | 175 | 2.9 | 1178.0 | 45.9 |

