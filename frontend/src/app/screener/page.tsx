'use client';

import React, { useState } from 'react';
import Link from 'next/link';

export default function StockScreener() {
  const [queryText, setQueryText] = useState('');
  const [metric, setMetric] = useState('roe');
  const [threshold, setThreshold] = useState('20');
  const [direction, setDirection] = useState('above');
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<any[]>([]);
  const [explanation, setExplanation] = useState('');

  const handleFilterSearch = async (e: React.FormEvent, customQuery?: string) => {
    e.preventDefault();
    setLoading(true);

    const q = customQuery !== undefined ? customQuery : queryText;

    try {
      const response = await fetch('http://localhost:5000/api/analysis/screener', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          queryText: q,
          metric: q ? undefined : metric,
          threshold: q ? undefined : threshold,
          direction: q ? undefined : direction
        })
      });
      const data = await response.json();
      if (response.ok) {
        setResults(data.results || []);
        setExplanation(data.explanation || '');
      } else {
        alert(data.error || 'Failed to screen assets');
      }
    } catch (err: any) {
      alert('Error fetching screener data: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10 flex flex-col gap-8">
      
      <div>
        <h2 className="text-2xl font-bold tracking-tight text-slate-100">AI Stock Screener Terminal</h2>
        <p className="text-sm text-slate-400 mt-1">Screen equities globally and in India using quantitative ratios and custom text criteria.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Left column: Controls */}
        <div className="glass-panel p-6 flex flex-col gap-6 h-fit">
          <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-200 font-mono">Filter Criteria</h3>

          {/* Quantitative Filter */}
          <form onSubmit={(e) => handleFilterSearch(e)} className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <label className="text-xs text-slate-400">Metric Ratio</label>
              <select 
                value={metric}
                onChange={(e) => setMetric(e.target.value)}
                className="w-full h-10 px-3 rounded bg-slate-950 border border-slate-800 focus:border-cyan-500 focus:outline-none text-xs text-slate-200"
              >
                <option value="roe">Return on Equity (ROE)</option>
                <option value="pe">P/E Multiple</option>
                <option value="growth">Revenue Growth %</option>
                <option value="dividend">Dividend Yield %</option>
              </select>
            </div>

            <div className="flex gap-4">
              <div className="flex-1 flex flex-col gap-1.5">
                <label className="text-xs text-slate-400">Comparison</label>
                <select 
                  value={direction}
                  onChange={(e) => setDirection(e.target.value)}
                  className="w-full h-10 px-3 rounded bg-slate-950 border border-slate-800 focus:border-cyan-500 focus:outline-none text-xs text-slate-200"
                >
                  <option value="above">Above (&gt;)</option>
                  <option value="below">Below (&lt;)</option>
                </select>
              </div>

              <div className="w-24 flex flex-col gap-1.5">
                <label className="text-xs text-slate-400">Value</label>
                <input
                  type="number"
                  value={threshold}
                  onChange={(e) => setThreshold(e.target.value)}
                  className="w-full h-10 px-3 rounded bg-slate-950 border border-slate-800 focus:border-cyan-500 focus:outline-none text-xs text-slate-200"
                />
              </div>
            </div>

            <button
              type="submit"
              className="w-full py-2.5 rounded bg-slate-800 hover:bg-slate-700 text-cyan-400 font-bold text-xs transition border border-cyan-500/10 mt-2"
              disabled={loading}
            >
              Run Quantitative Scan
            </button>
          </form>

          {/* AI Semantic prompt */}
          <div className="border-t border-slate-800/80 pt-6 flex flex-col gap-4">
            <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-300 font-mono">Semantic Natural Language Scan</h4>
            
            <div className="flex flex-col gap-2">
              <input
                type="text"
                value={queryText}
                onChange={(e) => setQueryText(e.target.value)}
                placeholder="e.g. Find IT companies with ROE > 20%"
                className="w-full h-10 px-3 rounded bg-slate-950 border border-slate-800 focus:border-cyan-500 focus:outline-none text-xs text-slate-200"
                disabled={loading}
              />
              <button
                type="button"
                onClick={(e) => handleFilterSearch(e)}
                className="w-full py-2.5 rounded bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-[#090d16] font-bold text-xs transition"
                disabled={loading || !queryText}
              >
                Scan with AI Reasoning
              </button>
            </div>

            {/* Quick shortcuts */}
            <div className="flex flex-col gap-1.5 mt-2">
              <span className="text-[10px] text-slate-500 uppercase tracking-widest font-mono">Suggested Searches:</span>
              <button 
                onClick={(e) => {
                  setQueryText('Find IT companies with ROE above 20%');
                  handleFilterSearch(e, 'Find IT companies with ROE above 20%');
                }}
                className="text-left text-[11px] text-slate-400 hover:text-cyan-400 transition hover:underline"
              >
                * "IT companies with ROE above 20%"
              </button>
              <button 
                onClick={(e) => {
                  setQueryText('Find undervalued banking stocks');
                  handleFilterSearch(e, 'Find undervalued banking stocks');
                }}
                className="text-left text-[11px] text-slate-400 hover:text-cyan-400 transition hover:underline"
              >
                * "Undervalued stocks (PE &lt; 25)"
              </button>
            </div>
          </div>

        </div>

        {/* Right column: Results */}
        <div className="lg:col-span-2 glass-panel p-6 flex flex-col gap-6">
          <div className="flex justify-between items-center border-b border-slate-800 pb-3">
            <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-200 font-mono">Screened Outputs</h3>
            <span className="text-xs text-slate-500 font-mono">{results.length} equities matching</span>
          </div>

          {explanation && (
            <div className="p-3 rounded bg-cyan-950/10 border border-cyan-500/20 text-xs text-slate-300 font-sans">
              <b>AI Reasoning Result:</b> {explanation}
            </div>
          )}

          {loading ? (
            <div className="flex-grow flex flex-col items-center justify-center py-20 gap-3">
              <span className="h-8 w-8 rounded-full border-4 border-cyan-500 border-t-transparent animate-spin"></span>
              <span className="text-xs font-mono text-slate-400">Scanning security indexes...</span>
            </div>
          ) : results.length === 0 ? (
            <div className="flex-grow flex items-center justify-center py-24 text-xs text-slate-500 font-mono">
              Apply filters on the left to review security matrices.
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {results.map((stock) => (
                <div key={stock.ticker} className="p-4 rounded-lg bg-slate-950/40 border border-slate-800 hover:border-slate-700/80 transition flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-extrabold text-slate-100 font-mono">{stock.ticker}</span>
                      <span className="text-[10px] text-slate-500 font-sans">{stock.sector}</span>
                    </div>
                    <span className="text-xs text-slate-400 mt-1 block">{stock.name}</span>
                  </div>

                  <div className="flex gap-6 text-xs font-mono">
                    <div className="flex flex-col">
                      <span className="text-slate-500 text-[10px] uppercase">P/E Ratio</span>
                      <span className="text-slate-300 font-bold mt-0.5">{stock.pe}x</span>
                    </div>
                    <div className="flex flex-col">
                      <span className="text-slate-500 text-[10px] uppercase">ROE</span>
                      <span className="text-slate-300 font-bold mt-0.5">{stock.roe}%</span>
                    </div>
                    <div className="flex flex-col">
                      <span className="text-slate-500 text-[10px] uppercase">Growth</span>
                      <span className="text-slate-300 font-bold mt-0.5">{stock.growth}%</span>
                    </div>
                  </div>

                  <Link href={`/analysis/${stock.ticker}`} className="w-full sm:w-auto px-4 py-2 rounded bg-slate-800 text-xs font-bold text-cyan-400 hover:bg-slate-700 transition text-center border border-cyan-500/10">
                    Analyze Terminal
                  </Link>
                </div>
              ))}
            </div>
          )}

        </div>

      </div>
    </div>
  );
}
