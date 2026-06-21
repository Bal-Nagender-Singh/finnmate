import json
from models.agent_state import AgentState
from services.neysa_service import NeysaService
from services.web_search_service import WebSearchService
from agents.runtime import INSUFFICIENT_EVIDENCE, parse_json_object

def run(state: AgentState) -> dict:
    print("Agent 12: Economic intelligence...")
    ticker       = state.get("ticker", "")
    company_data = state.get("company_data", {})
    is_indian    = ticker.endswith('.NS') or ticker.endswith('.BO')
    query        = state.get("query", "")
    market = "India RBI inflation USD INR" if is_indian else "US Federal Reserve inflation dollar"
    web_evidence = WebSearchService.search_web(f"current {market} macroeconomic indicators", max_results=6)
    if not web_evidence:
        return {"economic_insights": {"status": "unavailable", "error": INSUFFICIENT_EVIDENCE}}

    prompt = (
        f"Analyze the macroeconomic environment relevant to {ticker}.\n"
        f"User's question: '{query}'\n"
        f"Market: {'India (NSE/BSE)' if is_indian else 'US Markets'}\n\n"
        f"Current web evidence:\n{json.dumps(web_evidence)}\n\n"
        "Assess the following with sourced figures only:\n"
        + (
            "1. RBI repo rate and monetary policy stance\n"
            "2. India CPI inflation trend\n"
            "3. USD/INR exchange rate impact\n"
            "4. Crude oil price impact on the company/sector\n"
            "5. Government spending and fiscal policy relevance\n"
            "6. FII/DII flow trends\n"
            if is_indian else
            "1. Federal Reserve interest rate stance\n"
            "2. US CPI inflation trend\n"
            "3. DXY dollar index impact\n"
            "4. Crude oil / commodity price impact\n"
            "5. US GDP growth outlook\n"
            "6. S&P 500 valuation context\n"
        ) +
        "\nReturn ONLY valid JSON:\n"
        '{"macroImpact": "summary of relevance to this stock", "keyIndicators": {"interestRates": "value/stance", "inflation": "CPI figure", "currencyPair": "value", "oilImpact": "assessment"}}'
    )

    response = NeysaService.chat_complete(
        system_prompt=(
            "You are a Macroeconomic Intelligence Expert. "
            "Synthesize central bank policy, inflation data, and currency dynamics "
            "as they relate to equity investments."
        ),
        user_prompt=prompt,
        model="gemma",      # Gemma — strong at reasoning-heavy economic analysis
        json_mode=True,
        temperature=0.2,
        max_tokens=700,
    )

    parsed = parse_json_object(response)
    return {"economic_insights": parsed or {"status": "unavailable", "error": INSUFFICIENT_EVIDENCE}}
