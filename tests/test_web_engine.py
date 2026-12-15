"""Vérifie que le moteur du site publié (frontend/src/engine.js) répond comme celui de l'API.

Nécessite Node.js et les fichiers créés par `python -m src.export_web`.
"""
import json
import shutil
import subprocess

import numpy as np
import pytest

from src.data import ROOT
from src.recommender import get_recommender

pytestmark = pytest.mark.skipif(shutil.which("node") is None, reason="Node.js absent")

QUERIES = ["matrix", "Le Parrain", "parrain", "AMÉLIE", "sœur", "l’empire contre", "lord ring", "la", "8 1/2", "zzzzqqq", "!"]
SCRIPT = """
import { readFileSync } from 'node:fs'
import { createEngine } from './frontend/src/engine.js'
const read = (name) => readFileSync(`frontend/public/data/${name}`)
const bytes = read('factors.bin')
const engine = createEngine(JSON.parse(read('movies.json')))
engine.setFactors(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length))
const { queries, selections } = JSON.parse(readFileSync(0))
console.log(JSON.stringify({
  genres: engine.genres(),
  popular: [engine.popular({ limit: 30 }), engine.popular({ genre: 'Horror', offset: 24, limit: 24 })],
  search: queries.map((q) => engine.search(q, 20)),
  recommend: selections.map((ids) => ['similar', 'genres', 'popular'].map((c) => engine.recommend(ids, c).items.map((m) => m.id))),
}))
"""


@pytest.fixture(scope="module")
def selections():
    rec, rng = get_recommender(), np.random.default_rng(0)
    ids = rec.movies["movieId"].to_numpy()[rec.popularity_order[:3000]]
    return [rng.choice(ids, rng.integers(1, 6), replace=False).tolist() for _ in range(200)]


@pytest.fixture(scope="module")
def web(selections):
    result = subprocess.run(
        ["node", "--input-type=module", "-e", SCRIPT],
        input=json.dumps({"queries": QUERIES, "selections": selections}),
        capture_output=True, text=True, encoding="utf-8", cwd=ROOT, check=True,
    )
    return json.loads(result.stdout)


def test_same_catalog(web):
    rec = get_recommender()
    assert web["genres"] == rec.genres()
    assert web["popular"] == [rec.popular(limit=30), rec.popular("Horror", limit=24, offset=24)]


def test_same_search(web):
    rec = get_recommender()
    assert web["search"] == [rec.search(q, 20) for q in QUERIES]


def test_same_recommendations(web, selections):
    """Les vecteurs arrondis peuvent échanger deux films presque à égalité : on tolère 1 % d'écart."""
    rec = get_recommender()
    for c, criterion in enumerate(["similar", "genres", "popular"]):
        expected = [[m["id"] for m in rec.recommend(ids, criterion)] for ids in selections]
        shared = [len(set(a[c]) & set(b)) / 10 for a, b in zip(web["recommend"], expected)]
        assert np.mean(shared) >= 0.99, criterion
        assert np.mean([a[c] == b for a, b in zip(web["recommend"], expected)]) >= 0.95, criterion
