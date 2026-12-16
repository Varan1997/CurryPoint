const express = require('express');
const router = express.Router();
const { authenticate, authorize } = require('../middleware/auth');
const partnerController = require('../controllers/partnerController');
const DeliveryPartner = require('../models/DeliveryPartner');
const { success, error } = require('../utils/apiResponse');

// Admin routes
router.post('/', authenticate, authorize('admin'), partnerController.create);
router.get('/', authenticate, authorize('admin'), partnerController.list);
router.put('/:id', authenticate, authorize('admin'), partnerController.update);
router.patch('/:id/deactivate', authenticate, authorize('admin'), partnerController.deactivate);
router.get('/availability-report', authenticate, authorize('admin'), partnerController.availabilityReport);

// Partner routes
router.get('/me', authenticate, authorize('partner'), async (req, res) => {
  try {
    const partner = await DeliveryPartner.findOne({ userId: req.user._id }).populate('businessUnit');
    if (!partner) return error(res, 'Partner profile not found', 404);
    return success(res, partner, 'Partner profile');
  } catch (err) {
    return error(res, err.message, 500);
  }
});
router.post('/availability', authenticate, authorize('partner'), partnerController.respondAvailability);
router.get('/wallet', authenticate, authorize('partner'), partnerController.getWallet);

// Partner: save push token (Expo/FCM) for delivery notifications
router.patch('/fcm-token', authenticate, authorize('partner'), async (req, res) => {
  try {
    const { fcmToken } = req.body;
    if (!fcmToken) return error(res, 'fcmToken is required', 400);
    const partner = await DeliveryPartner.findOneAndUpdate(
      { userId: req.user._id },
      { fcmToken },
      { new: true }
    );
    if (!partner) return error(res, 'Partner profile not found', 404);
    return success(res, { fcmToken: partner.fcmToken }, 'Push token saved');
  } catch (err) {
    return error(res, err.message, 500);
  }
});

module.exports = router;
