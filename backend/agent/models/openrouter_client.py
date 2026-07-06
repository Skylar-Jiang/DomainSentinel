import json
import os
from urllib import request
from urllib.error import URLError


OPENROUTER_MODEL = os.environ.get("OPENROUTER_MODEL", "bytedance-seed/seed-2.0-lite")
OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions"


def review_with_openrouter(url: str, screening: dict, reputation: dict, rules: list[dict]) -> dict | None:
    api_key = os.environ.get("OPENROUTER_API_KEY")
    if not api_key:
        return None

    payload = {
        "model": os.environ.get("OPENROUTER_MODEL", OPENROUTER_MODEL),
        "temperature": 0.1,
        "max_tokens": 300,
        "messages": [
            {
                "role": "system",
                "content": (
                    "You are the review agent for a URL safety demo. Return only JSON with keys: "
                    "reviewed_risk low|medium|high|review, confidence number 0-1, adjustment string, "
                    "summary string. Do not include chain-of-thought."
                ),
            },
            {
                "role": "user",
                "content": json.dumps(
                    {
                        "url": url,
                        "initial_screening": screening,
                        "knowledge_base": reputation,
                        "rule_signals": rules,
                    },
                    ensure_ascii=False,
                ),
            },
        ],
    }
    req = request.Request(
        OPENROUTER_URL,
        data=json.dumps(payload).encode("utf-8"),
        headers={
            "Authorization": f"Bearer {api_key}",
            "Content-Type": "application/json",
            "HTTP-Referer": "http://localhost:8000",
            "X-Title": "URL Sentinel",
        },
        method="POST",
    )

    try:
        with request.urlopen(req, timeout=20) as response:
            data = json.loads(response.read().decode("utf-8"))
    except (OSError, URLError, TimeoutError, json.JSONDecodeError):
        return None

    try:
        content = data["choices"][0]["message"]["content"]
        parsed = json.loads(content)
        reviewed_risk = parsed.get("reviewed_risk", screening["initial_risk"])
        confidence = float(parsed.get("confidence", screening["confidence"]))
    except (KeyError, TypeError, ValueError, json.JSONDecodeError):
        return None

    if reviewed_risk not in {"low", "medium", "high", "review"}:
        reviewed_risk = screening["initial_risk"]

    score_by_risk = {"low": 15, "review": 30, "medium": 50, "high": 85}
    return {
        "base_score": score_by_risk[reviewed_risk],
        "reviewed_risk": reviewed_risk,
        "confidence": max(0.0, min(0.98, confidence)),
        "adjustment": parsed.get("adjustment", "openrouter_review"),
        "summary": parsed.get("summary", "OpenRouter ByteDance Seed review completed."),
        "reviewer": f"openrouter:{os.environ.get('OPENROUTER_MODEL', OPENROUTER_MODEL)}",
        "model_provider": "openrouter",
    }
