const express  = require('express');
const router   = express.Router();
const { authenticate, authorize } = require('../middleware/auth');
const Customer = require('../models/Customer');
const { success, error } = require('../utils/apiResponse');

// Admin: list all customers
router.get('/', authenticate, authorize('admin'), async (req, res) => {
  try {
    const customers = await Customer.find()
      .populate('registeredBU')
      .sort({ createdAt: -1 });
    return success(res, customers);
  } catch (err) {
    return error(res, err.message, 500);
  }
});

// Customer: get own profile
router.get('/me', authenticate, authorize('customer'), async (req, res) => {
  try {
    const customer = await Customer.findOne({ userId: req.user._id }).populate('registeredBU');
    if (!customer) return error(res, 'Profile not found', 404);
    return success(res, customer);
  } catch (err) {
    return error(res, err.message, 500);
  }
});

// Customer: update FCM token
router.patch('/fcm-token', authenticate, authorize('customer'), async (req, res) => {
  try {
    const { fcmToken, apnsToken } = req.body;
    const update = {};
    if (fcmToken)  update.fcmToken  = fcmToken;
    if (apnsToken) update.apnsToken = apnsToken;
    const customer = await Customer.findOneAndUpdate(
      { userId: req.user._id },
      update,
      { new: true }
    );
    return success(res, customer, 'Token updated');
  } catch (err) {
    return error(res, err.message, 500);
  }
});

module.exports = router;
