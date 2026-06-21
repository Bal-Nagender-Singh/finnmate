import json
from models.agent_state import AgentState
from services.neysa_service import NeysaService
from agents.runtime import INSUFFICIENT_EVIDENCE, parse_json_object

def run(state: AgentState) -> dict:
    print("Agent 9: Earnings Call Intelligence...")
    ticker     = state.get("ticker", "")
    query      = state.get("query", "")
    rag_chunks = state.get("rag_chunks", [])
    if not rag_chunks:
        return {"earnings_insights": {"status": "unavailable", "error": INSUFFICIENT_EVIDENCE}}
    rag_context = "\n".join(rag_chunks)

    prompt = (
        f"Analyze management communication quality and forward guidance for {ticker}.\n"
        f"User's question: '{query}'\n\n"
        f"Earnings Call Transcript Context:\n{rag_context}\n\n"
        "Assess:\n"
        "1. Management confidence score (0-100)\n"
        "2. Key guidance commitments (revenue targets, margin outlook, capex plans)\n"
        "3. AI/technology investment mentions\n"
        "4. Risk mentions (client spend, geopolitical, regulatory)\n"
        "5. Overall tone: bullish / neutral / cautious\n\n"
        "Return ONLY valid JSON:\n"
        '{"managementConfidenceScore": 80, "guidanceCommitments": "summary", "aiMentions": "AI details", "riskMentions": "risk details", "tone": "bullish"}'
    )

    response = NeysaService.chat_complete(
        system_prompt=(
            "You are an Earnings Call Intelligence Analyst. "
            "Decode management tone, forward guidance, and hidden signals in corporate communications."
        ),
        user_prompt=prompt,
        model="deepseek",
        json_mode=True,
        temperature=0.2,
        max_tokens=800,
    )

    parsed = parse_json_object(response)
    return {"earnings_insights": parsed or {"status": "unavailable", "error": INSUFFICIENT_EVIDENCE}}
