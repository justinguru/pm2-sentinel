// index.js
require('dotenv').config();
const logger = require('./lib/logger');
const monitor = require('./lib/monitor');

process.on('unhandledRejection', (err) => {
  logger.error('unhandled rejection', { error: err?.message || String(err) });
});

monitor.start().catch((err) => {
  logger.error('failed to start pm2-sentinel', { error: err.message });
  process.exit(1);
});

logger.info('pm2-sentinel starting up');
