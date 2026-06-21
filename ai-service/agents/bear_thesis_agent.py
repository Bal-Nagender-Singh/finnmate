import json
from models.agent_state import AgentState
from services.neysa_service import NeysaService

def run(state: AgentState) -> dict:
    print("Agent 17: Bear thesis...")
    ticker       = state.get("ticker", "")
    query        = state.get("query", "")
    red_flags    = state.get("red_flags", [])
    company_data = state.get("company_data", {})
    financials   = company_data.get("financials", [])

    prompt = (
        f"Write a rigorous, evidence-based Bear Case for {ticker} ({company_data.get('name', ticker)}).\n"
        f"User's question: '{query}'\n\n"
        f"Red Flags identified:\n{json.dumps(red_flags, indent=2)}\n\n"
        f"Latest financials:\n{json.dumps(financials[-1] if financials else {}, indent=2)}\n\n"
        "Structure the bear thesis as 3-4 numbered risk arguments. "
        "Each argument should have:\n"
        "- A bold headline\n"
        "- 2-3 sentences explaining the specific risk with data\n"
        "- Why this creates downside risk\n\n"
        "Write in a cautious, professional risk analyst tone."
    )

    result = NeysaService.chat_complete(
        system_prompt=(
            "You are a Bearish Risk Analyst at a hedge fund. "
            "Identify and articulate concrete downside risks with specific evidence."
        ),
        user_prompt=prompt,
        model="deepseek",
        temperature=0.4,
        max_tokens=1200,
    )

    return {"bear_thesis": result}
