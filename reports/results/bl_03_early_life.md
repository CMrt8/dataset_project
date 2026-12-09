# SNL : durée de vie prédite depuis les N premiers cycles

52 cellules étiquetées, durée médiane 436 cycles (min 143, max 3842). 5 plis × 10 répétitions.

## Sans historique

```
            MAPE    MAE  MAPE_sd
médiane     57.0  603.1      0.0
réplicats   19.2  164.2      0.0
meta ridge  27.1  155.3      2.5
```

## Avec les N premiers cycles

```
                1      5      10     20     50     100
ridge MAPE %   32.5   36.6   34.8   31.7   29.6   21.6
ridge MAE     196.5  197.7  203.8  192.0  188.9  151.6
forêt MAPE %   19.9   22.8   20.5   20.7   20.4   18.9
forêt MAE     133.5  143.1  141.1  136.9  141.1  139.5
features       14.0   18.0   18.0   18.0   18.0   18.0
```

Features les plus utilisées (forêt) :

- N = 1 : nominal 0.54, chem_LFP 0.31, dur_mean 0.05, q1_nom 0.02, temp_c 0.02
- N = 5 : nominal 0.48, chem_LFP 0.36, logvar_dq 0.04, logmin_dq 0.03, soc_win 0.01
- N = 10 : nominal 0.48, chem_LFP 0.36, soc_win 0.02, q1_nom 0.02, temp_c 0.02
- N = 20 : nominal 0.48, chem_LFP 0.36, temp_c 0.02, q1_nom 0.02, soc_win 0.02
- N = 50 : nominal 0.49, chem_LFP 0.35, temp_c 0.02, q1_nom 0.02, chem_NMC 0.02
- N = 100 : nominal 0.43, chem_LFP 0.30, slope 0.07, dq_1_N 0.04, soh_min 0.04

## Forêt, N = 100, par chimie

```
        n  MAPE  vie_med
LFP   9.0  14.3   3162.0
NCA  22.0  18.7    336.0
NMC  21.0  21.2    468.0
```