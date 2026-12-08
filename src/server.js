import 'dotenv/config';
import { createApp } from './app.js';
import { createPool, verifyDatabaseConnection } from './config/db.js';

const PORT = Number(process.env.PORT || 5000);
const pool = createPool();
const app = createApp(pool);

const server = app.listen(PORT, async () => {
  console.log(`Server listening on http://localhost:${PORT}`);
  try {
    const dbStatus = await verifyDatabaseConnection(pool);
    console.log(
      `MySQL connected (database: "${dbStatus.database}", latency: ${dbStatus.latencyMs}ms)`
    );
  } catch (error) {
    console.error(
      `MySQL connectivity check failed (${error.code || error.message}). Check your .env and MySQL service.`
    );
  }
});

async function shutdown(signal) {
  console.log(`\nReceived ${signal}. Closing HTTP server and MySQL pool...`);
  server.close(async () => {
    await pool.end();
    process.exit(0);
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
