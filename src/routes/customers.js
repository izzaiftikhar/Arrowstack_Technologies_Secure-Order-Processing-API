const router = require('express').Router();
const s = require('../schemas');
const audit = require('../services/audit');
const { pool, tx } = require('../db');
const { notFound } = require('../errors');
const { authenticate, authorize, validate } = require('../middleware/common');

router.use(authenticate);

// A customer may only see or edit their own record.
const ownOrStaff = (req) => {
  if (req.user.role === 'customer' && req.user.customerId !== req.params.id) throw notFound('Customer');
};

router.get('/', authorize('admin', 'staff'), validate(s.page, 'query'), async (req, res) => {
  const { limit, offset } = req.query;
  const { rows } = await pool.query('SELECT * FROM customers ORDER BY id LIMIT $1 OFFSET $2', [limit, offset]);
  res.json({ data: rows, page: { limit, offset } });
});

router.post('/', authorize('admin', 'staff'), validate(s.customer), async (req, res) => {
  const { name, email, phone, address } = req.body;
  const customer = await tx(async (db) => {
    const { rows: [c] } = await db.query(
      'INSERT INTO customers (name, email, phone, address) VALUES ($1,$2,$3,$4) RETURNING *', [name, email, phone, address]);
    await audit(db, req, 'CUSTOMER_CREATED', 'customer', c.id);
    return c;
  });
  res.status(201).json({ data: customer });
});

router.get('/:id', validate(s.id, 'params'), async (req, res) => {
  ownOrStaff(req);
  const { rows } = await pool.query('SELECT * FROM customers WHERE id=$1', [req.params.id]);
  if (!rows[0]) throw notFound('Customer');
  res.json({ data: rows[0] });
});

router.patch('/:id', validate(s.id, 'params'), validate(s.customerUpdate), async (req, res) => {
  ownOrStaff(req);
  const { name, phone, address } = req.body;
  const customer = await tx(async (db) => {
    const { rows: [c] } = await db.query(
      'UPDATE customers SET name=COALESCE($1,name), phone=COALESCE($2,phone), address=COALESCE($3,address) WHERE id=$4 RETURNING *',
      [name, phone, address, req.params.id]);
    if (!c) throw notFound('Customer');
    await audit(db, req, 'CUSTOMER_UPDATED', 'customer', c.id, { fields: Object.keys(req.body) });
    return c;
  });
  res.json({ data: customer });
});

module.exports = router;
