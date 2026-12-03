/**
 * Page explicative : architecture, modèles, features et limites.
 * Chiffres : reports/dataset_report.md (2/12/2026), validation croisée groupée par batterie,
 * et models/soh_hgb.json pour le SOH en ligne.
 */
import { useEffect, useState, type ReactNode } from 'react'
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
          <div className="font-mono text-[10px] uppercase tracking-[0.3em] text-accent">D.A.T.A.S.E.T.</div>
          <div className="text-base font-semibold leading-tight sm:text-lg">Comment ça marche</div>
        </div>
        <SiteNav current="apropos" />
      </header>

      <main className="mx-auto max-w-5xl px-5 pb-24 pt-10 sm:px-8 lg:pt-14">
        {/* Introduction */}
        <section>
          <p className="font-mono text-[11px] tracking-[0.35em] text-accent">PROJET LE WAGON · DÉCEMBRE 2026</p>
          <h1 className="mt-3 text-3xl font-bold leading-tight tracking-tight sm:text-5xl">
            Deux questions sur une batterie de voiture électrique.
          </h1>
          <p className="mt-5 max-w-3xl text-base leading-relaxed text-ink-300 sm:text-lg">
            À partir de huit informations sur une batterie (sa chimie, sa capacité, son usage et ses conditions d'utilisation),
            le site interroge des modèles d'apprentissage automatique et répond à deux questions :
            <strong className="text-ink-100"> risque-t-elle de casser ?</strong> et
            <strong className="text-ink-100"> combien de cycles de charge lui reste-t-il ?</strong> L'état de santé (SOH) est affiché en
            plus, comme repère.
          </p>
          <div className="mt-6 grid gap-3 sm:grid-cols-3">
            <KeyNumber value="50 000" label="observations de 2 600 batteries simulées" />
            <KeyNumber value="8" label="informations à saisir, suffisantes pour prédire" />
            <KeyNumber value="0,86 pt" label="d'erreur moyenne sur le SOH, sur des batteries jamais vues" />
          </div>
        </section>

        {/* Architecture */}
        <Section id="architecture" index="01" title="Architecture">
          <p className="max-w-3xl text-ink-300">
            Tout tourne sur Google Cloud, dans le projet <Code>datasett-ev-battery</Code> (région <Code>europe-west1</Code>). Le site
            et l'API sont deux services Cloud Run séparés ; les modèles entraînés sont des fichiers stockés dans un bucket.
          </p>
          <ArchitectureDiagram />
          <div className="mt-6 grid gap-4 text-sm text-ink-300 md:grid-cols-2">
            <div className="rounded-xl border border-ink-700/60 bg-ink-900/50 p-4">
              <h3 className="font-semibold text-ink-100">Une prédiction, pas à pas</h3>
              <ol className="mt-2 list-decimal space-y-1 pl-5">
                <li>Vous réglez les curseurs ou choisissez une voiture.</li>
                <li>
                  Le navigateur envoie les 8 champs à l'API : <Code>POST /predict</Code> pour la valeur,{' '}
                  <Code>POST /predict/batch</Code> pour la courbe.
                </li>
                <li>L'API, qui a chargé les modèles du bucket au démarrage, renvoie risque, RUL et SOH.</li>
                <li>
                  Un modèle absent renvoie <Code>null</Code> : le site affiche « bientôt disponible » au lieu d'une fausse valeur.
                </li>
              </ol>
            </div>
            <div className="rounded-xl border border-ink-700/60 bg-ink-900/50 p-4">
              <h3 className="font-semibold text-ink-100">Mise en ligne</h3>
              <ul className="mt-2 list-disc space-y-1 pl-5">
                <li>
                  <Code>make deploy_web</Code> envoie le dossier <Code>frontend/</Code> à Cloud Build.
                </li>
                <li>Cloud Build compile le site (Node, Vite) et l'emballe dans une image nginx.</li>
                <li>
                  L'image va dans Artifact Registry (dépôt <Code>datasett</Code>), puis Cloud Run la sert sous le service{' '}
                  <Code>datasett-web</Code>.
                </li>
                <li>L'API se déploie de la même façon avec <Code>make deploy</Code>.</li>
              </ul>
            </div>
          </div>
        </Section>

        {/* Modèles */}
        <Section id="modeles" index="02" title="Les modèles et pourquoi">
          <p className="max-w-3xl text-ink-300">
            Le jeu de données propose quatre cibles. Le MVP en garde deux, celles qui parlent à un conducteur ou à un gestionnaire de
            flotte (décision des encadrants, 2 décembre). La catégorie de dégradation n'est qu'un seuillage du SOH (reproduite à
            98,5 %) : elle n'apporte rien de plus.
          </p>
          <div className="mt-6 grid gap-4 lg:grid-cols-2">
            <ModelCard
              name="Risque de casse"
              target="failure_risk_label · faible, modéré ou élevé"
              status={statusOf(status, error, 'failure_risk')}
              why="La question la plus directe : faut-il s'inquiéter de cette batterie ? C'est une information qu'on peut agir (contrôle, garantie, remplacement)."
              how="Classifieur gradient boosting, pondéré par classe car les risques élevés sont rares, entraîné uniquement sur les 8 champs du site, avec un découpage par batterie."
              score="Précision équilibrée 0,817 en validation croisée (0,333 pour le hasard)."
              note="Une première version, entraînée avec deux colonnes qui fuient (voir les limites), prédisait « faible » pour toutes les batteries une fois derrière l'API. Elle est en cours de réentraînement : le site affiche « bientôt disponible » d'ici là."
            />
            <ModelCard
              name="Durée de vie restante (RUL)"
              target="remaining_useful_life_cycles · cycles avant que le SOH passe sous 80 %"
              status={statusOf(status, error, 'rul')}
              why="Un horizon concret : combien de temps avant de devoir remplacer le pack ? C'est aussi ce qui fixe la valeur de revente d'une voiture électrique."
              how="Version en ligne : un modèle de référence linéaire sur 5 variables. Version visée : gradient boosting sur les 8 champs, chimie comprise."
              score="Visé : erreur moyenne de 317 cycles, R² 0,875. La chimie seule explique déjà R² 0,73 ; le modèle de référence actuel, qui ne l'utilise pas, plafonne à R² 0,14."
              note="Le RUL du dataset contient lui-même environ 18 % de bruit par observation : une erreur relative de 19 % est proche du mieux possible."
            />
          </div>
          <div className="mt-4 rounded-2xl border border-ink-700/60 bg-ink-900/40 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-base font-semibold">SOH, l'indicateur de référence</h3>
              <StatusPill status={statusOf(status, error, 'soh')} />
            </div>
            <p className="mt-2 text-sm text-ink-300">
              Le SOH (state of health) est la capacité restante en pourcentage de la capacité neuve ; une batterie est en fin de vie
              sous 80 %. Modèle : HistGradientBoosting sans résistance interne. Erreur moyenne de 0,86 point (R² 0,97) sur 520
              batteries jamais vues. Il colore les cellules, les voitures et le paysage du cockpit.
            </p>
          </div>
          <p className="mt-4 max-w-3xl text-sm text-ink-400">
            Pourquoi le gradient boosting : la dégradation n'est pas linéaire (elle accélère avec les cycles, la chimie NCA chute
            brutalement vers 1 400 cycles). Ces arbres le captent sans ingénierie de variables, tolèrent les valeurs manquantes et
            répondent en quelques millisecondes. Tous les scores sont mesurés en séparant les batteries entre entraînement et test :
            mélanger les lignes d'une même batterie gonfle les scores de 9 à 10 %.
          </p>
        </Section>

        {/* Features */}
        <Section id="features" index="03" title="Les 8 informations nécessaires">
          <p className="max-w-3xl text-ink-300">
            Les noms reprennent les colonnes du dataset. Avec ces huit champs, le SOH est prédit aussi bien qu'avec toute la télémétrie
            disponible (0,88 point d'erreur dans les deux cas) : les vingt autres colonnes n'apportent rien.
          </p>
          <FeatureTable />
          <p className="mt-3 text-xs text-ink-400">
            Poids : hausse de l'erreur du modèle SOH, en points, quand on mélange la colonne au hasard (importance par permutation).
            Pour le RUL, la chimie domine.
          </p>
        </Section>

        {/* Limites */}
        <Section id="limites" index="04" title="Les limites, honnêtement">
          <div className="grid gap-4 md:grid-cols-2">
            <Limit title="Un dataset synthétique">
              Les 50 000 lignes viennent d'un générateur (« fully synthetic, seed 42 »). Les scores mesurent notre capacité à
              retrouver ses formules, pas la physique des batteries : un R² de 0,97 ne dit rien de ce qu'on obtiendrait sur une vraie
              flotte. Les effets de la chaleur, de la décharge profonde et de la charge rapide (±5 à 15 %) sont ceux que l'auteur a
              codés.
            </Limit>
            <Limit title="Un plancher de bruit d'environ 0,85 point">
              Le SOH fluctue d'environ 0,85 point (écart-type) autour de la trajectoire de sa propre batterie, avec un bruit tiré à
              chaque observation. Aucun modèle ne descendra sous 0,65 à 0,7 point d'erreur ; nous sommes à 0,86 à 0,88. La marge
              restante est faible.
            </Limit>
            <Limit title="Deux colonnes exclues pour fuite">
              <Code>capacity_fade_pct</Code> vaut exactement 100 − SOH. <Code>internal_resistance_mohm</Code> est calculée à partir
              du SOH par le générateur, et personne ne la connaît pour sa propre voiture. Les garder donne des scores flatteurs à
              l'entraînement, puis un modèle inutile en production : derrière l'API, ces colonnes sont remplacées par une médiane et
              le modèle de risque répondait « faible » à 100 %.
            </Limit>
            <Limit title="Ce que les données ne disent pas">
              86 % de l'écart de vitesse de vieillissement entre deux batteries vient d'un « facteur qualité » propre à chacune, absent
              des colonnes. Deux voitures au profil identique peuvent vieillir différemment, et le modèle ne peut pas le savoir.
            </Limit>
          </div>
          <div className="mt-4 rounded-2xl border border-ink-700/60 bg-ink-900/40 p-5 text-sm text-ink-300">
            <h3 className="font-semibold text-ink-100">Rester dans le domaine des données</h3>
            <p className="mt-2">
              Hors des combinaisons vues à l'entraînement, le modèle extrapole à plat. Les curseurs de capacité sont donc bornés
              selon la chimie, aux plages observées dans le dataset :
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {CHEMISTRIES.map((c) => (
                <span key={c} className="rounded-full border border-ink-600/70 bg-ink-800/60 px-3 py-1 font-mono text-xs">
                  {c} {CAPACITY_BY_CHEMISTRY[c].min}–{CAPACITY_BY_CHEMISTRY[c].max} kWh
                </span>
              ))}
            </div>
            <p className="mt-3">Une combinaison comme 3 000 cycles en 200 jours reste possible à saisir, mais elle est irréaliste.</p>
          </div>
        </Section>

        <footer className="mt-16 border-t border-ink-700/60 pt-6 text-xs text-ink-400">
          <p>
            Chiffres : rapport d'exploration du dataset du 2 décembre 2026, validation croisée groupée par batterie. Dataset : « EV
            Battery Health &amp; Degradation » (Kaggle).
          </p>
          {API_URL && (
            <p className="mt-2">
              Documentation interactive de l'API :{' '}
              <a href={`${API_URL}/docs`} target="_blank" rel="noreferrer" className="text-accent underline-offset-4 hover:underline">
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
        <span>Images : Cloud Build → Artifact Registry (dépôt datasett)</span>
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

function ModelCard(props: { name: string; target: string; status: Status; why: string; how: string; score: string; note: string }) {
  return (
    <article className="flex flex-col rounded-2xl border border-ink-700/60 bg-ink-900/60 p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h3 className="text-lg font-semibold">{props.name}</h3>
        <StatusPill status={props.status} />
      </div>
      <p className="mt-1 font-mono text-[11px] text-ink-400">{props.target}</p>
      <dl className="mt-4 space-y-3 text-sm">
        <Def term="Pourquoi">{props.why}</Def>
        <Def term="Comment">{props.how}</Def>
        <Def term="Score">{props.score}</Def>
      </dl>
      <p className="mt-4 rounded-lg bg-ink-800/60 px-3 py-2 text-xs text-ink-300">{props.note}</p>
    </article>
  )
}

function Def({ term, children }: { term: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-[11px] font-semibold uppercase tracking-[0.18em] text-accent">{term}</dt>
      <dd className="mt-0.5 text-ink-200">{children}</dd>
    </div>
  )
}

/* ---------- Features ---------- */

const FEATURES: { name: string; label: string; detail: string; weight: number }[] = [
  { name: 'cycle_count', label: 'Cycles de charge', detail: 'Cycles complets de charge et décharge, de 0 à 3 000', weight: 2.5 },
  { name: 'battery_age_days', label: 'Âge', detail: 'Âge calendaire en jours ; la batterie vieillit même à l’arrêt', weight: 1.76 },
  { name: 'chemistry', label: 'Chimie', detail: 'LFP, NMC, NCA ou LMO ; fixe la vitesse de perte (LFP 0,70 pt par 100 cycles, LMO 1,92)', weight: 1.75 },
  { name: 'total_energy_throughput_kwh', label: 'Énergie transitée', detail: 'kWh cumulés passés dans le pack ; proche de cycles × capacité', weight: 0.48 },
  { name: 'pack_capacity_kwh', label: 'Capacité du pack', detail: 'kWh nominaux, bornés selon la chimie', weight: 0.09 },
  { name: 'avg_ambient_temp_c', label: 'Température ambiante', detail: 'Moyenne en °C ; la chaleur accélère la dégradation', weight: 0.06 },
  { name: 'avg_depth_of_discharge_pct', label: 'Profondeur de décharge', detail: 'Part de la batterie vidée à chaque cycle, en %', weight: 0.05 },
  { name: 'fast_charge_ratio', label: 'Part de charge rapide', detail: 'Proportion des recharges faites en charge rapide, de 0 à 1', weight: 0.03 },
]

function FeatureTable() {
  const max = Math.max(...FEATURES.map((f) => f.weight))
  return (
    <div className="mt-5 overflow-hidden rounded-2xl border border-ink-700/60">
      {FEATURES.map((f, i) => (
        <div
          key={f.name}
          className={`grid grid-cols-1 gap-x-4 gap-y-1 px-4 py-3 sm:grid-cols-[minmax(0,1.1fr)_minmax(0,2fr)_9rem] sm:items-center ${i % 2 ? 'bg-ink-900/30' : 'bg-ink-900/60'}`}
        >
          <div>
            <div className="text-sm font-medium text-ink-100">{f.label}</div>
            <div className="font-mono text-[11px] text-ink-400">{f.name}</div>
          </div>
          <div className="text-sm text-ink-300">{f.detail}</div>
          <div className="flex items-center gap-2">
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-ink-700">
              <div className="h-full rounded-full bg-accent" style={{ width: `${Math.max(3, (f.weight / max) * 100)}%` }} />
            </div>
            <span className="w-10 text-right font-mono text-[11px] text-ink-300">+{f.weight.toFixed(2).replace('.', ',')}</span>
          </div>
        </div>
      ))}
    </div>
  )
}

/* ---------- Divers ---------- */

function Section({ id, index, title, children }: { id: string; index: string; title: string; children: ReactNode }) {
  return (
    <section id={id} className="mt-16 scroll-mt-20">
      <div className="mb-4 flex items-baseline gap-3">
        <span className="font-mono text-xs text-accent">{index}</span>
        <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">{title}</h2>
      </div>
      {children}
    </section>
  )
}

function KeyNumber({ value, label }: { value: string; label: string }) {
  return (
    <div className="rounded-2xl border border-ink-700/60 bg-ink-900/50 px-4 py-3">
      <div className="font-mono text-2xl font-semibold text-ink-100">{value}</div>
      <div className="mt-0.5 text-xs text-ink-300">{label}</div>
    </div>
  )
}

function Limit({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="rounded-2xl border border-ink-700/60 bg-ink-900/40 p-5">
      <h3 className="font-semibold text-ink-100">{title}</h3>
      <p className="mt-2 text-sm leading-relaxed text-ink-300">{children}</p>
    </div>
  )
}

function Code({ children }: { children: ReactNode }) {
  return <code className="rounded bg-ink-800 px-1.5 py-0.5 font-mono text-[0.85em] text-ink-100">{children}</code>
}
