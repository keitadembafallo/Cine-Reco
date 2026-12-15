// Accès aux données, avec deux sources qui répondent de la même façon :
// - l'API FastAPI (src/api.py), en développement ou si VITE_API_URL est défini ;
// - le moteur dans le navigateur (engine.js), pour le site publié, qui n'a pas de serveur.
import { createEngine } from './engine.js'
import { DEFAULT_CRITERIA } from './labels.js'

const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:8000'
const USE_API = import.meta.env.DEV || Boolean(import.meta.env.VITE_API_URL)

async function request(path, options = {}) {
  let response
  try {
    response = await fetch(`${API_URL}${path}`, options)
  } catch (error) {
    if (error.name === 'AbortError') throw error
    throw new Error("Impossible de joindre l'API. Vérifie que le backend tourne (uvicorn src.api:app).")
  }
  if (!response.ok) {
    const body = await response.json().catch(() => ({}))
    throw new Error(typeof body.detail === 'string' ? body.detail : `Erreur ${response.status}`)
  }
  return response.json()
}

const server = {
  search: (query, signal) =>
    request(`/api/movies/search?q=${encodeURIComponent(query)}&limit=8`, { signal }),

  popular: ({ genre, offset = 0, limit = 24 }, signal) => {
    const params = new URLSearchParams({ offset, limit })
    if (genre) params.set('genre', genre)
    return request(`/api/movies/popular?${params}`, { signal })
  },

  genres: () => request('/api/genres'),

  criteria: () => request('/api/criteria'),

  recommend: (movieIds, criterion, signal) =>
    request('/api/recommendations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ movie_ids: movieIds, criterion, limit: 10 }),
      signal,
    }),
}

let enginePromise = null

async function loadEngine() {
  const load = async (name) => {
    const response = await fetch(`${import.meta.env.BASE_URL}data/${name}`)
    if (!response.ok) throw new Error(`Erreur ${response.status}`)
    return response
  }
  try {
    const [movies, factors] = await Promise.all([
      load('movies.json').then((r) => r.json()),
      load('factors.bin').then((r) => r.arrayBuffer()),
    ])
    return createEngine(movies, factors)
  } catch {
    enginePromise = null // permet de réessayer
    throw new Error('Impossible de charger les films. Vérifie ta connexion, puis réessaie.')
  }
}

// Les données ne sont chargées qu'une fois, à la première demande.
async function withEngine(action, signal) {
  enginePromise ??= loadEngine()
  const engine = await enginePromise
  signal?.throwIfAborted()
  return action(engine)
}

const browser = {
  search: (query, signal) => withEngine((engine) => engine.search(query, 8), signal),
  popular: (options, signal) => withEngine((engine) => engine.popular(options), signal),
  genres: () => withEngine((engine) => engine.genres()),
  criteria: async () => DEFAULT_CRITERIA,
  recommend: (movieIds, criterion, signal) => withEngine((engine) => engine.recommend(movieIds, criterion), signal),
}

export const api = USE_API ? server : browser

export const isAbort = (error) => error?.name === 'AbortError'
