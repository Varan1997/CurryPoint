const BusinessUnit = require('../models/BusinessUnit');
const { success, error } = require('../utils/apiResponse');
const { geocodeBusinessUnit } = require('../utils/geocode');

exports.create = async (req, res) => {
  try {
    const { name, description, pincode, area, subArea, district, state } = req.body;
    let lat = parseFloat(req.body.lat);
    let lng = parseFloat(req.body.lng);

    // The user should not have to know coordinates. If they did not pick a
    // point on the map, resolve the real centre from area / PIN / BU name.
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      const found = await geocodeBusinessUnit({ name, area, subArea, pincode, district, state });
      if (found) {
        lat = found.lat;
        lng = found.lng;
      }
    }

    const bu = await BusinessUnit.create({
      name, description, pincode, area, subArea, district, state,
      lat: Number.isFinite(lat) ? lat : null,
      lng: Number.isFinite(lng) ? lng : null,
    });
    return success(res, bu, 'Business Unit created', 201);
  } catch (err) {
    return error(res, err.message, 500);
  }
};

exports.update = async (req, res) => {
  try {
    const update = { ...req.body };
    const lat = parseFloat(update.lat);
    const lng = parseFloat(update.lng);
    if (Number.isFinite(lat) && Number.isFinite(lng)) {
      update.lat = lat;
      update.lng = lng;
    } else {
      delete update.lat;
      delete update.lng;
    }

    // Old BUs have no coordinates: detect them from their own details.
    const existing = await BusinessUnit.findById(req.params.id).lean();
    if (!existing) return error(res, 'Business Unit not found', 404);
    if (!Number.isFinite(existing.lat) || !Number.isFinite(existing.lng)) {
      const found = await geocodeBusinessUnit({ ...existing, ...update });
      if (found) {
        update.lat = found.lat;
        update.lng = found.lng;
      }
    }

    const bu = await BusinessUnit.findByIdAndUpdate(req.params.id, update, {
      new: true,
      runValidators: true,
    });
    return success(res, bu, 'Business Unit updated');
  } catch (err) {
    return error(res, err.message, 500);
  }
};

exports.list = async (req, res) => {
  try {
    const bus = await BusinessUnit.find().sort({ createdAt: -1 });
    return success(res, bus);
  } catch (err) {
    return error(res, err.message, 500);
  }
};

exports.toggle = async (req, res) => {
  try {
    const bu = await BusinessUnit.findById(req.params.id);
    if (!bu) return error(res, 'Business Unit not found', 404);
    bu.isEnabled = !bu.isEnabled;
    await bu.save();
    return success(res, bu, `Business Unit ${bu.isEnabled ? 'enabled' : 'disabled'}`);
  } catch (err) {
    return error(res, err.message, 500);
  }
};
