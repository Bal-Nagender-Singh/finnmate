import json
from models.agent_state import AgentState
from services.neysa_service import NeysaService
from agents.runtime import parse_json_object

def run(state: AgentState) -> dict:
    print("Agent 3: Competitor discovery...")
    ticker       = state.get("ticker", "")
    company_data = state.get("company_data", {})
    name         = company_data.get("name", ticker)
    sector       = company_data.get("sector", "Technology")
    industry     = company_data.get("industry", "")
    is_indian    = ticker.endswith('.NS') or ticker.endswith('.BO')

    prompt = (
        f"Identify the top 3-4 direct listed competitors for {ticker} ({name}).\n"
        f"Sector: {sector} | Industry: {industry}\n"
        f"Exchange: {'NSE/BSE (India)' if is_indian else 'US Markets'}\n\n"
        "Rules:\n"
        "- Return NSE tickers with .NS suffix for Indian stocks (e.g. INFY.NS)\n"
        "- Return plain US tickers for US stocks (e.g. MSFT)\n"
        "- Only include DIRECT competitors in the same business\n"
        "- Exclude the queried stock itself\n\n"
        "Return ONLY valid JSON:\n"
        '{"peers": ["TICKER1.NS", "TICKER2.NS", "TICKER3.NS"], "reasoning": "brief one-line justification"}'
    )

    response = NeysaService.chat_complete(
        system_prompt=(
            "You are a Competitor Intelligence Analyst. "
            "Identify direct market peers for the given stock using your knowledge of industry structure."
        ),
        user_prompt=prompt,
        model="qwen",       # Qwen 3.6 27B — excellent structured JSON / tool-calling
        json_mode=True,
        temperature=0.1,
        max_tokens=512,
    )

    parsed = parse_json_object(response) or {}
    candidates = parsed.get("peers") if isinstance(parsed.get("peers"), list) else []
    known_peers = company_data.get("peers") if isinstance(company_data.get("peers"), list) else []
    candidates = candidates or known_peers
    base = ticker.split(".")[0].upper()
    peers = []
    for candidate in candidates:
        peer = str(candidate).strip().upper()
        if peer and peer.split(".")[0] != base and peer not in peers:
            peers.append(peer)
    return {"peers": peers[:4]}
