// Builds the Express app: security middlewares -> parsers -> logging -> routes -> errors.
// Kept separate from server.js so tests can import the app without starting a server.
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import compression from 'compression';
import morgan from 'morgan';

import { env } from './config/env.js';
import routes from './routes/index.js';
import { apiLimiter } from './middlewares/rateLimiter.js';
import { notFound, errorHandler } from './middlewares/errorHandler.js';
import { rejectNullBytes } from './middlewares/rejectNullBytes.js';

const app = express();

// --- Security -------------------------------------------------------
// helmet: sets safe HTTP headers (hides "X-Powered-By: Express", blocks
// clickjacking, sniffing, etc.)
app.use(helmet());

// cors: the browser blocks a page on localhost:5173 from calling an API on
// localhost:4000 unless the API says that origin is allowed.
app.use(
  cors({
    origin(origin, callback) {
      // allow tools with no origin (Postman, curl) and the configured frontend(s)
      if (!origin || env.clientUrls.includes(origin)) return callback(null, true);
      return callback(null, false);
    },
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    // Let the frontend read the report's file name when it downloads it
    exposedHeaders: ['Content-Disposition'],
  })
);

// --- Parsing & performance ------------------------------------------
app.use(express.json({ limit: '100kb' }));            // JSON bodies, size-capped
app.use(express.urlencoded({ extended: false, limit: '100kb' }));
app.use(compression());                                // gzip responses
app.use(rejectNullBytes);                              // '\0' in input -> 400 (PostgreSQL can't store it)

// --- Logging --------------------------------------------------------
if (env.NODE_ENV !== 'test') {
  app.use(morgan(env.isProduction ? 'combined' : 'dev'));
}

// --- Routes ---------------------------------------------------------
app.get('/', (_req, res) => {
  res.json({ success: true, message: 'MediCare API. See /api/health' });
});
app.use('/api', apiLimiter, routes);

// --- Errors (must be last) ------------------------------------------
app.use(notFound);
app.use(errorHandler);

export default app;
