"""Single routing controller for all Finnmate chat queries."""

import json
import logging
from typing import Any, Dict

from services.neysa_service import NeysaService

logger = logging.getLogger(__name__)

INTENTS = {
    "SIMPLE_DIRECT_RESPONSE",
    "STOCK_FUNDAMENTALS_QUERY",
    "STOCK_PRICE_QUERY",
    "STOCK_COMPARISON_QUERY",
    "PORTFOLIO_ANALYSIS_QUERY",
    "WATCHLIST_QUERY",
    "MARKET_NEWS_QUERY",
    "WEB_RESEARCH_QUERY",
    "FINANCIAL_EXPLANATION_QUERY",
    "DATA_EXTRACTION_QUERY",
    "DATABASE_QUERY",
    "GENERAL_REASONING_QUERY",
    "UNKNOWN_OR_UNSUPPORTED",
}

ROUTE_DEFAULTS = {
    "SIMPLE_DIRECT_RESPONSE": (False, None, None, "qwen", False),
    "STOCK_FUNDAMENTALS_QUERY": (True, "fundamental_research_agent", "live_finance_api", "gemma", True),
    "STOCK_PRICE_QUERY": (True, "price_research_agent", "live_quote_api", "qwen", True),
    "STOCK_COMPARISON_QUERY": (True, "stock_comparison_agent", "live_finance_api", "deepseek", True),
    "PORTFOLIO_ANALYSIS_QUERY": (True, "portfolio_advisor_agent", "postgresql", "deepseek", False),
    "WATCHLIST_QUERY": (True, "watchlist_intelligence_agent", "postgresql", "qwen", False),
    "MARKET_NEWS_QUERY": (True, "news_intelligence_agent", "live_news_api", "qwen", True),
    "WEB_RESEARCH_QUERY": (True, "web_research_agent", "tavily", "deepseek", False),
    "FINANCIAL_EXPLANATION_QUERY": (False, None, None, "gemma", False),
    "DATA_EXTRACTION_QUERY": (True, "data_extraction_agent", "qdrant", "qwen", False),
    "DATABASE_QUERY": (True, "database_query_agent", "postgresql", "qwen", False),
    "GENERAL_REASONING_QUERY": (False, None, None, "gemma", False),
    "UNKNOWN_OR_UNSUPPORTED": (False, None, None, "qwen", False),
}


class QueryClassifier:
    @staticmethod
    def classify(query: str, ticker: str = "") -> Dict[str, Any]:
        """Return a validated routing decision; never answer the user query."""
        try:
            raw = NeysaService.chat_complete(
                system_prompt=(
                    "You are Finnmate's routing controller. Classify the raw query into exactly one allowed intent: "
                    + ", ".join(sorted(INTENTS))
                    + ". Return JSON only with intent, use_agent, selected_agent, selected_api, selected_llm, "
                    "fallback_required, confidence (0 to 1), and a short reason. Use no agent/API for greetings, "
                    "definitions, ordinary explanations, or general reasoning. Use specialized retrieval for current "
                    "prices, fundamentals, comparisons, portfolio/watchlist/database data, news, web research, or data "
                    "extraction. The router must not answer the query."
                ),
                user_prompt=f"Raw user query: {query}\nExisting verified ticker, if any: {ticker or 'none'}",
                model="qwen",
                json_mode=True,
                temperature=0.0,
            )
            proposed = json.loads(raw)
            intent = str(proposed.get("intent", "UNKNOWN_OR_UNSUPPORTED")).upper()
            if intent not in INTENTS:
                intent = "UNKNOWN_OR_UNSUPPORTED"
            use_agent, agent, api, llm, fallback = ROUTE_DEFAULTS[intent]
            decision = {
                "intent": intent,
                "use_agent": use_agent,
                "selected_agent": agent,
                "selected_api": api,
                "selected_llm": llm,
                "fallback_required": fallback,
                "confidence": max(0.0, min(1.0, float(proposed.get("confidence", 0.0)))),
                "reason": str(proposed.get("reason") or "Model-classified route")[:240],
            }
        except Exception as exc:
            logger.warning("Router model unavailable; returning unsupported route (%s)", type(exc).__name__)
            decision = {
                "intent": "UNKNOWN_OR_UNSUPPORTED",
                "use_agent": False,
                "selected_agent": None,
                "selected_api": None,
                "selected_llm": None,
                "fallback_required": False,
                "confidence": 0.0,
                "reason": "Routing provider unavailable",
            }

        logger.info(
            "Routing decision intent=%s use_agent=%s agent=%s api=%s confidence=%.2f",
            decision["intent"],
            decision["use_agent"],
            decision["selected_agent"],
            decision["selected_api"],
            decision["confidence"],
        )
        return decision
