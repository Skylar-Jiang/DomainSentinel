def _signal(signal_id: str, label: str, weight: int, severity: str) -> dict:
    return {"id": signal_id, "label": label, "weight": weight, "severity": severity}


def scan_url_rules(features: dict) -> list[dict]:
    signals: list[dict] = []

    if not features["uses_https"]:
        signals.append(_signal("no_https", "URL does not use HTTPS", 20, "medium"))
    if features["has_ip_hostname"]:
        signals.append(_signal("ip_hostname", "Hostname is an IP address", 30, "high"))
    if features["subdomain_count"] >= 3:
        signals.append(_signal("many_subdomains", "Unusually deep subdomain chain", 15, "medium"))
    if features["has_sensitive_keyword"]:
        signals.append(_signal("suspicious_keyword", "URL contains phishing-style keyword", 20, "medium"))
    if features["has_abnormal_path"]:
        signals.append(_signal("abnormal_path", "URL path is unusually long or deep", 10, "low"))
    if features["has_abnormal_query"]:
        signals.append(_signal("abnormal_query", "URL query parameters look unusually complex", 10, "low"))
    if features["has_redirect_param"]:
        signals.append(_signal("suspicious_redirect_param", "URL contains redirect-style query parameter", 15, "medium"))
    if features["has_random_token"]:
        signals.append(_signal("random_token", "URL contains a high-entropy token-like string", 20, "medium"))
    if features["has_brand_impersonation_word"]:
        signals.append(_signal("brand_impersonation", "Hostname contains a brand-like impersonation word", 30, "high"))
    if features["is_short_link"]:
        signals.append(_signal("short_link", "URL uses a common short-link domain", 20, "medium"))
    if features["has_punycode_or_abnormal_chars"]:
        signals.append(_signal("punycode_or_abnormal_chars", "Hostname contains punycode or abnormal characters", 25, "high"))

    return signals
