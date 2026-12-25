const config = require('./config');
function log(level, message, meta = {}) {
  if (config.isTest) return;
  console.log(JSON.stringify({ time: new Date().toISOString(), level, message, ...meta }));
}
module.exports = {
  info: (m, meta) => log('info', m, meta),
  error: (m, meta) => log('error', m, meta),
};
