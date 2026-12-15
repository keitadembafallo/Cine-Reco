import { useCallback, useEffect, useState } from 'react'
import Header from './components/Header.jsx'
import Home from './pages/Home.jsx'
import Pick from './pages/Pick.jsx'
import Results from './pages/Results.jsx'
import { ROUTES, useHashRoute } from './routes.js'

const MAX_SELECTION = 50 // limite de l'API
const STORAGE_KEY = 'cinereco.selection'

function loadSelection() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) ?? []
  } catch {
    return []
  }
}

export default function App() {
  const route = useHashRoute()
  const [selection, setSelection] = useState(loadSelection)
  const [criterion, setCriterion] = useState('similar')

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(selection))
    } catch {
      // stockage indisponible (navigation privée…) : la sélection reste en mémoire
    }
  }, [selection])

  const isSelected = useCallback((id) => selection.some((m) => m.id === id), [selection])
  const toggle = useCallback((movie) => {
    setSelection((current) =>
      current.some((m) => m.id === movie.id)
        ? current.filter((m) => m.id !== movie.id)
        : current.length >= MAX_SELECTION
          ? current
          : [...current, movie],
    )
  }, [])
  const remove = useCallback((id) => setSelection((current) => current.filter((m) => m.id !== id)), [])
  const clear = useCallback(() => setSelection([]), [])

  let page
  if (route === ROUTES.pick) {
    page = <Pick selection={selection} isSelected={isSelected} toggle={toggle} remove={remove} clear={clear} />
  } else if (route === ROUTES.results) {
    page = <Results selection={selection} criterion={criterion} setCriterion={setCriterion} />
  } else {
    page = <Home selectionCount={selection.length} />
  }

  return (
    <div className="min-h-dvh">
      <Header route={route} />
      <main key={route} className="mx-auto max-w-6xl px-4 sm:px-6 motion-safe:animate-fade-in">
        {page}
      </main>
    </div>
  )
}
