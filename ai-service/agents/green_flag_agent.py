import json
from models.agent_state import AgentState
from services.neysa_service import NeysaService
from agents.runtime import number, parse_json_object, string_list

def run(state: AgentState) -> dict:
    print("Agent 6: Green flag analysis...")
    ticker       = state.get("ticker", "")
    company_data = state.get("company_data", {})
    financials   = company_data.get("financials", [])
    latest       = financials[-1] if financials else {}

    prompt = (
        f"Identify the top 4-5 GREEN FLAGS (strengths, catalysts, opportunities) for {ticker}.\n\n"
        f"Company Profile: {json.dumps(company_data)}\n\n"
        "Focus on:\n"
        "- Revenue or margin expansion signals\n"
        "- Strong FCF generation and capital efficiency\n"
        "- Competitive moats (brand, technology, market share)\n"
        "- Improving balance sheet metrics\n"
        "- Sector tailwinds or regulatory advantages\n"
        "- Management quality indicators\n\n"
        "Return ONLY valid JSON:\n"
        '{"opportunityScore": 85, "flags": ["specific flag with data point", "specific flag with data point"]}'
    )

    response = NeysaService.chat_complete(
        system_prompt=(
            "You are a Bullish Investment Catalyst Analyst. "
            "Find concrete, data-backed strengths and growth catalysts."
        ),
        user_prompt=prompt,
        model="deepseek",
        json_mode=True,
        temperature=0.3,
        max_tokens=800,
    )

    parsed = parse_json_object(response) or {}
    result = {"green_flags": string_list(parsed.get("flags"), limit=5)}
    score = number(parsed.get("opportunityScore"), minimum=0, maximum=100)
    if score is not None:
        result["scores"] = {**state.get("scores", {}), "opportunityScore": score}
    return result
