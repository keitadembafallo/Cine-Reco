import { useEffect, useState } from 'react'
import { api, isAbort } from '../api.js'
import { genreLabel } from '../labels.js'
import MovieTile from './MovieTile.jsx'
import { Button, Message, Skeleton, Spinner } from './ui.jsx'

const PAGE_SIZE = 24

// Parcours des films populaires, tous genres ou filtrés par genre, avec « Afficher plus ».
export default function Browse({ isSelected, toggle }) {
  const [genres, setGenres] = useState([])
  const [genre, setGenre] = useState(null)
  const [retry, setRetry] = useState(0)
  // Dernière liste reçue ; « chargement » tant qu'elle ne correspond pas au genre courant.
  const [result, setResult] = useState({ key: null, items: [], total: 0, error: '' })
  const [loadingMore, setLoadingMore] = useState(false)
  const [moreError, setMoreError] = useState('')
  const requestKey = `${genre}|${retry}`
  const { items, total } = result
  const status = result.key !== requestKey ? 'loading' : result.error ? 'error' : 'done'
  const error = result.error || moreError

  useEffect(() => {
    api.genres().then(setGenres).catch(() => setGenres([]))
  }, [retry])

  // Première page à chaque changement de genre
  useEffect(() => {
    const controller = new AbortController()
    api
      .popular({ genre, limit: PAGE_SIZE }, controller.signal)
      .then((page) => setResult({ key: requestKey, items: page.items, total: page.total, error: '' }))
      .catch((e) => {
        if (!isAbort(e)) setResult({ key: requestKey, items: [], total: 0, error: e.message })
      })
    return () => controller.abort()
  }, [genre, requestKey])

  const selectGenre = (name) => {
    setGenre(name)
    setMoreError('')
  }

  const loadMore = () => {
    setLoadingMore(true)
    setMoreError('')
    api
      .popular({ genre, offset: items.length, limit: PAGE_SIZE })
      .then((page) => setResult((current) => (current.key === requestKey ? { ...current, items: [...current.items, ...page.items] } : current)))
      .catch((e) => setMoreError(e.message))
      .finally(() => setLoadingMore(false))
  }

  const chips = [{ name: null, label: 'Tous les genres' }, ...genres.map((g) => ({ name: g.name, label: genreLabel(g.name) }))]

  return (
    <section aria-labelledby="browse-title">
      <h2 id="browse-title" className="text-lg font-semibold">
        Ou pioche parmi les films les plus populaires
      </h2>

      <div className="-mx-4 mt-4 overflow-x-auto px-4 scrollbar-none sm:mx-0 sm:px-0">
        <div role="group" aria-label="Filtrer par genre" className="flex w-max gap-2 pb-1 sm:w-auto sm:flex-wrap">
          {chips.map((chip) => (
            <button
              key={chip.label}
              type="button"
              aria-pressed={genre === chip.name}
              onClick={() => selectGenre(chip.name)}
              className={`shrink-0 rounded-full border px-3.5 py-1.5 text-sm transition-colors ${
                genre === chip.name
                  ? 'border-transparent bg-marque bg-origin-border font-semibold text-zinc-950'
                  : 'border-zinc-700 text-zinc-300 hover:border-zinc-500 hover:text-zinc-100'
              }`}
            >
              {chip.label}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-5">
        {status === 'error' ? (
          <Message
            icon="⚠️"
            title="Impossible de charger les films"
            action={<Button variant="secondary" onClick={() => setRetry((n) => n + 1)}>Réessayer</Button>}
          >
            {error}
          </Message>
        ) : status === 'loading' ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {Array.from({ length: 12 }, (_, i) => (
              <Skeleton key={i} className="h-28" />
            ))}
          </div>
        ) : items.length === 0 ? (
          <Message icon="🎞️" title="Aucun film dans ce genre" />
        ) : (
          <>
            <p className="mb-3 text-sm text-zinc-500">
              {total.toLocaleString('fr-FR')} films{genre ? ` · ${genreLabel(genre)}` : ''}, du plus noté au moins noté
            </p>
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {items.map((movie, i) => (
                <li key={movie.id}>
                  <MovieTile movie={movie} index={i} selected={isSelected(movie.id)} onToggle={toggle} />
                </li>
              ))}
            </ul>
            {moreError && <p className="mt-4 text-center text-sm text-red-300">{moreError}</p>}
            {items.length < total && (
              <div className="mt-6 flex justify-center">
                <Button variant="secondary" onClick={loadMore} disabled={loadingMore}>
                  {loadingMore ? <><Spinner /> Chargement…</> : 'Afficher plus de films'}
                </Button>
              </div>
            )}
          </>
        )}
      </div>
    </section>
  )
}
