import json
from urllib import request
from urllib.error import URLError

from agent.model_profiles import get_profile_api_key


def screen_with_model_profile(url: str, features: dict, rules: list[dict], reputation: dict, profile: dict) -> dict | None:
    if profile["provider"] == "mock":
        return None

    api_key = get_profile_api_key(profile)
    base_url = profile.get("base_url", "").rstrip("/")
    if not api_key or not base_url:
        return None

    payload = {
        "model": profile["model_id"],
        "temperature": 0.1,
        "max_tokens": 300,
        "messages": [
            {
                "role": "system",
                "content": (
                    "You are a URL security detection model. Return only JSON with keys: "
                    "initial_risk low|medium|high|review, confidence number 0-1, summary string. "
                    "Use rules and URL features as evidence. Do not reveal chain-of-thought."
                ),
            },
            {
                "role": "user",
                "content": json.dumps(
                    {
                        "url": url,
                        "features": features,
                        "knowledge_base": reputation,
                        "rule_signals": rules,
                    },
                    ensure_ascii=False,
                ),
            },
        ],
    }
    if profile["provider"] == "dashscope":
        payload["enable_thinking"] = False

    req = request.Request(
        f"{base_url}/chat/completions",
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
        parsed = _parse_model_json(content)
        initial_risk = parsed.get("initial_risk", "review")
        confidence = float(parsed.get("confidence", 0.72))
    except (KeyError, TypeError, ValueError, json.JSONDecodeError):
        return None

    if initial_risk not in {"low", "medium", "high", "review"}:
        initial_risk = "review"

    score_by_risk = {"low": 15, "review": 30, "medium": 50, "high": 80}
    return {
        "base_score": score_by_risk[initial_risk],
        "initial_risk": initial_risk,
        "confidence": max(0.0, min(0.98, confidence)),
        "signals": rules,
        "summary": parsed.get("summary", f"{profile['display_name']} screening completed."),
        "feature_count": len(features),
        "rule_count": len(rules),
        "model_provider": profile["provider"],
        "reviewer": f"{profile['provider']}:{profile['model_id']}",
        "selected_profile_id": profile["id"],
    }


def review_with_model_profile(url: str, screening: dict, reputation: dict, rules: list[dict], profile: dict) -> dict | None:
    if profile["provider"] == "mock":
        return None

    api_key = get_profile_api_key(profile)
    base_url = profile.get("base_url", "").rstrip("/")
    if not api_key or not base_url:
        return None

    payload = {
        "model": profile["model_id"],
        "temperature": 0.1,
        "max_tokens": 300,
        "messages": [
            {
                "role": "system",
                "content": (
                    "You are the review agent for a URL safety extension. Return only JSON with keys: "
                    "reviewed_risk low|medium|high|review, confidence number 0-1, adjustment string, "
                    "summary string. Use the initial result and evidence to verify or adjust the risk. "
                    "Do not reveal chain-of-thought."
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
    if profile["provider"] == "dashscope":
        payload["enable_thinking"] = False

    req = request.Request(
        f"{base_url}/chat/completions",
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
        parsed = _parse_model_json(content)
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
        "adjustment": parsed.get("adjustment", f"{profile['id']}_review"),
        "summary": parsed.get("summary", f"{profile['display_name']} review completed."),
        "reviewer": f"{profile['provider']}:{profile['model_id']}",
        "model_provider": profile["provider"],
        "selected_profile_id": profile["id"],
        "stage_name": f"{profile['display_name']} Agent",
    }


def _parse_model_json(content: str) -> dict:
    text = content.strip()
    if text.startswith("```"):
        lines = text.splitlines()
        if lines and lines[0].startswith("```"):
            lines = lines[1:]
        if lines and lines[-1].strip() == "```":
            lines = lines[:-1]
        text = "\n".join(lines).strip()
    return json.loads(text)
