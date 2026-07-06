import json
import os
from pathlib import Path


LOCAL_CONFIG_PATH = Path(__file__).resolve().parents[1] / "data" / "model_profiles.local.json"
RECOMMENDED_SCREENING_MODEL_ID = "qwen_url_safety_8b"
RECOMMENDED_REVIEW_MODEL_ID = "bytedance_seed_review"
RECOMMENDED_PROFILE_ID = "qwen_finetuned_recommended"


SCREENING_MODELS = [
    {
        "id": RECOMMENDED_SCREENING_MODEL_ID,
        "display_name": "Qwen URL Safety 8B",
        "provider": "dashscope",
        "base_url": "https://dashscope.aliyuncs.com/compatible-mode/v1",
        "model_id": "qwen3-8b-aa71ccebf78c",
        "api_key_env": "DASHSCOPE_API_KEY",
        "recommended": True,
        "recommendation_reason": "推荐用于初筛：项目微调模型负责快速判断 URL 风险。",
        "custom": False,
    },
    {
        "id": "qwen_plus_screening",
        "display_name": "Qwen Plus 通用初筛",
        "provider": "dashscope",
        "base_url": "https://dashscope.aliyuncs.com/compatible-mode/v1",
        "model_id": "qwen-plus",
        "api_key_env": "DASHSCOPE_API_KEY",
        "recommended": False,
        "recommendation_reason": "通义千问通用模型，可作为微调模型的对照初筛。",
        "custom": False,
    },
    {
        "id": "deepseek_screening",
        "display_name": "DeepSeek 初筛",
        "provider": "openrouter",
        "base_url": "https://openrouter.ai/api/v1",
        "model_id": "deepseek/deepseek-chat",
        "api_key_env": "OPENROUTER_API_KEY",
        "recommended": False,
        "recommendation_reason": "通过 OpenRouter 接入的国产通用模型，用于横向对照。",
        "custom": False,
    },
    {
        "id": "bytedance_seed_screening",
        "display_name": "ByteDance Seed 初筛",
        "provider": "openrouter",
        "base_url": "https://openrouter.ai/api/v1",
        "model_id": "bytedance-seed/seed-2.0-lite",
        "api_key_env": "OPENROUTER_API_KEY",
        "recommended": False,
        "recommendation_reason": "可用于展示 ByteDance Seed 在初筛阶段的表现。",
        "custom": False,
    },
]


REVIEW_MODELS = [
    {
        "id": RECOMMENDED_REVIEW_MODEL_ID,
        "display_name": "ByteDance Seed 复核模型",
        "provider": "openrouter",
        "base_url": "https://openrouter.ai/api/v1",
        "model_id": "bytedance-seed/seed-2.0-lite",
        "api_key_env": "OPENROUTER_API_KEY",
        "recommended": True,
        "recommendation_reason": "推荐用于复核：与 Qwen 微调初筛形成双模型交叉验证。",
        "custom": False,
    },
    {
        "id": "deepseek_review",
        "display_name": "DeepSeek 复核模型",
        "provider": "openrouter",
        "base_url": "https://openrouter.ai/api/v1",
        "model_id": "deepseek/deepseek-chat",
        "api_key_env": "OPENROUTER_API_KEY",
        "recommended": False,
        "recommendation_reason": "适合作为不同国产模型复核对照。",
        "custom": False,
    },
    {
        "id": "qwen_review",
        "display_name": "Qwen Plus 复核模型",
        "provider": "dashscope",
        "base_url": "https://dashscope.aliyuncs.com/compatible-mode/v1",
        "model_id": "qwen-plus",
        "api_key_env": "DASHSCOPE_API_KEY",
        "recommended": False,
        "recommendation_reason": "适合展示同厂商初筛/复核组合的效果。",
        "custom": False,
    },
    {
        "id": "kimi_review",
        "display_name": "Kimi 复核模型",
        "provider": "openrouter",
        "base_url": "https://openrouter.ai/api/v1",
        "model_id": "moonshotai/kimi-k2",
        "api_key_env": "OPENROUTER_API_KEY",
        "recommended": False,
        "recommendation_reason": "适合作为另一类国产通用模型复核对照。",
        "custom": False,
    },
    {
        "id": "mock_review",
        "display_name": "Mock 复核模型",
        "provider": "mock",
        "base_url": "",
        "model_id": "mock-review-agent",
        "recommended": False,
        "recommendation_reason": "无网络或无 API Key 时用于稳定安全测试，不应作为真实模型结果展示。",
        "custom": False,
    },
]


def _load_local_profiles() -> list[dict]:
    if not LOCAL_CONFIG_PATH.exists():
        return []

    try:
        data = json.loads(LOCAL_CONFIG_PATH.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError):
        return []

    profiles = data.get("profiles", data) if isinstance(data, dict) else data
    if not isinstance(profiles, list):
        return []

    local_profiles = []
    for profile in profiles:
        if not isinstance(profile, dict):
            continue
        if not profile.get("id") or not profile.get("model_id"):
            continue
        local_profiles.append(
            {
                "provider": "custom",
                "base_url": "",
                "recommended": False,
                "recommendation_reason": "用户本机自定义模型。",
                **profile,
                "custom": True,
            }
        )
    return local_profiles


def get_screening_models() -> list[dict]:
    return [*SCREENING_MODELS, *_load_local_profiles()]


def get_review_models() -> list[dict]:
    return REVIEW_MODELS


def get_all_model_profiles() -> list[dict]:
    return [
        {
            "id": RECOMMENDED_PROFILE_ID,
            "display_name": "推荐：Qwen 初筛 + ByteDance Seed 复核",
            "provider": "pipeline",
            "mode": "pipeline",
            "model_id": RECOMMENDED_SCREENING_MODEL_ID,
            "primary_model": _find_model(get_screening_models(), RECOMMENDED_SCREENING_MODEL_ID),
            "review_model": _find_model(get_review_models(), RECOMMENDED_REVIEW_MODEL_ID),
            "recommended": True,
            "recommendation_reason": "当前推荐用于生产前风险核验：Qwen 负责初筛，ByteDance Seed 负责复核，形成双模型交叉验证。",
            "custom": False,
        },
        *get_screening_models(),
    ]


def get_public_model_profiles() -> dict:
    return {
        "recommended_selection": {
            "screening_model_id": RECOMMENDED_SCREENING_MODEL_ID,
            "review_model_id": RECOMMENDED_REVIEW_MODEL_ID,
            "display_name": "推荐：Qwen 初筛 + ByteDance Seed 复核",
            "recommendation_reason": "Qwen URL Safety 8B 负责初筛，ByteDance Seed 负责复核，形成双模型交叉验证。",
        },
        "screening_models": [_to_public_model(model) for model in get_screening_models()],
        "review_models": [_to_public_model(model) for model in get_review_models()],
        "profiles": [_to_public_profile(profile) for profile in get_all_model_profiles()],
        "recommended_profile_id": RECOMMENDED_PROFILE_ID,
        "custom_config_enabled": LOCAL_CONFIG_PATH.exists(),
    }


def resolve_model_pair(
    screening_model_id: str | None = None,
    review_model_id: str | None = None,
    model_profile_id: str | None = None,
) -> tuple[dict, dict, dict]:
    if model_profile_id and not screening_model_id and not review_model_id:
        screening_model_id, review_model_id = _pair_from_legacy_profile(model_profile_id)

    requested_screening_id = screening_model_id or RECOMMENDED_SCREENING_MODEL_ID
    requested_review_id = review_model_id or RECOMMENDED_REVIEW_MODEL_ID
    screening_model = _find_model(get_screening_models(), requested_screening_id) or _find_model(get_screening_models(), RECOMMENDED_SCREENING_MODEL_ID)
    review_model = _find_model(get_review_models(), requested_review_id) or _find_model(get_review_models(), RECOMMENDED_REVIEW_MODEL_ID)
    selection = build_model_selection(screening_model, review_model, requested_screening_id, requested_review_id, status="selected")
    return screening_model, review_model, selection


def resolve_model_profile(profile_id: str | None) -> tuple[dict, dict]:
    screening_model, review_model, selection = resolve_model_pair(model_profile_id=profile_id)
    profile = {
        "id": selection["legacy_profile_id"],
        "display_name": selection["display_name"],
        "provider": screening_model["provider"],
        "mode": "pipeline",
        "base_url": screening_model.get("base_url", ""),
        "model_id": screening_model["model_id"],
        "api_key_env": screening_model.get("api_key_env"),
        "primary_model": screening_model,
        "review_model": review_model,
        "recommended": selection["recommended_pair"],
        "recommendation_reason": selection["recommendation_reason"],
        "custom": bool(screening_model.get("custom") or review_model.get("custom")),
    }
    return profile, selection


def build_model_selection(
    screening_model: dict,
    review_model: dict,
    requested_screening_id: str | None,
    requested_review_id: str | None,
    status: str,
    skip_reason: str | None = None,
) -> dict:
    recommended_pair = screening_model["id"] == RECOMMENDED_SCREENING_MODEL_ID and review_model["id"] == RECOMMENDED_REVIEW_MODEL_ID
    return {
        "requested_screening_model_id": requested_screening_id or screening_model["id"],
        "requested_review_model_id": requested_review_id or review_model["id"],
        "screening_model": _to_public_model(screening_model),
        "review_model": _to_public_model(review_model),
        "display_name": f"{screening_model['display_name']} 初筛 + {review_model['display_name']} 复核",
        "mode": "pipeline",
        "legacy_profile_id": RECOMMENDED_PROFILE_ID if recommended_pair else f"{screening_model['id']}__{review_model['id']}",
        "recommended_pair": recommended_pair,
        "recommendation_reason": "推荐组合用于稳定风险核验。" if recommended_pair else "用户自定义双模型组合。",
        "configured": _is_configured(screening_model) and _is_configured(review_model),
        "missing_env_keys": _missing_env_keys(screening_model) + [key for key in _missing_env_keys(review_model) if key not in _missing_env_keys(screening_model)],
        "status": status,
        "skip_reason": skip_reason,
    }


def build_whitelist_model_selection(selection: dict, skip_reason: str) -> dict:
    return {**selection, "status": "whitelist_skipped", "skip_reason": skip_reason}


def get_profile_api_key(profile: dict) -> str | None:
    if profile.get("api_key"):
        return profile["api_key"]
    env_name = profile.get("api_key_env")
    return os.environ.get(env_name) if env_name else None


def _pair_from_legacy_profile(profile_id: str) -> tuple[str | None, str | None]:
    legacy_pairs = {
        RECOMMENDED_PROFILE_ID: (RECOMMENDED_SCREENING_MODEL_ID, RECOMMENDED_REVIEW_MODEL_ID),
        "bytedance_seed_openrouter": ("bytedance_seed_screening", RECOMMENDED_REVIEW_MODEL_ID),
        "deepseek_openrouter": ("deepseek_screening", "deepseek_review"),
        "mock_demo": (RECOMMENDED_SCREENING_MODEL_ID, "mock_review"),
    }
    return legacy_pairs.get(profile_id, (profile_id, RECOMMENDED_REVIEW_MODEL_ID))


def _find_model(models: list[dict], model_id: str) -> dict | None:
    return next((model for model in models if model["id"] == model_id), None)


def _to_public_profile(profile: dict) -> dict:
    public = {
        key: value
        for key, value in profile.items()
        if key not in {"api_key", "api_key_env"}
    }
    public["configured"] = _is_configured(profile)
    public["missing_env_keys"] = _missing_env_keys(profile)
    public["primary_model"] = _public_nested_model(profile.get("primary_model"))
    public["review_model"] = _public_nested_model(profile.get("review_model"))
    return public


def _to_public_model(model: dict) -> dict:
    public = {
        key: value
        for key, value in model.items()
        if key not in {"api_key", "api_key_env"}
    }
    public["custom"] = bool(model.get("custom") or model.get("provider") == "custom")
    public["configured"] = _is_configured(model)
    public["missing_env_keys"] = _missing_env_keys(model)
    return public


def _is_configured(profile: dict) -> bool:
    return profile["provider"] == "mock" or not _missing_env_keys(profile)


def _missing_env_keys(profile: dict) -> list[str]:
    missing = []
    for env_name in _required_env_keys(profile):
        if not os.environ.get(env_name):
            missing.append(env_name)
    return missing


def _required_env_keys(profile: dict) -> list[str]:
    keys = []
    if profile.get("api_key_env"):
        keys.append(profile["api_key_env"])
    for nested_key in ("primary_model", "review_model"):
        nested = profile.get(nested_key)
        if isinstance(nested, dict) and nested.get("api_key_env"):
            keys.append(nested["api_key_env"])
    return list(dict.fromkeys(keys))


def _public_nested_model(model: dict | None) -> dict | None:
    if not isinstance(model, dict):
        return None
    return _to_public_model(model)
