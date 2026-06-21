from fastapi import APIRouter, Header, HTTPException
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
from typing import Optional, AsyncGenerator, Any, Dict
import json
import logging

from api.screener import router as screener_router
from agents.research_answer_agent import run as run_research_agent
from agents.research_answer_agent import MISSING_DATA_RESPONSE
from graph.workflow import graph

def create_initial_state(ticker: str, query: str, mode: str, user_id: str) -> dict:
    return {
        "ticker": ticker,
        "mode": mode,
        "user_id": user_id,
        "query": query,
        "company_data": None,
        "news_items": [],
        "rag_chunks": [],
        "sector_analysis": "",
        "resolved_from": "",
        "query_intent": None,
        "peers": [],
        "peers_table": [],
        "alternatives": [],
        "green_flags": [],
        "red_flags": [],
        "dcf_fair_value": None,
        "margin_of_safety": None,
        "classification": "",
        "earnings_insights": {},
        "news_sentiment": {},
        "market_insights": {},
        "economic_insights": {},
        "portfolio_advice": "",
        "watchlist_insights": {},
        "target_price": None,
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

logger = logging.getLogger(__name__)

router = APIRouter()
router.include_router(screener_router)

# ─────────────────────────────────────────────────────────────────────────────
#  POST /generate  (ticker-based — direct)
# ─────────────────────────────────────────────────────────────────────────────
class AnalysisRequest(BaseModel):
    ticker: str
    mode: Optional[str] = "deep"


@router.post("/generate")
async def generate_analysis(
    req: AnalysisRequest,
    user_id: Optional[str] = Header(default="user_1"),
):
    ticker = req.ticker.strip().upper()
    mode   = req.mode.lower() if req.mode else "deep"

    if mode not in ["quick", "deep", "institutional"]:
        raise HTTPException(status_code=400, detail="Invalid mode. Must be quick, deep, or institutional.")

    try:
        initial_state = create_initial_state(
            ticker=ticker,
            query=f"Provide a comprehensive, current analysis of {ticker}",
            mode=mode,
            user_id=user_id
        )
        final_state = graph.invoke(initial_state)
        return final_state
    except Exception as e:
        logger.error("Analysis generation failed (%s)", type(e).__name__)
        raise HTTPException(status_code=503, detail=MISSING_DATA_RESPONSE)


# ─────────────────────────────────────────────────────────────────────────────
#  POST /chat  (natural-language query → smart routing)
# ─────────────────────────────────────────────────────────────────────────────
class ChatRequest(BaseModel):
    query: str
    mode: Optional[str] = "deep"
    context: Optional[Dict[str, Any]] = None
    route_decision: Optional[Dict[str, Any]] = None


@router.post("/route")
async def route_query(req: ChatRequest):
    """Internal endpoint used by the gateway before loading private database context."""
    raw_query = req.query.strip()
    if not raw_query:
        raise HTTPException(status_code=400, detail="Query cannot be empty.")
    from services.query_classifier import QueryClassifier
    return QueryClassifier.classify(raw_query)


@router.post("/chat")
async def chat_analysis(
    req: ChatRequest,
    user_id: Optional[str] = Header(default="user_1"),
):
    """Answer a free-text question from live API and web evidence."""
    raw_query = req.query.strip()
    mode      = req.mode.lower() if req.mode else "deep"

    if not raw_query:
        raise HTTPException(status_code=400, detail="Query cannot be empty.")
    if mode not in ["quick", "deep", "institutional"]:
        raise HTTPException(status_code=400, detail="Invalid mode. Must be quick, deep, or institutional.")

    try:
        from services.query_classifier import QueryClassifier
        decision = req.route_decision or QueryClassifier.classify(raw_query)
        result = run_research_agent(raw_query, context=req.context, route_decision=decision)
        resolved = result.get("resolved") or {}
        return {
            "original_query": raw_query,
            "resolved_ticker": resolved.get("ticker"),
            "resolved_company": resolved.get("company_name"),
            "resolved_exchange": resolved.get("exchange"),
            "resolved_from": resolved.get("source"),
            "company_data": result.get("market_data") or {},
            "executive_summary": result["answer"],
            "comparison": result.get("comparison"),
            "sources": result.get("sources") or [],
            "query_intent": {**decision, "lite_mode": True},
        }
    except Exception as e:
        logger.exception("Chat execution failed")
        # A provider or optional enrichment failure must not turn the chat UI into
        # an error state. Return a valid degraded answer while preserving logs.
        return {
            "original_query": raw_query,
            "resolved_ticker": None,
            "resolved_company": None,
            "resolved_exchange": None,
            "resolved_from": None,
            "company_data": {},
            "executive_summary": MISSING_DATA_RESPONSE,
            "comparison": None,
            "sources": [],
            "query_intent": {"intent": "UNKNOWN_OR_UNSUPPORTED", "lite_mode": True, "degraded": True},
        }


# ─────────────────────────────────────────────────────────────────────────────
#  POST /chat/stream  (SSE streaming response)
# ─────────────────────────────────────────────────────────────────────────────
@router.post("/chat/stream")
async def chat_stream(
    req: ChatRequest,
    user_id: Optional[str] = Header(default="user_1"),
):
    """Return the evidence-grounded research answer as SSE events."""
    raw_query = req.query.strip()
    if not raw_query:
        raise HTTPException(status_code=400, detail="Query cannot be empty.")

    async def event_stream() -> AsyncGenerator[str, None]:
        try:
            result = run_research_agent(raw_query, context=req.context, route_decision=req.route_decision)
            resolved = result.get("resolved") or {}
            yield f"data: {json.dumps({'type': 'meta', 'ticker': resolved.get('ticker'), 'company': resolved.get('company_name'), 'sources': result.get('sources', [])})}\n\n"
            yield f"data: {json.dumps({'type': 'chunk', 'content': result['answer']})}\n\n"
            yield f"data: {json.dumps({'type': 'done', 'ticker': resolved.get('ticker')})}\n\n"
        except Exception as exc:
            logger.error("Streaming chat failed (%s)", type(exc).__name__)
            yield f"data: {json.dumps({'type': 'error', 'content': MISSING_DATA_RESPONSE})}\n\n"

    return StreamingResponse(
        event_stream(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "X-Accel-Buffering": "no",
        },
    )
