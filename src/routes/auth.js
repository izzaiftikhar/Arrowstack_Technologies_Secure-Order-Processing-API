const router = require('express').Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { rateLimit } = require('express-rate-limit');
const config = require('../config');
const s = require('../schemas');
const audit = require('../services/audit');
const { pool, tx } = require('../db');
const { ApiError } = require('../errors');
const { authenticate, authorize, validate } = require('../middleware/common');

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  skip: () => config.isTest,
  handler: (req, res, next) => next(new ApiError(429, 'RATE_LIMITED', 'Too many attempts, try again later')),
});
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', 10);

router.post('/register', limiter, validate(s.register), async (req, res) => {
  const { name, email, password, phone, address } = req.body;
  const hash = await bcrypt.hash(password, 10);
  const user = await tx(async (db) => {
    const { rows: [u] } = await db.query(
      `INSERT INTO users (email, password_hash, role) VALUES ($1,$2,'customer') RETURNING id, email, role`, [email, hash]);
    const { rows: [c] } = await db.query(
      'INSERT INTO customers (user_id, name, email, phone, address) VALUES ($1,$2,$3,$4,$5) RETURNING id',
      [u.id, name, email, phone, address]);
    await audit(db, req, 'USER_REGISTERED', 'user', u.id, {}, u.id);
    return { ...u, customerId: c.id };
  });
  res.status(201).json({ data: user });
});

router.post('/login', limiter, validate(s.login), async (req, res) => {
  const { email, password } = req.body;
  const { rows: [user] } = await pool.query('SELECT * FROM users WHERE email=$1', [email]);
  // Always compare, so response time does not reveal whether the email exists.
  const ok = await bcrypt.compare(password, user?.password_hash || DUMMY_HASH);
  if (!user || !ok) {
    await audit(pool, req, 'LOGIN_FAILED', 'user', user?.id, {});
    throw new ApiError(401, 'INVALID_CREDENTIALS', 'Email or password is incorrect');
  }
  await audit(pool, req, 'LOGIN_SUCCESS', 'user', user.id, {}, user.id);
  const token = jwt.sign({ sub: String(user.id) }, config.jwtSecret, { expiresIn: config.jwtExpiresIn });
  res.json({ data: { token, role: user.role } });
});

router.post('/staff', authenticate, authorize('admin'), validate(s.staff), async (req, res) => {
  const hash = await bcrypt.hash(req.body.password, 10);
  const user = await tx(async (db) => {
    const { rows: [u] } = await db.query(
      `INSERT INTO users (email, password_hash, role) VALUES ($1,$2,'staff') RETURNING id, email, role`,
      [req.body.email, hash]);
    await audit(db, req, 'STAFF_CREATED', 'user', u.id);
    return u;
  });
  res.status(201).json({ data: user });
});

module.exports = router;
