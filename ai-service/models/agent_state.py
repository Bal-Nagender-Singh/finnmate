from typing import TypedDict, List, Dict, Any, Optional, Annotated

def merge_scores(left: Dict[str, Any], right: Dict[str, Any]) -> Dict[str, Any]:
    return {**(left or {}), **(right or {})}

def merge_market_insights(left: Dict[str, Any], right: Dict[str, Any]) -> Dict[str, Any]:
    return {**(left or {}), **(right or {})}

class AgentState(TypedDict):
    ticker: str
    mode: str  # 'quick' | 'deep' | 'institutional'
    user_id: str

    # Original natural-language query (optional, set when using /chat endpoint)
    query: Optional[str]

    # Data aggregates
    company_data: Optional[Dict[str, Any]]
    news_items: List[Dict[str, Any]]
    rag_chunks: List[str]

    # Sector analysis from Gemini AI
    sector_analysis: str
    resolved_from: str  # 'static_map' | 'gemini' | 'yfinance' | 'fallback'

    # Query intent classification (from QueryClassifier)
    query_intent: Optional[Dict[str, Any]]

    # Intermediate Agent Findings
    peers: List[str]
    peers_table: List[Dict[str, Any]]
    alternatives: List[Dict[str, Any]]
    green_flags: List[str]
    red_flags: List[str]
    dcf_fair_value: Optional[float]
    margin_of_safety: Optional[float]
    classification: str
    earnings_insights: Dict[str, Any]
    news_sentiment: Dict[str, Any]
    market_insights: Annotated[Dict[str, Any], merge_market_insights]
    economic_insights: Dict[str, Any]
    portfolio_advice: str
    watchlist_insights: Dict[str, Any]
    target_price: Optional[float]
    detected_events: List[Dict[str, Any]]

    # Scoring details
    scores: Annotated[Dict[str, Any], merge_scores]
    grade: str

    # Theses
    bull_thesis: str
    bear_thesis: str

    # CIO final findings
    final_verdict: str
    confidence_score: int
    executive_summary: str
    why_buy: str
    why_avoid: str
