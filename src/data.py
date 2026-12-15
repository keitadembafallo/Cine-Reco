"""Téléchargement et chargement des jeux de données MovieLens (GroupLens).

- ml-latest-small : 100 000 notes, utilisé par le notebook et la comparaison des modèles (src/evaluate.py).
- ml-32m          : 32 millions de notes, utilisé par l'API (voir src/build_index.py).

Usage :
    python -m src.data                 # télécharge ml-latest-small dans data/
    python -m src.data ml-32m          # télécharge ml-32m dans data/ (~240 Mo)
"""
from pathlib import Path
import sys
import zipfile

import pandas as pd
import requests

SMALL, LARGE = "ml-latest-small", "ml-32m"
BASE_URL = "https://files.grouplens.org/datasets/movielens"
ROOT = Path(__file__).resolve().parents[1]
DATA_DIR = ROOT / "data"
DATASET_DIR = DATA_DIR / SMALL
ARTIFACTS_DIR = ROOT / "artifacts"  # fichiers précalculés pour l'API
FILES = ["ratings.csv", "movies.csv", "tags.csv", "links.csv"]


def dataset_dir(dataset: str = SMALL) -> Path:
    return DATA_DIR / dataset


def download_data(dataset: str = SMALL, force: bool = False) -> Path:
    """Télécharge et extrait le zip GroupLens dans data/<dataset>/ (sauf s'il est déjà là)."""
    target_dir = dataset_dir(dataset)
    if all((target_dir / f).exists() for f in FILES) and not force:
        print(f"Données déjà présentes dans {target_dir}")
        return target_dir

    DATA_DIR.mkdir(parents=True, exist_ok=True)
    url = f"{BASE_URL}/{dataset}.zip"
    zip_path = DATA_DIR / f"{dataset}.zip"
    print(f"Téléchargement de {url} ...")
    # Écriture en flux sur le disque : le zip de ml-32m ne passe pas en mémoire d'un coup.
    with requests.get(url, stream=True, timeout=60) as resp:
        resp.raise_for_status()
        with open(zip_path, "wb") as f:
            for chunk in resp.iter_content(chunk_size=1 << 20):
                f.write(chunk)

    with zipfile.ZipFile(zip_path) as zf:
        # On n'extrait que les fichiers CSV attendus (et README), rien d'autre.
        for name in FILES + ["README.txt"]:
            target = target_dir / name
            target.parent.mkdir(parents=True, exist_ok=True)
            with zf.open(f"{dataset}/{name}") as src, open(target, "wb") as dst:
                while chunk := src.read(1 << 20):
                    dst.write(chunk)
    zip_path.unlink()
    print(f"Données extraites dans {target_dir}")
    return target_dir


def load_movies(dataset: str = SMALL) -> pd.DataFrame:
    """Films avec titre, année extraite du titre et liste des genres."""
    movies = pd.read_csv(dataset_dir(dataset) / "movies.csv")
    movies["year"] = movies["title"].str.extract(r"\((\d{4})\)\s*$")[0].astype("Int64")
    movies["genre_list"] = movies["genres"].str.split("|")
    return movies


def load_ratings(dataset: str = SMALL) -> pd.DataFrame:
    """Notes (userId, movieId, rating, timestamp converti en datetime)."""
    ratings = pd.read_csv(dataset_dir(dataset) / "ratings.csv")
    ratings["datetime"] = pd.to_datetime(ratings["timestamp"], unit="s")
    return ratings


def load_data(dataset: str = SMALL):
    """Télécharge si nécessaire puis renvoie (ratings, movies).

    À réserver à ml-latest-small : pour ml-32m, src/build_index.py lit les notes
    de façon plus économe en mémoire."""
    download_data(dataset)
    return load_ratings(dataset), load_movies(dataset)


if __name__ == "__main__":
    name = sys.argv[1] if len(sys.argv) > 1 else SMALL
    download_data(name)
    if name == SMALL:
        ratings, movies = load_data()
        print(f"{len(ratings):,} notes, {ratings.userId.nunique()} utilisateurs, {len(movies):,} films")
