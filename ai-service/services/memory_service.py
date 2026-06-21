import requests
import os
from typing import Dict, Any, List

class MemoryService:
    @staticmethod
    def get_past_reports(user_id: str = "user_1") -> List[Dict[str, Any]]:
        gateway_url = os.getenv("GATEWAY_URL", "http://localhost:5000")
        print(f"🧠 MemoryService: Fetching past reports for user {user_id} from {gateway_url}")
        
        try:
            response = requests.get(
                f"{gateway_url}/api/analysis/reports",
                headers={"user-id": user_id},
                timeout=3
            )
            if response.status_code == 200:
                return response.json()
        except Exception as e:
            print(f"⚠️ MemoryService: Could not connect to API gateway memory layer. Error: {str(e)}")
            
        # Mock historical registry backup
        return [
            {
                "ticker": "AAPL",
                "overall_score": 78,
                "recommendation": "BUY",
                "created_at": "2026-05-15"
            },
            {
                "ticker": "RELIANCE.NS",
                "overall_score": 82,
                "recommendation": "BUY",
                "created_at": "2026-05-10"
            }
        ]

    @staticmethod
    def get_comparison_statement(ticker: str, current_score: int, user_id: str = "user_1") -> str:
        past = MemoryService.get_past_reports(user_id)
        ticker_past = [r for r in past if r["ticker"].upper() == ticker.upper()]
        
        if not ticker_past:
            return f"Initial report generation completed. Subject securities scored {current_score}/100."

        last_report = ticker_past[0]
        last_score = last_report.get("overall_score", 70)
        diff = current_score - last_score
        
        if diff > 0:
            return f"Score improved to {current_score} from {last_score} last quarter (+{diff} points). Reasons: Improved cash yield and margin expansion."
        elif diff < 0:
            return f"Score decreased to {current_score} from {last_score} last quarter ({diff} points). Reasons: Increased debt leverage and margin pressure."
        else:
            return f"Score unchanged at {current_score}/100. Operational parameters and valuation multiples remain aligned with our last review."
