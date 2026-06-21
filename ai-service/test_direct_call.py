import sys
import asyncio
sys.path.append(r"d:\Finnmate\ai-service")

from api.analysis import generate_analysis, AnalysisRequest

async def main():
    req = AnalysisRequest(ticker="KAYNES.NS", mode="deep")
    res = await generate_analysis(req)
    print("Ticker:", res.get("ticker"))
    print("Company Name:", res.get("company_data", {}).get("name"))
    print("Peers:", res.get("peers"))
    print("Peers Table:", res.get("peers_table"))

asyncio.run(main())
