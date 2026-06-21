"""Execute one validated router decision with API-first, web-last fallback."""

import json
import logging
from typing import Any, Dict, List, Optional

from services.finance_service import FinanceService
from services.market_provider_service import MarketProviderService
from services.gemini_service import GeminiService
from services.news_service import NewsService
from services.neysa_service import NeysaService
from services.query_classifier import QueryClassifier
from services.qdrant_service import QdrantService
from services.web_search_service import WebSearchService
from agents.comparison_engine import build_comparison
from agents.response_formats import instruction_for

logger = logging.getLogger(__name__)
MISSING_DATA_RESPONSE = "I dont have enough reliable data to answer this accurately."

DIRECT_INTENTS = {
    "SIMPLE_DIRECT_RESPONSE",
    "FINANCIAL_EXPLANATION_QUERY",
    "GENERAL_REASONING_QUERY",
}
DATABASE_INTENTS = {
    "PORTFOLIO_ANALYSIS_QUERY",
    "WATCHLIST_QUERY",
    "DATABASE_QUERY",
    "DATA_EXTRACTION_QUERY",
}


def _model_json(system: str, user: str, model: str = "qwen") -> Dict[str, Any]:
    raw = NeysaService.chat_complete(system, user, model=model, json_mode=True, temperature=0.0)
    parsed = json.loads(raw)
    if parsed.get("error"):
        raise RuntimeError(parsed["error"])
    return parsed


def _direct_answer(query: str, model: str, intent: str) -> str:
    return NeysaService.chat_complete(
        system_prompt=(
            "Answer the user's exact question directly and concisely. Do not invoke financial data, claim current "
            "facts, or add unrelated information. If the request requires unavailable current/private data, say so."
        ),
        user_prompt=f"Question: {query}\nRequired presentation: {instruction_for(intent)}",
        model=model,
        temperature=0.1,
        max_tokens=700,
    ).strip()


def _extract_entities(query: str) -> List[str]:
    result = _model_json(
        "Extract every explicitly named publicly traded company or ticker. Return JSON with an entities array. "
        "Do not infer unnamed companies.",
        query,
    )
    return [str(item).strip() for item in result.get("entities", []) if str(item).strip()]


def _fetch_market_data(query: str, comparison: bool, scope: str) -> tuple[List[Dict[str, Any]], Dict[str, Any]]:
    entities = _extract_entities(query) if comparison else [query]
    datasets: List[Dict[str, Any]] = []
    primary_resolution: Dict[str, Any] = {}
    for entity in entities:
        try:
            resolved = MarketProviderService.resolve_ticker(entity)
            if not primary_resolution:
                primary_resolution = {key: value for key, value in resolved.items() if key != "_market_data"}
            ticker = resolved.get("ticker")
            if not ticker:
                continue
            data = MarketProviderService.get_company_data(ticker, scope=scope)
            if data:
                datasets.append(data)
                if not primary_resolution.get("verified"):
                    primary_resolution.update({"verified": True, "source": "provider_fallback_chain"})
        except Exception as exc:
            logger.warning("Market API retrieval failed (%s)", type(exc).__name__)
    return datasets, primary_resolution


def _fetch_news(query: str) -> tuple[Dict[str, Any], Dict[str, Any]]:
    try:
        resolved = MarketProviderService.resolve_ticker(query)
        ticker = resolved.get("ticker")
        if ticker:
            news = NewsService.get_news_and_sentiment(ticker)
            if news.get("articles"):
                return news, {key: value for key, value in resolved.items() if key != "_market_data"}
    except Exception as exc:
        logger.warning("News API retrieval failed (%s)", type(exc).__name__)
    return {}, {}


def _is_sufficient(query: str, evidence: Dict[str, Any]) -> bool:
    if not evidence:
        return False
    try:
        result = _model_json(
            "Decide whether the evidence contains reliable data needed to answer exactly the question. Return JSON "
            "with sufficient boolean only. Null/missing requested values are insufficient.",
            f"Question: {query}\nEvidence: {json.dumps(evidence, default=str)}",
        )
        return bool(result.get("sufficient"))
    except Exception:
        return False


def _web_fallback(query: str) -> List[Dict[str, str]]:
    return WebSearchService.search_web(query, max_results=8)


def _collect_sources(evidence: Dict[str, Any], web_results: List[Dict[str, str]]) -> List[Dict[str, str]]:
    sources: List[Dict[str, str]] = []
    for dataset in evidence.get("market_data", []):
        for url in dataset.get("sources", []):
            sources.append({"title": dataset.get("name") or dataset.get("ticker") or "Market data", "url": url})
    for article in (evidence.get("news") or {}).get("articles", []):
        if article.get("link"):
            sources.append({"title": article.get("title") or "News source", "url": article["link"]})
    for news in (evidence.get("news_by_ticker") or {}).values():
        for article in news.get("articles", []):
            if article.get("link"):
                sources.append({"title": article.get("title") or "News source", "url": article["link"]})
    for item in web_results:
        if item.get("link"):
            sources.append({"title": item.get("title") or "Web source", "url": item["link"]})
    unique = {(item["title"], item["url"]): item for item in sources}
    return list(unique.values())


def _augment_with_all_providers(query: str, evidence: Dict[str, Any], context: Optional[Dict[str, Any]]) -> List[Dict[str, str]]:
    """Run every applicable evidence API; failures remain isolated and visible as missing evidence."""
    if context:
        evidence["database_context"] = context
    news_by_ticker: Dict[str, Any] = {}
    documents_by_ticker: Dict[str, Any] = {}
    for dataset in evidence.get("market_data", []):
        ticker = dataset.get("ticker")
        if not ticker:
            continue
        try:
            news_by_ticker[ticker] = NewsService.get_news_and_sentiment(ticker)
        except Exception as exc:
            logger.warning("News provider failed for %s (%s)", ticker, type(exc).__name__)
        try:
            documents_by_ticker[ticker] = QdrantService.query_document(ticker, query, limit=4)
        except Exception as exc:
            logger.warning("Document provider failed for %s (%s)", ticker, type(exc).__name__)
    if news_by_ticker:
        evidence["news_by_ticker"] = news_by_ticker
    if documents_by_ticker:
        evidence["documents_by_ticker"] = documents_by_ticker
    web_results = _web_fallback(query)
    if web_results:
        evidence["web_results"] = web_results
    return web_results


def _best_of_models(query: str, intent: str, evidence: Dict[str, Any]) -> str:
    system = (
        "Answer only from verified evidence. Never invent missing values. Follow the required presentation exactly. "
        "Cite supplied web sources inline. Do not mention internal routing or models."
    )
    user = (f"Question: {query}\nIntent: {intent}\nRequired presentation: {instruction_for(intent)}\n"
            f"Verified evidence: {json.dumps(evidence, default=str)}")
    candidates: List[str] = []
    for candidate_model in ("qwen", "gemma", "deepseek"):
        try:
            candidate = NeysaService.chat_complete(
                system_prompt=system, user_prompt=user, model=candidate_model,
                temperature=0.1, max_tokens=1800,
            ).strip()
            if candidate and candidate not in candidates:
                candidates.append(candidate)
        except Exception as exc:
            logger.warning("Candidate model failed (%s)", type(exc).__name__)
    if not candidates:
        return MISSING_DATA_RESPONSE
    if len(candidates) == 1:
        return candidates[0]
    try:
        selected = _model_json(
            "Select the candidate that most precisely answers the question, follows the requested format, and makes "
            "no unsupported claims. Return JSON with bestIndex (zero-based) and reason.",
            f"Question: {query}\nEvidence: {json.dumps(evidence, default=str)}\nCandidates: {json.dumps(candidates)}",
            model="qwen",
        )
        index = int(selected.get("bestIndex", 0))
        return candidates[index] if 0 <= index < len(candidates) else candidates[0]
    except Exception:
        return candidates[0]


def run(
    query: str,
    context: Optional[Dict[str, Any]] = None,
    route_decision: Optional[Dict[str, Any]] = None,
) -> Dict[str, Any]:
    decision = route_decision or QueryClassifier.classify(query)
    intent = decision.get("intent", "UNKNOWN_OR_UNSUPPORTED")
    model = decision.get("selected_llm") or "qwen"

    if intent in DIRECT_INTENTS and not decision.get("use_agent"):
        return {"answer": _direct_answer(query, model, intent), "route_decision": decision, "sources": []}
    if intent == "UNKNOWN_OR_UNSUPPORTED":
        return {"answer": MISSING_DATA_RESPONSE, "route_decision": decision, "sources": []}

    evidence: Dict[str, Any] = {}
    resolved: Dict[str, Any] = {}
    if intent in DATABASE_INTENTS:
        if context:
            evidence["database_context"] = context
    elif intent == "STOCK_PRICE_QUERY":
        market, resolved = _fetch_market_data(query, comparison=False, scope="quote")
        evidence["market_data"] = market
    elif intent == "STOCK_FUNDAMENTALS_QUERY":
        market, resolved = _fetch_market_data(query, comparison=False, scope="fundamentals")
        evidence["market_data"] = market
    elif intent == "STOCK_COMPARISON_QUERY":
        market, resolved = _fetch_market_data(query, comparison=True, scope="fundamentals")
        evidence["market_data"] = market
    elif intent == "MARKET_NEWS_QUERY":
        news, resolved = _fetch_news(query)
        evidence["news"] = news

    web_results = _augment_with_all_providers(query, evidence, context)

    if intent == "STOCK_COMPARISON_QUERY":
        comparison = build_comparison(query, evidence.get("market_data", []))
        return {
            "answer": comparison["answer"], "comparison": comparison,
            "route_decision": decision, "resolved": resolved,
            "sources": _collect_sources(evidence, web_results),
        }

    if not _is_sufficient(query, evidence):
        return {
            "answer": MISSING_DATA_RESPONSE,
            "route_decision": decision,
            "resolved": resolved,
            "sources": _collect_sources(evidence, web_results),
        }

    answer = _best_of_models(query, intent, evidence)
    return {
        "answer": answer,
        "route_decision": decision,
        "resolved": resolved,
        "market_data": (evidence.get("market_data") or [{}])[0] if evidence.get("market_data") else {},
        "sources": _collect_sources(evidence, web_results),
    }
