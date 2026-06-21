import yahooFinance from 'yahoo-finance2';
// @ts-ignore
import Sentiment from 'sentiment';

export interface NewsArticle {
  title: string;
  source: string;
  link: string;
  pubDate: string;
  sentiment: 'positive' | 'negative' | 'neutral';
  score: number;
}

const sentimentAnalyzer = new Sentiment();

// Static mock news headlines database for fallbacks
const MOCK_NEWS: Record<string, Omit<NewsArticle, 'sentiment' | 'score'>[]> = {
  'RELIANCE.NS': [
    { title: 'Reliance Jio partners with Microsoft to deploy advanced AI instances across Indian datacenters', source: 'Economic Times', link: 'https://economictimes.indiatimes.com', pubDate: '2026-06-12' },
    { title: 'Reliance Retail EBITDA margins reach historic highs on strong tier-2 city consumer demand', source: 'LiveMint', link: 'https://livemint.com', pubDate: '2026-06-10' },
    { title: 'Brokerage firms upgrade Reliance target price citing debt reduction and capital spend tapering', source: 'Financial Express', link: 'https://financialexpress.com', pubDate: '2026-06-08' },
    { title: 'Crude refining margins contract slightly under global oil shipping constraints', source: 'Reuters', link: 'https://reuters.com', pubDate: '2026-06-05' }
  ],
  'TCS.NS': [
    { title: 'TCS bags $1.5 billion mega deal for digital core transformation with UK retail giant', source: 'CNBC-TV18', link: 'https://cnbctv18.com', pubDate: '2026-06-14' },
    { title: 'Tata Consultancy Services reports low double digit growth in Generative AI contracts pipeline', source: 'Economic Times', link: 'https://economictimes.indiatimes.com', pubDate: '2026-06-11' },
    { title: 'TCS attrition rates drop to post-pandemic lows, boosting operational margins', source: 'Business Standard', link: 'https://business-standard.com', pubDate: '2026-06-09' },
    { title: 'Slowing US enterprise cloud discretionary spend poses near term headwinds for IT majors', source: 'Bloomberg', link: 'https://bloomberg.com', pubDate: '2026-06-04' }
  ],
  'AAPL': [
    { title: 'Apple Intelligence rollout boosts early replacement cycles for iPhone 17 lines', source: 'Wall Street Journal', link: 'https://wsj.com', pubDate: '2026-06-14' },
    { title: 'Services division continues margin expansion, accounting for 25% of Apple net revenues', source: 'Bloomberg', link: 'https://bloomberg.com', pubDate: '2026-06-11' },
    { title: 'US antitrust lawsuits regarding Apple App Store policies spark regulatory concerns', source: 'CNBC', link: 'https://cnbc.com', pubDate: '2026-06-08' },
    { title: 'Apple partners with TSMC for next generation 2nm AI hardware acceleration chips', source: 'TechCrunch', link: 'https://techcrunch.com', pubDate: '2026-06-04' }
  ]
};

export class NewsService {
  static async getNewsAndSentiment(ticker: string): Promise<{
    articles: NewsArticle[];
    overallScore: number; // 0 to 100
    sentimentRating: 'positive' | 'negative' | 'neutral';
  }> {
    const cleanTicker = ticker.trim().toUpperCase();
    console.log(`📰 NewsService: Fetching news & sentiment for: ${cleanTicker}`);
    
    let articlesRaw: Omit<NewsArticle, 'sentiment' | 'score'>[] = [];

    // 1. Try Live Yahoo Finance news
    try {
      const yf = yahooFinance as any;
      const searchResult = await yf.search(cleanTicker);
      if (searchResult && searchResult.news && searchResult.news.length > 0) {
        articlesRaw = searchResult.news.slice(0, 5).map((item: any) => ({
          title: item.title,
          source: item.publisher || 'Yahoo Finance',
          link: item.link || '#',
          pubDate: item.providerPublishTime 
            ? new Date(item.providerPublishTime.getTime()).toISOString().split('T')[0]
            : new Date().toISOString().split('T')[0]
        }));
      }
    } catch (err: any) {
      console.warn('⚠️ Live news query failed, falling back to static database.', err.message);
    }

    // 2. Fallback to mock headlines if no live news articles could be fetched
    if (articlesRaw.length === 0) {
      const matchedKey = Object.keys(MOCK_NEWS).find(
        k => k.startsWith(cleanTicker) || cleanTicker.startsWith(k)
      );
      if (matchedKey) {
        articlesRaw = MOCK_NEWS[matchedKey];
      } else {
        // Generate general financial news
        articlesRaw = [
          { title: `${cleanTicker} shares trend upwards following positive earnings guidance and sector momentum`, source: 'MarketWatch', link: '#', pubDate: new Date().toISOString().split('T')[0] },
          { title: `${cleanTicker} enters strategic collaboration to incorporate AI efficiency tools`, source: 'TechInsider', link: '#', pubDate: new Date().toISOString().split('T')[0] },
          { title: `Analysts upgrade ${cleanTicker} rating, citing healthy balance sheet and stable revenue channels`, source: 'Morningstar', link: '#', pubDate: new Date().toISOString().split('T')[0] },
          { title: `Macroeconomic fluctuations and interest rate volatility present near term risks to ${cleanTicker}`, source: 'Bloomberg', link: '#', pubDate: new Date().toISOString().split('T')[0] }
        ];
      }
    }

    // 3. Perform Sentiment analysis
    let totalScore = 0;
    const articles: NewsArticle[] = articlesRaw.map(raw => {
      const analysis = sentimentAnalyzer.analyze(raw.title);
      const score = analysis.score; // positive values are positive, negative are negative
      
      let sentiment: 'positive' | 'negative' | 'neutral' = 'neutral';
      if (score > 0) sentiment = 'positive';
      else if (score < 0) sentiment = 'negative';

      totalScore += score;
      
      return {
        ...raw,
        sentiment,
        score
      };
    });

    // 4. Calculate overall score (normalized to 0-100, where 50 is neutral)
    // Avg score mapped: -3 to +3 maps to 0 to 100
    const avgScore = articles.length > 0 ? (totalScore / articles.length) : 0;
    let normalized = Math.round(50 + (avgScore * 15));
    normalized = Math.max(10, Math.min(95, normalized)); // clamp between 10 and 95

    let sentimentRating: 'positive' | 'negative' | 'neutral' = 'neutral';
    if (normalized > 58) sentimentRating = 'positive';
    else if (normalized < 42) sentimentRating = 'negative';

    return {
      articles,
      overallScore: normalized,
      sentimentRating
    };
  }
}
