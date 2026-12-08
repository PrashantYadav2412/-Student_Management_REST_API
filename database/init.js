import 'dotenv/config';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mysql from 'mysql2/promise';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DB_NAME = process.env.DB_NAME || 'student_management_db';

function assertSafeIdentifier(identifier) {
  if (!/^[a-zA-Z0-9_]+$/.test(identifier)) {
    throw new Error(`Invalid SQL identifier: "${identifier}"`);
  }
}

const SAMPLE_STUDENTS = [
  ['STU-2026-001', 'Aarav', 'Sharma', 'aarav.sharma@example.edu', '+91-9876543210', '2004-05-14', 'Computer Science', 2024, 8.75, 'active'],
  ['STU-2026-002', 'Priya', 'Verma', 'priya.verma@example.edu', '+91-9876543211', '2003-11-22', 'Data Science', 2023, 9.10, 'active'],
  ['STU-2026-003', 'Rohan', 'Patel', 'rohan.patel@example.edu', '+91-9876543212', '2004-02-08', 'Electronics', 2024, 7.95, 'active']
];

async function initDatabase() {
  assertSafeIdentifier(DB_NAME);

  const connection = await mysql.createConnection({
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD ?? '',
    multipleStatements: true
  });

  try {
    const schemaPath = path.join(__dirname, 'schema.sql');
    let schemaSql = await fs.readFile(schemaPath, 'utf8');

    // Allow DB_NAME from .env to override the default schema name cleanly.
    schemaSql = schemaSql.replaceAll('student_management_db', DB_NAME);
    await connection.query(schemaSql);
    console.log(`Database "${DB_NAME}" and table "students" are ready.`);

    if (process.argv.includes('--seed')) {
      await connection.query(
        `INSERT IGNORE INTO \`${DB_NAME}\`.students
          (roll_number, first_name, last_name, email, phone, date_of_birth, department, enrollment_year, gpa, status)
         VALUES ?`,
        [SAMPLE_STUDENTS]
      );
      console.log('Sample student records seeded (existing roll numbers/emails skipped).');
    }
  } finally {
    await connection.end();
  }
}

initDatabase().catch((error) => {
  console.error('Database initialization failed:', error.message);
  process.exitCode = 1;
});
