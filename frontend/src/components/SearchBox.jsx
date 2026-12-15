import { useEffect, useId, useRef, useState } from 'react'
import { api, isAbort } from '../api.js'
import { genreLabel } from '../labels.js'
import { Spinner } from './ui.jsx'

const DEBOUNCE_MS = 200

// Recherche par titre avec suggestions pendant la frappe (combobox accessible au clavier).
export default function SearchBox({ isSelected, toggle }) {
  const [query, setQuery] = useState('')
  // Dernière réponse reçue (les anciennes suggestions restent affichées pendant la frappe).
  const [result, setResult] = useState({ query: '', items: [], error: '' })
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const inputRef = useRef(null)
  const listId = useId()

  const q = query.trim()
  const status = !q ? 'idle' : result.query !== q ? 'loading' : result.error ? 'error' : 'done'
  const results = q ? result.items : []
  const { error } = result

  useEffect(() => {
    if (!q) return
    const controller = new AbortController()
    const timer = setTimeout(() => {
      api
        .search(q, controller.signal)
        .then((items) => {
          setResult({ query: q, items, error: '' })
          setActive(0)
        })
        .catch((e) => {
          if (!isAbort(e)) setResult({ query: q, items: [], error: e.message })
        })
    }, DEBOUNCE_MS)
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [q])

  const choose = (movie) => {
    toggle(movie)
    setQuery('')
    inputRef.current?.focus()
  }

  const onKeyDown = (e) => {
    if (e.key === 'ArrowDown' && results.length) {
      e.preventDefault()
      setOpen(true)
      setActive((i) => (i + 1) % results.length)
    } else if (e.key === 'ArrowUp' && results.length) {
      e.preventDefault()
      setActive((i) => (i - 1 + results.length) % results.length)
    } else if (e.key === 'Enter' && open && results[active]) {
      e.preventDefault()
      choose(results[active])
    } else if (e.key === 'Escape') {
      setOpen(false)
    }
  }

  const showPanel = open && query.trim() !== ''

  return (
    <div className="relative">
      <label htmlFor={`${listId}-input`} className="sr-only">
        Rechercher un film par titre, en français ou en anglais
      </label>
      <div className="relative">
        <svg aria-hidden viewBox="0 0 20 20" className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 fill-zinc-500">
          <path d="M8.5 3a5.5 5.5 0 1 0 3.4 9.83l3.64 3.63a.75.75 0 1 0 1.06-1.06l-3.63-3.64A5.5 5.5 0 0 0 8.5 3Zm-4 5.5a4 4 0 1 1 8 0 4 4 0 0 1-8 0Z" />
        </svg>
        <input
          ref={inputRef}
          id={`${listId}-input`}
          type="search"
          role="combobox"
          autoComplete="off"
          aria-expanded={showPanel}
          aria-controls={listId}
          aria-activedescendant={showPanel && results[active] ? `${listId}-${results[active].id}` : undefined}
          placeholder="Rechercher un film : Inception, Toy Story, Amélie…"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value)
            setOpen(true)
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setOpen(false)}
          onKeyDown={onKeyDown}
          className="w-full rounded-2xl border border-zinc-700 bg-zinc-900 py-3.5 pr-12 pl-12 text-base text-zinc-100 placeholder:text-zinc-500 transition-colors focus:border-amber-400 focus:outline-none [&::-webkit-search-cancel-button]:hidden"
        />
        {status === 'loading' && <Spinner className="absolute top-1/2 right-4 size-5 -translate-y-1/2" />}
      </div>

      {showPanel && (
        <div
          // mousedown empêche le champ de perdre le focus avant le clic sur une suggestion
          onMouseDown={(e) => e.preventDefault()}
          className="absolute inset-x-0 top-full z-20 mt-2 overflow-hidden rounded-2xl border border-zinc-700 bg-zinc-900 shadow-2xl shadow-black/50 motion-safe:animate-fade-in"
        >
          {status === 'error' && <p className="px-4 py-4 text-sm text-red-300">{error}</p>}
          {status === 'loading' && results.length === 0 && <p className="px-4 py-4 text-sm text-zinc-400">Recherche…</p>}
          {status === 'done' && results.length === 0 && (
            <p className="px-4 py-4 text-sm text-zinc-400">
              Aucun film trouvé pour « {query.trim()} ». Vérifie l’orthographe, ou essaie le titre dans l’autre langue (français ou anglais).
            </p>
          )}
          {results.length > 0 && status !== 'error' && (
            <ul id={listId} role="listbox" aria-label="Suggestions" className="max-h-96 overflow-y-auto py-1">
              {results.map((movie, i) => {
                const selected = isSelected(movie.id)
                return (
                  <li
                    key={movie.id}
                    id={`${listId}-${movie.id}`}
                    role="option"
                    aria-selected={i === active}
                    onClick={() => choose(movie)}
                    // mousemove (et non mouseenter) : une souris immobile sous la liste ne change pas le choix actif
                    onMouseMove={() => i !== active && setActive(i)}
                    className={`flex cursor-pointer items-center justify-between gap-3 px-4 py-2.5 ${i === active ? 'bg-zinc-800' : ''}`}
                  >
                    <div className="min-w-0">
                      <p className="truncate font-medium">
                        {movie.title} {movie.year && <span className="font-normal text-zinc-400">({movie.year})</span>}
                      </p>
                      {movie.title_fr && movie.title_fr !== movie.title && (
                        <p className="truncate text-sm text-zinc-400">{movie.title_fr}</p>
                      )}
                      <p className="truncate text-xs text-zinc-500">{movie.genres.map(genreLabel).join(' · ')}</p>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${
                        selected ? 'bg-amber-400/15 text-amber-300' : 'bg-zinc-800 text-zinc-300'
                      }`}
                    >
                      {selected ? '✓ Choisi' : '+ Ajouter'}
                    </span>
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  )
}
