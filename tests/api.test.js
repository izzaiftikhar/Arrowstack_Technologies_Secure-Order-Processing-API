process.env.NODE_ENV = 'test';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const request = require('supertest');
const app = require('../src/app');
const { pool } = require('../src/db');

const api = request(app);
const as = (token) => ({ Authorization: `Bearer ${token}` });
const login = async (email, password) => (await api.post('/api/auth/login').send({ email, password })).body.data.token;
const stockOf = async (id) => (await api.get(`/api/products/${id}`)).body.data.stock;
let admin, staff, alice, bob, product;

test.before(async () => {
  await pool.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public');
  await pool.query(fs.readFileSync(path.join(__dirname, '../db/schema.sql'), 'utf8'));
  await pool.query(`INSERT INTO users (email,password_hash,role) VALUES ('admin@test.com',$1,'admin')`, [await bcrypt.hash('Admin12345', 10)]);
  admin = await login('admin@test.com', 'Admin12345');
  await api.post('/api/auth/staff').set(as(admin)).send({ email: 'staff@test.com', password: 'Staff12345' }).expect(201);
  staff = await login('staff@test.com', 'Staff12345');
  for (const n of ['alice', 'bob']) {
    await api.post('/api/auth/register').send({ name: n, email: `${n}@test.com`, password: 'Passw0rd123' }).expect(201);
  }
  alice = await login('alice@test.com', 'Passw0rd123');
  bob = await login('bob@test.com', 'Passw0rd123');
  product = (await api.post('/api/products').set(as(admin)).send({ sku: 'T-1', name: 'Test item', priceCents: 500, stock: 10 }).expect(201)).body.data.id;
});
test.after(() => pool.end());

const order = (token, quantity, headers = {}) =>
  api.post('/api/orders').set({ ...as(token), ...headers }).send({ items: [{ productId: product, quantity }] });

test('health check works', async () => {
  await api.get('/health').expect(200);
});

test('authentication: missing, bad token and wrong password give 401', async () => {
  await api.get('/api/orders').expect(401);
  await api.get('/api/orders').set(as('abc')).expect(401);
  await api.post('/api/auth/login').send({ email: 'alice@test.com', password: 'wrong' }).expect(401);
});

test('authorization: roles are enforced', async () => {
  await api.post('/api/products').set(as(alice)).send({ sku: 'X1', name: 'Nope', priceCents: 1 }).expect(403);
  await api.get('/api/admin/audit-logs').set(as(staff)).expect(403);
  await api.get('/api/customers').set(as(alice)).expect(403);
  await api.post(`/api/products/${product}/stock`).set(as(staff)).send({ change: 1, reason: 'recount' }).expect(200);
  await api.post(`/api/products/${product}/stock`).set(as(staff)).send({ change: -1, reason: 'recount' }).expect(200);
});

test('validation returns structured errors', async () => {
  const res = await order(alice, -5).expect(400);
  assert.equal(res.body.error.code, 'VALIDATION_ERROR');
  assert.ok(res.body.error.details.length && res.body.error.requestId);
  await api.post('/api/auth/register').send({ name: 'Eve', email: 'eve@test.com', password: 'Passw0rd123', role: 'admin' }).expect(400);
  await api.post('/api/auth/login').set('Content-Type', 'application/json').send('{bad').expect(400);
  await api.get('/api/products/abc').expect(400);
  await api.get('/api/nothing').expect(404);
});

test('duplicate email and SKU give 409', async () => {
  await api.post('/api/auth/register').send({ name: 'Alice', email: 'ALICE@test.com', password: 'Passw0rd123' }).expect(409);
  await api.post('/api/products').set(as(admin)).send({ sku: 'T-1', name: 'Again', priceCents: 5 }).expect(409);
});

test('order reduces stock, calculates total, and others cannot read it', async () => {
  const before = await stockOf(product);
  const res = await order(alice, 2).expect(201);
  assert.equal(res.body.data.total_cents, 1000);
  assert.equal(await stockOf(product), before - 2);
  await api.get(`/api/orders/${res.body.data.id}`).set(as(bob)).expect(404);
  await api.patch(`/api/orders/${res.body.data.id}/status`).set(as(bob)).send({ status: 'cancelled' }).expect(404);
});

test('transaction rolls back fully when one item fails', async () => {
  const other = (await api.post('/api/products').set(as(admin)).send({ sku: 'T-2', name: 'Empty', priceCents: 100, stock: 0 })).body.data.id;
  const before = await stockOf(product);
  await api.post('/api/orders').set(as(alice))
    .send({ items: [{ productId: product, quantity: 1 }, { productId: other, quantity: 1 }] }).expect(409);
  assert.equal(await stockOf(product), before);
});

test('same Idempotency-Key does not create a second order', async () => {
  const first = await order(alice, 1, { 'Idempotency-Key': 'abc-123' }).expect(201);
  const second = await order(alice, 1, { 'Idempotency-Key': 'abc-123' }).expect(200);
  assert.equal(first.body.data.id, second.body.data.id);
});

test('status flow is controlled and cancelling restores stock', async () => {
  const before = await stockOf(product);
  const id = (await order(alice, 1)).body.data.id;
  await api.patch(`/api/orders/${id}/status`).set(as(alice)).send({ status: 'paid' }).expect(403);
  await api.patch(`/api/orders/${id}/status`).set(as(staff)).send({ status: 'delivered' }).expect(409);
  await api.patch(`/api/orders/${id}/status`).set(as(alice)).send({ status: 'cancelled' }).expect(200);
  assert.equal(await stockOf(product), before);
  await api.patch(`/api/orders/${id}/status`).set(as(staff)).send({ status: 'cancelled' }).expect(409);
});

test('concurrent orders never oversell', async () => {
  const stock = await stockOf(product);
  const results = await Promise.all(Array.from({ length: stock + 5 }, (_, i) => order(i % 2 ? alice : bob, 1)));
  assert.equal(results.filter((r) => r.status === 201).length, stock);
  assert.equal(results.filter((r) => r.status === 409).length, 5);
  assert.equal(await stockOf(product), 0);
});

test('audit log and metrics record activity', async () => {
  const logs = (await api.get('/api/admin/audit-logs?limit=100').set(as(admin)).expect(200)).body.data;
  const actions = new Set(logs.map((l) => l.action));
  for (const a of ['ORDER_CREATED', 'ORDER_STATUS_CHANGED', 'LOGIN_FAILED', 'STOCK_ADJUSTED']) assert.ok(actions.has(a), a);
  const m = (await api.get('/api/admin/metrics').set(as(admin)).expect(200)).body.data;
  assert.ok(m.requests > 0);
});
