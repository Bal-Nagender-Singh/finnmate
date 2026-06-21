# 🚀 Finnmate: AI-Powered Virtual Equity Research Firm

Finnmate is a state-of-the-art, institutional-grade virtual equity research platform powered by a collaborative multi-agent architecture. By leveraging an orchestra of 20+ specialized LLM agents, LangGraph workflows, and real-time market integrations, Finnmate automates deep financial analysis, DCF valuations, peer comparisons, and portfolio recommendations.

---

## 📸 Platform Showcase

### 1. Multi-Agent Equity Research Chat
Analyze any stock ticker instantly using deep-reasoning agent workflows.
![Deep Research Query](./screenshots/kalyan_jewellers_query.png)

### 2. Comprehensive Fundamentals Snapshot
Get clear, structured financial metrics and analysis.
![Financial Metrics Table](./screenshots/kalyan_jewellers_metrics.png)

### 3. Qualitative & Quantitative Synthesis
Synthesize peer metrics, valuation indicators, and analyst forecasts.
![Analysis Interpretation](./screenshots/kalyan_jewellers_interpretation.png)

### 4. Interactive RAG & Source Citation
All claims are backed by source materials, news sentiment, and regulatory filings.
![Research Sources & References](./screenshots/kaynes_sources.png)

---

## 🛠️ Tech Stack & Architecture

Finnmate is built with a modern, high-performance, and type-safe architecture:

### 1. Frontend (Next.js App Router)
- **Framework**: Next.js 16 (React 19)
- **Styling**: Tailwind CSS & Vanilla CSS (premium Glassmorphism design system)
- **Visualizations**: Recharts (interactive financial charts)
- **Animations**: Framer Motion (smooth micro-animations and page transitions)
- **Icons**: Lucide React

### 2. API Gateway & Backend Services (Node.js/Express)
- **Runtime**: Node.js & TypeScript
- **Server**: Express.js
- **Database**: PostgreSQL (relational storage for watchlists, alerts, search history, and portfolios)
- **Vector DB**: Qdrant (high-performance semantic storage for RAG context)
- **PDF Generation**: PDFKit (for generating institutional research reports on-the-fly)
- **Data Ingestion**: Yahoo Finance API (`yahoo-finance2`)

### 3. Collaborative Intelligence Service (Python/LangGraph)
- **Framework**: LangGraph & LangChain (defining graph state machines and parallel agent executions)
- **LLM Integrations**: DeepSeek & Gemini (routing and reasoning models)
- **Vector Ingestion**: Qdrant SDK (semantic search pipelines)

---

## 🧠 Multi-Agent Orchestration Flow

Finnmate orchestrates an army of 20+ specialized agents through a dynamic routing graph powered by LangGraph:

```mermaid
graph TD
    START --> Data[Data Agent]
    Data --> Router{Query Router}
    
    %% Fast Path
    Router -->|mode == 'quick'| QuickCIO[Quick CIO Agent]
    QuickCIO --> END
    
    %% Lite Path
    Router -->|lite_mode == true| LiteFund[Lite Fundamental]
    LiteFund --> LiteVal[Lite Valuation]
    LiteVal --> LiteNews[Lite News]
    LiteNews --> LitePeer[Lite Peer]
    LitePeer --> LiteMacro[Lite Macro]
    LiteMacro --> LiteEvent[Lite Event]
    LiteEvent --> LiteFlags[Lite Flags]
    LiteFlags --> LiteScore[Lite Score]
    LiteScore --> LiteCIO[CIO Agent]
    LiteCIO --> END

    %% Deep Path
    Router -->|mode == 'deep'| Fund[Fundamental Agent]
    Fund --> Comp[Competitor Discovery]
    Comp --> Peer[Peer Comparison]
    Peer --> Alt[Alternative Opportunity]
    
    %% Parallel Fork in Deep Mode
    Alt --> GreenFlag[Green Flag Agent]
    Alt --> RedFlag[Red Flag Agent]
    Alt --> Val[Valuation Agent]
    Alt --> Earnings[Earnings Call Agent]
    Alt --> News[News Intelligence]
    Alt --> Market[Market Intelligence]
    Alt --> Eco[Economic Intelligence]
    
    %% Join
    GreenFlag --> InvestScore[Investment Score Agent]
    RedFlag --> InvestScore
    Val --> InvestScore
    Earnings --> InvestScore
    News --> InvestScore
    Market --> InvestScore
    Eco --> InvestScore
    
    %% Final Thesis and Advisory
    InvestScore --> Bull[Bull Thesis Agent]
    InvestScore --> Bear[Bear Thesis Agent]
    InvestScore --> Target[Target Price Agent]
    InvestScore --> Event[Event Detection Agent]
    
    Bull --> Portfolio[Portfolio Advisor]
    Bear --> Portfolio
    Target --> Portfolio
    Event --> Portfolio
    
    Portfolio --> Watchlist[Watchlist Agent]
    Watchlist --> CIO[CIO Agent]
    CIO --> END
```

### Specialized Agents Breakdown:
- **Data Agent**: Classifies query intent and retrieves initial corporate profiles.
- **Fundamental & Valuation Agents**: Performs cash flow, debt, revenue modeling, and DCF analysis.
- **Competitor & Peer Comparison Engines**: Discovers competitors and compares metric tables.
- **News, Market, & Economic Intelligence**: Aggregates macro trends, stock pricing indicators, and real-time news sentiment.
- **CIO & Portfolio Advisor**: Consolidates quantitative facts, scores, and theses into a definitive BUY/HOLD/SELL recommendation.

---

## 🔮 Future Roadmap: Real-Time Financial Feed

We plan to expand Finnmate with an intelligent **Real-Time Financial Feed** (similar to a financial Twitter):

1. **Continuous Social Ingest**: A stream monitor that ingests and parses thousands of tweets/posts in real-time.
2. **Sentiment & Mention Extraction**: Every post is analyzed by an NLP agent to calculate sentiment and extract mentioned ticker symbols (e.g., `$INFY`, `RELIANCE`).
3. **Dynamic Hashtag Tracking**: When a stock is mentioned, it is converted into a trending hashtag counter (e.g. `#KPITTECH`, `#RELIANCE`).
4. **Trending List Leaderboard**: Tickers are ranked dynamically and placed on a **Trending Stocks Leaderboard**, showing velocity (mentions per hour) and sentiment signals.

---

## 🚀 Getting Started

### Prerequisites
- Node.js (v18+)
- Python (v3.10+)
- PostgreSQL Database
- Qdrant Vector DB Instance

### Running the Project

#### 1. Backend Server
```bash
cd backend
npm install
npm run dev
```

#### 2. AI Intelligence Service
```bash
cd ai-service
pip install -r requirements.txt
python main.py
```

#### 3. Frontend Web Client
```bash
cd frontend
npm install
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) to view the client.
