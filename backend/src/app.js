require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const globalErrorHandler = require('./middleware/errorHandler');

const app = express();

// ── Security Headers ───────────────────────────────────────────────────────────
app.use(helmet({
  crossOriginResourcePolicy: false,
  noCache: true, // Disable caching
}));

// ── CORS ───────────────────────────────────────────────────────────────────────
const allowAllOrigins = process.env.ALLOWED_ORIGINS === '*';
const allowedOrigins = allowAllOrigins
  ? []
  : (process.env.ALLOWED_ORIGINS
    ? process.env.ALLOWED_ORIGINS.split(',').map((o) => o.trim()).filter(Boolean)
    : ['http://localhost:3000']);

const isDevLocalOrigin = (origin) => {
  if (process.env.NODE_ENV === 'production') return false;
  return /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);
};

app.use(
  cors({
    origin: allowAllOrigins ? true : (origin, callback) => {
      // No origin = native/mobile app or server-to-server request
      if (!origin || allowedOrigins.includes(origin) || isDevLocalOrigin(origin)) {
        callback(null, true);
      } else {
        callback(new Error('CORS: Origin not allowed'));
      }
    },
    credentials: true,
  })
);

// ── Webhook: raw body before JSON parser ─────────────────────────────────────
app.use('/api/v1/payments/webhook', express.raw({ type: 'application/json' }));

// ── Body Parser ────────────────────────────────────────────────────────────────
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// ── Logging ───────────────────────────────────────────────────────────────────
if (process.env.NODE_ENV !== 'test') {
  app.use(morgan('dev'));
}


// ── Routes ────────────────────────────────────────────────────────────────────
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
app.use('/api/v1/reports',    require('./routes/reportRoutes'));
app.use('/api/v1/customers',  require('./routes/customerRoutes'));
app.use('/api/v1/wallets',    require('./routes/walletRoutes'));
app.use('/api/v1/expenses',   require('./routes/expenseRoutes'));
app.use('/api/v1/audit-logs', require('./routes/auditLogRoutes'));

// ── Health Check ──────────────────────────────────────────────────────────────
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// ── 404 ───────────────────────────────────────────────────────────────────────
app.use((req, res) => {
  res.status(404).json({ success: false, message: 'Route not found' });
});

// ── Global Error Handler ──────────────────────────────────────────────────────
app.use(globalErrorHandler);

module.exports = app;
