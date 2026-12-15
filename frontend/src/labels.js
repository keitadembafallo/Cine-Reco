// Libellés affichés : genres MovieLens traduits, critères et formats.
export const GENRES_FR = {
  Action: 'Action',
  Adventure: 'Aventure',
  Animation: 'Animation',
  Children: 'Enfants',
  Comedy: 'Comédie',
  Crime: 'Policier',
  Documentary: 'Documentaire',
  Drama: 'Drame',
  Fantasy: 'Fantastique',
  'Film-Noir': 'Film noir',
  Horror: 'Horreur',
  IMAX: 'IMAX',
  Musical: 'Comédie musicale',
  Mystery: 'Mystère',
  Romance: 'Romance',
  'Sci-Fi': 'Science-fiction',
  Thriller: 'Thriller',
  War: 'Guerre',
  Western: 'Western',
}

// Teinte de chaque genre, utilisée en léger dégradé sur les cartes de films.
const GENRE_COLORS = {
  Action: '#f97316',
  Adventure: '#14b8a6',
  Animation: '#38bdf8',
  Children: '#a3e635',
  Comedy: '#facc15',
  Crime: '#ef4444',
  Documentary: '#22c55e',
  Drama: '#818cf8',
  Fantasy: '#c084fc',
  'Film-Noir': '#94a3b8',
  Horror: '#dc2626',
  Musical: '#f472b6',
  Mystery: '#8b5cf6',
  Romance: '#fb7185',
  'Sci-Fi': '#06b6d4',
  Thriller: '#e879f9',
  War: '#a8a29e',
  Western: '#d97706',
}

// Dégradé d'une carte, d'après le premier genre affiché du film.
export const genreGradient = ([genre]) =>
  `linear-gradient(135deg, color-mix(in srgb, ${GENRE_COLORS[genre] ?? '#8b5cf6'} 22%, transparent), transparent 70%)`

export const genreLabel = (genre) => GENRES_FR[genre] ?? genre

// Repli si /api/criteria ne répond pas : mêmes identifiants et libellés que l'API.
export const DEFAULT_CRITERIA = [
  {
    id: 'similar',
    label: 'Les gens aux goûts proches des tiens ont aimé',
    description: 'Films appréciés par les spectateurs qui ont aimé ta sélection.',
  },
  {
    id: 'genres',
    label: 'Dans tes genres préférés',
    description: 'Films qui partagent les genres de ta sélection.',
  },
  {
    id: 'popular',
    label: 'Les plus populaires',
    description: 'Les films les plus notés sur MovieLens que tu n’as pas choisis.',
  },
]

const numberFormat = new Intl.NumberFormat('fr-FR')
export const formatCount = (n) => numberFormat.format(n)
export const formatRating = (r) => r.toLocaleString('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })
