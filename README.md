# pm2-sentinel

A lightweight watchdog for [PM2](https://pm2.keymetrics.io/)-managed Node.js processes.

It polls your PM2 process list on an interval and checks each app for:

- **PM2 status** — crashed, stopped, or errored processes
- **Memory threshold** — per-app or default limit, in MB
- **Sustained high CPU** — flags if CPU stays over a limit for N consecutive checks
- **HTTP health check** — optional per-app endpoint that must return a 2xx

When something's wrong, it:

1. Auto-restarts the process (with a cooldown to avoid restart loops)
2. Sends a Telegram alert
3. Logs the event to a rotating daily log file + a JSON event log
4. Surfaces everything on a small built-in web dashboard

## Quick start

```bash
git clone https://github.com/YOUR_USERNAME/pm2-sentinel.git
cd pm2-sentinel
npm install
cp .env.example .env
# edit .env with your Telegram bot token / chat id / thresholds
```

Edit `config/apps.config.js` to match your actual PM2 app names and (optionally)
per-app health check URLs and overrides. Anything not listed there still gets
monitored using the defaults from `.env`.

Run it directly:

```bash
npm start
```

Or run it under PM2 itself (recommended, so it survives reboots and crashes):

```bash
pm2 start ecosystem.config.js
pm2 save
```

This also starts the dashboard process. Visit:

```
http://YOUR_SERVER_IP:4500/?key=YOUR_DASHBOARD_PASSWORD
```

## Telegram setup

1. Message [@BotFather](https://t.me/BotFather) on Telegram, run `/newbot`, copy the token into `TELEGRAM_BOT_TOKEN`.
2. Message your new bot once (so it can message you back), then get your chat ID — easiest way is messaging [@userinfobot](https://t.me/userinfobot) — put that in `TELEGRAM_CHAT_ID`.

## Configuration reference

All thresholds live in `.env`:

| Variable | Default | Description |
|---|---|---|
| `CHECK_INTERVAL_SECONDS` | 30 | How often to poll PM2 |
| `DEFAULT_MEMORY_LIMIT_MB` | 500 | Memory ceiling before flag + restart |
| `DEFAULT_CPU_LIMIT_PERCENT` | 90 | CPU ceiling before flag |
| `CPU_SUSTAINED_CHECKS` | 3 | Consecutive over-limit checks before acting |
| `RESTART_COOLDOWN_SECONDS` | 120 | Minimum gap between restarts of the same app |
| `DASHBOARD_PORT` | 4500 | Port for the web dashboard |
| `DASHBOARD_PASSWORD` | changeme | Shared-secret key for dashboard access |

Per-app overrides go in `config/apps.config.js` — set `healthCheckUrl`,
`memoryLimitMb`, `cpuLimit`, or `restartOnFail: false` (alert only, never restart)
for any app by name.

## Reverse proxy note

If you front this with OpenLiteSpeed/nginx, proxy `/dashboard` (or a subdomain)
to `127.0.0.1:4500` and keep the `?key=` param or `x-dashboard-key` header
requirement — there's no real auth layer here, it's meant to sit behind your
existing reverse proxy / firewall.

## License

MIT
