from agent.model_profiles import RECOMMENDED_REVIEW_MODEL_ID, resolve_model_pair
from agent.models.openai_compatible_client import review_with_model_profile
from agent.models.openrouter_client import review_with_openrouter


def run_review(url: str, screening: dict, reputation: dict, rules: list[dict], demo_mode: bool = False, review_model: dict | None = None) -> dict:
    if review_model is None:
        _, review_model, _ = resolve_model_pair()

    if not demo_mode and not reputation["known_benign"]:
        if review_model["id"] == RECOMMENDED_REVIEW_MODEL_ID:
            openrouter_review = review_with_openrouter(url, screening, reputation, rules)
            if openrouter_review:
                openrouter_review["selected_profile_id"] = review_model["id"]
                openrouter_review["stage_name"] = "ByteDance Seed 复核 Agent"
                return openrouter_review

        model_review = review_with_model_profile(url, screening, reputation, rules, review_model)
        if model_review:
            return model_review

    score = screening["base_score"]
    high_signal = any(rule["severity"] == "high" for rule in rules)
    adjustment = "none"

    if reputation["known_benign"] and not high_signal:
        score = max(0, score - 15)
        adjustment = "down"
    elif high_signal or len(rules) >= 3:
        score = min(100, score + 25)
        adjustment = "up"

    if demo_mode:
        score = max(score, 85)
        adjustment = "demo_preset"

    if score >= 70:
        reviewed_risk = "high"
    elif score >= 35:
        reviewed_risk = "medium"
    elif not rules and not reputation["known_benign"]:
        reviewed_risk = "review"
    else:
        reviewed_risk = "low"

    summary = "Review adjusted the initial result using trust signals and high-risk rule evidence."

    return {
        "base_score": score,
        "reviewed_risk": reviewed_risk,
        "confidence": min(0.97, screening["confidence"] + (0.08 if adjustment != "none" else 0.02)),
        "adjustment": adjustment,
        "summary": summary,
        "reviewer": "mock_review_agent",
        "model_provider": "mock",
        "selected_profile_id": review_model["id"],
        "stage_name": "Mock 复核 Agent",
        "fallback_reason": "缺少 API Key、后端请求失败或模型未返回合法 JSON，已使用本机安全测试复核。",
    }
