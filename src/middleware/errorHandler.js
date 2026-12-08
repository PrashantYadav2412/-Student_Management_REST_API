import { AppError } from '../utils/errors.js';

/**
 * Handles requests that do not match any defined route.
 */
export function notFoundHandler(req, res) {
  res.status(404).json({
    success: false,
    message: `Route ${req.method} ${req.originalUrl} not found`
  });
}

function mapDatabaseError(err) {
  if (err?.code === 'ER_DUP_ENTRY') {
    const rawMessage = err.sqlMessage || err.message || '';
    if (rawMessage.includes('uq_students_email') || rawMessage.includes('email')) {
      return new AppError('A student with this email already exists', 409);
    }
    if (rawMessage.includes('uq_students_roll_number') || rawMessage.includes('roll_number')) {
      return new AppError('A student with this roll_number already exists', 409);
    }
    return new AppError('Duplicate student record violates unique constraint', 409);
  }

  if (
    err?.code === 'ECONNREFUSED' ||
    err?.code === 'PROTOCOL_CONNECTION_LOST' ||
    err?.code === 'ENOTFOUND' ||
    err?.code === 'ER_ACCESS_DENIED_ERROR' ||
    err?.code === 'ER_BAD_DB_ERROR'
  ) {
    return new AppError(
      'Database connection unavailable. Verify MySQL is running and .env credentials/database exist.',
      503
    );
  }

  return null;
}

/**
 * Centralized Express error handler.
 */
export function errorHandler(err, req, res, _next) {
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json({
      success: false,
      message: 'Invalid JSON payload in request body'
    });
  }

  const mappedDbError = mapDatabaseError(err);
  const resolvedError = mappedDbError || err;

  if (resolvedError instanceof AppError) {
    const response = {
      success: false,
      message: resolvedError.message
    };
    if (resolvedError.details) {
      response.errors = resolvedError.details;
    }
    return res.status(resolvedError.statusCode).json(response);
  }

  console.error('Unhandled error:', err);
  return res.status(500).json({
    success: false,
    message: 'Internal server error'
  });
}
