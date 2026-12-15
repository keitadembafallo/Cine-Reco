"""Trois recommandeurs volontairement simples, avec la même interface :

- fit(ratings)                       : apprend sur un DataFrame (userId, movieId, rating)
- predict(user_ids, movie_ids)       : prédit des notes (pour le RMSE)
- recommend(user_id, n)              : top-n films non vus par un utilisateur connu
- recommend_from_movies(movie_ids, n): top-n films pour un nouvel utilisateur
                                       qui indique seulement quelques films aimés

Les recommandations ne portent que sur les films ayant au moins `min_ratings`
notes dans les données d'entraînement (évite les films vus par une seule personne).
"""
import numpy as np
import pandas as pd
from scipy.sparse import csr_matrix
from sklearn.decomposition import TruncatedSVD

RATING_MIN, RATING_MAX = 0.5, 5.0


class _Base:
    """Gestion commune des index utilisateurs / films et du top-n."""

    def __init__(self, min_ratings: int = 10):
        self.min_ratings = min_ratings

    def _index(self, ratings: pd.DataFrame):
        self.users = np.sort(ratings["userId"].unique())
        self.movies = np.sort(ratings["movieId"].unique())
        self.user_pos = {u: i for i, u in enumerate(self.users)}
        self.movie_pos = {m: i for i, m in enumerate(self.movies)}
        self.global_mean = ratings["rating"].mean()
        self.movie_count = (
            ratings.groupby("movieId").size().reindex(self.movies, fill_value=0).to_numpy()
        )
        self.seen = ratings.groupby("userId")["movieId"].apply(set).to_dict()

    def _top_n(self, scores: np.ndarray, exclude, n: int) -> list:
        scores = scores.astype(float).copy()
        scores[self.movie_count < self.min_ratings] = -np.inf
        for m in exclude:
            if m in self.movie_pos:
                scores[self.movie_pos[m]] = -np.inf
        top = np.argsort(-scores)[:n]
        return [int(self.movies[i]) for i in top if np.isfinite(scores[i])]

    def recommend(self, user_id, n: int = 10) -> list:
        return self._top_n(self._user_scores(user_id), self.seen.get(user_id, set()), n)


class PopularityRecommender(_Base):
    """Base de référence : on recommande les films les plus notés.

    Pour le RMSE, on prédit la moyenne du film, lissée vers la moyenne globale
    (moyenne bayésienne) pour ne pas faire confiance aux films peu notés.
    """

    def __init__(self, min_ratings: int = 10, damping: float = 10.0):
        super().__init__(min_ratings)
        self.damping = damping

    def fit(self, ratings: pd.DataFrame):
        self._index(ratings)
        sums = ratings.groupby("movieId")["rating"].sum().reindex(self.movies).to_numpy()
        self.movie_mean = (sums + self.damping * self.global_mean) / (self.movie_count + self.damping)
        return self

    def predict(self, user_ids, movie_ids) -> np.ndarray:
        pos = [self.movie_pos.get(m) for m in movie_ids]
        return np.array([self.movie_mean[p] if p is not None else self.global_mean for p in pos])

    def _user_scores(self, user_id) -> np.ndarray:
        return self.movie_count

    def recommend_from_movies(self, movie_ids, n: int = 10) -> list:
        return self._top_n(self.movie_count, movie_ids, n)


class SVDRecommender(_Base):
    """Filtrage collaboratif par factorisation (TruncatedSVD de scikit-learn).

    La matrice utilisateurs x films est centrée par la moyenne de chaque
    utilisateur (les cases vides valent 0, i.e. « note moyenne »), puis
    approchée par k facteurs latents. Note prédite = moyenne utilisateur + reconstruction.
    """

    def __init__(self, n_factors: int = 20, min_ratings: int = 10, random_state: int = 42):
        super().__init__(min_ratings)
        self.n_factors = n_factors
        self.random_state = random_state

    def fit(self, ratings: pd.DataFrame):
        self._index(ratings)
        self.user_mean = ratings.groupby("userId")["rating"].mean().reindex(self.users).to_numpy()
        rows = ratings["userId"].map(self.user_pos).to_numpy()
        cols = ratings["movieId"].map(self.movie_pos).to_numpy()
        centered = ratings["rating"].to_numpy() - self.user_mean[rows]
        matrix = csr_matrix((centered, (rows, cols)), shape=(len(self.users), len(self.movies)))
        svd = TruncatedSVD(n_components=self.n_factors, random_state=self.random_state)
        self.user_factors = svd.fit_transform(matrix)  # U * Sigma
        self.movie_factors = svd.components_.T         # V
        return self

    def predict(self, user_ids, movie_ids) -> np.ndarray:
        preds = np.full(len(user_ids), self.global_mean)
        for k, (u, m) in enumerate(zip(user_ids, movie_ids)):
            ui, mi = self.user_pos.get(u), self.movie_pos.get(m)
            if ui is None:
                continue
            preds[k] = self.user_mean[ui]
            if mi is not None:
                preds[k] += self.user_factors[ui] @ self.movie_factors[mi]
        return np.clip(preds, RATING_MIN, RATING_MAX)

    def _user_scores(self, user_id) -> np.ndarray:
        ui = self.user_pos[user_id]
        return self.user_mean[ui] + self.movie_factors @ self.user_factors[ui]

    def recommend_from_movies(self, movie_ids, n: int = 10) -> list:
        # « Fold-in » : un nouvel utilisateur qui aime ces films est projeté dans
        # l'espace latent (somme des vecteurs des films aimés).
        idx = [self.movie_pos[m] for m in movie_ids if m in self.movie_pos]
        if not idx:
            return []
        user_vec = self.movie_factors[idx].sum(axis=0)
        return self._top_n(self.movie_factors @ user_vec, movie_ids, n)


class GenreContentRecommender(_Base):
    """Recommandation par contenu sur les genres.

    Chaque film est un vecteur binaire de genres (normalisé). La similarité entre
    deux films est le cosinus de leurs vecteurs. La note prédite pour (u, i) est
    la moyenne de u plus la moyenne de ses écarts à sa moyenne sur les films
    qu'il a notés, pondérée par la similarité de genres avec i (KNN par contenu,
    calculé en une seule opération matricielle grâce au profil de l'utilisateur).
    """

    def __init__(self, movies: pd.DataFrame, min_ratings: int = 10, shrinkage: float = 1.0):
        super().__init__(min_ratings)
        self.movies_df = movies
        self.shrinkage = shrinkage

    def fit(self, ratings: pd.DataFrame):
        self._index(ratings)
        genres = (
            self.movies_df.set_index("movieId")["genres"]
            .reindex(self.movies)
            .str.get_dummies("|")
            .drop(columns="(no genres listed)", errors="ignore")
        )
        self.genre_names = list(genres.columns)
        g = genres.to_numpy(dtype=float)
        norms = np.linalg.norm(g, axis=1, keepdims=True)
        self.genre_matrix = np.divide(g, norms, out=np.zeros_like(g), where=norms > 0)

        self.user_mean = ratings.groupby("userId")["rating"].mean().reindex(self.users).to_numpy()
        rows = ratings["userId"].map(self.user_pos).to_numpy()
        cols = ratings["movieId"].map(self.movie_pos).to_numpy()
        dev = ratings["rating"].to_numpy() - self.user_mean[rows]
        shape = (len(self.users), len(self.movies))
        dev_matrix = csr_matrix((dev, (rows, cols)), shape=shape)
        seen_matrix = csr_matrix((np.ones_like(dev), (rows, cols)), shape=shape)
        # Profil de goûts (somme des écarts par genre) et « masse » de genres vue.
        self.profile = np.asarray(dev_matrix @ self.genre_matrix)
        self.mass = np.asarray(seen_matrix @ self.genre_matrix)
        return self

    def _scores(self, ui) -> np.ndarray:
        num = self.genre_matrix @ self.profile[ui]
        den = self.genre_matrix @ self.mass[ui] + self.shrinkage
        return self.user_mean[ui] + num / den

    def predict(self, user_ids, movie_ids) -> np.ndarray:
        preds = np.full(len(user_ids), self.global_mean)
        for k, (u, m) in enumerate(zip(user_ids, movie_ids)):
            ui, mi = self.user_pos.get(u), self.movie_pos.get(m)
            if ui is None:
                continue
            preds[k] = self.user_mean[ui]
            if mi is not None:
                g = self.genre_matrix[mi]
                preds[k] += (g @ self.profile[ui]) / (g @ self.mass[ui] + self.shrinkage)
        return np.clip(preds, RATING_MIN, RATING_MAX)

    def _user_scores(self, user_id) -> np.ndarray:
        return self._scores(self.user_pos[user_id])

    def recommend_from_movies(self, movie_ids, n: int = 10) -> list:
        idx = [self.movie_pos[m] for m in movie_ids if m in self.movie_pos]
        if not idx:
            return []
        profile = self.genre_matrix[idx].sum(axis=0)
        sim = self.genre_matrix @ (profile / np.linalg.norm(profile))
        # À similarité égale, on départage par popularité.
        return self._top_n(sim + 1e-6 * np.log1p(self.movie_count), movie_ids, n)
