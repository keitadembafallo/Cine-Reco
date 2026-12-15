"""Titres français des films, récupérés une seule fois sur Wikidata (gratuit, sans clé).

Chaque film de artifacts/movies.csv est retrouvé par son identifiant IMDb. Le résultat est
enregistré dans artifacts/titles_fr.csv (movieId, title_fr) et sert à la recherche de l'API.
Les films sans titre français sur Wikidata sont absents du fichier.

Usage (après src/build_index.py) :
    python -m src.french_titles
"""
import re
import time

import pandas as pd
import requests

from src.data import ARTIFACTS_DIR

SPARQL_URL = "https://query.wikidata.org/sparql"
HEADERS = {"User-Agent": "movie-title-lookup/0.1", "Accept": "application/sparql-results+json"}
BATCH_SIZE = 400
MAX_TRIES = 4


def fetch_batch(imdb_ids) -> dict[str, str]:
    """{'tt0068646': 'Le Parrain', ...} pour un lot d'identifiants IMDb."""
    values = " ".join(f'"{i}"' for i in imdb_ids)
    query = f"""
        SELECT ?imdb (MIN(?label) AS ?title) WHERE {{
          VALUES ?imdb {{ {values} }}
          ?film wdt:P345 ?imdb ; rdfs:label ?label .
          FILTER(LANG(?label) = "fr")
        }} GROUP BY ?imdb"""
    for attempt in range(1, MAX_TRIES + 1):
        try:
            resp = requests.post(SPARQL_URL, data={"query": query}, headers=HEADERS, timeout=90)
            resp.raise_for_status()
            return {b["imdb"]["value"]: b["title"]["value"] for b in resp.json()["results"]["bindings"]}
        except requests.RequestException:
            if attempt == MAX_TRIES:
                raise
            time.sleep(10 * attempt)  # service saturé : on patiente avant de réessayer


def clean_title(title: str) -> str:
    """Retire les précisions de type « (film, 1999) »."""
    return re.sub(r"\s*\((?:film|téléfilm|série)[^)]*\)\s*$", "", title).strip()


def main():
    movies = pd.read_csv(ARTIFACTS_DIR / "movies.csv", dtype={"imdbId": str})
    imdb = "tt" + movies["imdbId"]
    ids = imdb.dropna().unique()
    titles = {}
    for start in range(0, len(ids), BATCH_SIZE):
        titles.update(fetch_batch(ids[start:start + BATCH_SIZE]))
        print(f"{min(start + BATCH_SIZE, len(ids)):,} / {len(ids):,} films demandés, {len(titles):,} titres trouvés")
        time.sleep(1)

    result = pd.DataFrame({"movieId": movies["movieId"], "title_fr": imdb.map(titles)}).dropna()
    result["title_fr"] = result["title_fr"].map(clean_title)
    result.to_csv(ARTIFACTS_DIR / "titles_fr.csv", index=False)
    print(f"{len(result):,} titres français écrits dans {ARTIFACTS_DIR / 'titles_fr.csv'}")


if __name__ == "__main__":
    main()
