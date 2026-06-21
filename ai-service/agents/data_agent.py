from models.agent_state import AgentState
from services.finance_service import FinanceService
from services.market_provider_service import MarketProviderService
from services.qdrant_service import QdrantService
from services.web_search_service import WebSearchService
from services.gemini_service import GeminiService
from services.query_classifier import QueryClassifier


def run(state: AgentState) -> dict:
    print("Agent 1: Data gathering and query classification...")
    ticker = state.get("ticker", "")
    mode   = state.get("mode", "deep")
    query  = state.get("query", "")

    # ── 1. Classify the query intent ────────────────────────────────────────
    query_intent = QueryClassifier.classify(query, ticker)

    # ── 2. Fetch company fundamentals ───────────────────────────────────────
    try:
        company_data = MarketProviderService.get_company_data(ticker)
        if not company_data:
            raise LookupError("No verified company data returned")
    except Exception as exc:
        print(f"Failed to fetch fundamentals for {ticker}: {exc}. Using fallback dict.")
        company_data = {
            "ticker": ticker,
            "name": ticker,
            "currency": "INR" if ticker.endswith(".NS") or ticker.endswith(".BO") else "USD",
            "price": None,
            "change": None,
            "changePercent": None,
            "dataStatus": "unavailable",
            "description": f"Live financial data for {ticker} is currently unavailable.",
            "historicalData": [],
            "financials": [],
            "peers": []
        }

    sector       = company_data.get("sector", "General")
    company_name = company_data.get("name", ticker)

    # ── 3. Fetch recent news (always needed for any query) ───────────────────
    news_items = WebSearchService.search(ticker, max_results=5)

    # ── 4. Sector analysis (skip for lite-mode news-only queries) ────────────
    sector_analysis = ""
    if not query_intent.get("lite_mode") or query_intent.get("needs_fundamentals"):
        print(f"Generating sector analysis for '{sector}'...")
        sector_analysis = GeminiService.analyse_sector(sector, ticker, company_name)

    # ── 5. RAG chunks (institutional mode only) ──────────────────────────────
    rag_chunks = []
    if mode == "institutional":
        chunks = QdrantService.query_document(
            ticker, "operating margin, long-term debt, revenue guidance"
        )
        rag_chunks = [f"[Source: {c['fileName']}] {c['text']}" for c in chunks]

    print(
        f"Data Agent: ticker={ticker} | intent={query_intent.get('intent')} | "
        f"lite_mode={query_intent.get('lite_mode')} | "
        f"company='{company_name}' | sector='{sector}'"
    )

    return {
        "ticker":         ticker,
        "company_data":   company_data,
        "news_items":     news_items,
        "rag_chunks":     rag_chunks,
        "sector_analysis": sector_analysis,
        "query_intent":   query_intent,
    }
