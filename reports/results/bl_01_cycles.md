# SNL (Sandia) : cycles et trajectoires

61 cellules, 96492 cycles. Métadonnées constantes (hors nom) :

```
                       count unique                top freq         mean          std    min        25%        50%        75%        max
chem                      61      3                NCA   22          NaN          NaN    NaN        NaN        NaN        NaN        NaN
temp_c                  61.0    NaN                NaN  NaN     26.47541     6.541168   15.0       25.0       25.0       35.0       35.0
soc_lo                  61.0    NaN                NaN  NaN     1.311475     4.991797    0.0        0.0        0.0        0.0       20.0
soc_hi                  61.0    NaN                NaN  NaN    98.688525     4.991797   80.0      100.0      100.0      100.0      100.0
c_chg                   61.0    NaN                NaN  NaN          0.5          0.0    0.5        0.5        0.5        0.5        0.5
c_dis                   61.0    NaN                NaN  NaN      1.47541      0.78754    0.5        1.0        1.0        2.0        3.0
rep                       61      4                  b   22          NaN          NaN    NaN        NaN        NaN        NaN        NaN
nominal_ah              61.0    NaN                NaN  NaN      2.47082     0.904025    1.1        1.1        3.0        3.2        3.2
n_cycles                61.0    NaN                NaN  NaN  1581.836066   1359.14412  389.0      654.0      786.0     3050.0     4569.0
label                   52.0    NaN                NaN  NaN       897.75  1069.642324  143.0      332.5      436.0      657.0     3842.0
form_factor               61      1  cylindrical_18650   61          NaN          NaN    NaN        NaN        NaN        NaN        NaN
anode_material            61      1           graphite   61          NaN          NaN    NaN        NaN        NaN        NaN        NaN
cathode_material          61      3                NCA   22          NaN          NaN    NaN        NaN        NaN        NaN        NaN
electrolyte_material       0      0                NaN  NaN          NaN          NaN    NaN        NaN        NaN        NaN        NaN
nominal_capacity_in_Ah  61.0    NaN                NaN  NaN      2.47082     0.904025    1.1        1.1        3.0        3.2        3.2
depth_of_charge         61.0    NaN                NaN  NaN          1.0          0.0    1.0        1.0        1.0        1.0        1.0
depth_of_discharge      61.0    NaN                NaN  NaN          1.0          0.0    1.0        1.0        1.0        1.0        1.0
already_spent_cycles    61.0    NaN                NaN  NaN          0.0          0.0    0.0        0.0        0.0        0.0        0.0
max_voltage_limit_in_V  61.0    NaN                NaN  NaN     4.022951     0.275919    3.6        3.6        4.2        4.2        4.2
min_voltage_limit_in_V  61.0    NaN                NaN  NaN     2.180328     0.242088    2.0        2.0        2.0        2.5        2.5
max_current_limit_in_A  61.0    NaN                NaN  NaN    17.901639     9.868645    6.0        6.0       20.0       30.0       30.0
min_current_limit_in_A     0      0                NaN  NaN          NaN          NaN    NaN        NaN        NaN        NaN        NaN
reference                  0      0                NaN  NaN          NaN          NaN    NaN        NaN        NaN        NaN        NaN
description                0      0                NaN  NaN          NaN          NaN    NaN        NaN        NaN        NaN        NaN
eol80_cycle             50.0    NaN                NaN  NaN       705.68   903.017446    1.0      274.0      393.0      585.5     3201.0
soh_last                61.0    NaN                NaN  NaN    71.650405    17.187612  2.125  71.592593  76.818182  79.033333  88.454545
```

## Par cellule

```
                              cell chem  temp_c  c_dis  soc_lo  soc_hi  nominal_ah  n_cycles  label  eol80_cycle  soh_last
  SNL_18650_LFP_15C_0-100_0.5-2C_b  LFP      15    2.0       0     100         1.1      3754    NaN          NaN      84.7
SNL_18650_LFP_25C_0-100_0.5-0.5C_a  LFP      25    0.5       0     100         1.1      3050    NaN          NaN      87.6
  SNL_18650_LFP_25C_0-100_0.5-1C_a  LFP      25    1.0       0     100         1.1      3545    NaN          NaN      85.8
  SNL_18650_LFP_25C_0-100_0.5-1C_b  LFP      25    1.0       0     100         1.1      3636    NaN       2622.0      85.7
  SNL_18650_LFP_25C_0-100_0.5-1C_c  LFP      25    1.0       0     100         1.1      3038    NaN          NaN      88.5
  SNL_18650_LFP_25C_0-100_0.5-1C_d  LFP      25    1.0       0     100         1.1      3038    NaN          NaN      88.5
  SNL_18650_LFP_25C_0-100_0.5-2C_a  LFP      25    2.0       0     100         1.1      3544    NaN          NaN      86.3
  SNL_18650_LFP_25C_0-100_0.5-2C_b  LFP      25    2.0       0     100         1.1      4050    NaN          NaN      85.4
  SNL_18650_LFP_25C_0-100_0.5-3C_a  LFP      25    3.0       0     100         1.1      4569 3197.0       3197.0      74.2
  SNL_18650_LFP_25C_0-100_0.5-3C_b  LFP      25    3.0       0     100         1.1      4062 2902.0       2903.0      76.6
  SNL_18650_LFP_25C_0-100_0.5-3C_c  LFP      25    3.0       0     100         1.1      3555 2325.0       2326.0      73.2
  SNL_18650_LFP_25C_0-100_0.5-3C_d  LFP      25    3.0       0     100         1.1      4062 3139.0       3139.0      76.8
  SNL_18650_LFP_35C_0-100_0.5-1C_a  LFP      35    1.0       0     100         1.1      3156    NaN          NaN      83.4
  SNL_18650_LFP_35C_0-100_0.5-1C_b  LFP      35    1.0       0     100         1.1      3342 3162.0       3201.0      79.8
  SNL_18650_LFP_35C_0-100_0.5-1C_c  LFP      35    1.0       0     100         1.1      3342 3308.0          NaN      81.7
  SNL_18650_LFP_35C_0-100_0.5-1C_d  LFP      35    1.0       0     100         1.1      3798 3768.0          NaN      81.3
  SNL_18650_LFP_35C_0-100_0.5-2C_a  LFP      35    2.0       0     100         1.1      3856 3842.0          NaN      81.0
  SNL_18650_LFP_35C_0-100_0.5-2C_b  LFP      35    2.0       0     100         1.1      3598 2651.0       2651.0      76.0
  SNL_18650_NCA_15C_0-100_0.5-1C_a  NCA      15    1.0       0     100         2.9       522  331.0        331.0      75.4
  SNL_18650_NCA_15C_0-100_0.5-1C_b  NCA      15    1.0       0     100         2.9       918  632.0        632.0      73.0
  SNL_18650_NCA_15C_0-100_0.5-2C_a  NCA      15    2.0       0     100         2.9       916  226.0        226.0       2.5
  SNL_18650_NCA_15C_0-100_0.5-2C_b  NCA      15    2.0       0     100         2.9       784  250.0        250.0      54.5
SNL_18650_NCA_25C_0-100_0.5-0.5C_a  NCA      25    0.5       0     100         3.2       513  296.0        307.0      68.0
SNL_18650_NCA_25C_0-100_0.5-0.5C_b  NCA      25    0.5       0     100         3.2       916  180.0        180.0       2.1
SNL_18650_NCA_25C_20-80_0.5-0.5C_a  NCA      25    0.5      20      80         3.2      1123  711.0          1.0      41.6
SNL_18650_NCA_25C_20-80_0.5-0.5C_b  NCA      25    0.5      20      80         3.2      1250  976.0          1.0      43.5
SNL_18650_NCA_25C_20-80_0.5-0.5C_c  NCA      25    0.5      20      80         3.2      1251  792.0          1.0      38.3
SNL_18650_NCA_25C_20-80_0.5-0.5C_d  NCA      25    0.5      20      80         3.2      1509  840.0          1.0      38.8
  SNL_18650_NCA_25C_0-100_0.5-1C_a  NCA      25    1.0       0     100         3.2       654  378.0        378.0      74.4
  SNL_18650_NCA_25C_0-100_0.5-1C_b  NCA      25    1.0       0     100         3.2       522  310.0        310.0      77.9
  SNL_18650_NCA_25C_0-100_0.5-1C_c  NCA      25    1.0       0     100         3.2       522  333.0        333.0      76.6
  SNL_18650_NCA_25C_0-100_0.5-1C_d  NCA      25    1.0       0     100         3.2       654  382.0        382.0      75.5
  SNL_18650_NCA_25C_0-100_0.5-2C_a  NCA      25    2.0       0     100         3.2       786  335.0        335.0      57.7
  SNL_18650_NCA_25C_0-100_0.5-2C_b  NCA      25    2.0       0     100         3.2       786  320.0        320.0      58.0
  SNL_18650_NCA_35C_0-100_0.5-1C_a  NCA      35    1.0       0     100         3.2       515  395.0        395.0      76.8
  SNL_18650_NCA_35C_0-100_0.5-1C_b  NCA      35    1.0       0     100         3.2       464  337.0        337.0      69.5
  SNL_18650_NCA_35C_0-100_0.5-1C_c  NCA      35    1.0       0     100         3.2       515  406.0        406.0      78.8
  SNL_18650_NCA_35C_0-100_0.5-1C_d  NCA      35    1.0       0     100         3.2       654  444.0        444.0      69.4
  SNL_18650_NCA_35C_0-100_0.5-2C_a  NCA      35    2.0       0     100         3.2       654  263.0        263.0      79.9
  SNL_18650_NCA_35C_0-100_0.5-2C_b  NCA      35    2.0       0     100         3.2       786  229.0        229.0      78.7
  SNL_18650_NMC_15C_0-100_0.5-1C_a  NMC      15    1.0       0     100         2.7       513  147.0        147.0      60.3
  SNL_18650_NMC_15C_0-100_0.5-1C_b  NMC      15    1.0       0     100         2.7       513  143.0        143.0      61.6
  SNL_18650_NMC_15C_0-100_0.5-2C_a  NMC      15    2.0       0     100         2.7       389  152.0        152.0      71.6
  SNL_18650_NMC_15C_0-100_0.5-2C_b  NMC      15    2.0       0     100         2.7       389  143.0        143.0      70.6
SNL_18650_NMC_25C_0-100_0.5-0.5C_b  NMC      25    0.5       0     100         3.0       679  506.0        506.0      75.1
  SNL_18650_NMC_25C_0-100_0.5-1C_a  NMC      25    1.0       0     100         3.0       521  406.0        458.0      78.8
  SNL_18650_NMC_25C_0-100_0.5-1C_b  NMC      25    1.0       0     100         3.0       785  468.0        468.0      76.8
  SNL_18650_NMC_25C_0-100_0.5-1C_c  NMC      25    1.0       0     100         3.0       397  333.0        333.0      78.1
  SNL_18650_NMC_25C_0-100_0.5-1C_d  NMC      25    1.0       0     100         3.0       529  391.0        391.0      76.2
  SNL_18650_NMC_25C_0-100_0.5-2C_a  NMC      25    2.0       0     100         3.0       661  333.0        333.0      75.5
  SNL_18650_NMC_25C_0-100_0.5-2C_b  NMC      25    2.0       0     100         3.0      1321  492.0        492.0      73.8
  SNL_18650_NMC_25C_0-100_0.5-3C_a  NMC      25    3.0       0     100         3.0       730  422.0        530.0      78.2
  SNL_18650_NMC_25C_0-100_0.5-3C_b  NMC      25    3.0       0     100         3.0       552  428.0        428.0      79.0
  SNL_18650_NMC_25C_0-100_0.5-3C_c  NMC      25    3.0       0     100         3.0       698  602.0        602.0      79.7
  SNL_18650_NMC_25C_0-100_0.5-3C_d  NMC      25    3.0       0     100         3.0       905  600.0        600.0      77.8
  SNL_18650_NMC_35C_0-100_0.5-1C_a  NMC      35    1.0       0     100         3.0       786  500.0        500.0      78.6
  SNL_18650_NMC_35C_0-100_0.5-1C_b  NMC      35    1.0       0     100         3.0       786  523.0        523.0      78.1
  SNL_18650_NMC_35C_0-100_0.5-1C_c  NMC      35    1.0       0     100         3.0       785  637.0        637.0      78.9
  SNL_18650_NMC_35C_0-100_0.5-1C_d  NMC      35    1.0       0     100         3.0       786  592.0        592.0      77.6
  SNL_18650_NMC_35C_0-100_0.5-2C_a  NMC      35    2.0       0     100         3.0       786  639.0        639.0      79.0
  SNL_18650_NMC_35C_0-100_0.5-2C_b  NMC      35    2.0       0     100         3.0       772  566.0        566.0      77.9
```

## Par chimie

```
       n  cycles_med  label_med  eol80_n  eol80_med
chem                                               
LFP   18      3576.5     3162.0        7     2903.0
NCA   22       719.0      336.0       22      315.0
NMC   21       698.0      468.0       21      492.0
```
## Ce qu'on retient (08/12)

- 61 cellules (le README en annonce 52 : les 9 LFP sans étiquette n'ont jamais atteint 80 %, elles sont censurées).
  96 492 cycles, 2,4 h par cycle. Chaque cycle est une courbe complète courant / tension / capacité / temps,
  température dans 95 % des cas, pas de résistance interne.
- L'étiquette BatteryLife est le cycle du passage sous 80 % : mon calcul la retrouve (corrélation 0,96, écart
  médian nul). Les écarts restants viennent du lissage (médiane sur 5 cycles contre premier franchissement).
- Les 4 cellules NCA cyclées 20-80 % ne déchargent que 63 % du nominal : leur SOH doit se calculer par rapport à
  leurs premiers cycles, pas au nominal. À corriger avant tout modèle (normaliser toutes les cellules par la
  médiane des 5 premiers cycles).
- Vraie dynamique, enfin : bruit cycle à cycle de 0,6 pt, trajectoires lisses, chimies très différentes (LFP
  2 900 cycles médians avant 80 %, NMC 490, NCA 315), coude net sur NCA et NMC 15 °C, effet de la température
  et du régime de décharge visibles. Pics isolés aux cycles de caractérisation (NCA) à filtrer.
- Figure : `reports/figures/bl_01_trajectoires_snl.png`. Tables : `raw_data/batterylife/derived/snl_cycles.csv`
  et `snl_cells.csv` (hors git, `raw_data/` est ignoré).
