module.exports = {
  apps: [
    {
      name: 'pm2-sentinel',
      script: 'index.js',
      cwd: __dirname,
      autorestart: true,
      max_restarts: 10,
      env: { NODE_ENV: 'production' }
    },
    {
      name: 'pm2-sentinel-dashboard',
      script: 'lib/dashboard.js',
      cwd: __dirname,
      autorestart: true,
      env: { NODE_ENV: 'production' }
    }
  ]
};
