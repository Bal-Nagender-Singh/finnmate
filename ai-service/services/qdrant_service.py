"""Runtime document store used for user-ingested research evidence."""

import random
import os
from typing import Any, Dict, List

import requests


# Never seed financial claims: only application/user-ingested documents belong here.
in_memory_store: List[Dict[str, Any]] = []


class QdrantService:
    @staticmethod
    def chunk_text(text: str, chunk_size: int = 1000, overlap: int = 200) -> List[str]:
        chunks: List[str] = []
        start = 0
        while start < len(text):
            chunk = text[start:start + chunk_size]
            if start + chunk_size < len(text):
                last_space = chunk.rfind(" ")
                if last_space > chunk_size * 0.8:
                    chunk = chunk[:last_space]
            chunk = chunk.strip()
            if not chunk:
                break
            chunks.append(chunk)
            step = len(chunk) - overlap
            if step <= 0:
                break
            start += step
        return chunks

    @staticmethod
    def ingest_document(ticker: str, file_name: str, file_type: str, content: str) -> None:
        target_ticker = ticker.strip().upper()
        chunks = QdrantService.chunk_text(content)
        print(f"Ingesting document: {file_name} for {target_ticker} ({len(chunks)} chunks)")
        for index, chunk in enumerate(chunks):
            in_memory_store.append({
                "id": f"{target_ticker}-{random.randint(10000, 99999)}-{index}",
                "ticker": target_ticker,
                "fileName": file_name,
                "fileType": file_type,
                "text": chunk,
            })

    @staticmethod
    def query_document(ticker: str, query_text: str, limit: int = 4) -> List[Dict[str, Any]]:
        target_ticker = ticker.strip().upper()
        qdrant_url = os.getenv("QDRANT_URL", "").strip().rstrip("/")
        if qdrant_url:
            try:
                response = requests.post(
                    f"{qdrant_url}/collections/finnmate_documents/points/scroll",
                    headers={"api-key": os.getenv("QDRANT_API_KEY", "")},
                    json={
                        "filter": {"must": [{"key": "ticker", "match": {"value": target_ticker}}]},
                        "limit": limit, "with_payload": True, "with_vector": False,
                    }, timeout=12,
                )
                response.raise_for_status()
                points = (response.json().get("result") or {}).get("points", [])
                remote = [{"id": str(point.get("id")), **(point.get("payload") or {})} for point in points]
                if remote:
                    return remote
            except Exception as exc:
                print(f"Qdrant query failed for {target_ticker}: {type(exc).__name__}")
        query_words = [word.lower() for word in query_text.split() if len(word) > 2]
        filtered = [document for document in in_memory_store if document["ticker"] == target_ticker]
        scored = []
        for document in filtered:
            lowered = document["text"].lower()
            score = sum(lowered.count(word) for word in query_words)
            scored.append({**document, "score": score})
        matches = sorted((item for item in scored if item["score"] > 0), key=lambda item: item["score"], reverse=True)
        return (matches or scored)[:limit]
