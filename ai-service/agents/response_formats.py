"""Intent-specific response presentation contracts."""

from typing import Dict


FORMAT_INSTRUCTIONS: Dict[str, str] = {
    "STOCK_COMPARISON_QUERY": (
        "Use a compact Markdown comparison table. Put securities in rows and only question-relevant metrics in "
        "columns. Use `N/A` for missing values. After the table, give a one- or two-sentence comparative conclusion "
        "that states which security leads on which metric; do not force an overall winner when evidence is mixed."
    ),
    "STOCK_PRICE_QUERY": (
        "Answer in one concise sentence containing security, price, currency, and observation time when available. "
        "Add change/percentage only if supplied. Do not add analysis."
    ),
    "STOCK_FUNDAMENTALS_QUERY": (
        "Give a compact fundamentals snapshot using short bullets or a two-column metric/value table, followed by "
        "at most two sentences interpreting only the requested metrics."
    ),
    "MARKET_NEWS_QUERY": (
        "List the most relevant items newest-first. For each item show date, concise headline, and likely relevance. "
        "End with one sentence summarizing the evidence-backed theme."
    ),
    "PORTFOLIO_ANALYSIS_QUERY": (
        "Use a compact holdings/allocation table when holdings data exists, then give prioritized actions and the "
        "specific evidence for each. Do not invent risk tolerance or target allocations."
    ),
    "WATCHLIST_QUERY": (
        "Use a compact watchlist table with security, observed value, trigger/status, and action when those fields "
        "exist. Keep commentary to one sentence."
    ),
    "FINANCIAL_EXPLANATION_QUERY": (
        "Start with a plain-language definition, then a minimal example or formula if useful. Keep it to one short "
        "paragraph unless the user requests detail."
    ),
    "DATA_EXTRACTION_QUERY": "Return only the requested fields in a compact table or valid JSON, matching the user's requested format.",
    "DATABASE_QUERY": "Present returned records in a compact table and add no interpretation unless requested.",
    "WEB_RESEARCH_QUERY": "Give a short synthesized answer with inline source links and separate fact from interpretation.",
    "GENERAL_REASONING_QUERY": "Answer directly in concise prose; use bullets only when there are distinct alternatives or steps.",
    "SIMPLE_DIRECT_RESPONSE": "Respond naturally in one concise sentence.",
}


def instruction_for(intent: str) -> str:
    return FORMAT_INSTRUCTIONS.get(
        intent,
        "Choose the shortest structure that fits the question. Do not use a fixed report template.",
    )
