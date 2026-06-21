from models.agent_state import AgentState
from services.neysa_service import NeysaService

def run(state: AgentState) -> dict:
    print("Agent 18: Portfolio advisory...")
    ticker       = state.get("ticker", "")
    query        = state.get("query", "")
    risk_rating  = state.get("scores", {}).get("risk")
    classification = state.get("classification", "Fairly Valued")
    company_data = state.get("company_data", {})
    score        = state.get("scores", {}).get("overallScore")

    prompt = (
        f"Provide portfolio allocation and rebalancing advice for {ticker}.\n"
        f"User's question: '{query}'\n\n"
        f"Stock Profile:\n"
        f"- Overall Score: {score}/100\n"
        f"- Risk Resilience: {risk_rating}/100\n"
        f"- Valuation: {classification}\n"
        f"- Sector: {company_data.get('sector', 'Unknown')}\n"
        f"- Beta: {company_data.get('beta', 'N/A')}\n\n"
        "Give practical advice on:\n"
        "1. Recommended portfolio weight (e.g., 3-5% for moderate risk)\n"
        "2. Position sizing by investor risk profile (conservative / moderate / aggressive)\n"
        "3. Stop-loss and rebalancing triggers\n"
        "4. Complementary holdings to reduce concentration risk\n\n"
        "Write in 2-3 concise paragraphs."
    )

    result = NeysaService.chat_complete(
        system_prompt=(
            "You are an AI Portfolio Advisor specializing in risk-adjusted asset allocation. "
            "Provide practical, specific allocation guidance."
        ),
        user_prompt=prompt,
        model="deepseek",
        temperature=0.3,
        max_tokens=700,
    )

    return {"portfolio_advice": result}
