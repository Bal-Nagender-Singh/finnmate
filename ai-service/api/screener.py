# pyrefly: ignore [missing-import]
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from typing import Optional, List, Dict, Any
from services.gemini_service import GeminiService

router = APIRouter()

class ScreenerRequest(BaseModel):
    queryText: Optional[str] = None
    metric: Optional[str] = None
    threshold: Optional[str] = None
    direction: Optional[str] = None

# ── GET /search?q=<natural language query> ────────────────────────────────────
@router.get("/search")
async def search_stocks(q: str = ""):
    """
    Resolve a natural-language search query to NSE/BSE stock ticker(s).
    Uses Gemini AI with multiple fallbacks.
    """
    if not q or not q.strip():
        raise HTTPException(status_code=400, detail="Query parameter 'q' is required.")
    
    try:
        result = GeminiService.resolve_ticker_from_query(q.strip())
        # Wrap in a list for consistent API shape
        return [result]
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Search resolution failed: {str(e)}")


# ── POST /screener ─────────────────────────────────────────────────────────────
@router.post("/screener")
async def screen_stocks(req: ScreenerRequest):
    stocks = [
        {"ticker": "TCS.NS", "name": "TCS", "sector": "Technology", "pe": 28.5, "roe": 42.7, "growth": 8.33, "dividend": 2.9},
        {"ticker": "INFY.NS", "name": "Infosys", "sector": "Technology", "pe": 24.8, "roe": 30.85, "growth": 9.8, "dividend": 2.4},
        {"ticker": "WIPRO.NS", "name": "Wipro", "sector": "Technology", "pe": 21.2, "roe": 19.17, "growth": 3.37, "dividend": 0.2},
        {"ticker": "RELIANCE.NS", "name": "Reliance", "sector": "Conglomerate", "pe": 26.4, "roe": 7.74, "growth": 10.77, "dividend": 0.35},
        {"ticker": "KPIGREEN.NS", "name": "KPI Green Energy", "sector": "Renewable Energy", "pe": 38.2, "roe": 22.5, "growth": 45.0, "dividend": 0.4},
        {"ticker": "WAAREEENERGIES.NS", "name": "Waaree Energies", "sector": "Renewable Energy", "pe": 41.8, "roe": 28.3, "growth": 62.0, "dividend": 0.0},
        {"ticker": "AAPL", "name": "Apple", "sector": "Technology", "pe": 31.8, "roe": 115.8, "growth": 6.13, "dividend": 0.52},
        {"ticker": "MSFT", "name": "Microsoft", "sector": "Technology", "pe": 35.2, "roe": 33.4, "growth": 15.05, "dividend": 0.72},
    ]

    filtered = stocks

    if req.metric and req.threshold:
        try:
            limit = float(req.threshold)
            filtered = [
                s for s in stocks 
                if s.get(req.metric) is not None and 
                (s[req.metric] > limit if req.direction == "above" else s[req.metric] < limit)
            ]
        except ValueError:
            raise HTTPException(status_code=400, detail="Invalid threshold limit numerical value.")
    elif req.queryText:
        q = req.queryText.lower()
        if "roe above" in q or "roe >" in q:
            filtered = [s for s in stocks if s["roe"] > 20]
        elif "undervalued" in q or "low pe" in q:
            filtered = [s for s in stocks if s["pe"] < 25]
        elif "renewable" in q or "green" in q or "solar" in q:
            filtered = [s for s in stocks if s["sector"] == "Renewable Energy"]
        elif "it" in q or "technology" in q:
            filtered = [s for s in stocks if s["sector"] == "Technology"]

    return {
        "results": filtered,
        "explanation": f"Discovered {len(filtered)} items matching target filters."
    }

