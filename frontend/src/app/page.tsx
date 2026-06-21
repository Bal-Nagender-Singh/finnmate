'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';

interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
  reportData?: any;
}

interface ChatSession {
  id: string;
  title: string;
  query: string;
  timestamp: number;
  ticker: string;
  status: 'thinking' | 'done' | 'error';
  thinkingTime: number;
  progressSteps: { name: string; status: 'pending' | 'active' | 'done' }[];
  messages: ChatMessage[];
}

const tableCells = (line: string) => line.trim().replace(/^\||\|$/g, '').split('|').map(cell => cell.trim());
const isTableDivider = (line: string) => tableCells(line).every(cell => /^:?-{3,}:?$/.test(cell));

function MarkdownAnswer({ content, className = '' }: { content: string; className?: string }) {
  const lines = content.split('\n');
  const blocks: React.ReactNode[] = [];
  let paragraph: string[] = [];
  const flushParagraph = () => {
    if (paragraph.some(line => line.trim())) {
      blocks.push(<p key={`p-${blocks.length}`} className="whitespace-pre-wrap leading-relaxed">{paragraph.join('\n').trim()}</p>);
    }
    paragraph = [];
  };

  for (let index = 0; index < lines.length;) {
    if (lines[index].includes('|') && index + 1 < lines.length && isTableDivider(lines[index + 1])) {
      flushParagraph();
      const headers = tableCells(lines[index]);
      index += 2;
      const rows: string[][] = [];
      while (index < lines.length && lines[index].includes('|') && lines[index].trim()) {
        rows.push(tableCells(lines[index]));
        index += 1;
      }
      blocks.push(
        <div key={`t-${blocks.length}`} className="overflow-x-auto rounded-lg border border-slate-700/70">
          <table className="w-full border-collapse text-left text-xs">
            <thead className="bg-slate-950/70 text-slate-300">
              <tr>{headers.map((header, i) => <th key={i} className="px-3 py-2 font-semibold">{header}</th>)}</tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              {rows.map((row, r) => (
                <tr key={r} className="hover:bg-slate-900/40">
                  {headers.map((_, c) => <td key={c} className="px-3 py-2 text-slate-300">{row[c] || 'N/A'}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
      continue;
    }
    paragraph.push(lines[index]);
    index += 1;
  }
  flushParagraph();
  return <div className={`space-y-3 ${className}`}>{blocks}</div>;
}

export default function IrisChatPage() {
  const [query, setQuery] = useState('');
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [activeSession, setActiveSession] = useState<ChatSession | null>(null);
  const [isThinkingExpanded, setIsThinkingExpanded] = useState(true);
  const [mode, setMode] = useState<'quick' | 'deep' | 'institutional'>('deep');
  // Load chat sessions from localStorage on mount
  useEffect(() => {
    try {
      const stored = localStorage.getItem('finnmate_chats');
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setSessions(parsed);
          // Set the latest session as active by default to feel responsive
          setActiveSession(parsed[0]);
        }
      }
    } catch (err) {
      console.warn('Failed to load past chat sessions:', err);
    }
  }, []);

  const formatCurrency = (val: number, currency: string) => {
    if (val === null || val === undefined) return 'N/A';
    if (currency === 'INR') {
      if (val > 10000000) {
        return `₹${(val / 10000000).toFixed(1)} Cr`;
      } else if (val > 100000) {
        return `₹${(val / 100000).toFixed(1)} Lakh`;
      }
      return `₹${val.toLocaleString()}`;
    } else {
      if (val > 1000000000) {
        return `$${(val / 1000000000).toFixed(1)} B`;
      } else if (val > 1000000) {
        return `$${(val / 1000000).toFixed(1)} M`;
      }
      return `$${val.toLocaleString()}`;
    }
  };

  const getTableRows = (data: any) => {
    const currency = data.report?.currency;
    const latestFinancial = data.report?.financials && data.report.financials.length > 0
      ? data.report.financials[data.report.financials.length - 1]
      : null;
    const candidates = [
      ['Live Price', data.report?.price, (value: number) => formatCurrency(value, currency)],
      ['P/E', data.company_data?.peRatio, (value: number) => `${value.toFixed(2)}x`],
      ['P/B', data.company_data?.pbRatio, (value: number) => `${value.toFixed(2)}x`],
      ['EV/EBITDA', data.company_data?.evToEbitda, (value: number) => `${value.toFixed(2)}x`],
      ['Revenue', latestFinancial?.revenue, (value: number) => formatCurrency(value, currency)],
      ['Net Income', latestFinancial?.netIncome, (value: number) => formatCurrency(value, currency)],
      ['Operating Margin', latestFinancial?.operatingMargin, (value: number) => `${value.toFixed(2)}%`],
      ['ROE', latestFinancial?.roe, (value: number) => `${value.toFixed(2)}%`],
      ['Debt/Equity', latestFinancial?.debtToEquity, (value: number) => value.toFixed(2)],
    ] as const;
    return candidates
      .filter(([, value]) => typeof value === 'number')
      .map(([name, value, formatter]) => ({ name, val: formatter(value as number), bench: '', rating: '' }));
  };

  // Ticker resolution is now handled server-side by Gemini AI via /chat endpoint

  const updateSessionStep = (sessionId: string, stepIdx: number, status: 'pending' | 'active' | 'done') => {
    setSessions(prev =>
      prev.map(s => {
        if (s.id === sessionId) {
          return {
            ...s,
            progressSteps: s.progressSteps.map((step, idx) => {
              if (idx === stepIdx) return { ...step, status };
              return step;
            })
          };
        }
        return s;
      })
    );
    setActiveSession(prev => {
      if (prev && prev.id === sessionId) {
        return {
          ...prev,
          progressSteps: prev.progressSteps.map((step, idx) => {
            if (idx === stepIdx) return { ...step, status };
            return step;
          })
        };
      }
      return prev;
    });
  };

  const startChat = async (userText: string) => {
    if (!userText.trim()) return;

    setQuery('');
    setIsThinkingExpanded(true);

    const sessionId = 'session_' + Date.now();
    const newSession: ChatSession = {
      id: sessionId,
      title: userText.length > 30 ? userText.slice(0, 30) + '...' : userText,
      query: userText,
      timestamp: Date.now(),
      ticker: '',
      status: 'thinking',
      thinkingTime: 0,
      progressSteps: [
        { name: 'Researching live APIs and web sources', status: 'active' }
      ],
      messages: [
        { role: 'user', content: userText }
      ]
    };

    setSessions(prev => [newSession, ...prev]);
    setActiveSession(newSession);

    // Initial save
    localStorage.setItem('finnmate_chats', JSON.stringify([newSession, ...sessions]));

    let seconds = 0;
    const timerInterval = setInterval(() => {
      seconds += 0.01;
      const formattedSec = parseFloat(seconds.toFixed(2));
      setSessions(prev =>
        prev.map(s => {
          if (s.id === sessionId) return { ...s, thinkingTime: formattedSec };
          return s;
        })
      );
      setActiveSession(prev => {
        if (prev && prev.id === sessionId) return { ...prev, thinkingTime: formattedSec };
        return prev;
      });
    }, 10);

    try {
      // The server plans and executes live research before answering.
      const response = await fetch('http://localhost:5000/api/analysis/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'user-id': 'user_1'
        },
        body: JSON.stringify({ query: userText, mode })
      });

      const rawBody = await response.text();
      let data: any;
      try {
        data = rawBody ? JSON.parse(rawBody) : {};
      } catch {
        data = { error: rawBody || `Request failed with status ${response.status}` };
      }
      clearInterval(timerInterval);

      if (response.ok) {
        updateSessionStep(sessionId, 0, 'done');
        
        // Update ticker in session with what Gemini resolved
        const resolvedTicker = data.resolved_ticker || data.ticker || userText;
        const resolvedCompany = data.resolved_company || '';
        const resolvedExchange = data.resolved_exchange || 'NSE';

        setSessions(prev => {
          const updated = prev.map(s => {
            if (s.id === sessionId) {
              return {
                ...s,
                status: 'done' as const,
                ticker: resolvedTicker,
                reportData: data,
                messages: [
                  ...s.messages,
                  {
                    role: 'assistant' as const,
                    content: 'Done',
                    reportData: { ...data, resolvedCompany, resolvedExchange }
                  }
                ]
              };
            }
            return s;
          });
          localStorage.setItem('finnmate_chats', JSON.stringify(updated));
          return updated;
        });

        setActiveSession(prev => {
          if (prev && prev.id === sessionId) {
            const resolvedTicker2 = data.resolved_ticker || data.ticker || userText;
            const resolvedCompany2 = data.resolved_company || '';
            const resolvedExchange2 = data.resolved_exchange || 'NSE';
            return {
              ...prev,
              status: 'done',
              ticker: resolvedTicker2,
              reportData: data,
              messages: [
                ...prev.messages,
                {
                  role: 'assistant',
                  content: 'Done',
                  reportData: { ...data, resolvedCompany: resolvedCompany2, resolvedExchange: resolvedExchange2 }
                }
              ]
            };
          }
          return prev;
        });
      } else {
        throw new Error(data.detail || data.error || `Request failed with status ${response.status}`);
      }
    } catch (err: any) {
      clearInterval(timerInterval);
      setSessions(prev => {
        const updated = prev.map(s => {
          if (s.id === sessionId) {
            return {
              ...s,
              status: 'error' as const,
              messages: [
                ...s.messages,
                {
                  role: 'assistant' as const,
                    content: err.message || 'The research service is temporarily unavailable.'
                }
              ]
            };
          }
          return s;
        });
        localStorage.setItem('finnmate_chats', JSON.stringify(updated));
        return updated;
      });

      setActiveSession(prev => {
        if (prev && prev.id === sessionId) {
          return {
            ...prev,
            status: 'error',
            messages: [
              ...prev.messages,
              {
                role: 'assistant',
                content: `Failed to complete analysis. Error: ${err.message}`
              }
            ]
          };
        }
        return prev;
      });
    }
  };

  const deleteSession = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    const updated = sessions.filter(s => s.id !== id);
    setSessions(updated);
    localStorage.setItem('finnmate_chats', JSON.stringify(updated));
    if (activeSession && activeSession.id === id) {
      setActiveSession(updated.length > 0 ? updated[0] : null);
    }
  };

  const startNewChat = () => {
    setActiveSession(null);
    setQuery('');
  };

  return (
    <div className="fixed top-16 bottom-0 left-0 right-0 z-40 bg-[#090d16] flex text-slate-100 font-sans overflow-hidden">
      
      {/* 1. LEFT SIDEBAR */}
      <aside className="w-72 border-r border-slate-800/80 bg-[#070a10] flex flex-col h-full hidden md:flex">
        {/* New Chat Button */}
        <div className="p-4">
          <button
            onClick={startNewChat}
            className="w-full h-11 px-4 rounded-lg border border-slate-800 hover:border-cyan-500/30 hover:bg-slate-900/60 transition flex items-center justify-between text-xs font-semibold text-slate-200"
          >
            <span>+ New Research Chat</span>
            <span className="text-[10px] text-slate-500 font-mono">⌘ K</span>
          </button>
        </div>

        {/* Saved Sessions list */}
        <div className="flex-1 overflow-y-auto px-2 space-y-1">
          <div className="px-3 py-2 text-[10px] font-bold text-slate-500 uppercase tracking-wider font-mono">
            Recent Research
          </div>

          {sessions.length === 0 ? (
            <div className="text-center text-slate-600 text-[11px] py-8 font-mono">
              No recent searches.
            </div>
          ) : (
            sessions.map((s) => {
              const isActive = activeSession && activeSession.id === s.id;
              return (
                <div
                  key={s.id}
                  onClick={() => setActiveSession(s)}
                  className={`group w-full text-left px-3 py-2.5 rounded-lg flex items-center justify-between gap-2 cursor-pointer transition text-xs ${
                    isActive ? 'bg-[#0f1524] text-cyan-400 font-medium' : 'text-slate-400 hover:bg-slate-900 hover:text-slate-200'
                  }`}
                >
                  <div className="flex items-center gap-2 truncate flex-1">
                    {/* Chat icon */}
                    <svg className="h-4 w-4 shrink-0 text-slate-500 group-hover:text-cyan-400/80" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                    </svg>
                    <span className="truncate">{s.title}</span>
                  </div>
                  <button
                    onClick={(e) => deleteSession(e, s.id)}
                    className="opacity-0 group-hover:opacity-100 p-1 rounded hover:bg-slate-800 text-slate-500 hover:text-rose-400 transition"
                  >
                    {/* Trash icon */}
                    <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                    </svg>
                  </button>
                </div>
              );
            })
          )}
        </div>

        {/* Footer info strip */}
        <div className="p-4 border-t border-slate-850 flex items-center justify-between text-[10px] text-slate-500 font-mono">
          <span className="flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
            Iris Engine v1.2
          </span>
          <span className="text-slate-600">Secure AES-256</span>
        </div>
      </aside>

      {/* 2. MAIN WORKSPACE */}
      <main className="flex-1 flex flex-col h-full bg-[#090d16] overflow-hidden relative">
        
        {/* Mode Selector (Top right toggle) */}
        <div className="absolute top-4 right-6 z-10 flex border border-slate-800 rounded-lg p-0.5 bg-slate-950/40">
          {(['quick', 'deep', 'institutional'] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMode(m)}
              className={`px-3 py-1.5 rounded text-[10px] font-bold capitalize transition-all ${
                mode === m ? 'bg-cyan-500 text-[#090d16]' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {m}
            </button>
          ))}
        </div>

        {/* Scrollable chat body */}
        <div className="flex-1 overflow-y-auto p-4 md:p-8 space-y-8 pb-36 scrollbar-thin">
          {!activeSession ? (
            
            // WELCOME STATE
            <div className="flex flex-col items-center justify-center min-h-[70%] max-w-2xl mx-auto w-full px-4 text-center mt-8">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-cyan-500/25 bg-cyan-950/20 text-cyan-400 text-xs font-semibold tracking-wide mb-6">
                <span className="h-1.5 w-1.5 rounded-full bg-cyan-400 animate-pulse"></span>
                SHARK TANK SPECIAL • Upgrade at 40% off →
              </div>
              
              <h1 className="text-4xl sm:text-6xl font-extrabold tracking-tight text-slate-100 leading-tight">
                Be a <span className="bg-gradient-to-r from-violet-400 via-cyan-400 to-blue-500 bg-clip-text text-transparent">Pro Investor</span>
              </h1>
              
              {/* Search box centered */}
              <div className="w-full mt-8 bg-[#0c1220] border border-slate-800 rounded-xl p-3 focus-within:border-cyan-500/40 focus-within:ring-1 focus-within:ring-cyan-500/20 transition-all flex flex-col gap-2 shadow-2xl">
                <textarea
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      startChat(query);
                    }
                  }}
                  placeholder="Ask anything about stocks, markets, or your portfolio."
                  className="w-full bg-transparent border-none focus:outline-none focus:ring-0 text-slate-200 text-sm font-sans tracking-wide resize-none h-12 p-1 placeholder-slate-500"
                />
                <div className="flex items-center justify-between border-t border-slate-800/40 pt-2 mt-1">
                  <div className="flex items-center gap-2">
                    <button type="button" className="p-1.5 rounded hover:bg-slate-800/40 text-slate-400 hover:text-slate-300 transition">
                      {/* Attachment Clip */}
                      <svg className="h-4.5 w-4.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M15.172 7l-6.586 6.586a2 2 0 102.828 2.828l6.414-6.586a4 4 0 00-5.656-5.656l-6.415 6.585a6 6 0 108.486 8.486L20.5 13" />
                      </svg>
                    </button>
                    <button type="button" className="p-1.5 rounded hover:bg-slate-800/40 text-slate-400 hover:text-slate-300 transition">
                      {/* Web Search Globe */}
                      <svg className="h-4.5 w-4.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                        <path strokeLinecap="round" strokeLinejoin="round" d="M3.6 9h16.8M3.6 15h16.8M12 3a17 17 0 00-3 9 17 17 0 003 9 17 17 0 003-9 17 17 0 00-3-9z" />
                      </svg>
                    </button>
                  </div>
                  <div className="flex items-center gap-2">
                    <button type="button" className="p-1.5 rounded hover:bg-slate-800/40 text-slate-400 hover:text-slate-300 transition">
                      {/* Mic */}
                      <svg className="h-4.5 w-4.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" />
                      </svg>
                    </button>
                    <button
                      type="button"
                      onClick={() => startChat(query)}
                      className={`p-1.5 rounded-lg transition-all ${query.trim() ? 'bg-cyan-500 text-[#090d16] hover:bg-cyan-400' : 'bg-slate-800 text-slate-500 cursor-not-allowed'}`}
                      disabled={!query.trim()}
                    >
                      {/* Send Arrow Up */}
                      <svg className="h-4.5 w-4.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M5 10l7-7m0 0l7 7m-7-7v18" />
                      </svg>
                    </button>
                  </div>
                </div>
              </div>

              {/* Action Chips */}
              <div className="flex flex-wrap items-center justify-center gap-2 mt-6">
                {[
                  { label: 'For you', icon: '✨' },
                  { label: 'Trending', icon: '📈' },
                  { label: 'Portfolio', icon: '📁' },
                  { label: 'Stocks', icon: '🔍' },
                  { label: 'Screening', icon: '📊' }
                ].map((chip) => (
                  <button
                    type="button"
                    key={chip.label}
                    onClick={() => {
                      if (chip.label === 'Trending') {
                        setQuery('how is RELIANCE.NS at cmp');
                      } else if (chip.label === 'Stocks') {
                        setQuery('how is waaree renewable at cmp');
                      } else {
                        setQuery(`run multi-agent ${chip.label.toLowerCase()} analysis`);
                      }
                    }}
                    className="px-3.5 py-1.5 rounded-full border border-slate-800 bg-[#0c1220]/60 hover:bg-slate-800/80 hover:border-slate-700 text-slate-300 text-xs font-medium transition flex items-center gap-1.5"
                  >
                    <span>{chip.icon}</span>
                    <span>{chip.label}</span>
                  </button>
                ))}
              </div>
            </div>

          ) : (

            // CHAT CONVERSATION VIEW
            <div className="max-w-4xl mx-auto w-full flex flex-col gap-6">
              {activeSession.messages.map((msg, index) => {
                if (msg.role === 'user') {
                  return (
                    <div key={index} className="flex justify-end w-full">
                      <div className="bg-slate-900 border border-slate-850 rounded-2xl px-5 py-3.5 max-w-[75%] text-slate-100 text-sm leading-relaxed shadow-lg font-sans">
                        {msg.content}
                      </div>
                    </div>
                  );
                }

                // Assistant Bubble
                return (
                  <div key={index} className="flex flex-col gap-4 w-full">
                    
                    {/* 1. Expandable Thinking Block */}
                    <div className="rounded-xl border border-slate-800 bg-[#0c1220]/30 overflow-hidden shadow-sm">
                      <button
                        type="button"
                        onClick={() => setIsThinkingExpanded(!isThinkingExpanded)}
                        className="w-full px-4 py-3 flex items-center justify-between bg-slate-950/20 border-b border-slate-900/50 hover:bg-slate-900/10 transition text-xs font-semibold text-slate-300"
                      >
                        <div className="flex items-center gap-2">
                          {activeSession.status === 'thinking' ? (
                            <span className="h-2 w-2 rounded-full bg-cyan-400 animate-ping"></span>
                          ) : (
                            <span className="text-emerald-400">✓</span>
                          )}
                          <span className="font-mono">Thinking for {activeSession.thinkingTime.toFixed(2)}s</span>
                        </div>
                        <svg className={`h-4 w-4 text-slate-500 transition-transform ${isThinkingExpanded ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                        </svg>
                      </button>

                      {isThinkingExpanded && (
                        <div className="p-4 bg-slate-950/10 space-y-4 text-[11px] font-mono text-slate-400 border-t border-slate-800/10">
                          {activeSession.progressSteps.map((step, sIdx) => (
                            <div key={sIdx} className="flex flex-col gap-1">
                              <div className="flex items-center gap-2">
                                <span className={
                                  step.status === 'done' ? 'text-emerald-400 font-bold' : step.status === 'active' ? 'text-cyan-400 animate-pulse font-bold' : 'text-slate-600'
                                }>
                                  {step.status === 'done' ? '✓' : step.status === 'active' ? '●' : '○'}
                                </span>
                                <span className={step.status === 'active' ? 'text-cyan-300 font-medium' : step.status === 'done' ? 'text-slate-300' : 'text-slate-500'}>
                                  {step.name}
                                </span>
                              </div>

                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* 2. Results Block (rendered when status is done and reportData exists) */}
                    {activeSession.status === 'done' && msg.reportData && (
                      <div className="flex flex-col gap-6">

                        {/* Resolved ticker banner */}
                        {(msg.reportData.resolved_ticker || msg.reportData.ticker) && (
                          <div className="flex items-center gap-3 px-4 py-3 rounded-xl border border-violet-800/30 bg-violet-950/10">
                            <span className="text-violet-400 text-lg">🤖</span>
                            <div className="flex flex-col gap-0.5">
                              <span className="text-[10px] font-bold text-violet-400 uppercase tracking-wider font-mono">Gemini AI resolved your query</span>
                              <span className="text-xs text-slate-300">
                                <span className="font-semibold text-slate-100">&quot;{msg.reportData.original_query || activeSession.query}&quot;</span>
                                {' → '}
                                <span className="font-mono font-bold text-cyan-400">{msg.reportData.resolved_ticker || msg.reportData.ticker}</span>
                                {msg.reportData.resolvedCompany && <span className="text-slate-400"> · {msg.reportData.resolvedCompany}</span>}
                                {msg.reportData.resolvedExchange && (
                                  <span className="ml-2 px-1.5 py-0.5 rounded text-[9px] font-bold bg-cyan-950/40 border border-cyan-800/30 text-cyan-400">
                                    {msg.reportData.resolvedExchange}
                                  </span>
                                )}
                              </span>
                            </div>
                          </div>
                        )}

                        {msg.reportData.query_intent?.lite_mode ? (
                          <div className="flex flex-col gap-6">
                            {/* Executive Summary ONLY for lite_mode */}
                            {msg.reportData.executive_summary && (
                              <div className="p-5 rounded-xl bg-[#0c1220]/40 border border-slate-800/50 shadow-sm leading-relaxed text-sm text-slate-200">
                                <MarkdownAnswer content={msg.reportData.executive_summary} />
                                {msg.reportData.sources?.length > 0 && (
                                  <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-800 pt-3">
                                    {msg.reportData.sources.map((source: { title?: string; url: string }, index: number) => (
                                      <a
                                        key={`${source.url}-${index}`}
                                        href={source.url}
                                        target="_blank"
                                        rel="noreferrer"
                                        className="text-xs text-cyan-400 hover:text-cyan-300 underline underline-offset-2"
                                      >
                                        {source.title || source.url}
                                      </a>
                                    ))}
                                  </div>
                                )}
                              </div>
                            )}

                            {/* Metrics Table (Only if fundamental_query intent) */}
                            {msg.reportData.query_intent?.show_supporting_data === true && msg.reportData.query_intent?.intent === 'fundamental_query' && (
                              <div className="overflow-x-auto rounded-xl border border-slate-800 bg-[#0c1220]/40 shadow-xl">
                                <table className="w-full text-left border-collapse text-xs">
                                  <thead>
                                    <tr className="border-b border-slate-800 bg-slate-950/60 text-slate-400 font-bold uppercase tracking-wider">
                                      <th className="px-4 py-3.5">Metric</th>
                                      <th className="px-4 py-3.5">Value</th>
                                      <th className="px-4 py-3.5">Industry Benchmark</th>
                                      <th className="px-4 py-3.5">Rating</th>
                                    </tr>
                                  </thead>
                                  <tbody className="divide-y divide-slate-800/60 text-slate-300">
                                    {getTableRows(msg.reportData).map((row, rIdx) => (
                                      <tr key={rIdx} className="hover:bg-slate-900/30 transition">
                                        <td className="px-4 py-3 font-semibold text-slate-200">{row.name}</td>
                                        <td className="px-4 py-3 font-mono">{row.val}</td>
                                        <td className="px-4 py-3 text-slate-500 font-mono">{row.bench}</td>
                                        <td className="px-4 py-3">
                                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                            row.rating.includes('Strong') || row.rating.includes('Superb') || row.rating.includes('Excellent') || row.rating.includes('Very Low') || row.rating.includes('Undervalued') || row.rating.includes('YoY')
                                              ? 'bg-emerald-950/60 text-emerald-400 border border-emerald-800/40'
                                              : row.rating.includes('High') || row.rating.includes('Risky')
                                                ? 'bg-rose-950/60 text-rose-400 border border-rose-800/40'
                                                : 'bg-amber-950/60 text-amber-400 border border-amber-800/40'
                                          }`}>
                                            {row.rating}
                                          </span>
                                        </td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              </div>
                            )}

                            {/* Peer Comparison Table (Only if peer_comparison intent) */}
                            {msg.reportData.query_intent?.show_supporting_data === true && msg.reportData.query_intent?.intent === 'peer_comparison' && msg.reportData.report?.peersTable && msg.reportData.report.peersTable.length > 0 && (
                              <div className="flex flex-col gap-2">
                                <h4 className="font-extrabold uppercase tracking-wider text-slate-400 text-[10px] font-mono flex items-center gap-1.5 px-1">
                                  <span>📊</span> Competitor & Peer Benchmarking
                                </h4>
                                <div className="overflow-x-auto rounded-xl border border-slate-800 bg-[#0c1220]/40 shadow-xl">
                                  <table className="w-full text-left border-collapse text-xs">
                                    <thead>
                                      <tr className="border-b border-slate-800 bg-slate-950/60 text-slate-400 font-bold uppercase tracking-wider">
                                        <th className="px-4 py-3">Ticker</th>
                                        <th className="px-4 py-3">Company</th>
                                        <th className="px-4 py-3">P/E Ratio</th>
                                        <th className="px-4 py-3">ROE</th>
                                        <th className="px-4 py-3">Rev Growth</th>
                                        <th className="px-4 py-3">Net Margin</th>
                                      </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-800/60 text-slate-300">
                                      {msg.reportData.report.peersTable.map((peer: any, pIdx: number) => (
                                        <tr key={pIdx} className="hover:bg-slate-900/30 transition">
                                          <td className="px-4 py-2.5 font-mono text-cyan-400">{peer.ticker}</td>
                                          <td className="px-4 py-2.5 font-semibold text-slate-200">{peer.name}</td>
                                          <td className="px-4 py-2.5 font-mono">{peer.pe ? `${peer.pe}x` : 'N/A'}</td>
                                          <td className="px-4 py-2.5 font-mono">{peer.roe ? `${peer.roe}%` : 'N/A'}</td>
                                          <td className="px-4 py-2.5 font-mono">{peer.revenueGrowth ? `${peer.revenueGrowth}%` : 'N/A'}</td>
                                          <td className="px-4 py-2.5 font-mono">{peer.netMargin ? `${peer.netMargin}%` : 'N/A'}</td>
                                        </tr>
                                      ))}
                                    </tbody>
                                  </table>
                                </div>
                              </div>
                            )}

                            {/* Latest News & Sentiment (Only if news_query intent) */}
                            {msg.reportData.query_intent?.show_supporting_data === true && msg.reportData.query_intent?.intent === 'news_query' && msg.reportData.report?.newsSentiment?.articles && msg.reportData.report.newsSentiment.articles.length > 0 && (
                              <div className="p-4 rounded-xl border border-slate-850 bg-[#0c1220]/20 space-y-3">
                                <div className="flex items-center justify-between border-b border-slate-800/60 pb-2">
                                  <h4 className="font-extrabold uppercase tracking-wider text-slate-400 text-[10px] font-mono flex items-center gap-1.5">
                                    <span>📰</span> Latest News & Intel Analysis
                                  </h4>
                                  <span className={`px-2 py-0.5 rounded text-[9px] font-bold ${
                                    msg.reportData.report.newsSentiment.sentimentRating === 'positive'
                                      ? 'bg-emerald-950/60 text-emerald-400 border border-emerald-800/40'
                                      : msg.reportData.report.newsSentiment.sentimentRating === 'negative'
                                        ? 'bg-rose-950/60 text-rose-400 border border-rose-800/40'
                                        : 'bg-slate-850 text-slate-400'
                                  }`}>
                                    Sentiment: {msg.reportData.report.newsSentiment.sentimentRating?.toUpperCase()} (Score: {msg.reportData.report.newsSentiment.overallScore}/100)
                                  </span>
                                </div>
                                <div className="space-y-3">
                                  {msg.reportData.report.newsSentiment.articles.map((art: any, aIdx: number) => (
                                    <div key={aIdx} className="flex flex-col gap-1 border-b border-slate-900 last:border-b-0 pb-2 last:pb-0">
                                      <div className="flex items-start justify-between gap-4">
                                        <a
                                          href={art.link}
                                          target="_blank"
                                          rel="noreferrer"
                                          className="text-xs font-semibold text-slate-200 hover:text-cyan-400 transition"
                                        >
                                          {art.title}
                                        </a>
                                        <span className={`px-1.5 py-0.5 rounded text-[8px] font-semibold shrink-0 uppercase tracking-wide ${
                                          art.sentiment === 'positive'
                                            ? 'bg-emerald-950/40 text-emerald-400'
                                            : art.sentiment === 'negative'
                                              ? 'bg-rose-950/40 text-rose-400'
                                              : 'bg-slate-900 text-slate-500'
                                        }`}>
                                          {art.sentiment}
                                        </span>
                                      </div>
                                      <div className="flex items-center gap-2 text-[10px] text-slate-500 font-mono">
                                        <span>{art.source}</span>
                                        <span>•</span>
                                        <span>{art.pubDate}</span>
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            )}
                          </div>
                        ) : (
                          <>
                            {/* Sector Analysis Card (Gemini-powered) */}
                            {msg.reportData.sector_analysis && (
                              <div className="p-4 rounded-xl border border-blue-800/25 bg-blue-950/10 shadow-sm">
                                <div className="flex items-center gap-2 mb-2">
                                  <span className="text-blue-400 text-sm">🏭</span>
                                  <h4 className="font-extrabold uppercase tracking-wider text-blue-400 text-[9px] font-mono">
                                    Sector Intelligence
                                    {msg.reportData.company_data?.sector && (
                                      <span className="ml-2 px-1.5 py-0.5 rounded bg-blue-950/40 border border-blue-800/30 text-blue-300 normal-case text-[9px]">
                                        {msg.reportData.company_data.sector}
                                      </span>
                                    )}
                                  </h4>
                                  <span className="ml-auto text-[9px] text-slate-500 font-mono bg-violet-950/20 px-1.5 py-0.5 rounded border border-violet-800/20">✨ Gemini AI</span>
                                </div>
                                <p className="text-slate-300 text-xs leading-relaxed">{msg.reportData.sector_analysis}</p>
                              </div>
                            )}

                            {/* Metrics Table */}
                            <div className="overflow-x-auto rounded-xl border border-slate-800 bg-[#0c1220]/40 shadow-xl">
                              <table className="w-full text-left border-collapse text-xs">
                                <thead>
                                  <tr className="border-b border-slate-800 bg-slate-950/60 text-slate-400 font-bold uppercase tracking-wider">
                                    <th className="px-4 py-3.5">Metric</th>
                                    <th className="px-4 py-3.5">Value</th>
                                    <th className="px-4 py-3.5">Industry Benchmark</th>
                                    <th className="px-4 py-3.5">Rating</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-800/60 text-slate-300">
                                  {getTableRows(msg.reportData).map((row, rIdx) => (
                                    <tr key={rIdx} className="hover:bg-slate-900/30 transition">
                                      <td className="px-4 py-3 font-semibold text-slate-200">{row.name}</td>
                                      <td className="px-4 py-3 font-mono">{row.val}</td>
                                      <td className="px-4 py-3 text-slate-500 font-mono">{row.bench}</td>
                                      <td className="px-4 py-3">
                                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                          row.rating.includes('Strong') || row.rating.includes('Superb') || row.rating.includes('Excellent') || row.rating.includes('Very Low') || row.rating.includes('Undervalued') || row.rating.includes('YoY')
                                            ? 'bg-emerald-950/60 text-emerald-400 border border-emerald-800/40'
                                            : row.rating.includes('High') || row.rating.includes('Risky')
                                              ? 'bg-rose-950/60 text-rose-400 border border-rose-800/40'
                                              : 'bg-amber-950/60 text-amber-400 border border-amber-800/40'
                                        }`}>
                                          {row.rating}
                                        </span>
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>

                            {/* Peer Comparison Table */}
                            {msg.reportData.report?.peersTable && msg.reportData.report.peersTable.length > 0 && (
                              <div className="flex flex-col gap-2">
                                <h4 className="font-extrabold uppercase tracking-wider text-slate-400 text-[10px] font-mono flex items-center gap-1.5 px-1">
                                  <span>📊</span> Competitor & Peer Benchmarking
                                </h4>
                                <div className="overflow-x-auto rounded-xl border border-slate-800 bg-[#0c1220]/40 shadow-xl">
                                  <table className="w-full text-left border-collapse text-xs">
                                    <thead>
                                      <tr className="border-b border-slate-800 bg-slate-950/60 text-slate-400 font-bold uppercase tracking-wider">
                                        <th className="px-4 py-3">Ticker</th>
                                        <th className="px-4 py-3">Company</th>
                                        <th className="px-4 py-3">P/E Ratio</th>
                                        <th className="px-4 py-3">ROE</th>
                                        <th className="px-4 py-3">Rev Growth</th>
                                        <th className="px-4 py-3">Net Margin</th>
                                      </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-800/60 text-slate-300">
                                      {msg.reportData.report.peersTable.map((peer: any, pIdx: number) => (
                                        <tr key={pIdx} className="hover:bg-slate-900/30 transition">
                                          <td className="px-4 py-2.5 font-mono text-cyan-400">{peer.ticker}</td>
                                          <td className="px-4 py-2.5 font-semibold text-slate-200">{peer.name}</td>
                                          <td className="px-4 py-2.5 font-mono">{peer.pe ? `${peer.pe}x` : 'N/A'}</td>
                                          <td className="px-4 py-2.5 font-mono">{peer.roe ? `${peer.roe}%` : 'N/A'}</td>
                                          <td className="px-4 py-2.5 font-mono">{peer.revenueGrowth ? `${peer.revenueGrowth}%` : 'N/A'}</td>
                                          <td className="px-4 py-2.5 font-mono">{peer.netMargin ? `${peer.netMargin}%` : 'N/A'}</td>
                                        </tr>
                                      ))}
                                    </tbody>
                                  </table>
                                </div>
                              </div>
                            )}

                            {/* Recommendation narrative */}
                            <div className="flex flex-col gap-4 text-xs leading-relaxed text-slate-300">
                              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between border-b border-slate-800/60 pb-3 gap-2">
                                <span className="text-sm font-bold text-slate-200 flex items-center gap-2">
                                  <span className={`h-2.5 w-2.5 rounded-full ${
                                    msg.reportData.final_verdict === 'BUY' ? 'bg-emerald-400' : msg.reportData.final_verdict === 'SELL' ? 'bg-rose-400' : 'bg-amber-400'
                                  }`}></span>
                                  Recommendation: <span className="text-cyan-400 font-mono uppercase font-bold">{msg.reportData.final_verdict || msg.reportData.verdict}</span> 
                                  <span className="text-slate-500 font-normal">| Score: {msg.reportData.scores?.overallScore ?? msg.reportData.overallScore ?? '—'}/100</span>
                                  <span className="text-slate-500 font-normal">| Grade: {msg.reportData.grade}</span>
                                </span>
                                <a
                                  href={`http://localhost:5000/api/analysis/pdf/${msg.reportData.id}`}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="px-3 py-1.5 rounded-lg border border-slate-700 bg-slate-800/40 text-[10px] font-bold hover:bg-slate-700 transition flex items-center gap-1.5"
                                >
                                  <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                                  </svg>
                                  Download PDF Research
                                </a>
                              </div>

                              {msg.reportData.executive_summary && (
                                <div className="p-4 rounded-lg bg-[#0c1220]/40 border border-slate-800/50 shadow-sm leading-relaxed">
                                  <h4 className="font-extrabold uppercase tracking-wider text-slate-400 text-[9px] mb-2 font-mono">Executive Audit Summary</h4>
                                  <MarkdownAnswer content={msg.reportData.executive_summary} className="text-slate-300 text-xs" />
                                </div>
                              )}

                              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                {(msg.reportData.why_buy || (msg.reportData.report?.greenFlags && msg.reportData.report.greenFlags.length > 0)) && (
                                  <div className="p-4 rounded-lg bg-emerald-950/10 border border-emerald-900/30">
                                    <h4 className="font-extrabold uppercase tracking-wider text-emerald-400 text-[9px] mb-2 font-mono">Green Flags & Catalysts</h4>
                                    {msg.reportData.report?.greenFlags && msg.reportData.report.greenFlags.length > 0 ? (
                                      <ul className="list-disc pl-4 space-y-1 text-slate-300 text-xs">
                                        {msg.reportData.report.greenFlags.map((flag: string, fIdx: number) => (
                                          <li key={fIdx}>{flag}</li>
                                        ))}
                                      </ul>
                                    ) : (
                                      <p className="text-slate-300 text-xs leading-normal">{msg.reportData.why_buy}</p>
                                    )}
                                  </div>
                                )}
                                {(msg.reportData.why_avoid || (msg.reportData.report?.redFlags && msg.reportData.report.redFlags.length > 0)) && (
                                  <div className="p-4 rounded-lg bg-rose-950/10 border border-rose-900/30">
                                    <h4 className="font-extrabold uppercase tracking-wider text-rose-400 text-[9px] mb-2 font-mono">Red Flags & Risk Exposure</h4>
                                    {msg.reportData.report?.redFlags && msg.reportData.report.redFlags.length > 0 ? (
                                      <ul className="list-disc pl-4 space-y-1 text-slate-300 text-xs">
                                        {msg.reportData.report.redFlags.map((flag: string, fIdx: number) => (
                                          <li key={fIdx}>{flag}</li>
                                        ))}
                                      </ul>
                                    ) : (
                                      <p className="text-slate-300 text-xs leading-normal">{msg.reportData.why_avoid}</p>
                                    )}
                                  </div>
                                )}
                              </div>

                              {/* Latest News & Sentiment */}
                              {msg.reportData.report?.newsSentiment?.articles && msg.reportData.report.newsSentiment.articles.length > 0 && (
                                <div className="p-4 rounded-xl border border-slate-850 bg-[#0c1220]/20 space-y-3">
                                  <div className="flex items-center justify-between border-b border-slate-800/60 pb-2">
                                    <h4 className="font-extrabold uppercase tracking-wider text-slate-400 text-[10px] font-mono flex items-center gap-1.5">
                                      <span>📰</span> Latest News & Intel Analysis
                                    </h4>
                                    <span className={`px-2 py-0.5 rounded text-[9px] font-bold ${
                                      msg.reportData.report.newsSentiment.sentimentRating === 'positive'
                                        ? 'bg-emerald-950/60 text-emerald-400 border border-emerald-800/40'
                                        : msg.reportData.report.newsSentiment.sentimentRating === 'negative'
                                          ? 'bg-rose-950/60 text-rose-400 border border-rose-800/40'
                                          : 'bg-slate-850 text-slate-400'
                                    }`}>
                                      Sentiment: {msg.reportData.report.newsSentiment.sentimentRating?.toUpperCase()} (Score: {msg.reportData.report.newsSentiment.overallScore}/100)
                                    </span>
                                  </div>
                                  <div className="space-y-3">
                                    {msg.reportData.report.newsSentiment.articles.map((art: any, aIdx: number) => (
                                      <div key={aIdx} className="flex flex-col gap-1 border-b border-slate-900 last:border-b-0 pb-2 last:pb-0">
                                        <div className="flex items-start justify-between gap-4">
                                          <a
                                            href={art.link}
                                            target="_blank"
                                            rel="noreferrer"
                                            className="text-xs font-semibold text-slate-200 hover:text-cyan-400 transition"
                                          >
                                            {art.title}
                                          </a>
                                          <span className={`px-1.5 py-0.5 rounded text-[8px] font-semibold shrink-0 uppercase tracking-wide ${
                                            art.sentiment === 'positive'
                                              ? 'bg-emerald-950/40 text-emerald-400'
                                              : art.sentiment === 'negative'
                                                ? 'bg-rose-950/40 text-rose-400'
                                                : 'bg-slate-900 text-slate-500'
                                          }`}>
                                            {art.sentiment}
                                          </span>
                                        </div>
                                        <div className="flex items-center gap-2 text-[10px] text-slate-500 font-mono">
                                          <span>{art.source}</span>
                                          <span>•</span>
                                          <span>{art.pubDate}</span>
                                        </div>
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              )}
                            </div>
                          </>
                        )}

                      </div>
                    )}

                    {/* Error Box */}
                    {activeSession.status === 'error' && msg.role === 'assistant' && (
                      <div className="p-4 rounded-lg bg-rose-950/20 border border-rose-900/40 text-xs text-rose-400 font-mono">
                        {msg.content}
                      </div>
                    )}

                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Sticky bottom input area */}
        <div className="absolute bottom-0 inset-x-0 bg-gradient-to-t from-[#090d16] via-[#090d16]/95 to-transparent pt-8 pb-6 px-4 md:px-8 border-t border-slate-900/40 backdrop-blur-sm">
          <div className="max-w-4xl mx-auto w-full">
            {activeSession && (
              <div className="w-full bg-[#0c1220] border border-slate-800 rounded-xl p-3 focus-within:border-cyan-500/40 focus-within:ring-1 focus-within:ring-cyan-500/20 transition-all flex flex-col gap-2 shadow-xl">
                <textarea
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      startChat(query);
                    }
                  }}
                  placeholder="Ask any follow-up question to Iris..."
                  className="w-full bg-transparent border-none focus:outline-none focus:ring-0 text-slate-200 text-sm font-sans tracking-wide resize-none h-10 p-1 placeholder-slate-500"
                />
                <div className="flex items-center justify-between border-t border-slate-800/40 pt-2 mt-1">
                  <div className="flex items-center gap-2">
                    <button type="button" className="p-1.5 rounded hover:bg-slate-800/40 text-slate-400 hover:text-slate-300 transition">
                      {/* Attachment Clip */}
                      <svg className="h-4.5 w-4.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M15.172 7l-6.586 6.586a2 2 0 102.828 2.828l6.414-6.586a4 4 0 00-5.656-5.656l-6.415 6.585a6 6 0 108.486 8.486L20.5 13" />
                      </svg>
                    </button>
                    <button type="button" className="p-1.5 rounded hover:bg-slate-800/40 text-slate-400 hover:text-slate-300 transition">
                      {/* Web Search Globe */}
                      <svg className="h-4.5 w-4.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                        <path strokeLinecap="round" strokeLinejoin="round" d="M3.6 9h16.8M3.6 15h16.8M12 3a17 17 0 00-3 9 17 17 0 003 9 17 17 0 003-9 17 17 0 00-3-9z" />
                      </svg>
                    </button>
                  </div>
                  <div className="flex items-center gap-2">
                    <button type="button" className="p-1.5 rounded hover:bg-slate-800/40 text-slate-400 hover:text-slate-300 transition">
                      {/* Mic */}
                      <svg className="h-4.5 w-4.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" />
                      </svg>
                    </button>
                    <button
                      type="button"
                      onClick={() => startChat(query)}
                      className={`p-1.5 rounded-lg transition-all ${query.trim() ? 'bg-cyan-500 text-[#090d16] hover:bg-cyan-400' : 'bg-slate-800 text-slate-500 cursor-not-allowed'}`}
                      disabled={!query.trim()}
                    >
                      {/* Send Arrow Up */}
                      <svg className="h-4.5 w-4.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M5 10l7-7m0 0l7 7m-7-7v18" />
                      </svg>
                    </button>
                  </div>
                </div>
              </div>
            )}
            
            <div className="text-center text-[10px] text-slate-500 mt-2 font-mono">
              Iris AI can make mistakes. Verify critical stock and document details.
            </div>
          </div>
        </div>

      </main>

    </div>
  );
}
