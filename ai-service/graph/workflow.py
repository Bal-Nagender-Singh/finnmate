"""
Finnmate AI Agent Workflow — LangGraph StateGraph

Routing strategy:
  - data_agent runs FIRST and classifies the query intent via QueryClassifier
  - If mode == 'quick'  → quick_cio_agent (minimal, fast)
  - If lite_mode=True   → selective_pipeline (only relevant nodes → cio_agent)
  - If needs_full=True  → full 20-agent deep pipeline
"""

from langgraph.graph import StateGraph, START, END
from models.agent_state import AgentState

# ── Import agent run functions ─────────────────────────────────────────────
from agents.data_agent                import run as data_agent
from agents.fundamental_agent         import run as fundamental_agent
from agents.competitor_discovery_agent import run as competitor_discovery_agent
from agents.peer_comparison_agent     import run as peer_comparison_agent
from agents.alternative_opportunity_agent import run as alternative_opportunity_agent
from agents.green_flag_agent          import run as green_flag_agent
from agents.red_flag_agent            import run as red_flag_agent
from agents.valuation_agent           import run as valuation_agent
from agents.earnings_call_agent       import run as earnings_call_agent
from agents.news_intelligence_agent   import run as news_intelligence_agent
from agents.market_intelligence_agent import run as market_intelligence_agent
from agents.economic_intelligence_agent import run as economic_intelligence_agent
from agents.investment_score_agent    import run as investment_score_agent
from agents.target_price_agent        import run as target_price_agent
from agents.event_detection_agent     import run as event_detection_agent
from agents.bull_thesis_agent         import run as bull_thesis_agent
from agents.bear_thesis_agent         import run as bear_thesis_agent
from agents.portfolio_advisor_agent   import run as portfolio_advisor_agent
from agents.watchlist_intelligence_agent import run as watchlist_intelligence_agent
from agents.cio_agent                 import run as cio_agent


# ── Lite pipeline agents ───────────────────────────────────────────────────
# These are minimal wrappers that pass-through state unchanged when not needed.

def passthrough_node(label: str):
    """Factory: returns a no-op agent that logs a skip message."""
    def _run(state: AgentState) -> dict:
        print(f"Skipping {label} (not needed for this query).")
        return {}
    _run.__name__ = f"skip_{label}"
    return _run


# ── Quick CIO (fast path) ──────────────────────────────────────────────────
def quick_cio_agent(state: AgentState) -> dict:
    print("Quick agent: Running fast-path analysis...")
    company_data = state.get("company_data", {})
    ticker  = state.get("ticker", "")
    price   = company_data.get("price")
    pe      = company_data.get("peRatio")
    query   = state.get("query", "")

    from services.neysa_service import NeysaService
    from agents.runtime import INSUFFICIENT_EVIDENCE, number, parse_json_object, text
    import json

    prompt = (
        f"Answer the user's financial question about {ticker}. "
        f"Current Price: {price}. PE: {pe}. Query: '{query}'\n"
        f"Company data summary: {json.dumps(company_data)}\n\n"
        "Identify exactly what was asked and answer only that. Do not add unrelated analysis or a recommendation "
        "unless requested. Keep a simple factual answer to one or two sentences. "
        "Return JSON: "
        '{"verdict":"BUY","confidenceScore":72,"executiveSummary":"...","whyBuy":"...","whyAvoid":"..."}'
    )

    response = NeysaService.chat_complete(
        system_prompt=(
            "You are Finnmate's financial question-answering agent. Answer only what the user asked using the "
            "provided data. Never invent missing facts. Use HOLD only as a schema placeholder when no verdict was requested."
        ),
        user_prompt=prompt,
        model="deepseek",
        json_mode=True,
        temperature=0.3,
        max_tokens=1000,
    )

    parsed = parse_json_object(response) or {}
    verdict = parsed.get("verdict") if parsed.get("verdict") in {"BUY", "HOLD", "SELL"} else "HOLD"
    confidence = number(parsed.get("confidenceScore"), minimum=0, maximum=100)
    summary = text(parsed.get("executiveSummary"))
    if not summary:
        summary, confidence = INSUFFICIENT_EVIDENCE, 0
    return {"final_verdict": verdict, "confidence_score": int(confidence or 0),
            "executive_summary": summary, "why_buy": text(parsed.get("whyBuy")),
            "why_avoid": text(parsed.get("whyAvoid"))}


# ── Lite pipeline: runs a minimal set of selected agents ──────────────────
def lite_fundamental_agent(state: AgentState) -> dict:
    intent = state.get("query_intent", {})
    if intent.get("needs_fundamentals"):
        return fundamental_agent(state)
    return {"ticker": state.get("ticker")}

def lite_valuation_agent(state: AgentState) -> dict:
    intent = state.get("query_intent", {})
    if intent.get("needs_valuation"):
        return valuation_agent(state)
    return {"ticker": state.get("ticker")}

def lite_news_agent(state: AgentState) -> dict:
    intent = state.get("query_intent", {})
    if intent.get("needs_news"):
        return news_intelligence_agent(state)
    return {"ticker": state.get("ticker")}

def lite_peer_agent(state: AgentState) -> dict:
    intent = state.get("query_intent", {})
    if intent.get("needs_peers"):
        # Need peers list first
        peers_result = competitor_discovery_agent(state)
        # Temporarily inject peers into state-like dict for peer_comparison
        temp_state = {**state, **peers_result}
        comparison = peer_comparison_agent(temp_state)
        return {**peers_result, **comparison}
    return {"ticker": state.get("ticker")}

def lite_macro_agent(state: AgentState) -> dict:
    intent = state.get("query_intent", {})
    if intent.get("needs_macro"):
        return economic_intelligence_agent(state)
    return {"ticker": state.get("ticker")}

def lite_event_agent(state: AgentState) -> dict:
    intent = state.get("query_intent", {})
    if intent.get("needs_events"):
        return event_detection_agent(state)
    return {"ticker": state.get("ticker")}

def lite_flags_agent(state: AgentState) -> dict:
    """Run both green and red flag agents (used in lite-mode for context)."""
    intent = state.get("query_intent", {})
    if not (intent.get("needs_portfolio") or intent.get("needs_valuation")):
        return {}
    g = green_flag_agent(state)
    r = red_flag_agent(state)
    merged_scores = {**(g.get("scores") or {}), **(r.get("scores") or {})}
    return {
        "green_flags": g.get("green_flags", []),
        "red_flags":   r.get("red_flags", []),
        "scores":      merged_scores,
    }

def lite_score_node(state: AgentState) -> dict:
    intent = state.get("query_intent", {})
    if not (intent.get("needs_portfolio") or intent.get("needs_valuation")):
        return {}
    return investment_score_agent(state)


# ── Build the workflow ────────────────────────────────────────────────────
workflow = StateGraph(AgentState)

# Core nodes (always present)
workflow.add_node("data_agent",        data_agent)
workflow.add_node("quick_cio_agent",   quick_cio_agent)

# ── Full pipeline nodes ───────────────────────────────────────────────────
workflow.add_node("fundamental_agent", fundamental_agent)
workflow.add_node("comp_discovery",    competitor_discovery_agent)
workflow.add_node("peer_comparison",   peer_comparison_agent)
workflow.add_node("alt_opportunity",   alternative_opportunity_agent)
workflow.add_node("green_flag",        green_flag_agent)
workflow.add_node("red_flag",          red_flag_agent)
workflow.add_node("valuation_agent",   valuation_agent)
workflow.add_node("earnings_call",     earnings_call_agent)
workflow.add_node("news_intel",        news_intelligence_agent)
workflow.add_node("market_intel",      market_intelligence_agent)
workflow.add_node("eco_intel",         economic_intelligence_agent)
workflow.add_node("invest_score",      investment_score_agent)
workflow.add_node("bull_thesis_node",  bull_thesis_agent)
workflow.add_node("bear_thesis_node",  bear_thesis_agent)
workflow.add_node("target_price_node", target_price_agent)
workflow.add_node("event_detection",   event_detection_agent)
workflow.add_node("portfolio_advisor", portfolio_advisor_agent)
workflow.add_node("watchlist_agent",   watchlist_intelligence_agent)
workflow.add_node("cio_agent",         cio_agent)

# ── Lite pipeline nodes ───────────────────────────────────────────────────
workflow.add_node("lite_fundamental",  lite_fundamental_agent)
workflow.add_node("lite_valuation",    lite_valuation_agent)
workflow.add_node("lite_news",         lite_news_agent)
workflow.add_node("lite_peer",         lite_peer_agent)
workflow.add_node("lite_macro",        lite_macro_agent)
workflow.add_node("lite_event",        lite_event_agent)
workflow.add_node("lite_flags",        lite_flags_agent)
workflow.add_node("lite_score",        lite_score_node)
workflow.add_node("lite_cio",          cio_agent)  # same CIO, different label


# ── Entry point ────────────────────────────────────────────────────────────
workflow.set_entry_point("data_agent")


# ── Mode router (after data_agent) ─────────────────────────────────────────
def route_mode(state: AgentState) -> str:
    mode         = state.get("mode", "deep")
    query_intent = state.get("query_intent", {})

    if mode == "quick":
        return "quick_cio_agent"
    if query_intent.get("lite_mode", False):
        return "lite_pipeline"
    return "full_pipeline"

workflow.add_conditional_edges(
    "data_agent",
    route_mode,
    {
        "quick_cio_agent": "quick_cio_agent",
        "lite_pipeline":   "lite_fundamental",
        "full_pipeline":   "fundamental_agent",
    }
)


# ── Full pipeline edges ────────────────────────────────────────────────────
workflow.add_edge("fundamental_agent", "comp_discovery")
workflow.add_edge("comp_discovery",    "peer_comparison")
workflow.add_edge("peer_comparison",   "alt_opportunity")

# Parallel fork
workflow.add_edge("alt_opportunity", "green_flag")
workflow.add_edge("alt_opportunity", "red_flag")
workflow.add_edge("alt_opportunity", "valuation_agent")
workflow.add_edge("alt_opportunity", "earnings_call")
workflow.add_edge("alt_opportunity", "news_intel")
workflow.add_edge("alt_opportunity", "market_intel")
workflow.add_edge("alt_opportunity", "eco_intel")

# Join into invest_score
workflow.add_edge("green_flag",      "invest_score")
workflow.add_edge("red_flag",        "invest_score")
workflow.add_edge("valuation_agent", "invest_score")
workflow.add_edge("earnings_call",   "invest_score")
workflow.add_edge("news_intel",      "invest_score")
workflow.add_edge("market_intel",    "invest_score")
workflow.add_edge("eco_intel",       "invest_score")

# Fork into theses / targets
workflow.add_edge("invest_score",    "bull_thesis_node")
workflow.add_edge("invest_score",    "bear_thesis_node")
workflow.add_edge("invest_score",    "target_price_node")
workflow.add_edge("invest_score",    "event_detection")

# Join into portfolio advisor
workflow.add_edge("bull_thesis_node",  "portfolio_advisor")
workflow.add_edge("bear_thesis_node",  "portfolio_advisor")
workflow.add_edge("target_price_node", "portfolio_advisor")
workflow.add_edge("event_detection",   "portfolio_advisor")

# Final sequence
workflow.add_edge("portfolio_advisor", "watchlist_agent")
workflow.add_edge("watchlist_agent",   "cio_agent")
workflow.add_edge("cio_agent",         END)


# ── Lite pipeline edges ─────────────────────────────────────────────────────
workflow.add_edge("lite_fundamental",  "lite_valuation")
workflow.add_edge("lite_valuation",    "lite_news")
workflow.add_edge("lite_news",         "lite_peer")
workflow.add_edge("lite_peer",         "lite_macro")
workflow.add_edge("lite_macro",        "lite_event")
workflow.add_edge("lite_event",        "lite_flags")
workflow.add_edge("lite_flags",        "lite_score")
workflow.add_edge("lite_score",        "lite_cio")
workflow.add_edge("lite_cio",          END)


# ── Quick path end ──────────────────────────────────────────────────────────
workflow.add_edge("quick_cio_agent", END)


# ── Compile ─────────────────────────────────────────────────────────────────
graph = workflow.compile()
