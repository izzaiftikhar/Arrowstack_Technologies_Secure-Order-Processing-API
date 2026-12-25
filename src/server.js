const app = require('./app');
const config = require('./config');
const logger = require('./logger');
const { pool } = require('./db');

const server = app.listen(config.port, () => logger.info(`API running on http://localhost:${config.port} (docs at /docs)`));
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => server.close(() => pool.end().then(() => process.exit(0))));
}
