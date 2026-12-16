const FoodPoint = require('../models/FoodPoint');
const { success, error } = require('../utils/apiResponse');

exports.create = async (req, res) => {
  try {
    const fp = await FoodPoint.create(req.body);
    return success(res, fp, 'Food Point created', 201);
  } catch (err) {
    return error(res, err.message, 500);
  }
};

exports.list = async (req, res) => {
  try {
    const fps = await FoodPoint.find().populate('businessUnit').sort({ createdAt: -1 });
    return success(res, fps);
  } catch (err) {
    return error(res, err.message, 500);
  }
};

exports.update = async (req, res) => {
  try {
    const fp = await FoodPoint.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true,
    });
    if (!fp) return error(res, 'Food Point not found', 404);
    return success(res, fp, 'Food Point updated');
  } catch (err) {
    return error(res, err.message, 500);
  }
};
