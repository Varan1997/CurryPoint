const express  = require('express');
const router   = express.Router();
const { authenticate, authorize } = require('../middleware/auth');
const AuditLog = require('../models/AuditLog');
const { success, error } = require('../utils/apiResponse');

router.get('/', authenticate, authorize('admin'), async (req, res) => {
  try {
    const logs = await AuditLog.find()
      .sort({ createdAt: -1 })
      .limit(200);
    return success(res, logs);
  } catch (err) {
    return error(res, err.message, 500);
  }
});

module.exports = router;
