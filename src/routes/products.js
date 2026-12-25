const router = require('express').Router();
const s = require('../schemas');
const audit = require('../services/audit');
const { pool, tx } = require('../db');
const { ApiError, notFound } = require('../errors');
const { authenticate, authorize, validate } = require('../middleware/common');

router.get('/', validate(s.page, 'query'), async (req, res) => {
  const { limit, offset } = req.query;
  const { rows } = await pool.query('SELECT * FROM products WHERE active ORDER BY id LIMIT $1 OFFSET $2', [limit, offset]);
  res.json({ data: rows, page: { limit, offset } });
});

router.get('/:id', validate(s.id, 'params'), async (req, res) => {
  const { rows } = await pool.query('SELECT * FROM products WHERE id=$1 AND active', [req.params.id]);
  if (!rows[0]) throw notFound('Product');
  res.json({ data: rows[0] });
});

router.post('/', authenticate, authorize('admin'), validate(s.product), async (req, res) => {
  const { sku, name, priceCents, stock } = req.body;
  const product = await tx(async (db) => {
    const { rows: [p] } = await db.query(
      'INSERT INTO products (sku, name, price_cents, stock) VALUES ($1,$2,$3,$4) RETURNING *',
      [sku, name, priceCents, stock]);
    if (stock) {
      await db.query('INSERT INTO inventory_movements (product_id, change, reason, user_id) VALUES ($1,$2,$3,$4)',
        [p.id, stock, 'initial stock', req.user.id]);
    }
    await audit(db, req, 'PRODUCT_CREATED', 'product', p.id, { sku });
    return p;
  });
  res.status(201).json({ data: product });
});

router.patch('/:id', authenticate, authorize('admin'), validate(s.id, 'params'), validate(s.productUpdate), async (req, res) => {
  const { name, priceCents, active } = req.body;
  const product = await tx(async (db) => {
    const { rows: [p] } = await db.query(
      `UPDATE products SET name=COALESCE($1,name), price_cents=COALESCE($2,price_cents), active=COALESCE($3,active)
       WHERE id=$4 RETURNING *`, [name, priceCents, active, req.params.id]);
    if (!p) throw notFound('Product');
    await audit(db, req, 'PRODUCT_UPDATED', 'product', p.id, req.body);
    return p;
  });
  res.json({ data: product });
});

router.post('/:id/stock', authenticate, authorize('admin', 'staff'), validate(s.id, 'params'), validate(s.stock), async (req, res) => {
  const { change, reason } = req.body;
  const product = await tx(async (db) => {
    const { rows: [current] } = await db.query('SELECT * FROM products WHERE id=$1 FOR UPDATE', [req.params.id]);
    if (!current) throw notFound('Product');
    if (current.stock + change < 0) throw new ApiError(409, 'INSUFFICIENT_STOCK', 'Stock cannot go below zero');
    const { rows: [p] } = await db.query('UPDATE products SET stock=stock+$1 WHERE id=$2 RETURNING *', [change, current.id]);
    await db.query('INSERT INTO inventory_movements (product_id, change, reason, user_id) VALUES ($1,$2,$3,$4)',
      [p.id, change, reason, req.user.id]);
    await audit(db, req, 'STOCK_ADJUSTED', 'product', p.id, { change, reason });
    return p;
  });
  res.json({ data: product });
});

router.get('/:id/movements', authenticate, authorize('admin', 'staff'), validate(s.id, 'params'), async (req, res) => {
  const { rows } = await pool.query('SELECT * FROM inventory_movements WHERE product_id=$1 ORDER BY id DESC LIMIT 100', [req.params.id]);
  res.json({ data: rows });
});

module.exports = router;
