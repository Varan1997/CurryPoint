const express = require('express');
const router = express.Router();
const { authenticate, authorize } = require('../middleware/auth');
const Notification = require('../models/Notification');
const Customer = require('../models/Customer');
const DeliveryPartner = require('../models/DeliveryPartner');
const notificationService = require('../services/notificationService');
const { success, error } = require('../utils/apiResponse');

const resolveRecipientId = async (req) => {
  if (req.user.role === 'customer') {
    const customer = await Customer.findOne({ userId: req.user._id });
    return customer?._id;
  }
  const partner = await DeliveryPartner.findOne({ userId: req.user._id });
  return partner?._id;
};

// Customer/partner: get notification history
router.get('/', authenticate, authorize('customer', 'partner'), async (req, res) => {
  try {
    const recipientId = await resolveRecipientId(req);
    if (!recipientId) return error(res, 'Profile not found', 404);

    const notifications = await Notification.find({ recipientId })
      .sort({ sentAt: -1 })
      .limit(50);

    return success(res, notifications);
  } catch (err) {
    return error(res, err.message, 500);
  }
});

// Unread count (for badge / live notifications)
router.get('/unread-count', authenticate, authorize('customer', 'partner'), async (req, res) => {
  try {
    const recipientId = await resolveRecipientId(req);
    if (!recipientId) return error(res, 'Profile not found', 404);
    const count = await Notification.countDocuments({ recipientId, isRead: false });
    return success(res, { count });
  } catch (err) {
    return error(res, err.message, 500);
  }
});

// Mark all as read
router.patch('/read-all', authenticate, authorize('customer', 'partner'), async (req, res) => {
  try {
    const recipientId = await resolveRecipientId(req);
    if (!recipientId) return error(res, 'Profile not found', 404);
    await Notification.updateMany({ recipientId, isRead: false }, { isRead: true });
    return success(res, {}, 'All notifications marked as read');
  } catch (err) {
    return error(res, err.message, 500);
  }
});

// Admin: broadcast custom notification to all customers
router.post('/broadcast', authenticate, authorize('admin'), async (req, res) => {
  try {
    const title = String(req.body?.title || 'Curry Point').trim() || 'Curry Point';
    const body = String(req.body?.body ?? req.body?.message ?? '').trim();
    if (!body) return error(res, 'Message is required', 400);
    if (body.length > 500) return error(res, 'Message is too long (max 500 chars)', 400);

    const result = await notificationService.broadcastToCustomers({
      title,
      body,
      type: 'ADMIN_BROADCAST',
      data: { source: 'admin' },
    });

    return success(res, result, `Notification sent to  customers`);
  } catch (err) {
    return error(res, err.message, 500);
  }
});

// Mark as read
router.patch('/:id/read', authenticate, authorize('customer', 'partner'), async (req, res) => {
  try {
    const recipientId = await resolveRecipientId(req);
    if (!recipientId) return error(res, 'Profile not found', 404);
    await Notification.findOneAndUpdate(
      { _id: req.params.id, recipientId },
      { isRead: true }
    );
    return success(res, {}, 'Marked as read');
  } catch (err) {
    return error(res, err.message, 500);
  }
});

// Delete one notification (permanent)
router.delete('/:id', authenticate, authorize('customer', 'partner'), async (req, res) => {
  try {
    const recipientId = await resolveRecipientId(req);
    if (!recipientId) return error(res, 'Profile not found', 404);
    await Notification.findOneAndDelete({ _id: req.params.id, recipientId });
    return success(res, {}, 'Notification deleted');
  } catch (err) {
    return error(res, err.message, 500);
  }
});

module.exports = router;



