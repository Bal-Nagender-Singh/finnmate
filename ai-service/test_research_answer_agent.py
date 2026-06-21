import json
import unittest
from unittest.mock import patch

from agents.research_answer_agent import MISSING_DATA_RESPONSE, _best_of_models, run


def route(intent, use_agent, agent=None, api=None, llm="qwen", fallback=False):
    return {
        "intent": intent,
        "use_agent": use_agent,
        "selected_agent": agent,
        "selected_api": api,
        "selected_llm": llm,
        "fallback_required": fallback,
        "confidence": 1.0,
        "reason": "test",
    }


class ResearchAnswerAgentTests(unittest.TestCase):
    @patch("agents.research_answer_agent.NeysaService.chat_complete")
    def test_best_supported_candidate_is_selected(self, completion):
        completion.side_effect = ["Candidate A", "Candidate B", "Candidate C", json.dumps({"bestIndex": 1})]
        answer = _best_of_models("question", "GENERAL_REASONING_QUERY", {"fact": "verified"})
        self.assertEqual(answer, "Candidate B")
        self.assertEqual([call.kwargs.get("model") for call in completion.call_args_list[:3]],
                         ["qwen", "gemma", "deepseek"])

    @patch("agents.research_answer_agent.WebSearchService.search_web")
    @patch("agents.research_answer_agent.GeminiService.resolve_ticker_from_query")
    @patch("agents.research_answer_agent.NeysaService.chat_complete")
    def test_simple_greeting_uses_no_agent_or_api(self, completion, resolver, web):
        completion.return_value = "Hello."
        result = run("hello", route_decision=route("SIMPLE_DIRECT_RESPONSE", False))
        self.assertEqual(result["answer"], "Hello.")
        resolver.assert_not_called()
        web.assert_not_called()

    @patch("agents.research_answer_agent.WebSearchService.search_web")
    @patch("agents.research_answer_agent.GeminiService.resolve_ticker_from_query")
    @patch("agents.research_answer_agent._is_sufficient", return_value=True)
    @patch("agents.research_answer_agent.NeysaService.chat_complete")
    def test_api_failure_falls_back_to_web(self, completion, _sufficient, resolver, web):
        resolver.side_effect = RuntimeError("provider unavailable")
        web.return_value = [{"title": "Verified source", "link": "https://example.com", "content": "verified evidence"}]
        completion.return_value = "Sourced answer"
        decision = route(
            "STOCK_FUNDAMENTALS_QUERY", True, "fundamental_research_agent", "live_finance_api", "gemma", True
        )
        result = run("requested fundamentals", route_decision=decision)
        web.assert_called_once_with("requested fundamentals", max_results=8)
        self.assertEqual(result["answer"], "Sourced answer")
        self.assertEqual(result["sources"][0]["url"], "https://example.com")

    def test_unknown_query_returns_missing_data_response(self):
        result = run("unsupported", route_decision=route("UNKNOWN_OR_UNSUPPORTED", False))
        self.assertEqual(result["answer"], MISSING_DATA_RESPONSE)

    @patch("agents.research_answer_agent.WebSearchService.search_web", return_value=[])
    @patch("agents.research_answer_agent.NewsService.get_news_and_sentiment", return_value={})
    @patch("agents.research_answer_agent.QdrantService.query_document", return_value=[])
    @patch("agents.research_answer_agent._fetch_market_data")
    @patch("agents.research_answer_agent.NeysaService.chat_complete")
    def test_comparison_requires_parameter_winner_table(self, completion, fetch, _documents, _news, _web):
        fetch.return_value = ([{"ticker": "AAA", "peRatio": 10}, {"ticker": "BBB", "peRatio": 15}], {})
        result = run("compare valuation of AAA and BBB", route_decision=route(
            "STOCK_COMPARISON_QUERY", True, "stock_comparison_agent", "live_finance_api", "deepseek", True
        ))
        self.assertIn("| Category | Parameter | AAA | BBB | Outperformed by | Basis |", result["answer"])
        self.assertIn("AAA: 1/1", result["answer"])
        completion.assert_not_called()


if __name__ == "__main__":
    unittest.main()
