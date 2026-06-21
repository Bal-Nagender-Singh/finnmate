import express from 'express';
import cors from 'cors';
import * as dotenv from 'dotenv';
import * as Sentry from '@sentry/node';
import analysisRoutes from './routes/analysis.routes';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

// Initialize Sentry Monitoring (if configured)
if (process.env.SENTRY_DSN) {
  Sentry.init({
    dsn: process.env.SENTRY_DSN,
    environment: process.env.NODE_ENV || 'development'
  });
  console.log('✓ Sentry Monitoring initialized.');
}

// Middleware
app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Health Check API
app.get('/', (req, res) => {
  res.status(200).json({
    status: 'online',
    platform: 'Finnmate Virtual Equity Research Engine',
    version: '1.0.0',
    localTime: new Date().toISOString()
  });
});

// Register Analysis APIs
app.use('/api/analysis', analysisRoutes);

// Global Error Handler
app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
  console.error('Unhandled server error:', err);
  res.status(500).json({
    error: 'Internal Server Error',
    message: err.message
  });
});

// Start Server
app.listen(PORT, () => {
  console.log(`🚀 Finnmate Backend listening on port ${PORT}`);
  console.log(`🔗 API endpoint active at http://localhost:${PORT}/api/analysis`);
});

export default app;
