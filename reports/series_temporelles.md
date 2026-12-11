# Séries temporelles : ce que l'historique d'une batterie apporte

Backtest du 07/12/2026 sur `raw_data/ev_battery_health.csv` (2 599 batteries, ~19 relevés chacune), avec le
modèle de remplacement par chimie (`replacement_models_v3.joblib`, pente linéaire en km et âge).
Scripts : `reports/scripts/ts_backtest_historique.py`, `ts_backtest_historique_2.py`, `ts_residu_par_age.py`.

Protocole : pour chaque batterie, les `n` premiers relevés servent d'historique, les suivants de cibles.
On compare, par horizon, la projection du SOH et les mois avant le passage sous 80 % (sur les 556 batteries
vues franchir le seuil).

## Variantes

- **V1, en prod** : dernier relevé + pente de la chimie.
- **V2** : pente de la chimie ancrée sur l'écart moyen de tout l'historique.
- **V3 / V4** : pente propre de la batterie (ratio à la pente de la chimie, rétréci vers 1 par un lambda), ancrée
  sur la moyenne (V3) ou le dernier relevé (V4).
- **V6** : dernier relevé lissé (moyenne des 3 derniers écarts) + pente de la chimie.

## SOH projeté, MAE en points (horizon 1 à 6 mois)

| relevés d'historique | V1 (prod) | V2 moyenne | V4 pente propre | V6 lissé |
|---|---|---|---|---|
| 1 | 0,95 | 0,95 | 0,95 | 0,95 |
| 3 | 1,26 | 1,09 | 1,25 | 1,09 |
| 5 | 1,61 | 1,31 | 1,53 | 1,35 |
| 8 | 2,19 | 1,74 | 1,97 | 1,84 |
| 12 | 2,92 | 2,22 | 2,49 | 2,42 |

Même ordre aux horizons plus longs (tableaux complets dans la sortie des scripts). Le gain vient du lissage du
bruit (10 à 25 %), pas de la pente propre, qui n'apporte rien avant 8 relevés.

## Mois avant 80 %, MAE en mois (556 batteries)

| relevés d'historique | V1 (prod) | V2 moyenne | V4 pente propre | V6 lissé |
|---|---|---|---|---|
| 1 | 10,3 | 10,3 | 10,3 | 10,3 |
| 3 | 8,5 | 9,8 | 8,2 | 9,8 |
| 5 | 7,2 | 9,7 | 7,1 | 9,4 |
| 8 | 5,8 | 9,9 | 5,6 | 9,0 |

Rien ne bat le dernier relevé seul. Tout lissage de l'ancrage retarde la date (biais +1 à +6 mois) : le dernier
relevé porte une vraie information sur la batterie qui approche du seuil. La pente propre fait jeu égal.

## Pourquoi : la dispersion vient de l'usage, pas du temps

- L'écart entre deux relevés consécutifs d'une même batterie grandit avec l'**âge** (sd 1,7 pt avant 1 an,
  11,8 pts entre 5 et 6 ans) mais presque pas avec l'**intervalle** entre relevés (sd 5,1 à 1-3 mois,
  5,8 à 6-12 mois). Ce n'est pas une dérive qui s'accumule : c'est une variation par relevé.
- Au sein d'une batterie, le SOH varie de 4,8 pts (sd) ; l'âge en explique l'essentiel (résiduel 2,1), les
  13 autres champs d'usage en reprennent encore une part (résiduel 1,4), surtout `internal_resistance_mohm`
  et `fast_charge_ratio`. `avg_daily_distance_km` change d'un relevé à l'autre (sd intra 28 km), donc le
  « km cumulé » du modèle de remplacement saute avec lui.
- Cohérent avec le rapport (§6.2) : le jeu Kaggle n'a pas de vraie dynamique temporelle.

## Conclusion

1. L'historique améliore la projection du SOH de 10 à 25 % par lissage, à partir de 3 relevés ; il n'améliore
   pas la date de remplacement. Un champ `history` dans l'API serait un mode « batterie suivie » (trajectoire
   affichée, SOH lissé), pas un gain de précision sur la date.
2. Le vrai levier sur la date est d'ajouter les champs d'usage au modèle de remplacement (résistance interne,
   charge rapide, cycles), c'est-à-dire rapprocher le modèle de Raphaël des 8 champs de l'API.
3. Pour une vraie série temporelle il faut un autre jeu de données (NASA, CALCE, Oxford : cycles mesurés
   batterie par batterie), ce qui rejoint le point 3.1 des prochaines étapes.

## Complément du 08/12 : l'historique comme features d'un modèle entraîné

Les variantes ci-dessus exploitent l'historique à la main. Ici on le donne à un HistGradientBoosting
(`reports/scripts/ts_features_historique.py`) qui prédit directement les mois avant 80 %, validé en 5 groupes
par batterie, sur les mêmes 556 batteries vues franchir le seuil. Cible : mois entre le n-ième relevé (l'ancre)
et le premier passage sous 80 %, interpolé entre deux relevés.

- **prod** : SOH de l'ancre + pente de la chimie, usage courant projeté (ce que sert l'API).
- **A** : HGB sur les champs courants de l'ancre (les 8 champs de l'API, la chimie, le SOH mesuré).
- **B** : A + 15 features d'historique (pente propre, dispersion, min, résidu à la pente de la chimie,
  moyennes d'usage sur l'historique).
- **A+ / B+** : idem avec la résistance interne, mesurable mais exclue du modèle SOH.

| relevés d'historique | prod | A courant | B courant + historique | A+ | B+ |
|---|---|---|---|---|---|
| 1 | 9,7 | 5,4 | 5,6 | 5,1 | 5,5 |
| 3 | 8,0 | 4,2 | 4,3 | 3,9 | 4,0 |
| 5 | 6,4 | 3,6 | 3,4 | 3,4 | 3,2 |
| 8 | 4,9 | 3,0 | 2,7 | 2,9 | 2,7 |

MAE en mois. Biais de prod : +0,7 à +2,5 mois (il prédit trop tard) ; les HGB sont centrés.

Ce que ça dit :

1. **L'historique apporte peu, même appris** : rien avant 5 relevés, puis 7 à 10 % de MAE en moins (0,25 à
   0,3 mois). La feature d'historique la plus utile est le SOH minimum vu, c'est-à-dire l'amplitude du bruit de
   cette batterie, pas sa pente. Confirme la conclusion du 07/12 : sur ce jeu, pas de dynamique à apprendre.
2. **Le vrai écart est entre prod et A** : un régresseur direct sur les champs courants divise la MAE par 1,8
   (9,7 → 5,4 mois dès le premier relevé). La pente linéaire par chimie ignore `cycle_count`, la distance
   quotidienne et la capacité du pack, qui portent l'essentiel du gain. C'est un changement de modèle de
   remplacement (le modèle de Raphaël), pas une question de séries temporelles.
3. La résistance interne vaut 0,2 à 0,3 mois de plus : à ajouter si on la demande à l'utilisateur.

Réserves : SOH mesuré à l'ancre (l'API utilise le SOH prédit, qui dégrade prod et A pareillement) ; cible
« premier relevé sous 80 % » sensible au bruit par relevé ; 556 batteries, les plus âgées ou les plus rapides à
se dégrader.

## BatteryLife, sous-jeu Sandia (08/12) : durée de vie depuis les N premiers cycles

Données : `raw_data/batterylife/` (hors git), 61 cellules 18650 (18 LFP, 22 NCA, 21 NMC), 15 / 25 / 35 °C, décharge
0,5 à 3C, 96 492 cycles, chaque cycle en courbe complète. Étiquette BatteryLife = cycle du passage sous 80 % ;
52 cellules étiquetées, 9 LFP censurées. Chargement par un désérialiseur restreint (`bl_common.py`), détail dans
`reports/results/bl_01_cycles.md` et la figure `bl_01_trajectoires_snl.png`.

Protocole du benchmark : prédire la durée de vie à partir des N premiers cycles (N = 1 à 100). Features : chimie,
température, régime, fenêtre SOC, capacité nominale, puis résumé des N cycles (SOH normalisé par les cycles 2 à 6,
pente, courbure, rendement coulombique, variance de ΔQ(V) entre le cycle N et le cycle 2, la feature de Severson
2019). Ridge et ExtraTrees en log(durée), 5 plis × 10 répétitions (`bl_03_early_life.py`).

| | MAPE % |
|---|---|
| médiane des autres cellules | 57 |
| métadonnées seules (ridge) | 27 |
| réplicats du même protocole, sans historique | 19,2 |
| métadonnées + 1 cycle (forêt) | 19,9 |
| métadonnées + 100 cycles (forêt) | 18,9 |

Puis, à protocole fixé (`bl_04_residu_protocole.py`) : les N premiers cycles expliquent-ils l'écart d'une cellule
à la médiane de ses réplicats ? Corrélations de Spearman toutes sous 0,33, prédictions en leave-one-out corrélées
négativement au vrai résidu (la ridge apprend du bruit), MAPE jamais sous celle des réplicats seuls (19,2 %), ni
par chimie (NCA 20 %, NMC 18 %).

Ce que ça dit :

1. **Sur Sandia, la durée de vie est déterminée par ce qu'on fait subir à la cellule** (chimie, température,
   régime, fenêtre de charge), pas par sa trajectoire initiale : connaître le protocole vaut 19 % d'erreur,
   100 cycles d'historique n'enlèvent qu'un point. La variation entre réplicats d'un même protocole (~19 %) n'est
   pas prédite par les 100 premiers cycles.
2. Même conclusion que le Kaggle, mais cette fois sur des données réelles : le levier, ce sont les conditions
   d'usage. Ça renforce le modèle de remplacement par chimie et conditions, et l'ajout des champs d'usage.
3. Pourquoi la feature de Severson ne marche pas ici : elle a été établie sur 124 LFP du même lot, en charge
   rapide, avec un coude marqué ; Sandia a 51 cellules sur trois chimies, 2 à 4 réplicats par protocole,
   et des LFP presque linéaires. Trop peu de cellules pour apprendre un signal fin, et le signal est faible.

Réserves : 52 cellules, c'est petit pour une forêt ; l'étiquette suit un seuil unique à 80 % du nominal (les
4 cellules NCA 20-80 % sont étiquetées par BatteryLife sur leur capacité initiale, mon SOH les renormalise).

Question restante, plus proche du produit : non pas « les premiers cycles », mais « l'état courant plus la
trajectoire récente » tard dans la vie (par exemple au passage sous 90 %), pour prédire les cycles restants avant
80 %. C'est là que la pente propre et le coude devraient compter.
