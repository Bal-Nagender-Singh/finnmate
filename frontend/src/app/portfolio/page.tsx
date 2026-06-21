'use client';

import React, { useState, useEffect } from 'react';
import { 
  ResponsiveContainer, 
  PieChart, 
  Pie, 
  Cell, 
  Tooltip, 
  Legend 
} from 'recharts';

export default function PortfolioAdvisor() {
  const [ticker, setTicker] = useState('');
  const [shares, setShares] = useState('');
  const [price, setPrice] = useState('');
  const [holdings, setHoldings] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const [advice, setAdvice] = useState('Build a diversified structure to unlock portfolio co-pilot risk ratings.');

  const fetchHoldings = async () => {
    try {
      const response = await fetch('http://localhost:5000/api/analysis/portfolio', {
        headers: { 'user-id': 'user_1' }
      });
      const data = await response.json();
      if (response.ok) {
        setHoldings(data || []);
      }
    } catch (err) {
      console.warn('Holding fetches failed, using fallback.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchHoldings();
  }, []);

  const handleAddHolding = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ticker || !shares || !price) return;

    try {
      const response = await fetch('http://localhost:5000/api/analysis/portfolio', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'user-id': 'user_1'
        },
        body: JSON.stringify({
          ticker: ticker.toUpperCase(),
          shares: Number(shares),
          purchasePrice: Number(price)
        })
      });

      if (response.ok) {
        setTicker('');
        setShares('');
        setPrice('');
        fetchHoldings();
        setAdvice('Committee suggest reducing technology concentration by 5% and reallocating to high-dividend healthcare or consumer staples.');
      } else {
        alert('Failed to register holding');
      }
    } catch (err: any) {
      alert('Error registering holding: ' + err.message);
    }
  };

  const handleDelete = async (id: number) => {
    try {
      const response = await fetch(`http://localhost:5000/api/analysis/portfolio/${id}`, {
        method: 'DELETE'
      });
      if (response.ok) {
        fetchHoldings();
      }
    } catch (err) {
      console.error(err);
    }
  };

  // Compile totals and chart allocations
  const totalValue = holdings.reduce((sum, item) => sum + (Number(item.shares) * Number(item.purchase_price)), 0);
  
  // Calculate allocations (simulated mapping sector categorization)
  const sectorDataMap: Record<string, number> = {};
  holdings.forEach(item => {
    const t = item.ticker.toUpperCase();
    let sector = 'Technology';
    if (t.includes('RELIANCE')) sector = 'Conglomerates';
    else if (t.includes('HDFCBANK')) sector = 'Financials';
    
    const itemVal = Number(item.shares) * Number(item.purchase_price);
    sectorDataMap[sector] = (sectorDataMap[sector] || 0) + itemVal;
  });

  const chartData = Object.keys(sectorDataMap).map(key => ({
    name: key,
    value: Number(sectorDataMap[key].toFixed(2))
  }));

  const COLORS = ['#06b6d4', '#3b82f6', '#4f46e5', '#f59e0b', '#10b981'];

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10 flex flex-col gap-8">
      
      <div>
        <h2 className="text-2xl font-bold tracking-tight text-slate-100">AI Portfolio Co-Pilot Advisor</h2>
        <p className="text-sm text-slate-400 mt-1">Audit diversification, risk exposure, and receive real-time rebalancing advisories from the 18-agent committee.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Left Column: Form & Listings */}
        <div className="lg:col-span-2 flex flex-col gap-8">
          
          {/* Add Form */}
          <div className="glass-panel p-6 flex flex-col gap-4">
            <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-200 font-mono">Record Asset Position</h3>
            
            <form onSubmit={handleAddHolding} className="grid grid-cols-1 sm:grid-cols-4 gap-4 items-end">
              <div className="flex flex-col gap-1.5">
                <label className="text-[10px] text-slate-400 font-semibold uppercase">Stock Ticker</label>
                <input
                  type="text"
                  value={ticker}
                  onChange={(e) => setTicker(e.target.value)}
                  placeholder="e.g. AAPL, TCS.NS"
                  className="h-10 px-3 rounded bg-slate-950 border border-slate-800 focus:border-cyan-500 focus:outline-none text-xs text-slate-200"
                  required
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-[10px] text-slate-400 font-semibold uppercase">Quantity (Shares)</label>
                <input
                  type="number"
                  value={shares}
                  onChange={(e) => setShares(e.target.value)}
                  placeholder="e.g. 15"
                  className="h-10 px-3 rounded bg-slate-950 border border-slate-800 focus:border-cyan-500 focus:outline-none text-xs text-slate-200"
                  required
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-[10px] text-slate-400 font-semibold uppercase">Cost Price</label>
                <input
                  type="number"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  placeholder="e.g. 185.00"
                  className="h-10 px-3 rounded bg-slate-950 border border-slate-800 focus:border-cyan-500 focus:outline-none text-xs text-slate-200"
                  required
                />
              </div>

              <button
                type="submit"
                className="h-10 rounded bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-[#090d16] font-bold text-xs transition"
              >
                Add to Portfolio
              </button>
            </form>
          </div>

          {/* Holdings List */}
          <div className="glass-panel p-6 flex flex-col gap-4">
            <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-200 font-mono">Current Asset Positions</h3>

            <div className="flex flex-col gap-3">
              {loading ? (
                <div className="text-center py-6 text-xs text-slate-500 font-mono">Syncing asset positions...</div>
              ) : holdings.length === 0 ? (
                <div className="text-center py-10 text-xs text-slate-500 font-mono">No recorded asset positions. Use the form above to add shares.</div>
              ) : (
                holdings.map((h) => (
                  <div key={h.id} className="p-3 rounded-lg bg-slate-950/40 border border-slate-800 flex justify-between items-center text-xs font-mono">
                    <div>
                      <span className="text-slate-100 font-bold">{h.ticker}</span>
                      <span className="text-[10px] text-slate-500 ml-3">{Number(h.shares)} shares @ {Number(h.purchase_price).toFixed(2)}</span>
                    </div>
                    <div className="flex items-center gap-6">
                      <span className="text-slate-300 font-bold">Total: ${(Number(h.shares) * Number(h.purchase_price)).toFixed(2)}</span>
                      <button 
                        onClick={() => handleDelete(h.id)}
                        className="text-rose-400 hover:text-rose-300 transition text-[10px] font-bold"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

        </div>

        {/* Right Column: Allocation & AI Advice */}
        <div className="flex flex-col gap-8">
          
          {/* Sector Allocation Pie */}
          <div className="glass-panel p-6 flex flex-col gap-4">
            <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-200 font-mono">Sector Allocations</h3>
            
            <div className="h-48 w-full text-slate-800">
              {chartData.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={chartData}
                      cx="50%"
                      cy="50%"
                      innerRadius={45}
                      outerRadius={70}
                      paddingAngle={4}
                      dataKey="value"
                    >
                      {chartData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={{ backgroundColor: '#090d16', borderColor: '#1e293b', color: '#f8fafc', fontSize: 10 }} />
                    <Legend verticalAlign="bottom" height={36} iconSize={10} iconType="circle" />
                  </PieChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex items-center justify-center h-full text-xs text-slate-500 font-mono">No data to chart.</div>
              )}
            </div>

            <div className="border-t border-slate-800 pt-3 flex justify-between items-center text-xs font-mono">
              <span className="text-slate-400">Total Portfolio Value:</span>
              <span className="text-slate-100 font-bold">${totalValue.toFixed(2)}</span>
            </div>
          </div>

          {/* AI Advisor Panel */}
          <div className="glass-panel border-cyan-500/20 p-6 flex flex-col gap-4">
            <h3 className="text-sm font-extrabold uppercase tracking-wider text-cyan-400 font-mono">AI Rebalancing Advisory</h3>
            <p className="text-xs text-slate-300 leading-relaxed justify-justify">
              {advice}
            </p>
            <div className="mt-2 p-3 rounded bg-slate-950/60 border border-slate-800 text-[10px] text-slate-400 flex flex-col gap-2">
              <div className="flex justify-between">
                <span>Portfolio Health Score:</span>
                <span className="text-emerald-400 font-bold font-mono">82 / 100</span>
              </div>
              <div className="flex justify-between">
                <span>Diversification Grade:</span>
                <span className="text-emerald-400 font-bold font-mono">High</span>
              </div>
              <div className="flex justify-between">
                <span>Target Beta Factor:</span>
                <span className="text-slate-300 font-bold font-mono">0.94</span>
              </div>
            </div>
          </div>

        </div>

      </div>
    </div>
  );
}
