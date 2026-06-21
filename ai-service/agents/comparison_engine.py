"""Deterministic, query-aware stock comparison from verified numeric data."""

import math
import re
from typing import Any, Callable, Dict, List, Optional

from agents.runtime import number


Metric = tuple[str, str, Callable[[Dict[str, Any]], Any], str]


def _latest(data: Dict[str, Any]) -> Dict[str, Any]:
    rows = [row for row in data.get("financials", []) if isinstance(row, dict)]
    return max(rows, key=lambda row: row.get("year") or 0) if rows else {}


def _growth(data: Dict[str, Any], field: str) -> Optional[float]:
    rows = sorted(
        [row for row in data.get("financials", []) if isinstance(row, dict) and number(row.get(field)) is not None],
        key=lambda row: row.get("year") or 0,
    )
    if len(rows) < 2:
        return None
    old, new = number(rows[-2].get(field)), number(rows[-1].get(field))
    return ((new / old) - 1) * 100 if old not in (None, 0) and new is not None else None


def _return(data: Dict[str, Any], sessions: int) -> Optional[float]:
    closes = [number(row.get("close")) for row in data.get("historicalData", []) if isinstance(row, dict)]
    closes = [value for value in closes if value is not None]
    if len(closes) <= sessions or closes[-sessions - 1] == 0:
        return None
    return ((closes[-1] / closes[-sessions - 1]) - 1) * 100


def _volatility(data: Dict[str, Any]) -> Optional[float]:
    closes = [number(row.get("close")) for row in data.get("historicalData", []) if isinstance(row, dict)]
    closes = [value for value in closes if value is not None and value > 0]
    if len(closes) < 20:
        return None
    returns = [math.log(closes[i] / closes[i - 1]) for i in range(1, len(closes))]
    mean = sum(returns) / len(returns)
    variance = sum((item - mean) ** 2 for item in returns) / (len(returns) - 1)
    return math.sqrt(variance) * math.sqrt(252) * 100


METRICS: List[Metric] = [
    ("Valuation", "P/E", lambda d: d.get("peRatio"), "lower"),
    ("Valuation", "P/B", lambda d: d.get("pbRatio"), "lower"),
    ("Valuation", "PEG", lambda d: d.get("pegRatio"), "lower"),
    ("Valuation", "EV/EBITDA", lambda d: d.get("evToEbitda"), "lower"),
    ("Income", "Dividend yield", lambda d: d.get("dividendYield"), "higher"),
    ("Risk", "Beta", lambda d: d.get("beta"), "lower"),
    ("Risk", "Annualized volatility", _volatility, "lower"),
    ("Momentum", "1-month return", lambda d: _return(d, 21), "higher"),
    ("Momentum", "3-month return", lambda d: _return(d, 63), "higher"),
    ("Momentum", "6-month return", lambda d: _return(d, 126), "higher"),
    ("Momentum", "1-year return", lambda d: _return(d, 251), "higher"),
    ("Growth", "Revenue growth", lambda d: _growth(d, "revenue"), "higher"),
    ("Growth", "Net-income growth", lambda d: _growth(d, "netIncome"), "higher"),
    ("Growth", "Free-cash-flow growth", lambda d: _growth(d, "freeCashFlow"), "higher"),
    ("Profitability", "Operating margin", lambda d: _latest(d).get("operatingMargin"), "higher"),
    ("Profitability", "Net margin", lambda d: _latest(d).get("netMargin"), "higher"),
    ("Profitability", "ROE", lambda d: _latest(d).get("roe"), "higher"),
    ("Cash flow", "Free cash flow", lambda d: _latest(d).get("freeCashFlow"), "higher"),
    ("Balance sheet", "Debt/equity", lambda d: _latest(d).get("debtToEquity"), "lower"),
    ("Balance sheet", "Cash", lambda d: _latest(d).get("cashAndEquivalents"), "higher"),
]

CATEGORY_TERMS = {
    "Valuation": ("valuation", "value", "cheap", "expensive", "pe", "p/e", "multiple"),
    "Income": ("dividend", "income", "yield"),
    "Risk": ("risk", "safe", "beta", "volatility"),
    "Momentum": ("return", "performance", "momentum", "price"),
    "Growth": ("growth", "revenue", "sales", "earnings"),
    "Profitability": ("profit", "margin", "roe", "profitable"),
    "Cash flow": ("cash flow", "fcf"),
    "Balance sheet": ("debt", "balance sheet", "leverage", "cash"),
}


def _selected_metrics(query: str) -> List[Metric]:
    lowered = query.lower()
    categories = {category for category, terms in CATEGORY_TERMS.items() if any(term in lowered for term in terms)}
    return [metric for metric in METRICS if metric[0] in categories] if categories else METRICS


def _fmt(value: Optional[float]) -> str:
    if value is None:
        return "N/A"
    magnitude = abs(value)
    if magnitude >= 1_000_000_000:
        return f"{value / 1_000_000_000:.2f}B"
    if magnitude >= 1_000_000:
        return f"{value / 1_000_000:.2f}M"
    return f"{value:.2f}"


def build_comparison(query: str, datasets: List[Dict[str, Any]]) -> Dict[str, Any]:
    securities = [item for item in datasets if isinstance(item, dict) and item.get("ticker")]
    if len(securities) < 2:
        return {"rows": [], "wins": {}, "answer": "I dont have enough reliable data to compare at least two securities."}
    wins = {str(item["ticker"]): 0 for item in securities}
    rows = []
    for category, label, getter, preference in _selected_metrics(query):
        values = {str(item["ticker"]): number(getter(item)) for item in securities}
        available = {ticker: value for ticker, value in values.items() if value is not None}
        if len(available) < 2:
            continue
        best_value = max(available.values()) if preference == "higher" else min(available.values())
        leaders = [ticker for ticker, value in available.items() if math.isclose(value, best_value, rel_tol=1e-9)]
        winner = "Tie" if len(leaders) > 1 else leaders[0]
        if winner != "Tie":
            wins[winner] += 1
        rows.append({"category": category, "parameter": label, "values": values, "winner": winner,
                     "basis": f"{preference} is better"})
    headers = ["Category", "Parameter", *wins.keys(), "Outperformed by", "Basis"]
    table = ["| " + " | ".join(headers) + " |", "|" + "|".join(["---"] * len(headers)) + "|"]
    for row in rows:
        table.append("| " + " | ".join([
            row["category"], row["parameter"], *[_fmt(row["values"][ticker]) for ticker in wins],
            row["winner"], row["basis"],
        ]) + " |")
    ranked = sorted(wins.items(), key=lambda item: item[1], reverse=True)
    score = ", ".join(f"{ticker}: {count}/{len(rows)}" for ticker, count in ranked)
    conclusion = f"Conclusion: across {len(rows)} comparable parameters selected for this query, {score}."
    if len(ranked) > 1 and ranked[0][1] == ranked[1][1]:
        conclusion += " No single security leads overall; use the parameter-level winners above."
    else:
        conclusion += f" {ranked[0][0]} leads on the largest number of measured parameters."
    return {"rows": rows, "wins": wins, "answer": "\n".join(table + ["", conclusion])}
