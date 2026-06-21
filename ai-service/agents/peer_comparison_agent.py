import json
from models.agent_state import AgentState
from services.neysa_service import NeysaService
from services.market_provider_service import MarketProviderService

def run(state: AgentState) -> dict:
    print("Agent 4: Peer comparison...")
    ticker = state.get("ticker", "")
    peers  = state.get("peers", [])

    # 1. Dynamically fetch real data for each peer
    peer_comparison_list = []
    for p in peers:
        try:
            p_data     = MarketProviderService.get_company_data(p)
            financials = p_data.get("financials", [])
            latest     = financials[-1] if financials else {}

            pe         = p_data.get("peRatio") or latest.get("peRatio")
            roe        = latest.get("roe") or p_data.get("roe")
            net_margin = latest.get("netMargin")
            rev_growth = latest.get("revenueGrowth")

            peer_comparison_list.append({
                "ticker":       p_data.get("ticker", p),
                "name":         p_data.get("name", p),
                "revenueGrowth": round(float(rev_growth), 2) if rev_growth is not None else None,
                "netMargin":    round(float(net_margin), 2) if net_margin is not None else None,
                "pe":           round(float(pe), 2) if pe is not None else None,
                "roe":          round(float(roe), 2) if roe is not None else None,
            })
        except Exception as e:
            print(f"Peer comparison data fetch failed for {p}: {e}")

    # 2. Ask Qwen to write a relative strength summary
    relative_strength = "No peer comparison data available."
    if peer_comparison_list:
        prompt = (
            f"Compare {ticker} with its direct competitors based on live financial data.\n\n"
            f"Peer Data:\n{json.dumps(peer_comparison_list, indent=2)}\n\n"
            "Write a structured relative-strength analysis:\n"
            "- Who leads on PE (cheaper)?\n"
            "- Who leads on Net Margin (most profitable)?\n"
            "- Who leads on Revenue Growth (fastest growing)?\n"
            "- Who leads on ROE (best capital efficiency)?\n"
            "- Overall: where does the queried stock stand?\n\n"
            "Return ONLY valid JSON:\n"
            '{"relativeStrength": "structured multi-line comparison paragraph"}'
        )

        response = NeysaService.chat_complete(
            system_prompt="You are a Peer Benchmarking Analyst at a leading equity research firm.",
            user_prompt=prompt,
            model="qwen",       # Qwen — great for structured comparative output
            json_mode=True,
            temperature=0.2,
            max_tokens=800,
        )

        try:
            parsed = json.loads(response)
            relative_strength = parsed.get("relativeStrength", relative_strength)
        except Exception:
            if peer_comparison_list:
                relative_strength = (
                    f"{ticker} benchmarked against: {', '.join(p['ticker'] for p in peer_comparison_list)}. "
                    "Comparative metrics span margins, PE ratios, and growth trajectories."
                )

    return {
        "peers_table": peer_comparison_list,
        "market_insights": {
            **state.get("market_insights", {}),
            "relativeStrength": relative_strength,
        },
    }
