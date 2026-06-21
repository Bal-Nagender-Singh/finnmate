import axios from 'axios';
import * as dotenv from 'dotenv';
dotenv.config();

const GROQ_API_KEY = process.env.GROQ_API_KEY;
const GROQ_URL = 'https://api.groq.com/openai/v1/chat/completions';

export class LLMService {
  static async chatComplete(
    systemPrompt: string,
    userPrompt: string,
    model = 'llama-3.3-70b-specdec',
    jsonMode = false
  ): Promise<string> {
    const isMock = !GROQ_API_KEY || GROQ_API_KEY.includes('mock_key') || GROQ_API_KEY === '';
    
    if (!isMock) {
      try {
        const response = await axios.post(
          GROQ_URL,
          {
            model,
            messages: [
              { role: 'system', content: systemPrompt },
              { role: 'user', content: userPrompt }
            ],
            temperature: 0.2,
            response_format: jsonMode ? { type: 'json_object' } : undefined
          },
          {
            headers: {
              'Authorization': `Bearer ${GROQ_API_KEY}`,
              'Content-Type': 'application/json'
            },
            timeout: 20000 // 20s timeout
          }
        );

        if (response.data?.choices?.[0]?.message?.content) {
          return response.data.choices[0].message.content;
        }
      } catch (err: any) {
        console.warn('⚠️ Groq LLM API request failed. Falling back to local generative simulator. Error:', err.message);
      }
    }

    // Dynamic Generative Mock Simulator for 18 Agents
    return this.generateMockResponse(systemPrompt, userPrompt, jsonMode);
  }

  private static generateMockResponse(system: string, user: string, jsonMode: boolean): string {
    const tickerMatch = user.match(/ticker["\s:]+([A-Z0-9.\-]+)/i) || system.match(/ticker["\s:]+([A-Z0-9.\-]+)/i);
    const ticker = tickerMatch ? tickerMatch[1] : 'AAPL';
    const isIndian = ticker.endsWith('.NS') || ticker.endsWith('.BO') || ticker.includes('TCS') || ticker.includes('RELIANCE');
    const currency = isIndian ? 'INR' : 'USD';

    // Agent Identification from System prompt
    const isEarningsAgent = system.toLowerCase().includes('earnings') || system.toLowerCase().includes('management tone');
    const isCompDiscovery = system.toLowerCase().includes('competitor discovery') || system.toLowerCase().includes('discover');
    const isPeerComp = system.toLowerCase().includes('peer comparison') || system.toLowerCase().includes('benchmarking');
    const isAltOpp = system.toLowerCase().includes('alternative opportunity') || system.toLowerCase().includes('better choices');
    const isGreenFlag = system.toLowerCase().includes('green flag');
    const isRedFlag = system.toLowerCase().includes('red flag');
    const isValuation = system.toLowerCase().includes('valuation') || system.toLowerCase().includes('dcf');
    const isEconomic = system.toLowerCase().includes('economic intelligence') || system.toLowerCase().includes('rbi');
    const isMarket = system.toLowerCase().includes('market intelligence') || system.toLowerCase().includes('sector');
    const isScore = system.toLowerCase().includes('score agent') || system.toLowerCase().includes('score card') || system.toLowerCase().includes('weight');
    const isBull = system.toLowerCase().includes('bull thesis');
    const isBear = system.toLowerCase().includes('bear thesis');
    const isPortfolio = system.toLowerCase().includes('portfolio advisor');
    const isWatchlist = system.toLowerCase().includes('watchlist intelligence');
    const isCIO = system.toLowerCase().includes('cio') || system.toLowerCase().includes('chief investment officer');

    if (jsonMode) {
      if (isCompDiscovery) {
        return JSON.stringify({
          peers: isIndian ? ['TCS.NS', 'INFY.NS', 'WIPRO.NS', 'HCLTECH.NS'] : ['MSFT', 'GOOGL', 'AMZN', 'META'],
          reasoning: 'These companies operate in the same core business segment, have similar capitalizations, and directly compete for global enterprise contracts.'
        });
      }
      
      if (isPeerComp) {
        return JSON.stringify({
          comparison: isIndian ? [
            { ticker: 'TCS.NS', name: 'TCS', revenueGrowth: 8.33, netMargin: 19.23, pe: 28.5, roe: 42.7 },
            { ticker: 'INFY.NS', name: 'Infosys', revenueGrowth: 9.8, netMargin: 17.26, pe: 24.8, roe: 30.85 },
            { ticker: 'WIPRO.NS', name: 'Wipro', revenueGrowth: 3.37, netMargin: 12.61, pe: 21.2, roe: 19.17 }
          ] : [
            { ticker: 'AAPL', name: 'Apple', revenueGrowth: 6.13, netMargin: 26.51, pe: 31.8, roe: 115.8 },
            { ticker: 'MSFT', name: 'Microsoft', revenueGrowth: 15.05, netMargin: 36.17, pe: 35.2, roe: 33.4 },
            { ticker: 'GOOGL', name: 'Alphabet', revenueGrowth: 14.2, netMargin: 24.5, pe: 25.1, roe: 28.9 }
          ],
          relativeStrength: 'The subject stock displays leading margin efficiency relative to peers, though revenue growth is trailing capital investment rates.'
        });
      }

      if (isAltOpp) {
        return JSON.stringify({
          alternatives: isIndian ? [
            { ticker: 'TCS.NS', reason: 'TCS has stronger profitability margins and superior ROE metrics.' },
            { ticker: 'INFY.NS', reason: 'Infosys has stronger pipeline growth metrics.' }
          ] : [
            { ticker: 'MSFT', reason: 'Microsoft has stronger cloud software growth (Azure) and higher profit margins.' }
          ]
        });
      }

      if (isEarningsAgent) {
        return JSON.stringify({
          managementConfidenceScore: 82,
          guidanceCommitments: 'Management projects double-digit revenue growth driven by AI integration and enterprise cloud transitions. Capital expenditure plans are optimized to scale datacenters.',
          aiMentions: 'AI was mentioned 34 times, signaling heavy prioritization of GenAI software integrations.',
          riskMentions: 'Client discretionary spend constraints and currency headwinds remain minor risks.'
        });
      }

      if (isGreenFlag) {
        return JSON.stringify({
          opportunityScore: 88,
          flags: [
            'Consistent operating cash flow generation exceeding capital spend requirements.',
            'Dominant market positioning with strong customer retention rates.',
            'Expansion of high-margin subscription and cloud software services.',
            'Low long-term debt leverage relative to annual EBITDA ratios.'
          ]
        });
      }

      if (isRedFlag) {
        return JSON.stringify({
          riskScore: 35,
          flags: [
            'Discretionary client spending slowdowns in primary geographies.',
            'Exposure to regulatory compliance risks regarding consumer data privacy.',
            'Slight margin compression in legacy products under pricing competition.'
          ]
        });
      }

      if (isValuation) {
        return JSON.stringify({
          dcfFairValue: isIndian ? 3150.00 : 210.00,
          classification: 'Undervalued',
          peVSector: 'Trades at a 10% discount to its historical 5-year median PE ratio.',
          marginOfSafety: 14.5
        });
      }

      if (isScore) {
        return JSON.stringify({
          financialHealth: 85,
          valuation: 78,
          growth: 82,
          risk: 75,
          competitivePosition: 88,
          sentiment: 80,
          overallScore: 82,
          grade: 'A-',
          description: 'Solid buy opportunity with excellent margin efficiency and stable competitive advantages.'
        });
      }

      if (isEconomic) {
        return JSON.stringify({
          macroImpact: 'Favorable interest rate dynamics and stable currency valuations. Low structural inflation supports enterprise project volumes.',
          keyIndicators: {
            interestRates: isIndian ? 'RBI Repo Rate at 6.50% (neutral stance)' : 'Federal Funds Rate at 5.25% (hawkish lean)',
            inflation: isIndian ? '4.2% YoY (within target)' : '2.8% YoY (cooling)',
            currencyPair: isIndian ? 'USD/INR trading at 83.5' : 'DXY index flat at 104.2',
            oilImpact: 'Stable crude prices support lower transport and manufacturing overheads.'
          }
        });
      }

      if (isMarket) {
        return JSON.stringify({
          sectorTrends: 'Accelerated cloud adoption, AI integration cycles, and strong global software delivery infrastructure.',
          growthOutlook: 'Sector-wide CAGR forecasted at 12.5% through 2030, driven by IT infrastructure modernizations.'
        });
      }

      if (isPortfolio) {
        return JSON.stringify({
          diversificationScore: 78,
          riskConcentration: 'Concentrated in Technology assets (55% exposure). Highly vulnerable to tech index drawdowns.',
          sectorAllocation: [
            { sector: 'Technology', weight: 55 },
            { sector: 'Financials', weight: 25 },
            { sector: 'Conglomerates', weight: 20 }
          ],
          rebalancingAction: 'Reduce Technology allocations by 10% and reallocate to high-dividend defensive assets (Healthcare or FMCG).'
        });
      }

      if (isWatchlist) {
        return JSON.stringify({
          biggestOpportunity: 'TCS.NS (strong operating margins and high dividend yields)',
          biggestRisk: 'WIPRO.NS (sub-5% revenue growth and margin contraction)',
          mostUndervalued: 'INFY.NS (trades below its 3-year median price-to-book multiple)',
          mostOvervalued: 'RELIANCE.NS (trades near the upper band of 52-week pricing charts)'
        });
      }

      if (isCIO) {
        return JSON.stringify({
          finalVerdict: 'BUY',
          confidenceScore: 85,
          executiveSummary: `${ticker} represents a premium investment asset showing high return on capital, robust business models, and significant competitive moats. Valuation ratios indicate an appealing entry window.`,
          whyBuy: 'Strong free cash generation, margin expansions, and strategic product developments.',
          whyAvoid: 'Geopolitical supply risks and minor adjustments in regional enterprise spends.'
        });
      }
    }

    // Default text/markdown mode
    if (isBull) {
      return `### Bull Thesis for ${ticker}
1. **Unrivaled Competitive Moat**: Strong platform locking in customers and enabling high pricing power.
2. **AI Tailwinds**: Rapid adoption of hardware and cloud AI accelerators boosting unit prices.
3. **Robust Capital Returns**: High share repurchases combined with progressive dividend growth.`;
    }

    if (isBear) {
      return `### Bear Thesis for ${ticker}
1. **Regulatory Pressure**: Anti-trust regulatory reviews creating headwind and potential operating penalties.
2. **Growth Deceleration**: Hardware replacement cycles slowing in key consumer segments.
3. **Premium Valuation**: Current multiple trades at the upper range of historical averages, leaving low safety margins.`;
    }

    return `This is a comprehensive analytical brief on ${ticker} evaluating its core financials, competitive landscaping, and industry developments. Capital structures remain optimized, indicating healthy cash conversions.`;
  }
}
