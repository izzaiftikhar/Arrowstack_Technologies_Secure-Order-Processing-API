const router = require('express').Router();
const s = require('../schemas');
const { pool } = require('../db');
const { authenticate, authorize, validate, metrics } = require('../middleware/common');

router.get('/audit-logs', authenticate, authorize('admin'), validate(s.page, 'query'), async (req, res) => {
  const { limit, offset } = req.query;
  const { rows } = await pool.query('SELECT * FROM audit_logs ORDER BY id DESC LIMIT $1 OFFSET $2', [limit, offset]);
  res.json({ data: rows, page: { limit, offset } });
});

router.get('/metrics', authenticate, authorize('admin'), (req, res) => {
  const { totalMs, ...counts } = metrics;
  res.json({ data: { ...counts, avgResponseMs: counts.requests ? Math.round(totalMs / counts.requests) : 0 } });
});

module.exports = router;
