import yahooFinance from 'yahoo-finance2';

export interface FinancialYearlyData {
  year: number;
  revenue: number;
  costOfRevenue: number;
  grossProfit: number;
  operatingIncome: number;
  netIncome: number;
  totalAssets: number;
  totalLiabilities: number;
  totalDebt: number;
  cashAndEquivalents: number;
  operatingCashFlow: number;
  capitalExpenditure: number;
  freeCashFlow: number;
  // Computed values
  operatingMargin: number; // percentage
  netMargin: number; // percentage
  roe: number; // percentage
  roce: number; // percentage
  debtToEquity: number;
  revenueGrowth?: number; // percentage
  netIncomeGrowth?: number; // percentage
}

export interface CompanyMetrics {
  ticker: string;
  name: string;
  currency: string;
  price: number;
  change: number;
  changePercent: number;
  marketCap: number;
  sector: string;
  industry: string;
  description: string;
  peRatio: number;
  pegRatio: number;
  pbRatio: number;
  evToEbitda: number;
  targetPrice: number;
  beta: number;
  dividendYield: number;
  historicalData: { date: string; close: number }[];
  financials: FinancialYearlyData[];
  peers: string[];
}

export interface WatchlistQuote {
  ticker: string;
  name: string;
  currency: string;
  price: number;
  change: number;
  changePercent: number;
  peRatio: number | null;
  marketCap: number | null;
  fiftyTwoWeekHigh: number | null;
  fiftyTwoWeekLow: number | null;
  sector: string | null;
  industry: string | null;
  marketState: string | null;
  asOf: string;
}

// Generate realistic mock company database for demo
const MOCK_COMPANIES: Record<string, Partial<CompanyMetrics>> = {
  'RELIANCE.NS': {
    name: 'Reliance Industries Limited',
    currency: 'INR',
    sector: 'Conglomerate',
    industry: 'Oil & Gas, Retail, Telecom',
    description: 'Reliance Industries Limited is an Indian multinational conglomerate company, headquartered in Mumbai. It has diverse businesses including energy, petrochemicals, natural gas, retail, telecommunications, mass media, and textiles.',
    peRatio: 26.4,
    pegRatio: 1.8,
    pbRatio: 2.1,
    evToEbitda: 14.2,
    targetPrice: 3200,
    beta: 1.15,
    dividendYield: 0.35,
    peers: ['ONGC.NS', 'IOC.NS', 'BPCL.NS', 'ADANIENT.NS'],
    financials: [
      { year: 2023, revenue: 8900000, costOfRevenue: 5900000, grossProfit: 3000000, operatingIncome: 1100000, netIncome: 670000, totalAssets: 17000000, totalLiabilities: 8500000, totalDebt: 3100000, cashAndEquivalents: 950000, operatingCashFlow: 1200000, capitalExpenditure: 900000, freeCashFlow: 300000, operatingMargin: 12.36, netMargin: 7.53, roe: 7.88, roce: 8.5, debtToEquity: 0.36 },
      { year: 2024, revenue: 9750000, costOfRevenue: 6400000, grossProfit: 3350000, operatingIncome: 1280000, netIncome: 735000, totalAssets: 18200000, totalLiabilities: 8900000, totalDebt: 2900000, cashAndEquivalents: 1100000, operatingCashFlow: 1420000, capitalExpenditure: 850000, freeCashFlow: 570000, operatingMargin: 13.13, netMargin: 7.54, roe: 7.9, roce: 9.2, debtToEquity: 0.31, revenueGrowth: 9.55, netIncomeGrowth: 9.7 },
      { year: 2025, revenue: 10800000, costOfRevenue: 6950000, grossProfit: 3850000, operatingIncome: 1480000, netIncome: 820000, totalAssets: 19800000, totalLiabilities: 9200000, totalDebt: 2750000, cashAndEquivalents: 1400000, operatingCashFlow: 1700000, capitalExpenditure: 750000, freeCashFlow: 950000, operatingMargin: 13.70, netMargin: 7.59, roe: 7.74, roce: 10.3, debtToEquity: 0.26, revenueGrowth: 10.77, netIncomeGrowth: 11.56 }
    ]
  },
  'TCS.NS': {
    name: 'Tata Consultancy Services Limited',
    currency: 'INR',
    sector: 'Technology',
    industry: 'IT Services & Consulting',
    description: 'Tata Consultancy Services Limited is an Indian multinational information technology services and consulting company headquartered in Mumbai. It is a part of the Tata Group and operates in 150 locations across 46 countries.',
    peRatio: 28.5,
    pegRatio: 2.1,
    pbRatio: 12.4,
    evToEbitda: 20.1,
    targetPrice: 4500,
    beta: 0.82,
    dividendYield: 2.9,
    peers: ['INFY.NS', 'HCLTECH.NS', 'WIPRO.NS', 'TECHM.NS'],
    financials: [
      { year: 2023, revenue: 2250000, costOfRevenue: 1340000, grossProfit: 910000, operatingIncome: 540000, netIncome: 421000, totalAssets: 1420000, totalLiabilities: 450000, totalDebt: 80000, cashAndEquivalents: 210000, operatingCashFlow: 410000, capitalExpenditure: 35000, freeCashFlow: 375000, operatingMargin: 24.0, netMargin: 18.71, roe: 43.4, roce: 48.2, debtToEquity: 0.08 },
      { year: 2024, revenue: 2400000, costOfRevenue: 1420000, grossProfit: 980000, operatingIncome: 580000, netIncome: 460000, totalAssets: 1510000, totalLiabilities: 480000, totalDebt: 70000, cashAndEquivalents: 230000, operatingCashFlow: 450000, capitalExpenditure: 32000, freeCashFlow: 418000, operatingMargin: 24.17, netMargin: 19.17, roe: 44.6, roce: 50.1, debtToEquity: 0.07, revenueGrowth: 6.67, netIncomeGrowth: 9.26 },
      { year: 2025, revenue: 2600000, costOfRevenue: 1520000, grossProfit: 1080000, operatingIncome: 630000, netIncome: 500000, totalAssets: 1680000, totalLiabilities: 510000, totalDebt: 60000, cashAndEquivalents: 320000, operatingCashFlow: 510000, capitalExpenditure: 30000, freeCashFlow: 480000, operatingMargin: 24.23, netMargin: 19.23, roe: 42.7, roce: 49.8, debtToEquity: 0.05, revenueGrowth: 8.33, netIncomeGrowth: 8.70 }
    ]
  },
  'INFY.NS': {
    name: 'Infosys Limited',
    currency: 'INR',
    sector: 'Technology',
    industry: 'IT Services & Consulting',
    description: 'Infosys Limited is an Indian multinational information technology company that provides business consulting, information technology and outsourcing services. The company was founded in Pune and is headquartered in Bangalore.',
    peRatio: 24.8,
    pegRatio: 1.9,
    pbRatio: 7.8,
    evToEbitda: 17.5,
    targetPrice: 1850,
    beta: 0.95,
    dividendYield: 2.4,
    peers: ['TCS.NS', 'HCLTECH.NS', 'WIPRO.NS', 'TECHM.NS'],
    financials: [
      { year: 2023, revenue: 1460000, costOfRevenue: 930000, grossProfit: 530000, operatingIncome: 300000, netIncome: 240000, totalAssets: 1120000, totalLiabilities: 380000, totalDebt: 60000, cashAndEquivalents: 150000, operatingCashFlow: 230000, capitalExpenditure: 25000, freeCashFlow: 205000, operatingMargin: 20.55, netMargin: 16.44, roe: 32.4, roce: 36.8, debtToEquity: 0.08 },
      { year: 2024, revenue: 1530000, costOfRevenue: 980000, grossProfit: 550000, operatingIncome: 310000, netIncome: 262000, totalAssets: 1210000, totalLiabilities: 390000, totalDebt: 55000, cashAndEquivalents: 170000, operatingCashFlow: 260000, capitalExpenditure: 22000, freeCashFlow: 238000, operatingMargin: 20.26, netMargin: 17.12, roe: 31.95, roce: 37.1, debtToEquity: 0.07, revenueGrowth: 4.79, netIncomeGrowth: 9.17 },
      { year: 2025, revenue: 1680000, costOfRevenue: 1060000, grossProfit: 620000, operatingIncome: 345000, netIncome: 290000, totalAssets: 1350000, totalLiabilities: 410000, totalDebt: 50000, cashAndEquivalents: 240000, operatingCashFlow: 290000, capitalExpenditure: 20000, freeCashFlow: 270000, operatingMargin: 20.54, netMargin: 17.26, roe: 30.85, roce: 36.2, debtToEquity: 0.05, revenueGrowth: 9.8, netIncomeGrowth: 10.69 }
    ]
  },
  'WIPRO.NS': {
    name: 'Wipro Limited',
    currency: 'INR',
    sector: 'Technology',
    industry: 'IT Services & Consulting',
    description: 'Wipro Limited is an Indian multinational provider of information technology, consulting, and business process services. Headquartered in Bangalore, it is one of the leading global IT services companies.',
    peRatio: 21.2,
    pegRatio: 2.8,
    pbRatio: 3.5,
    evToEbitda: 13.8,
    targetPrice: 510,
    beta: 1.02,
    dividendYield: 0.2,
    peers: ['TCS.NS', 'INFY.NS', 'HCLTECH.NS', 'TECHM.NS'],
    financials: [
      { year: 2023, revenue: 900000, costOfRevenue: 620000, grossProfit: 280000, operatingIncome: 138000, netIncome: 113000, totalAssets: 890000, totalLiabilities: 310000, totalDebt: 150000, cashAndEquivalents: 95000, operatingCashFlow: 120000, capitalExpenditure: 18000, freeCashFlow: 102000, operatingMargin: 15.33, netMargin: 12.56, roe: 19.48, roce: 18.2, debtToEquity: 0.26 },
      { year: 2024, revenue: 890000, costOfRevenue: 625000, grossProfit: 265000, operatingIncome: 130000, netIncome: 110000, totalAssets: 910000, totalLiabilities: 325000, totalDebt: 160000, cashAndEquivalents: 85000, operatingCashFlow: 110000, capitalExpenditure: 15000, freeCashFlow: 95000, operatingMargin: 14.61, netMargin: 12.36, roe: 18.8, roce: 17.5, debtToEquity: 0.27, revenueGrowth: -1.11, netIncomeGrowth: -2.65 },
      { year: 2025, revenue: 920000, costOfRevenue: 635000, grossProfit: 285000, operatingIncome: 139000, netIncome: 116000, totalAssets: 940000, totalLiabilities: 335000, totalDebt: 140000, cashAndEquivalents: 110000, operatingCashFlow: 135000, capitalExpenditure: 14000, freeCashFlow: 121000, operatingMargin: 15.11, netMargin: 12.61, roe: 19.17, roce: 18.9, debtToEquity: 0.23, revenueGrowth: 3.37, netIncomeGrowth: 5.45 }
    ]
  },
  'AAPL': {
    name: 'Apple Inc.',
    currency: 'USD',
    sector: 'Technology',
    industry: 'Consumer Electronics',
    description: 'Apple Inc. is an American multinational technology company headquartered in Cupertino, California. Apple is the largest technology company by revenue and, as of June 2024, the worlds most valuable company by market capitalization.',
    peRatio: 31.8,
    pegRatio: 2.4,
    pbRatio: 42.5,
    evToEbitda: 23.4,
    targetPrice: 220,
    beta: 1.12,
    dividendYield: 0.52,
    peers: ['MSFT', 'GOOGL', 'AMZN', 'META'],
    financials: [
      { year: 2023, revenue: 383285, costOfRevenue: 214137, grossProfit: 169148, operatingIncome: 114301, netIncome: 96995, totalAssets: 352583, totalLiabilities: 290437, totalDebt: 111088, cashAndEquivalents: 29965, operatingCashFlow: 110543, capitalExpenditure: 10959, freeCashFlow: 99584, operatingMargin: 29.82, netMargin: 25.31, roe: 156.08, roce: 42.6, debtToEquity: 1.79 },
      { year: 2024, revenue: 391035, costOfRevenue: 216200, grossProfit: 174835, operatingIncome: 119500, netIncome: 101200, totalAssets: 360000, totalLiabilities: 285000, totalDebt: 104000, cashAndEquivalents: 32000, operatingCashFlow: 118000, capitalExpenditure: 10500, freeCashFlow: 107500, operatingMargin: 30.56, netMargin: 25.88, roe: 134.9, roce: 44.2, debtToEquity: 1.39, revenueGrowth: 2.02, netIncomeGrowth: 4.33 },
      { year: 2025, revenue: 415000, costOfRevenue: 224000, grossProfit: 191000, operatingIncome: 129000, netIncome: 110000, totalAssets: 375000, totalLiabilities: 280000, totalDebt: 98000, cashAndEquivalents: 45000, operatingCashFlow: 128000, capitalExpenditure: 9800, freeCashFlow: 118200, operatingMargin: 31.08, netMargin: 26.51, roe: 115.8, roce: 46.1, debtToEquity: 1.03, revenueGrowth: 6.13, netIncomeGrowth: 8.70 }
    ]
  },
  'MSFT': {
    name: 'Microsoft Corporation',
    currency: 'USD',
    sector: 'Technology',
    industry: 'Software - Infrastructure',
    description: 'Microsoft Corporation is an American multinational technology corporation headquartered in Redmond, Washington. Microsofts best-known software products are the Windows line of operating systems, the Microsoft 365 suite, and the Edge web browser.',
    peRatio: 35.2,
    pegRatio: 2.2,
    pbRatio: 12.8,
    evToEbitda: 25.4,
    targetPrice: 480,
    beta: 0.90,
    dividendYield: 0.72,
    peers: ['AAPL', 'GOOGL', 'AMZN', 'META'],
    financials: [
      { year: 2023, revenue: 211915, costOfRevenue: 65863, grossProfit: 146052, operatingIncome: 88523, netIncome: 72361, totalAssets: 411976, totalLiabilities: 205749, totalDebt: 59965, cashAndEquivalents: 34700, operatingCashFlow: 87582, capitalExpenditure: 28107, freeCashFlow: 59475, operatingMargin: 41.77, netMargin: 34.15, roe: 35.09, roce: 28.5, debtToEquity: 0.29 },
      { year: 2024, revenue: 245120, costOfRevenue: 72100, grossProfit: 173020, operatingIncome: 109000, netIncome: 88100, totalAssets: 470000, totalLiabilities: 215000, totalDebt: 55000, cashAndEquivalents: 38000, operatingCashFlow: 110000, capitalExpenditure: 35000, freeCashFlow: 75000, operatingMargin: 44.47, netMargin: 35.94, roe: 34.5, roce: 31.2, debtToEquity: 0.22, revenueGrowth: 15.67, netIncomeGrowth: 21.75 },
      { year: 2025, revenue: 282000, costOfRevenue: 81000, grossProfit: 201000, operatingIncome: 128000, netIncome: 102000, totalAssets: 530000, totalLiabilities: 225000, totalDebt: 50000, cashAndEquivalents: 55000, operatingCashFlow: 132000, capitalExpenditure: 42000, freeCashFlow: 90000, operatingMargin: 45.39, netMargin: 36.17, roe: 33.4, roce: 33.8, debtToEquity: 0.16, revenueGrowth: 15.05, netIncomeGrowth: 15.78 }
    ]
  }
};

export class FinanceService {
  static async getWatchlistQuote(tickerInput: string): Promise<WatchlistQuote> {
    const cleanTicker = tickerInput.trim().toUpperCase();
    const aliases: Record<string, string> = {
      RELIANCE: 'RELIANCE.NS',
      TCS: 'TCS.NS',
      INFY: 'INFY.NS',
      INFOSYS: 'INFY.NS',
      WIPRO: 'WIPRO.NS'
    };
    const resolvedTicker = aliases[cleanTicker] || cleanTicker;
    const yf = yahooFinance as any;

    const [quote, profile] = await Promise.all([
      yf.quote(resolvedTicker),
      yf.quoteSummary(resolvedTicker, { modules: ['assetProfile'] }).catch(() => null)
    ]);

    if (!quote || typeof quote.regularMarketPrice !== 'number') {
      throw new Error(`No current quote available for ${resolvedTicker}`);
    }

    const marketTime = quote.regularMarketTime;
    const asOf = marketTime instanceof Date
      ? marketTime.toISOString()
      : new Date(marketTime || Date.now()).toISOString();

    return {
      ticker: resolvedTicker,
      name: quote.longName || quote.shortName || resolvedTicker,
      currency: quote.currency || (resolvedTicker.endsWith('.NS') ? 'INR' : 'USD'),
      price: quote.regularMarketPrice,
      change: quote.regularMarketChange || 0,
      changePercent: quote.regularMarketChangePercent || 0,
      peRatio: typeof quote.trailingPE === 'number' ? quote.trailingPE : null,
      marketCap: typeof quote.marketCap === 'number' ? quote.marketCap : null,
      fiftyTwoWeekHigh: typeof quote.fiftyTwoWeekHigh === 'number' ? quote.fiftyTwoWeekHigh : null,
      fiftyTwoWeekLow: typeof quote.fiftyTwoWeekLow === 'number' ? quote.fiftyTwoWeekLow : null,
      sector: profile?.assetProfile?.sector || null,
      industry: profile?.assetProfile?.industry || null,
      marketState: quote.marketState || null,
      asOf
    };
  }

  static async getCompanyData(tickerInput: string): Promise<CompanyMetrics> {
    const cleanTicker = tickerInput.trim().toUpperCase();
    
    // Check if we suffix for Indian market or standard Yahoo search
    let resolvedTicker = cleanTicker;
    
    // Auto-resolve common queries like "Reliance" or "Reliance Industries"
    if (resolvedTicker === 'RELIANCE' || resolvedTicker === 'RELIANCE INDUSTRIES') {
      resolvedTicker = 'RELIANCE.NS';
    } else if (resolvedTicker === 'TCS' || resolvedTicker === 'TATA CONSULTANCY SERVICES') {
      resolvedTicker = 'TCS.NS';
    } else if (resolvedTicker === 'INFOSYS' || resolvedTicker === 'INFY') {
      resolvedTicker = 'INFY.NS';
    } else if (resolvedTicker === 'WIPRO') {
      resolvedTicker = 'WIPRO.NS';
    }
    
    console.log(`🔍 FinanceService: Fetching data for ticker: ${resolvedTicker}`);
    
    try {
      // 1. Try to fetch live quote and history from yahooFinance
      const yf = yahooFinance as any;
      const quote = await yf.quote(resolvedTicker);
      const summaryDetail = await yf.quoteSummary(resolvedTicker, {
        modules: ['summaryDetail', 'financialData', 'defaultKeyStatistics']
      }).catch(() => null);

      // Fetch 1-year historical Close prices
      const today = new Date();
      const oneYearAgo = new Date();
      oneYearAgo.setFullYear(today.getFullYear() - 1);
      
      const chartResult = await yf.chart(resolvedTicker, {
        period1: oneYearAgo,
        period2: today,
        interval: '1d'
      }).catch(() => null);

      const historicalData = chartResult?.quotes?.map((q: any) => ({
        date: q.date instanceof Date ? q.date.toISOString().split('T')[0] : String(q.date),
        close: q.close || q.adjclose || 0
      })).filter((q: any) => q.close > 0) || [];

      // If we got valid quotes from Yahoo Finance, map it!
      if (quote && quote.regularMarketPrice) {
        const isIndian = resolvedTicker.endsWith('.NS') || resolvedTicker.endsWith('.BO');
        const currency = isIndian ? 'INR' : (quote.currency || 'USD');
        const price = quote.regularMarketPrice;
        const change = quote.regularMarketChange || 0;
        const changePercent = quote.regularMarketChangePercent || 0;
        const marketCap = quote.marketCap || 1000000000;
        
        // Find if we have static templates to inject financials or generate dynamically
        const template = MOCK_COMPANIES[resolvedTicker] || MOCK_COMPANIES[resolvedTicker + '.NS'] || {};
        
        // Dynamic financial generator for custom tickers
        const baseRevenue = marketCap * 0.15;
        const baseNetIncome = baseRevenue * 0.12;
        const defaultFinancials: FinancialYearlyData[] = template.financials || [
          { year: 2023, revenue: baseRevenue * 0.85, costOfRevenue: baseRevenue * 0.55, grossProfit: baseRevenue * 0.30, operatingIncome: baseRevenue * 0.18, netIncome: baseNetIncome * 0.82, totalAssets: marketCap * 0.6, totalLiabilities: marketCap * 0.3, totalDebt: marketCap * 0.15, cashAndEquivalents: marketCap * 0.08, operatingCashFlow: baseNetIncome * 1.1, capitalExpenditure: baseNetIncome * 0.4, freeCashFlow: baseNetIncome * 0.7, operatingMargin: 18, netMargin: 12, roe: 15, roce: 16, debtToEquity: 0.5 },
          { year: 2024, revenue: baseRevenue * 0.92, costOfRevenue: baseRevenue * 0.59, grossProfit: baseRevenue * 0.33, operatingIncome: baseRevenue * 0.20, netIncome: baseNetIncome * 0.90, totalAssets: marketCap * 0.65, totalLiabilities: marketCap * 0.31, totalDebt: marketCap * 0.13, cashAndEquivalents: marketCap * 0.10, operatingCashFlow: baseNetIncome * 1.2, capitalExpenditure: baseNetIncome * 0.35, freeCashFlow: baseNetIncome * 0.85, operatingMargin: 19.5, netMargin: 13.1, roe: 16.5, roce: 18.2, debtToEquity: 0.4, revenueGrowth: 8.24, netIncomeGrowth: 9.75 },
          { year: 2025, revenue: baseRevenue, costOfRevenue: baseRevenue * 0.63, grossProfit: baseRevenue * 0.37, operatingIncome: baseRevenue * 0.22, netIncome: baseNetIncome, totalAssets: marketCap * 0.7, totalLiabilities: marketCap * 0.32, totalDebt: marketCap * 0.11, cashAndEquivalents: marketCap * 0.12, operatingCashFlow: baseNetIncome * 1.3, capitalExpenditure: baseNetIncome * 0.32, freeCashFlow: baseNetIncome * 0.98, operatingMargin: 20.2, netMargin: 13.8, roe: 17.8, roce: 19.5, debtToEquity: 0.31, revenueGrowth: 8.69, netIncomeGrowth: 11.11 }
        ];

        return {
          ticker: resolvedTicker,
          name: quote.longName || quote.shortName || resolvedTicker,
          currency,
          price,
          change,
          changePercent,
          marketCap,
          sector: quote.sector || template.sector || 'Financial Markets',
          industry: quote.industry || template.industry || 'Capital Equities',
          description: template.description || `${quote.longName || resolvedTicker} is a publicly traded enterprise on the global stock market.`,
          peRatio: quote.trailingPE || template.peRatio || 22.5,
          pegRatio: summaryDetail?.defaultKeyStatistics?.pegRatio || template.pegRatio || 1.5,
          pbRatio: quote.priceToBook || template.pbRatio || 2.8,
          evToEbitda: summaryDetail?.summaryDetail?.enterpriseToEbitda || template.evToEbitda || 12.4,
          targetPrice: quote.fiftyTwoWeekHigh || template.targetPrice || (price * 1.15),
          beta: quote.beta || template.beta || 1.0,
          dividendYield: quote.dividendYield || template.dividendYield || 1.2,
          historicalData: historicalData.length > 0 ? historicalData : this.generateHistoricalMock(price),
          financials: defaultFinancials,
          peers: template.peers || this.generateDefaultPeers(resolvedTicker, isIndian)
        };
      }
    } catch (err) {
      console.warn(`⚠️ Yahoo Finance API failed for ${resolvedTicker}, falling back to static database.`);
    }

    // 2. Mock Fallback Database
    const matchedTicker = Object.keys(MOCK_COMPANIES).find(
      key => key.startsWith(resolvedTicker) || resolvedTicker.startsWith(key)
    );

    const baseTemplate = matchedTicker ? MOCK_COMPANIES[matchedTicker] : null;
    
    // Construct dynamic stats for other symbols
    const isIndian = resolvedTicker.endsWith('.NS') || resolvedTicker.endsWith('.BO') || resolvedTicker.includes('TCS') || resolvedTicker.includes('RELIANCE') || resolvedTicker.includes('INFY');
    const currency = isIndian ? 'INR' : 'USD';
    const price = isIndian ? 2450.00 : 185.50;
    const change = isIndian ? 12.50 : 1.45;
    const changePercent = isIndian ? 0.51 : 0.79;
    const marketCap = isIndian ? 12000000000000 : 2850000000000;
    
    const finalData: CompanyMetrics = {
      ticker: resolvedTicker,
      name: baseTemplate?.name || `${resolvedTicker} Corporate Holdings`,
      currency,
      price,
      change,
      changePercent,
      marketCap,
      sector: baseTemplate?.sector || 'Diversified Commercials',
      industry: baseTemplate?.industry || 'Industrial Operations',
      description: baseTemplate?.description || `${resolvedTicker} is analyzed using our local vector models and financial datasets.`,
      peRatio: baseTemplate?.peRatio || 19.8,
      pegRatio: baseTemplate?.pegRatio || 1.4,
      pbRatio: baseTemplate?.pbRatio || 2.5,
      evToEbitda: baseTemplate?.evToEbitda || 11.2,
      targetPrice: baseTemplate?.targetPrice || (price * 1.18),
      beta: baseTemplate?.beta || 1.05,
      dividendYield: baseTemplate?.dividendYield || 1.5,
      historicalData: this.generateHistoricalMock(price),
      financials: (baseTemplate?.financials as FinancialYearlyData[]) || [
        { year: 2023, revenue: marketCap * 0.08, costOfRevenue: marketCap * 0.05, grossProfit: marketCap * 0.03, operatingIncome: marketCap * 0.015, netIncome: marketCap * 0.009, totalAssets: marketCap * 0.5, totalLiabilities: marketCap * 0.25, totalDebt: marketCap * 0.12, cashAndEquivalents: marketCap * 0.06, operatingCashFlow: marketCap * 0.011, capitalExpenditure: marketCap * 0.003, freeCashFlow: marketCap * 0.008, operatingMargin: 18.75, netMargin: 11.25, roe: 12.4, roce: 13.5, debtToEquity: 0.48 },
        { year: 2024, revenue: marketCap * 0.088, costOfRevenue: marketCap * 0.054, grossProfit: marketCap * 0.034, operatingIncome: marketCap * 0.018, netIncome: marketCap * 0.011, totalAssets: marketCap * 0.52, totalLiabilities: marketCap * 0.24, totalDebt: marketCap * 0.10, cashAndEquivalents: marketCap * 0.08, operatingCashFlow: marketCap * 0.013, capitalExpenditure: marketCap * 0.003, freeCashFlow: marketCap * 0.010, operatingMargin: 20.45, netMargin: 12.5, roe: 13.2, roce: 14.8, debtToEquity: 0.38, revenueGrowth: 10.0, netIncomeGrowth: 22.22 },
        { year: 2025, revenue: marketCap * 0.098, costOfRevenue: marketCap * 0.059, grossProfit: marketCap * 0.039, operatingIncome: marketCap * 0.021, netIncome: marketCap * 0.013, totalAssets: marketCap * 0.56, totalLiabilities: marketCap * 0.23, totalDebt: marketCap * 0.08, cashAndEquivalents: marketCap * 0.11, operatingCashFlow: marketCap * 0.016, capitalExpenditure: marketCap * 0.002, freeCashFlow: marketCap * 0.014, operatingMargin: 21.42, netMargin: 13.26, roe: 14.5, roce: 16.2, debtToEquity: 0.24, revenueGrowth: 11.36, netIncomeGrowth: 18.18 }
      ],
      peers: baseTemplate?.peers || this.generateDefaultPeers(resolvedTicker, isIndian)
    };

    return finalData;
  }

  private static generateHistoricalMock(price: number): { date: string; close: number }[] {
    const data: { date: string; close: number }[] = [];
    const today = new Date();
    for (let i = 180; i >= 0; i -= 2) {
      const d = new Date();
      d.setDate(today.getDate() - i);
      // Generate standard random walk close to price
      const factor = 1 + (Math.sin(i / 10) * 0.06) + (Math.cos(i / 5) * 0.03) + ((Math.random() - 0.5) * 0.02);
      data.push({
        date: d.toISOString().split('T')[0],
        close: Number((price * factor).toFixed(2))
      });
    }
    return data;
  }

  private static generateDefaultPeers(ticker: string, isIndian: boolean): string[] {
    if (isIndian) {
      const allPeers = ['TCS.NS', 'INFY.NS', 'WIPRO.NS', 'HCLTECH.NS', 'RELIANCE.NS', 'HDFCBANK.NS'];
      return allPeers.filter(p => p !== ticker).slice(0, 4);
    } else {
      const allPeers = ['AAPL', 'MSFT', 'GOOGL', 'AMZN', 'META', 'TSLA'];
      return allPeers.filter(p => p !== ticker).slice(0, 4);
    }
  }
}
