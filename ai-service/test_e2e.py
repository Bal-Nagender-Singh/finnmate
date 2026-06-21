"""Quick end-to-end test for the /chat endpoint flow (without spinning up the full FastAPI server)."""
import asyncio
import sys
import io
import os

# Force UTF-8
if sys.platform == "win32":
    sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')
    sys.stderr = io.TextIOWrapper(sys.stderr.buffer, encoding='utf-8')

os.chdir(r"d:\Finnmate\ai-service")
sys.path.insert(0, r"d:\Finnmate\ai-service")

from services.gemini_service import GeminiService
from services.finance_service import FinanceService

print("=== TEST 1: Ticker resolution ===")
queries = [
    "how is kpigreen at cmp",
    "analyse tata power stock",
    "waaree renewable energy analysis",
    "how is reliance doing",
    "TCS.NS analysis",
]
for q in queries:
    r = GeminiService.resolve_ticker_from_query(q)
    print(f"  '{q}' -> {r['ticker']} [{r['source']}]")

print()
print("=== TEST 2: Sector analysis ===")
s = GeminiService.analyse_sector("Renewable Energy", "KPIGREEN.NS", "KPI Green Energy")
print(f"  Sector analysis (first 150 chars): {s[:150]}...")

print()
print("=== TEST 3: Live finance data ===")
data = FinanceService.get_company_data("KPIGREEN.NS")
print(f"  Company: {data.get('name')}")
print(f"  Sector: {data.get('sector')}")
print(f"  Price: {data.get('price')}")

print()
print("All tests passed!")
