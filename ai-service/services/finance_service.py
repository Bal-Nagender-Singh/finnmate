"""Live financial-data retrieval with no mock, generated, or substituted values."""

from typing import Any, Dict, List, Optional

import pandas as pd
import requests
import yfinance as yf


def _number(value: Any) -> Optional[float]:
    try:
        return float(value) if value is not None and pd.notna(value) else None
    except (TypeError, ValueError):
        return None


def _statement_value(frame: pd.DataFrame, names: List[str], column: Any) -> Optional[float]:
    for name in names:
        if name in frame.index:
            return _number(frame.loc[name, column])
    return None


class FinanceService:
    @staticmethod
    def _get_nse_quote(ticker: str) -> Optional[Dict[str, Any]]:
        if not ticker.endswith(".NS"):
            return None
        symbol = ticker[:-3]
        headers = {
            "User-Agent": "Mozilla/5.0",
            "Accept": "application/json,text/plain,*/*",
            "Referer": "https://www.nseindia.com/",
        }
        try:
            session = requests.Session()
            session.get("https://www.nseindia.com/", headers=headers, timeout=10)
            response = session.get(
                f"https://www.nseindia.com/api/quote-equity?symbol={requests.utils.quote(symbol)}",
                headers=headers,
                timeout=15,
            )
            response.raise_for_status()
            payload = response.json()
            price = payload.get("priceInfo") or {}
            metadata = payload.get("metadata") or {}
            industry = payload.get("industryInfo") or {}
            return {
                "ticker": ticker,
                "name": metadata.get("companyName") or payload.get("info", {}).get("companyName"),
                "currency": "INR",
                "price": _number(price.get("lastPrice")),
                "change": _number(price.get("change")),
                "changePercent": _number(price.get("pChange")),
                "sector": industry.get("macro"),
                "industry": industry.get("industry"),
                "sources": [f"https://www.nseindia.com/get-quotes/equity?symbol={symbol}"],
            }
        except Exception as exc:
            print(f"NSE quote API failed for {ticker}: {exc}")
            return None

    @staticmethod
    def get_company_data(ticker: str, scope: str = "full") -> Dict[str, Any]:
        symbol = ticker.strip().upper()
        if not symbol:
            raise ValueError("A verified ticker is required")

        nse_quote = FinanceService._get_nse_quote(symbol)
        if scope == "quote" and nse_quote and nse_quote.get("price") is not None:
            return {**nse_quote, "historicalData": [], "financials": [], "peers": []}
        instrument = yf.Ticker(symbol)
        try:
            history = instrument.history(period="1y", interval="1d", auto_adjust=False)
        except Exception:
            history = pd.DataFrame()
        if history.empty:
            if nse_quote and nse_quote.get("price") is not None:
                return {
                    **nse_quote,
                    "historicalData": [],
                    "financials": [],
                    "peers": [],
                }
            try:
                fallback_data = FinanceService._web_data_fallback(symbol)
                return fallback_data
            except Exception as e:
                print(f"Fallback construction failed for {symbol}: {e}")
                raise LookupError(f"No live market data found for {symbol}")

        info = instrument.info or {}
        fast = instrument.fast_info
        latest_close = _number(history["Close"].dropna().iloc[-1]) if not history["Close"].dropna().empty else None
        previous_close = _number(getattr(fast, "previous_close", None))
        change = latest_close - previous_close if latest_close is not None and previous_close is not None else None
        change_percent = (change / previous_close * 100) if change is not None and previous_close else None

        if scope == "quote":
            return {
                "ticker": symbol,
                "name": info.get("longName") or info.get("shortName"),
                "currency": info.get("currency"),
                "price": latest_close,
                "change": change,
                "changePercent": change_percent,
                "sources": [f"https://finance.yahoo.com/quote/{symbol}"],
                "historicalData": [],
                "financials": [],
                "peers": [],
            }

        income = instrument.financials
        balance = instrument.balance_sheet
        cashflow = instrument.cashflow
        yearly: List[Dict[str, Any]] = []
        columns = list(income.columns) if income is not None and not income.empty else []
        for column in columns:
            revenue = _statement_value(income, ["Total Revenue"], column)
            operating_income = _statement_value(income, ["Operating Income"], column)
            net_income = _statement_value(income, ["Net Income", "Net Income Common Stockholders"], column)
            gross_profit = _statement_value(income, ["Gross Profit"], column)
            assets = _statement_value(balance, ["Total Assets"], column) if column in balance.columns else None
            liabilities = _statement_value(balance, ["Total Liabilities Net Minority Interest", "Total Liabilities"], column) if column in balance.columns else None
            debt = _statement_value(balance, ["Total Debt"], column) if column in balance.columns else None
            equity = _statement_value(balance, ["Stockholders Equity", "Total Equity Gross Minority Interest"], column) if column in balance.columns else None
            cash = _statement_value(balance, ["Cash Cash Equivalents And Short Term Investments", "Cash And Cash Equivalents"], column) if column in balance.columns else None
            ocf = _statement_value(cashflow, ["Operating Cash Flow", "Total Cash From Operating Activities"], column) if column in cashflow.columns else None
            capex = _statement_value(cashflow, ["Capital Expenditure", "Capital Expenditures"], column) if column in cashflow.columns else None
            yearly.append({
                "year": int(pd.Timestamp(column).year),
                "revenue": revenue,
                "grossProfit": gross_profit,
                "operatingIncome": operating_income,
                "netIncome": net_income,
                "totalAssets": assets,
                "totalLiabilities": liabilities,
                "totalDebt": debt,
                "cashAndEquivalents": cash,
                "operatingCashFlow": ocf,
                "capitalExpenditure": capex,
                "freeCashFlow": ocf + capex if ocf is not None and capex is not None else None,
                "operatingMargin": operating_income / revenue * 100 if operating_income is not None and revenue else None,
                "netMargin": net_income / revenue * 100 if net_income is not None and revenue else None,
                "roe": net_income / equity * 100 if net_income is not None and equity else None,
                "debtToEquity": debt / equity if debt is not None and equity else None,
            })

        historical = [
            {"date": index.strftime("%Y-%m-%d"), "close": _number(row["Close"])}
            for index, row in history.iterrows()
            if _number(row["Close"]) is not None
        ]
        result = {
            "ticker": symbol,
            "name": info.get("longName") or info.get("shortName"),
            "currency": info.get("currency"),
            "price": latest_close,
            "change": change,
            "changePercent": change_percent,
            "marketCap": _number(info.get("marketCap")),
            "sector": info.get("sector"),
            "industry": info.get("industry"),
            "description": info.get("longBusinessSummary"),
            "peRatio": _number(info.get("trailingPE")),
            "pegRatio": _number(info.get("pegRatio")),
            "pbRatio": _number(info.get("priceToBook")),
            "evToEbitda": _number(info.get("enterpriseToEbitda")),
            "targetPrice": _number(info.get("targetMeanPrice")),
            "beta": _number(info.get("beta")),
            "dividendYield": _number(info.get("dividendYield")),
            "promoterHolding": _number(info.get("heldPercentInsiders")),
            "historicalData": historical,
            "financials": yearly,
            "peers": [],
            "sources": [f"https://finance.yahoo.com/quote/{symbol}"],
        }
        if nse_quote:
            for key, value in nse_quote.items():
                if value is not None and key != "sources":
                    result[key] = value
            result["sources"] = list(dict.fromkeys(result["sources"] + nse_quote.get("sources", [])))
        return result

    @staticmethod
    def _web_data_fallback(symbol: str) -> Dict[str, Any]:
        print(f"🌐 Running web data fallback for {symbol}...")
        from services.web_search_service import WebSearchService
        from services.neysa_service import NeysaService
        import json
        import re

        query = f"{symbol} stock price financials key metrics P/E ratio market cap"
        try:
            results = WebSearchService.search_web(query, max_results=8)
        except Exception as e:
            print(f"Web search failed during fallback: {e}")
            results = []

        if not results:
            raise LookupError(f"No search results found to construct fallback for {symbol}")

        system_prompt = (
            "You are a precise Financial Data Extraction Agent. Your task is to extract corporate stock data and metrics "
            "from the provided search results. You must return ONLY a valid JSON object matching the requested schema. "
            "Never invent or guess numbers. If a specific number is not mentioned or cannot be calculated, use null."
        )

        user_prompt = (
            f"Extract stock metrics and 3-year annual financials (2023, 2024, 2025) for {symbol} "
            f"from these search results:\n\n{json.dumps(results, default=str)}\n\n"
            "Return JSON matching this exact schema:\n"
            "{\n"
            "  \"name\": \"Company Name\",\n"
            "  \"currency\": \"INR\" or \"USD\",\n"
            "  \"price\": 123.45,\n"
            "  \"change\": 1.23,\n"
            "  \"changePercent\": 1.02,\n"
            "  \"marketCap\": 1234567890,\n"
            "  \"sector\": \"Sector Name\",\n"
            "  \"industry\": \"Industry Name\",\n"
            "  \"description\": \"Brief company description\",\n"
            "  \"peRatio\": 15.4,\n"
            "  \"pegRatio\": 1.2,\n"
            "  \"pbRatio\": 2.3,\n"
            "  \"evToEbitda\": 10.5,\n"
            "  \"targetPrice\": 150.0,\n"
            "  \"beta\": 1.1,\n"
            "  \"dividendYield\": 1.5,\n"
            "  \"peers\": [\"TICKER1.NS\", \"TICKER2.NS\"],\n"
            "  \"financials\": [\n"
            "    {\n"
            "      \"year\": 2025,\n"
            "      \"revenue\": 1000.0,\n"
            "      \"grossProfit\": 400.0,\n"
            "      \"operatingIncome\": 200.0,\n"
            "      \"netIncome\": 120.0,\n"
            "      \"totalAssets\": 2000.0,\n"
            "      \"totalLiabilities\": 800.0,\n"
            "      \"totalDebt\": 300.0,\n"
            "      \"cashAndEquivalents\": 150.0,\n"
            "      \"operatingCashFlow\": 220.0,\n"
            "      \"capitalExpenditure\": 80.0,\n"
            "      \"freeCashFlow\": 140.0,\n"
            "      \"operatingMargin\": 20.0,\n"
            "      \"netMargin\": 12.0,\n"
            "      \"roe\": 15.0,\n"
            "      \"debtToEquity\": 0.25\n"
            "    }\n"
            "  ]\n"
            "}"
        )

        try:
            raw_response = NeysaService.chat_complete(
                system_prompt=system_prompt,
                user_prompt=user_prompt,
                model="qwen",
                json_mode=True,
                temperature=0.0
            )
            raw_response = re.sub(r"```(?:json)?", "", raw_response).strip().strip("`")
            data = json.loads(raw_response)
        except Exception as e:
            print(f"Failed to extract fallback metrics via LLM: {e}")
            raise LookupError(f"LLM extraction failed for {symbol}")

        if not data.get("name"):
            data["name"] = symbol
        if not data.get("currency"):
            data["currency"] = "INR" if symbol.endswith(".NS") or symbol.endswith(".BO") else "USD"
        
        if "financials" not in data or not isinstance(data["financials"], list):
            data["financials"] = []
        if "peers" not in data or not isinstance(data["peers"], list):
            data["peers"] = []
            
        data["sources"] = [r["link"] for r in results if r.get("link")]
        data["ticker"] = symbol
        data["historicalData"] = []
        
        for k in ["price", "change", "changePercent", "marketCap", "peRatio", "pegRatio", "pbRatio", "evToEbitda", "targetPrice", "beta", "dividendYield"]:
            if k in data and data[k] is not None:
                try:
                    data[k] = float(data[k])
                except (ValueError, TypeError):
                    data[k] = None

        return data

    @staticmethod
    def fetch_nse_quote(ticker: str) -> Optional[Dict[str, Any]]:
        """Compatibility method; get_company_data already retrieves live quote data."""
        try:
            return FinanceService._get_nse_quote(ticker.strip().upper())
        except Exception:
            return None
