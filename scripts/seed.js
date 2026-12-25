const bcrypt = require('bcryptjs');
const { pool } = require('../src/db');

(async () => {
  const { ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;
  if (!ADMIN_EMAIL || !ADMIN_PASSWORD) throw new Error('Set ADMIN_EMAIL and ADMIN_PASSWORD in .env');
  await pool.query(
    `INSERT INTO users (email, password_hash, role) VALUES ($1,$2,'admin') ON CONFLICT (email) DO NOTHING`,
    [ADMIN_EMAIL.toLowerCase(), await bcrypt.hash(ADMIN_PASSWORD, 10)]);
  for (const [sku, name, price, stock] of [['KB-01', 'Keyboard', 2500, 20], ['MS-01', 'Mouse', 1200, 35], ['HS-01', 'Headset', 4500, 10]]) {
    await pool.query('INSERT INTO products (sku,name,price_cents,stock) VALUES ($1,$2,$3,$4) ON CONFLICT (sku) DO NOTHING',
      [sku, name, price, stock]);
  }
  console.log('Seeded admin and sample products');
})().catch((e) => { console.error(e.message); process.exitCode = 1; }).finally(() => pool.end());
