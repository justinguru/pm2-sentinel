// lib/telegram.js
const TelegramBot = require('node-telegram-bot-api');
const logger = require('./logger');

const token = process.env.TELEGRAM_BOT_TOKEN;
const chatId = process.env.TELEGRAM_CHAT_ID;

let bot = null;
if (token) {
  bot = new TelegramBot(token, { polling: false });
} else {
  logger.warn('TELEGRAM_BOT_TOKEN not set — Telegram alerts disabled');
}

const ICONS = {
  down: '🔴',
  restarted: '🟡',
  recovered: '🟢',
  cpu: '🟠',
  memory: '🟠',
  info: 'ℹ️'
};

async function alert(type, message) {
  const icon = ICONS[type] || ICONS.info;
  const text = `${icon} *pm2-sentinel*\n${message}`;

  logger.info('alert', { type, alertMessage: message });

  if (!bot || !chatId) return;

  try {
    await bot.sendMessage(chatId, text, { parse_mode: 'Markdown' });
  } catch (err) {
    logger.error('Failed to send Telegram alert', { error: err.message });
  }
}

module.exports = { alert };
