import json
from models.agent_state import AgentState
from services.neysa_service import NeysaService
from services.web_search_service import WebSearchService
from agents.runtime import parse_json_object

def run(state: AgentState) -> dict:
    print("Agent 15: Event detection...")
    ticker       = state.get("ticker", "")
    query        = state.get("query", "")
    company_data = state.get("company_data", {})
    evidence = WebSearchService.search_web(
        f"{ticker} upcoming earnings dividend AGM corporate events", max_results=8
    )
    if not evidence:
        return {"detected_events": []}

    prompt = (
        f"Identify upcoming or recent corporate events for {ticker} ({company_data.get('name', ticker)}).\n"
        f"User's question: '{query}'\n\nVerified search evidence:\n{json.dumps(evidence)}\n\n"
        "Search for:\n"
        "- Quarterly earnings release dates\n"
        "- Annual General Meeting (AGM)\n"
        "- Dividend record/payment dates\n"
        "- Bonus issue or stock split announcements\n"
        "- Rights issue or QIP announcements\n"
        "- Board meeting dates for results\n"
        "- Major capex announcements or project updates\n\n"
        "Return ONLY valid JSON:\n"
        '{"detectedEvents": [{"event": "Q1 FY26 Results", "date": "2025-07-25", "impact": "High", "detail": "brief context"}]}'
    )

    response = NeysaService.chat_complete(
        system_prompt=(
            "You are a Corporate Event Intelligence Analyst. "
            "Use your knowledge of listed company schedules to identify upcoming catalysts and events."
        ),
        user_prompt=prompt,
        model="qwen",       # Qwen — best structured JSON extraction
        json_mode=True,
        temperature=0.1,
        max_tokens=600,
    )

    parsed = parse_json_object(response) or {}
    events = parsed.get("detectedEvents")
    return {"detected_events": events if isinstance(events, list) else []}
