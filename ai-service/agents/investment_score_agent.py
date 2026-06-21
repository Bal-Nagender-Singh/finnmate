from models.agent_state import AgentState
from agents.runtime import mean, number

def run(state: AgentState) -> dict:
    print("Agent 13: Computing scorecard...")
    
    # Extract calculated subscores
    opp_score = number(state.get("scores", {}).get("opportunityScore"), minimum=0, maximum=100)
    risk_score = number(state.get("scores", {}).get("riskScore"), minimum=0, maximum=100)
    news_sentiment_dict = state.get("news_sentiment", {})
    sentiment_score = number(news_sentiment_dict.get("overallScore"), minimum=0, maximum=100)
    classification_scores = {"Undervalued": 85.0, "Fairly Valued": 60.0, "Overvalued": 30.0}
    val_score = classification_scores.get(state.get("classification"))
    risk_resilience = 100 - risk_score if risk_score is not None else None
    components = {
        "financialHealth": opp_score,
        "valuation": val_score,
        "risk": risk_resilience,
        "sentiment": sentiment_score,
    }
    overall = mean(components.values())
    if overall is None:
        return {"scores": {}, "grade": "N/A"}
    overall_score = round(overall)
    
    # Assign Letter Grade
    if overall_score >= 90:
        grade = "A+"
    elif overall_score >= 85:
        grade = "A"
    elif overall_score >= 80:
        grade = "A-"
    elif overall_score >= 75:
        grade = "B+"
    elif overall_score >= 70:
        grade = "B"
    elif overall_score >= 60:
        grade = "C"
    else:
        grade = "D"
        
    return {
        "scores": {**{key: value for key, value in components.items() if value is not None}, "overallScore": overall_score},
        "grade": grade
    }
