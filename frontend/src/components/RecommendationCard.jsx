import { formatCount, formatRating, genreGradient } from '../labels.js'
import { GenreBadges } from './ui.jsx'

export default function RecommendationCard({ movie, rank }) {
  return (
    <article
      style={{ animationDelay: `${rank * 40}ms`, backgroundImage: genreGradient(movie.genres) }}
      className="flex h-full gap-4 rounded-2xl border border-zinc-800 bg-zinc-900/60 p-4 transition-colors hover:border-zinc-700 motion-safe:animate-fade-up sm:p-5"
    >
      <span aria-hidden className="w-8 shrink-0 text-2xl font-bold text-amber-300 tabular-nums">
        {rank}
      </span>
      <div className="flex min-w-0 flex-1 flex-col">
        <h3 className="text-lg font-semibold leading-snug text-balance">
          {movie.title}
          {movie.year && <span className="ml-2 font-normal text-zinc-400">{movie.year}</span>}
        </h3>
        <div className="mt-2">
          <GenreBadges genres={movie.genres} max={4} />
        </div>
        <div className="mt-auto flex flex-wrap items-center justify-between gap-x-4 gap-y-1 pt-3 text-sm text-zinc-300">
          <span>
            <span aria-hidden className="text-amber-400">★</span> {formatRating(movie.mean_rating)}
            <span className="sr-only"> sur 5</span>
            <span> · {formatCount(movie.n_ratings)} notes</span>
          </span>
          {movie.imdb_id && (
            <a
              href={`https://www.imdb.com/title/${movie.imdb_id}/`}
              target="_blank"
              rel="noreferrer"
              className="text-zinc-300 underline-offset-2 hover:text-zinc-100 hover:underline"
            >
              Voir sur IMDb <span aria-hidden>↗</span>
              <span className="sr-only"> (nouvel onglet)</span>
            </a>
          )}
        </div>
      </div>
    </article>
  )
}
