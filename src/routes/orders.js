const router = require('express').Router();
const s = require('../schemas');
const { pool } = require('../db');
const { ApiError, notFound } = require('../errors');
const { authenticate, validate } = require('../middleware/common');
const orders = require('../services/orders');

router.use(authenticate);

router.post('/', validate(s.order), async (req, res) => {
  const isCustomer = req.user.role === 'customer';
  // Customers always order for themselves; a supplied customerId is ignored.
  const customerId = isCustomer ? req.user.customerId : req.body.customerId;
  if (!customerId) throw new ApiError(400, 'VALIDATION_ERROR', 'customerId is required');
  const key = req.get('Idempotency-Key');
  if (key && key.length > 100) throw new ApiError(400, 'VALIDATION_ERROR', 'Idempotency-Key is too long');
  const { order, replayed } = await orders.createOrder(req, customerId, req.body.items, key);
  res.status(replayed ? 200 : 201).json({ data: order });
});

router.get('/', validate(s.page, 'query'), async (req, res) => {
  const { limit, offset } = req.query;
  const own = req.user.role === 'customer' ? req.user.customerId : null;
  const { rows } = await pool.query(
    `SELECT id, customer_id, status, total_cents::int, created_at FROM orders
     WHERE ($1::int IS NULL OR customer_id=$1) ORDER BY id DESC LIMIT $2 OFFSET $3`, [own, limit, offset]);
  res.json({ data: rows, page: { limit, offset } });
});

router.get('/:id', validate(s.id, 'params'), async (req, res) => {
  const order = await orders.getOrder(req.params.id);
  if (req.user.role === 'customer' && order.customer_id !== req.user.customerId) throw notFound('Order');
  res.json({ data: order });
});

router.patch('/:id/status', validate(s.id, 'params'), validate(s.status), async (req, res) => {
  res.json({ data: await orders.changeStatus(req, req.params.id, req.body.status) });
});

module.exports = router;
