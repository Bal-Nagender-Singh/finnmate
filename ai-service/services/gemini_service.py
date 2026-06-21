"""Dynamic entity resolution and research analysis through Gemini and live APIs."""

import json
import os
import re
from typing import Any, Dict

import dotenv

dotenv.load_dotenv()


class GeminiService:
    @staticmethod
    def _get_client():
        api_key = os.getenv("GEMINI_API_KEY", "").strip()
        if not api_key or api_key == "your_gemini_api_key_here":
            return None
        import google.generativeai as genai
        genai.configure(api_key=api_key)
        return genai.GenerativeModel("gemini-1.5-flash")

    @staticmethod
    def resolve_ticker_from_query(query: str) -> Dict[str, Any]:
        """Resolve a company/ticker with Gemini, then verify it against live market data."""
        model = GeminiService._get_client()
        prompt = (
            "Extract a publicly traded company or market symbol from the user's question. "
            "Return JSON with ticker, company_name, exchange, and sector. Use null for every field if no listed "
            "security is mentioned. For NSE symbols use the Yahoo-compatible .NS suffix and for BSE use .BO. "
            "Do not guess a representative company for a sector or a general question.\n\n"
            f"User question: {query}"
        )
        text = ""
        if model is not None:
            try:
                response = model.generate_content(prompt)
                text = response.text
            except Exception as exc:
                print(f"Gemini entity resolution failed: {exc}; trying Neysa.")
        if not text:
            from services.neysa_service import NeysaService
            text = NeysaService.chat_complete(
                system_prompt="Resolve listed-market entities. Return only the requested JSON and do not guess.",
                user_prompt=prompt,
                model="qwen",
                json_mode=True,
                temperature=0.0,
            )
        text = re.sub(r"```(?:json)?", "", text).strip().strip("`")
        parsed = json.loads(text)
        ticker = parsed.get("ticker")
        if not ticker:
            return {**parsed, "original_query": query, "source": "gemini", "verified": False}

        from services.finance_service import FinanceService
        try:
            verified_data = FinanceService.get_company_data(str(ticker).upper(), scope="quote")
        except Exception:
            return {
                "ticker": str(ticker).upper(),
                "company_name": parsed.get("company_name"),
                "exchange": parsed.get("exchange"),
                "sector": parsed.get("sector"),
                "original_query": query,
                "source": "model_unverified",
                "verified": False,
            }
        return {
            "ticker": str(ticker).upper(),
            "company_name": verified_data.get("name") or parsed.get("company_name"),
            "exchange": parsed.get("exchange"),
            "sector": verified_data.get("sector") or parsed.get("sector"),
            "original_query": query,
            "source": "model+live_market_api",
            "verified": True,
            "_market_data": verified_data,
        }

    @staticmethod
    def analyse_sector(sector: str, ticker: str, company_name: str = "") -> str:
        model = GeminiService._get_client()
        prompt = (
            "Using only current, verifiable knowledge, analyze the requested sector as it relates to the company. "
            "Do not insert generic claims or unsupported figures. State when current evidence is unavailable.\n"
            f"Company: {company_name or ticker}\nSector: {sector}"
        )
        if model is not None:
            try:
                return model.generate_content(prompt).text.strip()
            except Exception as exc:
                print(f"Gemini sector analysis failed: {exc}; trying Neysa.")
        from services.neysa_service import NeysaService
        return NeysaService.chat_complete(
            system_prompt="Provide evidence-grounded sector analysis without invented values.",
            user_prompt=prompt,
            model="deepseek",
            temperature=0.0,
        ).strip()

    @staticmethod
    def extract_market_data(ticker: str, web_evidence: list) -> Dict[str, Any]:
        """Final fallback: extract only values explicitly present in web evidence."""
        model = GeminiService._get_client()
        if model is None or not web_evidence:
            return {}
        prompt = (
            "Extract market data only from the supplied web evidence. Never use memory or estimate. Return JSON with "
            "name, currency, price, change, changePercent, marketCap, sector, industry, peRatio, pegRatio, pbRatio, "
            "evToEbitda, targetPrice, beta, dividendYield, financials, and sources. Use null/empty arrays when absent.\n"
            f"Ticker: {ticker}\nEvidence: {json.dumps(web_evidence, default=str)}"
        )
        response = model.generate_content(prompt)
        cleaned = re.sub(r"```(?:json)?", "", response.text).strip().strip("`")
        parsed = json.loads(cleaned)
        if not isinstance(parsed, dict):
            return {}
        parsed["ticker"] = ticker
        parsed["sources"] = [item.get("link") for item in web_evidence if item.get("link")]
        return parsed

    @staticmethod
    def search_stocks(query: str) -> list:
        result = GeminiService.resolve_ticker_from_query(query)
        return [result] if result.get("ticker") else []
