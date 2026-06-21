import unittest
from unittest.mock import patch

from agents.competitor_discovery_agent import run as discover_peers
from agents.investment_score_agent import run as score_investment
from agents.target_price_agent import run as estimate_target
from agents.valuation_agent import run as value_company
from agents.response_formats import instruction_for
from agents.comparison_engine import build_comparison
from services.qdrant_service import in_memory_store


class AgentCorrectnessTests(unittest.TestCase):
    def test_document_store_has_no_predefined_financial_claims(self):
        self.assertEqual(in_memory_store, [])

    def test_comparison_format_requires_table_and_precise_conclusion(self):
        instruction = instruction_for("STOCK_COMPARISON_QUERY")
        self.assertIn("Markdown comparison table", instruction)
        self.assertIn("one- or two-sentence", instruction)

    def test_intents_have_distinct_formats(self):
        self.assertNotEqual(instruction_for("STOCK_PRICE_QUERY"), instruction_for("MARKET_NEWS_QUERY"))
        self.assertNotEqual(instruction_for("STOCK_FUNDAMENTALS_QUERY"), instruction_for("PORTFOLIO_ANALYSIS_QUERY"))

    def test_comparison_counts_only_available_query_relevant_parameters(self):
        result = build_comparison("compare valuation", [
            {"ticker": "AAA", "peRatio": 10, "pbRatio": 4},
            {"ticker": "BBB", "peRatio": 20, "pbRatio": 2},
        ])
        self.assertEqual(len(result["rows"]), 2)
        self.assertEqual(result["wins"], {"AAA": 1, "BBB": 1})
        self.assertIn("P/E", result["answer"])
        self.assertIn("P/B", result["answer"])

    @patch("agents.competitor_discovery_agent.NeysaService.chat_complete", return_value="not json")
    def test_peer_failure_does_not_return_static_sector_peers(self, _completion):
        result = discover_peers({"ticker": "UNKNOWN.NS", "company_data": {"sector": "Technology"}})
        self.assertEqual(result["peers"], [])

    @patch("agents.target_price_agent.NeysaService.chat_complete", return_value='{"error":"unavailable"}')
    def test_target_failure_does_not_apply_fixed_upside(self, _completion):
        result = estimate_target({
            "ticker": "TEST", "company_data": {"price": 100, "currency": "USD", "financials": []},
            "green_flags": [], "dcf_fair_value": None,
        })
        self.assertIsNone(result["target_price"])

    @patch("agents.valuation_agent.NeysaService.chat_complete", return_value="invalid")
    def test_valuation_failure_is_explicitly_insufficient(self, _completion):
        result = value_company({"ticker": "TEST", "company_data": {"price": 100}, "market_insights": {}})
        self.assertIsNone(result["dcf_fair_value"])
        self.assertIsNone(result["margin_of_safety"])
        self.assertEqual(result["classification"], "Insufficient Data")

    def test_score_contains_only_observed_components(self):
        self.assertEqual(score_investment({"scores": {}, "news_sentiment": {}}), {"scores": {}, "grade": "N/A"})
        result = score_investment({"scores": {"opportunityScore": 80}, "news_sentiment": {}})
        self.assertEqual(result["scores"], {"financialHealth": 80.0, "overallScore": 80})


if __name__ == "__main__":
    unittest.main()
