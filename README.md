# CinéReco — recommandation de films (MovieLens)

**L'application est en ligne : https://keitadembafallo.github.io/Cine-Reco/**

Elle s'utilise directement dans le navigateur, sur ordinateur ou téléphone, sans compte ni installation.

Projet personnel : une application web qui recommande 10 films à un visiteur à partir de quelques
films qu'il a aimés. Pas de compte : le visiteur cherche des films par titre ou les choisit parmi
les plus populaires (par genre), puis choisit un critère de recommandation.

- **Backend** : Python, scikit-learn (SVD) et une API FastAPI.
- **Frontend** : React + Vite + Tailwind CSS.
- **Hébergement** : GitHub Pages, sans serveur, mis à jour à chaque push sur `main`.
- **Données** : [MovieLens](https://grouplens.org/datasets/movielens/) (GroupLens, Université du Minnesota),
  et [Wikidata](https://www.wikidata.org) pour les titres français.

## Architecture

```
 MovieLens 32M ──► src/build_index.py ──► artifacts/ ──► src/recommender.py ──► src/api.py ◄── frontend/ (React)
 (32 M de notes)    précalcul (~1 min)     (4 Mo)         recherche, parcours,   FastAPI       http://localhost:5173
                    filtrage + SVD                        recommandations        :8000
```

Ce schéma est celui de la version locale. Le site en ligne se passe de l'API :

```
 artifacts/ ──► src/export_web.py ──► frontend/public/data/ ──► frontend/src/engine.js ──► site GitHub Pages
                                      (2,7 Mo)                  recommandations calculées
                                                                dans le navigateur
```

```
├── src/
│   ├── data.py            # téléchargement / chargement des jeux MovieLens
│   ├── build_index.py     # précalcul : catalogue filtré + vecteurs SVD des films
│   ├── french_titles.py   # titres français des films (Wikidata), pour la recherche
│   ├── export_web.py      # données du site publié (frontend/public/data/)
│   ├── recommender.py     # recherche, films populaires, recommandations par critère
│   ├── api.py             # API FastAPI, pour la version locale (CORS ouvert au front local)
│   ├── models.py          # 1re version : 3 modèles comparés sur ml-latest-small
│   └── evaluate.py        # 1re version : RMSE / précision@10
├── artifacts/             # fichiers précalculés lus par l'API (movies.csv, item_factors.npy, titles_fr.csv)
├── frontend/              # application React (3 pages : présentation, choix des films, recommandations)
├── notebooks/01_exploration.ipynb
├── results/metrics.csv    # résultats de la comparaison (ml-latest-small)
├── tests/                 # routes de l'API, et comparaison du moteur du site avec celui de l'API
├── .github/workflows/     # publication automatique du site
├── data/                  # jeux de données téléchargés (non versionnés)
└── requirements.txt
```

## Comment ça marche

### Données
On utilise **MovieLens 32M** : 32 millions de notes (de 0,5 à 5) données par 200 948 utilisateurs
sur 84 432 films. On garde les films ayant au moins 100 notes, ou **30 notes pour les films sortis depuis
2020**, qui ont eu moins de temps pour être notés. Il reste **12 740 films**, qui représentent 97,7 % des
notes. Les notes s'arrêtent au 12 octobre 2023 : aucun film plus récent n'est proposé.

Le précalcul demande environ 2,7 Go de mémoire vive au maximum, ce qui passe sur un PC portable. Le résultat
ne pèse que 4 Mo et se charge en environ 1 s au démarrage de l'API.

### Recherche en français et en anglais
Les titres MovieLens sont surtout en anglais. `src/french_titles.py` récupère une fois pour toutes les
titres français sur Wikidata à partir des identifiants IMDb : 11 709 films sur
12 740 en ont un. « Le Parrain » et « The Godfather » trouvent donc le même film. Les suggestions de
recherche montrent les deux titres ; le reste de l'application affiche le titre MovieLens.

### Modèle
1. La matrice utilisateurs × films est centrée par utilisateur : on garde l'écart de chaque note à la
   moyenne de l'utilisateur.
2. Elle est factorisée avec `TruncatedSVD` (64 facteurs). Chaque film obtient un vecteur qui résume
   « qui l'aime et qui ne l'aime pas ».
3. Pour un visiteur, on n'a besoin que de la liste des films qu'il a aimés. Les trois critères sont :

| Critère (affiché) | Identifiant API | Calcul |
|---|---|---|
| Les gens aux goûts proches des tiens ont aimé | `similar` | similarité cosinus moyenne entre le vecteur SVD de chaque film et ceux des films aimés |
| Dans tes genres préférés | `genres` | similarité cosinus entre les genres du film et le profil de genres de la sélection, + 0,1 × similarité SVD pour départager |
| Les plus populaires | `popular` | nombre de notes (même liste pour tous, hors films choisis) |

Les films déjà choisis ne sont jamais reproposés.

### API

Documentation interactive : http://localhost:8000/docs

| Route | Rôle |
|---|---|
| `GET /api/movies/search?q=matrix&limit=10` | recherche par titre français ou anglais (insensible à la casse et aux accents, mots partiels) |
| `GET /api/movies/popular?genre=Horror&limit=24&offset=0` | films les plus notés, éventuellement par genre (paginé) |
| `GET /api/genres` | genres et nombre de films |
| `GET /api/criteria` | les 3 critères avec leur libellé |
| `GET /api/movies?ids=1&ids=858` | détails de films |
| `POST /api/recommendations` | corps `{"movie_ids": [1, 858], "criterion": "similar", "limit": 10}` |
| `GET /api/health` | état de l'API |

Chaque film renvoyé contient : `id`, `title` (lisible : « The Matrix » plutôt que « Matrix, The »),
`title_fr` (titre français, ou `null`), `year`, `genres`, `n_ratings`, `mean_rating`, `imdb_id`, `tmdb_id`.

### Frontend
Il a trois pages :
- **présentation** : ce que fait l'appli, comment ça marche, un bouton « Commencer » ;
- **choix des films** : une recherche avec suggestions pendant la frappe, utilisable au clavier, et le
  parcours des films populaires filtrés par genre. La sélection, modifiable, reste affichée en bas de
  l'écran ;
- **recommandations** : le choix du critère et 10 cartes (titre, année, genres, note moyenne, lien IMDb).

Le fond est violet nuit avec des dégradés, et chaque carte de film prend une légère teinte selon son premier
genre. Les couleurs se règlent dans `frontend/src/index.css` et `frontend/src/labels.js`.

Il gère aussi les états de chargement (squelettes), les messages quand rien n'est trouvé ou quand l'API
ne répond pas (avec un bouton « Réessayer »), et l'affichage mobile. La sélection est conservée dans le
navigateur, et le bouton « retour » fonctionne.

## Lancer l'application en local

Utile pour développer ou modifier le projet. Pour simplement l'essayer, le
[site en ligne](https://keitadembafallo.github.io/Cine-Reco/) suffit.

Prérequis : Python 3.10+ et Node.js 20.19+ (ou 22.12+).

**1. Backend** (depuis la racine du projet)

```bash
pip install -r requirements.txt
python -m src.build_index          # seulement si artifacts/ est absent : télécharge ml-32m (~240 Mo) puis ~1 min de calcul
python -m src.french_titles        # seulement si artifacts/titles_fr.csv est absent
uvicorn src.api:app --reload       # API sur http://localhost:8000
```

Pour changer les seuils de notes, modifier `MIN_RATINGS`, `MIN_RATINGS_RECENT` ou `RECENT_YEAR` en haut de
`src/build_index.py`, puis relancer `src.build_index`, `src.french_titles` **et** `src.export_web`.

**2. Frontend** (dans un second terminal)

```bash
cd frontend
npm install
npm run dev                        # application sur http://localhost:5173
```

Le front appelle l'API sur `http://localhost:8000`. Pour une autre adresse, définir `VITE_API_URL`
(par exemple dans `frontend/.env.local`).

## Version en ligne (GitHub Pages)

Le site publié n'a pas de serveur : les recommandations sont calculées dans le navigateur par
`frontend/src/engine.js`, qui reprend la logique de `src/recommender.py`. Les données sont dans
`frontend/public/data/` (2,7 Mo avant compression) : le catalogue est chargé d'abord, puis les vecteurs SVD en
arrière-plan pendant que le visiteur choisit ses films. Sa sélection reste dans son navigateur.

Les vecteurs sont arrondis sur 16 bits : deux films presque à égalité peuvent échanger leur place.
`tests/test_web_engine.py` compare les deux moteurs : environ 99 % des listes sont strictement identiques.

- **En développement** (`npm run dev`), l'application utilise l'API.
- **Une fois construite** (`npm run build`), elle utilise le moteur du navigateur, sauf si `VITE_API_URL` est défini.

Chaque push sur `main` publie le site (`.github/workflows/deploy.yml`). Après un changement du catalogue, lancer
`python -m src.export_web` avant de pousser. Pour essayer cette version sans la publier :

```bash
cd frontend
npm run build
npm run preview                    # http://localhost:4173
```

## Tests

```bash
python -m pytest                   # routes de l'API et moteur du site (Node.js requis pour ce dernier)
cd frontend && npm run lint && npm run build
```

## Résultats

### Exemples de recommandations (MovieLens 32M)

| Films aimés | Les gens aux goûts proches des tiens ont aimé | Dans tes genres préférés |
|---|---|---|
| Toy Story | Toy Story 2, Toy Story 3, A Bug's Life, Wallace & Gromit, Monsters, Inc. | Toy Story 2, Monsters, Inc., The Emperor's New Groove, Toy Story Toons: Hawaiian Vacation, Moana |
| Heat, The Godfather | The Godfather: Part II, Goodfellas, Casino, Donnie Brasco, Carlito's Way | Léon, Munich, Collateral, A History of Violence, Elite Squad |
| Inception, Interstellar | Shutter Island, The Prestige, The Martian, Gone Girl, Arrival | Edge of Tomorrow, Watchmen, V for Vendetta, Gravity, Cloud Atlas |

« Les plus populaires » renvoie toujours les mêmes classiques : The Shawshank Redemption, Forrest Gump,
Pulp Fiction, The Matrix…

### Comparaison des modèles (1re version, ml-latest-small)

Dans la première version, trois modèles ont été comparés sur le petit jeu MovieLens (100 836 notes, 610
utilisateurs). Le découpage était aléatoire, 80 % train / 20 % test, stratifié par utilisateur. Un film
est « pertinent » si l'utilisateur l'a noté ≥ 4 dans le test.

| Modèle | RMSE ↓ | Précision@10 ↑ | Couverture |
|---|---|---|---|
| Moyenne globale (référence) | 1,039 | – | – |
| Popularité | 0,964 | 0,120 | 2,9 % |
| **SVD (20 facteurs)** | **0,914** | **0,126** | 23,8 % |
| Contenu (genres) | 0,917 | 0,011 | 40,3 % |

- **SVD est le meilleur** sur les deux métriques, avec des recommandations beaucoup plus variées que la
  popularité. C'est pourquoi il sert de base au critère « goûts proches ».
- **La popularité** est une base difficile à battre en précision, mais tout le monde reçoit la même liste.
- **Les genres** sont trop grossiers pour bien classer les films. C'est pourquoi le critère « genres »
  est départagé par la similarité SVD.

Pour reproduire : `python -m src.data` puis `python -m src.evaluate` (résultats dans `results/metrics.csv`).
L'exploration des données se trouve dans `notebooks/01_exploration.ipynb`.

## Limites et pistes

- Les recommandations à partir d'une liste de films (version actuelle) ne sont pas encore évaluées
  chiffrées. Il faudrait masquer une partie des films aimés d'utilisateurs de test et mesurer le taux de
  films retrouvés dans le top 10.
- Les hyperparamètres (64 facteurs, seuils de 100 et 30 notes, poids 0,1) sont fixés à la main.
- Les recommandations sont moins fiables autour des 549 films récents qui ont entre 30 et 99 notes.
- Environ 8 % des films n'ont pas de titre français sur Wikidata (souvent parce qu'il est identique) : ils
  ne se trouvent que par leur titre MovieLens.
- Pas d'affiches : les identifiants TMDB sont renvoyés par l'API, mais leur affichage demanderait une clé TMDB.
- « Les plus populaires » ignore la sélection. On pourrait le restreindre aux genres choisis.
