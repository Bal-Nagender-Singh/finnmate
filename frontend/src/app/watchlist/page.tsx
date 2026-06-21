'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';

type WatchlistItem = {
  id: number;
  ticker: string;
  company_name?: string;
  currency?: string;
  price?: number;
  change?: number;
  changePercent?: number;
  peRatio?: number | null;
  marketCap?: number | null;
  fiftyTwoWeekHigh?: number | null;
  fiftyTwoWeekLow?: number | null;
  sector?: string | null;
  industry?: string | null;
  marketState?: string | null;
  asOf?: string;
  quote_error?: boolean;
};

type AlertItem = {
  id: number;
  ticker: string;
  trigger_type: string;
  threshold?: number | null;
};

type SearchSuggestion = {
  ticker: string;
  name: string;
  exchange?: string;
};

const errorMessage = (error: unknown) => error instanceof Error ? error.message : 'Unknown error';

export default function WatchlistsPage() {
  const [ticker, setTicker] = useState('');
  const [watchlist, setWatchlist] = useState<WatchlistItem[]>([]);
  
  // Alert Setup State
  const [alertTicker, setAlertTicker] = useState('');
  const [triggerType, setTriggerType] = useState('price_movement');
  const [threshold, setThreshold] = useState('');
  const [alerts, setAlerts] = useState<AlertItem[]>([]);
  
  const [loading, setLoading] = useState(true);

  // Search & Tab State
  const [activeTab, setActiveTab] = useState<'search' | 'watchlist'>('search');
  const [suggestions, setSuggestions] = useState<SearchSuggestion[]>([]);
  const [searching, setSearching] = useState(false);

  const fetchWatchlistAndAlerts = async () => {
    try {
      const headers = { 'user-id': 'user_1' };
      const [watchRes, alertsRes] = await Promise.all([
        fetch('http://localhost:5000/api/analysis/watchlist', { headers }).then(r => r.json()).catch(() => []),
        fetch('http://localhost:5000/api/analysis/alerts', { headers }).then(r => r.json()).catch(() => [])
      ]);
      setWatchlist(Array.isArray(watchRes) ? watchRes : []);
      setAlerts(Array.isArray(alertsRes) ? alertsRes : []);
    } catch (err) {
      console.warn(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const initialLoadTimer = window.setTimeout(fetchWatchlistAndAlerts, 0);
    const refreshTimer = window.setInterval(fetchWatchlistAndAlerts, 30_000);
    return () => {
      window.clearTimeout(initialLoadTimer);
      window.clearInterval(refreshTimer);
    };
  }, []);

  const formatPrice = (value?: number, currency = 'USD') => {
    if (typeof value !== 'number') return 'N/A';
    return new Intl.NumberFormat(currency === 'INR' ? 'en-IN' : 'en-US', {
      style: 'currency', currency, maximumFractionDigits: 2
    }).format(value);
  };

  const formatMarketCap = (value?: number | null, currency = 'USD') => {
    if (typeof value !== 'number') return 'N/A';
    return new Intl.NumberFormat(currency === 'INR' ? 'en-IN' : 'en-US', {
      style: 'currency', currency, notation: 'compact', maximumFractionDigits: 2
    }).format(value);
  };

  useEffect(() => {
    if (ticker.trim().length < 2) {
      return;
    }

    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const response = await fetch(`http://localhost:5000/api/analysis/search?q=${encodeURIComponent(ticker)}`);
        if (response.ok) {
          const data = await response.json();
          setSuggestions(data || []);
        }
      } catch (err) {
        console.warn(err);
      } finally {
        setSearching(false);
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [ticker]);

  const handleSelectSuggestion = async (selected: { ticker: string; name: string }) => {
    try {
      const response = await fetch('http://localhost:5000/api/analysis/watchlist', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'user-id': 'user_1'
        },
        body: JSON.stringify({
          ticker: selected.ticker.toUpperCase(),
          companyName: selected.name
        })
      });

      if (response.ok) {
        setTicker('');
        setSuggestions([]);
        fetchWatchlistAndAlerts();
        setActiveTab('watchlist');
      } else {
        alert('Failed to add symbol');
      }
    } catch (err: unknown) {
      alert('Error: ' + errorMessage(err));
    }
  };

  const handleAddWatch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ticker) return;

    try {
      const response = await fetch('http://localhost:5000/api/analysis/watchlist', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'user-id': 'user_1'
        },
        body: JSON.stringify({ ticker: ticker.toUpperCase() })
      });

      if (response.ok) {
        setTicker('');
        setSuggestions([]);
        fetchWatchlistAndAlerts();
        setActiveTab('watchlist');
      } else {
        alert('Failed to add symbol');
      }
    } catch (err: unknown) {
      alert('Error: ' + errorMessage(err));
    }
  };

  const handleAddAlert = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!alertTicker || !triggerType) return;

    try {
      const response = await fetch('http://localhost:5000/api/analysis/alerts', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'user-id': 'user_1'
        },
        body: JSON.stringify({
          ticker: alertTicker.toUpperCase(),
          triggerType,
          threshold: threshold ? Number(threshold) : null
        })
      });

      if (response.ok) {
        setAlertTicker('');
        setThreshold('');
        fetchWatchlistAndAlerts();
      } else {
        alert('Failed to set alert');
      }
    } catch (err: unknown) {
      alert('Error: ' + errorMessage(err));
    }
  };

  const handleDeleteWatch = async (sym: string) => {
    try {
      const response = await fetch(`http://localhost:5000/api/analysis/watchlist/${sym}`, {
        method: 'DELETE',
        headers: { 'user-id': 'user_1' }
      });
      if (response.ok) {
        fetchWatchlistAndAlerts();
      }
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10 flex flex-col gap-10">
      
      <div>
        <h2 className="text-2xl font-bold tracking-tight text-slate-100">Watchlists & Performance Alerts</h2>
        <p className="text-sm text-slate-400 mt-1 font-sans">Save high-growth assets and configure automatic notifications for corporate events or price movements.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Watchlist manager */}
        <div className="lg:col-span-2 flex flex-col gap-6">
          <div className="glass-panel p-6 flex flex-col gap-6">
            
            {/* Tabs */}
            <div className="flex border-b border-slate-800 gap-2">
              <button
                type="button"
                onClick={() => setActiveTab('search')}
                className={`pb-3 px-4 text-xs font-extrabold uppercase tracking-wider font-mono border-b-2 transition ${
                  activeTab === 'search'
                    ? 'border-cyan-500 text-cyan-400'
                    : 'border-transparent text-slate-400 hover:text-slate-200'
                }`}
              >
                Search & Add
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('watchlist')}
                className={`pb-3 px-4 text-xs font-extrabold uppercase tracking-wider font-mono border-b-2 transition ${
                  activeTab === 'watchlist'
                    ? 'border-cyan-500 text-cyan-400'
                    : 'border-transparent text-slate-400 hover:text-slate-200'
                }`}
              >
                Your Watchlist ({watchlist.length})
              </button>
            </div>

            {activeTab === 'search' ? (
              <div className="flex flex-col gap-4">
                <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-200 font-mono">Search Stocks</h3>
                <div className="relative">
                  <form onSubmit={handleAddWatch} className="flex gap-4">
                    <div className="relative flex-grow">
                      <input
                        type="text"
                        value={ticker}
                        onChange={(e) => {
                          setTicker(e.target.value);
                          if (e.target.value.trim().length < 2) setSuggestions([]);
                        }}
                        placeholder="Enter stock symbol or company name (e.g. INFY, Apple)"
                        className="w-full h-10 px-3 rounded bg-slate-950 border border-slate-800 focus:border-cyan-500 focus:outline-none text-xs text-slate-200 font-mono"
                        required
                      />
                      {searching && (
                        <div className="absolute right-3 top-2.5 text-[10px] font-mono text-slate-500">
                          Searching...
                        </div>
                      )}
                    </div>
                    <button 
                      type="submit"
                      className="px-6 rounded bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-[#090d16] font-bold text-xs transition"
                    >
                      Track Symbol
                    </button>
                  </form>

                  {/* Suggestions list */}
                  {suggestions.length > 0 && (
                    <div className="absolute left-0 right-0 mt-2 max-h-60 overflow-y-auto rounded-md bg-slate-950 border border-slate-800 z-50 shadow-2xl divide-y divide-slate-900/60">
                      {suggestions.map((s) => (
                        <button
                          key={s.ticker}
                          type="button"
                          onClick={() => handleSelectSuggestion(s)}
                          className="w-full text-left px-4 py-3 hover:bg-slate-900/50 flex justify-between items-center text-xs transition group"
                        >
                          <div className="flex flex-col gap-0.5">
                            <span className="text-slate-100 font-bold font-mono group-hover:text-cyan-400 transition">{s.ticker}</span>
                            <span className="text-slate-400 text-[10px] truncate max-w-[200px] sm:max-w-md">{s.name}</span>
                          </div>
                          <div className="flex items-center gap-3">
                            <span className="text-[9px] px-1.5 py-0.5 rounded bg-slate-900 text-slate-400 font-mono">{s.exchange}</span>
                            <span className="text-cyan-400 font-bold text-[10px] group-hover:scale-105 transition">+ Add</span>
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="flex flex-col gap-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-200 font-mono">Your Watchlist</h3>
                  <span className="text-[10px] text-slate-500 font-mono">Auto-refreshes every 30s · Market data may be delayed</span>
                </div>
                <div className="flex flex-col gap-3">
                  {loading ? (
                    <div className="text-center py-6 text-xs text-slate-500 font-mono">Loading trackers...</div>
                  ) : watchlist.length === 0 ? (
                    <div className="text-center py-10 text-xs text-slate-500 font-mono">Watchlist is currently empty.</div>
                  ) : (
                    watchlist.map((w) => (
                      <div key={w.id} className="p-4 rounded-lg bg-slate-950/40 border border-slate-800 text-xs font-mono">
                        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                          <div className="min-w-0 lg:w-56">
                            <div className="flex items-center gap-2">
                              <span className="text-slate-100 font-bold">{w.ticker}</span>
                              {w.marketState && <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[9px] text-slate-400">{w.marketState}</span>}
                            </div>
                            <div className="mt-1 truncate text-[10px] text-slate-500">{w.company_name || 'Company name unavailable'}</div>
                            <div className="mt-1 truncate text-[9px] text-slate-600">{[w.sector, w.industry].filter(Boolean).join(' · ')}</div>
                          </div>
                          <div className="grid flex-1 grid-cols-2 gap-3 sm:grid-cols-4">
                            <div><div className="text-[9px] uppercase text-slate-500">Current price</div><div className="mt-1 font-bold text-slate-100">{formatPrice(w.price, w.currency)}</div><div className={`text-[9px] ${(w.change || 0) >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>{typeof w.changePercent === 'number' ? `${w.changePercent >= 0 ? '+' : ''}${w.changePercent.toFixed(2)}%` : 'N/A'}</div></div>
                            <div><div className="text-[9px] uppercase text-slate-500">P/E (TTM)</div><div className="mt-1 font-bold text-slate-200">{typeof w.peRatio === 'number' ? w.peRatio.toFixed(2) : 'N/A'}</div></div>
                            <div><div className="text-[9px] uppercase text-slate-500">Market cap</div><div className="mt-1 font-bold text-slate-200">{formatMarketCap(w.marketCap, w.currency)}</div></div>
                            <div><div className="text-[9px] uppercase text-slate-500">52-week range</div><div className="mt-1 text-[10px] font-bold text-slate-200">{typeof w.fiftyTwoWeekLow === 'number' && typeof w.fiftyTwoWeekHigh === 'number' ? `${formatPrice(w.fiftyTwoWeekLow, w.currency)} – ${formatPrice(w.fiftyTwoWeekHigh, w.currency)}` : 'N/A'}</div></div>
                          </div>
                          <div className="flex shrink-0 gap-4">
                            <Link href={`/analysis/${w.ticker}`} className="text-cyan-400 hover:underline">Analyze</Link>
                            <span className="text-slate-700">|</span>
                            <button 
                              onClick={() => handleDeleteWatch(w.ticker)}
                              className="text-rose-400 hover:text-rose-300 transition"
                            >
                              Remove
                            </button>
                          </div>
                        </div>
                        {w.quote_error && <div className="mt-3 text-[10px] text-amber-400">Live quote is temporarily unavailable.</div>}
                        {w.asOf && <div className="mt-2 text-right text-[9px] text-slate-600">Quote time: {new Date(w.asOf).toLocaleString()}</div>}
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Alert managers */}
        <div className="flex flex-col gap-8">
          
          {/* Add alert form */}
          <div className="glass-panel p-6 flex flex-col gap-4">
            <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-200 font-mono">Set Indicator Trigger</h3>

            <form onSubmit={handleAddAlert} className="flex flex-col gap-3.5 text-xs">
              <div className="flex flex-col gap-1">
                <label className="text-slate-400 font-semibold uppercase text-[10px]">Security Ticker</label>
                <input
                  type="text"
                  value={alertTicker}
                  onChange={(e) => setAlertTicker(e.target.value)}
                  placeholder="e.g. TSLA, HDFCBANK.NS"
                  className="h-10 px-3 rounded bg-slate-950 border border-slate-800 focus:border-cyan-500 focus:outline-none text-slate-200"
                  required
                />
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-slate-400 font-semibold uppercase text-[10px]">Trigger Target</label>
                <select
                  value={triggerType}
                  onChange={(e) => setTriggerType(e.target.value)}
                  className="h-10 px-3 rounded bg-slate-950 border border-slate-800 focus:border-cyan-500 focus:outline-none text-slate-200"
                >
                  <option value="price_movement">Price Movement Alert</option>
                  <option value="revenue_decline">Revenue Decline spikes</option>
                  <option value="debt_increase">Debt expansion trigger</option>
                  <option value="major_news">Major corporate news events</option>
                </select>
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-slate-400 font-semibold uppercase text-[10px]">Threshold Value (Optional)</label>
                <input
                  type="number"
                  value={threshold}
                  onChange={(e) => setThreshold(e.target.value)}
                  placeholder="e.g. 250"
                  className="h-10 px-3 rounded bg-slate-950 border border-slate-800 focus:border-cyan-500 focus:outline-none text-slate-200"
                />
              </div>

              <button
                type="submit"
                className="w-full py-2.5 rounded bg-slate-800 hover:bg-slate-700 text-cyan-400 border border-cyan-500/10 font-bold text-xs transition mt-2"
              >
                Set Alert Indicator
              </button>
            </form>
          </div>

          {/* Active Alerts Panel */}
          <div className="glass-panel p-6 flex flex-col gap-4">
            <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-200 font-mono">Active Monitor Alert Triggers</h3>

            <div className="flex flex-col gap-2">
              {alerts.length === 0 ? (
                <div className="text-center py-6 text-xs text-slate-500 font-mono">No active alerts configured.</div>
              ) : (
                alerts.map((a) => (
                  <div key={a.id} className="p-3 rounded bg-slate-950/40 border border-slate-800 text-[11px] font-mono flex flex-col gap-1">
                    <div className="flex justify-between">
                      <span className="text-cyan-400 font-bold">{a.ticker}</span>
                      <span className="text-[9px] px-1.5 py-0.5 rounded bg-emerald-950 text-emerald-400 font-bold uppercase">MONITORING</span>
                    </div>
                    <span className="text-slate-400 uppercase text-[9px] mt-1">
                      Target: {a.trigger_type.replace('_', ' ')} {a.threshold ? `(limit: ${a.threshold})` : ''}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>

        </div>

      </div>
    </div>
  );
}
