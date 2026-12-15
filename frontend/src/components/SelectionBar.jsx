import { ROUTES } from '../routes.js'
import { Button } from './ui.jsx'

// Barre fixée en bas de l'écran : films choisis (retirables) et accès aux recommandations.
export default function SelectionBar({ selection, remove, clear }) {
  const count = selection.length
  return (
    <div className="fixed inset-x-0 bottom-0 z-30 border-t border-zinc-800 bg-zinc-950/90 backdrop-blur">
      <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:px-6">
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-3 sm:justify-start">
            <p className="text-sm font-semibold" aria-live="polite">
              {count === 0 ? 'Aucun film choisi' : `Ta sélection · ${count} film${count > 1 ? 's' : ''}`}
            </p>
            {count > 0 && (
              <button type="button" onClick={clear} className="text-xs text-zinc-400 underline-offset-2 hover:text-zinc-100 hover:underline">
                Tout retirer
              </button>
            )}
          </div>
          {count === 0 ? (
            <p className="mt-1 text-xs text-zinc-500">Ajoute au moins un film ; 3 à 5 donnent de meilleurs résultats.</p>
          ) : (
            <ul className="-mx-4 mt-2 flex gap-2 overflow-x-auto px-4 scrollbar-none sm:mx-0 sm:px-0" aria-label="Films choisis">
              {selection.map((movie) => (
                <li key={movie.id} className="flex shrink-0 items-center gap-1 rounded-full bg-zinc-800 py-1 pr-1 pl-3 text-sm motion-safe:animate-fade-in">
                  <span className="max-w-48 truncate">{movie.title}</span>
                  <button
                    type="button"
                    onClick={() => remove(movie.id)}
                    aria-label={`Retirer ${movie.title}`}
                    className="grid size-6 place-items-center rounded-full text-zinc-400 transition-colors hover:bg-zinc-700 hover:text-zinc-100"
                  >
                    ×
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        {count > 0 ? (
          <Button href={`#${ROUTES.results}`} className="w-full shrink-0 sm:w-auto">
            Voir mes recommandations <span aria-hidden>→</span>
          </Button>
        ) : (
          <Button disabled className="w-full shrink-0 sm:w-auto">
            Voir mes recommandations
          </Button>
        )}
      </div>
    </div>
  )
}
