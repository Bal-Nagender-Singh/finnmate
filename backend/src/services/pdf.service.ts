import PDFDocument from 'pdfkit';
import * as fs from 'fs';
import * as path from 'path';

export class PDFService {
  static async generateReport(reportData: any, outputPath: string): Promise<string> {
    return new Promise((resolve, reject) => {
      try {
        const doc = new PDFDocument({
          size: 'A4',
          margins: { top: 60, bottom: 60, left: 50, right: 50 },
          bufferPages: true
        });

        const stream = fs.createWriteStream(outputPath);
        doc.pipe(stream);

        // Core Brand Colors
        const primaryColor = '#0F172A'; // Deep Navy
        const accentColor = '#3B82F6';  // Financial Blue
        const successColor = '#10B981'; // Green
        const warningColor = '#EF4444'; // Red
        const mutedColor = '#64748B';   // Gray
        const lightBg = '#F8FAFC';      // Soft White/Light Gray

        // ---------------- PAGE 1: COVER PAGE ----------------
        // Top accent bar
        doc.rect(0, 0, 595.28, 15).fill(primaryColor);

        // Header Title
        doc.fillColor(primaryColor)
           .fontSize(14)
           .font('Helvetica-Bold')
           .text('FINNMATE INSTITUTIONAL EQUITY RESEARCH', 50, 60);
        
        doc.strokeColor('#E2E8F0').lineWidth(1).moveTo(50, 80).lineTo(545, 80).stroke();

        // Ticker & Company Name
        doc.fontSize(44)
           .fillColor(primaryColor)
           .text(reportData.ticker, 50, 150);

        doc.fontSize(22)
           .fillColor(accentColor)
           .text(reportData.companyName || 'Corporate Assets', 50, 205);

        // Subtitle
        doc.fontSize(12)
           .font('Helvetica')
           .fillColor(mutedColor)
           .text(`Comprehensive virtual analyst report under 18-agent committee review.`, 50, 240);

        // Giant Rating Box
        doc.rect(50, 290, 495, 110).fill(lightBg);
        
        doc.fillColor(primaryColor)
           .fontSize(12)
           .font('Helvetica-Bold')
           .text('INVESTMENT RECOMMENDATION', 70, 310);

        doc.fillColor(reportData.recommendation === 'BUY' ? successColor : reportData.recommendation === 'SELL' ? warningColor : '#F59E0B')
           .fontSize(28)
           .text(reportData.recommendation || 'HOLD', 70, 335);

        doc.fillColor(primaryColor)
           .fontSize(12)
           .text(`Overall Score: ${reportData.overallScore}/100    Grade: ${reportData.grade || 'A-'}`, 70, 370);

        // Executive Summary Details
        doc.fillColor(primaryColor)
           .fontSize(13)
           .font('Helvetica-Bold')
           .text('EXECUTIVE SUMMARY', 50, 430);

        doc.fontSize(10.5)
           .font('Helvetica')
           .fillColor('#334155')
           .text(reportData.executiveSummary || 'No summary available.', 50, 455, { width: 495, align: 'justify', lineGap: 3 });

        // Footer Metadata for page 1
        doc.fillColor(mutedColor)
           .fontSize(9)
           .text(`Report Date: ${new Date().toLocaleDateString()}  |  Sector: ${reportData.sector || 'N/A'}  |  Confidence Score: ${reportData.confidenceScore || 85}%`, 50, 750);

        // ---------------- PAGE 2: FINANCIAL HEALTH & RATIOS ----------------
        doc.addPage();
        this.addHeader(doc, reportData.ticker);

        doc.fillColor(primaryColor)
           .fontSize(16)
           .font('Helvetica-Bold')
           .text('1. Financial Performance Analysis', 50, 100);

        doc.fontSize(10)
           .font('Helvetica')
           .fillColor('#334155')
           .text('The tables below detail the calculated growth trends, margins, and leverage parameters computed from corporate filing statements.', 50, 125);

        // Draw Table Header
        let yPos = 160;
        doc.rect(50, yPos, 495, 20).fill(primaryColor);
        doc.fillColor('#FFFFFF')
           .fontSize(9)
           .font('Helvetica-Bold')
           .text('Metric Name / FY', 60, yPos + 6)
           .text('FY2023', 250, yPos + 6)
           .text('FY2024', 350, yPos + 6)
           .text('FY2025', 450, yPos + 6);

        // Draw Table Rows
        const currencySym = reportData.currency === 'INR' ? 'Rs' : '$';
        const formatVal = (v: number) => {
          if (v > 1000000) return `${(v / 1000000).toFixed(2)}M`;
          if (v > 1000) return `${(v / 1000).toFixed(2)}K`;
          return v.toString();
        };

        const rows = [
          { label: 'Revenue', k: 'revenue', type: 'currency' },
          { label: 'Operating Income', k: 'operatingIncome', type: 'currency' },
          { label: 'Net Profit', k: 'netIncome', type: 'currency' },
          { label: 'Operating Cash Flow', k: 'operatingCashFlow', type: 'currency' },
          { label: 'Free Cash Flow', k: 'freeCashFlow', type: 'currency' },
          { label: 'Debt to Equity Ratio', k: 'debtToEquity', type: 'number' },
          { label: 'Return on Equity (ROE)', k: 'roe', type: 'percent' },
          { label: 'Return on Capital (ROCE)', k: 'roce', type: 'percent' }
        ];

        rows.forEach((row, i) => {
          yPos += 20;
          doc.rect(50, yPos, 495, 20).fill(i % 2 === 0 ? '#FFFFFF' : lightBg);
          doc.fillColor(primaryColor)
             .font('Helvetica')
             .text(row.label, 60, yPos + 6);

          // Get values from financial lists
          const fList = reportData.financials || [];
          const val23 = fList[0]?.[row.k];
          const val24 = fList[1]?.[row.k];
          const val25 = fList[2]?.[row.k];

          const parse = (v: any) => {
            if (v === undefined || v === null) return 'N/A';
            if (row.type === 'currency') return `${currencySym} ${formatVal(v)}`;
            if (row.type === 'percent') return `${Number(v).toFixed(1)}%`;
            return Number(v).toFixed(2);
          };

          doc.text(parse(val23), 250, yPos + 6)
             .text(parse(val24), 350, yPos + 6)
             .text(parse(val25), 450, yPos + 6);
        });

        // Scores Box
        yPos += 45;
        doc.rect(50, yPos, 495, 90).fill(lightBg);
        doc.fillColor(primaryColor)
           .font('Helvetica-Bold')
           .fontSize(11)
           .text('INVESTMENT METRIC SCORING CARD', 70, yPos + 15);

        doc.font('Helvetica')
           .fontSize(9.5)
           .text(`Financial Health Score:  ${reportData.scores?.financialHealth || 80}/100`, 70, yPos + 40)
           .text(`Valuation Score:               ${reportData.scores?.valuation || 75}/100`, 70, yPos + 55)
           .text(`Growth Momentum:          ${reportData.scores?.growth || 80}/100`, 280, yPos + 40)
           .text(`Risk Resilience:                ${reportData.scores?.risk || 75}/100`, 280, yPos + 55);

        // ---------------- PAGE 3: PEER COMPARISONS & GREEN/RED FLAGS ----------------
        doc.addPage();
        this.addHeader(doc, reportData.ticker);

        doc.fillColor(primaryColor)
           .fontSize(16)
           .font('Helvetica-Bold')
           .text('2. Peer Benchmarking & Catalyst Flags', 50, 100);

        // Peer Table
        doc.fontSize(11)
           .text('Competitive peer ranking based on valuation multiples and growth margins:', 50, 130);

        yPos = 155;
        doc.rect(50, yPos, 495, 18).fill(primaryColor);
        doc.fillColor('#FFFFFF')
           .fontSize(8.5)
           .font('Helvetica-Bold')
           .text('Ticker', 60, yPos + 5)
           .text('Revenue Growth', 150, yPos + 5)
           .text('Net Margin', 260, yPos + 5)
           .text('P/E Ratio', 370, yPos + 5)
           .text('ROE', 470, yPos + 5);

        const peerList = reportData.peersTable || [];
        peerList.forEach((p: any, index: number) => {
          yPos += 18;
          doc.rect(50, yPos, 495, 18).fill(index % 2 === 0 ? '#FFFFFF' : lightBg);
          doc.fillColor(primaryColor)
             .font('Helvetica')
             .text(p.ticker, 60, yPos + 5)
             .text(`${Number(p.revenueGrowth || 0).toFixed(1)}%`, 150, yPos + 5)
             .text(`${Number(p.netMargin || 0).toFixed(1)}%`, 260, yPos + 5)
             .text(`${Number(p.pe || 0).toFixed(1)}x`, 370, yPos + 5)
             .text(`${Number(p.roe || 0).toFixed(1)}%`, 470, yPos + 5);
        });

        // Green and Red flags layout
        yPos += 40;
        doc.fillColor(successColor)
           .fontSize(13)
           .font('Helvetica-Bold')
           .text('GREEN FLAGS (GROWTH CATALYSTS)', 50, yPos);
        
        yPos += 20;
        const greens = reportData.greenFlags || [];
        greens.forEach((g: string) => {
          doc.fillColor('#334155')
             .font('Helvetica')
             .fontSize(10)
             .text(`*  ${g}`, 50, yPos, { width: 495 });
          yPos += doc.heightOfString(g, { width: 495 }) + 6;
        });

        yPos += 15;
        doc.fillColor(warningColor)
           .fontSize(13)
           .font('Helvetica-Bold')
           .text('RED FLAGS (RISK & VULNERABILITIES)', 50, yPos);

        yPos += 20;
        const reds = reportData.redFlags || [];
        reds.forEach((r: string) => {
          doc.fillColor('#334155')
             .font('Helvetica')
             .fontSize(10)
             .text(`*  ${r}`, 50, yPos, { width: 495 });
          yPos += doc.heightOfString(r, { width: 495 }) + 6;
        });

        // ---------------- PAGE 4: INVESTMENT THESIS & COMMITTEE VERDICT ----------------
        doc.addPage();
        this.addHeader(doc, reportData.ticker);

        doc.fillColor(primaryColor)
           .fontSize(16)
           .font('Helvetica-Bold')
           .text('3. Detailed Investment Thesis', 50, 100);

        doc.fontSize(11)
           .font('Helvetica-Bold')
           .text('BULL THESIS (Case for long-term buy):', 50, 130);
        
        doc.fontSize(10.5)
           .font('Helvetica')
           .fillColor('#334155')
           .text(reportData.bullThesis || 'N/A', 50, 150, { width: 495, align: 'justify', lineGap: 2 });

        doc.fontSize(11)
           .font('Helvetica-Bold')
           .fillColor(primaryColor)
           .text('BEAR THESIS (Consensus risk items):', 50, 310);
        
        doc.fontSize(10.5)
           .font('Helvetica')
           .fillColor('#334155')
           .text(reportData.bearThesis || 'N/A', 50, 330, { width: 495, align: 'justify', lineGap: 2 });

        // Valuation DCF callout
        doc.rect(50, 490, 495, 75).fill(lightBg);
        doc.fillColor(primaryColor)
           .fontSize(11)
           .font('Helvetica-Bold')
           .text('INTRINSIC VALUE & MULTIPLES SUMMARY', 70, 505);
        
        doc.font('Helvetica')
           .fontSize(10)
           .text(`Discounted Cash Flow Intrinsic Value: ${currencySym} ${reportData.dcfFairValue || 'N/A'}`, 70, 528)
           .text(`Margin of Safety: ${reportData.marginOfSafety || 0}%`, 320, 528);

        // ---------------- PAGE 5: PORTFOLIO & WATCHLIST INTELLIGENCE ----------------
        doc.addPage();
        this.addHeader(doc, reportData.ticker);

        doc.fillColor(primaryColor)
           .fontSize(16)
           .font('Helvetica-Bold')
           .text('4. Portfolio Rebalancing & Market Intelligence', 50, 100);

        doc.fontSize(10.5)
           .font('Helvetica')
           .fillColor('#334155')
           .text('As part of our premium advisory integration, the Portfolio intelligence service reviews current asset positions to recommend target distributions.', 50, 125);

        // Economic/Macro data
        yPos = 160;
        doc.rect(50, yPos, 495, 70).fill(lightBg);
        doc.fillColor(primaryColor)
           .font('Helvetica-Bold')
           .fontSize(11)
           .text('ECONOMIC INTELLIGENCE BRIEFING', 70, yPos + 12);
        
        doc.font('Helvetica')
           .fontSize(9.5)
           .text(`Macro Outlook: ${reportData.macroImpact || 'Stable economic trajectory.'}`, 70, yPos + 32, { width: 450 });

        // Portfolio advisor
        yPos += 95;
        doc.fillColor(primaryColor)
           .font('Helvetica-Bold')
           .fontSize(13)
           .text('PORTFOLIO ADVISORY SUGGESTION', 50, yPos);

        doc.font('Helvetica')
           .fontSize(10)
           .fillColor('#334155')
           .text(reportData.portfolioAdvice || 'Diversify technology investments into core defensives (Healthcare/FMCG) to reduce beta variance.', 50, yPos + 22, { width: 495, lineGap: 3 });

        // Signoff Signature
        yPos += 140;
        doc.strokeColor('#CBD5E1').lineWidth(1).moveTo(50, yPos).lineTo(545, yPos).stroke();

        yPos += 20;
        doc.fillColor(primaryColor)
           .font('Helvetica-Bold')
           .fontSize(10.5)
           .text('Finnmate Investment Committee Consensus', 50, yPos);
        
        doc.font('Helvetica')
           .fontSize(9.5)
           .fillColor(mutedColor)
           .text('Virtually signed on behalf of 18 collaborating financial intelligence agents.', 50, yPos + 18);

        // Finalize writing
        doc.end();

        stream.on('finish', () => {
          resolve(outputPath);
        });

        stream.on('error', (err) => {
          reject(err);
        });

      } catch (err) {
        reject(err);
      }
    });
  }

  private static addHeader(doc: PDFKit.PDFDocument, ticker: string) {
    doc.fillColor('#94A3B8')
       .fontSize(8)
       .font('Helvetica')
       .text('FINNMATE INSTITUTIONAL EQUITY RESEARCH', 50, 30);
    
    doc.text(`TICKER SPECIFIC: ${ticker}`, 400, 30, { align: 'right' });
    doc.strokeColor('#E2E8F0').lineWidth(0.5).moveTo(50, 42).lineTo(545, 42).stroke();
  }
}
