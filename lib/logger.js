// lib/logger.js
const path = require('path');
const winston = require('winston');
require('winston-daily-rotate-file');

const LOG_DIR = path.join(__dirname, '..', 'logs');

const transport = new winston.transports.DailyRotateFile({
  dirname: LOG_DIR,
  filename: 'sentinel-%DATE%.log',
  datePattern: 'YYYY-MM-DD',
  maxFiles: '14d',
  zippedArchive: true
});

const eventsTransport = new winston.transports.File({
  dirname: LOG_DIR,
  filename: 'events.json.log',
  maxsize: 5 * 1024 * 1024,
  maxFiles: 3,
  tailable: true
});

const logger = winston.createLogger({
  level: 'info',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.json()
  ),
  transports: [
    transport,
    eventsTransport,
    new winston.transports.Console({
      format: winston.format.combine(
        winston.format.timestamp({ format: 'HH:mm:ss' }),
        winston.format.printf(({ timestamp, level, message, ...meta }) => {
          const extra = Object.keys(meta).length ? ` ${JSON.stringify(meta)}` : '';
          return `[${timestamp}] ${level.toUpperCase()}: ${message}${extra}`;
        })
      )
    })
  ]
});

module.exports = logger;
