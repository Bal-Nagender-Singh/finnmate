import unittest
from unittest.mock import patch

from services.market_provider_service import MarketProviderService


class MarketProviderFallbackTests(unittest.TestCase):
    @patch("services.market_provider_service.MarketProviderService._fmp", return_value={})
    @patch("services.market_provider_service.MarketProviderService._alpha_vantage", return_value={"peRatio": 18, "sources": ["alpha"]})
    @patch("services.market_provider_service.MarketProviderService._finnhub", return_value={"price": 120, "sources": ["finnhub"]})
    @patch("services.market_provider_service.FinanceService.get_company_data", side_effect=RuntimeError("down"))
    def test_failed_primary_provider_is_filled_by_other_apis(self, _primary, _finnhub, _alpha, _fmp):
        result = MarketProviderService.get_company_data("TEST", scope="full")
        self.assertEqual(result["price"], 120)
        self.assertEqual(result["peRatio"], 18)
        self.assertIn("yahoo_nse", result["providerStatus"])
        self.assertEqual(result["sources"], ["finnhub", "alpha"])

    @patch("services.gemini_service.GeminiService.extract_market_data", return_value={"price": 99, "sources": ["web"]})
    @patch("services.market_provider_service.WebSearchService.search_web", return_value=[{"link": "web", "content": "price 99"}])
    @patch("services.market_provider_service.MarketProviderService._fmp", return_value={})
    @patch("services.market_provider_service.MarketProviderService._alpha_vantage", return_value={})
    @patch("services.market_provider_service.MarketProviderService._finnhub", return_value={})
    @patch("services.market_provider_service.FinanceService.get_company_data", side_effect=RuntimeError("down"))
    def test_gemini_is_final_evidence_fallback(self, _primary, _finnhub, _alpha, _fmp, _web, _gemini):
        result = MarketProviderService.get_company_data("TEST", scope="quote")
        self.assertEqual(result["price"], 99)
        self.assertIn("gemini_web", result["providerStatus"])


if __name__ == "__main__":
    unittest.main()
