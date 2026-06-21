import json
from models.agent_state import AgentState
from services.neysa_service import NeysaService
from agents.runtime import number, parse_json_object, text

def run(state: AgentState) -> dict:
    print("Agent 8: DCF valuation...")
    ticker       = state.get("ticker", "")
    query        = state.get("query", "")
    company_data = state.get("company_data", {})
    price        = number(company_data.get("price"), minimum=0)
    pe_ratio     = company_data.get("peRatio")
    pb_ratio     = company_data.get("pbRatio")
    ev_ebitda    = company_data.get("evToEbitda")
    financials   = company_data.get("financials", [])
    market_cap   = company_data.get("marketCap")
    currency     = company_data.get("currency", "INR")

    prompt = (
        f"Perform a comprehensive valuation analysis for {ticker}.\n"
        f"User's question: '{query}'\n\n"
        f"Current Market Price: {currency} {price}\n"
        f"Market Cap: {market_cap}\n"
        f"Trailing PE: {pe_ratio} | PB: {pb_ratio} | EV/EBITDA: {ev_ebitda}\n\n"
        f"Financial Statements:\n{json.dumps(financials, indent=2)}\n\n"
        "Tasks:\n"
        "1. Estimate DCF intrinsic value using a 3-stage growth model\n"
        "   - Use actual revenue/FCF from statements as base\n"
        "   - Apply realistic growth rates based on historical trends\n"
        "   - Use appropriate discount rate (WACC) for the sector\n"
        "2. Compare current valuation multiples vs. sector/historical norms\n"
        "3. Classify as: Undervalued | Fairly Valued | Overvalued\n"
        "4. Calculate margin of safety (current price vs intrinsic value)\n\n"
        "Return ONLY valid JSON:\n"
        '{"dcfFairValue": 250.0, "classification": "Undervalued", "peVSector": "explanation", "marginOfSafety": 15.5}'
    )

    response = NeysaService.chat_complete(
        system_prompt=(
            "You are a quantitative Valuation Expert specializing in DCF modeling and "
            "relative valuation (PE, PB, EV/EBITDA). Use rigorous financial reasoning."
        ),
        user_prompt=prompt,
        model="gemma",      # Gemma 4 26B — strong reasoning for math-heavy DCF
        json_mode=True,
        temperature=0.1,    # Low temp for deterministic financial math
        max_tokens=1500,
    )

    parsed = parse_json_object(response) or {}
    fair_value = number(parsed.get("dcfFairValue"), minimum=0)
    margin = number(parsed.get("marginOfSafety"))
    classification = text(parsed.get("classification"))
    if classification not in {"Undervalued", "Fairly Valued", "Overvalued"}:
        classification = "Insufficient Data"
    result = {"dcf_fair_value": fair_value, "classification": classification, "margin_of_safety": margin}
    peer_context = text(parsed.get("peVSector"))
    if peer_context:
        result["market_insights"] = {**state.get("market_insights", {}), "peVSector": peer_context}
    return result
