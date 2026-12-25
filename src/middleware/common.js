const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const config = require('../config');
const logger = require('../logger');
const { pool } = require('../db');
const { ApiError } = require('../errors');

const metrics = { requests: 0, clientErrors: 0, serverErrors: 0, totalMs: 0 };

function requestLogger(req, res, next) {
  req.id = crypto.randomUUID();
  res.set('X-Request-Id', req.id);
  const start = Date.now();
  const path = req.originalUrl.split('?')[0];
  res.on('finish', () => {
    const ms = Date.now() - start;
    metrics.requests++;
    metrics.totalMs += ms;
    if (res.statusCode >= 500) metrics.serverErrors++;
    else if (res.statusCode >= 400) metrics.clientErrors++;
    logger.info('request', { requestId: req.id, method: req.method, path, status: res.statusCode, ms, userId: req.user?.id });
  });
  next();
}

async function authenticate(req, res, next) {
  const [scheme, token] = (req.headers.authorization || '').split(' ');
  if (scheme !== 'Bearer' || !token) return next(new ApiError(401, 'UNAUTHENTICATED', 'Bearer token required'));
  let payload;
  try {
    payload = jwt.verify(token, config.jwtSecret, { algorithms: ['HS256'] });
  } catch {
    return next(new ApiError(401, 'INVALID_TOKEN', 'Token is invalid or expired'));
  }
  // Read the role from the database so role changes apply immediately.
  const { rows } = await pool.query(
    `SELECT u.id, u.email, u.role, c.id AS "customerId" FROM users u
     LEFT JOIN customers c ON c.user_id = u.id WHERE u.id = $1`,
    [payload.sub]
  );
  if (!rows[0]) return next(new ApiError(401, 'INVALID_TOKEN', 'User no longer exists'));
  req.user = rows[0];
  next();
}

const authorize = (...roles) => (req, res, next) =>
  roles.includes(req.user.role) ? next() : next(new ApiError(403, 'FORBIDDEN', 'You do not have permission for this action'));

/** Validates req.body / params / query and replaces them with the parsed values. */
const validate = (schema, source = 'body') => (req, res, next) => {
  const result = schema.safeParse(req[source] ?? {});
  if (!result.success) {
    return next(new ApiError(400, 'VALIDATION_ERROR', 'Invalid input',
      result.error.issues.map((i) => ({ field: i.path.join('.') || source, message: i.message }))));
  }
  req[source] = result.data;
  next();
};

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  let { status, code, message, details } = err;
  if (err.type === 'entity.parse.failed') [status, code, message] = [400, 'INVALID_JSON', 'Request body is not valid JSON'];
  else if (err.type === 'entity.too.large') [status, code, message] = [413, 'PAYLOAD_TOO_LARGE', 'Request body is too large'];
  else if (err.code === '23505') [status, code, message] = [409, 'CONFLICT', 'A record with this value already exists'];
  else if (!(err instanceof ApiError)) {
    logger.error(err.message, { requestId: req.id, stack: err.stack });
    [status, code, message, details] = [500, 'INTERNAL_ERROR', 'Something went wrong', undefined];
  }
  res.status(status).json({ error: { code, message, details, requestId: req.id } });
}

module.exports = { requestLogger, authenticate, authorize, validate, errorHandler, metrics };
