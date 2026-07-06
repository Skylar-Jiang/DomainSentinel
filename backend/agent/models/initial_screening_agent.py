from agent.model_profiles import RECOMMENDED_SCREENING_MODEL_ID, resolve_model_pair
from agent.models.dashscope_client import screen_with_dashscope_qwen
from agent.models.openai_compatible_client import screen_with_model_profile


def run_initial_screening(url: str, features: dict, rules: list[dict], reputation: dict, model_profile: dict | None = None) -> dict:
    if model_profile is None:
        model_profile, _, _ = resolve_model_pair()

    if model_profile["id"] == RECOMMENDED_SCREENING_MODEL_ID:
        dashscope_result = screen_with_dashscope_qwen(url, features, rules, reputation)
        if dashscope_result:
            dashscope_result["selected_profile_id"] = model_profile["id"]
            dashscope_result["stage_name"] = "Qwen 初筛 Agent"
            return dashscope_result

    model_result = screen_with_model_profile(url, features, rules, reputation, model_profile)
    if model_result:
        model_result["stage_name"] = f"{model_profile['display_name']} 初筛 Agent"
        return model_result

    base_score = 10 + sum(rule["weight"] for rule in rules)
    if reputation["known_benign"]:
        base_score = max(0, base_score - 20)

    if base_score >= 70:
        initial_risk = "high"
    elif base_score >= 35:
        initial_risk = "medium"
    elif not rules and not reputation["known_benign"]:
        initial_risk = "review"
    else:
        initial_risk = "low"

    return {
        "base_score": min(100, base_score),
        "initial_risk": initial_risk,
        "confidence": min(0.96, 0.55 + len(rules) * 0.1 + (0.08 if reputation["known_benign"] else 0)),
        "signals": rules,
        "summary": f"Initial screening found {len(rules)} structural risk signal(s).",
        "feature_count": len(features),
        "rule_count": len(rules),
        "model_provider": "mock",
        "reviewer": f"mock_fallback:{model_profile['id']}",
        "stage_name": "Qwen 初筛 Agent" if model_profile["id"] == RECOMMENDED_SCREENING_MODEL_ID else f"{model_profile['display_name']} 初筛 Agent",
        "selected_profile_id": model_profile["id"],
        "fallback_reason": "缺少 API Key、后端请求失败或模型未返回合法 JSON，已使用本机安全测试裁决。",
    }
