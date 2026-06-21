import json
from models.agent_state import AgentState
from services.neysa_service import NeysaService

def run(state: AgentState) -> dict:
    print("Agent 5: Alternative opportunity scan...")
    ticker      = state.get("ticker", "")
    peers_table = state.get("peers_table", [])

    if not peers_table:
        return {"alternatives": []}

    prompt = (
        f"Review peer comparison data for {ticker} and identify if any competitor "
        f"offers a potentially superior investment opportunity right now.\n\n"
        f"Peer Data:\n{json.dumps(peers_table, indent=2)}\n\n"
        "Evaluate based on:\n"
        "- Lower PE (cheaper valuation)\n"
        "- Higher Net Margin (more profitable)\n"
        "- Higher Revenue Growth (faster growing)\n"
        "- Higher ROE (better capital efficiency)\n\n"
        "Only flag alternatives that are clearly superior on at least 2 dimensions.\n\n"
        "Return ONLY valid JSON:\n"
        '{"alternatives": [{"ticker": "TICKER.NS", "reason": "specific data-backed reason why this is better"}]}'
    )

    response = NeysaService.chat_complete(
        system_prompt=(
            "You are an Alternative Investment Opportunity Analyst. "
            "Identify superior risk-adjusted opportunities among comparable securities."
        ),
        user_prompt=prompt,
        model="qwen",       # Qwen — great at structured comparative evaluation
        json_mode=True,
        temperature=0.2,
        max_tokens=500,
    )

    try:
        parsed = json.loads(response)
        return {"alternatives": parsed.get("alternatives", [])}
    except Exception:
        return {"alternatives": []}
