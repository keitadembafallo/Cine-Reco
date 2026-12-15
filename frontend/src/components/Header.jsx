import { ROUTES } from '../routes.js'

const STEPS = [
  { route: ROUTES.pick, label: 'Tes films' },
  { route: ROUTES.results, label: 'Recommandations' },
]

export default function Header({ route }) {
  const current = STEPS.findIndex((s) => s.route === route)
  return (
    <header className="sticky top-0 z-30 border-b border-zinc-800/80 bg-zinc-950/85 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <a href={`#${ROUTES.home}`} className="flex items-center gap-2 font-semibold tracking-tight">
          <span aria-hidden className="grid size-7 place-items-center rounded-lg bg-amber-400 text-sm text-zinc-950">
            ★
          </span>
          CinéReco
        </a>
        {current >= 0 && (
          <nav aria-label="Étapes">
            <ol className="flex items-center gap-1 text-sm sm:gap-2">
              {STEPS.map((step, i) => (
                <li key={step.route} className="flex items-center gap-1 sm:gap-2">
                  {i > 0 && <span aria-hidden className="text-zinc-600">›</span>}
                  <a
                    href={`#${step.route}`}
                    aria-current={i === current ? 'step' : undefined}
                    className={`rounded-full px-2.5 py-1 transition-colors ${
                      i === current ? 'bg-zinc-800 text-zinc-50' : 'text-zinc-400 hover:text-zinc-100'
                    }`}
                  >
                    <span className="hidden sm:inline">{i + 1}. </span>
                    {step.label}
                  </a>
                </li>
              ))}
            </ol>
          </nav>
        )}
      </div>
    </header>
  )
}
