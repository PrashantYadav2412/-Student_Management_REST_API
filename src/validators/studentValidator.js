import { AppError } from '../utils/errors.js';

export const ALLOWED_STATUSES = ['active', 'inactive', 'graduated', 'suspended'];

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const ROLL_REGEX = /^[A-Za-z0-9_-]{3,30}$/;
const PHONE_REGEX = /^[+\d][\d\s()-]{6,19}$/;

const SORT_FIELD_MAP = {
  id: 'id',
  roll_number: 'roll_number',
  first_name: 'first_name',
  last_name: 'last_name',
  department: 'department',
  enrollment_year: 'enrollment_year',
  gpa: 'gpa',
  created_at: 'created_at'
};

function isBlank(value) {
  return value === undefined || value === null || (typeof value === 'string' && value.trim() === '');
}

function isValidCalendarDate(dateStr) {
  if (!DATE_REGEX.test(dateStr)) return false;
  const [year, month, day] = dateStr.split('-').map(Number);
  const parsed = new Date(Date.UTC(year, month - 1, day));
  return (
    parsed.getUTCFullYear() === year &&
    parsed.getUTCMonth() === month - 1 &&
    parsed.getUTCDate() === day
  );
}

const FIELD_RULES = {
  roll_number: (value) => {
    if (typeof value !== 'string' || !ROLL_REGEX.test(value.trim())) {
      return { error: 'roll_number must be 3-30 characters using letters, numbers, hyphens, or underscores' };
    }
    return { value: value.trim().toUpperCase() };
  },
  first_name: (value) => {
    if (typeof value !== 'string' || value.trim().length < 1 || value.trim().length > 80) {
      return { error: 'first_name must be a non-empty string up to 80 characters' };
    }
    return { value: value.trim() };
  },
  last_name: (value) => {
    if (typeof value !== 'string' || value.trim().length < 1 || value.trim().length > 80) {
      return { error: 'last_name must be a non-empty string up to 80 characters' };
    }
    return { value: value.trim() };
  },
  email: (value) => {
    if (typeof value !== 'string' || value.trim().length > 150 || !EMAIL_REGEX.test(value.trim())) {
      return { error: 'email must be a valid email address up to 150 characters' };
    }
    return { value: value.trim().toLowerCase() };
  },
  phone: (value) => {
    if (value === null || value === '') return { value: null };
    if (typeof value !== 'string' || !PHONE_REGEX.test(value.trim())) {
      return { error: 'phone must be 7-20 characters containing digits, spaces, +, -, or parentheses' };
    }
    return { value: value.trim() };
  },
  date_of_birth: (value) => {
    if (value === null || value === '') return { value: null };
    if (typeof value !== 'string' || !isValidCalendarDate(value.trim())) {
      return { error: 'date_of_birth must be a valid YYYY-MM-DD date' };
    }
    return { value: value.trim() };
  },
  department: (value) => {
    if (typeof value !== 'string' || value.trim().length < 2 || value.trim().length > 100) {
      return { error: 'department must be 2-100 characters' };
    }
    return { value: value.trim() };
  },
  enrollment_year: (value) => {
    const year = Number(value);
    if (!Number.isInteger(year) || year < 1950 || year > 2100) {
      return { error: 'enrollment_year must be an integer between 1950 and 2100' };
    }
    return { value: year };
  },
  gpa: (value) => {
    if (value === null || value === '') return { value: null };
    const gpa = Number(value);
    if (!Number.isFinite(gpa) || gpa < 0 || gpa > 10) {
      return { error: 'gpa must be a number between 0 and 10' };
    }
    return { value: Number(gpa.toFixed(2)) };
  },
  status: (value) => {
    if (typeof value !== 'string' || !ALLOWED_STATUSES.includes(value.trim().toLowerCase())) {
      return { error: `status must be one of: ${ALLOWED_STATUSES.join(', ')}` };
    }
    return { value: value.trim().toLowerCase() };
  }
};

const REQUIRED_FIELDS = [
  'roll_number',
  'first_name',
  'last_name',
  'email',
  'department',
  'enrollment_year'
];

/**
 * Parses and validates a positive integer student ID route parameter.
 */
export function parseStudentId(rawId) {
  const id = Number(rawId);
  if (!Number.isInteger(id) || id <= 0) {
    throw new AppError('Student id must be a positive integer', 400);
  }
  return id;
}

/**
 * Validates and normalizes student payloads for creation, full replacement (PUT),
 * or partial updates (PATCH).
 */
export function validateStudentPayload(payload, { partial = false } = {}) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    throw new AppError('Request body must be a JSON object', 400);
  }

  const errors = [];
  const sanitized = {};

  if (!partial) {
    for (const field of REQUIRED_FIELDS) {
      if (isBlank(payload[field])) {
        errors.push({ field, message: `${field} is required` });
      }
    }
  }

  for (const [field, validate] of Object.entries(FIELD_RULES)) {
    if (!(field in payload)) continue;

    // For required fields during partial updates, null/empty strings are invalid.
    if (partial && REQUIRED_FIELDS.includes(field) && isBlank(payload[field])) {
      errors.push({ field, message: `${field} cannot be empty` });
      continue;
    }

    // Skip missing required fields already reported above during full validation.
    if (!partial && REQUIRED_FIELDS.includes(field) && isBlank(payload[field])) {
      continue;
    }

    if (payload[field] === undefined) continue;

    const result = validate(payload[field]);
    if (result.error) {
      errors.push({ field, message: result.error });
    } else {
      sanitized[field] = result.value;
    }
  }

  if (!partial && !('status' in sanitized)) {
    sanitized.status = 'active';
  }

  if (partial && Object.keys(sanitized).length === 0 && errors.length === 0) {
    throw new AppError('At least one valid student field must be provided for update', 400);
  }

  if (errors.length > 0) {
    throw new AppError('Validation failed', 400, errors);
  }

  return sanitized;
}

/**
 * Parses and validates query parameters for listing/filtering students.
 */
export function parseListQuery(query = {}) {
  const page = query.page === undefined ? 1 : Number(query.page);
  const limit = query.limit === undefined ? 20 : Number(query.limit);

  if (!Number.isInteger(page) || page < 1) {
    throw new AppError('page must be a positive integer', 400);
  }
  if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
    throw new AppError('limit must be an integer between 1 and 100', 400);
  }

  const filters = {
    page,
    limit,
    offset: (page - 1) * limit
  };

  if (query.department) {
    filters.department = String(query.department).trim();
  }

  if (query.status) {
    const status = String(query.status).trim().toLowerCase();
    if (!ALLOWED_STATUSES.includes(status)) {
      throw new AppError(`status filter must be one of: ${ALLOWED_STATUSES.join(', ')}`, 400);
    }
    filters.status = status;
  }

  if (query.enrollment_year !== undefined && query.enrollment_year !== '') {
    const year = Number(query.enrollment_year);
    if (!Number.isInteger(year) || year < 1950 || year > 2100) {
      throw new AppError('enrollment_year filter must be a valid integer year', 400);
    }
    filters.enrollment_year = year;
  }

  if (query.search) {
    filters.search = String(query.search).trim();
  }

  const sortBy = query.sort_by ? String(query.sort_by).trim() : 'id';
  if (!SORT_FIELD_MAP[sortBy]) {
    throw new AppError(`sort_by must be one of: ${Object.keys(SORT_FIELD_MAP).join(', ')}`, 400);
  }
  filters.sortBy = SORT_FIELD_MAP[sortBy];

  const sortOrder = query.sort_order ? String(query.sort_order).trim().toUpperCase() : 'DESC';
  if (sortOrder !== 'ASC' && sortOrder !== 'DESC') {
    throw new AppError('sort_order must be ASC or DESC', 400);
  }
  filters.sortOrder = sortOrder;

  return filters;
}
