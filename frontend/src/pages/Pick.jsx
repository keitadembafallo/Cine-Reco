import Browse from '../components/Browse.jsx'
import SearchBox from '../components/SearchBox.jsx'
import SelectionBar from '../components/SelectionBar.jsx'

export default function Pick({ selection, isSelected, toggle, remove, clear }) {
  return (
    // Marge basse : la barre de sélection est fixée en bas de l'écran.
    <div className="pt-8 pb-48 sm:pb-36">
      {/* relative z-20 : les suggestions passent au-dessus des cartes (l'animation crée un contexte d'empilement) */}
      <section className="relative z-20 motion-safe:animate-fade-up">
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Quels films as-tu aimés ?</h1>
        <p className="mt-2 text-zinc-400">Cherche un titre ou parcours le catalogue, puis ajoute les films à ta sélection.</p>
        <div className="mt-6 max-w-2xl">
          <SearchBox isSelected={isSelected} toggle={toggle} />
        </div>
      </section>

      <div className="mt-12">
        <Browse isSelected={isSelected} toggle={toggle} />
      </div>

      <SelectionBar selection={selection} remove={remove} clear={clear} />
    </div>
  )
}
