// lib/dashboard.js
require('dotenv').config();
const fs = require('fs');
const path = require('path');
const express = require('express');

const app = express();
const PORT = process.env.DASHBOARD_PORT || 4500;
const PASSWORD = process.env.DASHBOARD_PASSWORD || 'changeme';
const EVENTS_LOG = path.join(__dirname, '..', 'logs', 'events.json.log');

// crude shared-secret auth via query param or header — fine for an internal tool behind nginx/OLS
app.use((req, res, next) => {
  const supplied = req.query.key || req.headers['x-dashboard-key'];
  if (supplied !== PASSWORD) {
    res.status(401).send('Unauthorized — append ?key=YOUR_DASHBOARD_PASSWORD');
    return;
  }
  next();
});

function readEvents(limit = 200) {
  if (!fs.existsSync(EVENTS_LOG)) return [];
  const lines = fs.readFileSync(EVENTS_LOG, 'utf8').trim().split('\n').filter(Boolean);
  return lines
    .slice(-limit)
    .map((l) => {
      try {
        return JSON.parse(l);
      } catch {
        return null;
      }
    })
    .filter(Boolean)
    .reverse();
}

app.get('/api/events', (req, res) => {
  res.json(readEvents(parseInt(req.query.limit || '200', 10)));
});

app.get('/', (req, res) => {
  res.send(`<!DOCTYPE html>
<html>
<head>
<title>pm2-sentinel dashboard</title>
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>
  body { font-family: -apple-system, system-ui, sans-serif; background:#0f1115; color:#e6e6e6; margin:0; padding:24px; }
  h1 { font-size:18px; color:#fff; }
  table { width:100%; border-collapse: collapse; margin-top: 16px; }
  th, td { text-align:left; padding:8px 10px; border-bottom:1px solid #2a2d35; font-size:13px; }
  th { color:#8b8f99; font-weight:600; }
  .down { color:#ff5c5c; } .restarted { color:#f5c542; } .recovered { color:#4ade80; }
  .cpu, .memory { color:#ff9f43; } .info { color:#8b8f99; }
  #refresh { color:#8b8f99; font-size:12px; }
</style>
</head>
<body>
<h1>pm2-sentinel — live events</h1>
<div id="refresh">auto-refreshing every 10s</div>
<table id="tbl"><thead><tr><th>Time</th><th>Type</th><th>Message</th></tr></thead><tbody></tbody></table>
<script>
  const key = new URLSearchParams(location.search).get('key') || '';
  async function load() {
    const res = await fetch('/api/events?limit=200&key=' + key);
    const data = await res.json();
    const rows = data.filter(e => e.message === 'alert').map(e => {
      const type = (e.type || 'info');
      const text = (e.alertMessage || '').replace(/[*_\u0060]/g, '');
      return '<tr><td>' + new Date(e.timestamp).toLocaleString() + '</td><td class="' + type + '">' + type + '</td><td>' + text + '</td></tr>';
    });
    document.querySelector('#tbl tbody').innerHTML = rows.join('');
  }
  load();
  setInterval(load, 10000);
</script>
</body>
</html>`);
});

app.listen(PORT, () => {
  console.log('pm2-sentinel dashboard listening on port ' + PORT);
});
