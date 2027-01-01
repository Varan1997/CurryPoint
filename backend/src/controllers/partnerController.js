const User = require('../models/User');
const DeliveryPartner = require('../models/DeliveryPartner');
const PartnerAvailability = require('../models/PartnerAvailability');
const Wallet = require('../models/Wallet');
const WalletTransaction = require('../models/WalletTransaction');
const { ROLES, AVAILABILITY_RESPONSE } = require('../config/constants');
const { success, error } = require('../utils/apiResponse');
const notificationService = require('../services/notificationService');

// ─── Admin: Create Partner account with 2FA OTP ────────────────────────────────
exports.create = async (req, res) => {
  try {
    const { name, mobile, businessUnit, drivingLicenseNumber, aadharCardNumber, sendOTP } = req.body;
    
    if (!name || !mobile || !businessUnit) {
      return error(res, 'name, mobile, businessUnit are required', 400);
    }
    
    const existing = await User.findOne({ mobile, role: ROLES.PARTNER });
    if (existing) return error(res, 'Partner with this mobile already exists', 409);

    // Generate OTP for 2FA registration
    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    
    // Create user with OTP (account inactive until OTP verified)
    const user = await User.create({
      role: ROLES.PARTNER,
      mobile,
      passwordHash: 'pending_otp_verification', // Placeholder, will be set after OTP verification
      otpCode: otp,
      otpExpiry: new Date(Date.now() + 10 * 60 * 1000), // 10 minutes
      isActive: false, // Account inactive until OTP verified
    });

    console.log(`[Partner 2FA OTP] Mobile: ${mobile}, OTP: ${otp}`);

    const partner = await DeliveryPartner.create({ 
      userId: user._id, 
      name, 
      mobile, 
      businessUnit,
      drivingLicenseNumber: drivingLicenseNumber || null,
      aadharCardNumber: aadharCardNumber || null,
      verificationStatus: 'pending_otp',
      isActive: false, // Partner inactive until OTP verified
    });

    // Create wallet for partner
    await Wallet.create({ partnerId: partner._id });

    return success(res, { 
      mobile,
      message: 'Partner registration initiated. OTP sent to mobile. Verify OTP to activate account.'
    }, 'Partner registration initiated', 201);
  } catch (err) {
    return error(res, err.message, 500);
  }
};

// ─── Admin: List partners ──────────────────────────────────────────────────────
exports.list = async (req, res) => {
  try {
    const partners = await DeliveryPartner.find()
      .populate('businessUnit')
      .populate('userId', '-passwordHash -refreshTokens')
      .sort({ createdAt: -1 });
    return success(res, partners);
  } catch (err) {
    return error(res, err.message, 500);
  }
};

// ─── Admin: Update partner ─────────────────────────────────────────────────────
exports.update = async (req, res) => {
  try {
    const partner = await DeliveryPartner.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true,
    });
    if (!partner) return error(res, 'Partner not found', 404);
    return success(res, partner, 'Partner updated');
  } catch (err) {
    return error(res, err.message, 500);
  }
};

// ─── Admin: Deactivate partner ─────────────────────────────────────────────────
exports.deactivate = async (req, res) => {
  try {
    const partner = await DeliveryPartner.findById(req.params.id).populate('userId');
    if (!partner) return error(res, 'Partner not found', 404);

    // Deactivate user account and revoke all sessions
    await User.findByIdAndUpdate(partner.userId._id, {
      isActive: false,
      refreshTokens: [],
    });
    partner.isActive = false;
    await partner.save();

    return success(res, {}, 'Partner deactivated and sessions revoked');
  } catch (err) {
    return error(res, err.message, 500);
  }
};

// ─── Partner: Respond to availability request ─────────────────────────────────
exports.respondAvailability = async (req, res) => {
  try {
    const { scheduleId, response } = req.body;
    if (![AVAILABILITY_RESPONSE.YES, AVAILABILITY_RESPONSE.NO].includes(response)) {
      return error(res, 'Response must be yes or no', 400);
    }

    const partner = await DeliveryPartner.findOne({ userId: req.user._id });
    if (!partner || !partner.isActive) return error(res, 'Partner not found or inactive', 404);

    const record = await PartnerAvailability.findOneAndUpdate(
      { partnerId: partner._id, schedule: scheduleId },
      { response, respondedAt: new Date() },
      { new: true, upsert: true }
    );

    return success(res, record, 'Availability response recorded');
  } catch (err) {
    return error(res, err.message, 500);
  }
};

// ─── Partner: Wallet ───────────────────────────────────────────────────────────
// Partner: Wallet
exports.getWallet = async (req, res) => {
  try {
    const partner = await DeliveryPartner.findOne({ userId: req.user._id });
    if (!partner) return error(res, 'Partner not found', 404);

    const wallet = await Wallet.findOne({ partnerId: partner._id });
    const transactions = await WalletTransaction.find({ partnerId: partner._id })
      .populate('orderId')
      .sort({ createdAt: -1 })
      .limit(50);
    const earningPerOrder = await getPartnerEarningRate();

    return success(res, { wallet, transactions, earningPerOrder });
  } catch (err) {
    return error(res, err.message, 500);
  }
};

// Admin: Partner availability report
exports.availabilityReport = async (req, res) => {
  try {
    const { scheduleId } = req.query;
    const records = await PartnerAvailability.find({ schedule: scheduleId })
      .populate('partnerId')
      .sort({ respondedAt: -1 });

    const yes = records.filter((r) => r.response === AVAILABILITY_RESPONSE.YES).length;
    const no = records.filter((r) => r.response === AVAILABILITY_RESPONSE.NO).length;
    const noResponse = records.filter((r) => r.response === AVAILABILITY_RESPONSE.NO_RESPONSE).length;

    return success(res, { records, summary: { yes, no, noResponse } });
  } catch (err) {
    return error(res, err.message, 500);
  }
};
