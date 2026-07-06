from agent.decision_engine import build_decision
from agent.model_profiles import build_whitelist_model_selection, resolve_model_pair
from agent.models.initial_screening_agent import run_initial_screening
from agent.models.review_agent import run_review
from agent.tools.knowledge_base_tool import lookup_domain_reputation
from agent.tools.rule_scanner import scan_url_rules
from agent.tools.url_feature_tool import extract_url_features


def analyze_url(
    url: str,
    demo_mode: bool = False,
    model_profile_id: str | None = None,
    screening_model_id: str | None = None,
    review_model_id: str | None = None,
) -> dict:
    features = extract_url_features(url)
    reputation = lookup_domain_reputation(features["hostname"])
    screening_model, review_model, model_selection = resolve_model_pair(
        screening_model_id=screening_model_id,
        review_model_id=review_model_id,
        model_profile_id=model_profile_id,
    )
    if reputation["known_benign"]:
        rules = []
        screening = {
            "base_score": 0,
            "initial_risk": "low",
            "confidence": 0.98,
            "signals": [],
            "summary": "Whitelist hit. Detection short-circuited by product rule.",
            "feature_count": len(features),
            "rule_count": 0,
            "model_provider": "skipped",
            "reviewer": "qwen_skipped_whitelist",
        }
        review = {
            "base_score": 0,
            "reviewed_risk": "low",
            "confidence": 0.98,
            "adjustment": "whitelist_trusted",
            "summary": "Domain is in the trusted whitelist, so the MVP treats it as real.",
            "reviewer": "whitelist_trust_policy",
            "model_provider": "whitelist",
            "skip_model_review": True,
        }
        model_selection = build_whitelist_model_selection(
            model_selection,
            skip_reason="命中可信白名单，按产品规则跳过所有模型检测。",
        )
        return build_decision(
            url=url,
            features=features,
            rules=rules,
            reputation=reputation,
            screening=screening,
            review=review,
            demo_mode=demo_mode,
            model_selection=model_selection,
        )

    rules = scan_url_rules(features)
    screening = run_initial_screening(url, features, rules, reputation, screening_model)
    review = run_review(url, screening, reputation, rules, demo_mode=demo_mode, review_model=review_model)

    return build_decision(
        url=url,
        features=features,
        rules=rules,
        reputation=reputation,
        screening=screening,
        review=review,
        demo_mode=demo_mode,
        model_selection=model_selection,
    )
