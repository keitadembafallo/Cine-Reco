// Client de l'API FastAPI (voir src/api.py à la racine du projet).
const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:8000'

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

export const api = {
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

export const isAbort = (error) => error?.name === 'AbortError'
