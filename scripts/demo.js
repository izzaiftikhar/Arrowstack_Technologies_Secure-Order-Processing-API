// End-to-end demo against a running server: npm run demo
require('dotenv').config({ quiet: true });
const base = `http://localhost:${process.env.PORT || 3000}/api`;
let token;

async function call(label, method, url, body) {
  const res = await fetch(base + url, {
    method,
    headers: { 'content-type': 'application/json', ...(token && { authorization: `Bearer ${token}` }) },
    body: body && JSON.stringify(body),
  });
  const json = await res.json();
  const shown = url === '/auth/login' && json.data ? { data: { ...json.data, token: '(hidden)' } } : json;
  console.log(`\n## ${label}\n${method} /api${url} -> ${res.status}\n${JSON.stringify(shown).slice(0, 400)}`);
  return json.data;
}

(async () => {
  token = (await call('Admin logs in', 'POST', '/auth/login', { email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD })).token;
  const product = await call('Create product', 'POST', '/products', { sku: `DEMO-${Date.now()}`, name: 'Demo item', priceCents: 999, stock: 3 });
  const customer = await call('Create customer', 'POST', '/customers', { name: 'Demo Customer', email: `demo${Date.now()}@example.com` });
  const items = [{ productId: product.id, quantity: 2 }];
  const order = await call('Place order', 'POST', '/orders', { customerId: customer.id, items });
  await call('Not enough stock', 'POST', '/orders', { customerId: customer.id, items });
  await call('Invalid input', 'POST', '/orders', { customerId: customer.id, items: [] });
  await call('Mark paid', 'PATCH', `/orders/${order.id}/status`, { status: 'paid' });
  await call('Cancel (stock returns)', 'PATCH', `/orders/${order.id}/status`, { status: 'cancelled' });
  await call('Inventory history', 'GET', `/products/${product.id}/movements`);
  await call('Audit log', 'GET', '/admin/audit-logs?limit=3');
})().catch((e) => { console.error('Demo failed. Is the server running and seeded?', e.message); process.exitCode = 1; });
