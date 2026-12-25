const fs = require('fs');
const path = require('path');
const { pool } = require('../src/db');

pool.query(fs.readFileSync(path.join(__dirname, '../db/schema.sql'), 'utf8'))
  .then(() => console.log('Database tables are ready'))
  .catch((e) => { console.error(e.message); process.exitCode = 1; })
  .finally(() => pool.end());
