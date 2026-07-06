import json
import os
from urllib import request
from urllib.error import URLError


DASHSCOPE_URL = "https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions"
DEFAULT_DASHSCOPE_MODEL = "qwen3-8b-aa71ccebf78c"


def screen_with_dashscope_qwen(url: str, features: dict, rules: list[dict], reputation: dict) -> dict | None:
    api_key = os.environ.get("DASHSCOPE_API_KEY")
    if not api_key:
        return None

    model_id = os.environ.get("DASHSCOPE_MODEL_ID", DEFAULT_DASHSCOPE_MODEL)
    payload = {
        "model": model_id,
        "temperature": 0.1,
        "max_tokens": 300,
        "enable_thinking": False,
        "messages": [
            {
                "role": "system",
                "content": (
                    "You are Qwen initial screening agent for a URL security extension. "
                    "Return only JSON with keys: initial_risk low|medium|high|review, "
                    "confidence number 0-1, summary string. Do not reveal chain-of-thought."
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
    req = request.Request(
        DASHSCOPE_URL,
        data=json.dumps(payload).encode("utf-8"),
        headers={
            "Authorization": f"Bearer {api_key}",
            "Content-Type": "application/json",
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
        "summary": parsed.get("summary", "DashScope Qwen initial screening completed."),
        "feature_count": len(features),
        "rule_count": len(rules),
        "model_provider": "dashscope_qwen",
        "reviewer": f"dashscope:{model_id}",
    }
