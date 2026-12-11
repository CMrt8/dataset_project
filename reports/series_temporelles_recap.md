# Séries temporelles : ce qui a été testé, comment, et ce qu'on en retient

## 1. La question

Le modèle de remplacement en production projette le dernier relevé de SOH le long de la pente de sa chimie (régression
linéaire en km et âge, PR #14) et en déduit la date du passage sous 80 %. Le point 3.2 des « prochaines étapes » du
site demande si **l'historique d'une batterie** (ses relevés passés, sa pente propre) permet de mieux prédire cette
date que son état courant et ses conditions d'usage. Trois tests, deux jeux de données, du 7 au 8 décembre 2026.

## 2. Les données

| jeu | nature | unités | relevés | ce qu'on y mesure |
|---|---|---|---|---|
| Kaggle `ev_battery_health.csv` | synthétique (rapport d'exploration §6) | 2 599 batteries | ~19 par batterie, 50 000 lignes | SOH, âge, km/jour, 13 champs d'usage |
| BatteryLife, sous-jeu Sandia (SNL) | cellules 18650 cyclées en labo, 3 chimies (LFP, NCA, NMC), 15 / 25 / 35 °C, décharge 0,5 à 3C | 61 cellules, 52 étiquetées | 96 492 cycles, courbe complète par cycle | capacité déchargée, tension, courant, température |

BatteryLife : benchmark KDD 2025 (HKUST), Zenodo 19688272, CC-BY-4.0, pickles lus par un désérialiseur restreint.

## 3. Test 1 — Kaggle, historique exploité à la main (07/12)

**Protocole.** Pour chaque batterie, les n premiers relevés servent d'historique, les suivants de cibles. On compare
le SOH projeté à chaque horizon et, sur les 556 batteries vues franchir 80 %, les mois avant le seuil. Cinq variantes
autour du modèle en prod (V1, dernier relevé + pente de la chimie) : ancrage sur la moyenne de l'historique (V2),
pente propre de la batterie rétrécie vers celle de la chimie (V3, V4), dernier relevé lissé sur 3 (V6).
Scripts `ts_backtest_historique.py`, `_2.py`, `ts_residu_par_age.py`.

| relevés d'historique | SOH, MAE pts : V1 prod | V2 moyenne | V6 lissé | | date, MAE mois : V1 prod | V2 moyenne | V4 pente propre |
|---|---|---|---|---|---|---|---|
| 3 | 1,26 | 1,09 | 1,09 | | 8,5 | 9,8 | 8,2 |
| 5 | 1,61 | 1,31 | 1,35 | | 7,2 | 9,7 | 7,1 |
| 8 | 2,19 | 1,74 | 1,84 | | 5,8 | 9,9 | 5,6 |

**Lecture.** L'historique lisse le SOH (10 à 25 % de MAE en moins dès 3 relevés) mais n'améliore pas la date : tout
lissage de l'ancrage la retarde de 1 à 6 mois, la pente propre fait jeu égal. La dispersion entre relevés grandit
avec l'âge (sd 1,7 pt avant 1 an, 11,8 pts à 5-6 ans) mais pas avec l'intervalle entre relevés : c'est une
variation par relevé liée à l'usage, pas une dérive. Le jeu n'a pas de dynamique temporelle.

## 4. Test 2 — Kaggle, historique appris par un modèle (08/12)

**Protocole.** Un HistGradientBoosting prédit directement les mois avant 80 % depuis le n-ième relevé (cible
interpolée entre deux relevés), validé en 5 groupes par batterie, mêmes 556 batteries. A : les 8 champs courants de
l'API, la chimie, le SOH mesuré. B : A + 15 features d'historique (pente propre, dispersion, min, résidu à la
pente de la chimie, moyennes d'usage). Script `ts_features_historique.py`.

| relevés d'historique | prod (pente chimie) | A courant | B courant + historique | A + résistance interne |
|---|---|---|---|---|
| 1 | 9,7 | 5,4 | 5,6 | 5,1 |
| 5 | 6,4 | 3,6 | 3,4 | 3,4 |
| 8 | 4,9 | 3,0 | 2,7 | 2,9 |

**Lecture.** L'historique vaut un quart de mois à partir de 5 relevés ; la feature retenue est le SOH minimum vu,
c'est-à-dire l'amplitude du bruit, pas la pente. Le vrai écart est entre prod et A : un régresseur direct sur les
champs courants divise la MAE par 1,8 dès le premier relevé, parce que la pente par chimie ignore les cycles, la
distance quotidienne et la capacité du pack, et prédit trop tard (biais +0,7 à +2,5 mois).

## 5. Test 3 — Sandia, durée de vie depuis les N premiers cycles (08/12)

FIGURE::bl_01_trajectoires_snl.png

**Protocole.** Celui du benchmark BatteryLife : prédire le cycle du passage sous 80 % (étiquette fournie, retrouvée
par notre calcul à 0,96 de corrélation) à partir des N premiers cycles, N de 1 à 100, 52 cellules. Features : chimie,
température, régime, fenêtre SOC, capacité nominale, puis résumé des N cycles (SOH normalisé par les cycles 2 à 6,
pente, courbure, rendement coulombique, variance de ΔQ(V) entre le cycle N et le cycle 2, feature de Severson 2019).
Ridge et ExtraTrees en log(durée), 5 plis répétés 10 fois. Scripts `bl_01` à `bl_04`.

| modèle | MAPE | | modèle | MAPE |
|---|---|---|---|---|
| médiane des autres cellules | 57 % | | métadonnées + 1 cycle (forêt) | 19,9 % |
| métadonnées seules (ridge) | 27 % | | métadonnées + 100 cycles (forêt) | 18,9 % |
| réplicats du même protocole, sans historique | 19,2 % | | par chimie, N = 100 : LFP 14 %, NCA 19 %, NMC 21 % | |

Puis à protocole fixé : les N premiers cycles expliquent-ils l'écart d'une cellule à la médiane de ses réplicats
(51 cellules) ? Corrélations de Spearman toutes sous 0,33 ; en leave-one-out, les prédictions du résidu sont
corrélées négativement au vrai résidu ; MAPE jamais sous celle des réplicats seuls, ni sur NCA (20 %) ni sur NMC (18 %).

**Lecture.** Connaître le protocole vaut 19 % d'erreur, 100 cycles d'historique n'enlèvent qu'un point. La variation
entre réplicats d'un même protocole n'est pas lisible dans les 100 premiers cycles. La feature de Severson a été
établie sur 124 LFP d'un même lot avec un coude marqué ; ici 51 cellules sur trois chimies, 2 à 4 réplicats par
protocole, des LFP presque linéaires.

## 6. Ce qu'on en conclut

1. **La durée de vie est déterminée par ce qu'on fait subir à la batterie** (chimie, température, régime, fenêtre
   de charge, cycles, km), pas par sa trajectoire initiale. Sur données synthétiques comme sur cellules réelles.
2. **Pour le produit** : le modèle par chimie et conditions d'usage est la bonne architecture. Deux gains concrets
   sont sur la table : remplacer la pente linéaire par un régresseur direct (MAE 9,7 → 5,4 mois) et ajouter les
   champs d'usage (résistance interne : 0,2 à 0,3 mois de plus).
3. **Ce que les séries apportent quand même** : un SOH lissé (10 à 25 %), une trajectoire affichée avec son coude
   au lieu d'une droite, la détection d'une batterie qui décroche de la courbe de son protocole. Un mode
   « batterie suivie », pas un meilleur chiffre sur la date.

## 7. Question restante et réserves

Non testé : l'état courant **plus la trajectoire récente, tard dans la vie** (au passage sous 90 %, par exemple)
pour prédire les cycles restants avant 80 %. C'est le moment où les cellules d'un même protocole divergent (coudes
NCA sur la figure) et la question la plus proche de la date de remplacement servie par l'API.
Réserves : 52 cellules, un seul seuil à 80 % du nominal, cellules de labo cyclées en continu sans kilométrage ;
sur le Kaggle, SOH mesuré à l'ancre alors que l'API utilise le SOH prédit.

Fichiers : `reports/series_temporelles.md` (détail), `reports/results/bl_0*.md`, `reports/scripts/ts_*.py` et `bl_0*.py`, données `raw_data/batterylife/` (hors git).
