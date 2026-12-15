import { genreGradient, genreLabel } from '../labels.js'

// Carte de film à cocher, utilisée pour parcourir le catalogue.
export default function MovieTile({ movie, selected, onToggle, index = 0 }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={() => onToggle(movie)}
      style={{ animationDelay: `${(index % 24) * 25}ms`, backgroundImage: selected ? undefined : genreGradient(movie.genres) }}
      className={`group relative flex h-full w-full flex-col rounded-2xl border p-4 text-left transition duration-200 motion-safe:animate-fade-up motion-safe:hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400 ${
        selected
          ? 'border-amber-400/70 bg-amber-400/10'
          : 'border-zinc-800 bg-zinc-900/60 hover:border-zinc-600 hover:bg-zinc-900'
      }`}
    >
      <span
        aria-hidden
        className={`absolute top-3 right-3 grid size-7 place-items-center rounded-full text-sm font-bold transition-colors ${
          selected ? 'bg-marque text-zinc-950' : 'bg-zinc-800 text-zinc-300 group-hover:bg-zinc-700'
        }`}
      >
        {selected ? '✓' : '+'}
      </span>
      <span className="line-clamp-2 pr-8 font-semibold leading-snug">{movie.title}</span>
      <span className="mt-auto pt-2 text-sm text-zinc-300">
        {movie.year ?? '—'}
        {movie.genres.length > 0 && <span> · {movie.genres.slice(0, 2).map(genreLabel).join(', ')}</span>}
      </span>
    </button>
  )
}
