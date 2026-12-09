# SNL : résidu au protocole expliqué par les N premiers cycles

51 cellules avec au moins un réplicat. Réplicats seuls : MAPE 19.2 %.

## N = 5

Spearman feature ↔ résidu : soh_min +0.27, soh_N +0.24, ce_mean -0.20, dq_1_N +0.19, slope +0.19, curv +0.19, dur_mean -0.18, logvar_dq -0.17, logmin_dq -0.16, q1_nom -0.10, temp_mean +0.09

## N = 10

Spearman feature ↔ résidu : curv -0.32, dq_1_N +0.18, soh_N +0.17, ce_mean -0.17, dur_mean -0.17, slope +0.17, soh_min +0.17, logmin_dq -0.12, logvar_dq -0.11, q1_nom -0.10, temp_mean +0.09

## N = 20

Spearman feature ↔ résidu : dq_1_N +0.18, soh_min +0.17, logmin_dq -0.17, soh_N +0.17, curv -0.16, ce_mean -0.15, logvar_dq -0.13, slope +0.11, q1_nom -0.10, dur_mean -0.08, temp_mean +0.06

## N = 50

Spearman feature ↔ résidu : logmin_dq -0.16, soh_min +0.14, dq_1_N +0.14, soh_N +0.14, ce_mean -0.13, q1_nom -0.10, slope +0.08, curv -0.08, logvar_dq -0.07, temp_mean +0.04, dur_mean -0.03

## N = 100

Spearman feature ↔ résidu : logmin_dq -0.20, slope +0.17, soh_N +0.14, dq_1_N +0.14, soh_min +0.14, q1_nom -0.10, logvar_dq -0.09, curv +0.07, ce_mean -0.03, dur_mean +0.02, temp_mean +0.00

## MAPE % (réplicats × exp(résidu prédit)), leave-one-out

```
     ridge  ridge r(résidu)  forêt  forêt r(résidu)  forêt NCA  réplicats NCA  forêt NMC  réplicats NMC
5    19.85            -0.39  23.84            -0.29      25.93          20.24      22.25          18.46
10   19.73            -0.57  22.62            -0.28      25.97          20.24      23.11          18.46
20   19.80            -0.54  23.41            -0.46      26.00          20.24      22.78          18.46
50   19.73            -0.66  21.88            -0.21      24.86          20.24      21.16          18.46
100  21.54            -0.34  21.36             0.06      24.26          20.24      21.16          18.46
```