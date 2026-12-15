// Moteur de recommandation dans le navigateur : même logique que src/recommender.py.
// Utilisé par le site publié, qui n'a pas d'API. tests/test_web_engine.py compare les deux.

const ARTICLES = '(?:the|a|an|le|la|les|l|un|une)' // ignorés en début de titre pour classer les résultats
const GENRE_TIEBREAK = 0.1 // poids de la similarité SVD dans le critère « genres »
const LIGATURES = { œ: 'oe', Œ: 'Oe', æ: 'ae', Æ: 'Ae', '’': "'" }

// Minuscules, sans accents ni ponctuation : « Sœur » -> « soeur ».
export function normalize(text) {
  return text
    .replace(/[œŒæÆ’]/g, (char) => LIGATURES[char])
    .normalize('NFKD')
    .replace(/[^\0-\x7f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

// Divise chaque ligne par sa norme : le produit scalaire de deux lignes devient un cosinus.
function normalizeRows(matrix, width) {
  for (let start = 0; start < matrix.length; start += width) {
    const row = matrix.subarray(start, start + width)
    const norm = Math.hypot(...row)
    if (norm > 0) row.forEach((value, k) => (row[k] = value / norm))
  }
  return matrix
}

// Somme des lignes demandées.
function sumRows(matrix, width, rows) {
  const total = new Float64Array(width)
  for (const i of rows) for (let k = 0; k < width; k++) total[k] += matrix[i * width + k]
  return total
}

// Produit scalaire de chaque ligne avec un vecteur.
function multiply(matrix, width, vector) {
  const result = new Float64Array(matrix.length / width)
  for (let i = 0; i < result.length; i++) {
    let sum = 0
    for (let k = 0; k < width; k++) sum += matrix[i * width + k] * vector[k]
    result[i] = sum
  }
  return result
}

// Le catalogue et la recherche marchent tout de suite ; recommend() demande d'abord setFactors().
export function createEngine({ genre_names: genreNames, n_factors: nFactors, columns }) {
  const count = columns.id.length
  const indexes = Array.from({ length: count }, (_, i) => i)
  const positions = new Map(columns.id.map((id, i) => [id, i]))
  const popularity = columns.n_ratings
  const popularityOrder = [...indexes].sort((a, b) => popularity[b] - popularity[a])
  const searchKeys = [columns.title, columns.title_fr].map((titles) => titles.map((t) => normalize(t ?? '')))

  let factors = null // vecteurs SVD des films
  const genreMatrix = new Float64Array(count * genreNames.length)
  columns.genres.forEach((genres, i) => genres.forEach((g) => (genreMatrix[i * genreNames.length + g] = 1)))
  normalizeRows(genreMatrix, genreNames.length)

  const toMovie = (i) => ({
    ...Object.fromEntries(Object.entries(columns).map(([key, values]) => [key, values[i]])),
    genres: columns.genres[i].map((g) => genreNames[g]),
  })

  function scores(selected, criterion) {
    if (criterion === 'popular') return Float64Array.from(popularity)
    const mean = sumRows(factors, nFactors, selected).map((value) => value / selected.length)
    const similarity = multiply(factors, nFactors, mean)
    if (criterion === 'similar') return similarity
    const profile = normalizeRows(sumRows(genreMatrix, genreNames.length, selected), genreNames.length)
    return multiply(genreMatrix, genreNames.length, profile).map((value, i) => value + GENRE_TIEBREAK * similarity[i])
  }

  return {
    setFactors(buffer) {
      factors = normalizeRows(Float64Array.from(new Int16Array(buffer)), nFactors)
    },

    genres() {
      const counts = genreNames.map(() => 0)
      columns.genres.forEach((genres) => genres.forEach((g) => counts[g]++))
      return genreNames.map((name, g) => ({ name, count: counts[g] })).sort((a, b) => b.count - a.count)
    },

    // Tous les mots doivent apparaître dans le titre anglais ou dans le titre français.
    // Les titres qui commencent par la requête passent en premier, puis les plus populaires.
    search(query, limit = 10) {
      const q = normalize(query)
      if (!q) return []
      const words = q.split(' ')
      const start = new RegExp(`^(?:${ARTICLES} )?${q}`)
      const startsWith = (i) => searchKeys.some((keys) => start.test(keys[i]))
      return indexes
        .filter((i) => searchKeys.some((keys) => words.every((word) => keys[i].includes(word))))
        .map((i) => ({ i, starts: startsWith(i) }))
        .sort((a, b) => b.starts - a.starts || popularity[b.i] - popularity[a.i])
        .slice(0, limit)
        .map(({ i }) => toMovie(i))
    },

    popular({ genre, offset = 0, limit = 24 } = {}) {
      const g = genreNames.indexOf(genre)
      const order = genre ? popularityOrder.filter((i) => columns.genres[i].includes(g)) : popularityOrder
      return { total: order.length, items: order.slice(offset, offset + limit).map(toMovie) }
    },

    recommend(movieIds, criterion = 'similar', limit = 10) {
      const ids = [...new Set(movieIds)]
      const unknown = ids.filter((id) => !positions.has(id))
      if (unknown.length) throw new Error(`Films inconnus : ${unknown.join(', ')}`)
      const selected = ids.map((id) => positions.get(id))
      const values = scores(selected, criterion)
      const excluded = new Set(selected) // ne pas reproposer la sélection
      const top = indexes
        .filter((i) => !excluded.has(i))
        .sort((a, b) => values[b] - values[a])
        .slice(0, limit)
      return { criterion, items: top.map((i) => ({ ...toMovie(i), score: values[i] })) }
    },
  }
}
