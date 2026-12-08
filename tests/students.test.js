import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { createApp } from '../src/app.js';

/**
 * Lightweight in-memory mock implementing the mysql2/promise pool.query interface
 * used by studentModel and verifyDatabaseConnection so API routes, validation,
 * SQL parameters, and error mapping can be verified deterministically without a live DB.
 */
function createMockPool() {
  let nextId = 1;
  const rows = [];

  return {
    rows,
    async query(sql, params = []) {
      const normalized = sql.replace(/\s+/g, ' ').trim();

      if (normalized.startsWith('SELECT 1 AS ok')) {
        return [[{ ok: 1, database_name: 'student_management_db' }]];
      }

      if (normalized.startsWith('SELECT COUNT(*) AS total FROM students')) {
        const filtered = applyFilter(rows, normalized, params);
        return [[{ total: filtered.length }]];
      }

      if (normalized.includes('FROM students') && normalized.includes('LIMIT ? OFFSET ?')) {
        const filterParams = params.slice(0, params.length - 2);
        const limit = params[params.length - 2];
        const offset = params[params.length - 1];
        const filtered = applyFilter(rows, normalized, filterParams);
        return [filtered.slice(offset, offset + limit).map((r) => ({ ...r }))];
      }

      if (normalized.startsWith('SELECT ') && normalized.includes('FROM students WHERE id = ?')) {
        const found = rows.find((r) => r.id === params[0]);
        return [found ? [{ ...found }] : []];
      }

      if (normalized.startsWith('INSERT INTO students')) {
        const [
          roll_number,
          first_name,
          last_name,
          email,
          phone,
          date_of_birth,
          department,
          enrollment_year,
          gpa,
          status
        ] = params;

        if (rows.some((r) => r.roll_number === roll_number)) {
          const err = new Error("Duplicate entry for key 'students.uq_students_roll_number'");
          err.code = 'ER_DUP_ENTRY';
          err.sqlMessage = err.message;
          throw err;
        }
        if (rows.some((r) => r.email === email)) {
          const err = new Error("Duplicate entry for key 'students.uq_students_email'");
          err.code = 'ER_DUP_ENTRY';
          err.sqlMessage = err.message;
          throw err;
        }

        const now = new Date().toISOString();
        const student = {
          id: nextId++,
          roll_number,
          first_name,
          last_name,
          email,
          phone,
          date_of_birth,
          department,
          enrollment_year,
          gpa: gpa === null ? null : Number(gpa).toFixed(2),
          status,
          created_at: now,
          updated_at: now
        };
        rows.push(student);
        return [{ insertId: student.id, affectedRows: 1 }];
      }

      if (normalized.startsWith('UPDATE students SET')) {
        const id = params[params.length - 1];
        const target = rows.find((r) => r.id === id);
        if (!target) {
          return [{ affectedRows: 0 }];
        }

        const setPart = normalized.slice(
          'UPDATE students SET '.length,
          normalized.indexOf(' WHERE id = ?')
        );
        const assignments = setPart.split(',').map((s) => s.trim().replace(' = ?', ''));

        const updates = {};
        assignments.forEach((col, idx) => {
          updates[col] = params[idx];
        });

        if (
          updates.roll_number &&
          rows.some((r) => r.id !== id && r.roll_number === updates.roll_number)
        ) {
          const err = new Error("Duplicate entry for key 'students.uq_students_roll_number'");
          err.code = 'ER_DUP_ENTRY';
          err.sqlMessage = err.message;
          throw err;
        }
        if (updates.email && rows.some((r) => r.id !== id && r.email === updates.email)) {
          const err = new Error("Duplicate entry for key 'students.uq_students_email'");
          err.code = 'ER_DUP_ENTRY';
          err.sqlMessage = err.message;
          throw err;
        }

        Object.assign(target, updates);
        if (target.gpa !== null && target.gpa !== undefined) {
          target.gpa = Number(target.gpa).toFixed(2);
        }
        target.updated_at = new Date().toISOString();
        return [{ affectedRows: 1 }];
      }

      if (normalized === 'DELETE FROM students WHERE id = ?') {
        const idx = rows.findIndex((r) => r.id === params[0]);
        if (idx === -1) {
          return [{ affectedRows: 0 }];
        }
        rows.splice(idx, 1);
        return [{ affectedRows: 1 }];
      }

      throw new Error(`Unexpected SQL in mock pool: ${normalized}`);
    }
  };
}

function applyFilter(rows, sql, params) {
  let idx = 0;
  let result = [...rows];

  if (sql.includes('department = ?')) {
    const dept = params[idx++];
    result = result.filter((r) => r.department === dept);
  }
  if (sql.includes('status = ?')) {
    const status = params[idx++];
    result = result.filter((r) => r.status === status);
  }
  if (sql.includes('enrollment_year = ?')) {
    const year = params[idx++];
    result = result.filter((r) => r.enrollment_year === year);
  }
  if (sql.includes('roll_number LIKE ?')) {
    const term = params[idx].slice(1, -1).toLowerCase();
    result = result.filter(
      (r) =>
        r.roll_number.toLowerCase().includes(term) ||
        r.first_name.toLowerCase().includes(term) ||
        r.last_name.toLowerCase().includes(term) ||
        r.email.toLowerCase().includes(term) ||
        r.department.toLowerCase().includes(term)
    );
  }

  return result;
}

describe('Student Management REST API', () => {
  let server;
  let baseUrl;
  let pool;

  beforeEach(async () => {
    pool = createMockPool();
    const app = createApp(pool);
    await new Promise((resolve) => {
      server = app.listen(0, () => {
        const { port } = server.address();
        baseUrl = `http://127.0.0.1:${port}`;
        resolve();
      });
    });
  });

  afterEach(async () => {
    await new Promise((resolve) => server.close(resolve));
  });

  it('verifies database connectivity on GET /api/health', async () => {
    const res = await fetch(`${baseUrl}/api/health`);
    const body = await res.json();

    assert.equal(res.status, 200);
    assert.equal(body.success, true);
    assert.equal(body.database.connected, true);
    assert.equal(body.database.database, 'student_management_db');
  });

  it('registers, retrieves, updates (PUT & PATCH), and deletes a student', async () => {
    // 1. Register (POST)
    const createRes = await fetch(`${baseUrl}/api/students`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        roll_number: 'stu-2026-001',
        first_name: 'Aarav',
        last_name: 'Sharma',
        email: 'AARAV.SHARMA@EXAMPLE.EDU',
        phone: '+91-9876543210',
        date_of_birth: '2004-05-14',
        department: 'Computer Science',
        enrollment_year: 2024,
        gpa: 8.75
      })
    });
    const created = await createRes.json();
    assert.equal(createRes.status, 201);
    assert.equal(created.data.id, 1);
    assert.equal(created.data.roll_number, 'STU-2026-001');
    assert.equal(created.data.email, 'aarav.sharma@example.edu');
    assert.equal(created.data.status, 'active');

    // 2. Retrieve all (GET)
    const listRes = await fetch(`${baseUrl}/api/students?department=Computer%20Science`);
    const listBody = await listRes.json();
    assert.equal(listRes.status, 200);
    assert.equal(listBody.data.length, 1);
    assert.equal(listBody.pagination.total, 1);

    // 3. Retrieve by ID (GET)
    const getRes = await fetch(`${baseUrl}/api/students/1`);
    const getBody = await getRes.json();
    assert.equal(getRes.status, 200);
    assert.equal(getBody.data.first_name, 'Aarav');

    // 4. Partial update (PATCH)
    const patchRes = await fetch(`${baseUrl}/api/students/1`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ gpa: 9.1, status: 'graduated' })
    });
    const patchBody = await patchRes.json();
    assert.equal(patchRes.status, 200);
    assert.equal(patchBody.data.gpa, '9.10');
    assert.equal(patchBody.data.status, 'graduated');

    // 5. Full update (PUT)
    const putRes = await fetch(`${baseUrl}/api/students/1`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        roll_number: 'STU-2026-001',
        first_name: 'Aarav',
        last_name: 'Sharma',
        email: 'aarav.sharma@example.edu',
        department: 'AI & Data Science',
        enrollment_year: 2024
      })
    });
    const putBody = await putRes.json();
    assert.equal(putRes.status, 200);
    assert.equal(putBody.data.department, 'AI & Data Science');
    assert.equal(putBody.data.phone, null);
    assert.equal(putBody.data.status, 'active');

    // 6. Delete (DELETE)
    const delRes = await fetch(`${baseUrl}/api/students/1`, { method: 'DELETE' });
    const delBody = await delRes.json();
    assert.equal(delRes.status, 200);
    assert.equal(delBody.success, true);

    // 7. Confirm 404 after delete
    const afterDelRes = await fetch(`${baseUrl}/api/students/1`);
    assert.equal(afterDelRes.status, 404);
  });

  it('rejects invalid payloads and duplicate entries with 400 / 409', async () => {
    const invalidRes = await fetch(`${baseUrl}/api/students`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ first_name: 'OnlyFirstName', email: 'not-an-email' })
    });
    const invalidBody = await invalidRes.json();
    assert.equal(invalidRes.status, 400);
    assert.equal(invalidBody.success, false);
    assert.ok(Array.isArray(invalidBody.errors));

    const validPayload = {
      roll_number: 'STU-2026-002',
      first_name: 'Priya',
      last_name: 'Verma',
      email: 'priya@example.edu',
      department: 'Electronics',
      enrollment_year: 2025
    };

    const firstRes = await fetch(`${baseUrl}/api/students`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(validPayload)
    });
    assert.equal(firstRes.status, 201);

    const dupRes = await fetch(`${baseUrl}/api/students`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(validPayload)
    });
    const dupBody = await dupRes.json();
    assert.equal(dupRes.status, 409);
    assert.match(dupBody.message, /already exists/i);
  });

  it('returns 400 for non-numeric student id and 404 for unknown routes', async () => {
    const badIdRes = await fetch(`${baseUrl}/api/students/abc`);
    assert.equal(badIdRes.status, 400);

    const unknownRouteRes = await fetch(`${baseUrl}/api/nonexistent`);
    assert.equal(unknownRouteRes.status, 404);
  });
});
