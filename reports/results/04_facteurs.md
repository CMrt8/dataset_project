
## Chimie, cycles et âge

Perte de SOH par 100 cycles (observations ≥ 200 cycles, ratio brut fade / cycles) :
| chemistry | fade_médian_pour_100_cycles | fade_moyen_pour_100_cycles | n_obs |
|---|---|---|---|
| LFP | 0.70 | 0.75 | 9532 |
| NMC | 1.33 | 1.40 | 10899 |
| NCA | 1.42 | 1.49 | 6787 |
| LMO | 1.92 | 2.00 | 4692 |

SOH médian par chimie et tranche de cycles :
| cycle_count | LFP | NMC | NCA | LMO |
|---|---|---|---|---|
| (0, 250] | 99.0 | 98.3 | 98.2 | 97.5 |
| (250, 500] | 97.1 | 94.6 | 94.3 | 92.3 |
| (500, 1000] | 94.9 | 90.5 | 89.6 | 86.1 |
| (1000, 1500] | 92.2 | 85.0 | 83.7 | 78.6 |
| (1500, 2000] | 89.7 | 80.4 | 78.1 | 71.9 |
| (2000, 3000] | 86.8 | 74.8 | 72.0 | 63.9 |
| (3000, 6000] | 83.5 | 67.8 | 61.2 | 55.0 |

Cycles médians des observations à SOH ≤ 80 % : LFP 3324, NMC 2072, NCA 1932, LMO 1534

### Vieillissement calendaire : à cycles égaux, l'âge compte

Fade moyen (100 − SOH, en points) par tranche de cycles (lignes) et d'âge (colonnes) :
| cycle_count | <1 an | 1–2 ans | 2–3 ans | 3–4 ans | >4 ans |
|---|---|---|---|---|---|
| (0, 250] | 1.6 | 3.8 | 5.5 |  |  |
| (250, 500] | 4.0 | 5.5 | 7.2 | 8.5 | 9.9 |
| (500, 1000] | 6.3 | 7.9 | 10.1 | 12.0 | 13.5 |
| (1000, 1500] |  | 12.2 | 13.2 | 15.0 | 17.7 |
| (1500, 2500] |  | 15.8 | 17.3 | 20.0 | 22.5 |

(cellules avec moins de 30 observations masquées)

Modèle de référence par chimie : fade = a·cycles + b·√âge + c·√cycles + constante
| chimie | a (par cycle) | b (par √jour) | c (par √cycle) | constante | R² |
|---|---|---|---|---|---|
| LFP | 0.0051 | 0.1487 | -0.0812 | -0.4083 | 0.9278 |
| NMC | 0.0091 | 0.2494 | -0.0964 | -1.0334 | 0.9596 |
| NCA | 0.0106 | 0.2676 | -0.1232 | -1.0001 | 0.9628 |
| LMO | 0.0120 | 0.3300 | -0.0665 | -1.7433 | 0.9635 |

Contribution moyenne au fade sur le jeu : LFP : calendaire 3.2 pt, cyclage 1.1 pt ; NMC : calendaire 5.3 pt, cyclage 3.1 pt ; NCA : calendaire 5.8 pt, cyclage 3.8 pt ; LMO : calendaire 7.0 pt, cyclage 5.5 pt

Ratio fade observé / fade attendu (lignes où fade attendu > 2 pts, n = 35923) : médiane 0.979, écart-type 0.207

## Effet de chaque facteur à chimie, cycles et âge égaux


### climate_zone

| climate_zone | n | ratio_moyen | ratio_médian | SOH_moyen |
|---|---|---|---|---|
| cold | 7310 | 0.962 | 0.966 | 92.593 |
| temperate | 6619 | 0.956 | 0.963 | 93.419 |
| mixed | 7286 | 0.967 | 0.973 | 93.180 |
| tropical_humid | 7260 | 0.988 | 0.994 | 92.710 |
| hot_arid | 7448 | 1.000 | 1.002 | 92.812 |


### avg_ambient_temp_c

| avg_ambient_temp_c | n | ratio_moyen | ratio_médian | SOH_moyen |
|---|---|---|---|---|
| (-30, 0] | 1898 | 0.988 | 0.987 | 91.433 |
| (0, 10] | 4935 | 0.951 | 0.957 | 92.390 |
| (10, 20] | 9156 | 0.946 | 0.952 | 93.081 |
| (20, 25] | 5206 | 0.950 | 0.954 | 93.295 |
| (25, 30] | 4659 | 0.968 | 0.975 | 93.272 |
| (30, 35] | 3441 | 1.015 | 1.019 | 93.190 |
| (35, 40] | 2184 | 1.056 | 1.065 | 92.853 |
| (40, 60] | 1563 | 1.109 | 1.114 | 92.609 |


### peak_temp_during_fast_charge_c

| peak_temp_during_fast_charge_c | n | ratio_moyen | ratio_médian | SOH_moyen |
|---|---|---|---|---|
| (-20, 10] | 3874 | 0.962 | 0.967 | 91.954 |
| (10, 20] | 7101 | 0.944 | 0.949 | 92.773 |
| (20, 30] | 10135 | 0.950 | 0.955 | 93.138 |
| (30, 40] | 8105 | 0.988 | 0.994 | 93.159 |
| (40, 45] | 2394 | 1.037 | 1.046 | 93.256 |
| (45, 50] | 1328 | 1.086 | 1.086 | 93.033 |
| (50, 90] | 862 | 1.135 | 1.145 | 92.071 |


### fast_charge_ratio

| fast_charge_ratio | n | ratio_moyen | ratio_médian | SOH_moyen |
|---|---|---|---|---|
| (-0.01, 0.1] | 4235 | 0.942 | 0.945 | 92.915 |
| (0.1, 0.2] | 7077 | 0.958 | 0.959 | 92.996 |
| (0.2, 0.3] | 7424 | 0.968 | 0.973 | 93.067 |
| (0.3, 0.4] | 6014 | 0.985 | 0.991 | 92.931 |
| (0.4, 0.5] | 4342 | 0.992 | 0.998 | 92.811 |
| (0.5, 0.6] | 2512 | 1.008 | 1.013 | 92.583 |
| (0.6, 0.7] | 1297 | 1.016 | 1.030 | 93.012 |
| (0.7, 1.0] | 591 | 1.037 | 1.033 | 93.315 |


### avg_depth_of_discharge_pct

| avg_depth_of_discharge_pct | n | ratio_moyen | ratio_médian | SOH_moyen |
|---|---|---|---|---|
| (0, 40] | 1973 | 0.919 | 0.919 | 93.428 |
| (40, 50] | 3961 | 0.938 | 0.940 | 93.176 |
| (50, 60] | 6845 | 0.957 | 0.959 | 93.125 |
| (60, 70] | 8193 | 0.973 | 0.976 | 92.937 |
| (70, 80] | 7084 | 0.989 | 0.997 | 92.686 |
| (80, 85] | 2365 | 1.013 | 1.020 | 92.752 |
| (85, 90] | 1605 | 1.025 | 1.036 | 92.705 |
| (90, 100] | 1890 | 1.044 | 1.043 | 92.360 |


### avg_state_of_charge_pct

| avg_state_of_charge_pct | n | ratio_moyen | ratio_médian | SOH_moyen |
|---|---|---|---|---|
| (0, 50] | 1583 | 1.026 | 1.031 | 92.667 |
| (50, 60] | 6250 | 1.002 | 1.010 | 92.665 |
| (60, 70] | 12012 | 0.981 | 0.985 | 92.893 |
| (70, 80] | 10296 | 0.958 | 0.962 | 93.044 |
| (80, 90] | 3220 | 0.933 | 0.935 | 93.249 |
| (90, 100] | 337 | 0.926 | 0.923 | 93.796 |


### avg_charging_power_kw

| avg_charging_power_kw | n | ratio_moyen | ratio_médian | SOH_moyen |
|---|---|---|---|---|
| (0, 15] | 5254 | 0.951 | 0.952 | 92.862 |
| (15, 25] | 8549 | 0.961 | 0.964 | 92.980 |
| (25, 35] | 7756 | 0.976 | 0.981 | 93.056 |
| (35, 50] | 7222 | 0.988 | 0.994 | 92.891 |
| (50, 75] | 4263 | 1.003 | 1.012 | 92.806 |
| (75, 200] | 843 | 1.019 | 1.033 | 93.176 |


### avg_daily_distance_km

| avg_daily_distance_km | n | ratio_moyen | ratio_médian | SOH_moyen |
|---|---|---|---|---|
| (0, 20] | 6886 | 0.936 | 0.953 | 94.575 |
| (20, 40] | 10220 | 0.970 | 0.978 | 93.423 |
| (40, 60] | 6845 | 0.986 | 0.984 | 92.679 |
| (60, 100] | 6723 | 0.993 | 0.990 | 91.871 |
| (100, 400] | 3729 | 1.007 | 0.994 | 90.569 |


### charge_cycles_per_month

| charge_cycles_per_month | n | ratio_moyen | ratio_médian | SOH_moyen |
|---|---|---|---|---|
| (0, 10] | 5155 | 0.912 | 0.932 | 95.434 |
| (10, 20] | 13001 | 0.968 | 0.978 | 93.780 |
| (20, 30] | 10143 | 0.993 | 0.989 | 92.110 |
| (30, 40] | 4511 | 1.009 | 0.995 | 90.575 |
| (40, 60] | 1649 | 1.023 | 0.999 | 88.577 |


### pack_capacity_kwh

| pack_capacity_kwh | n | ratio_moyen | ratio_médian | SOH_moyen |
|---|---|---|---|---|
| (0, 55] | 4461 | 0.967 | 0.967 | 89.609 |
| (55, 65] | 6417 | 0.981 | 0.986 | 93.938 |
| (65, 75] | 9241 | 0.987 | 0.991 | 93.900 |
| (75, 85] | 7560 | 0.972 | 0.977 | 93.354 |
| (85, 101] | 8244 | 0.965 | 0.970 | 92.204 |


### humidity_pct

| humidity_pct | n | ratio_moyen | ratio_médian | SOH_moyen |
|---|---|---|---|---|
| (0, 30] | 2791 | 0.974 | 0.977 | 92.951 |
| (30, 50] | 10392 | 0.974 | 0.977 | 92.971 |
| (50, 70] | 14013 | 0.975 | 0.980 | 92.870 |
| (70, 101] | 6766 | 0.977 | 0.980 | 92.996 |


### altitude_m

| altitude_m | n | ratio_moyen | ratio_médian | SOH_moyen |
|---|---|---|---|---|
| (-1, 100] | 9678 | 0.976 | 0.982 | 92.932 |
| (100, 300] | 11950 | 0.977 | 0.979 | 92.906 |
| (300, 600] | 8067 | 0.975 | 0.979 | 92.970 |
| (600, 4000] | 4570 | 0.969 | 0.975 | 92.907 |


### manufacturer

| manufacturer | n | ratio_moyen | ratio_médian | SOH_moyen |
|---|---|---|---|---|
| Amperion | 4141 | 0.971 | 0.977 | 93.183 |
| CellTech | 4944 | 0.985 | 0.987 | 92.197 |
| GigaWatt Labs | 4738 | 0.974 | 0.983 | 92.969 |
| IonFlux | 4585 | 0.981 | 0.982 | 92.571 |
| NexCell | 4546 | 0.973 | 0.980 | 93.154 |
| PowerGrid Batteries | 4608 | 0.979 | 0.984 | 92.919 |
| StormCell | 3939 | 0.973 | 0.969 | 93.049 |
| VoltaCore | 4422 | 0.962 | 0.970 | 93.514 |


### vehicle_model

| vehicle_model | n | ratio_moyen | ratio_médian | SOH_moyen |
|---|---|---|---|---|
| Compact-E1 | 4776 | 0.984 | 0.990 | 92.841 |
| Crossover-X2 | 4719 | 0.978 | 0.976 | 92.973 |
| Hatch-E3 | 4138 | 0.961 | 0.965 | 93.601 |
| Pickup-E7 | 4350 | 0.971 | 0.983 | 92.449 |
| SUV-E5 | 4530 | 0.977 | 0.985 | 93.082 |
| Sedan-E1 | 4227 | 0.977 | 0.983 | 92.869 |
| Sport-E9 | 4480 | 0.983 | 0.983 | 92.456 |
| Van-E4 | 4703 | 0.967 | 0.973 | 93.180 |


### bms_firmware_version

| bms_firmware_version | n | ratio_moyen | ratio_médian | SOH_moyen |
|---|---|---|---|---|
| BMS_v2.1 | 6811 | 0.975 | 0.978 | 92.818 |
| BMS_v2.3 | 6862 | 0.974 | 0.977 | 93.000 |
| BMS_v3.0 | 6865 | 0.976 | 0.984 | 92.912 |
| BMS_v3.2 | 6830 | 0.975 | 0.976 | 92.971 |
| BMS_v3.5 | 6879 | 0.976 | 0.982 | 92.990 |


### recall_flag

| recall_flag | n | ratio_moyen | ratio_médian | SOH_moyen |
|---|---|---|---|---|
| 0.0 | 33548 | 0.975 | 0.979 | 92.924 |
| 1.0 | 503 | 0.961 | 0.967 | 93.155 |


### service_count

| service_count | n | ratio_moyen | ratio_médian | SOH_moyen |
|---|---|---|---|---|
| (-1, 0] | 9251 | 0.958 | 0.960 | 96.698 |
| (0, 1] | 9387 | 0.963 | 0.966 | 94.136 |
| (1, 2] | 6556 | 0.979 | 0.982 | 90.852 |
| (2, 4] | 6751 | 0.994 | 0.994 | 87.303 |
| (4, 20] | 2833 | 1.020 | 1.015 | 83.344 |


### Classement des facteurs (écart de ratio entre la meilleure et la pire modalité, n ≥ 200)

| facteur | écart_max_entre_modalités | modalité_la_plus_dégradante | ratio_max | ratio_min |
|---|---|---|---|---|
| peak_temp_during_fast_charge_c | 0.191 | (50, 90] | 1.135 | 0.944 |
| avg_ambient_temp_c | 0.162 | (40, 60] | 1.109 | 0.946 |
| avg_depth_of_discharge_pct | 0.125 | (90, 100] | 1.044 | 0.919 |
| charge_cycles_per_month | 0.110 | (40, 60] | 1.023 | 0.912 |
| avg_state_of_charge_pct | 0.100 | (0, 50] | 1.026 | 0.926 |
| fast_charge_ratio | 0.095 | (0.7, 1.0] | 1.037 | 0.942 |
| avg_daily_distance_km | 0.071 | (100, 400] | 1.007 | 0.936 |
| avg_charging_power_kw | 0.068 | (75, 200] | 1.019 | 0.951 |
| service_count | 0.062 | (4, 20] | 1.020 | 0.958 |
| climate_zone | 0.044 | hot_arid | 1.000 | 0.956 |
| vehicle_model | 0.023 | Compact-E1 | 0.984 | 0.961 |
| manufacturer | 0.023 | CellTech | 0.985 | 0.962 |
| pack_capacity_kwh | 0.022 | (65, 75] | 0.987 | 0.965 |
| recall_flag | 0.014 | 0.0 | 0.975 | 0.961 |
| altitude_m | 0.008 | (100, 300] | 0.977 | 0.969 |
| humidity_pct | 0.003 | (70, 101] | 0.977 | 0.974 |
| bms_firmware_version | 0.002 | BMS_v3.0 | 0.976 | 0.974 |


## Sensibilités par chimie

Ratio moyen par avg_ambient_temp_c et chimie :
| avg_ambient_temp_c | LFP | NMC | NCA | LMO |
|---|---|---|---|---|
| (-30, 10] | 0.978 | 0.956 | 0.963 | 0.945 |
| (10, 25] | 0.958 | 0.943 | 0.947 | 0.942 |
| (25, 35] | 0.993 | 0.985 | 0.988 | 0.988 |
| (35, 60] | 1.068 | 1.085 | 1.078 | 1.081 |

Ratio moyen par fast_charge_ratio et chimie :
| fast_charge_ratio | LFP | NMC | NCA | LMO |
|---|---|---|---|---|
| (-0.01, 0.2] | 0.959 | 0.948 | 0.952 | 0.951 |
| (0.2, 0.4] | 0.983 | 0.972 | 0.975 | 0.975 |
| (0.4, 0.6] | 1.014 | 0.992 | 0.995 | 0.989 |
| (0.6, 1.0] | 1.022 | 1.000 | 1.049 | 1.032 |

Ratio moyen par avg_depth_of_discharge_pct et chimie :
| avg_depth_of_discharge_pct | LFP | NMC | NCA | LMO |
|---|---|---|---|---|
| (0, 50] | 0.962 | 0.926 | 0.923 | 0.900 |
| (50, 70] | 0.972 | 0.960 | 0.968 | 0.965 |
| (70, 85] | 1.001 | 0.991 | 0.993 | 0.997 |
| (85, 100] | 1.028 | 1.035 | 1.061 | 1.018 |


## Interactions

Ratio moyen : charge rapide × zone climatique
| fast_charge_ratio | cold | temperate | mixed | tropical_humid | hot_arid |
|---|---|---|---|---|---|
| (-0.01, 0.2] | 0.936 | 0.942 | 0.939 | 0.973 | 0.968 |
| (0.2, 0.4] | 0.957 | 0.966 | 0.970 | 0.983 | 1.000 |
| (0.4, 0.6] | 0.987 | 0.957 | 0.989 | 1.013 | 1.037 |
| (0.6, 1.0] | 1.011 | 0.980 | 1.020 | 1.061 | 1.045 |

Ratio moyen : charge rapide × température ambiante
| fast_charge_ratio | (-30, 20] | (20, 30] | (30, 35] | (35, 60] |
|---|---|---|---|---|
| (-0.01, 0.2] | 0.927 | 0.937 | 0.987 | 1.051 |
| (0.2, 0.4] | 0.954 | 0.962 | 1.012 | 1.079 |
| (0.4, 0.6] | 0.977 | 0.977 | 1.041 | 1.107 |
| (0.6, 1.0] | 1.000 | 1.000 | 1.101 | 1.126 |

Ratio moyen : profondeur de décharge × température ambiante
| avg_depth_of_discharge_pct | (-30, 20] | (20, 30] | (30, 35] | (35, 60] |
|---|---|---|---|---|
| (0, 60] | 0.923 | 0.931 | 0.984 | 1.041 |
| (60, 80] | 0.959 | 0.963 | 1.023 | 1.083 |
| (80, 100] | 1.000 | 1.012 | 1.061 | 1.142 |

Régression log(ratio) ~ facteurs (toutes chimies) : effet multiplicatif sur le fade
|  | coef_log | effet_% |
|---|---|---|
| temp_above25 | 0.0090 | 0.9066 |
| fcr | 0.1392 | 14.9371 |
| dod_above80 | 0.0032 | 0.3233 |
| soc | -0.0020 | -0.2032 |
| fcr_x_temp_above25 | -0.0016 | -0.1579 |

R² 0.050 (le reste est du bruit et des effets propres à chaque batterie)
Lecture : effet sur le fade de +1 °C au-delà de 25 °C, de +1,0 de fast_charge_ratio (de 0 à 100 % de charges rapides), de +1 point de DoD au-delà de 80 %, de +1 point de SOC moyen, et de l'interaction.
