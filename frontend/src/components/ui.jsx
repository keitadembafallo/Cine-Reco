// Petits composants partagés : badges, boutons, états de chargement / vide / erreur.
import { genreLabel } from '../labels.js'

export function GenreBadges({ genres, max = genres.length }) {
  const shown = genres.slice(0, max)
  return (
    <ul className="flex flex-wrap gap-1.5" aria-label="Genres">
      {shown.map((g) => (
        <li key={g} className="rounded-full bg-zinc-800 px-2 py-0.5 text-xs text-zinc-300">
          {genreLabel(g)}
        </li>
      ))}
      {genres.length > max && <li className="px-1 py-0.5 text-xs text-zinc-500">+{genres.length - max}</li>}
    </ul>
  )
}

const BUTTON_STYLES = {
  primary: 'bg-marque text-zinc-950 hover:brightness-110 disabled:bg-zinc-800 disabled:bg-none disabled:text-zinc-400 disabled:brightness-100',
  secondary: 'border border-zinc-700 text-zinc-100 hover:border-zinc-500 hover:bg-zinc-900',
  ghost: 'text-zinc-400 hover:text-zinc-100',
}

export function Button({ variant = 'primary', className = '', href, ...props }) {
  const classes = `inline-flex items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400 disabled:cursor-not-allowed ${BUTTON_STYLES[variant]} ${className}`
  return href ? <a href={href} className={classes} {...props} /> : <button type="button" className={classes} {...props} />
}

export function Spinner({ className = 'size-4' }) {
  return (
    <span
      aria-hidden
      className={`inline-block animate-spin rounded-full border-2 border-zinc-600 border-t-amber-400 ${className}`}
    />
  )
}

export function Skeleton({ className = '' }) {
  return <div aria-hidden className={`animate-pulse rounded-2xl bg-zinc-900 ${className}`} />
}

export function Message({ icon, title, children, action }) {
  return (
    <div role="status" className="flex flex-col items-center rounded-2xl border border-dashed border-zinc-800 px-6 py-12 text-center">
      <span aria-hidden className="mb-3 text-3xl">{icon}</span>
      <p className="font-semibold text-zinc-100">{title}</p>
      {children && <p className="mt-1 max-w-md text-sm text-zinc-400">{children}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}
