import json
from models.agent_state import AgentState
from services.neysa_service import NeysaService

def run(state: AgentState) -> dict:
    print("Agent 16: Bull thesis...")
    ticker      = state.get("ticker", "")
    query       = state.get("query", "")
    green_flags = state.get("green_flags", [])
    company_data = state.get("company_data", {})
    financials  = company_data.get("financials", [])

    prompt = (
        f"Write a compelling, evidence-based Bull Case for {ticker} ({company_data.get('name', ticker)}).\n"
        f"User's question: '{query}'\n\n"
        f"Green Flags identified:\n{json.dumps(green_flags, indent=2)}\n\n"
        f"Latest financials:\n{json.dumps(financials[-1] if financials else {}, indent=2)}\n\n"
        "Structure the bull thesis as 3-4 numbered investment arguments. "
        "Each argument should have:\n"
        "- A bold headline\n"
        "- 2-3 sentences with specific data points\n"
        "- Why this creates upside potential\n\n"
        "Write in a confident, professional equity research analyst tone."
    )

    result = NeysaService.chat_complete(
        system_prompt=(
            "You are a Bullish Senior Equity Research Analyst at a top investment bank. "
            "Craft compelling investment theses backed by specific financial evidence."
        ),
        user_prompt=prompt,
        model="deepseek",
        temperature=0.4,
        max_tokens=1200,
    )

    return {"bull_thesis": result}
