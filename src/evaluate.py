"""Compare les trois modèles avec RMSE et précision@10 sur un découpage train/test.

Usage :
    python -m src.evaluate
"""
import numpy as np
import pandas as pd
from sklearn.model_selection import train_test_split

from src.data import ROOT, load_data
from src.models import GenreContentRecommender, PopularityRecommender, SVDRecommender

RESULTS_DIR = ROOT / "results"
K = 10
RELEVANT_THRESHOLD = 4.0  # un film du test est « pertinent » si noté >= 4


def split(ratings: pd.DataFrame, test_size: float = 0.2, seed: int = 42):
    """Découpage aléatoire 80/20 stratifié par utilisateur : chaque utilisateur
    garde ~80 % de ses notes en train et ~20 % en test."""
    return train_test_split(ratings, test_size=test_size, random_state=seed, stratify=ratings["userId"])


def rmse(model, test: pd.DataFrame) -> float:
    preds = model.predict(test["userId"].to_numpy(), test["movieId"].to_numpy())
    return float(np.sqrt(np.mean((preds - test["rating"].to_numpy()) ** 2)))


def precision_at_k(model, test: pd.DataFrame, k: int = K) -> float:
    """Pour chaque utilisateur ayant au moins un film pertinent en test :
    part de ses k recommandations (films non vus en train) qui sont pertinentes."""
    relevant = test[test["rating"] >= RELEVANT_THRESHOLD].groupby("userId")["movieId"].apply(set)
    scores = [len(set(model.recommend(u, k)) & rel) / k for u, rel in relevant.items()]
    return float(np.mean(scores))


def coverage(model, users, k: int = K) -> float:
    """Part des films du catalogue (filtré) recommandés au moins une fois."""
    recommended = set()
    for u in users:
        recommended.update(model.recommend(u, k))
    return len(recommended) / int((model.movie_count >= model.min_ratings).sum())


def build_models(movies: pd.DataFrame, min_ratings: int = 10) -> dict:
    return {
        "Popularité": PopularityRecommender(min_ratings=min_ratings),
        "SVD (filtrage collaboratif)": SVDRecommender(n_factors=20, min_ratings=min_ratings),
        "Contenu (genres)": GenreContentRecommender(movies, min_ratings=min_ratings),
    }


def main():
    ratings, movies = load_data()
    train, test = split(ratings)
    print(f"Train : {len(train):,} notes | Test : {len(test):,} notes")

    rows = []
    for name, model in build_models(movies).items():
        model.fit(train)
        rows.append({
            "modèle": name,
            "RMSE": rmse(model, test),
            f"précision@{K}": precision_at_k(model, test),
            "couverture": coverage(model, test["userId"].unique()),
        })
    # Référence triviale pour situer le RMSE : prédire la moyenne globale.
    baseline = float(np.sqrt(np.mean((train["rating"].mean() - test["rating"]) ** 2)))
    rows.append({"modèle": "Moyenne globale (référence)", "RMSE": baseline})

    results = pd.DataFrame(rows).round(4)
    RESULTS_DIR.mkdir(exist_ok=True)
    results.to_csv(RESULTS_DIR / "metrics.csv", index=False)
    print(results.to_string(index=False))
    print(f"\nRésultats enregistrés dans {RESULTS_DIR / 'metrics.csv'}")


if __name__ == "__main__":
    main()
