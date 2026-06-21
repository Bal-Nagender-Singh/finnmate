import requests
import yfinance as yf
import pandas as pd

def test_yf(symbol):
    session = requests.Session()
    session.headers.update({
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
    })
    ticker = yf.Ticker(symbol, session=session)
    try:
        hist = ticker.history(period="1mo")
        print(f"yfinance {symbol} history count: {len(hist)}")
        if not hist.empty:
            print(f"yfinance {symbol} latest close: {hist['Close'].iloc[-1]}")
    except Exception as e:
        print(f"yfinance {symbol} failed: {e}")

def test_nse(symbol):
    headers = {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        "Accept": "application/json,text/plain,*/*",
        "Referer": "https://www.nseindia.com/",
    }
    session = requests.Session()
    try:
        session.get("https://www.nseindia.com/", headers=headers, timeout=10)
        res = session.get(
            f"https://www.nseindia.com/api/quote-equity?symbol={symbol}",
            headers=headers,
            timeout=15
        )
        print(f"NSE {symbol} status: {res.status_code}")
        if res.status_code == 200:
            print(f"NSE {symbol} data name: {res.json().get('metadata', {}).get('companyName')}")
    except Exception as e:
        print(f"NSE {symbol} failed: {e}")

print("--- Testing KAYNES ---")
test_yf("KAYNES.NS")
test_nse("KAYNES")

print("\n--- Testing SYRMA ---")
test_yf("SYRMA.NS")
test_nse("SYRMA")

print("\n--- Testing KPIGREEN ---")
test_yf("KPIGREEN.NS")
test_nse("KPIGREEN")
