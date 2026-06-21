'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';

export default function Dashboard() {
  const [ticker, setTicker] = useState('');
  const [suggestions, setSuggestions] = useState<any[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);

  useEffect(() => {
    if (ticker.trim().length < 2) {
      setSuggestions([]);
      return;
    }

    const delayDebounceFn = setTimeout(async () => {
      try {
        const res = await fetch(`http://localhost:5000/api/analysis/search?q=${encodeURIComponent(ticker)}`);
        const data = await res.json();
        setSuggestions(Array.isArray(data) ? data : []);
      } catch (err) {
        console.error('Fetch search suggestions failed:', err);
      }
    }, 250);

    return () => clearTimeout(delayDebounceFn);
  }, [ticker]);

  const [mode, setMode] = useState<'quick' | 'deep' | 'institutional'>('deep');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisProgress, setAnalysisProgress] = useState<string[]>([]);
  const [activeStepIndex, setActiveStepIndex] = useState(-1);
  const [recentReports, setRecentReports] = useState<any[]>([]);
  const [watchlist, setWatchlist] = useState<any[]>([]);
  const [alerts, setAlerts] = useState<any[]>([]);
  const [notifications, setNotifications] = useState<any[]>([]);

  // Simulated agent names that flash during analysis
  const agentSequence = [
    'Data Intelligence Agent - Aggregating balance sheets...',
    'Fundamental Agent - Grading ROE and margins...',
    'Competitor Discovery - Scanning peer listings...',
    'Peer Comparison - Performing numerical benchmarking...',
    'Alternative Opportunity - Calculating better choices...',
    'Green Flag Agent - Checking catalysts...',
    'Red Flag Agent - Analyzing risk exposure...',
    'Valuation Agent - Simulating DCF models...',
    'Earnings Call Intelligence - Evaluating management tone...',
    'News Sentiment - Scoring FinBERT sentiment...',
    'Market Intelligence - Mapping sector dynamics...',
    'Economic Intelligence - Factoring RBI repo rates...',
    'Scoring Engine - Weighting metrics...',
    'Bull & Bear Thesis - Formulating cases...',
    'Portfolio Co-Pilot - Formulating rebalancing rules...',
    'Watchlist Agent - Generating trigger limits...',
    'Investment Committee - Finalizing consensus...',
    'CIO Agent - Formulating executive verdict...'
  ];

  // Fetch dashboard details on load
  const loadDashboardData = async () => {
    try {
      const headers = { 'user-id': 'user_1' };
      const [reportsRes, watchRes, alertsRes, notifRes] = await Promise.all([
        fetch('http://localhost:5000/api/analysis/reports', { headers }).then(r => r.json()).catch(() => []),
        fetch('http://localhost:5000/api/analysis/watchlist', { headers }).then(r => r.json()).catch(() => []),
        fetch('http://localhost:5000/api/analysis/alerts', { headers }).then(r => r.json()).catch(() => []),
        fetch('http://localhost:5000/api/analysis/notifications', { headers }).then(r => r.json()).catch(() => [])
      ]);

      setRecentReports(Array.isArray(reportsRes) ? reportsRes : []);
      setWatchlist(Array.isArray(watchRes) ? watchRes : []);
      setAlerts(Array.isArray(alertsRes) ? alertsRes : []);
      setNotifications(Array.isArray(notifRes) ? notifRes : []);
    } catch (err) {
      console.warn('Dashboard data fetch failed, using local mock defaults.', err);
    }
  };

  useEffect(() => {
    loadDashboardData();
  }, []);

  const startAnalysis = async (searchTicker: string) => {
    if (!searchTicker) return;

    setIsAnalyzing(true);
    setAnalysisProgress([]);
    setActiveStepIndex(0);

    // Simulate active agent checklist steps sequentially
    const stepInterval = mode === 'quick' ? 300 : 900;
    const stepsCount = mode === 'quick' ? 3 : agentSequence.length;

    for (let i = 0; i < stepsCount; i++) {
      await new Promise(resolve => setTimeout(resolve, stepInterval));
      setActiveStepIndex(i);
      setAnalysisProgress(prev => [...prev, mode === 'quick' ? `Executing step ${i+1}...` : agentSequence[i]]);
    }

    try {
      const response = await fetch('http://localhost:5000/api/analysis/generate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'user-id': 'user_1'
        },
        body: JSON.stringify({ ticker: searchTicker.toUpperCase(), mode })
      });

      const data = await response.json();
      if (response.ok) {
        // Redirect to analysis page
        window.location.href = `/analysis/${data.ticker.toUpperCase()}`;
      } else {
        alert(data.error || 'Failed to complete analysis');
        setIsAnalyzing(false);
      }
    } catch (err: any) {
      alert('Network error: ' + err.message);
      setIsAnalyzing(false);
    }
  };

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    startAnalysis(ticker);
  };

  const selectTrending = (symbol: string) => {
    setTicker(symbol);
  };

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10 flex flex-col gap-10">
      
      {/* Search and Ingestion panel */}
      <div className="glass-panel p-6 sm:p-8 flex flex-col gap-6">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-100">Virtual Equity Research Workspace</h2>
          <p className="text-sm text-slate-400 mt-1">Submit equity symbols to engage the 18-agent analytical research committee.</p>
        </div>

        <form onSubmit={handleSearch} className="flex flex-col gap-6">
          <div className="flex flex-col lg:flex-row items-stretch gap-4">
            <div className="flex-grow relative">
              <input
                type="text"
                value={ticker}
                onChange={(e) => {
                  setTicker(e.target.value);
                  setShowSuggestions(true);
                }}
                onFocus={() => setShowSuggestions(true)}
                onBlur={() => setTimeout(() => setShowSuggestions(false), 200)}
                placeholder="Enter company name or ticker (e.g. RELIANCE.NS, TCS.NS, AAPL, MSFT)"
                className="w-full h-12 px-4 rounded-lg border border-slate-800 bg-slate-950/80 focus:border-cyan-500 focus:outline-none text-slate-200 text-sm font-mono tracking-wide"
                disabled={isAnalyzing}
              />
              
              {showSuggestions && suggestions.length > 0 && (
                <div className="absolute left-0 right-0 mt-1.5 max-h-60 overflow-y-auto rounded-lg border border-slate-800 bg-[#090d16]/95 backdrop-blur-md shadow-2xl z-50 flex flex-col gap-0.5 p-1">
                  {suggestions.map((s) => (
                    <button
                      key={s.ticker}
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        setTicker(s.ticker);
                        setShowSuggestions(false);
                        startAnalysis(s.ticker);
                      }}
                      className="w-full text-left px-4 py-3 rounded hover:bg-slate-900/80 transition flex justify-between items-center text-xs"
                    >
                      <div className="flex flex-col">
                        <span className="font-bold text-slate-100 font-mono">{s.ticker}</span>
                        <span className="text-slate-400 font-sans mt-0.5 truncate max-w-[280px]">{s.name}</span>
                      </div>
                      <span className="px-2 py-0.5 rounded bg-slate-950 border border-slate-800 text-[10px] text-cyan-400 font-mono">{s.exchange}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
            
            <div className="flex border border-slate-800 rounded-lg p-1 bg-slate-950/40">
              <button
                type="button"
                onClick={() => setMode('quick')}
                className={`px-4 py-2 rounded text-xs font-bold transition-all ${mode === 'quick' ? 'bg-cyan-500 text-[#090d16]' : 'text-slate-400 hover:text-slate-200'}`}
                disabled={isAnalyzing}
              >
                Quick (30s)
              </button>
              <button
                type="button"
                onClick={() => setMode('deep')}
                className={`px-4 py-2 rounded text-xs font-bold transition-all ${mode === 'deep' ? 'bg-cyan-500 text-[#090d16]' : 'text-slate-400 hover:text-slate-200'}`}
                disabled={isAnalyzing}
              >
                Deep (2m)
              </button>
              <button
                type="button"
                onClick={() => setMode('institutional')}
                className={`px-4 py-2 rounded text-xs font-bold transition-all ${mode === 'institutional' ? 'bg-cyan-500 text-[#090d16]' : 'text-slate-400 hover:text-slate-200'}`}
                disabled={isAnalyzing}
              >
                Institutional RAG (5m)
              </button>
            </div>

            <button
              type="submit"
              className="h-12 px-6 rounded-lg bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-[#090d16] font-bold text-sm tracking-wide shadow-lg hover:shadow-cyan-500/20 disabled:opacity-50 transition-all"
              disabled={isAnalyzing || !ticker}
            >
              {isAnalyzing ? 'Committee Active' : 'Analyze Securities'}
            </button>
          </div>

          {/* Trending lists */}
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="text-slate-500 font-semibold uppercase font-mono">Trending:</span>
            {['RELIANCE.NS', 'TCS.NS', 'INFY.NS', 'AAPL', 'MSFT', 'WIPRO.NS'].map((sym) => (
              <button
                type="button"
                key={sym}
                onClick={() => selectTrending(sym)}
                className="px-2.5 py-1 rounded-full border border-slate-800 bg-slate-900/60 text-slate-400 hover:text-cyan-400 hover:border-cyan-500/30 transition font-mono"
                disabled={isAnalyzing}
              >
                {sym}
              </button>
            ))}
          </div>
        </form>

        {/* Dynamic In-Progress Orchestration logger */}
        {isAnalyzing && (
          <div className="border-t border-slate-800 pt-6 flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-cyan-400 font-mono flex items-center gap-2 uppercase">
                <span className="h-2 w-2 rounded-full bg-cyan-400 animate-ping"></span>
                Committee Debates Active ({activeStepIndex + 1}/{mode === 'quick' ? 3 : agentSequence.length} agents resolved)
              </span>
              <span className="text-[10px] text-slate-500 font-mono">Status: ORCHESTRATING</span>
            </div>

            <div className="h-44 overflow-y-auto p-4 rounded-lg bg-slate-950 border border-slate-800 font-mono text-xs text-slate-400 flex flex-col gap-2">
              {analysisProgress.map((prog, index) => (
                <div key={index} className="flex items-start gap-2 text-slate-300">
                  <span className="text-cyan-500 font-bold">✓</span>
                  <span>{prog}</span>
                </div>
              ))}
              <div className="text-cyan-400/80 animate-pulse font-semibold mt-1">
                &gt; {agentSequence[activeStepIndex] || 'Finalizing consensus...'}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Grid: Watchlist, Recent Reports, Alerts & Notifications */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Column 1: Watchlist & Performance */}
        <div className="glass-panel p-6 flex flex-col gap-4">
          <div className="flex justify-between items-center border-b border-slate-800/80 pb-3">
            <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-200">My Watchlist</h3>
            <Link href="/watchlist" className="text-xs text-cyan-400 hover:underline">Manage &rarr;</Link>
          </div>
          
          <div className="flex flex-col gap-3">
            {watchlist.length === 0 ? (
              <div className="text-xs text-slate-500 p-4 text-center">Watchlist is currently empty.</div>
            ) : (
              watchlist.map((w: any) => (
                <div key={w.id} className="flex justify-between items-center p-3 rounded bg-slate-950/40 border border-slate-800/40 hover:border-slate-700/60 transition">
                  <div className="flex flex-col">
                    <span className="text-xs font-bold text-slate-100 font-mono">{w.ticker}</span>
                    <span className="text-[10px] text-slate-500 truncate max-w-[150px]">{w.company_name}</span>
                  </div>
                  <Link href={`/analysis/${w.ticker}`} className="px-2.5 py-1 rounded bg-slate-800 text-[10px] font-bold text-cyan-400 hover:bg-slate-700 transition">
                    View Terminal
                  </Link>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Column 2: Recent Reports */}
        <div className="glass-panel p-6 flex flex-col gap-4">
          <div className="flex justify-between items-center border-b border-slate-800/80 pb-3">
            <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-200">Recent Analyst Reports</h3>
            <Link href="/reports" className="text-xs text-cyan-400 hover:underline">All Reports &rarr;</Link>
          </div>
          
          <div className="flex flex-col gap-3">
            {recentReports.length === 0 ? (
              <div className="text-xs text-slate-500 p-4 text-center">No reports generated yet.</div>
            ) : (
              recentReports.slice(0, 3).map((r: any) => (
                <div key={r.id} className="p-3 rounded bg-slate-950/40 border border-slate-800/40 flex flex-col gap-2">
                  <div className="flex justify-between items-center">
                    <span className="text-xs font-bold text-slate-100 font-mono">{r.ticker}</span>
                    <span className={`px-2 py-0.5 rounded text-[9px] font-bold ${r.recommendation === 'BUY' ? 'bg-emerald-950 text-emerald-400' : r.recommendation === 'SELL' ? 'bg-rose-950 text-rose-400' : 'bg-amber-950 text-amber-400'}`}>
                      {r.recommendation}
                    </span>
                  </div>
                  <div className="flex justify-between items-center text-[10px] text-slate-500">
                    <span>Score: <b className="text-slate-300 font-mono">{r.overall_score}</b></span>
                    <span>{new Date(r.created_at).toLocaleDateString()}</span>
                  </div>
                  <div className="flex gap-2 justify-end mt-1 border-t border-slate-800/40 pt-2 text-[10px]">
                    <Link href={`/analysis/${r.ticker}`} className="text-cyan-400 hover:underline">Open Web</Link>
                    <span className="text-slate-700">|</span>
                    <a href={`http://localhost:5000/api/analysis/pdf/${r.id}`} target="_blank" rel="noreferrer" className="text-slate-400 hover:text-cyan-400 transition">Download PDF</a>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Column 3: Monitor Alerts & Notifications */}
        <div className="glass-panel p-6 flex flex-col gap-4">
          <div className="flex justify-between items-center border-b border-slate-800/80 pb-3">
            <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-200">Alerts & System Logs</h3>
            <span className="h-2 w-2 rounded-full bg-cyan-400 animate-pulse"></span>
          </div>

          <div className="flex flex-col gap-3">
            {notifications.length === 0 ? (
              <div className="text-xs text-slate-500 p-4 text-center">No alerts triggered.</div>
            ) : (
              notifications.slice(0, 3).map((n: any) => (
                <div key={n.id} className="p-3 rounded bg-slate-950/40 border border-slate-900/60 flex flex-col gap-1">
                  <div className="text-[10px] font-bold text-cyan-400 uppercase tracking-wider font-mono">{n.title}</div>
                  <div className="text-[11px] text-slate-400 leading-normal">{n.message}</div>
                  <div className="text-[9px] text-slate-600 font-mono mt-1 text-right">
                    {new Date(n.created_at).toLocaleTimeString()}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

      </div>
    </div>
  );
}
