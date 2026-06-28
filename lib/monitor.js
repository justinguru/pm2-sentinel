// lib/monitor.js
const pm2 = require('pm2');
const axios = require('axios');
const logger = require('./logger');
const { alert } = require('./telegram');
const appConfigs = require('../config/apps.config');

const DEFAULT_MEM_LIMIT = parseInt(process.env.DEFAULT_MEMORY_LIMIT_MB || '500', 10);
const DEFAULT_CPU_LIMIT = parseInt(process.env.DEFAULT_CPU_LIMIT_PERCENT || '90', 10);
const CPU_SUSTAINED_CHECKS = parseInt(process.env.CPU_SUSTAINED_CHECKS || '3', 10);
const RESTART_COOLDOWN_MS = parseInt(process.env.RESTART_COOLDOWN_SECONDS || '120', 10) * 1000;

// in-memory state, keyed by app name
const state = new Map();

function getConfig(name) {
  return appConfigs.find((a) => a.name === name) || {};
}

function getState(name) {
  if (!state.has(name)) {
    state.set(name, {
      lastRestart: 0,
      cpuStreak: 0,
      wasDown: false,
      lastHealthOk: true
    });
  }
  return state.get(name);
}

function connectPm2() {
  return new Promise((resolve, reject) => {
    pm2.connect((err) => (err ? reject(err) : resolve()));
  });
}

function listProcesses() {
  return new Promise((resolve, reject) => {
    pm2.list((err, list) => (err ? reject(err) : resolve(list)));
  });
}

function restartProcess(name) {
  return new Promise((resolve, reject) => {
    pm2.restart(name, (err) => (err ? reject(err) : resolve()));
  });
}

async function canRestart(name) {
  const s = getState(name);
  const now = Date.now();
  if (now - s.lastRestart < RESTART_COOLDOWN_MS) {
    return false;
  }
  s.lastRestart = now;
  return true;
}

async function checkHttpHealth(cfg) {
  if (!cfg.healthCheckUrl) return true;
  try {
    const res = await axios.get(cfg.healthCheckUrl, { timeout: 5000 });
    return res.status >= 200 && res.status < 300;
  } catch {
    return false;
  }
}

async function evaluateProcess(proc) {
  const name = proc.name;
  const cfg = getConfig(name);
  const s = getState(name);
  const status = proc.pm2_env.status; // online, stopped, errored, etc.
  const memMb = Math.round((proc.monit?.memory || 0) / (1024 * 1024));
  const cpu = proc.monit?.cpu || 0;
  const memLimit = cfg.memoryLimitMb || DEFAULT_MEM_LIMIT;
  const cpuLimit = cfg.cpuLimit || DEFAULT_CPU_LIMIT;
  const restartAllowed = cfg.restartOnFail !== false;

  // 1. PM2-reported crash/stop
  if (status !== 'online') {
    if (!s.wasDown) {
      s.wasDown = true;
      await alert('down', `*${name}* is *${status}* (restarts: ${proc.pm2_env.restart_time})`);
    }
    if (restartAllowed && (await canRestart(name))) {
      try {
        await restartProcess(name);
        await alert('restarted', `*${name}* restarted after going *${status}*`);
        logger.info('restarted process', { name, reason: 'status', status });
      } catch (err) {
        logger.error('restart failed', { name, error: err.message });
      }
    }
    return;
  }

  // recovered from a previous down state
  if (s.wasDown && status === 'online') {
    s.wasDown = false;
    await alert('recovered', `*${name}* is back online`);
  }

  // 2. Memory threshold
  if (memMb > memLimit) {
    logger.warn('memory threshold exceeded', { name, memMb, memLimit });
    await alert('memory', `*${name}* memory at *${memMb}MB* (limit ${memLimit}MB)`);
    if (restartAllowed && (await canRestart(name))) {
      try {
        await restartProcess(name);
        await alert('restarted', `*${name}* restarted — memory over limit`);
        logger.info('restarted process', { name, reason: 'memory', memMb });
      } catch (err) {
        logger.error('restart failed', { name, error: err.message });
      }
    }
    s.cpuStreak = 0;
    return;
  }

  // 3. CPU threshold (sustained)
  if (cpu > cpuLimit) {
    s.cpuStreak += 1;
    logger.info('cpu over limit', { name, cpu, streak: s.cpuStreak });
    if (s.cpuStreak >= CPU_SUSTAINED_CHECKS) {
      await alert('cpu', `*${name}* CPU sustained at *${cpu}%* over ${s.cpuStreak} checks`);
      if (restartAllowed && (await canRestart(name))) {
        try {
          await restartProcess(name);
          await alert('restarted', `*${name}* restarted — sustained high CPU`);
          logger.info('restarted process', { name, reason: 'cpu', cpu });
        } catch (err) {
          logger.error('restart failed', { name, error: err.message });
        }
      }
      s.cpuStreak = 0;
    }
  } else {
    s.cpuStreak = 0;
  }

  // 4. HTTP health check
  const healthy = await checkHttpHealth(cfg);
  if (!healthy && s.lastHealthOk) {
    s.lastHealthOk = false;
    await alert('down', `*${name}* failed HTTP health check (${cfg.healthCheckUrl})`);
    if (restartAllowed && (await canRestart(name))) {
      try {
        await restartProcess(name);
        await alert('restarted', `*${name}* restarted — failed health check`);
        logger.info('restarted process', { name, reason: 'http-health' });
      } catch (err) {
        logger.error('restart failed', { name, error: err.message });
      }
    }
  } else if (healthy && !s.lastHealthOk) {
    s.lastHealthOk = true;
    await alert('recovered', `*${name}* health check passing again`);
  }
}

async function runCheckCycle() {
  try {
    const list = await listProcesses();
    for (const proc of list) {
      await evaluateProcess(proc);
    }
    logger.info('check cycle complete', { processCount: list.length });
  } catch (err) {
    logger.error('check cycle failed', { error: err.message });
  }
}

async function start() {
  await connectPm2();
  logger.info('pm2-sentinel connected to PM2');

  const intervalMs = (parseInt(process.env.CHECK_INTERVAL_SECONDS || '30', 10)) * 1000;
  await runCheckCycle();
  setInterval(runCheckCycle, intervalMs);
}

module.exports = { start, runCheckCycle, getSnapshot: () => Array.from(state.entries()) };
