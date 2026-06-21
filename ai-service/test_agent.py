import json

# Use a plain dict compatible with AgentState TypedDict
state = {
    "ticker": "RELIANCE.NS",
    "mode": "deep",
    "user_id": "test_user",
    "company_data": None,
    "rag_chunks": [],
    "peers": [],
    "peers_table": [],
    "alternatives": [],
    "green_flags": [],
    "red_flags": [],
    "dcf_fair_value": 0.0,
    "margin_of_safety": 0.0,
    "classification": "",
    "earnings_insights": {},
    "news_sentiment": {},
    "market_insights": {},
    "economic_insights": {},
    "portfolio_advice": "",
    "watchlist_insights": {},
    "target_price": 0.0,
    "detected_events": [],
    "scores": {},
    "grade": "",
    "bull_thesis": "",
    "bear_thesis": "",
    "final_verdict": "",
    "confidence_score": 0,
    "executive_summary": "",
    "why_buy": "",
    "why_avoid": ""
}

# Run the data agent
from agents.data_agent import run
result = run(state)
print(json.dumps(result, indent=2, default=str))

