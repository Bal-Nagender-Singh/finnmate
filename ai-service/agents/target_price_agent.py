import json
from models.agent_state import AgentState
from services.neysa_service import NeysaService
from agents.runtime import number, parse_json_object

def run(state: AgentState) -> dict:
    print("Agent 14: Target price estimation...")
    ticker       = state.get("ticker", "")
    company_data = state.get("company_data", {})
    price        = number(company_data.get("price"), minimum=0)
    pe_ratio     = company_data.get("peRatio")
    financials   = company_data.get("financials", [])
    dcf_value    = number(state.get("dcf_fair_value"), minimum=0)
    green_flags  = state.get("green_flags", [])
    currency     = company_data.get("currency", "INR")

    prompt = (
        f"Estimate a 12-month price target for {ticker}.\n\n"
        f"Current Price: {currency} {price}\n"
        f"DCF Intrinsic Value: {currency} {dcf_value}\n"
        f"Trailing PE: {pe_ratio}\n\n"
        f"Historical Financials:\n{json.dumps(financials[-2:] if len(financials) >= 2 else financials, indent=2)}\n\n"
        f"Growth Catalysts:\n{json.dumps(green_flags)}\n\n"
        "Method: Blend DCF value + peer multiple expansion + earnings growth trajectory.\n"
        "Provide a base-case, bull-case, and bear-case target.\n\n"
        "Return ONLY valid JSON:\n"
        '{"targetPrice": 220.0, "bullCase": 260.0, "bearCase": 175.0, "upsidePercent": 15.0, "horizon": "12 Months", "methodology": "brief explanation"}'
    )

    response = NeysaService.chat_complete(
        system_prompt=(
            "You are a Quantitative Equity Strategist. "
            "Derive precise price targets using DCF blended with comparable company multiples."
        ),
        user_prompt=prompt,
        model="gemma",      # Gemma — strong numerical reasoning for price targeting
        json_mode=True,
        temperature=0.1,
        max_tokens=600,
    )

    parsed = parse_json_object(response) or {}
    return {"target_price": number(parsed.get("targetPrice"), minimum=0)}
