import csv
import json
import os
from functools import lru_cache
from pathlib import Path


DATA_PATH = Path(__file__).resolve().parents[2] / "data" / "benign_domains.json"


def _default_top_domains_path() -> Path:
    for parent in Path(__file__).resolve().parents:
        candidate = parent / "备份" / "data" / "whitelist" / "top-1m.csv"
        if candidate.exists():
            return candidate
    return Path()


def _normalize_domain(domain: str) -> str:
    return domain.strip().lower().removeprefix("www.")


@lru_cache
def load_local_benign_records() -> list[dict]:
    with DATA_PATH.open("r", encoding="utf-8") as file:
        records = json.load(file)["domains"]
    if records and isinstance(records[0], str):
        return [
            {
                "domain": _normalize_domain(domain),
                "category": "general",
                "trust_level": "high",
                "source": "project_seed",
                "notes": "Legacy local allowlist entry.",
                "match_type": "base_domain",
            }
            for domain in records
        ]
    return records


@lru_cache
def _load_benign_domains() -> set[str]:
    return {_normalize_domain(record["domain"]) for record in load_local_benign_records()}


@lru_cache
def _load_top_domains() -> dict[str, int]:
    csv_path = Path(os.environ.get("URL_SENTINEL_WHITELIST_CSV", _default_top_domains_path()))
    if not csv_path.exists():
        return {}

    domains: dict[str, int] = {}
    with csv_path.open("r", encoding="utf-8", newline="") as file:
        for row in csv.reader(file):
            if len(row) < 2:
                continue
            rank_text, domain = row[0].strip(), _normalize_domain(row[1])
            if domain and rank_text.isdigit():
                domains[domain] = int(rank_text)
    return domains


def lookup_domain_reputation(hostname: str) -> dict:
    normalized_hostname = _normalize_domain(hostname)
    base_domain = ".".join(normalized_hostname.split(".")[-2:])
    local_domains = _load_benign_domains()
    top_domains = _load_top_domains()

    rank = top_domains.get(normalized_hostname) or top_domains.get(base_domain)
    local_match = normalized_hostname in local_domains or base_domain in local_domains
    known_benign = local_match or rank is not None

    return {
        "hostname": hostname,
        "base_domain": base_domain,
        "known_benign": known_benign,
        "source": "external_top_domains_csv" if rank is not None else "local_demo_allowlist",
        "rank": rank,
    }
