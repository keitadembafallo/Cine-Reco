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
