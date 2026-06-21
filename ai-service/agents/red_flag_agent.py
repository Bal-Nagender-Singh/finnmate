import json
from models.agent_state import AgentState
from services.neysa_service import NeysaService
from agents.runtime import number, parse_json_object, string_list

def run(state: AgentState) -> dict:
    print("Agent 7: Red flag risk analysis...")
    ticker       = state.get("ticker", "")
    company_data = state.get("company_data", {})

    prompt = (
        f"Identify the top 4-5 RED FLAGS (risks, concerns, headwinds) for {ticker}.\n\n"
        f"Company Profile: {json.dumps(company_data)}\n\n"
        "Focus on:\n"
        "- Debt level concerns or rising leverage\n"
        "- Declining margins or revenue deceleration\n"
        "- Competitive threats or market share erosion\n"
        "- Regulatory, legal, or geopolitical risks\n"
        "- Promoter holding trends or governance flags\n"
        "- Sector-specific headwinds\n"
        "- Valuation risk if overpriced\n\n"
        "Return ONLY valid JSON:\n"
        '{"riskScore": 30, "flags": ["specific risk with data point", "specific risk with data point"]}'
    )

    response = NeysaService.chat_complete(
        system_prompt=(
            "You are a Risk Intelligence Analyst at a hedge fund. "
            "Identify concrete, data-backed risk factors with specific evidence."
        ),
        user_prompt=prompt,
        model="deepseek",
        json_mode=True,
        temperature=0.3,
        max_tokens=800,
    )

    parsed = parse_json_object(response) or {}
    result = {"red_flags": string_list(parsed.get("flags"), limit=5)}
    score = number(parsed.get("riskScore"), minimum=0, maximum=100)
    if score is not None:
        result["scores"] = {**state.get("scores", {}), "riskScore": score}
    return result
