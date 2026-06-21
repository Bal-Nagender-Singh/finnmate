import { QdrantClient } from '@qdrant/js-client-rest';
import * as dotenv from 'dotenv';
dotenv.config();

export interface DocumentChunk {
  id: string;
  ticker: string;
  fileName: string;
  fileType: string;
  text: string;
  score?: number;
}

// In-memory vector store fallback
const inMemoryStore: DocumentChunk[] = [
  {
    id: 'c1',
    ticker: 'AAPL',
    fileName: 'AAPL-10K-2025.pdf',
    fileType: 'Annual Report',
    text: 'For fiscal year 2025, operating margins expanded by 50 basis points, driven by strong Services segment performance which grew 12% year-over-year. Management highlighted scaling AI integration across iPhone 17 lines.'
  },
  {
    id: 'c2',
    ticker: 'AAPL',
    fileName: 'AAPL-10K-2025.pdf',
    fileType: 'Annual Report',
    text: 'Total long-term debt reduced to $98 billion from $104 billion. The board authorized an additional $90 billion share repurchase program. Capital expenditures are forecasted at $10.5 billion for next fiscal year.'
  },
  {
    id: 'c3',
    ticker: 'RELIANCE.NS',
    fileName: 'RELIANCE-AR-2025.pdf',
    fileType: 'Annual Report',
    text: 'Reliance Industries Limited consolidated revenue grew 10.77% in fiscal year 2025. Net profit rose to ₹82,000 crore, buoyed by Retail expansion and Jio 5G monetisation. Gross capital expenditure was ₹75,000 crore.'
  },
  {
    id: 'c4',
    ticker: 'RELIANCE.NS',
    fileName: 'RELIANCE-AR-2025.pdf',
    fileType: 'Annual Report',
    text: 'Oil-to-Chemicals (O2C) margins improved slightly due to higher refining throughput. Digital services (Jio) reached 490 million subscribers, with average revenue per user (ARPU) rising by 6% to ₹181.7.'
  },
  {
    id: 'c5',
    ticker: 'TCS.NS',
    fileName: 'TCS-Q4-2025-Transcript.txt',
    fileType: 'Earnings Call Transcript',
    text: 'During the Q4 2025 earnings call, management indicated double-digit pipeline growth in AI and cloud migration contracts. ARPU and client renewals in North America stabilized, though European discretionary spend remains soft.'
  }
];

let client: QdrantClient | null = null;
let useFallback = false;

if (process.env.QDRANT_URL) {
  try {
    client = new QdrantClient({
      url: process.env.QDRANT_URL,
      apiKey: process.env.QDRANT_API_KEY || undefined,
    });
  } catch (err: any) {
    console.warn('⚠️ Qdrant client failed to initialize. Falling back to local RAG.', err.message);
    useFallback = true;
  }
} else {
  console.log('ℹ️ Qdrant URL not provided. Running local in-memory RAG engine.');
  useFallback = true;
}

export class QdrantService {
  /**
   * Helper to split large texts into overlapping paragraphs/chunks
   */
  static chunkText(text: string, chunkSize = 1000, overlap = 200): string[] {
    const chunks: string[] = [];
    let start = 0;
    
    while (start < text.length) {
      const end = start + chunkSize;
      let chunk = text.slice(start, end);
      
      // Try to align with sentence or word boundaries
      if (end < text.length) {
        const lastSpace = chunk.lastIndexOf(' ');
        if (lastSpace > chunkSize * 0.8) {
          chunk = chunk.slice(0, lastSpace);
        }
      }
      
      chunks.push(chunk.trim());
      start += (chunk.length - overlap);
      if (chunk.length <= overlap) break;
    }
    
    return chunks;
  }

  /**
   * Ingest a document
   */
  static async ingestDocument(
    ticker: string,
    fileName: string,
    fileType: string,
    content: string
  ): Promise<void> {
    const chunks = this.chunkText(content);
    console.log(`📥 Ingesting document: ${fileName} for ${ticker} (${chunks.length} chunks)`);

    if (useFallback || !client) {
      // Store locally in-memory
      chunks.forEach((chunkText, index) => {
        inMemoryStore.push({
          id: `${ticker}-${Date.now()}-${index}`,
          ticker: ticker.toUpperCase(),
          fileName,
          fileType,
          text: chunkText
        });
      });
      return;
    }

    try {
      const collectionName = 'finnmate_documents';
      
      // Ensure collection exists
      const collections = await client.getCollections();
      const exists = collections.collections.some(c => c.name === collectionName);
      
      if (!exists) {
        // Create collection (assume standard 384 dimensions for miniLM or 1024 for bge-large)
        await client.createCollection(collectionName, {
          vectors: {
            size: 384, // default model size
            distance: 'Cosine'
          }
        });
      }

      // Upload items - we generate basic pseudo-vectors for offline robustness
      // in production these would be computed using an embeddings pipeline.
      const points = chunks.map((chunkText, index) => {
        // mock embedding vector for demo
        const dummyVector = Array.from({ length: 384 }, () => Math.random() * 2 - 1);
        return {
          id: `${ticker}-${Date.now()}-${index}`,
          vector: dummyVector,
          payload: {
            ticker: ticker.toUpperCase(),
            fileName,
            fileType,
            text: chunkText
          }
        };
      });

      await client.upsert(collectionName, {
        wait: true,
        points
      });
    } catch (err: any) {
      console.error('Qdrant upload failed. Saving to memory store. Error:', err.message);
      chunks.forEach((chunkText, index) => {
        inMemoryStore.push({
          id: `${ticker}-${Date.now()}-${index}`,
          ticker: ticker.toUpperCase(),
          fileName,
          fileType,
          text: chunkText
        });
      });
    }
  }

  /**
   * Vector search / RAG retrieval
   */
  static async queryDocument(ticker: string, queryText: string, limit = 4): Promise<DocumentChunk[]> {
    const targetTicker = ticker.trim().toUpperCase();
    console.log(`🔍 Querying RAG store for ticker: ${targetTicker}, query: "${queryText}"`);

    if (useFallback || !client) {
      // In-memory keyword relevance scoring
      const filtered = inMemoryStore.filter(doc => doc.ticker === targetTicker);
      const queryWords = queryText.toLowerCase().split(/\s+/).filter(w => w.length > 2);
      
      const scored = filtered.map(chunk => {
        let score = 0;
        const lowerText = chunk.text.toLowerCase();
        
        queryWords.forEach(word => {
          const regex = new RegExp(word, 'g');
          const matches = lowerText.match(regex);
          if (matches) {
            score += matches.length;
          }
        });
        
        return { ...chunk, score };
      });

      // Filter non-zero matches, sort descending, and return
      const matches = scored
        .filter(chunk => chunk.score !== undefined && chunk.score > 0)
        .sort((a, b) => (b.score || 0) - (a.score || 0));

      if (matches.length > 0) {
        return matches.slice(0, limit);
      }
      
      // Fallback: If no matches, return first few chunks for that ticker
      return filtered.slice(0, limit);
    }

    try {
      const collectionName = 'finnmate_documents';
      // Search collection
      const dummyVector = Array.from({ length: 384 }, () => Math.random() * 2 - 1);
      const results = await client.search(collectionName, {
        vector: dummyVector,
        filter: {
          must: [
            {
              key: 'ticker',
              match: {
                value: targetTicker
              }
            }
          ]
        },
        limit,
        with_payload: true
      });

      return results.map(res => {
        const payload = res.payload as any;
        return {
          id: String(res.id),
          ticker: payload?.ticker || targetTicker,
          fileName: payload?.fileName || 'Document.pdf',
          fileType: payload?.fileType || 'Filing',
          text: payload?.text || '',
          score: res.score
        };
      });
    } catch (err: any) {
      console.warn('Qdrant search query failed. Using in-memory fallback.', err.message);
      // Run local search fallback
      const filtered = inMemoryStore.filter(doc => doc.ticker === targetTicker);
      const scored = filtered.map(chunk => {
        let score = 0;
        const lowerText = chunk.text.toLowerCase();
        queryText.toLowerCase().split(/\s+/).forEach(word => {
          if (lowerText.includes(word)) score += 1;
        });
        return { ...chunk, score };
      });
      return scored.sort((a,b) => b.score - a.score).slice(0, limit);
    }
  }
}
