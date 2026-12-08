const STUDENT_COLUMNS = [
  'id',
  'roll_number',
  'first_name',
  'last_name',
  'email',
  'phone',
  'date_of_birth',
  'department',
  'enrollment_year',
  'gpa',
  'status',
  'created_at',
  'updated_at'
].join(', ');

const MUTABLE_COLUMNS = [
  'roll_number',
  'first_name',
  'last_name',
  'email',
  'phone',
  'date_of_birth',
  'department',
  'enrollment_year',
  'gpa',
  'status'
];

function buildWhereClause(filters) {
  const conditions = [];
  const params = [];

  if (filters.department) {
    conditions.push('department = ?');
    params.push(filters.department);
  }
  if (filters.status) {
    conditions.push('status = ?');
    params.push(filters.status);
  }
  if (filters.enrollment_year !== undefined) {
    conditions.push('enrollment_year = ?');
    params.push(filters.enrollment_year);
  }
  if (filters.search) {
    const likePattern = `%${filters.search}%`;
    conditions.push(
      '(roll_number LIKE ? OR first_name LIKE ? OR last_name LIKE ? OR email LIKE ? OR department LIKE ?)'
    );
    params.push(likePattern, likePattern, likePattern, likePattern, likePattern);
  }

  return {
    clause: conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '',
    params
  };
}

/**
 * Retrieves paginated students matching optional filters.
 */
export async function findAllStudents(pool, filters) {
  const { clause, params } = buildWhereClause(filters);

  const [countRows] = await pool.query(
    `SELECT COUNT(*) AS total FROM students ${clause}`,
    params
  );
  const total = Number(countRows[0]?.total || 0);

  const [rows] = await pool.query(
    `SELECT ${STUDENT_COLUMNS}
     FROM students
     ${clause}
     ORDER BY ${filters.sortBy} ${filters.sortOrder}
     LIMIT ? OFFSET ?`,
    [...params, filters.limit, filters.offset]
  );

  return {
    students: rows,
    pagination: {
      page: filters.page,
      limit: filters.limit,
      total,
      totalPages: total === 0 ? 0 : Math.ceil(total / filters.limit)
    }
  };
}

/**
 * Finds a single student by primary key id.
 */
export async function findStudentById(pool, id) {
  const [rows] = await pool.query(
    `SELECT ${STUDENT_COLUMNS} FROM students WHERE id = ?`,
    [id]
  );
  return rows[0] || null;
}

/**
 * Registers a new student and returns the stored row.
 */
export async function createStudent(pool, data) {
  const [result] = await pool.query(
    `INSERT INTO students
      (roll_number, first_name, last_name, email, phone, date_of_birth, department, enrollment_year, gpa, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      data.roll_number,
      data.first_name,
      data.last_name,
      data.email,
      data.phone ?? null,
      data.date_of_birth ?? null,
      data.department,
      data.enrollment_year,
      data.gpa ?? null,
      data.status ?? 'active'
    ]
  );

  return findStudentById(pool, result.insertId);
}

/**
 * Updates an existing student by id and returns the updated row, or null if not found.
 */
export async function updateStudentById(pool, id, data, { replaceMissingOptional = false } = {}) {
  const assignments = [];
  const params = [];

  for (const column of MUTABLE_COLUMNS) {
    if (column in data) {
      assignments.push(`${column} = ?`);
      params.push(data[column]);
    } else if (replaceMissingOptional) {
      // On PUT, optional columns omitted from the body reset to their defaults.
      const defaultValue = column === 'status' ? 'active' : null;
      assignments.push(`${column} = ?`);
      params.push(defaultValue);
    }
  }

  if (assignments.length === 0) {
    return findStudentById(pool, id);
  }

  const [result] = await pool.query(
    `UPDATE students SET ${assignments.join(', ')} WHERE id = ?`,
    [...params, id]
  );

  if (result.affectedRows === 0) {
    return null;
  }

  return findStudentById(pool, id);
}

/**
 * Deletes a student by id and returns the deleted record snapshot, or null if not found.
 */
export async function deleteStudentById(pool, id) {
  const existing = await findStudentById(pool, id);
  if (!existing) {
    return null;
  }

  const [result] = await pool.query('DELETE FROM students WHERE id = ?', [id]);
  return result.affectedRows > 0 ? existing : null;
}
