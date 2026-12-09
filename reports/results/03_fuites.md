
## Pouvoir prédictif de chaque colonne seule (validation croisée groupée par batterie)

Gradient boosting (HistGradientBoosting, 100 itérations) entraîné sur UNE seule colonne, GroupKFold à 3 plis par `battery_id`. R² pour SOH et RUL, balanced accuracy pour les classes (hasard = 0,333).
| colonne | R²_SOH | R²_RUL | BA_dégradation | BA_risque |
|---|---|---|---|---|
| capacity_fade_pct | 0.962 | 0.358 | 0.893 | 0.815 |
| internal_resistance_mohm | 0.832 | 0.357 | 0.677 | 0.756 |
| cycle_count | 0.727 | 0.139 | 0.553 | 0.565 |
| total_energy_throughput_kwh | 0.642 | 0.136 | 0.457 | 0.494 |
| age_days_from_dates | 0.633 | 0.098 | 0.343 | 0.448 |
| battery_age_days | 0.623 | 0.096 | 0.345 | 0.438 |
| service_count | 0.324 | 0.051 | 0.335 | 0.343 |
| days_since_service | 0.179 | 0.027 | 0.333 | 0.333 |
| chemistry | 0.105 | 0.731 | 0.333 | 0.333 |
| charge_cycles_per_month | 0.056 | 0.022 | 0.333 | 0.333 |
| avg_daily_distance_km | 0.026 | 0.010 | 0.333 | 0.333 |
| manufacturer | 0.002 | -0.005 | 0.333 | 0.333 |
| peak_temp_during_fast_charge_c | 0.001 | -0.004 | 0.333 | 0.333 |
| avg_ambient_temp_c | 0.001 | -0.003 | 0.333 | 0.333 |
| recall_flag | -0.000 | -0.002 | 0.333 | 0.333 |
| bms_firmware_version | -0.000 | -0.002 | 0.333 | 0.333 |
| voltage_avg_v | -0.001 | -0.002 | 0.333 | 0.333 |
| humidity_pct | -0.001 | -0.002 | 0.333 | 0.333 |
| climate_zone | -0.001 | -0.002 | 0.333 | 0.333 |
| altitude_m | -0.001 | -0.002 | 0.333 | 0.333 |
| avg_state_of_charge_pct | -0.001 | -0.003 | 0.333 | 0.333 |
| current_avg_a | -0.001 | -0.002 | 0.333 | 0.333 |
| avg_charging_power_kw | -0.001 | -0.003 | 0.333 | 0.333 |
| vehicle_model | -0.002 | -0.001 | 0.333 | 0.333 |
| charge_time_avg_min | -0.002 | -0.003 | 0.333 | 0.333 |
| avg_depth_of_discharge_pct | -0.002 | -0.003 | 0.333 | 0.333 |
| fast_charge_ratio | -0.003 | -0.005 | 0.333 | 0.333 |
| pack_capacity_kwh | -0.021 | 0.133 | 0.333 | 0.333 |

Une cible pour en prédire une autre (même protocole) :
|  | R²_SOH | R²_RUL | BA_dégradation | BA_risque |
|---|---|---|---|---|
| state_of_health_pct |  | 0.372 | 0.913 | 0.836 |
| remaining_useful_life_cycles | 0.699 |  | 0.557 | 0.713 |
| degradation_category | 0.537 | 0.107 |  | 0.634 |
| failure_risk_label | 0.684 | 0.214 | 0.531 |  |


## Colonnes calculées à partir des cibles

- `capacity_fade_pct` = 100 − SOH : écart absolu max 7.11e-15 sur 48131 lignes → **copie exacte de la cible**.

### internal_resistance_mohm

Modèle log(IR) = a_chimie + b_chimie × (100 − SOH), sur les valeurs non injectées :
| chimie | R0_mΩ (SOH=100) | hausse_%_par_point_de_fade | R²_log | bruit_multiplicatif_écart-type_% |
|---|---|---|---|---|
| LFP | 30.792 | 6.556 | 0.731 | 13.435 |
| NMC | 32.522 | 4.975 | 0.846 | 13.895 |
| NCA | 33.433 | 4.676 | 0.863 | 14.108 |
| LMO | 35.290 | 4.053 | 0.859 | 15.443 |

- R² de log(IR) avec chimie × SOH : 0.849 ; en ajoutant cycles, âge, température, charge rapide, DoD, capacité : 0.873 (+0.025) → l'IR ne contient presque rien d'autre que le SOH.
- SOH reconstruit par régression linéaire sur chimie + log(IR) (valeurs non injectées) : R² 0.838, MAE 2.15 pt

### Les autres cibles

- `degradation_category` : 98,5 % = seuillage du SOH (cf. script 02).
- `failure_risk_label` : 95 % reproduit par deux seuils sur le SOH (cf. script 02).
- `remaining_useful_life_cycles` : fonction bruitée de la durée de vie propre à la batterie et des cycles.
→ Les quatre cibles dérivent toutes du même état latent de dégradation. Utiliser une cible comme feature d'une autre est une fuite, sauf à passer par une **prédiction** de cette cible (empilement).

## Colonnes redondantes entre elles (formules du générateur)

- `total_energy_throughput_kwh` / (cycle_count × pack_capacity_kwh) : min 0.8499, max 1.0000, moyenne 0.9254, écart-type 0.0433. Test KS contre une loi uniforme sur [0,85 ; 1,00] : statistique 0.0070 → **énergie = cycles × capacité × U(0,85 ; 1,00)**.
  Corrélation énergie vs cycles × capacité : 0.9980
- `charge_time_avg_min` / (capacité × DoD / puissance × 60) : médiane 0.9997, écart-type 0.0633 ; corrélation des logs 0.9954 → **temps de charge = énergie rechargée / puissance**, bruit ±6 %.
- `peak_temp_during_fast_charge_c` ≈ 0.07 + 0.998 × ambiante + 18.88 × fast_charge_ratio : R² 0.956, résidu écart-type 2.67 °C
  avec la puissance de charge en plus : R² 0.956
- `avg_charging_power_kw` vs `fast_charge_ratio` : corrélation 0.834
- log(cycle_count) ~ log(âge) + log(charges/mois) + log(km/jour) : R² 0.968, coefficients [1.008, 0.598, 0.14] (âge seul : R² 0.864)
- `age_days_from_dates` = `battery_age_days` sur 100 % des lignes où les deux existent (cf. script 01) : redondance parfaite, utile seulement pour imputer.
- `voltage_avg_v` ~ chimie + capacité : R² 0.359 ; corrélation avec le SOH 0.046

Paires de colonnes avec |Spearman| ≥ 0,6 (valeurs injectées retirées) :
|  | spearman |
|---|---|
| ('capacity_fade_pct', 'state_of_health_pct') | -1.000 |
| ('cycle_count', 'total_energy_throughput_kwh') | 0.984 |
| ('avg_ambient_temp_c', 'peak_temp_during_fast_charge_c') | 0.941 |
| ('internal_resistance_mohm', 'state_of_health_pct') | -0.911 |
| ('internal_resistance_mohm', 'capacity_fade_pct') | 0.911 |
| ('cycle_count', 'state_of_health_pct') | -0.906 |
| ('cycle_count', 'capacity_fade_pct') | 0.906 |
| ('battery_age_days', 'cycle_count') | 0.903 |
| ('battery_age_days', 'total_energy_throughput_kwh') | 0.890 |
| ('total_energy_throughput_kwh', 'state_of_health_pct') | -0.885 |
| ('total_energy_throughput_kwh', 'capacity_fade_pct') | 0.885 |
| ('battery_age_days', 'capacity_fade_pct') | 0.884 |
| ('battery_age_days', 'state_of_health_pct') | -0.884 |
| ('avg_charging_power_kw', 'charge_time_avg_min') | -0.854 |
| ('avg_charging_power_kw', 'fast_charge_ratio') | 0.849 |
| ('cycle_count', 'internal_resistance_mohm') | 0.805 |
| ('total_energy_throughput_kwh', 'internal_resistance_mohm') | 0.784 |
| ('battery_age_days', 'internal_resistance_mohm') | 0.784 |
| ('avg_depth_of_discharge_pct', 'avg_state_of_charge_pct') | -0.765 |
| ('fast_charge_ratio', 'charge_time_avg_min') | -0.728 |
| ('battery_age_days', 'service_count') | 0.679 |
| ('internal_resistance_mohm', 'remaining_useful_life_cycles') | -0.678 |
| ('capacity_fade_pct', 'remaining_useful_life_cycles') | -0.665 |
| ('state_of_health_pct', 'remaining_useful_life_cycles') | 0.665 |
| ('cycle_count', 'service_count') | 0.606 |

