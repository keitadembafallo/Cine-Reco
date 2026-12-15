"""Exporte les données du moteur pour la version en ligne, qui tourne sans API.

Le site publié calcule les recommandations dans le navigateur (frontend/src/engine.js), à partir de :
- movies.json : catalogue, une liste par colonne ;
- factors.bin : vecteurs SVD des films, en entiers 16 bits (deux fois plus légers, classements presque identiques).

Usage (après src/build_index.py et src/french_titles.py) :
    python -m src.export_web
"""
import json

import numpy as np

from src.data import ROOT
from src.recommender import MovieRecommender

WEB_DATA_DIR = ROOT / "frontend" / "public" / "data"


def main():
    rec = MovieRecommender()
    movies = rec.to_dicts(range(len(rec.movies)))
    columns = {key: [m[key] for m in movies] for key in movies[0]}
    genre_names = rec.genre_names  # genres remplacés par leur position dans cette liste
    columns["genres"] = [[genre_names.index(g) for g in genres] for genres in columns["genres"]]

    WEB_DATA_DIR.mkdir(parents=True, exist_ok=True)
    data = {"genre_names": genre_names, "n_factors": rec.factors.shape[1], "columns": columns}
    (WEB_DATA_DIR / "movies.json").write_text(
        json.dumps(data, ensure_ascii=False, separators=(",", ":")), encoding="utf-8"
    )
    # L'échelle n'a pas besoin d'être enregistrée : le moteur renormalise chaque vecteur.
    scaled = np.round(rec.factors * (32767 / np.abs(rec.factors).max()))
    (WEB_DATA_DIR / "factors.bin").write_bytes(scaled.astype("<i2").tobytes())

    for path in sorted(WEB_DATA_DIR.iterdir()):
        print(f"{path.name} : {path.stat().st_size / 1e6:.1f} Mo")


if __name__ == "__main__":
    main()
