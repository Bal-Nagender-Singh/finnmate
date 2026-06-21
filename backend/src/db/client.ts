import { Pool } from 'pg';
import * as dotenv from 'dotenv';
import fs from 'fs';
dotenv.config();

const connectionString = process.env.DATABASE_URL;
let pool: Pool | null = null;
let useMock = false;

// In-Memory Database Store Mock
const inMemoryDB: {
  users: any[];
  watchlists: any[];
  portfolios: any[];
  saved_reports: any[];
  documents: any[];
  alerts: any[];
  notifications: any[];
  search_history: any[];
  company_snapshots: any[];
  analysis_versions: any[];
  agent_memories: any[];
} = {
  users: [
    { id: 'user_1', email: 'investor@finnmate.ai', name: 'Elite Investor' }
  ],
  watchlists: [
    { id: 1, user_id: 'user_1', ticker: 'AAPL', company_name: 'Apple Inc.' },
    { id: 2, user_id: 'user_1', ticker: 'TCS.NS', company_name: 'Tata Consultancy Services' },
    { id: 3, user_id: 'user_1', ticker: 'RELIANCE.NS', company_name: 'Reliance Industries' }
  ],
  portfolios: [
    { id: 1, user_id: 'user_1', ticker: 'MSFT', company_name: 'Microsoft Corp', shares: 10, purchase_price: 400.00 },
    { id: 2, user_id: 'user_1', ticker: 'INFY.NS', company_name: 'Infosys Ltd', shares: 50, purchase_price: 1500.00 }
  ],
  saved_reports: [],
  documents: [],
  alerts: [
    { id: 1, user_id: 'user_1', ticker: 'AAPL', trigger_type: 'price_movement', threshold: 200, is_active: true }
  ],
  notifications: [
    { id: 1, user_id: 'user_1', title: 'Welcome to Finnmate', message: 'Your Virtual Equity Research firm is active.', is_read: false, created_at: new Date() }
  ],
  search_history: [
    { id: 1, user_id: 'user_1', query: 'AAPL', ticker: 'AAPL', searched_at: new Date() }
  ],
  company_snapshots: [],
  analysis_versions: [],
  agent_memories: []
};

if (connectionString) {
  try {
    pool = new Pool({
      connectionString,
      max: 10,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 15000,
    });
    // Test connection and auto-initialize tables
    pool.query('SELECT NOW()')
      .then(async () => {
        try {
          const schemaSql = fs.readFileSync(new URL('./schema.sql', import.meta.url), 'utf8');
          await pool!.query(schemaSql);
          console.log('✓ Database schema verified/initialized successfully.');
        } catch (schemaErr: any) {
          console.warn('⚠️ Neon/PostgreSQL schema initialization failed. Error:', schemaErr.message);
        }
      })
      .catch((err) => {
        console.warn('⚠️ Neon/PostgreSQL connection failed. Using in-memory fallback database. Error:', err.message);
        useMock = true;
      });
  } catch (err: any) {
    console.warn('⚠️ Failed to initialize PostgreSQL Pool. Using in-memory fallback.', err.message);
    useMock = true;
  }
} else {
  console.log('ℹ️ No DATABASE_URL specified. Initializing in-memory fallback database.');
  useMock = true;
}

export async function query(text: string, params: any[] = []): Promise<{ rows: any[]; rowCount: number }> {
  if (!useMock && pool) {
    try {
      const res = await pool.query(text, params);
      return { rows: res.rows, rowCount: res.rowCount || 0 };
    } catch (err: any) {
      console.error('Database query error, switching to in-memory fallback:', err.message);
      useMock = true;
    }
  }

  // Simple in-memory SQL simulator for typical queries
  const lowerText = text.toLowerCase().trim();
  
  if (lowerText.startsWith('select')) {
    if (lowerText.includes('from users')) {
      return { rows: inMemoryDB.users, rowCount: inMemoryDB.users.length };
    }
    if (lowerText.includes('from watchlists')) {
      const uId = params[0] || 'user_1';
      const rows = inMemoryDB.watchlists.filter(w => w.user_id === uId);
      return { rows, rowCount: rows.length };
    }
    if (lowerText.includes('from portfolios')) {
      const uId = params[0] || 'user_1';
      const rows = inMemoryDB.portfolios.filter(p => p.user_id === uId);
      return { rows, rowCount: rows.length };
    }
    if (lowerText.includes('from saved_reports')) {
      let rows = inMemoryDB.saved_reports;
      if (params.length > 0) {
        // filter by user_id
        rows = rows.filter(r => r.user_id === params[0]);
      }
      return { rows, rowCount: rows.length };
    }
    if (lowerText.includes('from alerts')) {
      const uId = params[0] || 'user_1';
      const rows = inMemoryDB.alerts.filter(a => a.user_id === uId);
      return { rows, rowCount: rows.length };
    }
    if (lowerText.includes('from notifications')) {
      const uId = params[0] || 'user_1';
      const rows = inMemoryDB.notifications.filter(n => n.user_id === uId).sort((a,b) => b.id - a.id);
      return { rows, rowCount: rows.length };
    }
    if (lowerText.includes('from company_snapshots')) {
      const ticker = params[0];
      const rows = inMemoryDB.company_snapshots.filter(s => s.ticker === ticker);
      return { rows, rowCount: rows.length };
    }
    if (lowerText.includes('from agent_memories')) {
      const ticker = params[0];
      const rows = inMemoryDB.agent_memories.filter(m => m.ticker === ticker);
      return { rows, rowCount: rows.length };
    }
    if (lowerText.includes('from analysis_versions')) {
      const ticker = params[0];
      const rows = inMemoryDB.analysis_versions.filter(v => v.ticker === ticker);
      return { rows, rowCount: rows.length };
    }
    return { rows: [], rowCount: 0 };
  }

  if (lowerText.startsWith('insert')) {
    if (lowerText.includes('into watchlists')) {
      // params: [user_id, ticker, company_name]
      const [userId, ticker, companyName] = params;
      const exists = inMemoryDB.watchlists.find(w => w.user_id === userId && w.ticker === ticker);
      if (!exists) {
        const newW = { id: inMemoryDB.watchlists.length + 1, user_id: userId, ticker, company_name: companyName || ticker };
        inMemoryDB.watchlists.push(newW);
        return { rows: [newW], rowCount: 1 };
      }
      return { rows: [exists], rowCount: 1 };
    }
    if (lowerText.includes('into portfolios')) {
      // params: [user_id, ticker, company_name, shares, purchase_price]
      const [userId, ticker, companyName, shares, purchasePrice] = params;
      const newP = { id: inMemoryDB.portfolios.length + 1, user_id: userId, ticker, company_name: companyName || ticker, shares: Number(shares), purchase_price: Number(purchasePrice) };
      inMemoryDB.portfolios.push(newP);
      return { rows: [newP], rowCount: 1 };
    }
    if (lowerText.includes('into saved_reports')) {
      // params: [user_id, ticker, company_name, report_json, report_pdf_url, overall_score, recommendation]
      const [userId, ticker, companyName, reportJson, reportPdfUrl, overallScore, recommendation] = params;
      const newR = {
        id: inMemoryDB.saved_reports.length + 1,
        user_id: userId,
        ticker,
        company_name: companyName,
        report_json: typeof reportJson === 'string' ? JSON.parse(reportJson) : reportJson,
        report_pdf_url: reportPdfUrl,
        overall_score: Number(overallScore),
        recommendation,
        created_at: new Date()
      };
      inMemoryDB.saved_reports.push(newR);
      
      // Also write to snapshot and version history
      const newS = {
        id: inMemoryDB.company_snapshots.length + 1,
        ticker,
        snapshot_date: new Date(),
        metrics: newR.report_json,
        overall_score: newR.overall_score,
        recommendation: newR.recommendation
      };
      inMemoryDB.company_snapshots.push(newS);

      const scoreDiff = 0; // standard initial
      const newV = {
        id: inMemoryDB.analysis_versions.length + 1,
        ticker,
        user_id: userId,
        report_id: newR.id,
        score_change: scoreDiff,
        reasoning: 'Initial report generation via 18-agent LangGraph platform.',
        created_at: new Date()
      };
      inMemoryDB.analysis_versions.push(newV);

      return { rows: [newR], rowCount: 1 };
    }
    if (lowerText.includes('into alerts')) {
      const [userId, ticker, triggerType, threshold] = params;
      const newA = { id: inMemoryDB.alerts.length + 1, user_id: userId, ticker, trigger_type: triggerType, threshold, is_active: true };
      inMemoryDB.alerts.push(newA);
      return { rows: [newA], rowCount: 1 };
    }
    if (lowerText.includes('into notifications')) {
      const [userId, title, message] = params;
      const newN = { id: inMemoryDB.notifications.length + 1, user_id: userId, title, message, is_read: false, created_at: new Date() };
      inMemoryDB.notifications.push(newN);
      return { rows: [newN], rowCount: 1 };
    }
    if (lowerText.includes('into search_history')) {
      const [userId, queryVal, ticker] = params;
      const newS = { id: inMemoryDB.search_history.length + 1, user_id: userId, query: queryVal, ticker, searched_at: new Date() };
      inMemoryDB.search_history.push(newS);
      return { rows: [newS], rowCount: 1 };
    }
    if (lowerText.includes('into agent_memories')) {
      const [ticker, agentName, memoryKey, memoryValue] = params;
      const newM = { id: inMemoryDB.agent_memories.length + 1, ticker, agent_name: agentName, memory_key: memoryKey, memory_value: memoryValue, updated_at: new Date() };
      inMemoryDB.agent_memories.push(newM);
      return { rows: [newM], rowCount: 1 };
    }
  }

  if (lowerText.startsWith('delete')) {
    if (lowerText.includes('from watchlists')) {
      const [userId, ticker] = params;
      inMemoryDB.watchlists = inMemoryDB.watchlists.filter(w => !(w.user_id === userId && w.ticker === ticker));
      return { rows: [], rowCount: 1 };
    }
    if (lowerText.includes('from portfolios')) {
      const id = params[0];
      inMemoryDB.portfolios = inMemoryDB.portfolios.filter(p => p.id !== id);
      return { rows: [], rowCount: 1 };
    }
  }

  return { rows: [], rowCount: 0 };
}

export function isFallback(): boolean {
  return useMock;
}
