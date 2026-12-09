
## Distributions uniformes et bornes nettes

`pack_capacity_kwh` par chimie : chaque chimie a sa plage et la capacité y est tirée uniformément.
| chimie | n_batteries | min | max | KS_vs_uniforme | p_value |
|---|---|---|---|---|---|
| LFP | 784 | 55.000 | 82.000 | 0.029 | 0.516 |
| NMC | 890 | 60.100 | 100.000 | 0.020 | 0.880 |
| NCA | 545 | 65.000 | 99.900 | 0.029 | 0.743 |
| LMO | 381 | 40.000 | 59.800 | 0.022 | 0.989 |

→ la capacité trahit la chimie : < 55 kWh = LMO à coup sûr, > 82 kWh = NMC ou NCA. Une capacité saisie hors de la plage de la chimie choisie (ex. LFP à 95 kWh dans le front) est un cas jamais vu à l'entraînement.
- `manufacture_date` uniforme entre 2020-09-29 et 2026-07-29 : KS 0.0114, p = 0.89
- Répartitions des catégories par batterie (presque équiprobables pour climat, constructeur, modèle) :
  - chemistry : NMC 34.2 %, LFP 30.2 %, NCA 21.0 %, LMO 14.7 %
  - climate_zone : mixed 20.5 %, hot_arid 20.3 %, tropical_humid 20.2 %, cold 20.1 %, temperate 18.9 %
  - manufacturer : GigaWatt Labs 13.5 %, CellTech 13.2 %, PowerGrid Batteries 12.9 %, NexCell 12.8 %, IonFlux 12.7 %, VoltaCore 12.7 %, Amperion 11.3 %, StormCell 11.0 %
  - vehicle_model : Crossover-X2 13.2 %, Van-E4 13.1 %, Compact-E1 13.0 %, SUV-E5 12.8 %, Hatch-E3 12.1 %, Sport-E9 12.1 %, Pickup-E7 11.9 %, Sedan-E1 11.8 %

### Valeurs empilées sur les bornes (écrêtage)

| colonne | min | n_au_min | max | n_au_max |
|---|---|---|---|---|
| state_of_health_pct | 55 | 94 | 100 | 2276 |
| fast_charge_ratio | 0 | 640 | 0.939 | 1 |
| avg_depth_of_discharge_pct | 10 | 1 | 100 | 472 |
| avg_state_of_charge_pct | 30.9 | 1 | 95 | 106 |
| humidity_pct | 5 | 131 | 100 | 279 |
| charge_cycles_per_month | 2 | 712 | 57.5 | 1 |
| avg_daily_distance_km | 3 | 153 | 400 | 1 |
| altitude_m | 0 | 82 | 3214 | 1 |
| pack_capacity_kwh | 40 | 18 | 100 | 41 |

Lecture : des centaines de lignes exactement à 100 % de SOH, 100 % de DoD, 0 de charge rapide, 2 charges/mois, 5 % ou 100 % d'humidité : le générateur tire une loi continue puis la coupe aux bornes.

## Indépendances irréalistes

| climate_zone | humidité_mean | humidité_std | temp_mean | temp_std |
|---|---|---|---|---|
| cold | 54.7 | 17.8 | 8.3 | 9.8 |
| temperate | 55.1 | 17.8 | 18.4 | 9.2 |
| mixed | 54.9 | 17.7 | 21.1 | 9.8 |
| tropical_humid | 54.8 | 18.0 | 26.7 | 9.9 |
| hot_arid | 55.2 | 17.8 | 30.1 | 9.7 |

- L'humidité ne dépend pas du climat (ANOVA p = 0.32) : la zone « tropical_humid » est aussi sèche que « hot_arid ». L'humidité et l'altitude sont retirées au hasard à chaque observation (cf. script 01 : 5 % de leur variance seulement est propre à la batterie).
- La température « moyenne ambiante » varie de ±9.7 °C (écart-type) au sein d'une même zone, et une batterie « cold » voit jusqu'à 44 °C.
- Modèle de véhicule indépendant de la chimie (chi² p = 0.16) et de la capacité (capacité moyenne par modèle de 71.3 à 73.7 kWh) : un Pickup ou un Van reçoit un pack LMO de 40 kWh aussi souvent qu'une Compact.
- Constructeur indépendant de la chimie : chi² p = 0.48
- Corrélation entre la tension moyenne et le SOH : 0.046 ; courant moyen et SOH : -0.006

## Séries temporelles physiquement impossibles

- cycle_count (cumulé) qui baisse entre deux observations : 16.0 % des transitions ; baisse médiane quand ça arrive : 21 cycles
- service_count (cumulé) qui baisse : 26.3 % des transitions
- SOH qui remonte : 31.2 % des transitions ; de plus de 2 points : 2.3 %
- Firmware BMS : 5 versions différentes par batterie en médiane (sur ~19 observations)
→ chaque ligne est générée à partir des traits de la batterie et de l'âge, avec un bruit propre, sans mémoire de l'observation précédente. Les « trajectoires » ne sont pas des séries temporelles réelles.

## Récapitulatif des empreintes du générateur

| empreinte | script |
|---|---|
| capacity_fade_pct = 100 − SOH, à 1e-14 près | 03 |
| internal_resistance = R0(chimie) × exp(k × fade) × bruit log-normal ~14 % | 03 |
| total_energy_throughput = cycles × capacité × U(0,85 ; 1,00) | 03 |
| charge_time = capacité × DoD / puissance × 60 × bruit ~6 % | 03 |
| peak_temp = ambiante + 18,9 × fast_charge_ratio + bruit 2,7 °C | 03 |
| degradation_category = seuils 70 / 80 sur le SOH (+ chaleur entre 80 et 90) | 02 |
| failure_risk_label ≈ seuils ~79 / ~86 sur le SOH (95 %) | 02 |
| Valeurs aberrantes injectées identifiables à leurs 11–17 décimales | 01 |
| Manquants indépendants de tout (corrélation entre indicateurs < 0,014) | 01 |
| Capacité uniforme dans une plage propre à chaque chimie | 06 |
| Humidité et altitude indépendantes du climat et de la batterie | 06 |
| Compteurs cumulés qui baissent, firmware qui change au hasard | 01 / 06 |
| Bruit de SOH indépendant à chaque observation (~0,85 pt) | 05 |

