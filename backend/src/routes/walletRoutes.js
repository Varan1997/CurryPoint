const express = require('express');
const router  = express.Router();
const { authenticate, authorize } = require('../middleware/auth');
const Wallet  = require('../models/Wallet');
const { success, error } = require('../utils/apiResponse');

// Admin: list all wallets
router.get('/', authenticate, authorize('admin'), async (req, res) => {
  try {
    const wallets = await Wallet.find()
      .populate('partnerId')
      .sort({ updatedAt: -1 });
    return success(res, wallets);
  } catch (err) {
    return error(res, err.message, 500);
  }
});

module.exports = router;
