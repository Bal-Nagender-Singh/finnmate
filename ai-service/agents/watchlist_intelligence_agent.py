from models.agent_state import AgentState

def run(state: AgentState) -> dict:
    print("Agent 19: Watchlist intelligence...")
    ticker = state.get("ticker", "")
    price = state.get("company_data", {}).get("price")
    target = state.get("target_price")
    currency = state.get("company_data", {}).get("currency") or ""
    if not isinstance(price, (int, float)) or not isinstance(target, (int, float)) or price <= 0 or target <= 0:
        return {"watchlist_insights": {"ticker": ticker, "status": "insufficient_data"}}
    upside = ((target / price) - 1) * 100
    return {"watchlist_insights": {"ticker": ticker, "price": price, "targetPrice": target,
            "currency": currency, "upsidePercent": round(upside, 2), "status": "ready"}}
