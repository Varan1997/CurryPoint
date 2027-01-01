const { success, error } = require('../utils/apiResponse');
const { getPartnerEarningRate, setPartnerEarningRate } = require('../services/appSettingService');

exports.getPartnerEarning = async (req, res) => {
  try {
    const amount = await getPartnerEarningRate();
    return success(res, { partnerEarningPerOrder: amount });
  } catch (err) {
    return error(res, err.message, 500);
  }
};

exports.updatePartnerEarning = async (req, res) => {
  try {
    const { amount } = req.body || {};
    if (amount === undefined || amount === null || amount === '') {
      return error(res, 'amount is required', 400);
    }
    const value = Number(amount);
    if (!Number.isFinite(value) || value < 0) {
      return error(res, 'amount must be a non-negative number', 400);
    }
    const saved = await setPartnerEarningRate(value, req.user?._id || null);
    return success(res, { partnerEarningPerOrder: saved }, 'Partner earning rate updated');
  } catch (err) {
    return error(res, err.message, 500);
  }
};
