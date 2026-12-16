const AuditLog = require('../models/AuditLog');

/**
 * Middleware to log important actions.
 * Usage: auditLog('UPDATE_SCHEDULE', 'BookingSchedule')
 */
const auditLog = (action, resource) => {
  return async (req, res, next) => {
    // Store original json to capture resourceId after handler runs
    const originalJson = res.json.bind(res);
    res.json = async (body) => {
      if (req.user && body && body.success) {
        try {
          await AuditLog.create({
            userId: req.user._id,
            role: req.user.role,
            action,
            resource,
            resourceId: req.params.id || (body.data && body.data._id) || null,
            ipAddress: req.ip,
            userAgent: req.headers['user-agent'],
            metadata: { method: req.method, url: req.originalUrl },
          });
        } catch (err) {
          console.error('[AuditLog] Failed to write:', err.message);
        }
      }
      return originalJson(body);
    };
    next();
  };
};

module.exports = { auditLog };
