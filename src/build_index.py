"""Précalcul des fichiers utilisés par l'API, à partir de MovieLens 32M.

1. garde les films ayant au moins MIN_RATINGS notes (MIN_RATINGS_RECENT pour les films récents,
   qui ont eu moins de temps pour être notés) ;
2. factorise la matrice utilisateurs x films (centrée par utilisateur) avec TruncatedSVD ;
3. enregistre dans artifacts/ :
   - movies.csv        : catalogue filtré (titre lisible, année, genres, nb de notes, note moyenne, ids IMDb/TMDB)
   - item_factors.npy  : un vecteur latent normalisé par film (même ordre que movies.csv)

Usage :
    python -m src.build_index        # télécharge ml-32m si besoin (~240 Mo), puis ~2-3 min de calcul
"""
import re
import time

import numpy as np
import pandas as pd
import pyarrow as pa
import pyarrow.csv as pc
from scipy.sparse import csr_matrix
from sklearn.decomposition import TruncatedSVD

from src.data import ARTIFACTS_DIR, LARGE, dataset_dir, download_data

MIN_RATINGS = 100
MIN_RATINGS_RECENT = 30  # seuil des films sortis à partir de RECENT_YEAR
RECENT_YEAR = 2020
N_FACTORS = 64
ARTICLES = r"The|A|An|Les|La|Le|L'|Il|El|Der|Die|Das|Los|Las|Lo|Os|As|Une|Un"


def read_ratings(path) -> dict:
    """Lit uniquement userId, movieId, rating en types compacts (~400 Mo pour 32 M de notes)."""
    table = pc.read_csv(
        path,
        convert_options=pc.ConvertOptions(
            include_columns=["userId", "movieId", "rating"],
            column_types={"userId": pa.int32(), "movieId": pa.int32(), "rating": pa.float32()},
        ),
    )
    return {name: table.column(name).to_numpy() for name in table.column_names}


def readable_title(title: str) -> str:
    """'Matrix, The (1999)' -> 'The Matrix' ; l'année est stockée à part."""
    title = re.sub(r"\s*\(\d{4}\)\s*$", "", title.strip())
    match = re.match(rf"^(.*?), ({ARTICLES})( \(.*\))?$", title)
    if match:
        base, article, rest = match.groups()
        sep = "" if article.endswith("'") else " "
        title = f"{article}{sep}{base}{rest or ''}"
    return title


def min_ratings(movie_ids) -> np.ndarray:
    """Nombre de notes exigé pour chaque film, selon son année de sortie."""
    titles = pd.read_csv(dataset_dir(LARGE) / "movies.csv").set_index("movieId")["title"]
    years = titles.str.extract(r"\((\d{4})\)\s*$")[0].astype(float).reindex(movie_ids)
    return np.where(years >= RECENT_YEAR, MIN_RATINGS_RECENT, MIN_RATINGS)


def build_catalog(movie_ids, counts, sums) -> pd.DataFrame:
    folder = dataset_dir(LARGE)
    movies = pd.read_csv(folder / "movies.csv").set_index("movieId")
    links = pd.read_csv(folder / "links.csv", dtype={"imdbId": str}).set_index("movieId")
    catalog = movies.loc[movie_ids].join(links)
    catalog["year"] = catalog["title"].str.extract(r"\((\d{4})\)\s*$")[0].astype("Int64")
    catalog["title"] = catalog["title"].map(readable_title)
    catalog["genres"] = catalog["genres"].replace("(no genres listed)", "")
    catalog["n_ratings"] = counts
    catalog["mean_rating"] = (sums / counts).round(3)
    catalog["tmdbId"] = catalog["tmdbId"].astype("Int64")
    return catalog.reset_index()[
        ["movieId", "title", "year", "genres", "n_ratings", "mean_rating", "imdbId", "tmdbId"]
    ]


def main():
    start = time.time()
    download_data(LARGE)
    r = read_ratings(dataset_dir(LARGE) / "ratings.csv")
    print(f"{len(r['rating']):,} notes lues ({time.time() - start:.0f} s)")

    # 1. Films assez notés
    movie_ids, movie_idx, counts = np.unique(r["movieId"], return_inverse=True, return_counts=True)
    keep_movie = counts >= min_ratings(movie_ids)
    keep = keep_movie[movie_idx]
    new_pos = np.cumsum(keep_movie) - 1  # position du film dans le catalogue filtré
    cols = new_pos[movie_idx[keep]].astype(np.int32)
    ratings = r["rating"][keep]
    _, rows = np.unique(r["userId"][keep], return_inverse=True)
    del r, movie_idx, keep
    n_users, n_movies = rows.max() + 1, int(keep_movie.sum())
    print(f"{n_movies:,} films avec au moins {MIN_RATINGS} notes ({MIN_RATINGS_RECENT} depuis {RECENT_YEAR}), {len(ratings):,} notes, {n_users:,} utilisateurs")

    # 2. Matrice centrée par utilisateur puis SVD tronquée
    user_mean = np.bincount(rows, weights=ratings) / np.bincount(rows)
    centered = (ratings - user_mean[rows]).astype(np.float32)
    matrix = csr_matrix((centered, (rows, cols)), shape=(n_users, n_movies))
    del centered, rows
    svd = TruncatedSVD(n_components=N_FACTORS, random_state=42)
    svd.fit(matrix)
    del matrix
    print(f"SVD {N_FACTORS} facteurs : {svd.explained_variance_ratio_.sum():.1%} de variance expliquée "
          f"({time.time() - start:.0f} s)")

    # Vecteur d'un film = V * Sigma, normalisé : le produit scalaire devient un cosinus.
    factors = svd.components_.T * svd.singular_values_
    factors /= np.linalg.norm(factors, axis=1, keepdims=True)

    # 3. Catalogue + sauvegarde
    sums = np.bincount(cols, weights=ratings, minlength=n_movies)
    catalog = build_catalog(movie_ids[keep_movie], counts[keep_movie], sums)
    ARTIFACTS_DIR.mkdir(exist_ok=True)
    catalog.to_csv(ARTIFACTS_DIR / "movies.csv", index=False)
    np.save(ARTIFACTS_DIR / "item_factors.npy", factors.astype(np.float32))
    print(f"Fichiers écrits dans {ARTIFACTS_DIR} ({time.time() - start:.0f} s)")


if __name__ == "__main__":
    main()
