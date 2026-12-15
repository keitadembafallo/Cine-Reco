import { useEffect, useState } from 'react'
import { api, isAbort } from '../api.js'
import RecommendationCard from '../components/RecommendationCard.jsx'
import { Button, Message, Skeleton } from '../components/ui.jsx'
import { DEFAULT_CRITERIA } from '../labels.js'
import { ROUTES } from '../routes.js'

const RECAP_MAX = 4

function CriterionPicker({ criteria, value, onChange }) {
  return (
    <div role="radiogroup" aria-label="Critère de recommandation" className="grid gap-3 sm:grid-cols-3">
      {criteria.map((c) => {
        const checked = c.id === value
        return (
          <button
            key={c.id}
            type="button"
            role="radio"
            aria-checked={checked}
            onClick={() => onChange(c.id)}
            className={`flex items-start rounded-2xl border p-4 text-left transition duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400 ${
              checked ? 'border-amber-400 bg-amber-400/10' : 'border-zinc-800 bg-zinc-900/60 hover:border-zinc-600'
            }`}
          >
            <span className="flex items-start gap-3">
              <span
                aria-hidden
                className={`mt-0.5 grid size-4 shrink-0 place-items-center rounded-full border-2 ${checked ? 'border-amber-400' : 'border-zinc-600'}`}
              >
                {checked && <span className="size-1.5 rounded-full bg-amber-400" />}
              </span>
              <span>
                <span className="block font-semibold leading-snug">{c.label}</span>
                <span className="mt-1 block text-sm text-zinc-400">{c.description}</span>
              </span>
            </span>
          </button>
        )
      })}
    </div>
  )
}

export default function Results({ selection, criterion, setCriterion }) {
  const [criteria, setCriteria] = useState(DEFAULT_CRITERIA)
  const [retry, setRetry] = useState(0)
  // Dernière réponse reçue ; on est « en chargement » tant qu'elle ne correspond pas à la requête courante.
  const [result, setResult] = useState({ key: null, items: [], error: '' })
  const idsKey = selection.map((m) => m.id).join(',')
  const requestKey = `${idsKey}|${criterion}|${retry}`
  const status = result.key !== requestKey ? 'loading' : result.error ? 'error' : 'done'
  const { items, error } = result

  useEffect(() => {
    api.criteria().then(setCriteria).catch(() => {}) // repli sur DEFAULT_CRITERIA
  }, [])

  useEffect(() => {
    if (!idsKey) return
    const controller = new AbortController()
    api
      .recommend(idsKey.split(',').map(Number), criterion, controller.signal)
      .then((data) => setResult({ key: requestKey, items: data.items, error: '' }))
      .catch((e) => {
        if (!isAbort(e)) setResult({ key: requestKey, items: [], error: e.message })
      })
    return () => controller.abort()
  }, [idsKey, criterion, requestKey])

  if (selection.length === 0) {
    return (
      <div className="py-16">
        <Message
          icon="🎬"
          title="Ta sélection est vide"
          action={<Button href={`#${ROUTES.pick}`}>Choisir des films</Button>}
        >
          Choisis d’abord quelques films que tu as aimés : on s’en sert pour te recommander les suivants.
        </Message>
      </div>
    )
  }

  const current = criteria.find((c) => c.id === criterion)

  return (
    <div className="pt-8 pb-16">
      <section className="motion-safe:animate-fade-up">
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Tes recommandations</h1>
        <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-zinc-400">
          <span>À partir de</span>
          {selection.slice(0, RECAP_MAX).map((m, i) => (
            <span key={m.id} className="text-zinc-200">
              {m.title}
              {i < Math.min(selection.length, RECAP_MAX) - 1 ? ',' : ''}
            </span>
          ))}
          {selection.length > RECAP_MAX && <span>et {selection.length - RECAP_MAX} autre{selection.length - RECAP_MAX > 1 ? 's' : ''}</span>}
          <a href={`#${ROUTES.pick}`} className="ml-1 font-medium text-amber-400 underline-offset-2 hover:underline">
            Modifier
          </a>
        </div>
      </section>

      <section aria-labelledby="criterion-title" className="mt-8">
        <h2 id="criterion-title" className="mb-3 text-sm font-medium text-zinc-400">
          Critère de recommandation
        </h2>
        <CriterionPicker criteria={criteria} value={criterion} onChange={setCriterion} />
      </section>

      <section aria-labelledby="list-title" aria-busy={status === 'loading'} className="mt-10">
        <h2 id="list-title" className="mb-4 text-lg font-semibold">
          10 films · {current?.label}
        </h2>
        {status === 'error' ? (
          <Message
            icon="⚠️"
            title="Impossible d’obtenir des recommandations"
            action={<Button variant="secondary" onClick={() => setRetry((n) => n + 1)}>Réessayer</Button>}
          >
            {error}
          </Message>
        ) : status === 'loading' ? (
          <div className="grid gap-3 md:grid-cols-2">
            {Array.from({ length: 10 }, (_, i) => (
              <Skeleton key={i} className="h-36" />
            ))}
          </div>
        ) : items.length === 0 ? (
          <Message icon="🤷" title="Aucune recommandation pour cette sélection">
            Essaie un autre critère ou ajoute d’autres films.
          </Message>
        ) : (
          <ol key={`${criterion}-${idsKey}`} className="grid gap-3 md:grid-cols-2">
            {items.map((movie, i) => (
              <li key={movie.id}>
                <RecommendationCard movie={movie} rank={i + 1} />
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  )
}
