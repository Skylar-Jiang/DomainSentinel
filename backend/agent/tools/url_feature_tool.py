import re
from urllib.parse import parse_qs, urlparse


REDIRECT_QUERY_KEYS = {"callback", "continue", "next", "redirect", "redirect_uri", "return", "return_url", "url"}
SENSITIVE_KEYWORDS = {"account", "bank", "login", "secure", "update", "verify", "wallet"}
BRAND_WORDS = {"aliyun", "apple", "baidu", "github", "google", "microsoft", "openai", "paypal", "qq", "taobao"}
SHORT_LINK_DOMAINS = {"bit.ly", "cutt.ly", "goo.gl", "is.gd", "ow.ly", "s.id", "t.co", "tinyurl.com"}


def _has_random_token(text: str) -> bool:
    tokens = re.findall(r"[a-zA-Z0-9]{16,}", text)
    for token in tokens:
        digits = sum(char.isdigit() for char in token)
        letters = sum(char.isalpha() for char in token)
        if digits >= 4 and letters >= 6:
            return True
    return False


def extract_url_features(url: str) -> dict:
    parsed = urlparse(url)
    hostname = parsed.hostname or ""
    path = parsed.path or ""
    normalized_host = hostname.lower()
    query = parse_qs(parsed.query)
    query_keys = {key.lower() for key in query}
    combined_text = f"{normalized_host} {path.lower()} {parsed.query.lower()}"

    return {
        "url_length": len(url),
        "scheme": parsed.scheme,
        "hostname": hostname,
        "path_length": len(path),
        "has_ip_hostname": hostname.replace(".", "").isdigit(),
        "subdomain_count": max(0, len(hostname.split(".")) - 2),
        "uses_https": parsed.scheme == "https",
        "has_query": bool(parsed.query),
        "has_redirect_param": bool(query_keys & REDIRECT_QUERY_KEYS),
        "has_sensitive_keyword": any(keyword in combined_text for keyword in SENSITIVE_KEYWORDS),
        "has_brand_impersonation_word": any(word in normalized_host for word in BRAND_WORDS)
        and not any(normalized_host == word or normalized_host.endswith(f".{word}") for word in BRAND_WORDS),
        "has_random_token": _has_random_token(combined_text),
        "has_abnormal_path": len(path) > 80 or path.count("/") >= 6,
        "has_abnormal_query": len(query) >= 5 or any(len(value[0]) > 80 for value in query.values() if value),
        "is_short_link": normalized_host.removeprefix("www.") in SHORT_LINK_DOMAINS,
        "has_punycode_or_abnormal_chars": "xn--" in normalized_host or bool(re.search(r"[^a-z0-9.-]", normalized_host)),
    }
