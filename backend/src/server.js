// Entry point: check the DB connection, start listening, shut down cleanly.
import app from './app.js';
import { env } from './config/env.js';
import { pool, checkDatabaseConnection } from './config/db.js';

async function start() {
  try {
    const db = await checkDatabaseConnection();
    console.log(`✅ Connected to PostgreSQL database "${db.db}"`);
  } catch (err) {
    console.error('❌ Could not connect to PostgreSQL:', err.message);
    console.error('   Is Postgres running, and is DATABASE_URL in backend/.env correct?');
    process.exit(1);
  }

  const server = app.listen(env.PORT, () => {
    console.log(`🚀 MediCare API running on http://localhost:${env.PORT} (${env.NODE_ENV})`);
    console.log(`   Health check: http://localhost:${env.PORT}/api/health`);
  });
  // Don't let slow or idle clients hold connections open ("slowloris" attacks).
  server.headersTimeout = 15_000;  // must send all headers within 15 s
  server.requestTimeout = 60_000;  // whole request (incl. a 5 MB upload) within 60 s
  server.keepAliveTimeout = 5_000; // close idle keep-alive connections after 5 s

  // Graceful shutdown: finish in-flight requests, then close DB connections.
  const shutdown = (signal) => {
    console.log(`\n${signal} received - shutting down...`);
    server.close(async () => {
      await pool.end();
      console.log('Closed HTTP server and database pool. Bye!');
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10_000).unref(); // force-exit if stuck
  };
  process.on('SIGINT', () => shutdown('SIGINT'));   // Ctrl + C
  process.on('SIGTERM', () => shutdown('SIGTERM')); // stop signal from hosting platforms
}

process.on('unhandledRejection', (reason) => {
  console.error('Unhandled promise rejection:', reason);
});

start();
