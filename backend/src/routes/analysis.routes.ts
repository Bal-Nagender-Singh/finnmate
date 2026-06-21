import { Router, Request, Response } from 'express';
import { query } from '../db/client';
import { PDFService } from '../services/pdf.service';
import { QdrantService } from '../services/qdrant.service';
import { FinanceService } from '../services/finance.service';
import axios from 'axios';
import * as path from 'path';
import * as fs from 'fs';

const router = Router();
const PYTHON_SERVICE_URL = process.env.PYTHON_SERVICE_URL || 'http://localhost:8000';

// Autocomplete stock search endpoint
router.get('/search', async (req: Request, res: Response) => {
  const queryVal = req.query.q as string;
  if (!queryVal || queryVal.trim().length < 2) {
    return res.status(200).json([]);
  }

  try {
    const url = `https://query2.finance.yahoo.com/v1/finance/search?q=${encodeURIComponent(queryVal)}&quotesCount=15`;
    const response = await axios.get(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
      },
      timeout: 5000
    });

    const quotes = response.data?.quotes || [];
    const allEquities = quotes
      .filter((q: any) => q.quoteType === 'EQUITY')
      .map((q: any) => {
        const isIndian = q.symbol.endsWith('.NS') || q.symbol.endsWith('.BO') || q.exchDisp === 'NSE' || q.exchDisp === 'BSE';
        return {
          ticker: q.symbol,
          name: q.longname || q.shortname || q.symbol,
          exchange: q.exchDisp || (q.symbol.endsWith('.NS') ? 'NSE' : q.symbol.endsWith('.BO') ? 'BSE' : 'US'),
          isIndian
        };
      });

    // Sort to prioritize Indian equities first
    allEquities.sort((a: any, b: any) => {
      if (a.isIndian && !b.isIndian) return -1;
      if (!a.isIndian && b.isIndian) return 1;
      return 0;
    });

    // Remove isIndian helper property before returning
    const result = allEquities.map(({ isIndian, ...rest }: any) => rest);
    return res.status(200).json(result);
  } catch (err: any) {
    console.error('Autocomplete search failed:', err.message);
    return res.status(200).json([]); // Return empty list rather than crashing
  }
});

// 1. Generate Multi-Agent Analysis Report via Python Service
router.post('/generate', async (req: Request, res: Response) => {
  const { ticker, mode } = req.body;
  const userId = req.headers['user-id'] as string || 'user_1';

  if (!ticker) {
    return res.status(400).json({ error: 'Ticker is required' });
  }

  const resolvedMode = mode === 'quick' || mode === 'deep' || mode === 'institutional' ? mode : 'deep';

  try {
    console.log(`🚀 Node Gateway: Delegating analysis for ${ticker} in ${resolvedMode} mode to Python service...`);
    
    const response = await axios.post(`${PYTHON_SERVICE_URL}/api/analysis/generate`, {
      ticker,
      mode: resolvedMode
    }, {
      headers: { 'user-id': userId },
      timeout: 300000 // 5m timeout for deep/institutional graph
    });

    const resultState = response.data;
    const companyName = resultState.company_data?.name || ticker;

    // Normalize Python snake_case keys to camelCase JSON for PG and Frontend compatibility
    const reportJson = JSON.stringify({
      ticker: resultState.ticker,
      companyName,
      currency: resultState.company_data?.currency || 'USD',
      price: resultState.company_data?.price || 0,
      changePercent: resultState.company_data?.changePercent || 0,
      sector: resultState.company_data?.sector || '',
      industry: resultState.company_data?.industry || '',
      description: resultState.company_data?.description || '',
      financials: resultState.company_data?.financials || [],
      peersTable: resultState.peers_table || [],
      alternatives: resultState.alternatives || [],
      greenFlags: resultState.green_flags || [],
      redFlags: resultState.red_flags || [],
      dcfFairValue: resultState.dcf_fair_value || 0,
      marginOfSafety: resultState.margin_of_safety || 0,
      earningsInsights: resultState.earnings_insights || {},
      newsSentiment: resultState.news_sentiment || {},
      marketInsights: resultState.market_insights || {},
      economicInsights: resultState.economic_insights || {},
      portfolioAdvice: resultState.portfolio_advice || '',
      watchlistInsights: resultState.watchlist_insights || {},
      scores: resultState.scores || {},
      grade: resultState.grade || 'B',
      bullThesis: resultState.bull_thesis || '',
      bearThesis: resultState.bear_thesis || '',
      finalVerdict: resultState.final_verdict || 'HOLD',
      confidenceScore: resultState.confidence_score || 80,
      executiveSummary: resultState.executive_summary || '',
      whyBuy: resultState.why_buy || '',
      whyAvoid: resultState.why_avoid || ''
    });

    // Ensure the user exists in the users table to prevent Foreign Key violations
    await query(`
      INSERT INTO users (id, email, name)
      VALUES ($1, $2, $3)
      ON CONFLICT (id) DO NOTHING;
    `, [userId, `${userId}@finnmate.ai`, 'Active User']);

    const insertQuery = `
      INSERT INTO saved_reports (user_id, ticker, company_name, report_json, overall_score, recommendation)
      VALUES ($1, $2, $3, $4, $5, $6)
      RETURNING id, created_at;
    `;
    const dbRes = await query(insertQuery, [
      userId,
      resultState.ticker,
      companyName,
      reportJson,
      resultState.scores?.overallScore || 75,
      resultState.final_verdict || 'HOLD'
    ]);

    const reportId = dbRes.rows[0]?.id;

    // Log this search into search history
    await query(`INSERT INTO search_history (user_id, query, ticker) VALUES ($1, $2, $3)`, [userId, ticker, resultState.ticker]);

    // Send notifications if score is high
    const scoreVal = resultState.scores?.overallScore || 75;
    if (scoreVal >= 85) {
      await query(`INSERT INTO notifications (user_id, title, message) VALUES ($1, $2, $3)`, [
        userId,
        `Strong Rating Alert: ${resultState.ticker}`,
        `${companyName} scored ${scoreVal}/100 (Grade ${resultState.grade}). It has been flagged as a strong BUY.`
      ]);
    }

    return res.status(200).json({
      id: reportId,
      ticker: resultState.ticker,
      companyName,
      mode: resolvedMode,
      verdict: resultState.final_verdict,
      overallScore: scoreVal,
      grade: resultState.grade,
      report: JSON.parse(reportJson)
    });

  } catch (err: any) {
    console.error('Python agent execution call failed:', err.message);
    return res.status(500).json({ error: 'Failed to run analysis workflow: ' + err.message });
  }
});

// 2. Fetch saved reports
router.get('/reports', async (req: Request, res: Response) => {
  const userId = req.headers['user-id'] as string || 'user_1';
  try {
    const dbRes = await query('SELECT id, ticker, company_name, overall_score, recommendation, created_at FROM saved_reports WHERE user_id = $1 ORDER BY created_at DESC', [userId]);
    return res.status(200).json(dbRes.rows);
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// 3. Download/Generate PDF Report
router.get('/pdf/:id', async (req: Request, res: Response) => {
  const reportId = req.params.id;
  try {
    const dbRes = await query('SELECT report_json FROM saved_reports WHERE id = $1', [reportId]);
    if (dbRes.rowCount === 0) {
      return res.status(404).json({ error: 'Report not found' });
    }

    const reportData = dbRes.rows[0].report_json;
    
    // Ensure temporary output dir exists inside workspace
    const tempDir = path.join(__dirname, '../../temp');
    if (!fs.existsSync(tempDir)) {
      fs.mkdirSync(tempDir);
    }

    const pdfPath = path.join(tempDir, `Finnmate_Report_${reportId}.pdf`);
    await PDFService.generateReport(reportData, pdfPath);

    return res.download(pdfPath, `Finnmate_${reportData.ticker}_Research.pdf`, (err) => {
      if (err) {
        console.error('PDF download error:', err);
      }
      try {
        if (fs.existsSync(pdfPath)) {
          fs.unlinkSync(pdfPath);
        }
      } catch (unlinkErr) {
        console.warn('Could not remove temporary PDF file:', unlinkErr);
      }
    });

  } catch (err: any) {
    console.error('PDF generation error:', err);
    return res.status(500).json({ error: 'PDF export failed: ' + err.message });
  }
});

// 4. Ingestion of company document PDF/Text (RAG)
router.post('/ingest', async (req: Request, res: Response) => {
  const { ticker, fileName, fileType, content } = req.body;
  if (!ticker || !content) {
    return res.status(400).json({ error: 'Ticker and document content are required' });
  }

  try {
    await QdrantService.ingestDocument(ticker, fileName || 'Filing.txt', fileType || 'Other Document', content);
    await query(`INSERT INTO documents (ticker, file_name, file_type) VALUES ($1, $2, $3)`, [ticker, fileName || 'Filing.txt', fileType || 'Other Document']);
    
    // Forward to python service if needed
    try {
      await axios.post(`${PYTHON_SERVICE_URL}/api/analysis/ingest`, { ticker, fileName, fileType, content }, { timeout: 5000 });
    } catch {}

    return res.status(200).json({ success: true, message: 'Document ingested successfully into vector database' });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// 5. Natural-language chat → route, load only selected private context, execute
router.post('/chat', async (req: Request, res: Response) => {
  const { query: userQuery, mode } = req.body;
  const userId = req.headers['user-id'] as string || 'user_1';

  if (!userQuery || !userQuery.trim()) {
    return res.status(400).json({ error: 'Query is required' });
  }

  const resolvedMode = mode === 'quick' || mode === 'deep' || mode === 'institutional' ? mode : 'deep';

  try {
    let routeDecision: any = null;
    let verifiedContext: Record<string, unknown> | null = null;
    try {
      const routeResponse = await axios.post(`${PYTHON_SERVICE_URL}/api/analysis/route`, {
        query: userQuery,
        mode: resolvedMode
      }, { headers: { 'user-id': userId }, timeout: 30000 });
      routeDecision = routeResponse.data;
      console.log(
        `Chat route intent=${routeDecision.intent} agent=${routeDecision.selected_agent || 'none'} api=${routeDecision.selected_api || 'none'}`
      );

      if (routeDecision.intent === 'PORTFOLIO_ANALYSIS_QUERY') {
        const rows = await query(
          'SELECT ticker, company_name, shares, purchase_price, purchased_at FROM portfolios WHERE user_id = $1 ORDER BY purchased_at DESC',
          [userId]
        );
        verifiedContext = { portfolio: rows.rows };
      } else if (routeDecision.intent === 'WATCHLIST_QUERY') {
        const rows = await query(
          'SELECT ticker, company_name, added_at FROM watchlists WHERE user_id = $1 ORDER BY added_at DESC',
          [userId]
        );
        verifiedContext = { watchlist: rows.rows };
      } else if (routeDecision.intent === 'DATABASE_QUERY') {
        const [reports, searches] = await Promise.all([
          query('SELECT id, ticker, company_name, overall_score, recommendation, created_at FROM saved_reports WHERE user_id = $1 ORDER BY created_at DESC', [userId]),
          query('SELECT query, ticker, searched_at FROM search_history WHERE user_id = $1 ORDER BY searched_at DESC', [userId])
        ]);
        verifiedContext = { saved_reports: reports.rows, search_history: searches.rows };
      }
    } catch (routeError: any) {
      console.warn(`Router preflight unavailable (${routeError?.response?.status || routeError?.code || 'error'}); Python chat will retry routing.`);
    }

    const response = await axios.post(`${PYTHON_SERVICE_URL}/api/analysis/chat`, {
      query: userQuery,
      mode: resolvedMode,
      context: verifiedContext,
      route_decision: routeDecision
    }, {
      headers: { 'user-id': userId },
      timeout: 300000 // 5 min timeout for deep mode
    });

    const resultState = response.data;
    const ticker = resultState.resolved_ticker || resultState.ticker || null;
    const companyName = resultState.resolved_company || resultState.company_data?.name || null;

    // Normalise Python snake_case → camelCase for frontend
    const reportJson = JSON.stringify({
      ticker,
      companyName,
      currency: resultState.company_data?.currency ?? null,
      price: resultState.company_data?.price ?? null,
      changePercent: resultState.company_data?.changePercent ?? null,
      sector: resultState.company_data?.sector ?? null,
      industry: resultState.company_data?.industry ?? null,
      description: resultState.company_data?.description ?? null,
      financials: resultState.company_data?.financials || [],
      peersTable: resultState.peers_table || [],
      alternatives: resultState.alternatives || [],
      greenFlags: resultState.green_flags || [],
      redFlags: resultState.red_flags || [],
      dcfFairValue: resultState.dcf_fair_value ?? null,
      marginOfSafety: resultState.margin_of_safety ?? null,
      earningsInsights: resultState.earnings_insights || {},
      newsSentiment: resultState.news_sentiment || {},
      marketInsights: resultState.market_insights || {},
      economicInsights: resultState.economic_insights || {},
      portfolioAdvice: resultState.portfolio_advice || '',
      watchlistInsights: resultState.watchlist_insights || {},
      scores: resultState.scores || {},
      grade: resultState.grade ?? null,
      bullThesis: resultState.bull_thesis || '',
      bearThesis: resultState.bear_thesis || '',
      finalVerdict: resultState.final_verdict ?? null,
      confidenceScore: resultState.confidence_score ?? null,
      executiveSummary: resultState.executive_summary,
      whyBuy: resultState.why_buy ?? null,
      whyAvoid: resultState.why_avoid ?? null,
      sectorAnalysis: resultState.sector_analysis ?? null,
      sources: resultState.sources || []
    });

    let reportId = null;
    // Persistence is best-effort. A database/history failure must never discard
    // an answer that the research service already completed successfully.
    try {
    // Upsert user
    await query(`INSERT INTO users (id, email, name) VALUES ($1, $2, $3) ON CONFLICT (id) DO NOTHING`,
      [userId, `${userId}@finnmate.ai`, 'Active User']);

    // The report schema requires real score/recommendation fields. Persist only
    // when the research agents actually produced them; never manufacture values.
    if (ticker && companyName && typeof resultState.scores?.overallScore === 'number' && resultState.final_verdict) {
      const dbRes = await query(
        `INSERT INTO saved_reports (user_id, ticker, company_name, report_json, overall_score, recommendation)
         VALUES ($1, $2, $3, $4, $5, $6) RETURNING id, created_at`,
        [userId, ticker, companyName, reportJson,
         resultState.scores.overallScore,
         resultState.final_verdict]
      );
      reportId = dbRes.rows[0]?.id;
    }

    // Log search history
    await query(`INSERT INTO search_history (user_id, query, ticker) VALUES ($1, $2, $3)`,
      [userId, userQuery, ticker]);

    // High-score notification
    const scoreVal = resultState.scores?.overallScore;
    if (typeof scoreVal === 'number' && scoreVal >= 85) {
      await query(`INSERT INTO notifications (user_id, title, message) VALUES ($1, $2, $3)`,
        [userId, `Strong Rating: ${ticker}`,
         `${companyName} scored ${scoreVal}/100 (Grade ${resultState.grade}). Flagged as strong BUY.`]);
    }
    } catch (persistenceError: any) {
      console.warn(`Chat persistence skipped (${persistenceError?.code || persistenceError?.message || 'error'})`);
    }

    return res.status(200).json({
      id: reportId,
      ticker,
      companyName,
      mode: resolvedMode,
      // Pass through everything the frontend needs
      resolved_ticker: resultState.resolved_ticker || ticker,
      resolved_company: resultState.resolved_company || companyName,
      resolved_exchange: resultState.resolved_exchange ?? null,
      resolved_from: resultState.resolved_from ?? null,
      original_query: userQuery,
      sector_analysis: resultState.sector_analysis ?? null,
      company_data: resultState.company_data || {},
      query_intent: resultState.query_intent || {},
      // Flat fields for recommendation display
      final_verdict: resultState.final_verdict ?? null,
      verdict: resultState.final_verdict ?? null,
      confidence_score: resultState.confidence_score ?? null,
      executive_summary: resultState.executive_summary,
      why_buy: resultState.why_buy ?? null,
      why_avoid: resultState.why_avoid ?? null,
      grade: resultState.grade ?? null,
      scores: resultState.scores || {},
      overallScore: resultState.scores?.overallScore ?? null,
      sources: resultState.sources || [],
      comparison: resultState.comparison ?? null,
      report: JSON.parse(reportJson)
    });

  } catch (err: any) {
    console.error(`Chat analysis failed (${err?.response?.status || err?.code || 'error'})`);
    return res.status(200).json({
      original_query: userQuery,
      executive_summary: 'I dont have enough reliable data to answer this accurately.',
      company_data: {},
      sources: [],
      query_intent: { intent: 'UNKNOWN_OR_UNSUPPORTED', lite_mode: true, degraded: true }
    });
  }
});


// 6. Watchlist endpoints
router.get('/watchlist', async (req: Request, res: Response) => {
  const userId = req.headers['user-id'] as string || 'user_1';
  try {
    const dbRes = await query('SELECT * FROM watchlists WHERE user_id = $1 ORDER BY added_at DESC', [userId]);
    const rows = await Promise.all(dbRes.rows.map(async (item) => {
      try {
        const quote = await FinanceService.getWatchlistQuote(item.ticker);
        return { ...item, ...quote, company_name: quote.name };
      } catch (error: any) {
        console.warn(`Watchlist quote unavailable for ${item.ticker}: ${error.message}`);
        return { ...item, quote_error: true };
      }
    }));
    return res.status(200).json(rows);
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

router.post('/watchlist', async (req: Request, res: Response) => {
  const userId = req.headers['user-id'] as string || 'user_1';
  const { ticker, companyName } = req.body;
  if (!ticker) return res.status(400).json({ error: 'Ticker is required' });

  try {
    // Ensure the user exists in the users table to prevent Foreign Key violations
    await query(`
      INSERT INTO users (id, email, name)
      VALUES ($1, $2, $3)
      ON CONFLICT (id) DO NOTHING;
    `, [userId, `${userId}@finnmate.ai`, 'Active User']);

    const dbRes = await query(
      `INSERT INTO watchlists (user_id, ticker, company_name) 
       VALUES ($1, $2, $3) 
       ON CONFLICT (user_id, ticker) DO UPDATE SET company_name = EXCLUDED.company_name
       RETURNING *`, 
      [userId, ticker.toUpperCase(), companyName]
    );
    return res.status(200).json(dbRes.rows[0]);
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

router.delete('/watchlist/:ticker', async (req: Request, res: Response) => {
  const userId = req.headers['user-id'] as string || 'user_1';
  const ticker = req.params.ticker;
  try {
    await query('DELETE FROM watchlists WHERE user_id = $1 AND ticker = $2', [userId, ticker.toUpperCase()]);
    return res.status(200).json({ success: true });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// 7. Portfolio endpoints
router.get('/portfolio', async (req: Request, res: Response) => {
  const userId = req.headers['user-id'] as string || 'user_1';
  try {
    const dbRes = await query('SELECT * FROM portfolios WHERE user_id = $1 ORDER BY purchased_at DESC', [userId]);
    return res.status(200).json(dbRes.rows);
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

router.post('/portfolio', async (req: Request, res: Response) => {
  const userId = req.headers['user-id'] as string || 'user_1';
  const { ticker, companyName, shares, purchasePrice } = req.body;
  if (!ticker || !shares || !purchasePrice) return res.status(400).json({ error: 'Missing core portfolio values' });

  try {
    // Ensure the user exists in the users table to prevent Foreign Key violations
    await query(`
      INSERT INTO users (id, email, name)
      VALUES ($1, $2, $3)
      ON CONFLICT (id) DO NOTHING;
    `, [userId, `${userId}@finnmate.ai`, 'Active User']);

    const dbRes = await query(
      `INSERT INTO portfolios (user_id, ticker, company_name, shares, purchase_price) 
       VALUES ($1, $2, $3, $4, $5) RETURNING *`,
      [userId, ticker.toUpperCase(), companyName || ticker, shares, purchasePrice]
    );
    return res.status(200).json(dbRes.rows[0]);
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

router.delete('/portfolio/:id', async (req: Request, res: Response) => {
  const id = req.params.id;
  try {
    await query('DELETE FROM portfolios WHERE id = $1', [id]);
    return res.status(200).json({ success: true });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// 8. Alerts & notifications endpoints
router.get('/alerts', async (req: Request, res: Response) => {
  const userId = req.headers['user-id'] as string || 'user_1';
  try {
    const dbRes = await query('SELECT * FROM alerts WHERE user_id = $1 ORDER BY created_at DESC', [userId]);
    return res.status(200).json(dbRes.rows);
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

router.post('/alerts', async (req: Request, res: Response) => {
  const userId = req.headers['user-id'] as string || 'user_1';
  const { ticker, triggerType, threshold } = req.body;
  if (!ticker || !triggerType) return res.status(400).json({ error: 'Ticker and trigger type are required' });

  try {
    // Ensure the user exists in the users table to prevent Foreign Key violations
    await query(`
      INSERT INTO users (id, email, name)
      VALUES ($1, $2, $3)
      ON CONFLICT (id) DO NOTHING;
    `, [userId, `${userId}@finnmate.ai`, 'Active User']);

    const dbRes = await query(
      `INSERT INTO alerts (user_id, ticker, trigger_type, threshold) 
       VALUES ($1, $2, $3, $4) RETURNING *`,
      [userId, ticker.toUpperCase(), triggerType, threshold || null]
    );
    return res.status(200).json(dbRes.rows[0]);
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

router.get('/notifications', async (req: Request, res: Response) => {
  const userId = req.headers['user-id'] as string || 'user_1';
  try {
    const dbRes = await query('SELECT * FROM notifications WHERE user_id = $1 ORDER BY created_at DESC', [userId]);
    return res.status(200).json(dbRes.rows);
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// 9. Stock Screener endpoint
router.post('/screener', async (req: Request, res: Response) => {
  const { queryText, metric, threshold, direction } = req.body;
  try {
    // Delegate screener analysis to Python AI service if running
    const response = await axios.post(`${PYTHON_SERVICE_URL}/api/analysis/screener`, {
      queryText, metric, threshold, direction
    }, { timeout: 8000 });
    return res.status(200).json(response.data);
  } catch (err) {
    // Fallback local Express screener mock
    const stocks = [
      { ticker: 'TCS.NS', name: 'TCS', sector: 'Technology', pe: 28.5, roe: 42.7, growth: 8.33, dividend: 2.9 },
      { ticker: 'INFY.NS', name: 'Infosys', sector: 'Technology', pe: 24.8, roe: 30.85, growth: 9.8, dividend: 2.4 },
      { ticker: 'WIPRO.NS', name: 'Wipro', sector: 'Technology', pe: 21.2, roe: 19.17, growth: 3.37, dividend: 0.2 },
      { ticker: 'RELIANCE.NS', name: 'Reliance', sector: 'Conglomerate', pe: 26.4, roe: 7.74, growth: 10.77, dividend: 0.35 },
      { ticker: 'AAPL', name: 'Apple', sector: 'Technology', pe: 31.8, roe: 115.8, growth: 6.13, dividend: 0.52 },
      { ticker: 'MSFT', name: 'Microsoft', sector: 'Technology', pe: 35.2, roe: 33.4, growth: 15.05, dividend: 0.72 }
    ];

    let filtered = stocks;
    if (metric && threshold) {
      const limit = Number(threshold);
      filtered = stocks.filter((s: any) => {
        const val = s[metric];
        if (val === undefined) return false;
        return direction === 'above' ? val > limit : val < limit;
      });
    } else if (queryText) {
      const queryLower = queryText.toLowerCase();
      if (queryLower.includes('roe above') || queryLower.includes('roe >')) {
        filtered = stocks.filter(s => s.roe > 20);
      } else if (queryLower.includes('undervalued') || queryLower.includes('low pe')) {
        filtered = stocks.filter(s => s.pe < 25);
      } else if (queryLower.includes('it') || queryLower.includes('technology')) {
        filtered = stocks.filter(s => s.sector === 'Technology');
      }
    }

    return res.status(200).json({
      results: filtered,
      explanation: `Discovered ${filtered.length} securities matching criteria.`
    });
  }
});

export default router;
