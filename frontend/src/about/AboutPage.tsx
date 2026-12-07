/**
 * Page « Découvrir le projet », dans l'ordre de la présentation du 4/12/2026 : 1. projet, données et modèles ;
 * 2. API et méthode de calcul ; 3. prochaines étapes.
 * Chiffres : reports/dataset_report.md (2/12/2026) et mesure des modèles du bucket le 3/12/2026,
 * sur les batteries de test de chaque script d'entraînement, avec seulement les 8 champs du site
 * (SOH : découpage de train_soh.py ; dégradation : 1er pli de train_degradation.py ;
 * RUL : train_test_split de train.py). Risque : mesure du 4/12/2026 sur les 520 batteries de test du
 * découpage par batterie du modèle du bucket (GroupShuffleSplit 80/20, graine 42, retrouvé à l'identique
 * d'après les médianes et moyennes du préprocesseur) : précision équilibrée 0,7507, rappel 0,5063,
 * précision 0,9439 avec les 8 champs ; 0,9392 de précision équilibrée avec toutes ses colonnes.
 * Remplacement : mesure du 7/12/2026 sur le dataset entier (pas de découpage connu pour ce modèle, score
 * en partie en échantillon), 566 batteries vues franchir 80 %, 5 023 relevés avant le passage, SOH réel
 * en point de départ : erreur moyenne 6,4 mois, médiane 4,9, biais −0,5, 85 % à ±12 mois.
 * Ne jamais arrondir un score à la hausse.
 */
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { animate, motion, useInView, useReducedMotion } from 'framer-motion'
import { API_URL, apiClient } from '../api/client'
import { CAPACITY_BY_CHEMISTRY, CHEMISTRIES } from '../api/types'
import { SiteNav } from '../components/nav/SiteNav'

type ModelStatus = Record<string, boolean> | null

function useModelStatus(): { status: ModelStatus; error: boolean } {
  const [status, setStatus] = useState<ModelStatus>(null)
  const [error, setError] = useState(false)
  useEffect(() => {
    let cancelled = false
    apiClient
      .health()
      .then((h) => !cancelled && setStatus(h.models ?? null))
      .catch(() => !cancelled && setError(true))
    return () => {
      cancelled = true
    }
  }, [])
  return { status, error }
}

export default function AboutPage() {
  const { status, error } = useModelStatus()
  return (
    <div className="min-h-full bg-ink-950 text-ink-100">
      <header className="sticky top-0 z-20 flex flex-wrap items-center justify-between gap-3 border-b border-ink-700/60 bg-ink-900/80 px-4 py-3 backdrop-blur-xl lg:px-6">
        <div>
          <div className="font-mono text-[10px] uppercase tracking-[0.3em] text-discover">D.A.T.A.S.E.T.</div>
          <div className="text-base font-semibold leading-tight sm:text-lg">Découvrir le projet</div>
        </div>
        <SiteNav current="projet" />
      </header>

      <main className="mx-auto max-w-5xl px-5 pb-24 pt-10 sm:px-8 lg:pt-14">
        {/* Introduction */}
        <Reveal>
          <p className="font-mono text-[11px] tracking-[0.35em] text-discover">PROJET LE WAGON · DÉCEMBRE 2026</p>
          <h1 className="mt-3 text-3xl font-bold leading-tight tracking-tight sm:text-5xl">
            Prédire la santé d'une batterie de voiture électrique.
          </h1>
          <p className="mt-5 max-w-3xl text-base leading-relaxed text-ink-300 sm:text-lg">
            À partir de huit informations sur une batterie, le site interroge des modèles d'apprentissage automatique et répond à deux
            questions : <strong className="text-ink-100">risque-t-elle de casser ?</strong> et{' '}
            <strong className="text-ink-100">combien de cycles de charge lui reste-t-il ?</strong>
          </p>
        </Reveal>

        <PartNav />

        {/* ===== Partie 1 : le projet, les données, les modèles ===== */}
        <Part id="partie-1" number={1} title="Le projet, les données et les modèles">
          Un jeu de données public, quatre cibles à prédire, un modèle par cible.
        </Part>

        <Section id="dataset" index="1.1" title="Le dataset">
          <p className="max-w-3xl text-ink-300">
            « EV Battery Health &amp; Degradation » (Kaggle) : un jeu de données synthétique qui suit des batteries de voitures
            électriques au fil de leur vie (usage, conditions, état de santé).
          </p>
          <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <KeyNumber value={50000} label="observations" />
            <KeyNumber value={2600} label="batteries" />
            <KeyNumber value={35} label="colonnes" />
            <KeyNumber value={4} label="cibles à prédire" />
          </div>
          <h4 className="mt-8 text-lg font-semibold text-ink-100">Cinq types de données</h4>
          <p className="mt-2 max-w-3xl text-sm leading-relaxed text-ink-300">
            Sur les 35 colonnes, 29 décrivent la batterie et son usage. Ce sont des données qu'un véhicule connaît déjà : relevés du
            BMS (le système de gestion de la batterie) et de ses capteurs, fiche du constructeur, carnet d'entretien. Ouvrez un type
            pour voir ses colonnes.
          </p>
          <ColumnGroups />
          <p className="mt-3 max-w-3xl text-xs leading-relaxed text-ink-400">
            Les 6 colonnes restantes : 2 identifiants (<Code>battery_id</Code>, <Code>observation_id</Code>) et les 4 cibles
            (<Code>state_of_health_pct</Code>, <Code>remaining_useful_life_cycles</Code>, <Code>failure_risk_label</Code>,{' '}
            <Code>degradation_category</Code>). Le point ambre marque les 8 informations envoyées par le site.
          </p>
        </Section>

        <Section id="modeles" index="1.2" title="Les modèles">
          <p className="max-w-3xl text-ink-300">
            Le dataset propose quatre cibles, une par modèle, et un cinquième modèle en déduit une date de remplacement. Le MVP met en
            avant le risque de casse et la durée de vie restante ; le SOH sert d'indicateur et colore les cellules, les voitures et le paysage.
          </p>
          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            {MODELS.map(({ key, ...model }, i) => (
              <ModelCard key={key} index={i} {...model} status={statusOf(status, error, key)} />
            ))}
          </div>
          <p className="mt-4 max-w-3xl text-xs leading-relaxed text-ink-400">
            Scores mesurés sur des batteries absentes de l'entraînement, en ne donnant au modèle que les 8 informations envoyées par le
            site (les autres colonnes sont complétées par la médiane, comme dans l'API). Le RUL est mesuré sur le découpage de son script
            d'entraînement, par ligne. Précision équilibrée : 1 = parfait, 0,5 = hasard sur deux classes, 0,33 sur trois. Pour le risque,
            avec ces 8 informations, le modèle repère une batterie à risque sur deux et se trompe rarement quand il alerte (94 % de ses
            alertes sont justes).
          </p>
        </Section>

        <Section id="limites" index="1.3" title="Les limites">
          <div className="grid gap-4 md:grid-cols-2">
            <Limit title="Un dataset synthétique">
              Les 50 000 lignes viennent d'un générateur. Nos scores mesurent ce que les modèles retrouvent de ses formules, pas la
              physique d'une vraie flotte.
            </Limit>
            <Limit title="Un plancher de bruit">
              Le SOH fluctue d'environ 0,85 point autour de la trajectoire de chaque batterie : aucun modèle ne descendra sous 0,65 à
              0,7 point d'erreur.
            </Limit>
            <Limit title="Résistance interne : décision en cours">
              <Code>capacity_fade_pct</Code> vaut exactement 100 − SOH : elle est exclue. <Code>internal_resistance_mohm</Code> dépend
              aussi du SOH ; nous avons choisi de la garder pour l'instant, et des études sont en cours pour trancher.
            </Limit>
            <Limit title="Ce que les colonnes ne disent pas">
              86 % de l'écart de vitesse de vieillissement entre deux batteries vient d'un facteur propre à chacune, absent des colonnes.
            </Limit>
          </div>
        </Section>

        {/* ===== Partie 2 : l'API et la méthode de calcul ===== */}
        <Part id="partie-2" number={2} title="L'API et la méthode de calcul">
          Comment une question posée dans le site devient une prédiction.
        </Part>

        <Section id="architecture" index="2.1" title="L'API et son architecture">
          <p className="max-w-3xl text-ink-300">
            Tout tourne sur Google Cloud. Le site et l'API sont deux services Cloud Run séparés ; les modèles entraînés sont des fichiers
            stockés dans un bucket.
          </p>
          <ArchitectureDiagram />
          <div className="mt-6 grid gap-4 text-sm text-ink-300 md:grid-cols-2">
            <div className="rounded-xl border border-ink-700/60 bg-ink-900/50 p-4">
              <h4 className="font-semibold text-ink-100">Trois routes</h4>
              <ul className="mt-2 space-y-1.5">
                <li>
                  <Code>GET /health</Code> : l'état de chaque modèle, lu en direct par cette page.
                </li>
                <li>
                  <Code>POST /predict</Code> : une batterie, quatre prédictions.
                </li>
                <li>
                  <Code>POST /predict/batch</Code> : plusieurs batteries en un seul appel (la courbe, la vue voiture).
                </li>
              </ul>
            </div>
            <div className="rounded-xl border border-ink-700/60 bg-ink-900/50 p-4">
              <h4 className="font-semibold text-ink-100">Mise en ligne</h4>
              <ul className="mt-2 list-disc space-y-1 pl-5">
                <li>
                  <Code>make deploy_web</Code> envoie le dossier <Code>frontend/</Code> à Cloud Build.
                </li>
                <li>Cloud Build compile le site (Node, Vite) et l'emballe dans une image nginx.</li>
                <li>
                  L'image va dans Artifact Registry, puis Cloud Run la sert sous le service <Code>datasett-web</Code>.
                </li>
                <li>L'API se déploie de la même façon avec <Code>make deploy</Code>.</li>
              </ul>
            </div>
          </div>
        </Section>

        <Section id="informations" index="2.2" title="La méthode de calcul">
          <p className="max-w-3xl text-ink-300">
            Le site envoie 8 données de base. Les autres colonnes dont les modèles ont besoin sont imputées ensuite, côté API.
          </p>
          <div className="mt-6 rounded-xl border border-ink-700/60 bg-ink-900/50 p-4 text-sm text-ink-300">
            <h4 className="font-semibold text-ink-100">Une prédiction, pas à pas</h4>
            <ol className="mt-2 list-decimal space-y-1 pl-5">
              <li>Vous choisissez une voiture ou réglez les curseurs.</li>
              <li>Le site envoie à l'API les 8 données de base.</li>
              <li>
                Les colonnes restantes sont imputées : remplacées par leur valeur médiane, ou traitées comme manquantes selon le
                modèle.
              </li>
              <li>Les modèles répondent : risque de casse, durée de vie restante, santé.</li>
              <li>
                Un modèle absent renvoie <Code>null</Code> : le site affiche « bientôt disponible » au lieu d'une fausse valeur.
              </li>
            </ol>
          </div>
          <h4 className="mt-8 text-lg font-semibold text-ink-100">Les 8 données de base</h4>
          <p className="mt-2 max-w-3xl text-sm leading-relaxed text-ink-300">
            C'est tout ce que l'API demande. Chacune pèse plus ou moins lourd dans la prédiction du SOH.
          </p>
          <FeatureTable />
          <p className="mt-3 text-xs text-ink-400">
            Poids : hausse de l'erreur du modèle SOH, en points, quand on mélange la colonne au hasard (importance par permutation).
            Pour le RUL, la chimie domine.
          </p>
          <div className="mt-4 rounded-2xl border border-ink-700/60 bg-ink-900/40 p-5 text-sm text-ink-300">
            <h4 className="font-semibold text-ink-100">Rester dans le domaine des données</h4>
            <p className="mt-2">Les curseurs de capacité sont bornés selon la chimie, aux plages observées dans le dataset :</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {CHEMISTRIES.map((c) => (
                <span key={c} className="rounded-full border border-ink-600/70 bg-ink-800/60 px-3 py-1 font-mono text-xs">
                  {c} {CAPACITY_BY_CHEMISTRY[c].min}–{CAPACITY_BY_CHEMISTRY[c].max} kWh
                </span>
              ))}
            </div>
          </div>
        </Section>

        {/* ===== Partie 3 : prochaines étapes ===== */}
        <Part id="partie-3" number={3} title="Prochaines étapes">
          Le MVP est en ligne. Voici ce que l'équipe explore ensuite.
        </Part>

        <Reveal className="mt-8 grid gap-4 md:grid-cols-3">
          {NEXT_STEPS.map((step, i) => (
            <article key={step.title} className="flex flex-col rounded-2xl border border-ink-700/60 bg-ink-900/50 p-5">
              <div className="font-mono text-xs text-discover">3.{i + 1}</div>
              <h3 className="mt-1 text-lg font-semibold text-ink-100">{step.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-ink-300">{step.text}</p>
              {step.points && (
                <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-ink-300">
                  {step.points.map((point) => (
                    <li key={point}>{point}</li>
                  ))}
                </ul>
              )}
            </article>
          ))}
        </Reveal>

        <footer className="mt-16 border-t border-ink-700/60 pt-6 text-xs text-ink-400">
          <p>
            Chiffres : rapport d'exploration du dataset du 2 décembre 2026 et mesures des modèles en ligne des 3 et 4 décembre 2026.
          </p>
          <p className="mt-2">
            Décors 3D : ciels et textures Poly Haven (CC0) ; véhicules de la vue voiture tirés du «{' '}Car Kit{' '}» de{' '}
            <a href="https://kenney.nl/assets/car-kit" target="_blank" rel="noreferrer" className="text-discover underline-offset-4 hover:underline">
              Kenney
            </a>{' '}
            (CC0).
          </p>
          {API_URL && (
            <p className="mt-2">
              Documentation interactive de l'API :{' '}
              <a href={`${API_URL}/docs`} target="_blank" rel="noreferrer" className="text-discover underline-offset-4 hover:underline">
                {API_URL.replace(/^https?:\/\//, '')}/docs
              </a>
            </p>
          )}
        </footer>
      </main>
    </div>
  )
}

/* ---------- Architecture ---------- */

function ArchitectureDiagram() {
  return (
    <figure className="mt-6 rounded-2xl border border-ink-700/60 bg-gradient-to-b from-ink-900/80 to-ink-950 p-4 sm:p-6">
      <div className="flex flex-col items-stretch gap-2 lg:flex-row lg:items-center">
        <Node tone="#a78bfa" kicker="Votre navigateur" title="Site React" lines={['Vite · three.js', 'cockpit, voitures, pack']} />
        <Arrow label="télécharge le site" />
        <Node tone="#38bdf8" kicker="Cloud Run" title="datasett-web" lines={['nginx', 'fichiers statiques']} />
        <Arrow label="" hidden />
      </div>
      <div className="my-2 flex justify-start pl-6 lg:pl-24">
        <span className="font-mono text-[11px] text-ink-400">↓ le navigateur appelle l'API en HTTPS : POST /predict, /predict/batch</span>
      </div>
      <div className="flex flex-col items-stretch gap-2 lg:flex-row lg:items-center">
        <Node tone="#22c55e" kicker="Cloud Run" title="datasett-api" lines={['FastAPI · scikit-learn', 'GET /health · POST /predict']} />
        <Arrow label="charge au démarrage" />
        <Node tone="#f59e0b" kicker="Cloud Storage" title="bucket des modèles" lines={['datasett-ev-battery-models', 'models/*.joblib']} />
      </div>
      <figcaption className="mt-5 flex flex-wrap gap-x-5 gap-y-1 border-t border-ink-700/60 pt-3 text-[11px] text-ink-400">
        <span>Images : Cloud Build → Artifact Registry</span>
        <span>Le Streamlit datasett-front appelle la même API</span>
      </figcaption>
    </figure>
  )
}

function Node({ tone, kicker, title, lines }: { tone: string; kicker: string; title: string; lines: string[] }) {
  return (
    <div className="flex-1 rounded-xl border bg-ink-900/70 px-4 py-3" style={{ borderColor: `${tone}66`, boxShadow: `0 0 30px ${tone}14` }}>
      <div className="font-mono text-[10px] uppercase tracking-[0.25em]" style={{ color: tone }}>
        {kicker}
      </div>
      <div className="mt-1 font-mono text-sm font-semibold text-ink-100">{title}</div>
      {lines.map((l) => (
        <div key={l} className="text-xs text-ink-300">
          {l}
        </div>
      ))}
    </div>
  )
}

function Arrow({ label, hidden = false }: { label: string; hidden?: boolean }) {
  if (hidden) return <div className="hidden flex-1 lg:block" />
  return (
    <div className="flex shrink-0 items-center justify-center gap-2 py-1 text-ink-400 lg:w-36 lg:flex-col lg:gap-0.5">
      <span className="font-mono text-lg leading-none lg:hidden">↓</span>
      <span className="hidden font-mono text-lg leading-none lg:inline">→</span>
      <span className="text-center font-mono text-[10px]">{label}</span>
    </div>
  )
}

/* ---------- Modèles ---------- */

type Status = 'online' | 'soon' | 'unknown'

function statusOf(status: ModelStatus, error: boolean, key: string): Status {
  if (error || !status || !(key in status)) return 'unknown'
  return status[key] ? 'online' : 'soon'
}

function StatusPill({ status }: { status: Status }) {
  const meta = {
    online: { label: 'En ligne', color: '#22c55e' },
    soon: { label: 'Bientôt disponible', color: '#8d9bb3' },
    unknown: { label: 'Statut inconnu', color: '#5b6b86' },
  }[status]
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[11px] ${status === 'soon' ? 'border-dashed' : ''}`}
      style={{ borderColor: `${meta.color}88`, color: meta.color, background: `${meta.color}14` }}
    >
      <span className="h-1.5 w-1.5 rounded-full" style={{ background: meta.color }} />
      {meta.label}
    </span>
  )
}

const MODELS: { key: string; name: string; target: string; mvp: boolean; model: string; score: string; why: string }[] = [
  {
    key: 'failure_risk',
    name: 'Risque de casse',
    target: 'failure_risk_label · à risque ou pas de risque',
    mvp: true,
    model: 'Régression logistique à 2 classes, pondérée par classe',
    score: 'Précision équilibrée 0,75 · 1 batterie à risque sur 2 repérée',
    why: "C'est la question la plus directe pour un conducteur : faut-il s'inquiéter de cette batterie ?",
  },
  {
    key: 'rul',
    name: 'Durée de vie restante (RUL)',
    target: 'remaining_useful_life_cycles · cycles avant SOH < 80 %',
    mvp: true,
    model: 'Régression linéaire, 5 variables (sans la chimie)',
    score: 'Erreur moyenne de 968 cycles · R² 0,139',
    why: "Un premier modèle simple et lisible, posé comme référence. La version suivante, un HistGradientBoosting qui ajoute la chimie, est prête dans le code mais pas encore en ligne : la chimie explique à elle seule la majeure partie du RUL.",
  },
  {
    key: 'replacement',
    name: 'Date de remplacement',
    target: 'mois avant SOH < 80 % · à partir du SOH prédit, de la chimie, de l’âge et des km par mois',
    mvp: false,
    model: 'Régression linéaire par chimie (km, âge), projetée mois par mois, fourchette p10 / p90',
    score: 'Erreur moyenne de 6,4 mois · 85 % à ±12 mois (batteries vues franchir 80 %, en échantillon)',
    why: "Il répond à la question qui suit le RUL : quand ? La pente est celle de la chimie, décalée pour passer par la santé actuelle ; une batterie qui s'use plus vite que sa chimie sera sous-estimée, ce que les séries temporelles corrigeront.",
  },
  {
    key: 'soh',
    name: 'État de santé (SOH)',
    target: 'state_of_health_pct · capacité restante en %',
    mvp: false,
    model: 'HistGradientBoosting (scikit-learn)',
    score: 'Erreur moyenne de 0,98 point · R² 0,95',
    why: "La perte de capacité accélère avec l'usure : ces arbres captent cette courbe sans préparation et tolèrent les valeurs manquantes.",
  },
  {
    key: 'degradation',
    name: 'Catégorie de dégradation',
    target: 'degradation_category · normale, accélérée, critique',
    mvp: false,
    model: 'XGBoost, pondéré par classe',
    score: 'Précision équilibrée 0,66',
    why: 'Les cas « critiques » sont rares : un boosting pondéré les repère mieux qu’un modèle linéaire.',
  },
]

const cardReveal = {
  hidden: { opacity: 0, y: 18 },
  show: (i: number) => ({ opacity: 1, y: 0, transition: { duration: 0.45, delay: 0.08 * i, ease: [0.22, 1, 0.36, 1] as const } }),
}

function ModelCard(props: { index: number; name: string; target: string; mvp: boolean; model: string; score: string; why: string; status: Status }) {
  const soon = props.status === 'soon'
  return (
    <motion.article
      className="flex flex-col rounded-2xl border border-ink-700/60 bg-ink-900/60 p-5 transition-colors hover:border-ink-600"
      variants={cardReveal}
      custom={props.index}
      initial="hidden"
      whileInView="show"
      viewport={{ once: true, amount: 0.3 }}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          {props.mvp && <div className="mb-1 font-mono text-[10px] uppercase tracking-[0.22em] text-discover">MVP</div>}
          <h4 className="text-lg font-semibold">{props.name}</h4>
        </div>
        <StatusPill status={props.status} />
      </div>
      <p className="mt-1 font-mono text-[11px] text-ink-400">{props.target}</p>
      <dl className="mt-4 space-y-3 text-sm">
        <Def term="Modèle">{props.model}</Def>
        <Def term="Score">
          <span className={soon ? 'text-ink-300' : 'font-mono text-ink-100'}>{props.score}</span>
        </Def>
        <Def term="Pourquoi ce modèle ?">{props.why}</Def>
      </dl>
    </motion.article>
  )
}

function Def({ term, children }: { term: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-[11px] font-semibold uppercase tracking-[0.18em] text-discover/90">{term}</dt>
      <dd className="mt-0.5 text-ink-200">{children}</dd>
    </div>
  )
}

/* ---------- Features ---------- */

const FEATURES: { name: string; label: string; detail: string; source: string; weight: number }[] = [
  { name: 'cycle_count', source: 'compteur du BMS', label: 'Cycles de charge', detail: 'Cycles complets de charge et décharge, de 0 à 3 000', weight: 2.5 },
  { name: 'battery_age_days', source: 'date de mise en service', label: 'Âge', detail: 'Âge calendaire en jours ; la batterie vieillit même à l’arrêt', weight: 1.76 },
  { name: 'chemistry', source: 'fiche constructeur', label: 'Chimie', detail: 'LFP, NMC, NCA ou LMO ; fixe la vitesse de perte (LFP 0,70 pt par 100 cycles, LMO 1,92)', weight: 1.75 },
  { name: 'total_energy_throughput_kwh', source: 'compteur d’énergie du BMS', label: 'Énergie transitée', detail: 'kWh cumulés passés dans le pack ; proche de cycles × capacité', weight: 0.48 },
  { name: 'pack_capacity_kwh', source: 'fiche constructeur', label: 'Capacité du pack', detail: 'kWh nominaux, bornés selon la chimie', weight: 0.09 },
  { name: 'avg_ambient_temp_c', source: 'sonde de température', label: 'Température ambiante', detail: 'Moyenne en °C ; la chaleur accélère la dégradation', weight: 0.06 },
  { name: 'avg_depth_of_discharge_pct', source: 'charge min. et max. relevées par le BMS', label: 'Profondeur de décharge', detail: 'Part de la batterie vidée à chaque cycle, en %', weight: 0.05 },
  { name: 'fast_charge_ratio', source: 'historique des recharges (bornes rapides)', label: 'Part de charge rapide', detail: 'Proportion des recharges faites en charge rapide, de 0 à 1', weight: 0.03 },
]

function FeatureTable() {
  const max = Math.max(...FEATURES.map((f) => f.weight))
  return (
    <div className="mt-6 overflow-hidden rounded-2xl border border-ink-700/60">
      {FEATURES.map((f, i) => (
        <div
          key={f.name}
          className={`grid grid-cols-1 gap-x-4 gap-y-1 px-4 py-3 sm:grid-cols-[minmax(0,1.1fr)_minmax(0,2fr)_9rem] sm:items-center ${i % 2 ? 'bg-ink-900/30' : 'bg-ink-900/60'}`}
        >
          <div>
            <div className="text-sm font-medium text-ink-100">{f.label}</div>
            <div className="font-mono text-[11px] text-ink-400">{f.name}</div>
          </div>
          <div className="text-sm text-ink-300">
            {f.detail}
            <div className="mt-0.5 text-xs text-ink-400">Source : {f.source}</div>
          </div>
          <div className="flex items-center gap-2">
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-ink-700">
              <div className="h-full rounded-full bg-discover" style={{ width: `${Math.max(3, (f.weight / max) * 100)}%` }} />
            </div>
            <span className="w-10 text-right font-mono text-[11px] text-ink-300">+{f.weight.toFixed(2).replace('.', ',')}</span>
          </div>
        </div>
      ))}
    </div>
  )
}

/* ---------- Plan de la page ---------- */

const PARTS: { id: string; number: number; title: string }[] = [
  { id: 'partie-1', number: 1, title: 'Le projet, les données et les modèles' },
  { id: 'partie-2', number: 2, title: "L'API et la méthode de calcul" },
  { id: 'partie-3', number: 3, title: 'Prochaines étapes' },
]

/** Sommaire des trois parties. Le site est routé par ancre : on fait défiler à la main au lieu d'un lien #. */
function PartNav() {
  const reduce = useReducedMotion()
  return (
    <Reveal>
      <nav aria-label="Sommaire" className="mt-10 grid gap-3 sm:grid-cols-3">
        {PARTS.map((part) => (
          <button
            key={part.id}
            type="button"
            onClick={() => document.getElementById(part.id)?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' })}
            className="rounded-2xl border border-ink-700/60 bg-ink-900/50 p-4 text-left transition-colors hover:border-discover/60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-discover"
          >
            <div className="font-mono text-[10px] uppercase tracking-[0.25em] text-discover">Partie {part.number}</div>
            <div className="mt-1 font-semibold leading-snug text-ink-100">{part.title}</div>
          </button>
        ))}
      </nav>
    </Reveal>
  )
}

function Part({ id, number, title, children }: { id: string; number: number; title: string; children: ReactNode }) {
  return (
    <Reveal as="section" id={id} className="mt-24 scroll-mt-20 border-t border-discover/30 pt-10">
      <p className="font-mono text-[11px] tracking-[0.35em] text-discover">PARTIE {number}</p>
      <h2 className="mt-2 text-3xl font-bold leading-tight tracking-tight sm:text-4xl">{title}</h2>
      <p className="mt-3 max-w-3xl text-ink-300">{children}</p>
    </Reveal>
  )
}

/* ---------- Colonnes du dataset ---------- */

/** Les 29 colonnes descriptives du dataset, rangées par type. `site` : l'une des 8 informations envoyées par le site. */
const COLUMN_GROUPS: { title: string; source: string; columns: { name: string; label: string; site?: boolean }[] }[] = [
  {
    title: 'Fiche de la batterie et du véhicule',
    source: 'Fiche du constructeur',
    columns: [
      { name: 'chemistry', label: 'Chimie des cellules : LFP, NMC, NCA ou LMO', site: true },
      { name: 'pack_capacity_kwh', label: 'Capacité nominale du pack, en kWh', site: true },
      { name: 'manufacturer', label: 'Fabricant du pack (marques fictives)' },
      { name: 'vehicle_model', label: 'Modèle du véhicule' },
      { name: 'bms_firmware_version', label: 'Version du logiciel du BMS' },
      { name: 'recall_flag', label: 'Batterie visée par un rappel du constructeur (0 ou 1)' },
    ],
  },
  {
    title: 'Temps et entretien',
    source: 'Horloge du véhicule, carnet d’entretien',
    columns: [
      { name: 'battery_age_days', label: 'Âge de la batterie, en jours', site: true },
      { name: 'manufacture_date', label: 'Date de fabrication du pack' },
      { name: 'observation_date', label: 'Date du relevé' },
      { name: 'service_count', label: 'Nombre de passages à l’atelier' },
      { name: 'last_service_date', label: 'Date du dernier entretien' },
    ],
  },
  {
    title: 'Usage et recharge',
    source: 'Compteurs du BMS, historique des recharges',
    columns: [
      { name: 'cycle_count', label: 'Cycles de charge complets cumulés', site: true },
      { name: 'total_energy_throughput_kwh', label: 'Énergie cumulée passée dans le pack, en kWh', site: true },
      { name: 'avg_depth_of_discharge_pct', label: 'Profondeur de décharge moyenne par cycle, en %', site: true },
      { name: 'fast_charge_ratio', label: 'Part des recharges faites en charge rapide, de 0 à 1', site: true },
      { name: 'avg_state_of_charge_pct', label: 'Niveau de charge moyen, en %' },
      { name: 'charge_cycles_per_month', label: 'Cycles de charge par mois' },
      { name: 'avg_charging_power_kw', label: 'Puissance de recharge moyenne, en kW' },
      { name: 'charge_time_avg_min', label: 'Durée moyenne d’une recharge, en minutes' },
      { name: 'avg_daily_distance_km', label: 'Distance parcourue par jour, en km' },
    ],
  },
  {
    title: 'Mesures électriques et thermiques',
    source: 'Capteurs du pack',
    columns: [
      { name: 'voltage_avg_v', label: 'Tension moyenne du pack, en volts' },
      { name: 'current_avg_a', label: 'Courant moyen, en ampères' },
      { name: 'internal_resistance_mohm', label: 'Résistance interne, en milliohms (monte avec l’usure)' },
      { name: 'peak_temp_during_fast_charge_c', label: 'Pic de température des cellules en charge rapide, en °C' },
      { name: 'capacity_fade_pct', label: 'Perte de capacité cumulée, en % (égale à 100 − SOH)' },
    ],
  },
  {
    title: 'Climat et environnement',
    source: 'Sondes extérieures, localisation',
    columns: [
      { name: 'avg_ambient_temp_c', label: 'Température ambiante moyenne, en °C', site: true },
      { name: 'climate_zone', label: 'Zone climatique (froide, tempérée, aride, tropicale, mixte)' },
      { name: 'humidity_pct', label: 'Humidité relative moyenne, en %' },
      { name: 'altitude_m', label: 'Altitude, en mètres' },
    ],
  },
]

function ColumnGroups() {
  return (
    <div className="mt-4 space-y-2">
      {COLUMN_GROUPS.map((group) => (
        <details key={group.title} className="group rounded-2xl border border-ink-700/60 bg-ink-900/50 open:bg-ink-900/70">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 rounded-2xl px-4 py-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-discover [&::-webkit-details-marker]:hidden">
            <div>
              <div className="font-semibold text-ink-100">{group.title}</div>
              <div className="text-xs text-ink-400">{group.source}</div>
            </div>
            <div className="flex shrink-0 items-center gap-3">
              <span className="rounded-full border border-ink-600/70 bg-ink-800/60 px-2.5 py-0.5 font-mono text-xs text-ink-200">
                {group.columns.length} colonnes
              </span>
              <span aria-hidden className="font-mono text-lg leading-none text-ink-400 transition-transform group-open:rotate-90">
                ›
              </span>
            </div>
          </summary>
          <ul className="grid gap-x-6 gap-y-2.5 border-t border-ink-700/60 px-4 py-4 sm:grid-cols-2">
            {group.columns.map((column) => (
              <li key={column.name} className="flex items-start gap-2.5 text-sm">
                <span className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${column.site ? 'bg-discover' : 'bg-ink-600'}`} />
                <span>
                  <span className="font-mono text-[12px] text-ink-100">{column.name}</span>
                  {column.site && <span className="sr-only"> (envoyée par le site)</span>}
                  <span className="block text-ink-300">{column.label}</span>
                </span>
              </li>
            ))}
          </ul>
        </details>
      ))}
    </div>
  )
}

/* ---------- Prochaines étapes ---------- */

const NEXT_STEPS: { title: string; text: string; points?: string[] }[] = [
  {
    title: 'Explorer de nouveaux jeux de données',
    text: "Le dataset actuel est synthétique : nos scores disent ce que les modèles retrouvent de son générateur. D'autres jeux de données permettront de voir s'ils tiennent au-delà.",
  },
  {
    title: 'Utiliser les séries temporelles',
    text: "Chaque batterie est relevée une vingtaine de fois au fil de sa vie, mais chaque relevé est aujourd'hui jugé seul. Suivre une même batterie dans le temps permettrait d'estimer sa propre vitesse d'usure, ce facteur que les colonnes ne donnent pas, et d'affiner la durée de vie restante.",
  },
  {
    title: 'Retravailler les modèles',
    text: 'Des modèles plus légers et plus justes, par quatre pistes.',
    points: [
      'Réduire les colonnes en entrée à celles qui comptent vraiment, pour des modèles plus rapides.',
      "Réduction de dimension (PCA) : condenser les colonnes en gardant l'information.",
      'Un modèle par chimie : la chimie fixe la vitesse de perte, de 0,70 point par 100 cycles en LFP à 1,92 en LMO.',
      'À évaluer : deep learning et apprentissage non supervisé.',
    ],
  },
]

/* ---------- Divers ---------- */

function Section({ id, index, title, children }: { id: string; index: string; title: string; children: ReactNode }) {
  return (
    <Reveal as="section" id={id} className="mt-16 scroll-mt-20">
      <div className="mb-4 flex items-baseline gap-3">
        <span className="font-mono text-xs text-discover">{index}</span>
        <h3 className="text-xl font-semibold tracking-tight sm:text-2xl">{title}</h3>
      </div>
      {children}
    </Reveal>
  )
}

/** Apparition au scroll, une seule fois. Mouvement coupé si l'utilisateur demande moins d'animations (MotionConfig dans Root). */
function Reveal({ as = 'div', id, className, children }: { as?: 'div' | 'section'; id?: string; className?: string; children: ReactNode }) {
  const Tag = as === 'section' ? motion.section : motion.div
  return (
    <Tag
      id={id}
      className={className}
      initial={{ opacity: 0, y: 28 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.12 }}
      transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </Tag>
  )
}

const fmtInt = new Intl.NumberFormat('fr-FR')

/** Chiffre clé qui compte jusqu'à sa valeur quand il entre à l'écran (valeur finale directe si mouvement réduit). */
function KeyNumber({ value, label }: { value: number; label: string }) {
  const ref = useRef<HTMLDivElement>(null)
  const inView = useInView(ref, { once: true, amount: 0.6 })
  const reduce = useReducedMotion()
  const [shown, setShown] = useState(0)
  useEffect(() => {
    if (!inView) return
    if (reduce) {
      setShown(value)
      return
    }
    const controls = animate(0, value, { duration: 1.2, ease: [0.22, 1, 0.36, 1], onUpdate: (v) => setShown(Math.round(v)) })
    return () => controls.stop()
  }, [inView, reduce, value])
  return (
    <div ref={ref} className="rounded-2xl border border-discover/25 bg-ink-900/50 px-5 py-4">
      <div className="font-mono text-3xl font-semibold tabular-nums text-ink-100 sm:text-4xl">{fmtInt.format(shown)}</div>
      <div className="mt-1 text-sm text-ink-300">{label}</div>
    </div>
  )
}

function Limit({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="rounded-2xl border border-ink-700/60 bg-ink-900/40 p-5">
      <h4 className="font-semibold text-ink-100">{title}</h4>
      <p className="mt-2 text-sm leading-relaxed text-ink-300">{children}</p>
    </div>
  )
}

function Code({ children }: { children: ReactNode }) {
  return <code className="rounded bg-ink-800 px-1.5 py-0.5 font-mono text-[0.85em] text-ink-100">{children}</code>
}
