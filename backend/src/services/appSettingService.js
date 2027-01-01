const AppSetting = require('../models/AppSetting');
const { PARTNER_EARNING_PER_ORDER } = require('../config/constants');

const KEYS = {
  PARTNER_EARNING_PER_ORDER: 'partnerEarningPerOrder',
};

const getPartnerEarningRate = async () => {
  const setting = await AppSetting.findOne({ key: KEYS.PARTNER_EARNING_PER_ORDER }).lean();
  const value = Number(setting?.value);
  if (Number.isFinite(value) && value >= 0) return value;
  return Number(PARTNER_EARNING_PER_ORDER) || 0;
};

const setPartnerEarningRate = async (amount, userId = null) => {
  const value = Number(amount);
  if (!Number.isFinite(value) || value < 0) {
    throw new Error('amount must be a non-negative number');
  }
  const setting = await AppSetting.findOneAndUpdate(
    { key: KEYS.PARTNER_EARNING_PER_ORDER },
    {
      $set: {
        value,
        description: 'Per-delivery earning amount credited to partner wallet',
        updatedBy: userId || null,
      },
    },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  ).lean();
  return Number(setting.value);
};

module.exports = {
  KEYS,
  getPartnerEarningRate,
  setPartnerEarningRate,
};
