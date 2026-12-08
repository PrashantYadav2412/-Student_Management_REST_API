import mysql from 'mysql2/promise';

/**
 * Creates a MySQL connection pool from environment configuration.
 */
export function createPool(overrides = {}) {
  return mysql.createPool({
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD ?? '',
    database: process.env.DB_NAME || 'student_management_db',
    waitForConnections: true,
    connectionLimit: Number(process.env.DB_CONNECTION_LIMIT || 10),
    queueLimit: 0,
    dateStrings: ['DATE'],
    ...overrides
  });
}

/**
 * Verifies live MySQL database connectivity with a lightweight query.
 */
export async function verifyDatabaseConnection(pool) {
  const startedAt = Date.now();
  const [rows] = await pool.query('SELECT 1 AS ok, DATABASE() AS database_name');
  return {
    connected: rows?.[0]?.ok === 1,
    database: rows?.[0]?.database_name || process.env.DB_NAME || 'student_management_db',
    latencyMs: Date.now() - startedAt
  };
}
