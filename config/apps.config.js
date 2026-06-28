// config/apps.config.js
//
// Optional per-app overrides. Any app not listed here is still monitored
// using the defaults from .env (memory/cpu thresholds, no HTTP check).
//
// name           must match the "name" field exactly as shown in `pm2 jlist`
// healthCheckUrl optional — if set, sentinel will GET this URL and expect 2xx
// memoryLimitMb  optional — overrides DEFAULT_MEMORY_LIMIT_MB
// cpuLimit       optional — overrides DEFAULT_CPU_LIMIT_PERCENT
// restartOnFail  optional — set false to only alert, never auto-restart

module.exports = [
  {
    name: 'intervault-store',
    healthCheckUrl: 'http://127.0.0.1:3002/health',
    memoryLimitMb: 600
  },
  {
    name: 'iptv-bot',
    healthCheckUrl: 'http://127.0.0.1:3001/health'
  },
  {
    name: 'jdconvert',
    healthCheckUrl: 'http://127.0.0.1:3003/health'
  },
  {
    name: 'jaytech-web',
    healthCheckUrl: 'http://127.0.0.1:3010/health'
  },
  {
    name: 'conduit',
    healthCheckUrl: 'http://127.0.0.1:6167/health',
    restartOnFail: false // matrix server — be conservative
  },
  {
    name: 'webhook-router',
    healthCheckUrl: 'http://127.0.0.1:3005/health'
  }
];
