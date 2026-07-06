import os
from pathlib import Path

from env_loader import load_local_env
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field, HttpUrl

if os.environ.get("URL_SENTINEL_LOAD_ENV_FILE") == "1":
    load_local_env(Path(__file__).resolve().parent / ".env.local")

from agent.model_profiles import get_public_model_profiles
from agent.orchestrator import analyze_url


app = FastAPI(title="URL Sentinel Risk Analysis Backend", version="0.1.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


class DetectRequest(BaseModel):
    url: HttpUrl
    demo_mode: bool = Field(default=False)
    model_profile_id: str | None = Field(default=None)
    screening_model_id: str | None = Field(default=None)
    review_model_id: str | None = Field(default=None)


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok", "service": "url-sentinel-backend"}


@app.get("/model-profiles")
def model_profiles() -> dict:
    return get_public_model_profiles()


@app.post("/detect")
def detect(payload: DetectRequest) -> dict:
    return analyze_url(
        str(payload.url),
        demo_mode=payload.demo_mode,
        model_profile_id=payload.model_profile_id,
        screening_model_id=payload.screening_model_id,
        review_model_id=payload.review_model_id,
    )


@app.post("/demo-detect")
def demo_detect(payload: DetectRequest) -> dict:
    return analyze_url(
        str(payload.url),
        demo_mode=True,
        model_profile_id=payload.model_profile_id,
        screening_model_id=payload.screening_model_id,
        review_model_id=payload.review_model_id,
    )
