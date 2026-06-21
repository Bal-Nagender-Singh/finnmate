"""Fault-tolerant market-data aggregation across configured providers."""

import os
from typing import Any, Callable, Dict, List

import dotenv
import requests

from services.finance_service import FinanceService
from services.web_search_service import WebSearchService


# The gateway and AI service are separate processes but share one workspace.
# Load provider keys without copying or exposing them.
dotenv.load_dotenv(os.path.join(os.path.dirname(__file__), "..", "..", "backend", ".env"), override=False)

DATA_FIELDS = (
    "name", "currency", "price", "change", "changePercent", "marketCap", "sector", "industry",
    "description", "peRatio", "pegRatio", "pbRatio", "evToEbitda", "targetPrice", "beta",
    "dividendYield", "historicalData", "financials", "peers",
)


def _float(value: Any) -> Any:
    if value in (None, "", "None", "-", "N/A"):
        return None
    try:
        return float(str(value).replace("%", "").replace(",", ""))
    except (TypeError, ValueError):
        return value


class MarketProviderService:
    @staticmethod
    def resolve_ticker(query: str) -> Dict[str, Any]:
        """Resolve through Gemini first, Yahoo search second, explicit ticker last."""
        try:
            from services.gemini_service import GeminiService
            resolved = GeminiService.resolve_ticker_from_query(query)
            if resolved.get("ticker"):
                return resolved
        except Exception:
            pass
        try:
            payload = requests.get(
                "https://query2.finance.yahoo.com/v1/finance/search",
                params={"q": query, "quotesCount": 8, "newsCount": 0},
                headers={"User-Agent": "Mozilla/5.0"}, timeout=12,
            ).json()
            quote = next((item for item in payload.get("quotes", []) if item.get("quoteType") == "EQUITY"), None)
            if quote and quote.get("symbol"):
                return {
                    "ticker": quote["symbol"].upper(),
                    "company_name": quote.get("longname") or quote.get("shortname"),
                    "exchange": quote.get("exchange") or quote.get("exchDisp"),
                    "source": "yahoo_search_fallback", "verified": False,
                }
        except Exception:
            pass
        tokens = [token.strip(" ,()[]") for token in query.split()]
        explicit = next((token for token in tokens if token.isupper() and 1 <= len(token) <= 12), "")
        return {"ticker": explicit or None, "source": "explicit_ticker_fallback", "verified": False}

    @staticmethod
    def _finnhub(symbol: str, scope: str) -> Dict[str, Any]:
        key = os.getenv("FINNHUB_API_KEY", "").strip()
        if not key:
            return {}
        base = "https://finnhub.io/api/v1"
        quote = requests.get(f"{base}/quote", params={"symbol": symbol, "token": key}, timeout=12).json()
        profile = requests.get(f"{base}/stock/profile2", params={"symbol": symbol, "token": key}, timeout=12).json()
        metric = {} if scope == "quote" else requests.get(
            f"{base}/stock/metric", params={"symbol": symbol, "metric": "all", "token": key}, timeout=12
        ).json().get("metric", {})
        return {
            "ticker": symbol, "name": profile.get("name"), "currency": profile.get("currency"),
            "price": _float(quote.get("c")), "change": _float(quote.get("d")),
            "changePercent": _float(quote.get("dp")),
            "marketCap": (_float(profile.get("marketCapitalization")) or 0) * 1_000_000 or None,
            "industry": profile.get("finnhubIndustry"), "peRatio": _float(metric.get("peTTM")),
            "pbRatio": _float(metric.get("pbAnnual")), "beta": _float(metric.get("beta")),
            "dividendYield": _float(metric.get("dividendYieldIndicatedAnnual")),
            "sources": [f"https://finnhub.io/api/v1/quote?symbol={symbol}"],
        }

    @staticmethod
    def _alpha_vantage(symbol: str, scope: str) -> Dict[str, Any]:
        key = os.getenv("ALPHA_VANTAGE_API_KEY", "").strip()
        if not key:
            return {}
        base = "https://www.alphavantage.co/query"
        quote_payload = requests.get(base, params={"function": "GLOBAL_QUOTE", "symbol": symbol, "apikey": key}, timeout=15).json()
        quote = quote_payload.get("Global Quote", {})
        overview = {} if scope == "quote" else requests.get(
            base, params={"function": "OVERVIEW", "symbol": symbol, "apikey": key}, timeout=15
        ).json()
        return {
            "ticker": symbol, "name": overview.get("Name"), "currency": overview.get("Currency"),
            "price": _float(quote.get("05. price")), "change": _float(quote.get("09. change")),
            "changePercent": _float(quote.get("10. change percent")), "marketCap": _float(overview.get("MarketCapitalization")),
            "sector": overview.get("Sector"), "industry": overview.get("Industry"), "description": overview.get("Description"),
            "peRatio": _float(overview.get("PERatio")), "pegRatio": _float(overview.get("PEGRatio")),
            "pbRatio": _float(overview.get("PriceToBookRatio")), "evToEbitda": _float(overview.get("EVToEBITDA")),
            "targetPrice": _float(overview.get("AnalystTargetPrice")), "beta": _float(overview.get("Beta")),
            "dividendYield": _float(overview.get("DividendYield")),
            "sources": [f"https://www.alphavantage.co/query?function=GLOBAL_QUOTE&symbol={symbol}"],
        }

    @staticmethod
    def _fmp(symbol: str, scope: str) -> Dict[str, Any]:
        key = os.getenv("FMP_API_KEY", "").strip()
        if not key:
            return {}
        base = "https://financialmodelingprep.com/api/v3"
        profile_rows = requests.get(f"{base}/profile/{symbol}", params={"apikey": key}, timeout=15).json()
        profile = profile_rows[0] if isinstance(profile_rows, list) and profile_rows else {}
        ratios = {}
        if scope != "quote":
            ratio_rows = requests.get(f"{base}/ratios-ttm/{symbol}", params={"apikey": key}, timeout=15).json()
            ratios = ratio_rows[0] if isinstance(ratio_rows, list) and ratio_rows else {}
        return {
            "ticker": symbol, "name": profile.get("companyName"), "currency": profile.get("currency"),
            "price": _float(profile.get("price")), "change": _float(profile.get("changes")),
            "marketCap": _float(profile.get("mktCap")), "sector": profile.get("sector"),
            "industry": profile.get("industry"), "description": profile.get("description"),
            "beta": _float(profile.get("beta")), "peRatio": _float(ratios.get("priceEarningsRatioTTM")),
            "pbRatio": _float(ratios.get("priceToBookRatioTTM")),
            "dividendYield": _float(ratios.get("dividendYieldTTM")),
            "sources": [f"https://financialmodelingprep.com/api/v3/profile/{symbol}"],
        }

    @staticmethod
    def _merge(symbol: str, results: List[tuple[str, Dict[str, Any]]], failures: Dict[str, str]) -> Dict[str, Any]:
        merged: Dict[str, Any] = {"ticker": symbol, "sources": [], "providerStatus": {}}
        for provider, data in results:
            merged["providerStatus"][provider] = "success"
            for field in DATA_FIELDS:
                value = data.get(field)
                if merged.get(field) in (None, "", [], {}) and value not in (None, "", [], {}):
                    merged[field] = value
            merged["sources"].extend(data.get("sources") or [])
        merged["providerStatus"].update({provider: f"failed: {reason}" for provider, reason in failures.items()})
        merged["sources"] = list(dict.fromkeys(merged["sources"]))
        merged.setdefault("historicalData", [])
        merged.setdefault("financials", [])
        merged.setdefault("peers", [])
        return merged

    @staticmethod
    def get_company_data(ticker: str, scope: str = "full") -> Dict[str, Any]:
        symbol = ticker.strip().upper()
        providers: List[tuple[str, Callable[[str, str], Dict[str, Any]]]] = [
            ("yahoo_nse", lambda value, requested_scope: FinanceService.get_company_data(value, requested_scope)),
            ("finnhub", MarketProviderService._finnhub),
            ("alpha_vantage", MarketProviderService._alpha_vantage),
            ("fmp", MarketProviderService._fmp),
        ]
        results: List[tuple[str, Dict[str, Any]]] = []
        failures: Dict[str, str] = {}
        for name, provider in providers:
            try:
                data = provider(symbol, scope)
                if data and any(data.get(field) not in (None, "", [], {}) for field in DATA_FIELDS):
                    results.append((name, data))
                else:
                    failures[name] = "not configured or no data"
            except Exception as exc:
                failures[name] = type(exc).__name__

        merged = MarketProviderService._merge(symbol, results, failures)
        required = ("price",) if scope == "quote" else ("price", "peRatio", "financials")
        if not any(merged.get(field) not in (None, "", [], {}) for field in required):
            web_results = WebSearchService.search_web(
                f"{symbol} current stock price financials PE PB EV EBITDA revenue profit", max_results=10
            )
            if web_results:
                try:
                    from services.gemini_service import GeminiService
                    gemini_data = GeminiService.extract_market_data(symbol, web_results)
                    if gemini_data:
                        merged = MarketProviderService._merge(symbol, [("aggregated", merged), ("gemini_web", gemini_data)], failures)
                except Exception as exc:
                    merged["providerStatus"]["gemini_web"] = f"failed: {type(exc).__name__}"
        if not any(merged.get(field) not in (None, "", [], {}) for field in required):
            raise LookupError(f"No configured provider returned usable market data for {symbol}")
        return merged
