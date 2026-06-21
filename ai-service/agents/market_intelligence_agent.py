from models.agent_state import AgentState
from services.neysa_service import NeysaService

def run(state: AgentState) -> dict:
    print("Agent 11: Market intelligence...")
    ticker       = state.get("ticker", "")
    company_data = state.get("company_data", {})
    sector       = company_data.get("sector", "Technology")
    industry     = company_data.get("industry", "")
    query        = state.get("query", "")

    prompt = (
        f"Analyze the structural market trends for {ticker} in the {sector} / {industry} sector.\n"
        f"User's question: '{query}'\n\n"
        "Cover:\n"
        "1. Industry-level growth outlook (3-5 year CAGR)\n"
        "2. Structural tailwinds (technology shifts, regulation, demographics)\n"
        "3. Competitive dynamics (consolidation, new entrants, pricing power)\n"
        "4. India-specific sector context if applicable (PLI, government policy)\n"
        "5. Risk factors for the sector\n\n"
        "Write 2-3 professional paragraphs."
    )

    result = NeysaService.chat_complete(
        system_prompt=(
            "You are a Sector Intelligence Analyst covering Indian and global equity markets. "
            "Provide actionable, data-rich industry context."
        ),
        user_prompt=prompt,
        model="deepseek",
        temperature=0.3,
        max_tokens=900,
    )

    return {
        "market_insights": {
            **state.get("market_insights", {}),
            "sectorSummary": result,
        }
    }
