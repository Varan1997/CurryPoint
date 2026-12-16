const express = require('express');
const router = express.Router();
const { authenticate, authorize } = require('../middleware/auth');
const Notification = require('../models/Notification');
const Customer = require('../models/Customer');
const DeliveryPartner = require('../models/DeliveryPartner');
const { success, error } = require('../utils/apiResponse');

// Customer: get notification history
router.get('/', authenticate, authorize('customer', 'partner'), async (req, res) => {
  try {
    let recipientId;
    if (req.user.role === 'customer') {
      const customer = await Customer.findOne({ userId: req.user._id });
      recipientId = customer?._id;
    } else {
      const partner = await DeliveryPartner.findOne({ userId: req.user._id });
      recipientId = partner?._id;
    }
    if (!recipientId) return error(res, 'Profile not found', 404);

    const notifications = await Notification.find({ recipientId })
      .sort({ sentAt: -1 })
      .limit(50);

    return success(res, notifications);
  } catch (err) {
    return error(res, err.message, 500);
  }
});

// Mark as read
router.patch('/:id/read', authenticate, authorize('customer', 'partner'), async (req, res) => {
  try {
    await Notification.findByIdAndUpdate(req.params.id, { isRead: true });
    return success(res, {}, 'Marked as read');
  } catch (err) {
    return error(res, err.message, 500);
  }
});

module.exports = router;
