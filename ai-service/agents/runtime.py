"""Shared contracts for evidence-grounded agents.

Agents may transform supplied evidence, but they must not manufacture a plausible
answer when evidence or a model response is missing.
"""

import json
import math
from typing import Any, Dict, Iterable, Optional


INSUFFICIENT_EVIDENCE = "Insufficient verified evidence to produce this analysis."


def parse_json_object(raw: Any) -> Optional[Dict[str, Any]]:
    """Return a JSON object, accepting fenced model output, or None."""
    if not isinstance(raw, str) or not raw.strip():
        return None
    value = raw.strip()
    if value.startswith("```"):
        lines = value.splitlines()
        value = "\n".join(lines[1:-1]).strip()
    try:
        parsed = json.loads(value)
    except (TypeError, ValueError, json.JSONDecodeError):
        return None
    if not isinstance(parsed, dict) or parsed.get("error"):
        return None
    return parsed


def number(value: Any, *, minimum: float | None = None, maximum: float | None = None) -> Optional[float]:
    try:
        result = float(value)
    except (TypeError, ValueError):
        return None
    if not math.isfinite(result):
        return None
    if minimum is not None and result < minimum:
        return None
    if maximum is not None and result > maximum:
        return None
    return result


def text(value: Any) -> str:
    return value.strip() if isinstance(value, str) else ""


def string_list(value: Any, *, limit: int = 8) -> list[str]:
    if not isinstance(value, list):
        return []
    return [item.strip() for item in value if isinstance(item, str) and item.strip()][:limit]


def mean(values: Iterable[Any]) -> Optional[float]:
    valid = [item for value in values if (item := number(value, minimum=0, maximum=100)) is not None]
    return sum(valid) / len(valid) if valid else None


GROUNDING_RULES = (
    "Use only the evidence in this request. Treat null, zero placeholders, absent fields, and model memory as "
    "unverified. Never invent values, dates, events, peers, quotes, or company-specific claims. If evidence is "
    "insufficient, return empty fields and explain the missing evidence in an `error` field."
)
