from models.agent_state import AgentState
from services.news_service import NewsService

def run(state: AgentState) -> dict:
    print("Agent 10: News sentiment analysis...")
    ticker = state.get("ticker", "")
    
    news_data = NewsService.get_news_and_sentiment(ticker)
    
    return {
        "news_sentiment": news_data
    }
