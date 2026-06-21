import json
from models.agent_state import AgentState
from services.neysa_service import NeysaService

def run(state: AgentState) -> dict:
    print("Agent 2: Fundamental analysis...")
    ticker = state.get("ticker", "")
    query  = state.get("query", "")
    company_data = state.get("company_data", {})
    financials   = company_data.get("financials", [])
    price  = company_data.get("price", 0.0)
    pe     = company_data.get("peRatio")
    pb     = company_data.get("pbRatio")
    roe    = company_data.get("roe")
    market_cap = company_data.get("marketCap")

    prompt = (
        f"Perform a rigorous fundamental analysis for {ticker} ({company_data.get('name', ticker)}).\n"
        f"User's question: '{query}'\n\n"
        f"Current Price: {price} | PE: {pe} | PB: {pb} | ROE: {roe} | Market Cap: {market_cap}\n\n"
        f"Annual Financial Statements (last 3 years):\n{json.dumps(financials, indent=2)}\n\n"
        "Analyze:\n"
        "1. Revenue growth trajectory (YoY %)\n"
        "2. Profit margin trends (Operating + Net)\n"
        "3. Return metrics: ROE, ROCE\n"
        "4. Debt-to-equity and leverage health\n"
        "5. Free cash flow conversion\n"
        "6. Capital efficiency and asset turnover\n"
        "Give specific numbers. Write in a professional investment research tone."
    )

    result = NeysaService.chat_complete(
        system_prompt=(
            "You are a Senior Fundamental Analyst at a top-tier investment bank. "
            "Assess balance sheets, income trends, and capital allocation efficiency with precision."
        ),
        user_prompt=prompt,
        model="deepseek",
        temperature=0.2,
        max_tokens=1500,
    )

    return {
        "market_insights": {
            **state.get("market_insights", {}),
            "fundamentalSummary": result,
        }
    }
