def build_decision(
    url: str,
    features: dict,
    rules: list[dict],
    reputation: dict,
    screening: dict,
    review: dict,
    demo_mode: bool,
    model_selection: dict | None = None,
) -> dict:
    score = min(100, review["base_score"])
    level = review["reviewed_risk"]
    confidence = round(review["confidence"], 2)
    should_block = level == "high"

    knowledge_base = {
        "matched": reputation["known_benign"],
        "matched_domain": reputation["base_domain"] if reputation["known_benign"] else None,
        "trust_level": "high" if reputation["known_benign"] else None,
        "source": reputation["source"],
        "rank": reputation.get("rank"),
        "effect": "trusted_signal_direct_trust" if reputation["known_benign"] else "no_trust_signal",
    }
    risk_signals = [rule["label"] for rule in rules]
    risk_evidence = _build_risk_evidence(rules, knowledge_base, screening, review)
    evidence_summary = _build_evidence_summary(level, rules, knowledge_base)
    recommendation = _build_recommendation(level)
    agent_pipeline = _build_pipeline(features, knowledge_base, rules, screening, review, recommendation)
    model_provider = _build_model_provider(screening, review)

    return {
        "url": url,
        "risk_level": level,
        "risk_score": score,
        "confidence": confidence,
        "should_block": should_block,
        "model": _build_model_name(screening, review),
        "agent_pipeline": agent_pipeline,
        "knowledge_base": knowledge_base,
        "risk_signals": risk_signals,
        "risk_evidence": risk_evidence,
        "evidence_summary": evidence_summary,
        "recommendation": recommendation,
        "summary": evidence_summary,
        "signals": rules,
        "domain_reputation": reputation,
        "features": features,
        "initial_screening": screening,
        "review": review,
        "mock_result": "mock" in model_provider,
        "demo_mode": demo_mode,
        "model_provider": model_provider,
        "model_selection": model_selection,
        "disclaimer": _build_disclaimer(screening, review),
    }


def _build_evidence_summary(level: str, rules: list[dict], knowledge_base: dict) -> str:
    if not rules and knowledge_base["matched"]:
        return "该 URL 命中白名单，按当前产品规则直接判定为真实可信，并跳过 Qwen 与复核模型检测。"
    if level == "review":
        return "该 URL 证据不足，建议保守复核后再继续访问。"
    trust_text = "命中可信域名知识库，但仍发现风险结构。" if knowledge_base["matched"] else "未命中可信域名知识库。"
    return f"{trust_text} 检测到 {len(rules)} 个 URL 结构风险信号。"


def _build_recommendation(level: str) -> str:
    if level == "high":
        return "建议不要继续访问该页面。"
    if level == "medium":
        return "建议谨慎访问，并核对域名、页面内容和跳转目标。"
    if level == "review":
        return "当前证据不足，建议等待复核或使用安全测试模式进一步检查。"
    return "当前未发现明显高危结构，仍建议保持常规安全意识。"


def _build_risk_evidence(rules: list[dict], knowledge_base: dict, screening: dict, review: dict) -> list[dict]:
    if knowledge_base["matched"]:
        return [
            {
                "category": "知识库",
                "title": "命中白名单",
                "detail": f"{knowledge_base['matched_domain']} 位于可信白名单，当前产品规则直接判定可信，并跳过 Qwen 与复核模型检测。",
                "severity": "low",
                "source": knowledge_base["source"],
            }
        ]

    evidence = []
    title_map = {
        "no_https": ("传输安全", "HTTP 明文传输", "该 URL 未使用 HTTPS，访问内容和提交数据存在被窃听或篡改风险。"),
        "ip_hostname": ("域名结构", "IP 地址访问", "该 URL 使用 IP 地址作为主机名，缺少可读品牌域名和常规信任线索。"),
        "many_subdomains": ("域名结构", "子域名过多", "该 URL 存在较深的子域名链，常见于伪装登录或跳转链路。"),
        "suspicious_keyword": ("内容线索", "敏感关键词", "URL 中包含 login、verify、account 等敏感词，可能指向账号或验证流程。"),
        "abnormal_path": ("路径结构", "异常路径", "URL 路径较长或层级较深，可能隐藏真实访问目标。"),
        "abnormal_query": ("参数结构", "异常参数", "URL query 参数较复杂，可能携带追踪、跳转或混淆信息。"),
        "suspicious_redirect_param": ("跳转行为", "跳转参数", "URL 包含 next、redirect、callback 等跳转参数，需警惕跳转到伪装页面。"),
        "random_token": ("混淆特征", "随机字符串", "URL 中存在高熵 token-like 字符串，可能用于绕过简单规则或追踪。"),
        "brand_impersonation": ("品牌仿冒", "疑似品牌仿冒", "域名中包含知名品牌词但不属于可信主域，存在仿冒风险。"),
        "short_link": ("跳转行为", "短链接", "该 URL 使用短链接域名，真实落点不可直接判断。"),
        "punycode_or_abnormal_chars": ("域名结构", "异常字符", "域名包含 punycode 或异常字符，可能用于视觉欺骗。"),
    }

    for rule in rules:
        category, title, detail = title_map.get(rule["id"], ("规则证据", rule["label"], rule["label"]))
        evidence.append(
            {
                "category": category,
                "title": title,
                "detail": detail,
                "severity": rule.get("severity", "medium"),
                "source": "rule_scanner",
            }
        )

    screening_confidence = round(screening.get("confidence", 0) * 100)
    evidence.append(
        {
            "category": "模型初筛",
            "title": screening.get("stage_name", "模型初筛结果").replace(" Agent", "结果"),
            "detail": f"初筛阶段输出 {screening['initial_risk']}，置信度 {screening_confidence}%。",
            "severity": screening["initial_risk"],
            "source": screening.get("reviewer", screening.get("model_provider", "mock_qwen")),
        }
    )
    evidence.append(
        {
            "category": "模型复核",
            "title": "复核结论",
            "detail": f"复核阶段输出 {review['reviewed_risk']}，调整策略为 {review.get('adjustment', 'none')}。",
            "severity": review["reviewed_risk"],
            "source": review.get("reviewer", review.get("model_provider", "mock_review")),
        }
    )
    return evidence


def _build_disclaimer(screening: dict, review: dict) -> str:
    if screening.get("model_provider") == "mock" or review.get("model_provider") == "mock":
        return "安全测试裁决：至少一个模型阶段缺少可用 API Key 或调用失败，已使用本机 mock fallback。"
    provider = review.get("model_provider")
    if provider == "openrouter":
        return "OpenRouter review result. The concrete model is shown in the selected model pair."
    if provider == "whitelist":
        return "Whitelist hit. The MVP treats this domain as trusted by product rule and skips model detection."
    if screening.get("model_provider") == "dashscope_qwen":
        return "DashScope Qwen screening result with configured review model."
    return "Configured model pair result."


def _build_model_provider(screening: dict, review: dict) -> str:
    if review.get("model_provider") == "whitelist":
        return "whitelist"
    return f"{screening.get('model_provider', 'mock')}+{review.get('model_provider', 'mock')}"


def _build_model_name(screening: dict, review: dict) -> str:
    if review.get("model_provider") == "whitelist":
        return "whitelist-trust-policy"
    return f"{screening.get('reviewer', 'mock_qwen_initial_screening_agent')} -> {review.get('reviewer', 'mock_review_agent')}"


def _review_stage_name(review: dict) -> str:
    if review.get("stage_name"):
        return review["stage_name"]
    provider = review.get("model_provider")
    if provider == "openrouter":
        return "ByteDance Seed 复核 Agent"
    if provider == "whitelist":
        return "复核 Agent"
    return "Mock 复核 Agent"


def _build_pipeline(
    features: dict,
    knowledge_base: dict,
    rules: list[dict],
    screening: dict,
    review: dict,
    recommendation: str,
) -> list[dict]:
    feature_summary = "完成 URL 结构解析"
    if features["has_sensitive_keyword"] or features["has_redirect_param"]:
        feature_summary = "发现敏感路径、关键词或跳转参数"

    kb_summary = (
        f"命中白名单：{knowledge_base['matched_domain']}"
        if knowledge_base["matched"]
        else "未命中可信域名知识库"
    )
    rule_summary = f"发现 {len(rules)} 个风险信号" if rules else "未发现明显结构风险信号"
    skipped_summary = "因为位于白名单所以跳过检测"

    return [
        {"stage": "URL 特征提取", "status": "completed", "summary": feature_summary},
        {"stage": "可信域名知识库查询", "status": "completed", "summary": kb_summary},
        {"stage": "规则扫描", "status": "completed", "summary": rule_summary},
        {
            "stage": screening.get("stage_name", "Qwen 初筛 Agent"),
            "status": "skipped" if screening.get("model_provider") == "skipped" else "completed",
            "summary": skipped_summary if screening.get("model_provider") == "skipped" else f"初筛结果为 {screening['initial_risk']}",
        },
        {
            "stage": _review_stage_name(review),
            "status": "skipped" if review.get("skip_model_review") else "completed",
            "summary": skipped_summary if review.get("skip_model_review") else f"复核结果为 {review['reviewed_risk']}",
        },
        {"stage": "风险裁决器", "status": "completed", "summary": recommendation},
    ]
