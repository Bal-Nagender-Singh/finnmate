"""Final evidence-grounded synthesis agent."""

import json

from agents.runtime import INSUFFICIENT_EVIDENCE, number, parse_json_object, text
from agents.response_formats import instruction_for
from models.agent_state import AgentState
from services.neysa_service import NeysaService


def _findings(state: AgentState) -> dict:
    """Expose only actual upstream outputs; omit empty placeholders."""
    keys = (
        "company_data", "sector_analysis", "peers_table", "alternatives", "green_flags", "red_flags",
        "dcf_fair_value", "margin_of_safety", "classification", "earnings_insights", "news_sentiment",
        "market_insights", "economic_insights", "scores", "grade", "bull_thesis", "bear_thesis",
        "target_price", "detected_events", "portfolio_advice", "watchlist_insights",
    )
    return {key: state.get(key) for key in keys if state.get(key) not in (None, "", [], {})}


def run(state: AgentState) -> dict:
    print("Agent 20: Evidence-grounded final synthesis...")
    ticker = state.get("ticker", "")
    query = state.get("query", "")
    intent = state.get("query_intent") or {}
    intent_name = intent.get("intent", "")
    evidence = _findings(state)

    system_prompt = (
        "You are Finnmate's final financial response writer. Answer exactly the user's question from the supplied "
        "evidence. Do not repeat upstream claims that are unsupported by company data, source-backed news, or "
        "documents. Never create a recommendation merely to fill the schema. If a recommendation was not requested, "
        "use HOLD only as an internal schema value and leave whyBuy/whyAvoid empty. If evidence is insufficient, say "
        "so directly and set confidenceScore to 0. The executiveSummary may contain Markdown. Return valid JSON only."
    )
    user_prompt = (
        f"Ticker: {ticker}\nQuestion: {query}\nIntent: {json.dumps(intent, default=str)}\n"
        f"Evidence: {json.dumps(evidence, default=str)}\n"
        f"Required presentation: {instruction_for(intent_name)}\n\n"
        "Return: {\"verdict\":\"BUY|HOLD|SELL\",\"confidenceScore\":0,"
        "\"executiveSummary\":\"direct answer\",\"whyBuy\":\"\",\"whyAvoid\":\"\"}"
    )
    response = NeysaService.chat_complete(
        system_prompt=system_prompt,
        user_prompt=user_prompt,
        model="deepseek",
        json_mode=True,
        temperature=0.1,
        max_tokens=3000,
    )
    parsed = parse_json_object(response) or {}
    verdict = parsed.get("verdict") if parsed.get("verdict") in {"BUY", "HOLD", "SELL"} else "HOLD"
    confidence = number(parsed.get("confidenceScore"), minimum=0, maximum=100)
    summary = text(parsed.get("executiveSummary"))
    if not summary:
        summary, confidence = INSUFFICIENT_EVIDENCE, 0
    return {
        "final_verdict": verdict,
        "confidence_score": int(confidence or 0),
        "executive_summary": summary,
        "why_buy": text(parsed.get("whyBuy")),
        "why_avoid": text(parsed.get("whyAvoid")),
    }
