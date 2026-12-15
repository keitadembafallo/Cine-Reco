"""API de recommandation de films (FastAPI).

Lancer :  uvicorn src.api:app --reload
Documentation interactive : http://localhost:8000/docs
"""
from contextlib import asynccontextmanager
from typing import Literal

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from src.recommender import CRITERIA, get_recommender


@asynccontextmanager
async def lifespan(app: FastAPI):
    get_recommender()  # charge les fichiers précalculés une seule fois, au démarrage
    yield


app = FastAPI(title="Recommandation de films", version="1.0", lifespan=lifespan)

# Front local (serveur de dev Vite et `vite preview`)
app.add_middleware(
    CORSMiddleware,
    allow_origins=[f"http://{host}:{port}" for host in ("localhost", "127.0.0.1") for port in (5173, 4173)],
    allow_methods=["GET", "POST"],
    allow_headers=["*"],
)


class Movie(BaseModel):
    id: int
    title: str
    title_fr: str | None
    year: int | None
    genres: list[str]
    n_ratings: int
    mean_rating: float
    imdb_id: str | None
    tmdb_id: int | None


class ScoredMovie(Movie):
    score: float


class MoviePage(BaseModel):
    total: int
    items: list[Movie]


class Genre(BaseModel):
    name: str
    count: int


class Criterion(BaseModel):
    id: str
    label: str
    description: str


class RecommendationRequest(BaseModel):
    movie_ids: list[int] = Field(min_length=1, max_length=50, description="Films aimés (identifiants MovieLens)")
    criterion: Literal["similar", "genres", "popular"] = "similar"
    limit: int = Field(10, ge=1, le=50)


class RecommendationResponse(BaseModel):
    criterion: str
    items: list[ScoredMovie]


@app.get("/api/health")
def health():
    return {"status": "ok", "movies": len(get_recommender().movies)}


@app.get("/api/criteria", response_model=list[Criterion])
def criteria():
    return [{"id": key, **value} for key, value in CRITERIA.items()]


@app.get("/api/genres", response_model=list[Genre])
def genres():
    return get_recommender().genres()


@app.get("/api/movies/search", response_model=list[Movie])
def search_movies(q: str = Query(..., min_length=1, max_length=100), limit: int = Query(10, ge=1, le=50)):
    return get_recommender().search(q, limit)


@app.get("/api/movies/popular", response_model=MoviePage)
def popular_movies(
    genre: str | None = None,
    limit: int = Query(24, ge=1, le=100),
    offset: int = Query(0, ge=0),
):
    try:
        return get_recommender().popular(genre, limit, offset)
    except KeyError:
        raise HTTPException(404, f"Genre inconnu : {genre}")


@app.get("/api/movies", response_model=list[Movie])
def get_movies(ids: list[int] = Query(..., max_length=100)):
    """Détails de films à partir de leurs identifiants (ex. pour restaurer une sélection)."""
    rec = get_recommender()
    unknown = rec.unknown_ids(ids)
    if unknown:
        raise HTTPException(404, f"Films inconnus : {unknown}")
    return rec.get(ids)


@app.post("/api/recommendations", response_model=RecommendationResponse)
def recommendations(req: RecommendationRequest):
    rec = get_recommender()
    movie_ids = list(dict.fromkeys(req.movie_ids))  # sans doublons, ordre conservé
    unknown = rec.unknown_ids(movie_ids)
    if unknown:
        raise HTTPException(404, f"Films inconnus : {unknown}")
    return {"criterion": req.criterion, "items": rec.recommend(movie_ids, req.criterion, req.limit)}
