"""Recommandations pour un visiteur anonyme, à partir d'une liste de films aimés.

Charge les fichiers précalculés par src/build_index.py (quelques Mo) et propose :
- la recherche de films par titre, en français ou en anglais ;
- la liste des films populaires, éventuellement filtrée par genre ;
- des recommandations selon trois critères :
    similar  « Les gens aux goûts proches des tiens ont aimé » : similarité cosinus moyenne
             entre les vecteurs SVD des films et ceux des films aimés ;
    genres   « Dans tes genres préférés » : similarité de genres avec la sélection,
             départagée par la similarité SVD ;
    popular  « Les plus populaires » : les films les plus notés, hors sélection.
"""
from functools import lru_cache
import re
import unicodedata

import numpy as np
import pandas as pd

from src.data import ARTIFACTS_DIR

CRITERIA = {
    "similar": {
        "label": "Les gens aux goûts proches des tiens ont aimé",
        "description": "Films appréciés par les spectateurs qui ont aimé ta sélection.",
    },
    "genres": {
        "label": "Dans tes genres préférés",
        "description": "Films qui partagent les genres de ta sélection.",
    },
    "popular": {
        "label": "Les plus populaires",
        "description": "Les films les plus notés sur MovieLens que tu n'as pas choisis.",
    },
}
ARTICLES = "(?:the|a|an|le|la|les|l|un|une)"  # ignorés en début de titre pour classer les résultats
GENRE_TIEBREAK = 0.1  # poids de la similarité SVD dans le critère « genres »


def normalize(text: str) -> str:
    """Minuscules, sans accents ni ponctuation : 'Amélie' -> 'amelie', 'Sœur' -> 'soeur'."""
    for char, plain in (("œ", "oe"), ("Œ", "Oe"), ("æ", "ae"), ("Æ", "Ae"), ("’", "'")):
        text = text.replace(char, plain)
    text = unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", " ", text.lower()).strip()


class MovieRecommender:
    def __init__(self, artifacts_dir=ARTIFACTS_DIR):
        self.movies = pd.read_csv(artifacts_dir / "movies.csv", dtype={"imdbId": str})
        self.movies["genres"] = self.movies["genres"].fillna("")
        self.movies["year"] = self.movies["year"].astype("Int64")
        self.movies["tmdbId"] = self.movies["tmdbId"].astype("Int64")
        # Titres français (src/french_titles.py) ; sans ce fichier, la recherche reste en anglais.
        titles_fr = artifacts_dir / "titles_fr.csv"
        fr = pd.read_csv(titles_fr, keep_default_na=False).set_index("movieId")["title_fr"] if titles_fr.exists() else {}
        self.movies["title_fr"] = self.movies["movieId"].map(fr).astype(object)
        self.factors = np.load(artifacts_dir / "item_factors.npy")
        self.pos = {m: i for i, m in enumerate(self.movies["movieId"])}
        self.popularity_order = np.argsort(-self.movies["n_ratings"].to_numpy(), kind="stable")

        genres = self.movies["genres"].str.get_dummies("|")
        self.genre_names = list(genres.columns)
        g = genres.to_numpy(dtype=np.float32)
        norms = np.linalg.norm(g, axis=1, keepdims=True)
        self.genre_matrix = np.divide(g, norms, out=np.zeros_like(g), where=norms > 0)

        # Un jeu de clés de recherche par langue
        self.search_keys = [
            self.movies[column].fillna("").map(normalize) for column in ("title", "title_fr")
        ]

    # --- Mise en forme -------------------------------------------------------
    def to_dicts(self, positions, scores=None) -> list[dict]:
        rows = self.movies.iloc[list(positions)]
        items = []
        for k, row in enumerate(rows.itertuples(index=False)):
            item = {
                "id": int(row.movieId),
                "title": row.title,
                "title_fr": None if pd.isna(row.title_fr) else row.title_fr,
                "year": None if pd.isna(row.year) else int(row.year),
                "genres": row.genres.split("|") if row.genres else [],
                "n_ratings": int(row.n_ratings),
                "mean_rating": float(row.mean_rating),
                "imdb_id": None if pd.isna(row.imdbId) else f"tt{row.imdbId}",
                "tmdb_id": None if pd.isna(row.tmdbId) else int(row.tmdbId),
            }
            if scores is not None:
                item["score"] = round(float(scores[k]), 4)
            items.append(item)
        return items

    # --- Parcours ------------------------------------------------------------
    def genres(self) -> list[dict]:
        counts = self.genre_matrix.astype(bool).sum(axis=0)
        return [{"name": n, "count": int(c)} for n, c in sorted(zip(self.genre_names, counts), key=lambda x: -x[1])]

    def search(self, query: str, limit: int = 10) -> list[dict]:
        """Tous les mots de la requête doivent apparaître dans le titre anglais ou dans le titre
        français (début de mot ou n'importe où) ; les titres qui commencent par la requête
        (article éventuel mis à part) passent en premier,
        puis les plus populaires."""
        q = normalize(query)
        if not q:
            return []
        found = np.zeros(len(self.movies), dtype=bool)
        starts_with = np.zeros(len(self.movies), dtype=bool)
        for keys in self.search_keys:
            mask = np.ones(len(keys), dtype=bool)
            for word in q.split():
                mask &= keys.str.contains(word, regex=False).to_numpy()
            found |= mask
            starts_with |= keys.str.match(rf"(?:{ARTICLES} )?{q}").to_numpy()
        candidates = np.flatnonzero(found)
        starts = starts_with[candidates]
        n_ratings = self.movies["n_ratings"].to_numpy()[candidates]
        order = np.lexsort((-n_ratings, ~starts))
        return self.to_dicts(candidates[order][:limit])

    def popular(self, genre: str | None = None, limit: int = 24, offset: int = 0) -> dict:
        order = self.popularity_order
        if genre:
            if genre not in self.genre_names:
                raise KeyError(genre)
            has_genre = self.genre_matrix[:, self.genre_names.index(genre)] > 0
            order = order[has_genre[order]]
        return {"total": int(len(order)), "items": self.to_dicts(order[offset:offset + limit])}

    def get(self, movie_ids) -> list[dict]:
        return self.to_dicts([self.pos[m] for m in movie_ids])

    # --- Recommandations -----------------------------------------------------
    def unknown_ids(self, movie_ids) -> list[int]:
        return [m for m in movie_ids if m not in self.pos]

    def scores(self, movie_ids, criterion: str) -> np.ndarray:
        idx = [self.pos[m] for m in movie_ids]
        svd_sim = self.factors @ self.factors[idx].mean(axis=0)
        if criterion == "similar":
            return svd_sim
        if criterion == "genres":
            profile = self.genre_matrix[idx].sum(axis=0)
            norm = np.linalg.norm(profile)
            genre_sim = self.genre_matrix @ (profile / norm) if norm > 0 else np.zeros(len(self.pos))
            return genre_sim + GENRE_TIEBREAK * svd_sim
        if criterion == "popular":
            return self.movies["n_ratings"].to_numpy(dtype=float)
        raise ValueError(f"Critère inconnu : {criterion}")

    def recommend(self, movie_ids, criterion: str = "similar", limit: int = 10) -> list[dict]:
        scores = self.scores(movie_ids, criterion)
        scores[[self.pos[m] for m in movie_ids]] = -np.inf  # ne pas reproposer la sélection
        top = np.argsort(-scores, kind="stable")[:limit]
        return self.to_dicts(top, scores[top])


@lru_cache(maxsize=1)
def get_recommender() -> MovieRecommender:
    return MovieRecommender()
