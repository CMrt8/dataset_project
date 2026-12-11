
## Dimensions et types

- Lignes : 50 000
- Colonnes : 35
- Batteries distinctes (`battery_id`) : 2600
- Observations distinctes (`observation_id`) : 50000
|  | type | n_uniques | manquants_% |
|---|---|---|---|
| battery_id | str | 2600 | 0.00 |
| observation_id | str | 50000 | 0.00 |
| chemistry | str | 4 | 6.92 |
| manufacturer | str | 8 | 4.92 |
| vehicle_model | str | 8 | 7.03 |
| pack_capacity_kwh | float64 | 588 | 4.60 |
| manufacture_date | datetime64[us] | 1515 | 3.82 |
| observation_date | datetime64[us] | 2106 | 4.43 |
| battery_age_days | float64 | 2101 | 6.00 |
| cycle_count | float64 | 2946 | 4.54 |
| climate_zone | str | 5 | 5.44 |
| avg_daily_distance_km | float64 | 2177 | 4.24 |
| avg_charging_power_kw | float64 | 1707 | 4.28 |
| fast_charge_ratio | float64 | 890 | 6.81 |
| avg_depth_of_discharge_pct | float64 | 860 | 5.66 |
| avg_state_of_charge_pct | float64 | 612 | 6.28 |
| charge_cycles_per_month | float64 | 526 | 4.11 |
| total_energy_throughput_kwh | float64 | 45055 | 6.74 |
| avg_ambient_temp_c | float64 | 1428 | 6.56 |
| humidity_pct | float64 | 948 | 5.47 |
| altitude_m | float64 | 1695 | 4.64 |
| internal_resistance_mohm | float64 | 8936 | 4.21 |
| voltage_avg_v | float64 | 718 | 5.61 |
| current_avg_a | float64 | 1652 | 4.97 |
| charge_time_avg_min | float64 | 5363 | 4.18 |
| peak_temp_during_fast_charge_c | float64 | 1533 | 4.26 |
| capacity_fade_pct | float64 | 3344 | 3.74 |
| service_count | float64 | 15 | 3.20 |
| last_service_date | datetime64[us] | 2082 | 37.66 |
| bms_firmware_version | str | 5 | 4.66 |
| recall_flag | float64 | 2 | 5.29 |
| state_of_health_pct | float64 | 3363 | 0.00 |
| remaining_useful_life_cycles | int64 | 4768 | 0.00 |
| failure_risk_label | str | 3 | 0.00 |
| degradation_category | str | 3 | 0.00 |


## Valeurs manquantes

- Colonnes sans aucun manquant : failure_risk_label, remaining_useful_life_cycles, battery_id, state_of_health_pct, observation_id, degradation_category
- Taux de manquants des autres colonnes (hors last_service_date) : min 3.2 %, médiane 4.8 %, max 7.0 %
- `last_service_date` : 37.7 % de manquants
- Lignes avec service_count = 0 : 18205 ; parmi elles, last_service_date manquant : 1.000
- Lignes avec service_count > 0 et last_service_date manquant : 0
- Lignes avec service_count manquant et last_service_date manquant : 626 sur 1600
  → le manque de `last_service_date` est structurel (aucune révision), pas une panne de capteur.
Nombre de colonnes manquantes par ligne (colonnes de features, hors last_service_date) :
|  | observé_% | attendu_si_indépendant_% |
|---|---|---|
| 0 | 23.08 | 23.18 |
| 1 | 34.75 | 34.63 |
| 2 | 25.30 | 25.25 |
| 3 | 11.66 | 11.82 |
| 4 | 4.01 | 3.89 |
| 5 | 0.99 | 0.99 |
| 6 | 0.18 | 0.21 |

- Corrélation max entre deux indicateurs de manquants : 0.0133
Le manque dépend-il de la cible ? (test de Welch sur le SOH, chi² sur le risque)
| colonne | SOH_moy_si_manquant | SOH_moy_sinon | p_ttest_SOH | p_chi2_risque |
|---|---|---|---|---|
| vehicle_model | 92.791 | 92.946 | 0.234 | 0.003 |
| chemistry | 92.938 | 92.935 | 0.979 | 0.082 |
| fast_charge_ratio | 92.836 | 92.942 | 0.400 | 0.790 |
| total_energy_throughput_kwh | 92.938 | 92.935 | 0.980 | 0.480 |
| avg_ambient_temp_c | 92.982 | 92.932 | 0.691 | 0.827 |
| avg_state_of_charge_pct | 93.011 | 92.930 | 0.532 | 0.197 |
| battery_age_days | 93.076 | 92.926 | 0.248 | 0.451 |
| avg_depth_of_discharge_pct | 93.121 | 92.924 | 0.161 | 0.806 |
| voltage_avg_v | 92.867 | 92.939 | 0.600 | 0.903 |
| humidity_pct | 92.969 | 92.933 | 0.797 | 0.237 |
| climate_zone | 92.978 | 92.933 | 0.745 | 0.699 |
| recall_flag | 93.065 | 92.928 | 0.333 | 0.566 |
| current_avg_a | 92.928 | 92.936 | 0.960 | 0.522 |
| manufacturer | 93.026 | 92.930 | 0.509 | 0.619 |
| bms_firmware_version | 92.869 | 92.938 | 0.652 | 0.380 |
| altitude_m | 93.069 | 92.929 | 0.344 | 0.051 |
| pack_capacity_kwh | 93.166 | 92.924 | 0.105 | 0.404 |
| cycle_count | 92.862 | 92.939 | 0.617 | 0.839 |
| observation_date | 92.953 | 92.934 | 0.900 | 0.393 |
| avg_charging_power_kw | 92.766 | 92.943 | 0.268 | 0.079 |
| peak_temp_during_fast_charge_c | 93.031 | 92.931 | 0.517 | 0.162 |
| avg_daily_distance_km | 93.092 | 92.928 | 0.280 | 0.232 |
| internal_resistance_mohm | 92.850 | 92.939 | 0.574 | 0.159 |
| charge_time_avg_min | 92.752 | 92.943 | 0.238 | 0.199 |
| charge_cycles_per_month | 92.771 | 92.942 | 0.309 | 0.221 |
| manufacture_date | 93.023 | 92.932 | 0.577 | 0.508 |
| capacity_fade_pct | 92.959 | 92.934 | 0.882 | 0.363 |
| service_count | 93.270 | 92.924 | 0.041 | 0.140 |

- Tests significatifs après correction de Bonferroni (α = 0,05/28) : 0 sur 56

## Doublons

- Lignes strictement identiques : 0
- `observation_id` dupliqués : 0
- Lignes identiques hors `observation_id` : 0
- Couples (battery_id, observation_date) dupliqués (dates non manquantes) : 0

## Valeurs aberrantes

Les valeurs injectées par le générateur se trahissent par leur précision : les colonnes sont arrondies à 1 ou 2 décimales, mais certaines valeurs en ont 11 à 17 (multipliées après l'arrondi).
| colonne | n_valeurs_longues | %_des_non_manquants |
|---|---|---|
| avg_charging_power_kw | 700 | 1.46 |
| avg_ambient_temp_c | 732 | 1.57 |
| internal_resistance_mohm | 715 | 1.49 |
| current_avg_a | 495 | 1.04 |
| charge_time_avg_min | 901 | 1.88 |
| peak_temp_during_fast_charge_c | 803 | 1.68 |

- Lignes touchées par au moins une valeur injectée : 4180 (8.4 %)
Rapport entre la valeur injectée et la médiane des valeurs normales de la même batterie (colonne ambiante/pic de température : ratio peu lisible près de 0 °C) :
| colonne | ratio_q05 | ratio_q25 | ratio_q75 | ratio_q95 | %_ratio_0.6-1.4 | %_dans_plage_normale_0.1-99.9 |
|---|---|---|---|---|---|---|
| avg_charging_power_kw | 0.23 | 0.42 | 1.57 | 2.33 | 28.71 | 96.00 |
| avg_ambient_temp_c | 0.17 | 0.38 | 1.56 | 2.20 | 22.40 | 89.48 |
| internal_resistance_mohm | 0.27 | 0.44 | 1.57 | 2.11 | 22.94 | 66.99 |
| current_avg_a | 0.28 | 0.41 | 1.57 | 1.89 | 16.16 | 17.78 |
| charge_time_avg_min | 0.25 | 0.47 | 1.59 | 2.76 | 30.85 | 95.56 |
| peak_temp_during_fast_charge_c | 0.23 | 0.40 | 1.52 | 2.09 | 25.40 | 91.66 |

Lecture : la valeur est divisée (ratio ≈ 0,2–0,5) ou multipliée (ratio ≈ 1,5–2,5) ; la grande majorité reste dans la plage des valeurs normales, donc invisible à une règle de seuil.
Règle 3×IQR (hors cibles) : la règle classique ne retrouve qu'une partie des valeurs injectées, et signale des valeurs légitimes sur les variables à queue lourde (cycles, énergie).
| colonne | hors_3IQR | dont_injectées | injectées_total |
|---|---|---|---|
| cycle_count | 445 | 0 | 0 |
| avg_daily_distance_km | 405 | 0 | 0 |
| avg_charging_power_kw | 25 | 11 | 700 |
| total_energy_throughput_kwh | 541 | 0 | 0 |
| avg_ambient_temp_c | 3 | 3 | 732 |
| altitude_m | 423 | 0 | 0 |
| internal_resistance_mohm | 531 | 31 | 715 |
| current_avg_a | 199 | 199 | 495 |
| charge_time_avg_min | 1334 | 33 | 901 |
| peak_temp_during_fast_charge_c | 4 | 4 | 803 |
| capacity_fade_pct | 378 | 0 | 0 |
| service_count | 151 | 0 | 0 |
| recall_flag | 721 | 0 | 0 |


### Plages et unités

|  | min | median | max |
|---|---|---|---|
| pack_capacity_kwh | 40 | 72.6 | 100 |
| battery_age_days | 1 | 424 | 2184 |
| cycle_count | 1 | 371 | 5073 |
| avg_daily_distance_km | 3 | 39.3 | 400 |
| avg_charging_power_kw | 0.9028 | 28.8 | 159.6 |
| fast_charge_ratio | 0 | 0.272 | 0.939 |
| avg_depth_of_discharge_pct | 10 | 65.1 | 100 |
| avg_state_of_charge_pct | 30.9 | 67.8 | 95 |
| charge_cycles_per_month | 2 | 18.9 | 57.5 |
| total_energy_throughput_kwh | 36.4 | 2.413e+04 | 4.024e+05 |
| avg_ambient_temp_c | -23.4 | 21.3 | 83.71 |
| humidity_pct | 5 | 55 | 100 |
| altitude_m | 0 | 210 | 3214 |
| internal_resistance_mohm | 7.677 | 43.08 | 307.1 |
| voltage_avg_v | 318.5 | 365.6 | 402.8 |
| current_avg_a | 25.35 | 137.3 | 291.8 |
| charge_time_avg_min | 5.471 | 94.4 | 1232 |
| peak_temp_during_fast_charge_c | -10.9 | 26.8 | 93.64 |
| capacity_fade_pct | 0 | 4.8 | 45 |
| service_count | 0 | 1 | 15 |
| recall_flag | 0 | 0 | 1 |
| state_of_health_pct | 55 | 95.2 | 100 |
| remaining_useful_life_cycles | 0 | 1142 | 5928 |

- Température ambiante > 50 °C : 76 lignes, dont injectées : 76
- Temps de charge > 600 min : 598 lignes, dont injectées : 17
- SOH bloqué aux bornes : 2276 lignes à 100 %, 94 lignes à 55 % (plancher)
- `capacity_fade_pct` max : 45.0 (= 100 − 55)
- fast_charge_ratio dans [0, 1] : 46595 / 46595

## Batteries, observations et période couverte

- Observations par batterie : min 7, médiane 19, moyenne 19.2, max 37
- `manufacture_date` : du 2020-09-29 au 2026-07-29
- `observation_date` : du 2020-10-07 au 2026-09-27
- `battery_age_days` : de 1 à 2184 jours (6.0 ans)
- Âge calculé par les dates = battery_age_days sur 1.0000 des 43199 lignes où les deux existent
- battery_age_days manquant mais récupérable par les dates : 2764 lignes (sur 3002 manquants)
- last_service_date postérieure à l'observation : 0 ; antérieure à la fabrication : 0
Observations par année :
| observation_date | n_obs |
|---|---|
| 2020.0 | 51 |
| 2021.0 | 1129 |
| 2022.0 | 2959 |
| 2023.0 | 4950 |
| 2024.0 | 8082 |
| 2025.0 | 13599 |
| 2026.0 | 17014 |

- Durée suivie par batterie (max − min de l'âge) : médiane 968 j, min 19 j, max 2161 j
- Âge à la première observation : médiane 33 j (les batteries sont suivies dès leurs premières semaines)

### Ce qui est constant par batterie

| colonne | %_batteries_constantes | valeurs_distinctes_moy | part_variance_entre_batteries |
|---|---|---|---|
| chemistry | 100.00 | 1.00 |  |
| climate_zone | 100.00 | 1.00 |  |
| vehicle_model | 100.00 | 1.00 |  |
| pack_capacity_kwh | 100.00 | 1.00 | 1.00 |
| manufacture_date | 100.00 | 1.00 |  |
| manufacturer | 100.00 | 1.00 |  |
| recall_flag | 75.58 | 1.24 | 0.05 |
| degradation_category | 72.77 | 1.34 |  |
| failure_risk_label | 57.88 | 1.63 |  |
| last_service_date | 0.46 | 11.89 |  |
| service_count | 0.04 | 4.94 | 0.23 |
| cycle_count | 0.00 | 18.03 | 0.53 |
| current_avg_a | 0.00 | 17.97 | 0.28 |
| remaining_useful_life_cycles | 0.00 | 17.60 | 0.87 |
| state_of_health_pct | 0.00 | 18.59 | 0.54 |
| observation_date | 0.00 | 18.38 |  |
| bms_firmware_version | 0.00 | 4.87 |  |
| capacity_fade_pct | 0.00 | 17.91 | 0.54 |
| peak_temp_during_fast_charge_c | 0.00 | 17.61 | 0.78 |
| charge_time_avg_min | 0.00 | 18.19 | 0.56 |
| voltage_avg_v | 0.00 | 17.60 | 0.59 |
| avg_daily_distance_km | 0.00 | 18.18 | 0.39 |
| internal_resistance_mohm | 0.00 | 18.36 | 0.58 |
| altitude_m | 0.00 | 18.06 | 0.05 |
| humidity_pct | 0.00 | 17.92 | 0.05 |
| battery_age_days | 0.00 | 18.08 | 0.43 |
| total_energy_throughput_kwh | 0.00 | 17.93 | 0.55 |
| charge_cycles_per_month | 0.00 | 17.15 | 0.86 |
| avg_state_of_charge_pct | 0.00 | 17.37 | 0.54 |
| avg_depth_of_discharge_pct | 0.00 | 17.28 | 0.86 |
| fast_charge_ratio | 0.00 | 16.88 | 0.92 |
| avg_charging_power_kw | 0.00 | 17.87 | 0.65 |
| avg_ambient_temp_c | 0.00 | 17.11 | 0.82 |

Lecture : `part_variance_entre_batteries` proche de 1 = la colonne caractérise la batterie ; proche de 0 = elle est retirée au hasard à chaque observation (altitude, humidité, recall_flag).

### Compteurs cumulés non monotones

Entre deux observations successives d'une même batterie (triées par âge) :
| colonne | %_baisses | %_hausses |
|---|---|---|
| cycle_count | 18.5 | 80.2 |
| total_energy_throughput_kwh | 21.9 | 78.1 |
| service_count | 29.8 | 36.0 |
| state_of_health_pct | 65.5 | 33.0 |
| internal_resistance_mohm | 37.8 | 62.1 |

- Versions de firmware BMS distinctes par batterie : médiane 5 (la version change au hasard d'une observation à l'autre, y compris vers une version plus ancienne)
- Batteries dont recall_flag change entre observations : 24.4 %
