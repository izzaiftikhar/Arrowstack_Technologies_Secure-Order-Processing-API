const express = require('express');
const helmet = require('helmet');
const swaggerUi = require('swagger-ui-express');
const { pool } = require('./db');
const { ApiError } = require('./errors');
const { requestLogger, errorHandler } = require('./middleware/common');

const app = express();
app.use(requestLogger);
app.use(helmet());
app.use(express.json({ limit: '50kb' }));

// Express 4 does not catch rejected promises, so wrap every async handler.
function catchAsync(router) {
  for (const layer of router.stack) {
    for (const l of layer.route?.stack ?? []) {
      const fn = l.handle;
      l.handle = (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
    }
    if (!layer.route && layer.handle.constructor.name === 'AsyncFunction') {
      const fn = layer.handle;
      layer.handle = (req, res, next) => fn(req, res, next).catch(next);
    }
  }
  return router;
}

app.use('/docs', swaggerUi.serve, swaggerUi.setup(require('./openapi')));
app.get('/health', async (req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ status: 'ok' });
  } catch {
    res.status(503).json({ status: 'database unavailable' });
  }
});
for (const name of ['auth', 'products', 'customers', 'orders', 'admin']) {
  app.use(`/api/${name}`, catchAsync(require(`./routes/${name}`)));
}
app.use((req, res, next) => next(new ApiError(404, 'NOT_FOUND', 'Route not found')));
app.use(errorHandler);

module.exports = app;
