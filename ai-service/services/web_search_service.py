import os
import requests
import xml.etree.ElementTree as ET
from typing import List, Dict


class WebSearchService:
    """Simple web search service to fetch news articles for a query.

    It uses Google News RSS feed (public) to retrieve recent articles.
    The method returns a list of dictionaries with 'title' and 'link'.
    """

    @staticmethod
    def search(query: str, max_results: int = 10) -> List[Dict[str, str]]:
        """Search for news related to *query*.

        Args:
            query: Search term, e.g., "RELIANCE".
            max_results: Maximum number of articles to return.
        Returns:
            A list of dicts: [{"title": ..., "link": ...}, ...]
        """
        # Encode query for URL
        encoded = requests.utils.quote(query)
        rss_url = f"https://news.google.com/rss/search?q={encoded}"
        try:
            resp = requests.get(rss_url, timeout=10)
            resp.raise_for_status()
            root = ET.fromstring(resp.content)
            items = []
            for i, item in enumerate(root.iter('item')):
                if i >= max_results:
                    break
                title_el = item.find('title')
                link_el = item.find('link')
                if title_el is None or link_el is None:
                    continue
                items.append({
                    'title': title_el.text or '',
                    'link': link_el.text or ''
                })
            return items
        except Exception as e:
            print(f"⚠️ WebSearchService error for query '{query}': {e}")
            return []

    @staticmethod
    def search_web(query: str, max_results: int = 8) -> List[Dict[str, str]]:
        """Search the live web through Tavily, preserving URLs and result text."""
        api_key = os.getenv("TAVILY_API_KEY", "").strip()
        if not api_key:
            return []
        try:
            response = requests.post(
                "https://api.tavily.com/search",
                json={
                    "api_key": api_key,
                    "query": query,
                    "search_depth": "advanced",
                    "max_results": max_results,
                    "include_answer": False,
                },
                timeout=20,
            )
            response.raise_for_status()
            return [
                {
                    "title": item.get("title", ""),
                    "link": item.get("url", ""),
                    "content": item.get("content", ""),
                }
                for item in response.json().get("results", [])
                if item.get("url")
            ]
        except Exception as exc:
            print(f"Web search failed for '{query}': {exc}")
            return []
