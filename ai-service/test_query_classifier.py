import json
import unittest
from unittest.mock import patch

from services.query_classifier import QueryClassifier


class QueryClassifierTests(unittest.TestCase):
    def _classify_as(self, intent: str):
        with patch("services.query_classifier.NeysaService.chat_complete") as completion:
            completion.return_value = json.dumps({
                "intent": intent,
                "confidence": 0.93,
                "reason": "test route",
                "use_agent": False,
                "selected_agent": "untrusted-model-choice",
            })
            return QueryClassifier.classify("raw user query")

    def test_simple_greeting_routes_directly(self):
        result = self._classify_as("SIMPLE_DIRECT_RESPONSE")
        self.assertFalse(result["use_agent"])
        self.assertIsNone(result["selected_api"])

    def test_stock_fundamentals_routes_to_live_api(self):
        result = self._classify_as("STOCK_FUNDAMENTALS_QUERY")
        self.assertTrue(result["use_agent"])
        self.assertEqual(result["selected_agent"], "fundamental_research_agent")
        self.assertEqual(result["selected_api"], "live_finance_api")

    def test_stock_comparison_uses_comparison_agent(self):
        result = self._classify_as("STOCK_COMPARISON_QUERY")
        self.assertEqual(result["selected_agent"], "stock_comparison_agent")
        self.assertEqual(result["selected_llm"], "deepseek")

    def test_latest_news_uses_news_api(self):
        result = self._classify_as("MARKET_NEWS_QUERY")
        self.assertEqual(result["selected_api"], "live_news_api")
        self.assertTrue(result["fallback_required"])

    def test_unknown_query_is_safe_and_direct(self):
        result = self._classify_as("NOT_A_VALID_INTENT")
        self.assertEqual(result["intent"], "UNKNOWN_OR_UNSUPPORTED")
        self.assertFalse(result["use_agent"])


if __name__ == "__main__":
    unittest.main()
