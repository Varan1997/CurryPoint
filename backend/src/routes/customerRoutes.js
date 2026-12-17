const express  = require('express');
const router   = express.Router();
const { authenticate, authorize } = require('../middleware/auth');
const Customer = require('../models/Customer');
const ServiceArea = require('../models/ServiceArea');
const { isPointInRadius, isPointInPolygon } = require('../utils/geoUtils');
const { success, error } = require('../utils/apiResponse');

const findMatchingBU = async (lat, lng) => {
  const areas = await ServiceArea.find({ isEnabled: true }).populate('businessUnit');
  for (const area of areas) {
    if (!area.businessUnit || !area.businessUnit.isEnabled) continue;
    if (area.type === 'radius' && area.center?.coordinates && area.radiusMeters) {
      const [aLng, aLat] = area.center.coordinates;
      if (isPointInRadius(lat, lng, aLat, aLng, area.radiusMeters)) return area.businessUnit;
    } else if (area.type === 'polygon' && area.polygon?.length > 0) {
      if (isPointInPolygon(lat, lng, area.polygon)) return area.businessUnit;
    }
  }
  return null;
};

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

// Customer: update location and address details (legacy single/default)
router.patch('/me/location', authenticate, authorize('customer'), async (req, res) => {
  try {
    const { latitude, longitude, addressLine, houseNumber, landmark, formattedAddress, pinCode, name, label, makeDefault } = req.body;
    const lat = parseFloat(latitude);
    const lng = parseFloat(longitude);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      return error(res, 'Valid current location is required', 400);
    }

    const customer = await Customer.findOne({ userId: req.user._id });
    if (!customer) return error(res, 'Profile not found', 404);

    const matchedBU = await findMatchingBU(lat, lng);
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

    // Sync into addresses array as default address
    const addrPayload = {
      label: (typeof label === 'string' && label.trim()) ? label.trim() : 'Home',
      addressLine: customer.addressLine || '',
      houseNumber: customer.houseNumber || '',
      landmark: customer.landmark || '',
      formattedAddress: customer.formattedAddress || '',
      pinCode: customer.pinCode || '',
      location: { type: 'Point', coordinates: [lng, lat] },
      businessUnit: matchedBU._id,
      isDefault: true,
    };
    if (!Array.isArray(customer.addresses)) customer.addresses = [];
    if (customer.addresses.length === 0) {
      customer.addresses.push(addrPayload);
    } else {
      customer.addresses = customer.addresses.map((a) => ({ ...(a.toObject ? a.toObject() : a), isDefault: false }));
      const defIdx = 0;
      customer.addresses[defIdx] = { ...(customer.addresses[defIdx].toObject ? customer.addresses[defIdx].toObject() : customer.addresses[defIdx]), ...addrPayload };
    }
    await customer.save();
    await customer.populate('registeredBU');
    return success(res, customer, 'Location saved');
  } catch (err) {
    return error(res, err.message, 500);
  }
});

// Customer: add a new address
router.post('/me/addresses', authenticate, authorize('customer'), async (req, res) => {
  try {
    const { latitude, longitude, addressLine, houseNumber, landmark, formattedAddress, pinCode, label, makeDefault } = req.body;
    const lat = parseFloat(latitude);
    const lng = parseFloat(longitude);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return error(res, 'Valid current location is required', 400);

    const customer = await Customer.findOne({ userId: req.user._id });
    if (!customer) return error(res, 'Profile not found', 404);

    const matchedBU = await findMatchingBU(lat, lng);
    if (!matchedBU) return error(res, 'Selected location is outside service area', 400);

    const shouldDefault = !!makeDefault || !Array.isArray(customer.addresses) || customer.addresses.length === 0;
    const next = (customer.addresses || []).map((a) => ({ ...(a.toObject ? a.toObject() : a), isDefault: shouldDefault ? false : !!a.isDefault }));
    next.push({
      label: (typeof label === 'string' && label.trim()) ? label.trim() : Address ,
      addressLine: typeof addressLine === 'string' ? addressLine.trim() : '',
      houseNumber: typeof houseNumber === 'string' ? houseNumber.trim() : '',
      landmark: typeof landmark === 'string' ? landmark.trim() : '',
      formattedAddress: typeof formattedAddress === 'string' ? formattedAddress.trim() : '',
      pinCode: typeof pinCode === 'string' ? pinCode.trim() : '',
      location: { type: 'Point', coordinates: [lng, lat] },
      businessUnit: matchedBU._id,
      isDefault: shouldDefault,
    });
    customer.addresses = next;
    if (shouldDefault) {
      customer.registeredLocation = { type: 'Point', coordinates: [lng, lat] };
      customer.registeredBU = matchedBU._id;
      customer.isEligible = true;
      customer.addressLine = typeof addressLine === 'string' ? addressLine.trim() : customer.addressLine;
      customer.houseNumber = typeof houseNumber === 'string' ? houseNumber.trim() : customer.houseNumber;
      customer.landmark = typeof landmark === 'string' ? landmark.trim() : customer.landmark;
      customer.formattedAddress = typeof formattedAddress === 'string' ? formattedAddress.trim() : customer.formattedAddress;
      customer.pinCode = typeof pinCode === 'string' ? pinCode.trim() : customer.pinCode;
    }
    await customer.save();
    await customer.populate('registeredBU');
    return success(res, customer, 'Address added');
  } catch (err) {
    return error(res, err.message, 500);
  }
});

// Customer: set default address
router.patch('/me/addresses/:id/default', authenticate, authorize('customer'), async (req, res) => {
  try {
    const customer = await Customer.findOne({ userId: req.user._id });
    if (!customer) return error(res, 'Profile not found', 404);
    const addr = (customer.addresses || []).id(req.params.id);
    if (!addr) return error(res, 'Address not found', 404);
    customer.addresses.forEach((a) => { a.isDefault = String(a._id) === String(addr._id); });
    const coords = addr.location?.coordinates || [];
    if (coords.length === 2) customer.registeredLocation = { type: 'Point', coordinates: coords };
    if (addr.businessUnit) customer.registeredBU = addr.businessUnit;
    customer.addressLine = addr.addressLine || '';
    customer.houseNumber = addr.houseNumber || '';
    customer.landmark = addr.landmark || '';
    customer.formattedAddress = addr.formattedAddress || '';
    customer.pinCode = addr.pinCode || '';
    customer.isEligible = true;
    await customer.save();
    await customer.populate('registeredBU');
    return success(res, customer, 'Default address updated');
  } catch (err) {
    return error(res, err.message, 500);
  }
});

// Customer: delete address
router.delete('/me/addresses/:id', authenticate, authorize('customer'), async (req, res) => {
  try {
    const customer = await Customer.findOne({ userId: req.user._id });
    if (!customer) return error(res, 'Profile not found', 404);
    const addr = (customer.addresses || []).id(req.params.id);
    if (!addr) return error(res, 'Address not found', 404);
    const wasDefault = !!addr.isDefault;
    addr.deleteOne();
    if (wasDefault && customer.addresses.length > 0) {
      customer.addresses[0].isDefault = true;
      const a = customer.addresses[0];
      const coords = a.location?.coordinates || [];
      if (coords.length === 2) customer.registeredLocation = { type: 'Point', coordinates: coords };
      if (a.businessUnit) customer.registeredBU = a.businessUnit;
      customer.addressLine = a.addressLine || '';
      customer.houseNumber = a.houseNumber || '';
      customer.landmark = a.landmark || '';
      customer.formattedAddress = a.formattedAddress || '';
      customer.pinCode = a.pinCode || '';
    }
    await customer.save();
    await customer.populate('registeredBU');
    return success(res, customer, 'Address deleted');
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