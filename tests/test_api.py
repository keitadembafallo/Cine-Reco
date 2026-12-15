"""Tests des routes de l'API (nécessitent artifacts/, créé par `python -m src.build_index`).

Lancer :  python -m pytest
"""
import pytest
from fastapi.testclient import TestClient

from src.api import app
from src.recommender import get_recommender

TOY_STORY, TOY_STORY_2, GODFATHER = 1, 3114, 858


@pytest.fixture(scope="module")
def client():
    with TestClient(app) as c:
        yield c


def test_health(client):
    r = client.get("/api/health")
    assert r.status_code == 200
    assert r.json()["movies"] > 10_000


def test_criteria(client):
    ids = [c["id"] for c in client.get("/api/criteria").json()]
    assert ids == ["similar", "genres", "popular"]


def test_genres(client):
    genres = client.get("/api/genres").json()
    names = [g["name"] for g in genres]
    assert "Comedy" in names and "Animation" in names
    assert genres[0]["count"] >= genres[-1]["count"]  # triés du plus fréquent au moins fréquent


def test_search_readable_title_and_ranking(client):
    results = client.get("/api/movies/search", params={"q": "matrix"}).json()
    assert results[0]["title"] == "The Matrix"
    assert results[0]["year"] == 1999
    assert set(results[0]) >= {"id", "title", "year", "genres", "n_ratings", "mean_rating", "imdb_id", "tmdb_id"}


def test_search_is_accent_and_case_insensitive(client):
    titles = [m["title"] for m in client.get("/api/movies/search", params={"q": "AMÉLIE"}).json()]
    assert any(t.startswith("Amelie") for t in titles)


def test_search_partial_words(client):
    titles = [m["title"] for m in client.get("/api/movies/search", params={"q": "lord ring", "limit": 3}).json()]
    assert len(titles) == 3 and all("Lord of the Rings" in t for t in titles)


@pytest.mark.parametrize("query", ["Le Parrain", "parrain", "The Godfather"])
def test_search_in_french_and_english(client, query):
    movies = client.get("/api/movies/search", params={"q": query}).json()
    assert movies[0]["id"] == GODFATHER
    assert (movies[0]["title"], movies[0]["title_fr"]) == ("The Godfather", "Le Parrain")


def test_search_has_no_duplicates(client):
    ids = [m["id"] for m in client.get("/api/movies/search", params={"q": "star wars", "limit": 50}).json()]
    assert len(ids) == len(set(ids))


def test_search_ligatures_and_apostrophes(client):
    def search(q):
        return [m["id"] for m in client.get("/api/movies/search", params={"q": q}).json()]

    assert search("sœur") == search("soeur") != []
    assert search("l’empire contre") == search("l'empire contre") != []


def test_search_no_result_and_validation(client):
    assert client.get("/api/movies/search", params={"q": "zzzzqqq"}).json() == []
    assert client.get("/api/movies/search", params={"q": ""}).status_code == 422


def test_popular_with_pagination(client):
    page1 = client.get("/api/movies/popular", params={"limit": 5}).json()
    page2 = client.get("/api/movies/popular", params={"limit": 5, "offset": 5}).json()
    assert page1["total"] > 10_000 and len(page1["items"]) == 5
    counts = [m["n_ratings"] for m in page1["items"] + page2["items"]]
    assert counts == sorted(counts, reverse=True)


def test_popular_by_genre(client):
    page = client.get("/api/movies/popular", params={"genre": "Horror", "limit": 10}).json()
    assert all("Horror" in m["genres"] for m in page["items"])
    assert client.get("/api/movies/popular", params={"genre": "Nope"}).status_code == 404


def test_recent_movies_have_lower_threshold():
    movies = get_recommender().movies
    recent = movies["year"].ge(2020).fillna(False)
    assert movies.loc[recent, "n_ratings"].min() >= 30
    assert (movies.loc[recent, "n_ratings"] < 100).any()
    assert movies.loc[~recent, "n_ratings"].min() >= 100


def test_get_movies_by_ids(client):
    movies = client.get("/api/movies", params={"ids": [TOY_STORY, GODFATHER]}).json()
    assert [m["title"] for m in movies] == ["Toy Story", "The Godfather"]
    assert client.get("/api/movies", params={"ids": [999999999]}).status_code == 404


@pytest.mark.parametrize("criterion", ["similar", "genres", "popular"])
def test_recommendations_each_criterion(client, criterion):
    r = client.post("/api/recommendations", json={"movie_ids": [TOY_STORY], "criterion": criterion})
    assert r.status_code == 200
    items = r.json()["items"]
    assert len(items) == 10
    assert TOY_STORY not in [m["id"] for m in items]  # la sélection n'est pas reproposée
    assert len({m["id"] for m in items}) == 10


def test_recommendations_are_relevant(client):
    items = client.post("/api/recommendations", json={"movie_ids": [TOY_STORY], "criterion": "similar"}).json()["items"]
    assert TOY_STORY_2 in [m["id"] for m in items[:3]]
    items = client.post("/api/recommendations", json={"movie_ids": [TOY_STORY], "criterion": "genres"}).json()["items"]
    assert all("Animation" in m["genres"] for m in items[:5])


def test_recommendations_validation(client):
    assert client.post("/api/recommendations", json={"movie_ids": []}).status_code == 422
    assert client.post("/api/recommendations", json={"movie_ids": [1], "criterion": "bad"}).status_code == 422
    assert client.post("/api/recommendations", json={"movie_ids": [1, 999999999]}).status_code == 404
    r = client.post("/api/recommendations", json={"movie_ids": [1, 1], "limit": 3})
    assert r.status_code == 200 and len(r.json()["items"]) == 3


def test_cors_for_local_front(client):
    r = client.options(
        "/api/recommendations",
        headers={"Origin": "http://localhost:5173", "Access-Control-Request-Method": "POST"},
    )
    assert r.headers["access-control-allow-origin"] == "http://localhost:5173"
