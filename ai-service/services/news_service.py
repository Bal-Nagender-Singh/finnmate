"""Live news retrieval and model-based sentiment analysis."""

import json
import os
from datetime import date, timedelta
from typing import Any, Dict

import requests
import yfinance as yf

from services.neysa_service import NeysaService
from services.web_search_service import WebSearchService


class NewsService:
    @staticmethod
    def get_news_and_sentiment(ticker: str) -> Dict[str, Any]:
        articles = []
        try:
            for item in (yf.Ticker(ticker.strip().upper()).news or [])[:10]:
                content = item.get("content") or item
                link = (content.get("canonicalUrl") or {}).get("url") or content.get("link")
                title = content.get("title")
                if title and link:
                    articles.append({
                        "title": title,
                        "source": (content.get("provider") or {}).get("displayName") or content.get("publisher"),
                        "link": link,
                        "pubDate": content.get("pubDate") or content.get("providerPublishTime"),
                    })
        except Exception as exc:
            print(f"Yahoo news API failed for {ticker}: {exc}")

        finnhub_key = os.getenv("FINNHUB_API_KEY", "").strip()
        if finnhub_key:
            try:
                today = date.today()
                rows = requests.get(
                    "https://finnhub.io/api/v1/company-news",
                    params={"symbol": ticker, "from": str(today - timedelta(days=30)), "to": str(today), "token": finnhub_key},
                    timeout=15,
                ).json()
                articles.extend({"title": row.get("headline"), "source": row.get("source"),
                                 "link": row.get("url"), "pubDate": row.get("datetime"), "summary": row.get("summary")}
                                for row in rows[:10] if row.get("headline") and row.get("url"))
            except Exception as exc:
                print(f"Finnhub news API failed for {ticker}: {exc}")

        news_key = os.getenv("NEWS_API_KEY", "").strip()
        if news_key:
            try:
                rows = requests.get(
                    "https://newsapi.org/v2/everything",
                    params={"q": ticker, "sortBy": "publishedAt", "pageSize": 10, "apiKey": news_key}, timeout=15,
                ).json().get("articles", [])
                articles.extend({"title": row.get("title"), "source": (row.get("source") or {}).get("name"),
                                 "link": row.get("url"), "pubDate": row.get("publishedAt"), "summary": row.get("description")}
                                for row in rows if row.get("title") and row.get("url"))
            except Exception as exc:
                print(f"NewsAPI failed for {ticker}: {exc}")

        articles.extend(
            {"title": item.get("title"), "link": item.get("link"), "content": item.get("content")}
            for item in WebSearchService.search_web(f"{ticker} latest company news", max_results=8)
            if item.get("title") and item.get("link")
        )
        articles = list({(item.get("title"), item.get("link")): item for item in articles}.values())[:25]
        if not articles:
            return {"articles": [], "overallScore": None, "sentimentRating": None}

        raw = NeysaService.chat_complete(
            system_prompt=(
                "Assess sentiment from only the supplied live headlines. Return JSON with articles (the same articles, "
                "each adding sentiment and a short evidence-based rationale), overallScore from 0-100, and "
                "sentimentRating. Do not invent events or values."
            ),
            user_prompt=json.dumps(articles, default=str),
            model="qwen",
            json_mode=True,
            temperature=0.0,
        )
        return json.loads(raw)
