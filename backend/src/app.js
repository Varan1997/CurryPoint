
require('dotenv').config();

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const globalErrorHandler = require('./middleware/errorHandler');

const app = express();

// ── Security Headers ────────────────────────────────────────────

app.use(
  helmet({
    crossOriginResourcePolicy: false,
    noCache: true,
    referrerPolicy: { policy: 'no-referrer' },
  })
);

// ── CORS Configuration ──────────────────────────────────────────

const allowAllOrigins = process.env.ALLOWED_ORIGINS === '*';

const corsOptions = allowAllOrigins
  ? {
      origin: true, // Allow all origins
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'Accept', 'Origin', 'X-Requested-With'],
      optionsSuccessStatus: 204,
    }
  : {
      origin: (origin, callback) => {
        // Allow requests without Origin (server-to-server, mobile apps)
        if (!origin) {
          return callback(null, true);
        }

        const allowedOrigins = (process.env.ALLOWED_ORIGINS || 'http://localhost:3000')
          .split(',')
          .map(o => o.trim().replace(/\/$/, ''))
          .filter(Boolean);

        const normalizedOrigin = origin.replace(/\/$/, '');

        if (allowedOrigins.includes(normalizedOrigin)) {
          return callback(null, true);
        }

        // Allow localhost only in development
        if (
          process.env.NODE_ENV !== 'production' &&
          /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)
        ) {
          return callback(null, true);
        }

        console.log('Blocked CORS Origin:', origin);
        return callback(new Error('CORS: Origin not allowed'));
      },
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'Accept', 'Origin', 'X-Requested-With'],
      optionsSuccessStatus: 204,
    };

app.use(cors(corsOptions));

// ── Webhook: Raw Body Before JSON Parser ─────────────────────────

app.use(
  '/api/v1/payments/webhook',
  express.raw({ type: 'application/json' })
);

// ── Body Parser ─────────────────────────────────────────────────

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// ── Logging ─────────────────────────────────────────────────────

if (process.env.NODE_ENV !== 'test') {
  app.use(morgan('dev'));
}

// ── Routes ──────────────────────────────────────────────────────

app.use('/api/v1/auth', require('./routes/authRoutes'));
app.use('/api/v1/business-units', require('./routes/businessUnitRoutes'));
app.use('/api/v1/service-areas', require('./routes/serviceAreaRoutes'));
app.use('/api/v1/food-points', require('./routes/foodPointRoutes'));
app.use('/api/v1/menus', require('./routes/menuRoutes'));
app.use('/api/v1/schedules', require('./routes/scheduleRoutes'));
app.use('/api/v1/orders', require('./routes/orderRoutes'));
app.use('/api/v1/payments', require('./routes/paymentRoutes'));
app.use('/api/v1/partners', require('./routes/partnerRoutes'));
app.use('/api/v1/groups', require('./routes/groupRoutes'));
app.use('/api/v1/deliveries', require('./routes/deliveryRoutes'));
app.use('/api/v1/calls', require('./routes/callRoutes'));
app.use('/api/v1/notifications', require('./routes/notificationRoutes'));
app.use('/api/v1/reports', require('./routes/reportRoutes'));
app.use('/api/v1/customers', require('./routes/customerRoutes'));
app.use('/api/v1/wallets', require('./routes/walletRoutes'));
app.use('/api/v1/expenses', require('./routes/expenseRoutes'));
app.use('/api/v1/audit-logs', require('./routes/auditLogRoutes'));
app.use('/api/v1/settings', require('./routes/settingsRoutes'));

// ── Health Check ────────────────────────────────────────────────

app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
  });
});

// ── 404 ─────────────────────────────────────────────────────────

app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: 'Route not found',
  });
});

// ── Global Error Handler ────────────────────────────────────────

app.use(globalErrorHandler);

module.exports = app;
