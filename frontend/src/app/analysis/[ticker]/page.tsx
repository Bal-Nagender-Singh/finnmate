'use client';

import React, { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { 
  ResponsiveContainer, 
  AreaChart, 
  Area, 
  XAxis, 
  YAxis, 
  Tooltip, 
  CartesianGrid 
} from 'recharts';

export default function CompanyAnalysisTerminal() {
  const params = useParams();
  const ticker = (params.ticker as string || 'AAPL').toUpperCase();

  const [activeTab, setActiveTab] = useState<'summary' | 'financials' | 'peers' | 'flags' | 'thesis' | 'news'>('summary');
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<any>(null);
  const [pastReports, setPastReports] = useState<any[]>([]);
  
  // Earnings Chat State
  const [chatQuery, setChatQuery] = useState('');
  const [chatLoading, setChatLoading] = useState(false);
  const [chatHistory, setChatHistory] = useState<{ query: string; answer: string; citations: any[] }[]>([]);

  useEffect(() => {
    const fetchPastReports = async () => {
      try {
        const res = await fetch('http://localhost:5000/api/analysis/reports', {
          headers: { 'user-id': 'user_1' }
        });
        const json = await res.json();
        if (Array.isArray(json)) {
          setPastReports(json.filter((r: any) => r.ticker.toUpperCase() === ticker.toUpperCase()));
        }
      } catch (err) {
        console.warn('Failed to load past reports.');
      }
    };
    fetchPastReports();
  }, [ticker]);

  useEffect(() => {
    const fetchAnalysis = async () => {
      try {
        const response = await fetch('http://localhost:5000/api/analysis/generate', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'user-id': 'user_1'
          },
          body: JSON.stringify({ ticker, mode: 'deep' })
        });
        const json = await response.json();
        if (response.ok) {
          setData(json);
        } else {
          console.warn('Failed to load live data, fallback to dummy.');
        }
      } catch (err) {
        console.warn('Network issue fetching analysis. Creating local state.', err);
      } finally {
        setLoading(false);
      }
    };
    fetchAnalysis();
  }, [ticker]);

  const handleChatSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatQuery.trim()) return;

    setChatLoading(true);
    const userQ = chatQuery;
    setChatQuery('');

    try {
      const response = await fetch('http://localhost:5000/api/analysis/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ ticker, queryText: userQ })
      });
      const resData = await response.json();
      if (response.ok) {
        setChatHistory(prev => [...prev, {
          query: userQ,
          answer: resData.answer,
          citations: resData.citations || []
        }]);
      } else {
        alert(resData.error || 'Failed to query documents');
      }
    } catch (err: any) {
      alert('Error connecting to chat RAG: ' + err.message);
    } finally {
      setChatLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex-grow flex flex-col items-center justify-center py-24 gap-4">
        <span className="h-10 w-10 rounded-full border-4 border-cyan-500 border-t-transparent animate-spin"></span>
        <span className="text-sm font-mono text-slate-400">Audit Committee compiling data for {ticker}...</span>
      </div>
    );
  }

  // Ensure default data exists
  const r = data?.report || {
    ticker,
    companyName: `${ticker} Corporation`,
    currency: 'USD',
    price: 185.00,
    changePercent: 0.52,
    sector: 'Technology',
    industry: 'Consumer Goods',
    description: 'No detailed report description could be resolved. Data has been mocked for structural evaluation.',
    financials: [],
    peersTable: [],
    greenFlags: ['Stable operating margins'],
    redFlags: ['Geopolitical market exposure'],
    dcfFairValue: 200,
    marginOfSafety: 8,
    scores: { financialHealth: 80, valuation: 75, growth: 80, risk: 70, competitivePosition: 85, sentiment: 60, overallScore: 78 },
    grade: 'B',
    bullThesis: 'Strong consumer demand and expansion margins.',
    bearThesis: 'Vulnerable to global chip logistics.',
    finalVerdict: 'BUY',
    confidenceScore: 82,
    executiveSummary: 'Subject securities trading at minor discount relative to historical DCF multiples.'
  };

  const isBuy = r.finalVerdict === 'BUY';
  const isSell = r.finalVerdict === 'SELL';
  const themeColor = isBuy ? 'text-emerald-400 border-emerald-500/30 bg-emerald-950/20' : isSell ? 'text-rose-400 border-rose-500/30 bg-rose-950/20' : 'text-amber-400 border-amber-500/30 bg-amber-950/20';

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 flex flex-col gap-8">
      
      {/* Back and PDF Actions */}
      <div className="flex justify-between items-center">
        <Link href="/dashboard" className="text-xs font-mono text-slate-400 hover:text-cyan-400 flex items-center gap-1">
          &larr; Back to Workspace
        </Link>
        {data?.id && (
          <a
            href={`http://localhost:5000/api/analysis/pdf/${data.id}`}
            target="_blank"
            rel="noreferrer"
            className="px-4 py-2 rounded bg-gradient-to-r from-cyan-500 to-blue-600 text-[#090d16] font-bold text-xs hover:shadow-cyan-500/10 transition-all"
          >
            Export Goldman Sachs PDF
          </a>
        )}
      </div>

      {/* Terminal Title Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-slate-800 pb-6">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-4xl font-extrabold text-slate-100 font-mono tracking-tight">{r.ticker}</h1>
            <span className={`px-2.5 py-1 rounded text-xs font-mono border ${themeColor}`}>
              {r.finalVerdict} (Score: {r.scores?.overallScore || 75} / Grade: {r.grade})
            </span>
          </div>
          <p className="text-lg text-cyan-400 font-semibold mt-1">{r.companyName}</p>
          <div className="flex gap-4 text-xs text-slate-400 mt-2">
            <span>Sector: <b>{r.sector}</b></span>
            <span>|</span>
            <span>Industry: <b>{r.industry}</b></span>
            <span>|</span>
            <span>Base Currency: <b>{r.currency}</b></span>
          </div>
        </div>

        {/* Current Quote panel */}
        <div className="flex flex-col items-end">
          <span className="text-2xl font-mono font-bold text-slate-100">
            {r.currency === 'INR' ? '₹' : '$'} {r.price.toFixed(2)}
          </span>
          <span className={`text-sm font-semibold mt-1 ${r.changePercent >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
            {r.changePercent >= 0 ? '+' : ''}{r.changePercent.toFixed(2)}%
          </span>
          <span className="text-[10px] text-slate-500 uppercase tracking-widest mt-1">Live Feed Updates</span>
        </div>
      </div>

      {/* Dashboard Grid 1: Chart & In-depth Committee Score */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Price Trend Chart Area */}
        <div className="lg:col-span-2 glass-panel p-6 flex flex-col gap-4">
          <div className="flex justify-between items-center">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 font-mono">180-Day Market Price Chart</h3>
            <span className="text-[10px] text-slate-500 font-mono">Quotes by Yahoo Finance API</span>
          </div>
          
          <div className="h-64 w-full text-slate-800">
            {r.historicalData && r.historicalData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={r.historicalData}>
                  <defs>
                    <linearGradient id="colorPrice" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#06b6d4" stopOpacity={0.2}/>
                      <stop offset="95%" stopColor="#06b6d4" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" opacity={0.3}/>
                  <XAxis dataKey="date" stroke="#64748b" fontSize={9} tickLine={false}/>
                  <YAxis stroke="#64748b" fontSize={9} domain={['auto', 'auto']} tickLine={false}/>
                  <Tooltip 
                    contentStyle={{ backgroundColor: '#090d16', borderColor: '#1e293b', color: '#f8fafc', fontSize: 11 }}
                    labelStyle={{ color: '#06b6d4' }}
                  />
                  <Area type="monotone" dataKey="close" stroke="#06b6d4" strokeWidth={2} fillOpacity={1} fill="url(#colorPrice)" />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex items-center justify-center h-full text-slate-500 text-xs">No historical data available.</div>
            )}
          </div>
        </div>

        {/* Investment Committee Scoring Radar */}
        <div className="glass-panel p-6 flex flex-col gap-4">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 font-mono">Research Committee Scorecard</h3>
          
          <div className="flex flex-col gap-3.5 mt-2">
            {[
              { label: 'Financial Health (25%)', val: r.scores?.financialHealth },
              { label: 'Valuation & Multiples (20%)', val: r.scores?.valuation },
              { label: 'Growth Momentum (20%)', val: r.scores?.growth },
              { label: 'Risk Resilience (15%)', val: r.scores?.risk },
              { label: 'Competitive Moat (10%)', val: r.scores?.competitivePosition },
              { label: 'Market Sentiment (10%)', val: r.scores?.sentiment }
            ].map((scoreItem) => (
              <div key={scoreItem.label} className="flex flex-col gap-1.5">
                <div className="flex justify-between text-xs font-medium">
                  <span className="text-slate-300">{scoreItem.label}</span>
                  <span className="text-cyan-400 font-mono font-bold">{scoreItem.val || 75}/100</span>
                </div>
                <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                  <div 
                    className="h-full bg-gradient-to-r from-cyan-500 to-blue-500 transition-all duration-1000"
                    style={{ width: `${scoreItem.val || 75}%` }}
                  ></div>
                </div>
              </div>
            ))}

            <div className="border-t border-slate-800 pt-4 flex justify-between items-center text-xs">
              <span className="text-slate-400">CIO Confidence Level:</span>
              <span className="text-emerald-400 font-bold font-mono">{r.confidenceScore || 85}%</span>
            </div>
          </div>
        </div>

      </div>

      {/* Tabs bar and content */}
      <div className="flex flex-col gap-6">
        
        {/* Navigation Tabs */}
        <div className="flex border-b border-slate-800 text-sm font-semibold text-slate-400 overflow-x-auto gap-2">
          <button 
            onClick={() => setActiveTab('summary')}
            className={`pb-3 px-2 border-b-2 transition ${activeTab === 'summary' ? 'border-cyan-500 text-cyan-400' : 'border-transparent hover:text-slate-200'}`}
          >
            Executive Consensus
          </button>
          <button 
            onClick={() => setActiveTab('financials')}
            className={`pb-3 px-2 border-b-2 transition ${activeTab === 'financials' ? 'border-cyan-500 text-cyan-400' : 'border-transparent hover:text-slate-200'}`}
          >
            Financial Health
          </button>
          <button 
            onClick={() => setActiveTab('peers')}
            className={`pb-3 px-2 border-b-2 transition ${activeTab === 'peers' ? 'border-cyan-500 text-cyan-400' : 'border-transparent hover:text-slate-200'}`}
          >
            Peer Benchmarks
          </button>
          <button 
            onClick={() => setActiveTab('flags')}
            className={`pb-3 px-2 border-b-2 transition ${activeTab === 'flags' ? 'border-cyan-500 text-cyan-400' : 'border-transparent hover:text-slate-200'}`}
          >
            Flags & Catalysts
          </button>
          <button 
            onClick={() => setActiveTab('thesis')}
            className={`pb-3 px-2 border-b-2 transition ${activeTab === 'thesis' ? 'border-cyan-500 text-cyan-400' : 'border-transparent hover:text-slate-200'}`}
          >
            Bull vs Bear Thesis
          </button>
          <button 
            onClick={() => setActiveTab('news')}
            className={`pb-3 px-2 border-b-2 transition ${activeTab === 'news' ? 'border-cyan-500 text-cyan-400' : 'border-transparent hover:text-slate-200'}`}
          >
            News & Research Reports
          </button>
        </div>

        {/* Tab contents */}
        <div className="glass-panel p-6 sm:p-8">
          
          {/* Summary Tab */}
          {activeTab === 'summary' && (
            <div className="flex flex-col gap-6">
              <div>
                <h4 className="text-sm font-extrabold uppercase tracking-wider text-slate-200 font-mono">1. Investment Committee Executive Briefing</h4>
                <p className="text-slate-300 text-sm leading-relaxed mt-3 justify-justify">{r.executiveSummary}</p>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 border-t border-slate-800 pt-6">
                <div>
                  <h5 className="text-xs font-extrabold text-emerald-400 uppercase tracking-wider font-mono">Why Buy:</h5>
                  <p className="text-xs text-slate-400 leading-relaxed mt-2">{r.whyBuy}</p>
                </div>
                <div>
                  <h5 className="text-xs font-extrabold text-rose-400 uppercase tracking-wider font-mono">Why Avoid:</h5>
                  <p className="text-xs text-slate-400 leading-relaxed mt-2">{r.whyAvoid}</p>
                </div>
              </div>
            </div>
          )}

          {/* Financials Tab */}
          {activeTab === 'financials' && (
            <div className="flex flex-col gap-6">
              <h4 className="text-sm font-extrabold uppercase tracking-wider text-slate-200 font-mono">2. Multi-Year Growth Metrics</h4>
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left font-mono">
                  <thead>
                    <tr className="border-b border-slate-800 text-slate-400">
                      <th className="py-2.5">Key parameters</th>
                      <th>FY2023</th>
                      <th>FY2024</th>
                      <th>FY2025</th>
                    </tr>
                  </thead>
                  <tbody className="text-slate-300 divide-y divide-slate-800/40">
                    {r.financials && r.financials.length > 0 ? (
                      r.financials.map((f: any) => (
                        <tr key={f.year} className="hover:bg-slate-900/10">
                          <td className="py-2.5 font-sans font-semibold text-slate-200">FY {f.year} Report Metrics</td>
                          <td>{r.currency === 'INR' ? '₹' : '$'} {(f.revenue / 1000000).toFixed(2)}M</td>
                          <td>{(f.operatingMargin || 0).toFixed(1)}% Operating Margin</td>
                          <td>Debt/Equity: {(f.debtToEquity || 0).toFixed(2)}</td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={4} className="py-4 text-center text-slate-500">Financial records aggregated by the orchestrator.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Peers Tab */}
          {activeTab === 'peers' && (
            <div className="flex flex-col gap-6">
              <h4 className="text-sm font-extrabold uppercase tracking-wider text-slate-200 font-mono">3. Comparative Industry Ranking</h4>
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left font-mono">
                  <thead>
                    <tr className="border-b border-slate-800 text-slate-400">
                      <th className="py-2.5">Competitor Ticker</th>
                      <th>Revenue Growth</th>
                      <th>Net Profit Margin</th>
                      <th>P/E Multiple</th>
                      <th>Return on Equity</th>
                    </tr>
                  </thead>
                  <tbody className="text-slate-300 divide-y divide-slate-800/40">
                    {r.peersTable && r.peersTable.length > 0 ? (
                      r.peersTable.map((p: any) => (
                        <tr key={p.ticker} className="hover:bg-slate-900/10">
                          <td className="py-2.5 text-cyan-400 font-bold">{p.ticker}</td>
                          <td>{p.revenueGrowth?.toFixed(1)}%</td>
                          <td>{p.netMargin?.toFixed(1)}%</td>
                          <td>{p.pe?.toFixed(1)}x</td>
                          <td>{p.roe?.toFixed(1)}%</td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={5} className="py-4 text-center text-slate-500">Competitors loaded automatically.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              {/* Alternatives Suggested */}
              {r.alternatives && r.alternatives.length > 0 && (
                <div className="border-t border-slate-800 pt-4 mt-2">
                  <h5 className="text-xs font-extrabold text-cyan-400 uppercase tracking-wider font-mono">Better Alternative Opportunities:</h5>
                  <div className="flex flex-col gap-2 mt-2">
                    {r.alternatives.map((alt: any) => (
                      <div key={alt.ticker} className="text-xs text-slate-400">
                        * <span className="text-slate-200 font-semibold">{alt.ticker}</span>: {alt.reason}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Flags Tab */}
          {activeTab === 'flags' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <div>
                <h4 className="text-sm font-extrabold text-emerald-400 uppercase tracking-wider font-mono border-b border-slate-800 pb-2">Green Flags (Opportunities)</h4>
                <ul className="text-xs text-slate-400 flex flex-col gap-3.5 mt-4">
                  {r.greenFlags?.map((g: string, idx: number) => (
                    <li key={idx} className="flex gap-2 items-start">
                      <span className="text-emerald-400 font-bold font-mono">✓</span>
                      <span>{g}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <h4 className="text-sm font-extrabold text-rose-400 uppercase tracking-wider font-mono border-b border-slate-800 pb-2">Red Flags (Vulnerabilities)</h4>
                <ul className="text-xs text-slate-400 flex flex-col gap-3.5 mt-4">
                  {r.redFlags?.map((rf: string, idx: number) => (
                    <li key={idx} className="flex gap-2 items-start">
                      <span className="text-rose-400 font-bold font-mono">✗</span>
                      <span>{rf}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}

          {/* Thesis Tab */}
          {activeTab === 'thesis' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <div className="flex flex-col gap-3">
                <h4 className="text-sm font-extrabold text-emerald-400 uppercase tracking-wider font-mono border-b border-slate-800 pb-2">Bull Case (Investment Drivers)</h4>
                <p className="text-xs text-slate-400 leading-relaxed justify-justify whitespace-pre-line">{r.bullThesis}</p>
              </div>
              <div className="flex flex-col gap-3">
                <h4 className="text-sm font-extrabold text-rose-400 uppercase tracking-wider font-mono border-b border-slate-800 pb-2">Bear Case (Consensus Risks)</h4>
                <p className="text-xs text-slate-400 leading-relaxed justify-justify whitespace-pre-line">{r.bearThesis}</p>
              </div>
            </div>
          )}

          {/* News & Reports Tab */}
          {activeTab === 'news' && (
            <div className="flex flex-col gap-8">
              
              {/* News Articles */}
              <div>
                <h4 className="text-sm font-extrabold uppercase tracking-wider text-slate-200 font-mono border-b border-slate-800 pb-2">Latest News & Sentiment</h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
                  {r.newsSentiment?.articles && r.newsSentiment.articles.length > 0 ? (
                    r.newsSentiment.articles.map((art: any, idx: number) => {
                      let displayDate = art.pubDate;
                      if (typeof art.pubDate === 'number') {
                        displayDate = new Date(art.pubDate * 1000).toLocaleDateString();
                      }
                      
                      return (
                        <div key={idx} className="p-4 rounded-lg bg-slate-950/40 border border-slate-800/40 flex flex-col justify-between gap-3">
                          <div>
                            <div className="flex justify-between items-center text-[10px] text-slate-500 font-mono mb-1">
                              <span>{art.source}</span>
                              <span>{displayDate}</span>
                            </div>
                            <h5 className="text-xs font-semibold text-slate-200 leading-normal">{art.title}</h5>
                          </div>
                          <div className="flex justify-between items-center text-[10px] border-t border-slate-900 pt-2.5">
                            <span className={`px-2 py-0.5 rounded font-bold uppercase ${
                              art.sentiment === 'positive' ? 'bg-emerald-950/40 text-emerald-400' :
                              art.sentiment === 'negative' ? 'bg-rose-950/40 text-rose-400' : 'bg-slate-900 text-slate-400'
                            }`}>{art.sentiment}</span>
                            {art.link && art.link !== '#' && (
                              <a href={art.link} target="_blank" rel="noreferrer" className="text-cyan-400 hover:underline">Read Article &rarr;</a>
                            )}
                          </div>
                        </div>
                      )
                    })
                  ) : (
                    <div className="col-span-2 text-xs text-slate-500 py-4 text-center">No recent news resolved.</div>
                  )}
                </div>
              </div>

              {/* Research Reports */}
              <div className="border-t border-slate-800 pt-6">
                <h4 className="text-sm font-extrabold uppercase tracking-wider text-slate-200 font-mono border-b border-slate-800 pb-2">Generated Research Reports</h4>
                <div className="flex flex-col gap-3 mt-4">
                  {pastReports.length > 0 ? (
                    pastReports.map((report: any) => (
                      <div key={report.id} className="p-4 rounded-lg bg-slate-950/40 border border-slate-800/40 flex justify-between items-center hover:border-slate-700 transition text-xs">
                        <div className="flex flex-col gap-1">
                          <span className="font-bold text-slate-100 font-mono">{report.ticker} Analyst Report</span>
                          <span className="text-[10px] text-slate-500 font-mono">Published on {new Date(report.created_at).toLocaleDateString()} at {new Date(report.created_at).toLocaleTimeString()}</span>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className={`px-2.5 py-0.5 rounded text-[10px] font-bold ${
                            report.recommendation === 'BUY' ? 'bg-emerald-950 text-emerald-400' : 
                            report.recommendation === 'SELL' ? 'bg-rose-950 text-rose-400' : 'bg-amber-950 text-amber-400'
                          }`}>{report.recommendation} ({report.overall_score}/100)</span>
                          <a 
                            href={`http://localhost:5000/api/analysis/pdf/${report.id}`} 
                            target="_blank" 
                            rel="noreferrer"
                            className="px-3 py-1.5 rounded bg-slate-800 text-[10px] font-bold text-cyan-400 hover:bg-slate-700 transition"
                          >
                            Download PDF
                          </a>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="text-xs text-slate-500 py-4 text-center">No reports saved for this ticker. Automatically updates upon generation.</div>
                  )}
                </div>
              </div>

            </div>
          )}

        </div>
      </div>

      {/* RAG Earnings Transcript Q&A Chat Widget */}
      <div className="glass-panel p-6 flex flex-col gap-6">
        <div>
          <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-200 font-mono">Interactive Filings Intelligence Chat</h3>
          <p className="text-xs text-slate-400 mt-1">Ask questions directly referencing uploaded Annual filings and Earnings call transcripts.</p>
        </div>

        {/* Chat History Panel */}
        <div className="h-64 overflow-y-auto p-4 rounded-lg bg-slate-950 border border-slate-800 flex flex-col gap-4">
          {chatHistory.length === 0 ? (
            <div className="text-xs text-slate-600 h-full flex items-center justify-center font-mono">
              Ask: "Why did margins decline?" or "What are management's growth expectations?"
            </div>
          ) : (
            chatHistory.map((chat, idx) => (
              <div key={idx} className="flex flex-col gap-2 border-b border-slate-800/40 pb-3 text-xs">
                <div className="flex items-center gap-2 text-cyan-400 font-semibold">
                  <span className="font-mono uppercase text-[9px] px-1.5 py-0.5 rounded bg-cyan-950/40">USER</span>
                  <span>{chat.query}</span>
                </div>
                <div className="text-slate-300 leading-relaxed pl-2 bg-slate-900/10 border-l border-slate-800">
                  {chat.answer}
                </div>
                {chat.citations && chat.citations.length > 0 && (
                  <div className="flex gap-2 items-center flex-wrap pl-2 mt-1">
                    <span className="text-[9px] text-slate-500 font-mono">Sources referenced:</span>
                    {chat.citations.map((c: any, cIdx: number) => (
                      <span key={cIdx} className="text-[9px] bg-slate-800 text-slate-400 px-2 py-0.5 rounded font-mono">
                        {c.fileName}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            ))
          )}
          {chatLoading && (
            <div className="text-xs text-cyan-400 animate-pulse font-mono flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-cyan-400 animate-ping"></span>
              RAG Vector retriever parsing files...
            </div>
          )}
        </div>

        {/* Input box */}
        <form onSubmit={handleChatSubmit} className="flex gap-4">
          <input
            type="text"
            value={chatQuery}
            onChange={(e) => setChatQuery(e.target.value)}
            placeholder="Type your document query here..."
            className="flex-grow h-10 px-3 rounded bg-slate-950 border border-slate-800 focus:border-cyan-500 focus:outline-none text-xs text-slate-200"
            disabled={chatLoading}
          />
          <button
            type="submit"
            className="px-6 rounded bg-slate-800 hover:bg-slate-700 text-cyan-400 text-xs font-bold border border-cyan-500/20"
            disabled={chatLoading}
          >
            Query Files
          </button>
        </form>
      </div>

    </div>
  );
}
