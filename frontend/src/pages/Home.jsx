import { Button } from '../components/ui.jsx'
import { DEFAULT_CRITERIA } from '../labels.js'
import { ROUTES } from '../routes.js'

const STEPS = [
  { title: 'Choisis des films que tu as aimés', text: 'Cherche-les par titre ou pioche parmi les plus populaires, genre par genre.' },
  { title: 'Choisis un critère', text: 'Goûts proches, mêmes genres ou films les plus populaires : à toi de voir.' },
  { title: 'Découvre 10 films', text: 'Change de critère ou de sélection autant que tu veux, les résultats suivent.' },
]

const STEP_COLORS = ['bg-amber-300', 'bg-pink-400', 'bg-sky-400']

const CRITERIA_DETAILS = {
  similar: 'On compare ta sélection aux notes de 200 000 spectateurs : les films aimés par les mêmes personnes ressortent.',
  genres: 'On repère les genres de ta sélection et on cherche les films qui leur ressemblent le plus.',
  popular: 'Les classiques les plus notés de la base, pour ne rien rater d’incontournable.',
}

export default function Home({ selectionCount }) {
  return (
    <div className="pb-16">
      <section className="py-14 sm:py-20 motion-safe:animate-fade-up">
        <p className="text-sm font-medium text-amber-400">Recommandation de films · MovieLens</p>
        <h1 className="mt-3 max-w-3xl text-4xl font-bold tracking-tight text-balance sm:text-5xl">
          Dis-nous quels films tu as aimés, on te dit{' '}
          <span className="bg-marque bg-clip-text text-transparent">quoi regarder ensuite.</span>
        </h1>
        <p className="mt-5 max-w-2xl text-lg text-zinc-400 text-pretty">
          CinéReco s’appuie sur 32 millions de notes de spectateurs pour te proposer dix films adaptés à tes goûts.
          Pas de compte, pas d’inscription : quelques films suffisent.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Button href={`#${ROUTES.pick}`} className="px-6 py-3 text-base">
            Commencer <span aria-hidden>→</span>
          </Button>
          {selectionCount > 0 && (
            <Button variant="secondary" href={`#${ROUTES.results}`} className="px-6 py-3 text-base">
              Revoir mes recommandations ({selectionCount} film{selectionCount > 1 ? 's' : ''})
            </Button>
          )}
        </div>
      </section>

      <section aria-labelledby="how" className="border-t border-zinc-800 py-12">
        <h2 id="how" className="text-xl font-semibold">Comment ça marche</h2>
        <ol className="mt-6 grid gap-4 sm:grid-cols-3">
          {STEPS.map((step, i) => (
            <li
              key={step.title}
              style={{ animationDelay: `${100 + i * 80}ms` }}
              className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-5 motion-safe:animate-fade-up"
            >
              <span className={`grid size-8 place-items-center rounded-full text-sm font-bold text-zinc-950 ${STEP_COLORS[i]}`}>
                {i + 1}
              </span>
              <h3 className="mt-4 font-semibold">{step.title}</h3>
              <p className="mt-1 text-sm text-zinc-400">{step.text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="criteria" className="border-t border-zinc-800 py-12">
        <h2 id="criteria" className="text-xl font-semibold">Trois façons de recommander</h2>
        <dl className="mt-6 grid gap-6 sm:grid-cols-3">
          {DEFAULT_CRITERIA.map((c) => (
            <div key={c.id}>
              <dt className="font-semibold text-zinc-100">{c.label}</dt>
              <dd className="mt-1 text-sm text-zinc-400">{CRITERIA_DETAILS[c.id]}</dd>
            </div>
          ))}
        </dl>
      </section>

      <footer className="border-t border-zinc-800 pt-6 text-xs text-zinc-500">
        Données : MovieLens 32M (GroupLens, Université du Minnesota), notes données jusqu’en octobre 2023.
      </footer>
    </div>
  )
}
