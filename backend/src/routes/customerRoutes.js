const express  = require('express');
const router   = express.Router();
const { authenticate, authorize } = require('../middleware/auth');
const Customer = require('../models/Customer');
const ServiceArea = require('../models/ServiceArea');
const { isPointInRadius, isPointInPolygon } = require('../utils/geoUtils');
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

// Customer: update location and address details
router.patch('/me/location', authenticate, authorize('customer'), async (req, res) => {
  try {
    const { latitude, longitude, addressLine, houseNumber, landmark, formattedAddress, pinCode, name } = req.body;
    const lat = parseFloat(latitude);
    const lng = parseFloat(longitude);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      return error(res, 'Valid current location is required', 400);
    }

    const customer = await Customer.findOne({ userId: req.user._id });
    if (!customer) return error(res, 'Profile not found', 404);

    // Keep eligibility in sync with selected location (must be inside an enabled service area)
    const areas = await ServiceArea.find({ isEnabled: true }).populate('businessUnit');
    let matchedBU = null;
    for (const area of areas) {
      if (!area.businessUnit || !area.businessUnit.isEnabled) continue;
      if (area.type === 'radius' && area.center?.coordinates && area.radiusMeters) {
        const [aLng, aLat] = area.center.coordinates;
        if (isPointInRadius(lat, lng, aLat, aLng, area.radiusMeters)) { matchedBU = area.businessUnit; break; }
      } else if (area.type === 'polygon' && area.polygon?.length > 0) {
        if (isPointInPolygon(lat, lng, area.polygon)) { matchedBU = area.businessUnit; break; }
      }
    }
    if (!matchedBU) return error(res, 'Selected location is outside service area', 400);

    customer.registeredLocation = { type: 'Point', coordinates: [lng, lat] };
    customer.registeredBU = matchedBU._id;
    customer.isEligible = true;
    if (typeof addressLine === 'string') customer.addressLine = addressLine.trim();
    if (typeof houseNumber === 'string') customer.houseNumber = houseNumber.trim();
    if (typeof landmark === 'string') customer.landmark = landmark.trim();
    if (typeof formattedAddress === 'string') customer.formattedAddress = formattedAddress.trim();
    if (typeof pinCode === 'string') customer.pinCode = pinCode.trim();
    if (typeof name === 'string' && name.trim().length >= 2) customer.name = name.trim();
    await customer.save();
    await customer.populate('registeredBU');
    return success(res, customer, 'Location saved');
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