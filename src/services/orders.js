const { pool, tx } = require('../db');
const audit = require('./audit');
const { ApiError, notFound } = require('../errors');

const TRANSITIONS = {
  pending: ['paid', 'cancelled'],
  paid: ['shipped', 'cancelled'],
  shipped: ['delivered'],
  delivered: [],
  cancelled: [],
};

async function getOrder(id, db = pool) {
  const { rows } = await db.query('SELECT * FROM orders WHERE id=$1', [id]);
  if (!rows[0]) throw notFound('Order');
  const items = await db.query(
    'SELECT product_id, quantity, unit_price_cents FROM order_items WHERE order_id=$1 ORDER BY id', [id]);
  const { idempotency_key, ...order } = rows[0];
  return { ...order, total_cents: Number(order.total_cents), items: items.rows };
}

/** Creates an order and reserves stock atomically. */
function createOrder(req, customerId, items, key) {
  return tx(async (db) => {
    // Locking the customer row serialises retries that reuse an Idempotency-Key.
    const customer = await db.query('SELECT id FROM customers WHERE id=$1 FOR UPDATE', [customerId]);
    if (!customer.rows[0]) throw notFound('Customer');
    if (key) {
      const prior = await db.query('SELECT id FROM orders WHERE customer_id=$1 AND idempotency_key=$2', [customerId, key]);
      if (prior.rows[0]) return { order: await getOrder(prior.rows[0].id, db), replayed: true };
    }
    const { rows: [{ id: orderId }] } = await db.query(
      'INSERT INTO orders (customer_id, idempotency_key) VALUES ($1,$2) RETURNING id', [customerId, key ?? null]);

    let total = 0;
    // Products are locked in id order, which prevents deadlocks between orders.
    for (const item of [...items].sort((a, b) => a.productId - b.productId)) {
      const { rows: [p] } = await db.query('SELECT * FROM products WHERE id=$1 FOR UPDATE', [item.productId]);
      if (!p || !p.active) throw new ApiError(422, 'PRODUCT_UNAVAILABLE', `Product ${item.productId} is not available`);
      if (p.stock < item.quantity) {
        throw new ApiError(409, 'INSUFFICIENT_STOCK', `Not enough stock for ${p.sku}`,
          [{ productId: p.id, requested: item.quantity, available: p.stock }]);
      }
      await db.query('UPDATE products SET stock = stock - $1 WHERE id=$2', [item.quantity, p.id]);
      await db.query('INSERT INTO order_items (order_id, product_id, quantity, unit_price_cents) VALUES ($1,$2,$3,$4)',
        [orderId, p.id, item.quantity, p.price_cents]);
      await db.query('INSERT INTO inventory_movements (product_id, change, reason, order_id, user_id) VALUES ($1,$2,$3,$4,$5)',
        [p.id, -item.quantity, 'order', orderId, req.user.id]);
      total += p.price_cents * item.quantity;
    }
    await db.query('UPDATE orders SET total_cents=$1 WHERE id=$2', [total, orderId]);
    await audit(db, req, 'ORDER_CREATED', 'order', orderId, { total });
    return { order: await getOrder(orderId, db), replayed: false };
  });
}

/** Moves an order along its lifecycle; cancelling returns stock. */
function changeStatus(req, orderId, status) {
  return tx(async (db) => {
    const { rows: [order] } = await db.query('SELECT * FROM orders WHERE id=$1 FOR UPDATE', [orderId]);
    const isCustomer = req.user.role === 'customer';
    // Customers get 404 for other people's orders, so ids cannot be probed.
    if (!order || (isCustomer && order.customer_id !== req.user.customerId)) throw notFound('Order');
    if (isCustomer && !(status === 'cancelled' && order.status === 'pending')) {
      throw new ApiError(403, 'FORBIDDEN', 'Customers can only cancel pending orders');
    }
    if (!TRANSITIONS[order.status].includes(status)) {
      throw new ApiError(409, 'INVALID_TRANSITION', `Cannot change an order from ${order.status} to ${status}`);
    }
    if (status === 'cancelled') {
      const { rows } = await db.query('SELECT * FROM order_items WHERE order_id=$1 ORDER BY product_id', [orderId]);
      for (const i of rows) {
        await db.query('UPDATE products SET stock = stock + $1 WHERE id=$2', [i.quantity, i.product_id]);
        await db.query('INSERT INTO inventory_movements (product_id, change, reason, order_id, user_id) VALUES ($1,$2,$3,$4,$5)',
          [i.product_id, i.quantity, 'order cancelled', orderId, req.user.id]);
      }
    }
    await db.query('UPDATE orders SET status=$1 WHERE id=$2', [status, orderId]);
    await audit(db, req, 'ORDER_STATUS_CHANGED', 'order', orderId, { from: order.status, to: status });
    return getOrder(orderId, db);
  });
}

module.exports = { createOrder, changeStatus, getOrder };
