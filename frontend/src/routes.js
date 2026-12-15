import { useEffect, useState } from 'react'

export const ROUTES = { home: '/', pick: '/choisir', results: '/recommandations' }

export function navigate(path) {
  window.location.hash = path
}

// Routage minimal par hash (#/choisir…) : le bouton « retour » du navigateur fonctionne.
export function useHashRoute() {
  const read = () => window.location.hash.slice(1) || ROUTES.home
  const [route, setRoute] = useState(read)
  useEffect(() => {
    const onChange = () => {
      setRoute(read())
      window.scrollTo({ top: 0 })
    }
    window.addEventListener('hashchange', onChange)
    return () => window.removeEventListener('hashchange', onChange)
  }, [])
  return route
}
